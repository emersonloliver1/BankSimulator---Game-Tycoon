from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.simulation import process_client_service
from app.models.client import Client
from app.models.game import GameSession
from app.schemas.client import ClientRead, QueueResponse, ServeClientAction, ServiceResult
from app.schemas.game import QueueClientSummary


router = APIRouter(prefix="/game", tags=["clients"])


@router.get("/{session_id}/queue", response_model=QueueResponse)
def get_client_queue(session_id: int, db: Session = Depends(get_db)) -> QueueResponse:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    queue = db.scalars(
        select(Client).where(
            Client.game_session_id == session_id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
            Client.status.in_(["waiting", "being_served"]),
        )
    ).all()
    return QueueResponse(
        session_id=session_id,
        current_day=session.current_day,
        current_period=session.current_period,
        queue=[QueueClientSummary.model_validate(client) for client in queue],
    )


@router.post("/{session_id}/serve/{client_id}", response_model=ServiceResult)
def serve_client(session_id: int, client_id: int, payload: ServeClientAction, db: Session = Depends(get_db)) -> ServiceResult:
    try:
        result = process_client_service(session_id=session_id, client_id=client_id, action=payload.model_dump(exclude_none=True), db=db)
    except ValueError as exc:
        status_code = 404 if "not found" in str(exc).lower() else 400
        raise HTTPException(status_code=status_code, detail=str(exc)) from exc
    return ServiceResult.model_validate(result)


@router.get("/{session_id}/client/{client_id}", response_model=ClientRead)
def get_client(session_id: int, client_id: int, db: Session = Depends(get_db)) -> ClientRead:
    client = db.execute(
        select(Client)
        .options(joinedload(Client.accounts))
        .where(Client.id == client_id, Client.game_session_id == session_id)
    ).unique().scalar_one_or_none()
    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return ClientRead.model_validate(client)
