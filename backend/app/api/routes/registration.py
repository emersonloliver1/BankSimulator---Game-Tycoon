from __future__ import annotations

from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.models.bank import Bank
from app.engine.registration import (
    complete_registration,
    consult_serasim,
    credit_defense,
    evaluate_registration,
    override_decision,
    verify_income,
)
from app.models.client import Client
from app.models.game import GameSession
from app.schemas.client import (
    CompleteRegistrationRequest,
    CreditDefenseResponse,
    IncomeVerificationResponse,
    QuickLoanContractRequest,
    RegistrationDecisionResponse,
    RegistrationOverrideRequest,
    SerasimConsultResponse,
)


router = APIRouter(prefix="/game", tags=["registration"])


def _get_session_and_client(db: Session, session_id: int, client_id: int) -> tuple[GameSession, Client]:
    session = db.get(GameSession, session_id)
    client = db.get(Client, client_id)
    if session is None or client is None:
        raise HTTPException(status_code=404, detail="Not found")
    # Allow clients from same session OR same bank (portfolio)
    if client.game_session_id != session_id and client.bank_id != session.bank_id:
        raise HTTPException(status_code=404, detail="Not found")
    return session, client


@router.post("/{session_id}/client/{client_id}/verify-income", response_model=IncomeVerificationResponse)
def verify_client_income(session_id: int, client_id: int, db: Session = Depends(get_db)) -> IncomeVerificationResponse:
    session, client = _get_session_and_client(db, session_id, client_id)
    _ = session
    result = verify_income(client)
    db.commit()
    return IncomeVerificationResponse.model_validate(result)


@router.post("/{session_id}/client/{client_id}/consult-serasim", response_model=SerasimConsultResponse)
def consult_client_serasim(session_id: int, client_id: int, db: Session = Depends(get_db)) -> SerasimConsultResponse:
    session, client = _get_session_and_client(db, session_id, client_id)
    result = consult_serasim(db, session, client)
    db.commit()
    return SerasimConsultResponse.model_validate(result)


@router.post("/{session_id}/client/{client_id}/evaluate-registration", response_model=RegistrationDecisionResponse)
def evaluate_client_registration(
    session_id: int,
    client_id: int,
    db: Session = Depends(get_db),
) -> RegistrationDecisionResponse:
    session, client = _get_session_and_client(db, session_id, client_id)
    result = evaluate_registration(db, session, client)
    db.commit()
    return RegistrationDecisionResponse.model_validate(result)


@router.post("/{session_id}/client/{client_id}/complete-registration")
def complete_client_registration(
    session_id: int,
    client_id: int,
    approved: bool,
    payload: CompleteRegistrationRequest | None = Body(None),
    db: Session = Depends(get_db),
) -> dict:
    # Eagerly load agencies for cross-sell card creation
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    client = db.get(Client, client_id)
    if session is None or client is None:
        raise HTTPException(status_code=404, detail="Not found")
    if client.game_session_id != session_id and client.bank_id != session.bank_id:
        raise HTTPException(status_code=404, detail="Not found")
    cross_sell_ids = payload.cross_sell_ids if payload else []
    result = complete_registration(db, session, client, approved, cross_sell_ids)
    db.commit()
    return {
        "success": True,
        "is_bank_client": client.is_bank_client,
        "created_accounts": result["created_accounts"],
        "created_products": result["created_products"],
        "pre_approved_loans": result.get("pre_approved_loans", []),
    }


@router.post("/{session_id}/client/{client_id}/override")
def override_registration(
    session_id: int,
    client_id: int,
    payload: RegistrationOverrideRequest,
    db: Session = Depends(get_db),
) -> dict:
    session, client = _get_session_and_client(db, session_id, client_id)
    result = override_decision(db, session, client, payload.approve)
    db.commit()
    return result


@router.post("/{session_id}/client/{client_id}/credit-defense", response_model=CreditDefenseResponse)
def request_credit_defense(
    session_id: int,
    client_id: int,
    db: Session = Depends(get_db),
) -> CreditDefenseResponse:
    session, client = _get_session_and_client(db, session_id, client_id)
    result = credit_defense(db, session, client)
    db.commit()
    return CreditDefenseResponse.model_validate(result)


@router.post("/{session_id}/client/{client_id}/quick-loan-contract")
def quick_loan_contract(
    session_id: int,
    client_id: int,
    payload: QuickLoanContractRequest,
    db: Session = Depends(get_db),
):
    from app.engine.registration import quick_contract_loan as do_quick_contract

    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    client = db.get(Client, client_id)
    if client is None or client.game_session_id != session_id:
        raise HTTPException(status_code=404, detail="Client not found")

    if not client.is_bank_client:
        raise HTTPException(status_code=400, detail="Cliente nao e correntista do banco")

    try:
        result = do_quick_contract(db, session, client, payload.product_id)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
    if not result.get("success"):
        raise HTTPException(status_code=400, detail=result.get("message", "Erro na contratacao"))

    db.commit()
    return result
