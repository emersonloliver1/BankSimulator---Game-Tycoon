from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.utils import clamp
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import Loan


def _clamp(value: int, minimum: int, maximum: int) -> int:
    return int(clamp(value, minimum, maximum))


def update_internal_scores(db: Session, session: GameSession) -> None:
    clients = db.scalars(
        select(Client).where(
            Client.bank_id == session.bank_id,
            Client.is_bank_client.is_(True),
        )
    ).all()

    for client in clients:
        delta = 1

        loans = db.scalars(select(Loan).where(Loan.client_id == client.id, Loan.status == "active")).all()
        for loan in loans:
            if loan.payments_made > 0:
                delta += 2

        overdue_loans = db.scalars(select(Loan).where(Loan.client_id == client.id, Loan.status == "overdue")).all()
        delta -= len(overdue_loans) * 5

        defaulted_loans = db.scalars(select(Loan).where(Loan.client_id == client.id, Loan.status == "defaulted")).all()
        delta -= len(defaulted_loans) * 15

        accounts = db.scalars(select(Account).where(Account.client_id == client.id)).all()
        if len(accounts) >= 2:
            delta += 1

        client.internal_score = _clamp(client.internal_score + delta, 0, 100)

    db.flush()


def adjust_score_for_event(client: Client, event_type: str, positive: bool) -> None:
    adjustments = {
        "payment_on_time": 2,
        "late_payment": -5,
        "default": -15,
        "new_product": 3,
        "complaint": -3,
        "complaint_resolved": 1,
    }
    delta = adjustments.get(event_type, 0)
    if not positive:
        delta = -abs(delta)
    client.internal_score = _clamp(client.internal_score + delta, 0, 100)


def get_effective_credit_score(client: Client) -> float:
    """Prioriza score comportamental quando existir, mantendo fallback atual."""
    return float(client.behavioral_score or client.serasim_score or client.credit_score or 0)
