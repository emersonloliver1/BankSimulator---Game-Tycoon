"""Campaign engine - Campanhas comerciais para impulsionar produtos."""

from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.branch_management import Campaign


def _parse_results(campaign: Campaign) -> dict:
    return json.loads(campaign.results or "{}")


def get_active_campaign(db: Session, bank_id: int) -> Campaign | None:
    return db.execute(
        select(Campaign).where(Campaign.bank_id == bank_id, Campaign.status == "active")
    ).scalar_one_or_none()


def create_campaign(
    db: Session,
    bank: Bank,
    name: str,
    product_type: str,
    bonus_description: str,
    marketing_cost: float,
    demand_multiplier: float,
    duration_days: int,
) -> Campaign:
    """Cria campanha comercial."""
    active = get_active_campaign(db, bank.id)
    if active is not None:
        raise ValueError("Ja existe uma campanha ativa. Cancele ou aguarde o termino.")

    campaign = Campaign(
        bank_id=bank.id,
        name=name,
        product_type=product_type,
        bonus_description=bonus_description,
        marketing_cost=marketing_cost,
        demand_multiplier=demand_multiplier,
        duration_days=duration_days,
        days_remaining=duration_days,
        status="active",
        results=json.dumps({"clients_attracted": 0, "revenue_generated": 0, "cost_total": 0}),
    )
    db.add(campaign)
    db.flush()
    return campaign


def cancel_campaign(db: Session, campaign: Campaign) -> Campaign:
    campaign.status = "cancelled"
    db.flush()
    return campaign


def process_daily_campaign(db: Session, bank: Bank) -> dict | None:
    """Processa campanha ativa: cobra custo diario, decrementa dias."""
    campaign = get_active_campaign(db, bank.id)
    if campaign is None:
        return None

    bank.capital = round(bank.capital - campaign.marketing_cost, 2)
    campaign.days_remaining -= 1

    results = _parse_results(campaign)
    results["cost_total"] = round(results.get("cost_total", 0) + campaign.marketing_cost, 2)
    campaign.results = json.dumps(results)

    if campaign.days_remaining <= 0:
        campaign.status = "completed"

    db.flush()
    return {
        "product_type": campaign.product_type,
        "demand_multiplier": campaign.demand_multiplier,
        "days_remaining": campaign.days_remaining,
        "daily_cost": campaign.marketing_cost,
    }


def get_active_campaign_multiplier(db: Session, bank_id: int) -> dict | None:
    """Retorna multiplicador de demanda da campanha ativa."""
    campaign = get_active_campaign(db, bank_id)
    if campaign is None:
        return None
    return {
        "product_type": campaign.product_type,
        "multiplier": campaign.demand_multiplier,
    }


DEMAND_TO_CAMPAIGN_PRODUCT = {v: k for k, v in {
    "checking_account": "open_account",
    "savings_account": "open_account",
    "personal_loan": "loan_request",
    "payroll_loan": "loan_request",
    "insurance": "buy_insurance",
    "credit_card": "buy_card",
    "cdb": "invest_cdb",
    "mortgage": "request_mortgage",
    "working_capital": "request_working_capital",
    "pension": "buy_pension",
}.items()}


def register_campaign_revenue(db: Session, bank_id: int, action_type: str, revenue: float) -> None:
    """Track revenue from actions matching the active campaign product."""
    campaign = get_active_campaign(db, bank_id)
    if campaign is None:
        return

    # Check if this action type matches the campaign's target demand
    from app.engine.client_generator import CAMPAIGN_PRODUCT_TO_DEMAND
    target_demand = CAMPAIGN_PRODUCT_TO_DEMAND.get(campaign.product_type)
    if not target_demand:
        return

    # Match action_type to demand (approve_loan maps to loan_request, etc.)
    action_to_demand = {
        "approve_loan": "loan_request",
        "approve_mortgage": "request_mortgage",
        "approve_working_capital": "request_working_capital",
        "open_account": "open_account",
        "invest_cdb": "invest_cdb",
        "buy_insurance": "buy_insurance",
        "sell_product": "buy_card",
        "buy_pension": "buy_pension",
        "deposit": "deposit",
        "withdrawal": "withdrawal",
    }
    mapped = action_to_demand.get(action_type, action_type)
    if mapped != target_demand:
        return

    results = _parse_results(campaign)
    results["revenue_generated"] = round(results.get("revenue_generated", 0) + revenue, 2)
    campaign.results = json.dumps(results)
    db.flush()


def register_campaign_generated_clients(db: Session, bank_id: int, generated_for_target: int) -> None:
    if generated_for_target <= 0:
        return

    campaign = get_active_campaign(db, bank_id)
    if campaign is None:
        return

    results = _parse_results(campaign)
    results["clients_attracted"] = results.get("clients_attracted", 0) + generated_for_target
    campaign.results = json.dumps(results)
    db.flush()
