from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Account


def _calc_check_digit(digits: str) -> int:
    weights = list(range(2, len(digits) + 2))
    total = sum(int(digit) * weight for digit, weight in zip(reversed(digits), weights))
    remainder = total % 11
    if remainder < 2:
        return 0
    return 11 - remainder


def generate_account_number(db: Session, agency_id: int) -> str:
    agency_code = str(agency_id).zfill(4)
    prefix = f"{agency_code}-"
    last_account = db.scalar(
        select(Account.account_number)
        .where(Account.account_number.is_not(None), Account.account_number.like(f"{prefix}%"))
        .order_by(Account.account_number.desc())
        .limit(1)
    )

    next_sequence = 1
    if last_account:
        next_sequence = int(last_account.split("-")[1]) + 1

    sequence = str(next_sequence).zfill(6)
    check_digit = _calc_check_digit(f"{agency_code}{sequence}")
    return f"{agency_code}-{sequence}-{check_digit}"


def backfill_account_numbers(db: Session) -> int:
    accounts = db.scalars(
        select(Account)
        .where(Account.account_number.is_(None))
        .order_by(Account.agency_id.asc(), Account.id.asc())
    ).all()

    count = 0
    for account in accounts:
        account.account_number = generate_account_number(db, account.agency_id)
        count += 1

    db.flush()
    return count
