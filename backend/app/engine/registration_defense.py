from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.client_profile import get_client_financial_base, is_pj
from app.engine.simulation_shared import _has_bad_credit
from app.models.client import Client
from app.models.game import GameSession
from app.models.policy import BankPolicy


def credit_defense(db: Session, session: GameSession, client: Client) -> dict:
    """Contraproposta gerencial conservadora para credito negado."""
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    if policy is None:
        policy = BankPolicy(bank_id=session.bank_id)
        db.add(policy)
        db.flush()

    details = client.demand_details or {}
    income = get_client_financial_base(client)
    serasim_score = client.serasim_score or client.credit_score
    score_factor = max(0.20, min(1.0, serasim_score / 1000))

    analysis_fee = 150.0
    session.bank.capital = round(session.bank.capital - analysis_fee, 2)

    is_card = client.demand_type == "buy_card"
    defense_product_type = (
        "mortgage" if client.demand_type == "request_mortgage"
        else "working_capital" if client.demand_type == "request_working_capital"
        else "personal_loan"
    )

    if is_card:
        result = _credit_defense_card(details, income, score_factor, analysis_fee)
        updated_details = dict(details)
        updated_details["desired_limit"] = result["approved_limit"]
        client.demand_details = updated_details
        db.flush()
        return result

    if defense_product_type == "working_capital" and not is_pj(client):
        return {
            "approved": False,
            "defense_type": "working_capital",
            "product_type": "working_capital",
            "original_amount": float(details.get("amount", 0) or 0),
            "approved_amount": 0.0,
            "interest_rate": 0.0,
            "term_months": 0,
            "monthly_payment": 0.0,
            "total_cost": 0.0,
            "income_commitment_pct": 0.0,
            "analysis_fee": analysis_fee,
            "reasons": ["Capital de giro disponivel apenas para pessoa juridica"],
        }

    return _credit_defense_loan(details, income, score_factor, analysis_fee, defense_product_type)


def override_decision(db: Session, session: GameSession, client: Client, approve: bool) -> dict:
    if approve:
        client.is_bank_client = True
        client.bank_id = session.bank_id
        client.relationship_start = datetime.now(UTC).replace(tzinfo=None)
        client.status = "served"
        db.flush()
        return {
            "success": True,
            "message": "Cliente aprovado por intervencao gerencial",
            "risk_warning": True,
        }

    client.satisfaction = max(0, client.satisfaction - 15)
    if not _has_bad_credit(client):
        session.bank.reputation = max(0, session.bank.reputation - 3)
    client.status = "served"
    db.flush()
    return {
        "success": True,
        "message": "Cliente negado por intervencao gerencial",
        "risk_warning": False,
    }


def _credit_defense_loan(
    details: dict,
    income: float,
    score_factor: float,
    analysis_fee: float,
    product_type: str = "personal_loan",
) -> dict:
    if product_type == "mortgage":
        property_value = float(details.get("property_value", 0) or 0)
        down_payment = float(details.get("down_payment", 0) or 0)
        requested_amount = max(0.0, property_value - down_payment)
        requested_term = int(details.get("term_months", 240) or 240)
        approval_pct = 0.55 + (score_factor * 0.20)
        approved_amount = round(max(50_000.0, requested_amount * approval_pct), 2)
        risk_multiplier = 1.0 + (1.0 - score_factor) * 0.45
        interest_rate = round(1.15 * risk_multiplier, 2)
        max_term = max(60, min(int(requested_term * 0.75), 360))
        max_payment_ratio = 0.30
        product_label = "financiamento imobiliario"
    elif product_type == "working_capital":
        requested_amount = float(details.get("amount", 0) or details.get("desired_limit", 0))
        requested_term = int(details.get("term_months", details.get("term", 12)) or 12)
        approval_pct = 0.35 + (score_factor * 0.20)
        approved_amount = round(max(5_000.0, requested_amount * approval_pct), 2)
        risk_multiplier = 1.0 + (1.0 - score_factor) * 0.9
        interest_rate = round(2.8 * risk_multiplier, 2)
        max_term = max(6, min(int(requested_term * 0.7), 36))
        max_payment_ratio = 0.22
        product_label = "capital de giro"
    else:
        requested_amount = float(details.get("amount", 0) or details.get("desired_limit", 0))
        requested_term = int(details.get("term_months", details.get("term", 36)) or 36)
        approval_pct = 0.25 + (score_factor * 0.15)
        approved_amount = round(max(500.0, requested_amount * approval_pct), 2)
        risk_multiplier = 1.0 + (1.0 - score_factor) * 0.8
        interest_rate = round(3.5 * risk_multiplier, 2)
        max_term = max(6, min(int(requested_term * 0.6), 24))
        max_payment_ratio = 0.25
        product_label = "credito"

    monthly_rate = interest_rate / 100.0
    if monthly_rate > 0:
        pmt_factor = (monthly_rate * (1 + monthly_rate) ** max_term) / ((1 + monthly_rate) ** max_term - 1)
        monthly_payment = round(approved_amount * pmt_factor, 2)
    else:
        pmt_factor = 1.0 / max_term
        monthly_payment = round(approved_amount / max_term, 2)

    max_payment = income * max_payment_ratio
    if monthly_payment > max_payment > 0:
        approved_amount = round(max_payment / pmt_factor, 2)
        monthly_payment = round(approved_amount * pmt_factor, 2)

    total_cost = round(monthly_payment * max_term, 2)
    income_commitment_pct = round((monthly_payment / income) * 100, 2) if income > 0 else 0.0

    reasons = [
        f"Aprovado via defesa de credito - analise gerencial de {product_label}",
        f"Valor reduzido de {requested_amount:.2f} para {approved_amount:.2f} ({approval_pct * 100:.0f}% do original)",
        f"Taxa ajustada para {interest_rate:.2f}% a.m. (risco elevado)",
        f"Prazo reduzido para {max_term} meses",
    ]
    if income_commitment_pct > 0:
        label = "faturamento" if product_type == "working_capital" else "renda"
        reasons.append(f"Comprometimento de {label}: {income_commitment_pct:.1f}% (max {max_payment_ratio * 100:.0f}%)")

    return {
        "approved": True,
        "defense_type": "mortgage" if product_type == "mortgage" else "working_capital" if product_type == "working_capital" else "loan",
        "product_type": product_type,
        "original_amount": requested_amount,
        "approved_amount": approved_amount,
        "interest_rate": interest_rate,
        "term_months": max_term,
        "monthly_payment": monthly_payment,
        "total_cost": total_cost,
        "income_commitment_pct": income_commitment_pct,
        "analysis_fee": analysis_fee,
        "reasons": reasons,
    }


def _credit_defense_card(details: dict, income: float, score_factor: float, analysis_fee: float) -> dict:
    desired_limit = float(details.get("desired_limit", 0) or 0)
    if desired_limit <= 0:
        desired_limit = round(max(500.0, min(income * 1.5, 35_000.0)), 2)
    card_tier = details.get("card_tier", "classic")

    approval_pct = 0.20 + (score_factor * 0.20)
    approved_limit = round(max(300.0, desired_limit * approval_pct), 2)

    max_limit_by_income = income * 0.8
    if approved_limit > max_limit_by_income > 0:
        approved_limit = round(max(300.0, max_limit_by_income), 2)

    base_annual_fee = {"classic": 120.0, "gold": 280.0, "platinum": 480.0}.get(card_tier, 120.0)
    risk_multiplier = 1.0 + (1.0 - score_factor) * 0.5
    annual_fee = round(base_annual_fee * risk_multiplier, 2)

    reasons = [
        "Cartao aprovado via defesa de credito - analise gerencial",
        f"Limite reduzido de {desired_limit:.2f} para {approved_limit:.2f} ({approval_pct * 100:.0f}% do original)",
        f"Categoria: {card_tier.capitalize()}",
        f"Anuidade ajustada para R$ {annual_fee:.2f} (risco elevado)",
    ]

    return {
        "approved": True,
        "defense_type": "card",
        "product_type": "credit_card",
        "original_amount": desired_limit,
        "approved_amount": approved_limit,
        "interest_rate": 0.0,
        "term_months": 0,
        "monthly_payment": 0.0,
        "total_cost": 0.0,
        "income_commitment_pct": 0.0,
        "analysis_fee": analysis_fee,
        "reasons": reasons,
        "card_tier": card_tier,
        "approved_limit": approved_limit,
        "annual_fee": annual_fee,
    }
