from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.client import Account, Client
from app.models.game import GameSession


def get_absolute_day(session: GameSession) -> int:
    from app.config import settings

    return (session.week_number - 1) * settings.days_per_session + session.current_day


def increase_deposit_liabilities(bank: Bank, amount: float) -> None:
    if amount <= 0:
        return
    current = float(getattr(bank, "deposit_liabilities", 0.0) or 0.0)
    bank.deposit_liabilities = round(current + amount, 2)


def decrease_deposit_liabilities(bank: Bank, amount: float) -> None:
    if amount <= 0:
        return
    current = float(getattr(bank, "deposit_liabilities", 0.0) or 0.0)
    bank.deposit_liabilities = round(max(0.0, current - amount), 2)


def increase_cdb_liabilities(bank: Bank, amount: float) -> None:
    if amount <= 0:
        return
    current = float(getattr(bank, "cdb_liabilities", 0.0) or 0.0)
    bank.cdb_liabilities = round(current + amount, 2)


def decrease_cdb_liabilities(bank: Bank, amount: float) -> None:
    if amount <= 0:
        return
    current = float(getattr(bank, "cdb_liabilities", 0.0) or 0.0)
    bank.cdb_liabilities = round(max(0.0, current - amount), 2)


def reconcile_deposit_liabilities(db: Session, bank: Bank) -> float:
    """Recalculate deposit_liabilities from actual account balances.

    This ensures the liability field never drifts from reality.
    Returns the adjustment amount (positive = liabilities were understated).
    """
    actual_total = db.scalar(
        select(func.coalesce(func.sum(Account.balance), 0.0))
        .join(Client, Client.id == Account.client_id)
        .where(Client.bank_id == bank.id)
    ) or 0.0
    actual_total = round(float(actual_total), 2)

    old_value = round(float(bank.deposit_liabilities or 0.0), 2)
    adjustment = round(actual_total - old_value, 2)
    bank.deposit_liabilities = actual_total

    # Capital must also be adjusted: if liabilities grew without matching
    # capital inflow, the bank effectively received deposits that weren't tracked
    if adjustment != 0:
        bank.capital = round(bank.capital + adjustment, 2)

    return adjustment
