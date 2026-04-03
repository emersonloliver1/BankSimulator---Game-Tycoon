from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.client_recommendations import get_client_product_recommendations
from app.engine.simulation import process_client_service
from app.models.bank import Bank
from app.models.client import Client
from app.models.employee import Employee
from app.models.game import GameSession
from app.models.loan import Product
from app.schemas.client import ClientRead, PortfolioResponse, QueueResponse, ServeClientAction, ServiceResult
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
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    # Try by game_session_id first, then by bank_id (for portfolio clients)
    client = db.execute(
        select(Client)
        .options(joinedload(Client.accounts))
        .where(Client.id == client_id, Client.game_session_id == session_id)
    ).unique().scalar_one_or_none()

    if client is None:
        client = db.execute(
            select(Client)
            .options(joinedload(Client.accounts))
            .where(Client.id == client_id, Client.bank_id == session.bank_id)
        ).unique().scalar_one_or_none()

    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")
    return ClientRead.model_validate(client)


@router.get("/{session_id}/client/{client_id}/recommendations")
def get_product_recommendations(session_id: int, client_id: int, db: Session = Depends(get_db)) -> dict:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    client = db.execute(
        select(Client)
        .options(joinedload(Client.accounts), joinedload(Client.loans), joinedload(Client.credit_cards))
        .where(Client.id == client_id, Client.game_session_id == session_id)
    ).unique().scalar_one_or_none()

    if client is None:
        client = db.execute(
            select(Client)
            .options(joinedload(Client.accounts), joinedload(Client.loans), joinedload(Client.credit_cards))
            .where(Client.id == client_id, Client.bank_id == session.bank_id)
        ).unique().scalar_one_or_none()

    if client is None:
        raise HTTPException(status_code=404, detail="Client not found")

    products = db.scalars(
        select(Product).where(Product.bank_id == session.bank_id, Product.is_active.is_(True))
    ).all()

    return get_client_product_recommendations(client, products)


@router.get("/{session_id}/portfolio", response_model=PortfolioResponse)
def get_portfolio(session_id: int, db: Session = Depends(get_db)) -> PortfolioResponse:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    clients = db.scalars(
        select(Client).where(
            Client.bank_id == session.bank_id,
            Client.is_bank_client.is_(True),
        )
    ).all()

    agency = session.bank.agencies[0]
    employee_count = db.scalar(select(func.count(Employee.id)).where(Employee.agency_id == agency.id)) or 0
    limit = (agency.level * 50) + (employee_count * 20)

    return PortfolioResponse(
        clients=[ClientRead.model_validate(client) for client in clients],
        total=len(clients),
        limit=limit,
    )
