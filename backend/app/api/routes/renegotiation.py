from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.renegotiation import (
    preview_card_renegotiation,
    preview_loan_renegotiation,
    submit_card_renegotiation,
    submit_loan_renegotiation,
)
from app.models.bank import Agency, Bank
from app.models.game import GameSession
from app.models.loan import CreditCardAccount, Loan
from app.schemas.renegotiation import (
    RenegotiationPreviewRead,
    RenegotiationSubmitRequest,
    RenegotiationSubmitResponse,
)


router = APIRouter(prefix="/game", tags=["renegotiation"])


def _get_session(db: Session, session_id: int) -> GameSession:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.get("/{session_id}/loan/{loan_id}/renegotiation/preview", response_model=RenegotiationPreviewRead)
def loan_preview(session_id: int, loan_id: int, db: Session = Depends(get_db)) -> RenegotiationPreviewRead:
    session = _get_session(db, session_id)
    loan = db.execute(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .options(joinedload(Loan.client), joinedload(Loan.product), joinedload(Loan.payments), joinedload(Loan.agency))
        .where(Loan.id == loan_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if loan is None:
        raise HTTPException(status_code=404, detail="Loan not found")
    return preview_loan_renegotiation(db, loan, session.current_day)


@router.post("/{session_id}/loan/{loan_id}/renegotiation/submit", response_model=RenegotiationSubmitResponse)
def loan_submit(
    session_id: int,
    loan_id: int,
    payload: RenegotiationSubmitRequest,
    db: Session = Depends(get_db),
) -> RenegotiationSubmitResponse:
    session = _get_session(db, session_id)
    loan = db.execute(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .options(joinedload(Loan.client), joinedload(Loan.product), joinedload(Loan.payments), joinedload(Loan.agency))
        .where(Loan.id == loan_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if loan is None:
        raise HTTPException(status_code=404, detail="Loan not found")
    result = submit_loan_renegotiation(
        db,
        loan,
        session.bank,
        session.current_day,
        session.week_number,
        payload,
        origin="backoffice",
    )
    db.commit()
    return result


@router.get("/{session_id}/card/{card_id}/renegotiation/preview", response_model=RenegotiationPreviewRead)
def card_preview(session_id: int, card_id: int, db: Session = Depends(get_db)) -> RenegotiationPreviewRead:
    session = _get_session(db, session_id)
    card = db.execute(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(
            joinedload(CreditCardAccount.client),
            joinedload(CreditCardAccount.product),
            joinedload(CreditCardAccount.invoices),
            joinedload(CreditCardAccount.agency),
        )
        .where(CreditCardAccount.id == card_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found")
    return preview_card_renegotiation(db, card)


@router.post("/{session_id}/card/{card_id}/renegotiation/submit", response_model=RenegotiationSubmitResponse)
def card_submit(
    session_id: int,
    card_id: int,
    payload: RenegotiationSubmitRequest,
    db: Session = Depends(get_db),
) -> RenegotiationSubmitResponse:
    session = _get_session(db, session_id)
    card = db.execute(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(
            joinedload(CreditCardAccount.client),
            joinedload(CreditCardAccount.product),
            joinedload(CreditCardAccount.invoices),
            joinedload(CreditCardAccount.agency),
        )
        .where(CreditCardAccount.id == card_id, Agency.bank_id == session.bank_id)
    ).unique().scalar_one_or_none()
    if card is None:
        raise HTTPException(status_code=404, detail="Card not found")
    result = submit_card_renegotiation(
        db,
        card,
        session.bank,
        session.current_day,
        session.week_number,
        payload,
        origin="backoffice",
    )
    db.commit()
    return result
