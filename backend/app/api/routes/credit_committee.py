from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.engine.credit_committee import list_pending_credit_committee_cases, submit_credit_committee_case
from app.models.client import Client
from app.models.game import GameSession
from app.schemas.client import CreditCommitteeCaseRead, CreditCommitteeSubmitRequest, CreditCommitteeSubmitResponse


router = APIRouter(prefix="/game", tags=["credit-committee"])


def _get_session_and_client(db: Session, session_id: int, client_id: int) -> tuple[GameSession, Client]:
    session = db.get(GameSession, session_id)
    client = db.get(Client, client_id)
    if session is None or client is None:
        raise HTTPException(status_code=404, detail="Not found")
    if client.game_session_id != session_id and client.bank_id != session.bank_id:
        raise HTTPException(status_code=404, detail="Not found")
    return session, client


@router.post("/{session_id}/client/{client_id}/credit-committee/submit", response_model=CreditCommitteeSubmitResponse)
def submit_credit_committee(
    session_id: int,
    client_id: int,
    payload: CreditCommitteeSubmitRequest,
    db: Session = Depends(get_db),
) -> CreditCommitteeSubmitResponse:
    session, client = _get_session_and_client(db, session_id, client_id)
    result = submit_credit_committee_case(db, session, client, payload.model_dump(exclude_none=True))
    db.commit()
    return CreditCommitteeSubmitResponse.model_validate(result)


@router.get("/{session_id}/credit-committee/pending", response_model=list[CreditCommitteeCaseRead])
def get_pending_credit_committee_cases(session_id: int, db: Session = Depends(get_db)) -> list[CreditCommitteeCaseRead]:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    result = list_pending_credit_committee_cases(db, session_id)
    return [CreditCommitteeCaseRead.model_validate(item) for item in result]
