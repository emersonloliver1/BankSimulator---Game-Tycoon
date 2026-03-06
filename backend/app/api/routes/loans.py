from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.engine.simulation import evaluate_loan_request, process_client_service
from app.models.client import Client
from app.models.loan import Loan
from app.schemas.loan import (
    ApproveLoanRequest,
    ApproveLoanResponse,
    DenyLoanRequest,
    EvaluateLoanRequest,
    EvaluateLoanResponse,
    LoanRead,
    LoansResponse,
)


router = APIRouter(prefix="/game", tags=["loans"])


@router.post("/{session_id}/loan/evaluate", response_model=EvaluateLoanResponse)
def evaluate_loan(session_id: int, payload: EvaluateLoanRequest, db: Session = Depends(get_db)) -> EvaluateLoanResponse:
    client = db.get(Client, payload.client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")
    try:
        result = evaluate_loan_request(db, payload.client_id, payload.product_id, payload.amount, payload.term)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return EvaluateLoanResponse.model_validate(result)


@router.post("/{session_id}/loan/approve", response_model=ApproveLoanResponse)
def approve_loan_route(session_id: int, payload: ApproveLoanRequest, db: Session = Depends(get_db)) -> ApproveLoanResponse:
    client = db.get(Client, payload.client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    evaluation = evaluate_loan_request(db, payload.client_id, payload.product_id, payload.amount, payload.term)
    if not evaluation["approved"]:
        raise HTTPException(status_code=400, detail=evaluation)

    try:
        result = process_client_service(
            db=db,
            session_id=session_id,
            client_id=payload.client_id,
            action={
                "type": "approve_loan",
                "product_id": payload.product_id,
                "amount": payload.amount,
                "term": payload.term,
                "rate": payload.rate or evaluation["suggested_rate"],
            },
        )
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc

    loan_id = result.get("loan_id")
    loan = db.get(Loan, loan_id)
    if loan is None:
        raise HTTPException(status_code=500, detail="Loan approval did not create a loan")
    return ApproveLoanResponse(loan=LoanRead.model_validate(loan), evaluation=EvaluateLoanResponse.model_validate(evaluation))


@router.post("/{session_id}/loan/deny", response_model=dict)
def deny_loan(session_id: int, payload: DenyLoanRequest, db: Session = Depends(get_db)) -> dict:
    client = db.get(Client, payload.client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")
    result = process_client_service(db=db, session_id=session_id, client_id=payload.client_id, action={"type": "deny_loan"})
    if payload.reason:
        result["reason"] = payload.reason
    return result


@router.get("/{session_id}/loans", response_model=LoansResponse)
def list_active_loans(session_id: int, db: Session = Depends(get_db)) -> LoansResponse:
    loans = db.scalars(
        select(Loan).join(Client, Client.id == Loan.client_id).where(Client.game_session_id == session_id, Loan.status == "active")
    ).all()
    return LoansResponse(loans=[LoanRead.model_validate(loan) for loan in loans])
