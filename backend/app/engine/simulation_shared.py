from __future__ import annotations

from math import pow

from app.models.bank import Agency
from app.models.client import Client
from app.models.game import GameSession


def _calculate_monthly_payment(amount: float, annual_rate: float, term: int) -> float:
    monthly_rate = annual_rate / 100 / 12
    if monthly_rate == 0:
        return round(amount / term, 2)
    payment = amount * (monthly_rate * pow(1 + monthly_rate, term)) / (pow(1 + monthly_rate, term) - 1)
    return round(payment, 2)


def _get_active_agency(session: GameSession) -> Agency:
    return session.bank.agencies[0]


def _has_bad_credit(client: Client) -> bool:
    serasim_data = client.serasim_data or {}
    score = client.serasim_score or client.credit_score

    if serasim_data.get("is_negative"):
        return True
    if score < 400:
        return True
    grade = (serasim_data.get("grade") or "").upper()
    if grade in ("D", "E"):
        return True
    debts = serasim_data.get("debts") or []
    return any(debt.get("status") == "overdue" for debt in debts)


def _is_regulatory_blocked(client: Client, demand_type: str) -> tuple[bool, str | None]:
    serasim_data = client.serasim_data or {}
    if bool(serasim_data.get("sanctions_hit", False)):
        return True, "bloqueio_regulatorio"

    aml_risk_score = int(serasim_data.get("aml_risk_score", 0) or 0)
    if aml_risk_score >= 85 and demand_type in {
        "loan_request",
        "buy_card",
        "credit_card",
        "request_mortgage",
        "request_working_capital",
    }:
        return True, "bloqueio_regulatorio"

    pep_flag = bool(serasim_data.get("pep_flag", False))
    if pep_flag and demand_type in {
        "loan_request",
        "buy_card",
        "credit_card",
        "request_mortgage",
        "request_working_capital",
    } and not client.income_verified:
        return True, "bloqueio_regulatorio"

    return False, None
