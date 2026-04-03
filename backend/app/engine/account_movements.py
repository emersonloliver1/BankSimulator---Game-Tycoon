"""Simulate daily financial movements for portfolio clients with accounts.

Runs once per game-day (at end of afternoon) to create realistic balance activity:
- Salary deposits (concentrated around specific days, like real payroll)
- Recurring bills (rent, utilities, subscriptions)
- Random spending proportional to income
- Small random deposits (transfers, PIX received)
"""

from __future__ import annotations

import random
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Account, Client


def simulate_daily_movements(db: Session, bank_id: int, current_day: int) -> dict:
    """Generate realistic financial movements for all accounts belonging to bank clients."""

    accounts = db.execute(
        select(Account)
        .join(Client, Client.id == Account.client_id)
        .where(Client.bank_id == bank_id, Client.is_bank_client.is_(True))
    ).scalars().all()

    if not accounts:
        return {"deposits": 0, "withdrawals": 0, "total_deposited": 0.0, "total_withdrawn": 0.0}

    client_ids = list({a.client_id for a in accounts})
    clients = db.execute(
        select(Client).where(Client.id.in_(client_ids))
    ).scalars().all()
    income_map = {c.id: c.income for c in clients}

    total_deposited = 0.0
    total_withdrawn = 0.0
    deposit_count = 0
    withdrawal_count = 0

    # Salary day: day 1 or day 5 of the week (simulates monthly payroll)
    is_salary_day = current_day in (1, 5)

    for account in accounts:
        income = income_map.get(account.client_id, 3000.0)
        monthly_income = max(income, 1500.0)

        # --- Salary deposit (on salary days for checking/salary accounts) ---
        if account.account_type in ("checking", "salary") and is_salary_day:
            # Full monthly salary deposited on payday
            salary = round(monthly_income * random.uniform(0.95, 1.05), 2)
            account.balance = round(account.balance + salary, 2)
            total_deposited += salary
            deposit_count += 1

        # --- Recurring bills (rent, utilities - concentrated on days 1-2) ---
        if account.account_type == "checking" and current_day <= 2:
            # Rent: ~30% of income
            if current_day == 1 and account.balance > 0:
                rent = round(monthly_income * random.uniform(0.25, 0.35), 2)
                rent = min(rent, account.balance)
                account.balance = round(account.balance - rent, 2)
                total_withdrawn += rent
                withdrawal_count += 1

            # Utilities (light, water, internet): ~8% of income
            if current_day == 2 and account.balance > 0:
                utilities = round(monthly_income * random.uniform(0.05, 0.12), 2)
                utilities = min(utilities, account.balance)
                account.balance = round(account.balance - utilities, 2)
                total_withdrawn += utilities
                withdrawal_count += 1

        # --- Daily spending (food, transport, misc) based on INCOME not balance ---
        if account.account_type == "checking" and account.balance > 10:
            # Daily budget = ~3% of monthly income (30 days)
            daily_budget = monthly_income / 30
            spend = round(daily_budget * random.uniform(0.3, 1.5), 2)
            spend = min(spend, account.balance)
            if spend >= 1.0:
                account.balance = round(account.balance - spend, 2)
                total_withdrawn += spend
                withdrawal_count += 1

        # --- Small random deposit (PIX received, freelance) ---
        if random.random() < 0.10:
            small_deposit = round(monthly_income * random.uniform(0.01, 0.08), 2)
            account.balance = round(account.balance + small_deposit, 2)
            total_deposited += small_deposit
            deposit_count += 1

        # --- Savings yield (poupança: ~0.5% monthly = ~0.023% daily) ---
        if account.account_type == "savings" and account.balance > 0:
            daily_yield = round(account.balance * 0.00023, 2)
            if daily_yield >= 0.01:
                account.balance = round(account.balance + daily_yield, 2)
                total_deposited += daily_yield

    return {
        "deposits": deposit_count,
        "withdrawals": withdrawal_count,
        "total_deposited": round(total_deposited, 2),
        "total_withdrawn": round(total_withdrawn, 2),
    }
