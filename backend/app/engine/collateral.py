"""Engine de gestao de garantias para operacoes de credito."""

from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.loan import Collateral, CreditRiskClassification, Loan

MAX_LTV = {
    "real_estate": 0.80,
    "vehicle": 0.70,
    "receivables": 0.60,
    "financial_investment": 0.90,
    "payroll": 1.00,
    "none": 0.0,
}

RECOVERY_RATE = {
    "real_estate": 0.70,
    "vehicle": 0.50,
    "receivables": 0.40,
    "financial_investment": 0.85,
    "payroll": 0.90,
    "none": 0.0,
}

EXECUTION_DAYS = {
    "real_estate": 15,
    "vehicle": 10,
    "receivables": 5,
    "financial_investment": 3,
    "payroll": 1,
    "none": 0,
}

RATE_DISCOUNT = {
    "real_estate": 0.40,
    "vehicle": 0.30,
    "receivables": 0.20,
    "financial_investment": 0.35,
    "payroll": 0.25,
    "none": 0.0,
}


def validate_collateral(collateral_type: str, appraised_value: float, loan_amount: float) -> dict[str, float | bool]:
    """Valida aderencia da garantia ao valor solicitado."""
    normalized_type = collateral_type if collateral_type in MAX_LTV else "none"
    if normalized_type == "none":
        return {
            "valid": True,
            "ltv": 0.0,
            "max_amount": 0.0,
            "max_ltv": 0.0,
            "rate_discount": 0.0,
        }

    max_ltv = MAX_LTV[normalized_type]
    safe_value = max(appraised_value, 1.0)
    max_amount = appraised_value * max_ltv
    actual_ltv = loan_amount / safe_value
    return {
        "valid": actual_ltv <= max_ltv,
        "ltv": round(actual_ltv, 4),
        "max_amount": round(max_amount, 2),
        "max_ltv": max_ltv,
        "rate_discount": RATE_DISCOUNT[normalized_type],
    }


def create_collateral(
    db: Session,
    bank_id: int,
    loan_id: int,
    collateral_type: str,
    appraised_value: float,
    loan_amount: float,
    description: str = "",
) -> Collateral:
    """Cria garantia vinculada ao emprestimo."""
    normalized_type = collateral_type if collateral_type in MAX_LTV else "none"
    ltv_ratio = loan_amount / max(appraised_value, 1.0) if normalized_type != "none" else 0.0
    collateral = Collateral(
        bank_id=bank_id,
        loan_id=loan_id,
        type=normalized_type,
        description=description,
        appraised_value=round(appraised_value, 2),
        ltv_ratio=round(ltv_ratio, 4),
        status="active",
    )
    db.add(collateral)
    db.flush()
    return collateral


def execute_collateral(db: Session, collateral: Collateral) -> float:
    """Executa garantia e retorna valor recuperado."""
    if collateral.status != "active" or collateral.type == "none":
        return 0.0

    recovered = round(collateral.appraised_value * RECOVERY_RATE.get(collateral.type, 0.0), 2)
    collateral.status = "executed"
    collateral.executed_at = datetime.now(UTC).replace(tzinfo=None)
    collateral.recovery_amount = recovered
    db.flush()
    return recovered


def process_collateral_executions(db: Session, bank_id: int, current_day: int) -> dict[str, float | int]:
    """Executa garantias de operacoes classificadas em H."""
    del current_day

    stats = {"executed": 0, "total_recovered": 0.0}
    classifications = db.scalars(
        select(CreditRiskClassification).where(
            CreditRiskClassification.bank_id == bank_id,
            CreditRiskClassification.classification == "H",
            CreditRiskClassification.loan_id.is_not(None),
        )
    ).all()

    for classification in classifications:
        collateral = db.scalar(
            select(Collateral).where(
                Collateral.loan_id == classification.loan_id,
                Collateral.status == "active",
                Collateral.type != "none",
            )
        )
        if collateral is None:
            continue

        recovered = execute_collateral(db, collateral)
        if recovered <= 0:
            continue

        loan = db.get(Loan, classification.loan_id)
        if loan is not None:
            loan.remaining_balance = round(max((loan.remaining_balance or loan.amount or 0.0) - recovered, 0.0), 2)
        stats["executed"] += 1
        stats["total_recovered"] = round(float(stats["total_recovered"]) + recovered, 2)

    db.flush()
    return stats
