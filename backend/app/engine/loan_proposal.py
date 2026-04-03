from __future__ import annotations

import random
from typing import Any

from sqlalchemy import select
from sqlalchemy.inspection import inspect
from sqlalchemy.orm import Session

from app.engine.collateral import validate_collateral
from app.models.loan import CreditCardAccount, Product


_RISK_SPREAD_BY_GRADE = {
    "A": 0.0,
    "B": 0.3,
    "C": 0.6,
    "D": 1.2,
    "E": 2.0,
}

_SCENARIO_RATE_ADJUSTMENT = {
    "growth": -0.15,
    "stable": 0.0,
    "recession": 0.3,
    "crisis": 0.5,
}

_SCENARIO_SIZING_MULTIPLIER = {
    "growth": 1.2,
    "stable": 1.0,
    "recession": 0.7,
    "crisis": 0.5,
}

_PERSONALITY_ADJUSTMENT = {
    "receptivo": 0.08,
    "cauteloso": -0.05,
    "impaciente": 0.03,
    "desconfiado": -0.10,
    "fiel": 0.05,
}

_SCENARIO_URGENCY_ADJUSTMENT = {
    "growth": -0.03,
    "stable": 0.0,
    "recession": 0.03,
    "crisis": 0.05,
}


def generate_loan_proposal(
    client: Any,
    product: Any,
    bank_policy: Any,
    selic_rate: float,
    economic_scenario: str = "stable",
    market_avg_rate: float | None = None,
    market_context: dict | None = None,
    db: Session | None = None,
) -> dict:
    income = float(getattr(client, "income", 0.0) or 2_000)
    score = float(getattr(client, "serasim_score", None) or getattr(client, "credit_score", None) or 500)
    score_mult = max(0.3, score / 1000)
    scenario_key = (economic_scenario or "stable").lower()

    base_max = income * 12 * score_mult
    max_amount = base_max * _SCENARIO_SIZING_MULTIPLIER.get(scenario_key, 1.0)

    grade = _get_client_grade(client)
    if bank_policy is not None:
        policy_max = float(getattr(bank_policy, f"max_credit_score_{grade.lower()}", 0) or 0)
        if policy_max > 0:
            max_amount = min(max_amount, policy_max)

    max_amount = max(1_000, round(max_amount / 1_000) * 1_000)
    min_amount = 1_000
    min_term = 3
    max_term = 60

    requested_amount = _extract_requested_amount(client, fallback=max_amount * 0.6)
    collateral_discount = _extract_collateral_discount(client, requested_amount)
    market_rate = float(market_avg_rate) if isinstance(market_avg_rate, (int, float)) else (float(selic_rate) / 12.0) + 0.5
    rate_result = _calculate_risk_adjusted_rate(
        client=client,
        product=product,
        bank_policy=bank_policy,
        selic_rate=selic_rate,
        economic_scenario=scenario_key,
        market_avg_rate=market_rate,
        collateral_discount=collateral_discount,
    )
    risk_rate = rate_result["final_rate"]

    conservative_amount = max(min_amount, round((max_amount * 0.4) / 1_000) * 1_000)
    conservative_term = 12
    conservative_rate = round(max(0.5, risk_rate * 0.85), 2)
    conservative_monthly = _calc_monthly(conservative_amount, conservative_rate, conservative_term)

    moderate_amount = max(min_amount, round((max_amount * 0.6) / 1_000) * 1_000)
    moderate_term = 24
    moderate_rate = round(risk_rate, 2)
    moderate_monthly = _calc_monthly(moderate_amount, moderate_rate, moderate_term)

    aggressive_amount = max(min_amount, round((max_amount * 0.85) / 1_000) * 1_000)
    aggressive_term = 48
    aggressive_rate = round(max(0.5, risk_rate * 1.15), 2)
    aggressive_monthly = _calc_monthly(aggressive_amount, aggressive_rate, aggressive_term)

    auto_proposal = {
        "amount": moderate_amount,
        "term_months": moderate_term,
        "interest_rate": moderate_rate,
        "monthly_payment": round(moderate_monthly, 2),
        "total_cost": round(moderate_monthly * moderate_term, 2),
        "income_commitment_pct": round((moderate_monthly / income) * 100, 1),
    }

    base_product_rate = float(getattr(product, "interest_rate", 0.0) or 0.0) / 12.0
    min_rate = max(0.5, base_product_rate * 0.6)
    if bank_policy is not None:
        grade_multiplier = {"A": 0.8, "B": 0.9, "C": 1.0, "D": 1.2, "E": 1.5}.get(grade, 1.0)
        min_rate = max(min_rate, base_product_rate * 0.6 * grade_multiplier)
    max_rate = max(min_rate, aggressive_rate)

    context_payload = _build_market_context_payload(
        market_context=market_context,
        market_avg_rate=market_rate,
        offered_rate=moderate_rate,
    )
    acceptance_context = {
        **context_payload,
        "economic_scenario": scenario_key,
    }
    acceptance_estimate = estimate_acceptance_probability(
        client=client,
        proposal=auto_proposal,
        selic_rate=selic_rate,
        market_context=acceptance_context,
    )

    return {
        "auto_proposal": auto_proposal,
        "packages": [
            {
                "type": "conservative",
                "label": "Conservador",
                "amount": conservative_amount,
                "term_months": conservative_term,
                "interest_rate": conservative_rate,
                "monthly_payment": round(conservative_monthly, 2),
                "total_cost": round(conservative_monthly * conservative_term, 2),
                "income_commitment_pct": round((conservative_monthly / income) * 100, 1),
            },
            {
                "type": "moderate",
                "label": "Moderado",
                **auto_proposal,
            },
            {
                "type": "aggressive",
                "label": "Agressivo",
                "amount": aggressive_amount,
                "term_months": aggressive_term,
                "interest_rate": aggressive_rate,
                "monthly_payment": round(aggressive_monthly, 2),
                "total_cost": round(aggressive_monthly * aggressive_term, 2),
                "income_commitment_pct": round((aggressive_monthly / income) * 100, 1),
            },
        ],
        "limits": {
            "max_amount": float(max_amount),
            "min_amount": min_amount,
            "max_term": max_term,
            "min_term": min_term,
            "min_rate": round(min_rate, 2),
            "max_rate": round(max_rate, 2),
        },
        "market_context": context_payload,
        "rate_breakdown": {
            "base_rate": rate_result["base_rate"],
            "product_spread": rate_result["product_spread"],
            "risk_spread": rate_result["risk_spread"],
            "scenario_adjustment": rate_result["scenario_adjustment"],
            "client_grade": grade,
            "economic_scenario": scenario_key,
        },
        "acceptance_estimate": round(acceptance_estimate, 4),
        "bundles": _build_bundle_offers(db=db, client=client, product=product, auto_amount=moderate_amount),
    }


def _calculate_risk_adjusted_rate(
    client: Any,
    product: Any,
    bank_policy: Any,
    selic_rate: float,
    economic_scenario: str,
    market_avg_rate: float,
    collateral_discount: float = 0.0,
) -> dict:
    del bank_policy
    grade = _get_client_grade(client)
    scenario_key = (economic_scenario or "stable").lower()

    base_rate = float(selic_rate) / 12.0
    product_rate = float(getattr(product, "interest_rate", 0.0) or 0.0) / 12.0
    product_spread = product_rate - base_rate
    risk_spread = _RISK_SPREAD_BY_GRADE.get(grade, _RISK_SPREAD_BY_GRADE["C"])
    scenario_adjustment = _SCENARIO_RATE_ADJUSTMENT.get(scenario_key, 0.0)
    collateral_discount = max(0.0, float(collateral_discount or 0.0))

    raw_rate = base_rate + product_spread + risk_spread + scenario_adjustment - collateral_discount
    uncapped_rate = max(0.5, raw_rate)

    competitive_adjustment = 0.0
    final_rate = uncapped_rate
    if market_avg_rate > 0 and uncapped_rate > (market_avg_rate * 1.2):
        final_rate = max(0.5, market_avg_rate * 1.15)
        competitive_adjustment = max(0.0, uncapped_rate - final_rate)

    return {
        "final_rate": round(final_rate, 2),
        "base_rate": round(base_rate, 2),
        "product_spread": round(product_spread, 2),
        "risk_spread": round(risk_spread, 2),
        "scenario_adjustment": round(scenario_adjustment, 2),
        "collateral_discount": round(collateral_discount, 2),
        "competitive_adjustment": round(competitive_adjustment, 2),
    }


def simulate_client_reaction(
    client: Any,
    proposal: dict,
    selic_rate: float,
    market_context: dict | None = None,
) -> dict:
    accept_score, factors = _calculate_acceptance_score(client, proposal, selic_rate, market_context=market_context)
    if random.random() < accept_score:
        return {"accepted": True, "reaction_type": "accepted", "reason": None, "counter_proposal": None}

    rate = float(proposal["interest_rate"])
    amount = float(proposal["amount"])
    term = int(proposal["term_months"])
    monthly = float(proposal.get("monthly_payment") or _calc_monthly(amount, rate, term))
    income = float(getattr(client, "income", 0.0) or 2_000)
    commitment = monthly / max(income, 1.0)
    reference_rate = _resolve_market_average_rate(market_context, selic_rate)
    counter_chance = 0.5 + (float(getattr(client, "satisfaction", 50) or 50) / 200)

    if random.random() < counter_chance:
        if market_context is not None and reference_rate > 0:
            new_rate = round(max(0.5, reference_rate * random.uniform(0.95, 1.05)), 2)
        else:
            new_rate = round(max(0.5, rate * random.uniform(0.7, 0.9)), 2)
        new_term = min(60, term + random.choice([6, 12]))

        reasons: list[str] = []
        if reference_rate > 0 and rate > reference_rate:
            competitor_name = _get_competitor_name(market_context)
            reasons.append(f"Vi taxa de {round(reference_rate, 2)}% no {competitor_name}")
        elif rate > reference_rate * 1.15:
            reasons.append("Juros acima do mercado")
        if commitment > 0.3:
            reasons.append("Parcela compromete muito da renda")

        return {
            "accepted": False,
            "reaction_type": "counter_proposal",
            "reason": reasons[0] if reasons else "Gostaria de melhores condicoes",
            "counter_proposal": {
                "amount": amount,
                "term_months": new_term,
                "interest_rate": new_rate,
                "monthly_payment": round(_calc_monthly(amount, new_rate, new_term), 2),
            },
        }

    if reference_rate > 0 and rate > reference_rate * 1.3:
        reason = "Juros muito acima do mercado"
    elif commitment > 0.35:
        reason = "Parcela muito alta para minha renda"
    else:
        reason = "Vou pesquisar em outros bancos"

    return {"accepted": False, "reaction_type": "rejected", "reason": reason, "counter_proposal": None}


def estimate_acceptance_probability(
    client: Any,
    proposal: dict,
    selic_rate: float,
    market_context: dict | None = None,
) -> float:
    score, _ = _calculate_acceptance_score(client, proposal, selic_rate, market_context=market_context)
    return score


def estimate_acceptance_factors(
    client: Any,
    proposal: dict,
    selic_rate: float,
    market_context: dict | None = None,
) -> dict:
    _, factors = _calculate_acceptance_score(client, proposal, selic_rate, market_context=market_context)
    return factors


def _calculate_acceptance_score(
    client: Any,
    proposal: dict,
    selic_rate: float,
    market_context: dict | None = None,
) -> tuple[float, dict]:
    rate = float(proposal["interest_rate"])
    amount = float(proposal["amount"])
    term = int(proposal["term_months"])
    monthly = float(proposal.get("monthly_payment") or _calc_monthly(amount, rate, term))
    income = float(getattr(client, "income", 0.0) or 2_000)
    satisfaction = float(getattr(client, "satisfaction", 50) or 50)
    reference_rate = _resolve_market_average_rate(market_context, selic_rate)

    score = 0.45
    factors: dict[str, float | str] = {"base_score": score, "reference_rate": round(reference_rate, 2)}

    competitiveness_delta = 0.0
    if rate <= reference_rate * 0.9:
        competitiveness_delta = 0.25
    elif rate <= reference_rate:
        competitiveness_delta = 0.12
    elif rate <= reference_rate * 1.15:
        competitiveness_delta = -0.05
    elif rate > reference_rate * 1.3:
        competitiveness_delta = -0.25
    else:
        competitiveness_delta = -0.12
    score += competitiveness_delta
    factors["rate_competitiveness"] = round(competitiveness_delta, 4)

    commitment = monthly / max(income, 1.0)
    commitment_delta = 0.0
    if commitment < 0.2:
        commitment_delta = 0.15
    elif commitment > 0.35:
        commitment_delta = -0.2
    score += commitment_delta
    factors["income_commitment"] = round(commitment_delta, 4)
    factors["income_commitment_pct"] = round(commitment * 100, 2)

    satisfaction_delta = (satisfaction - 50) / 200
    score += satisfaction_delta
    factors["satisfaction"] = round(satisfaction_delta, 4)

    value_ratio_delta = 0.0
    requested_amount = _extract_requested_amount(client, fallback=amount)
    if requested_amount > 0:
        ratio = amount / requested_amount
        if ratio >= 0.9:
            value_ratio_delta = 0.1
        elif ratio < 0.7:
            value_ratio_delta = -0.15
        factors["amount_ratio"] = round(ratio, 4)
    score += value_ratio_delta
    factors["value_vs_requested"] = round(value_ratio_delta, 4)

    personality = str(getattr(client, "personality", "") or "").lower()
    personality_delta = _PERSONALITY_ADJUSTMENT.get(personality, 0.0)
    score += personality_delta
    factors["personality"] = round(personality_delta, 4)
    if personality:
        factors["personality_type"] = personality

    economic_scenario = _resolve_economic_scenario(proposal, market_context)
    scenario_delta = _SCENARIO_URGENCY_ADJUSTMENT.get(economic_scenario, 0.0)
    score += scenario_delta
    factors["economic_scenario"] = round(scenario_delta, 4)
    factors["economic_scenario_type"] = economic_scenario

    clamped = _clamp(score, 0.05, 0.95)
    factors["final_score"] = round(clamped, 4)
    return clamped, factors


def _extract_requested_amount(client: Any, fallback: float) -> float:
    demand_details = getattr(client, "demand_details", None) or {}
    raw_amount = demand_details.get("amount", fallback)
    if isinstance(raw_amount, (int, float)) and raw_amount > 0:
        return float(raw_amount)
    return float(fallback)


def _extract_collateral_discount(client: Any, requested_amount: float) -> float:
    demand_details = getattr(client, "demand_details", None) or {}
    collateral_type = str(demand_details.get("collateral_type", "none") or "none")
    raw_value = demand_details.get("collateral_value", 0.0)
    if collateral_type == "none" or not isinstance(raw_value, (int, float)) or raw_value <= 0:
        return 0.0
    collateral_result = validate_collateral(collateral_type, float(raw_value), float(requested_amount))
    return float(collateral_result.get("rate_discount", 0.0) or 0.0)


def _get_client_grade(client: Any) -> str:
    serasim_data = getattr(client, "serasim_data", None) or {}
    grade = str(serasim_data.get("grade", "C") or "C").upper()
    return grade if grade in _RISK_SPREAD_BY_GRADE else "C"


def _build_market_context_payload(market_context: dict | None, market_avg_rate: float, offered_rate: float) -> dict:
    if market_context is None:
        margin = 0.3
        if offered_rate < market_avg_rate - margin:
            player_position = "below_market"
        elif offered_rate > market_avg_rate + margin:
            player_position = "above_market"
        else:
            player_position = "at_market"
        competitors_preview: list[dict] = []
    else:
        player_position = str(market_context.get("player_position") or "at_market")
        raw_competitors = market_context.get("competitors") or market_context.get("competitors_preview") or []
        competitors_preview = [
            {"name": str(item.get("name", "")), "rate": round(float(item.get("rate", 0.0) or 0.0), 2)}
            for item in raw_competitors[:3]
        ]

    return {
        "market_avg_rate": round(float(market_avg_rate), 2),
        "player_position": player_position,
        "competitors_preview": competitors_preview,
    }


def _build_bundle_offers(db: Session | None, client: Any, product: Any, auto_amount: float) -> list[dict]:
    session = db or _infer_model_session(client)
    bank_id = getattr(product, "bank_id", None)
    if session is None or bank_id is None:
        return []

    bundles: list[dict] = []
    insurance_product = session.scalar(
        select(Product).where(
            Product.bank_id == bank_id,
            Product.product_type == "insurance",
            Product.is_active.is_(True),
        )
    )
    if insurance_product is not None:
        bundles.append(
            {
                "product_type": "insurance",
                "label": "Seguro Prestamista",
                "description": "Protege o emprestimo em caso de desemprego ou invalidez",
                "rate_discount": 0.15,
                "monthly_cost": round(float(auto_amount) * 0.003, 2),
            }
        )

    card_product = session.scalar(
        select(Product).where(
            Product.bank_id == bank_id,
            Product.product_type == "credit_card",
            Product.is_active.is_(True),
        )
    )
    has_active_card = session.scalar(
        select(CreditCardAccount.id).where(
            CreditCardAccount.client_id == getattr(client, "id", -1),
            CreditCardAccount.status == "active",
        )
    )
    if card_product is not None and has_active_card is None:
        bundles.append(
            {
                "product_type": "credit_card",
                "label": "Cartao de Credito",
                "description": "Cartao com limite pre-aprovado e anuidade zero no primeiro ano",
                "rate_discount": 0.08,
                "monthly_cost": 0.0,
            }
        )

    return bundles


def _infer_model_session(model: Any) -> Session | None:
    try:
        model_state = inspect(model)
    except Exception:
        return None
    return getattr(model_state, "session", None)


def _resolve_market_average_rate(market_context: dict | None, selic_rate: float) -> float:
    if market_context is not None:
        for key in ("market_avg_rate", "average_rate"):
            value = market_context.get(key)
            if isinstance(value, (int, float)) and value > 0:
                return float(value)
    return (float(selic_rate) / 12.0) + 0.5


def _resolve_economic_scenario(proposal: dict, market_context: dict | None) -> str:
    scenario = (proposal.get("economic_scenario") or "").lower()
    if scenario:
        return scenario
    if market_context is not None:
        scenario = str(market_context.get("economic_scenario") or "").lower()
        if scenario:
            return scenario
    return "stable"


def _get_competitor_name(market_context: dict | None) -> str:
    if market_context is None:
        return "outro banco"
    competitors = market_context.get("competitors") or market_context.get("competitors_preview") or []
    if competitors and isinstance(competitors[0], dict):
        return str(competitors[0].get("name") or "outro banco")
    return "outro banco"


def _clamp(value: float, min_value: float, max_value: float) -> float:
    return max(min_value, min(max_value, value))


def _calc_monthly(amount: float, monthly_rate_pct: float, term: int) -> float:
    monthly_rate = monthly_rate_pct / 100
    if monthly_rate == 0:
        return amount / term
    return amount * (monthly_rate * (1 + monthly_rate) ** term) / (((1 + monthly_rate) ** term) - 1)
