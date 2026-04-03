from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.accounting import (
    decrease_cdb_liabilities,
    decrease_deposit_liabilities,
    increase_deposit_liabilities,
)
from app.models.bank import Bank
from app.models.client import Account
from app.models.loan import CDBInvestment, InsurancePolicy


def process_daily_insurance(db: Session, bank_id: int, current_day: int) -> dict:
    """Charge monthly insurance premiums every 5 game days."""
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"revenue": 0.0, "charged": 0, "suspended": 0, "cancelled": 0}

    policies = db.scalars(
        select(InsurancePolicy).where(
            InsurancePolicy.bank_id == bank_id,
            InsurancePolicy.status.in_(("active", "suspended")),
        )
    ).all()

    total_revenue = 0.0
    charged = 0
    suspended = 0
    cancelled = 0

    for policy in policies:
        if current_day - policy.last_charged_day < 5:
            continue
        account = db.scalar(
            select(Account).where(Account.client_id == policy.client_id).order_by(Account.balance.desc())
        )
        if account and account.balance >= policy.monthly_premium:
            account.balance = round(account.balance - policy.monthly_premium, 2)
            decrease_deposit_liabilities(bank, policy.monthly_premium)
            bank.capital = round(bank.capital + policy.monthly_premium, 2)
            policy.last_charged_day = current_day
            policy.missed_payments = 0
            if policy.status == "suspended":
                policy.status = "active"
            total_revenue += policy.monthly_premium
            charged += 1
        else:
            policy.missed_payments += 1
            if policy.missed_payments >= 3:
                policy.status = "cancelled"
                cancelled += 1
            elif policy.missed_payments >= 1:
                policy.status = "suspended"
                suspended += 1

    return {"revenue": round(total_revenue, 2), "charged": charged, "suspended": suspended, "cancelled": cancelled}


def process_daily_cdb(db: Session, bank_id: int, current_day: int) -> dict:
    """Accrue daily interest on CDB investments and mature completed ones."""
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"interest_paid": 0.0, "matured": 0, "accrued": 0}

    investments = db.scalars(
        select(CDBInvestment).where(
            CDBInvestment.bank_id == bank_id,
            CDBInvestment.status == "active",
        )
    ).all()

    total_interest_paid = 0.0
    matured_count = 0
    accrued_count = 0

    for cdb in investments:
        daily_rate = cdb.annual_rate / 252.0
        daily_interest = round(cdb.amount * daily_rate, 4)
        cdb.accrued_interest = round(cdb.accrued_interest + daily_interest, 4)
        accrued_count += 1

        if current_day >= cdb.maturity_day:
            total_payout = round(cdb.amount + cdb.accrued_interest, 2)
            account = db.scalar(
                select(Account).where(Account.client_id == cdb.client_id).order_by(Account.balance.desc())
            )
            if account:
                account.balance = round(account.balance + total_payout, 2)
                increase_deposit_liabilities(bank, total_payout)
            bank.capital = round(bank.capital - cdb.accrued_interest, 2)
            decrease_cdb_liabilities(bank, cdb.amount)
            total_interest_paid += cdb.accrued_interest
            cdb.status = "matured"
            cdb.withdrawn_day = current_day
            matured_count += 1

    return {"interest_paid": round(total_interest_paid, 2), "matured": matured_count, "accrued": accrued_count}
