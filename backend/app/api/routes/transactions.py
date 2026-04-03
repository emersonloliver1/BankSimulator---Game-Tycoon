from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.models.game import GameSession
from app.models.transaction import BankTransaction
from app.models.user import User
from app.schemas.transaction import TransactionCreateRequest, TransactionRead, TransactionsResponse


router = APIRouter(prefix="/game", tags=["transactions"])


def _get_accessible_session(db: Session, session_id: int, user: User | None) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.user_id is not None and (user is None or session.user_id != user.id):
        raise HTTPException(status_code=403, detail="Session not available for this user")
    return session


@router.get("/{session_id}/transactions", response_model=TransactionsResponse)
def list_transactions(
    session_id: int,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
) -> TransactionsResponse:
    _get_accessible_session(db, session_id, user)
    rows = db.scalars(
        select(BankTransaction)
        .where(BankTransaction.game_session_id == session_id)
        .order_by(BankTransaction.event_time.asc(), BankTransaction.id.asc())
    ).all()
    return TransactionsResponse(transactions=[TransactionRead.model_validate(row) for row in rows])


@router.post("/{session_id}/transactions", response_model=TransactionRead, status_code=status.HTTP_201_CREATED)
def create_transaction(
    session_id: int,
    payload: TransactionCreateRequest,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
) -> TransactionRead:
    session = _get_accessible_session(db, session_id, user)
    tx = BankTransaction(
        game_session_id=session.id,
        bank_id=session.bank_id,
        type=payload.type,
        category=payload.category,
        description=payload.description,
        amount=abs(payload.amount),
        day=payload.day,
        period=payload.period,
    )
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return TransactionRead.model_validate(tx)

