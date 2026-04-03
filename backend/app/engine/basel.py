"""Motor de Basileia e consequencias regulatorias."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bank import Agency, Bank
from app.models.compliance import BaselIndicator
from app.models.interbank import InterbankLoan
from app.models.loan import Collateral, CreditCardAccount, Loan

RISK_WEIGHTS = {
    "cash": 0.0,
    "compulsory_reserve": 0.0,
    "government_bonds": 0.0,
    "payroll_loan": 0.50,
    "pf_secured_loan": 0.50,
    "pf_unsecured_loan": 0.75,
    "pj_secured_loan": 1.00,
    "pj_unsecured_loan": 1.50,
    "credit_card": 0.75,
    "mortgage": 0.35,
    "interbank": 0.20,
}


def classify_loan_risk_weight(loan: Loan, collateral: Collateral | None = None) -> float:
    """Determina o peso de risco do emprestimo com base em produto, cliente e garantia."""
    client = loan.client
    product_type = (loan.product.product_type if loan.product is not None else "") or ""
    is_pj = getattr(client, "person_type", "pf") == "pj"
    collateral_type = getattr(collateral, "type", "none") or "none"
    has_collateral = collateral is not None and collateral_type not in {"none", "payroll"}

    if product_type == "mortgage":
        return RISK_WEIGHTS["mortgage"]
    if product_type == "payroll_loan":
        return RISK_WEIGHTS["payroll_loan"]
    if is_pj:
        return RISK_WEIGHTS["pj_secured_loan"] if has_collateral else RISK_WEIGHTS["pj_unsecured_loan"]
    return RISK_WEIGHTS["pf_secured_loan"] if has_collateral else RISK_WEIGHTS["pf_unsecured_loan"]


def calculate_risk_weighted_assets(db: Session, bank_id: int) -> float:
    """Calcula os ativos ponderados por risco do banco."""
    rwa = 0.0

    loans = db.scalars(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .where(
            Agency.bank_id == bank_id,
            Loan.status.in_(["active", "overdue"]),
        )
    ).all()
    for loan in loans:
        balance = float(loan.remaining_balance or loan.amount or 0.0)
        weight = classify_loan_risk_weight(loan, loan.collateral)
        rwa += balance * weight

    cards = db.scalars(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .where(
            Agency.bank_id == bank_id,
            CreditCardAccount.status.in_(["active", "overdue", "blocked"]),
        )
    ).all()
    for card in cards:
        rwa += float(card.used_amount or 0.0) * RISK_WEIGHTS["credit_card"]

    interbank_loans = db.scalars(
        select(InterbankLoan).where(
            InterbankLoan.bank_id == bank_id,
            InterbankLoan.status == "active",
        )
    ).all()
    for exposure in interbank_loans:
        rwa += float(exposure.remaining_amount or exposure.original_amount or 0.0) * RISK_WEIGHTS["interbank"]

    return round(rwa, 2)


def get_latest_basel_indicator(db: Session, bank_id: int, current_day: int | None = None) -> BaselIndicator | None:
    query = select(BaselIndicator).where(BaselIndicator.bank_id == bank_id)
    if current_day is not None:
        query = query.where(BaselIndicator.day <= current_day)
    return db.scalar(query.order_by(BaselIndicator.day.desc(), BaselIndicator.id.desc()))


def calculate_basel_index(db: Session, bank: Bank, current_day: int) -> BaselIndicator:
    """Calcula e persiste o indicador diario de Basileia."""
    tier1 = round(float(bank.capital or 0.0), 2)
    tier2 = 0.0
    total_capital = round(tier1 + tier2, 2)
    rwa = calculate_risk_weighted_assets(db, bank.id)
    ratio = round((total_capital / max(rwa, 1.0)) * 100, 2)

    if ratio >= 10.5:
        status = "adequate"
    elif ratio >= 8.0:
        status = "warning"
    elif ratio >= 6.0:
        status = "critical"
    else:
        status = "intervention"

    indicator = db.scalar(
        select(BaselIndicator).where(
            BaselIndicator.bank_id == bank.id,
            BaselIndicator.day == current_day,
        )
    )
    if indicator is None:
        indicator = BaselIndicator(bank_id=bank.id, day=current_day)
        db.add(indicator)

    indicator.tier1_capital = tier1
    indicator.tier2_capital = tier2
    indicator.total_capital = total_capital
    indicator.risk_weighted_assets = rwa
    indicator.basel_ratio = ratio
    indicator.minimum_required = 10.5
    indicator.buffer_conservation = 2.5
    indicator.status = status
    db.flush()
    return indicator


def apply_basel_consequences(db: Session, bank: Bank, indicator: BaselIndicator) -> list[str]:
    """Aplica as consequencias descritas pela spec e retorna mensagens para o jogador."""
    events: list[str] = []
    if indicator.status == "warning":
        events.append("Basileia em alerta: dividendos bloqueados")
    elif indicator.status == "critical":
        events.append("Basileia critica: expansao de credito bloqueada e multa regulatoria aplicada")
        bank.capital = round(float(bank.capital or 0.0) - 10_000.0, 2)
    elif indicator.status == "intervention":
        events.append("Intervencao do Banco Central: corrija a Basileia em ate 4 semanas")

    if events:
        db.flush()
    return events
