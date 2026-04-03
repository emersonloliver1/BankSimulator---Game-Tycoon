from __future__ import annotations

import random

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.client_generator import generate_client_queue, generate_returning_clients
from app.engine.utils import clamp
from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import Product


_clamp = clamp


def _close_pending_clients(db: Session, session: GameSession) -> None:
    pending_clients = db.scalars(
        select(Client).where(
            Client.game_session_id == session.id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
            Client.status.in_(["waiting", "being_served"]),
        )
    ).all()

    for client in pending_clients:
        client.status = "left_angry"
        client.satisfaction = int(_clamp(client.satisfaction - 20, 0, 100))
        details = dict(client.demand_details or {})
        details["service_result"] = {
            "success": False,
            "action_type": "timeout",
            "score_change": -8,
            "satisfaction_change": -20,
            "revenue": 0.0,
        }
        client.demand_details = details
        session.bank.reputation = int(_clamp(session.bank.reputation - 2, 0, 100))


def _create_clients_for_period(db: Session, session: GameSession, day: int, period: str) -> list[Client]:
    loan_product_ids = db.scalars(
        select(Product.id).where(
            Product.bank_id == session.bank_id,
            Product.is_active.is_(True),
            Product.product_type.in_(["personal_loan", "payroll_loan"]),
        )
    ).all()
    generated = generate_client_queue(
        session,
        day,
        period,
        loan_product_ids=loan_product_ids,
        db_session=db,
    )
    clients = [Client(**payload) for payload in generated]

    returning = generate_returning_clients(db, session, day, period)
    for ret in returning:
        existing = db.get(Client, ret["client_id"])
        if existing is None:
            continue
        existing.demand_type = ret["demand_type"]
        existing.demand_details = ret["demand_details"]
        existing.session_day = day
        existing.session_period = period
        existing.status = "waiting"
        existing.patience = random.randint(70, 100)
        existing.satisfaction = min(100, existing.satisfaction + 5)
        clients.append(existing)

    db.add_all([client for client in clients if client.id is None])
    db.flush()
    return clients
