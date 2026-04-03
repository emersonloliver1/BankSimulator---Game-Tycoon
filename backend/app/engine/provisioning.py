"""Engine de provisao Bacen 2682 para operacoes de credito."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.loan import CreditCardAccount, CreditCardInvoice, CreditRiskClassification, Loan

RATING_TABLE = {
    "A": {"provision": 0.005, "max_days": 0},
    "B": {"provision": 0.01, "max_days": 30},
    "C": {"provision": 0.03, "max_days": 60},
    "D": {"provision": 0.10, "max_days": 90},
    "E": {"provision": 0.30, "max_days": 120},
    "F": {"provision": 0.50, "max_days": 150},
    "G": {"provision": 0.70, "max_days": 180},
    "H": {"provision": 1.00, "max_days": 999},
}

RATING_ORDER = ["A", "B", "C", "D", "E", "F", "G", "H"]


def get_rating_for_days_overdue(days: int) -> str:
    """Retorna o rating Bacen com base nos dias de atraso."""
    if days <= 0:
        return "A"
    if days <= 30:
        return "B"
    if days <= 60:
        return "C"
    if days <= 90:
        return "D"
    if days <= 120:
        return "E"
    if days <= 150:
        return "F"
    if days <= 180:
        return "G"
    return "H"


def get_initial_rating(credit_score: float, has_collateral: bool) -> str:
    """Calcula rating inicial com melhoria de um nivel quando ha garantia."""
    if credit_score >= 800:
        rating = "A"
    elif credit_score >= 650:
        rating = "B"
    elif credit_score >= 500:
        rating = "C"
    elif credit_score >= 350:
        rating = "D"
    else:
        rating = "E"

    if has_collateral and rating != "A":
        rating = RATING_ORDER[max(0, RATING_ORDER.index(rating) - 1)]
    return rating


def create_risk_classification(
    db: Session,
    bank_id: int,
    *,
    loan_id: int | None = None,
    card_id: int | None = None,
    credit_score: float = 500,
    has_collateral: bool = False,
) -> CreditRiskClassification:
    """Cria a classificacao inicial da operacao."""
    rating = get_initial_rating(credit_score, has_collateral)
    classification = CreditRiskClassification(
        bank_id=bank_id,
        loan_id=loan_id,
        card_id=card_id,
        classification=rating,
        provision_percentage=RATING_TABLE[rating]["provision"],
        days_overdue=0,
        reason="initial_rating",
    )
    db.add(classification)
    db.flush()
    return classification


def reclassify_by_overdue(db: Session, bank_id: int) -> dict[str, int]:
    """Reclassifica operacoes com base no atraso observado."""
    stats = {"reclassified": 0, "upgrades": 0, "downgrades": 0}
    classifications = db.scalars(
        select(CreditRiskClassification).where(CreditRiskClassification.bank_id == bank_id)
    ).all()

    for classification in classifications:
        days_overdue = _get_days_overdue(db, classification)
        new_rating = get_rating_for_days_overdue(days_overdue)
        current_idx = RATING_ORDER.index(classification.classification)
        new_idx = RATING_ORDER.index(new_rating)

        classification.days_overdue = days_overdue
        if new_idx <= current_idx:
            continue

        classification.previous_classification = classification.classification
        classification.classification = new_rating
        classification.provision_percentage = RATING_TABLE[new_rating]["provision"]
        classification.reason = "overdue_migration"
        stats["reclassified"] += 1
        stats["downgrades"] += 1

    db.flush()
    return stats


def calculate_total_provision(db: Session, bank_id: int) -> float:
    """Soma a provisao requerida para toda a carteira classificada."""
    total = 0.0
    classifications = db.scalars(
        select(CreditRiskClassification).where(CreditRiskClassification.bank_id == bank_id)
    ).all()
    for classification in classifications:
        balance = _get_operation_balance(db, classification)
        total += balance * classification.provision_percentage
    return round(total, 2)


def get_portfolio_by_rating(db: Session, bank_id: int) -> dict[str, dict[str, float | int]]:
    """Retorna composicao da carteira por rating."""
    portfolio = {
        rating: {"count": 0, "balance": 0.0, "provision": 0.0}
        for rating in RATING_ORDER
    }
    classifications = db.scalars(
        select(CreditRiskClassification).where(CreditRiskClassification.bank_id == bank_id)
    ).all()

    for classification in classifications:
        balance = _get_operation_balance(db, classification)
        rating_bucket = portfolio[classification.classification]
        rating_bucket["count"] += 1
        rating_bucket["balance"] = round(float(rating_bucket["balance"]) + balance, 2)
        rating_bucket["provision"] = round(
            float(rating_bucket["provision"]) + (balance * classification.provision_percentage),
            2,
        )

    return portfolio


def _get_days_overdue(db: Session, classification: CreditRiskClassification) -> int:
    if classification.loan_id is not None:
        loan = db.get(Loan, classification.loan_id)
        if loan is not None and loan.status in {"overdue", "defaulted"}:
            return max(0, loan.missed_payments) * 30
        return 0

    if classification.card_id is not None:
        card = db.get(CreditCardAccount, classification.card_id)
        if card is None or card.status not in {"overdue", "blocked", "defaulted"}:
            return 0
        overdue_count = db.scalar(
            select(func.count(CreditCardInvoice.id)).where(
                CreditCardInvoice.card_id == classification.card_id,
                CreditCardInvoice.status.in_(["missed", "overdue", "defaulted"]),
            )
        ) or 0
        if overdue_count == 0:
            overdue_count = db.scalar(
                select(func.count(CreditCardInvoice.id)).where(
                    CreditCardInvoice.card_id == classification.card_id,
                    CreditCardInvoice.missed_cycles > 0,
                )
            ) or 0
        return overdue_count * 30

    return 0


def _get_operation_balance(db: Session, classification: CreditRiskClassification) -> float:
    if classification.loan_id is not None:
        loan = db.get(Loan, classification.loan_id)
        if loan is None or loan.status == "paid_off":
            return 0.0
        return round(float(loan.remaining_balance or loan.amount or 0.0), 2)

    if classification.card_id is not None:
        card = db.get(CreditCardAccount, classification.card_id)
        if card is None or card.status == "cancelled":
            return 0.0
        return round(float(card.used_amount or 0.0), 2)

    return 0.0
