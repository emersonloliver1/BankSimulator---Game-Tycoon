"""Engine module for shareholder management, dividends, and IPO."""

from __future__ import annotations

import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import DailyProfitSnapshot, Loan
from app.models.shareholder import DividendPayment, Shareholder, ShareTransaction


INVESTOR_PROFILES = {
    "angel": {
        "name_pool": [
            "Carlos Mendonça", "Ana Beatriz Faria", "Roberto Tanaka",
            "Fernanda Lopes", "Marcos Vieira", "Patrícia Duarte",
        ],
        "min_pct": 5.0,
        "max_pct": 15.0,
        "expected_return": 15.0,
        "patience": 20,
        "valuation_discount": 1.0,
    },
    "venture": {
        "name_pool": [
            "Fundo Inovação BR", "Capital Ventures", "StartUp Capital",
            "Nexus Investimentos", "Prisma VC", "Ápice Capital",
        ],
        "min_pct": 10.0,
        "max_pct": 30.0,
        "expected_return": 25.0,
        "patience": 30,
        "valuation_discount": 0.8,
    },
    "institutional": {
        "name_pool": [
            "Fundo Garantia Nacional", "Previdência Segura", "Banco Central de Investimentos",
            "Fundo Soberano BR", "Patrimônio Asset", "Gestão Institucional SA",
        ],
        "min_pct": 5.0,
        "max_pct": 20.0,
        "expected_return": 10.0,
        "patience": 50,
        "valuation_discount": 1.1,
    },
}


def get_bank_valuation(db: Session, session: GameSession) -> dict:
    """Calculate a robust bank valuation based on multiple factors."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        return {"total": 0, "breakdown": {}}

    # 1. Capital base
    capital_value = max(0, bank.capital)

    # 2. Revenue projection (weekly revenue × 52 × multiplier)
    recent_snapshots = db.scalars(
        select(DailyProfitSnapshot)
        .where(DailyProfitSnapshot.bank_id == bank.id)
        .order_by(DailyProfitSnapshot.day.desc())
        .limit(5)
    ).all()
    avg_daily_revenue = sum(s.total_revenue for s in recent_snapshots) / max(len(recent_snapshots), 1)
    weekly_revenue = avg_daily_revenue * 5
    revenue_value = round(weekly_revenue * 52 * 3, 2)  # 3x annual revenue

    # 3. Loan portfolio value
    active_loans = db.scalars(
        select(Loan).join(Client).where(
            Client.bank_id == bank.id,
            Loan.status.in_(["active", "overdue"]),
        )
    ).all()
    portfolio_value = sum(l.remaining_balance or l.amount for l in active_loans)

    # 4. Client base value
    total_clients = db.scalar(
        select(func.count(Client.id)).where(
            Client.bank_id == bank.id,
            Client.is_bank_client.is_(True),
        )
    ) or 0
    client_value = total_clients * 500  # R$500 per client

    # 5. Reputation premium/discount
    reputation_multiplier = 0.8 + (bank.reputation / 100) * 0.4  # 0.8x to 1.2x

    # 6. Debt discount
    from app.models.interbank import InterbankLoan
    total_debt = db.scalar(
        select(func.coalesce(func.sum(InterbankLoan.remaining_amount), 0.0)).where(
            InterbankLoan.bank_id == bank.id,
            InterbankLoan.status == "active",
        )
    ) or 0.0

    raw_value = capital_value + revenue_value + portfolio_value + client_value
    total_valuation = round((raw_value - total_debt) * reputation_multiplier, 2)

    return {
        "total": max(0, total_valuation),
        "breakdown": {
            "capital": round(capital_value, 2),
            "revenue_projection": round(revenue_value, 2),
            "portfolio": round(portfolio_value, 2),
            "client_base": round(client_value, 2),
            "reputation_multiplier": round(reputation_multiplier, 2),
            "debt": round(total_debt, 2),
        },
    }


def sell_shares(
    db: Session,
    session: GameSession,
    pct: float,
    investor_type: str,
) -> dict:
    """Sell shares of the bank to an investor."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise ValueError("Bank not found")

    if investor_type not in INVESTOR_PROFILES:
        raise ValueError(f"Invalid investor type: {investor_type}")

    profile = INVESTOR_PROFILES[investor_type]

    # Validate share percentage
    pct = max(profile["min_pct"], min(pct, profile["max_pct"]))
    if bank.founder_shares_pct - pct < 30:
        raise ValueError("Não é possível vender mais de 70% do banco. Mínimo de 30% para o fundador.")

    # Calculate investment amount based on valuation
    valuation = get_bank_valuation(db, session)
    investment = round(valuation["total"] * (pct / 100) * profile["valuation_discount"], 2)

    if investment <= 0:
        raise ValueError("Valuation insuficiente para atrair investidores")

    # Create shareholder
    name = random.choice(profile["name_pool"])
    shareholder = Shareholder(
        bank_id=bank.id,
        name=name,
        shareholder_type=investor_type,
        shares_pct=pct,
        invested_amount=investment,
        expected_return_pct=profile["expected_return"],
        satisfaction=70,
        patience=profile["patience"],
        joined_week=session.week_number,
    )
    db.add(shareholder)

    # Record transaction
    transaction = ShareTransaction(
        bank_id=bank.id,
        transaction_type="sell_shares",
        shares_pct=pct,
        amount=investment,
        counterparty=name,
        week=session.week_number,
        day=session.current_day,
    )
    db.add(transaction)

    # Update bank
    bank.capital = round(bank.capital + investment, 2)
    bank.founder_shares_pct = round(bank.founder_shares_pct - pct, 2)
    bank.valuation = round(bank.valuation + investment * 0.5, 2)

    db.flush()

    return {
        "shareholder_id": shareholder.id,
        "name": name,
        "type": investor_type,
        "shares_pct": pct,
        "investment": investment,
        "new_founder_pct": bank.founder_shares_pct,
    }


def buy_back_shares(db: Session, session: GameSession, shareholder_id: int, pct: float) -> dict:
    """Buy back shares from a shareholder."""
    bank = db.get(Bank, session.bank_id)
    shareholder = db.get(Shareholder, shareholder_id)
    if bank is None or shareholder is None:
        raise ValueError("Bank or shareholder not found")
    if shareholder.bank_id != bank.id:
        raise ValueError("Shareholder does not belong to this bank")

    pct = min(pct, shareholder.shares_pct)
    valuation = get_bank_valuation(db, session)
    cost = round(valuation["total"] * (pct / 100) * 1.1, 2)  # 10% premium for buyback

    if bank.capital < cost:
        raise ValueError(f"Capital insuficiente. Necessário: R${cost:,.2f}")

    bank.capital = round(bank.capital - cost, 2)
    bank.founder_shares_pct = round(bank.founder_shares_pct + pct, 2)
    shareholder.shares_pct = round(shareholder.shares_pct - pct, 2)

    if shareholder.shares_pct <= 0.01:
        shareholder.is_active = False
        shareholder.shares_pct = 0

    transaction = ShareTransaction(
        bank_id=bank.id,
        transaction_type="buy_back",
        shares_pct=pct,
        amount=cost,
        counterparty=shareholder.name,
        week=session.week_number,
        day=session.current_day,
    )
    db.add(transaction)

    return {
        "cost": cost,
        "pct_bought": pct,
        "new_founder_pct": bank.founder_shares_pct,
        "shareholder_remaining": shareholder.shares_pct,
    }


def execute_ipo(db: Session, session: GameSession, shares_pct: float) -> dict:
    """Execute an IPO — sell shares to the public market."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise ValueError("Bank not found")
    if bank.is_public:
        raise ValueError("Banco já é público")

    valuation = get_bank_valuation(db, session)
    if valuation["total"] < 20_000_000:
        raise ValueError("Valuation mínimo para IPO: R$20.000.000")
    if bank.reputation < 80:
        raise ValueError("Reputação mínima para IPO: 80")

    shares_pct = max(20, min(shares_pct, 40))
    if bank.founder_shares_pct - shares_pct < 30:
        raise ValueError("Fundador deve manter pelo menos 30% após IPO")

    # IPO premium: 1.2x valuation
    capital_raised = round(valuation["total"] * (shares_pct / 100) * 1.2, 2)

    shareholder = Shareholder(
        bank_id=bank.id,
        name="Mercado Público (B3)",
        shareholder_type="public",
        shares_pct=shares_pct,
        invested_amount=capital_raised,
        expected_return_pct=8.0,
        satisfaction=75,
        patience=100,
        joined_week=session.week_number,
    )
    db.add(shareholder)

    transaction = ShareTransaction(
        bank_id=bank.id,
        transaction_type="ipo",
        shares_pct=shares_pct,
        amount=capital_raised,
        counterparty="IPO - B3",
        week=session.week_number,
        day=session.current_day,
    )
    db.add(transaction)

    bank.capital = round(bank.capital + capital_raised, 2)
    bank.founder_shares_pct = round(bank.founder_shares_pct - shares_pct, 2)
    bank.is_public = True
    bank.ipo_week = session.week_number
    bank.reputation = min(100, bank.reputation + 10)
    bank.valuation = round(valuation["total"] * 1.3, 2)

    return {
        "capital_raised": capital_raised,
        "shares_sold": shares_pct,
        "new_valuation": bank.valuation,
        "new_founder_pct": bank.founder_shares_pct,
    }


def process_weekly_dividends(db: Session, session: GameSession) -> dict:
    """Calculate and pay weekly dividends to shareholders."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        return {"total_paid": 0, "payments": []}

    shareholders = db.scalars(
        select(Shareholder).where(
            Shareholder.bank_id == bank.id,
            Shareholder.is_active.is_(True),
        )
    ).all()

    if not shareholders:
        return {"total_paid": 0, "payments": []}

    # Calculate weekly profit
    snapshots = db.scalars(
        select(DailyProfitSnapshot).where(
            DailyProfitSnapshot.bank_id == bank.id,
            DailyProfitSnapshot.week_number == session.week_number,
        )
    ).all()
    weekly_profit = sum(s.net_profit for s in snapshots)

    if weekly_profit <= 0:
        # No dividends if no profit
        for sh in shareholders:
            sh.satisfaction = max(10, sh.satisfaction - 5)
        return {"total_paid": 0, "payments": [], "weekly_profit": weekly_profit}

    # Distribute 30% of profit as dividends
    distributable = weekly_profit * 0.30
    total_external_pct = sum(sh.shares_pct for sh in shareholders)
    total_paid = 0.0
    payments = []

    for sh in shareholders:
        share_of_dividend = round(distributable * (sh.shares_pct / max(total_external_pct, 0.01)), 2)
        total_paid += share_of_dividend
        payments.append({"name": sh.name, "amount": share_of_dividend, "shares_pct": sh.shares_pct})

        # Update satisfaction based on return vs expected
        annual_return_rate = (share_of_dividend * 52) / max(sh.invested_amount, 1) * 100
        if annual_return_rate >= sh.expected_return_pct:
            sh.satisfaction = min(100, sh.satisfaction + 5)
        elif annual_return_rate >= sh.expected_return_pct * 0.5:
            sh.satisfaction = max(10, sh.satisfaction - 2)
        else:
            sh.satisfaction = max(10, sh.satisfaction - 8)

    bank.capital = round(bank.capital - total_paid, 2)

    dividend = DividendPayment(
        bank_id=bank.id,
        week=session.week_number,
        total_amount=total_paid,
        per_share_amount=round(total_paid / max(total_external_pct, 0.01), 2),
    )
    db.add(dividend)

    transaction = ShareTransaction(
        bank_id=bank.id,
        transaction_type="dividend",
        shares_pct=0,
        amount=total_paid,
        counterparty="Todos acionistas",
        week=session.week_number,
        day=session.current_day,
    )
    db.add(transaction)

    return {
        "total_paid": round(total_paid, 2),
        "weekly_profit": round(weekly_profit, 2),
        "payments": payments,
    }


def update_shareholder_satisfaction(db: Session, session: GameSession) -> list[dict]:
    """Update shareholder satisfaction and handle pressure events."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        return []

    shareholders = db.scalars(
        select(Shareholder).where(
            Shareholder.bank_id == bank.id,
            Shareholder.is_active.is_(True),
        )
    ).all()

    alerts = []
    for sh in shareholders:
        weeks_invested = session.week_number - sh.joined_week
        if weeks_invested > sh.patience and sh.satisfaction < 40:
            sh.satisfaction = max(5, sh.satisfaction - 3)

        # Pressure alerts
        if sh.satisfaction < 30:
            alerts.append({
                "type": "warning",
                "shareholder": sh.name,
                "message": f"{sh.name} está insatisfeito ({sh.satisfaction}%) e ameaça vender suas ações!",
            })
        if sh.satisfaction < 15:
            # Forced sell — shareholder dumps shares at discount
            alerts.append({
                "type": "critical",
                "shareholder": sh.name,
                "message": f"{sh.name} vendeu suas ações ({sh.shares_pct:.1f}%) no mercado com desconto!",
            })
            bank.founder_shares_pct = round(bank.founder_shares_pct + sh.shares_pct, 2)
            bank.reputation = max(5, bank.reputation - 5)
            sh.is_active = False
            sh.shares_pct = 0

    return alerts


def get_ownership_structure(db: Session, bank_id: int) -> dict:
    """Get the full ownership structure of the bank."""
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"founder_pct": 100, "shareholders": [], "is_public": False}

    shareholders = db.scalars(
        select(Shareholder).where(
            Shareholder.bank_id == bank_id,
            Shareholder.is_active.is_(True),
        )
    ).all()

    return {
        "founder_pct": bank.founder_shares_pct,
        "is_public": bank.is_public,
        "ipo_week": bank.ipo_week,
        "shareholders": [
            {
                "id": sh.id,
                "name": sh.name,
                "type": sh.shareholder_type,
                "shares_pct": sh.shares_pct,
                "invested_amount": sh.invested_amount,
                "expected_return_pct": sh.expected_return_pct,
                "satisfaction": sh.satisfaction,
                "joined_week": sh.joined_week,
            }
            for sh in shareholders
        ],
    }


def get_dividend_history(db: Session, bank_id: int) -> list[dict]:
    """Get dividend payment history."""
    dividends = db.scalars(
        select(DividendPayment)
        .where(DividendPayment.bank_id == bank_id)
        .order_by(DividendPayment.week.desc())
        .limit(50)
    ).all()

    return [
        {
            "id": d.id,
            "week": d.week,
            "total_amount": d.total_amount,
            "per_share_amount": d.per_share_amount,
        }
        for d in dividends
    ]
