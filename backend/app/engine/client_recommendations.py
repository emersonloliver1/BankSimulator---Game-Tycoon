from __future__ import annotations

from collections.abc import Iterable
from datetime import datetime

from app.engine.client_profile import get_client_financial_base, is_pj
from app.models.client import Client
from app.models.loan import Product


def _clamp(value: float, min_value: float, max_value: float) -> float:
    return max(min_value, min(value, max_value))


def _relationship_months(client: Client) -> int:
    if not client.relationship_start:
        return 0
    now = datetime.utcnow()
    then = client.relationship_start
    return max(0, ((now.year - then.year) * 12) + (now.month - then.month))


def _risk_level(client: Client) -> tuple[str, float]:
    risk = (client.risk_profile or "").lower()
    if risk == "high":
        return "alto", 18.0
    if risk in {"medium", "med", "moderate"}:
        return "medio", 8.0
    return "baixo", 0.0


def _action_hint(client: Client) -> str:
    personality = (client.personality or "").lower()
    hints = {
        "receptivo": "Abordagem direta com beneficio imediato e fechamento rapido.",
        "cauteloso": "Abra pela previsibilidade, custo total e seguranca da oferta.",
        "impaciente": "Va ao ponto com ganho pratico e poucos passos.",
        "desconfiado": "Use transparencia, criterio tecnico e comparacao objetiva.",
        "fiel": "Reforce relacionamento e vantagem exclusiva para a base.",
    }
    return hints.get(personality, "Conecte a oferta ao momento financeiro do cliente.")


def _build_product_item(
    *,
    product: Product,
    eligible: bool,
    reasoning: str,
    recommended: bool,
) -> dict:
    return {
        "product_id": product.id,
        "name": product.name,
        "product_type": product.product_type,
        "interest_rate": product.interest_rate or 0.0,
        "commission": product.commission or 0.0,
        "annual_fee": product.annual_fee or 0.0,
        "min_credit_score": product.min_credit_score,
        "min_income": product.min_income or 0.0,
        "eligible": eligible,
        "reasoning": reasoning,
        "recommended": recommended,
    }


def _build_recommendation_candidates(
    client: Client,
    products: Iterable[Product],
) -> tuple[list[tuple[int, dict]], list[dict]]:
    score = client.serasim_score or client.credit_score
    income = get_client_financial_base(client)
    has_loan = len(client.loans) > 0
    has_card = len(client.credit_cards) > 0

    recommendations: list[tuple[int, dict]] = []
    other_products: list[dict] = []

    for product in products:
        if is_pj(client) and product.product_type == "payroll_loan":
            continue
        if not is_pj(client) and product.product_type == "working_capital":
            continue

        eligible = score >= product.min_credit_score and income >= product.min_income

        if product.product_type == "credit_card" and has_card:
            continue
        if product.product_type in {"personal_loan", "payroll_loan"} and has_loan:
            continue

        reasoning = ""
        priority = 0

        if product.product_type == "credit_card":
            if score >= 600:
                reasoning = f"Score {score} qualifica para cartao. Renda de R${income:,.0f} compativel."
                priority = 3
            else:
                reasoning = f"Score {score} abaixo do ideal, mas elegivel."
                priority = 1
        elif product.product_type in {"personal_loan", "payroll_loan"}:
            if income >= 3000:
                reasoning = f"Renda de R${income:,.0f} comporta parcelas. Score {score}."
                priority = 3 if score >= 500 else 2
            else:
                reasoning = f"Renda de R${income:,.0f}. Avaliar comprometimento."
                priority = 1
        elif product.product_type == "insurance":
            reasoning = "Seguro protege patrimonio do cliente."
            priority = 2
        elif product.product_type in {"cdb", "premium_savings"}:
            if income >= 5000:
                reasoning = f"Renda de R${income:,.0f} permite investimentos."
                priority = 2
            else:
                reasoning = "Opcao de investimento disponivel."
                priority = 1
        else:
            reasoning = "Produto disponivel para o perfil."
            priority = 1

        item = _build_product_item(
            product=product,
            eligible=eligible,
            reasoning=reasoning,
            recommended=eligible and priority >= 2,
        )

        if eligible and priority >= 2:
            recommendations.append((priority, item))
        else:
            other_products.append(item)

    recommendations.sort(key=lambda entry: (entry[0], entry[1]["commission"]), reverse=True)
    return recommendations, other_products


def get_client_product_recommendations(client: Client, products: Iterable[Product]) -> dict:
    recommendations, other_products = _build_recommendation_candidates(client, products)
    return {
        "recommendations": [entry[1] for entry in recommendations[:3]],
        "other_products": other_products,
    }


def get_portfolio_opportunities(clients: Iterable[Client], products: Iterable[Product]) -> list[dict]:
    opportunities: list[dict] = []

    for client in clients:
        ranked_products, _ = _build_recommendation_candidates(client, products)
        if not ranked_products:
            continue

        priority, top_product = ranked_products[0]
        products_count = len(client.accounts) + len(client.loans) + len(client.credit_cards)
        relationship_bonus = min(10.0, _relationship_months(client) * 0.8)
        personality_bonus = {
            "receptivo": 8.0,
            "fiel": 6.0,
            "cauteloso": 3.0,
            "impaciente": 1.0,
            "desconfiado": -2.0,
        }.get((client.personality or "").lower(), 0.0)
        risk_level, risk_penalty = _risk_level(client)

        raw_score = (
            (priority * 22.0)
            + (client.internal_score * 0.24)
            + (client.satisfaction * 0.14)
            + relationship_bonus
            + personality_bonus
            - risk_penalty
            - max(0, products_count - 1) * 2.5
        )
        opportunity_score = round(_clamp(raw_score, 1.0, 99.0))

        conversion = _clamp(
            0.2
            + (priority * 0.1)
            + (client.internal_score / 220.0)
            + (client.satisfaction / 260.0)
            + (personality_bonus / 100.0)
            - (risk_penalty / 100.0),
            0.08,
            0.94,
        )
        expected_commission = round(float(top_product["commission"]) * conversion, 2)

        opportunities.append(
            {
                "client_id": client.id,
                "client_name": client.name,
                "client_personality": client.personality,
                "products_count": products_count,
                "opportunity_score": opportunity_score,
                "conversion_chance": round(conversion, 4),
                "expected_commission": expected_commission,
                "risk_level": risk_level,
                "action_hint": _action_hint(client),
                "reasoning": top_product["reasoning"],
                "top_product": top_product,
            }
        )

    opportunities.sort(
        key=lambda item: (
            item["opportunity_score"],
            item["conversion_chance"],
            item["expected_commission"],
        ),
        reverse=True,
    )
    return opportunities
