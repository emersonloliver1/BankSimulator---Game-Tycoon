from __future__ import annotations

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app.engine.simulation import process_client_service
from app.models.loan import Loan
from app.schemas.loan import ApproveLoanResponse, EvaluateLoanResponse, LoanRead


def approve_proposed_loan(
    db: Session,
    session_id: int,
    client_id: int,
    product_id: int,
    amount: float,
    term_months: int,
    interest_rate: float,
) -> ApproveLoanResponse:
    result = process_client_service(
        db=db,
        session_id=session_id,
        client_id=client_id,
        action={
            "type": "approve_loan",
            "product_id": product_id,
            "amount": amount,
            "term_months": term_months,
            "rate": interest_rate * 12,  # convert monthly proposal rate to annual
            "skip_evaluation": True,  # proposal already validated + client accepted
        },
    )
    loan_id = result.get("loan_id")
    if not isinstance(loan_id, int):
        evaluation = result.get("evaluation") or {}
        reasons = evaluation.get("reasons", ["reprovado pela politica de credito"])
        raise HTTPException(
            status_code=400,
            detail={
                "approved": False,
                "reasons": reasons,
                "message": "Emprestimo reprovado pela politica de credito do banco",
            },
        )

    loan = db.get(Loan, loan_id)
    if loan is None:
        raise HTTPException(status_code=500, detail="Loan approval did not create a loan")

    evaluation = {
        "approved": True,
        "risk_score": 0.0,
        "suggested_rate": interest_rate * 12,
        "monthly_payment": loan.monthly_payment,
        "reasons": ["proposta aceita pelo cliente"],
    }
    return ApproveLoanResponse(loan=LoanRead.model_validate(loan), evaluation=EvaluateLoanResponse.model_validate(evaluation))
