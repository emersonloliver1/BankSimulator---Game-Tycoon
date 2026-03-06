from __future__ import annotations

from datetime import datetime, UTC
from math import pow

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.engine.client_generator import generate_client_queue
from app.engine.economy import calculate_default_probability, generate_random_event, update_economy
from app.engine.goals import calculate_score, check_promotion, generate_weekly_goals, update_goal_progress
from app.engine.seed import seed_session_basics
from app.models.bank import Agency, Bank
from app.models.client import Account, Client
from app.models.game import GameEvent, GameSession, WeeklyGoal
from app.models.loan import Loan, Product


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(value, maximum))


def _calculate_monthly_payment(amount: float, annual_rate: float, term: int) -> float:
    monthly_rate = annual_rate / 100 / 12
    if monthly_rate == 0:
        return round(amount / term, 2)
    payment = amount * (monthly_rate * pow(1 + monthly_rate, term)) / (pow(1 + monthly_rate, term) - 1)
    return round(payment, 2)


def _get_active_agency(session: GameSession) -> Agency:
    return session.bank.agencies[0]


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
    generated = generate_client_queue(session, day, period)
    clients = [Client(**payload) for payload in generated]
    db.add_all(clients)
    db.flush()
    return clients


def _serialize_session(session: GameSession) -> dict:
    waiting_clients = [
        {
            "id": client.id,
            "name": client.name,
            "income": client.income,
            "credit_score": client.credit_score,
            "risk_profile": client.risk_profile,
            "satisfaction": client.satisfaction,
            "demand_type": client.demand_type,
            "demand_details": client.demand_details,
            "status": client.status,
            "patience": client.patience,
            "session_day": client.session_day,
            "session_period": client.session_period,
        }
        for client in session.clients
        if client.session_day == session.current_day
        and client.session_period == session.current_period
        and client.status in {"waiting", "being_served"}
    ]
    return {
        "id": session.id,
        "user_id": session.user_id,
        "mode": session.mode,
        "player_role": session.player_role,
        "current_day": session.current_day,
        "current_period": session.current_period,
        "score": session.score,
        "week_number": session.week_number,
        "status": session.status,
        "timer_duration": session.timer_duration,
        "selic_rate": session.selic_rate,
        "inflation": session.inflation,
        "economic_scenario": session.economic_scenario,
        "bank": {
            "id": session.bank.id,
            "name": session.bank.name,
            "capital": session.bank.capital,
            "reputation": session.bank.reputation,
            "valuation": session.bank.valuation,
        },
        "queue": waiting_clients,
        "goals": [
            {
                "id": goal.id,
                "description": goal.description,
                "target_value": goal.target_value,
                "current_value": goal.current_value,
                "goal_type": goal.goal_type,
                "is_completed": goal.is_completed,
            }
            for goal in session.goals
        ],
        "events": [
            {
                "id": event.id,
                "day": event.day,
                "event_type": event.event_type,
                "title": event.title,
                "description": event.description,
                "effect": event.effect,
            }
            for event in session.events
        ],
    }


def get_session_state(db: Session, session_id: int) -> dict:
    session = db.execute(
        select(GameSession)
        .options(
            joinedload(GameSession.bank).joinedload(Bank.agencies).joinedload(Agency.employees),
            joinedload(GameSession.bank).joinedload(Bank.products),
            joinedload(GameSession.clients).joinedload(Client.accounts),
            joinedload(GameSession.clients).joinedload(Client.loans),
            joinedload(GameSession.goals),
            joinedload(GameSession.events),
        )
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")
    return _serialize_session(session)


def list_user_sessions(db: Session, user_id: int) -> list[dict]:
    sessions = db.execute(
        select(GameSession)
        .options(
            joinedload(GameSession.bank).joinedload(Bank.agencies).joinedload(Agency.employees),
            joinedload(GameSession.bank).joinedload(Bank.products),
            joinedload(GameSession.clients).joinedload(Client.accounts),
            joinedload(GameSession.clients).joinedload(Client.loans),
            joinedload(GameSession.goals),
            joinedload(GameSession.events),
        )
        .where(GameSession.user_id == user_id)
        .order_by(GameSession.started_at.desc())
    ).unique().scalars().all()
    return [_serialize_session(session) for session in sessions]


def start_new_session(db: Session, mode: str, player_role: str, bank_name: str, user_id: int | None = None) -> GameSession:
    bank = Bank(name=bank_name)
    db.add(bank)
    db.flush()

    session = GameSession(
        bank_id=bank.id,
        user_id=user_id,
        mode=mode,
        player_role=player_role,
        timer_duration=settings.game_session_duration_minutes * 60,
    )
    db.add(session)
    db.flush()

    seed_session_basics(db, bank, session)
    _create_clients_for_period(db, session, session.current_day, session.current_period)

    maybe_event = generate_random_event(session)
    if maybe_event is not None:
        db.add(maybe_event)

    db.commit()
    db.refresh(session)
    return session


def advance_period(db: Session, session_id: int) -> dict:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies), joinedload(GameSession.goals), joinedload(GameSession.events))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    _close_pending_clients(db, session)
    new_clients: list[Client] = []
    summary = None
    week_report = None
    event: GameEvent | None = None

    if session.current_period == "morning":
        session.current_period = "afternoon"
        new_clients = _create_clients_for_period(db, session, session.current_day, session.current_period)
    elif session.current_period == "afternoon":
        session.current_period = "end_of_day"
        summary = end_of_day_summary(db, session_id)
    else:
        if session.current_day >= settings.days_per_session:
            week_report = end_of_week_report(db, session_id)
            session.week_number += 1
            session.current_day = 1
            update_economy(db, session)
            for goal in list(session.goals):
                db.delete(goal)
            db.flush()
            db.add_all(generate_weekly_goals(session))
        else:
            session.current_day += 1

        session.current_period = "morning"
        new_clients = _create_clients_for_period(db, session, session.current_day, session.current_period)
        event = generate_random_event(session)
        if event is not None:
            db.add(event)

    db.commit()
    return {
        "session": get_session_state(db, session_id),
        "new_clients": [client.id for client in new_clients],
        "event": None if event is None else {"title": event.title, "event_type": event.event_type},
        "summary": summary,
        "week_report": week_report,
    }


def evaluate_loan_request(db: Session, client_id: int, product_id: int, amount: float, term: int) -> dict:
    client = db.get(Client, client_id)
    product = db.get(Product, product_id)
    if client is None or product is None:
        raise ValueError("Client or product not found")

    session = db.get(GameSession, client.game_session_id)
    if session is None:
        raise ValueError("Session not found")

    reasons: list[str] = []
    approved = True

    if client.credit_score < product.min_credit_score:
        approved = False
        reasons.append("score abaixo do minimo do produto")
    if client.income < product.min_income:
        approved = False
        reasons.append("renda abaixo do minimo do produto")

    base_rate = product.interest_rate + max(0.0, (session.selic_rate - 10.0) * 0.35)
    risk_score = round(
        ((1000 - client.credit_score) * 0.08)
        + max(0.0, ((amount / max(client.income, 1.0)) - 8.0) * 4)
        + ({"low": 5, "medium": 15, "high": 30}[client.risk_profile])
        + ({"growth": -4, "stable": 0, "recession": 8, "crisis": 15}[session.economic_scenario]),
        2,
    )
    suggested_rate = round(base_rate + (risk_score / 40), 2)
    monthly_payment = _calculate_monthly_payment(amount, suggested_rate, term)

    if monthly_payment > client.income * 0.35:
        approved = False
        reasons.append("parcela compromete mais de 35% da renda")
    if amount > client.income * 15:
        approved = False
        reasons.append("valor solicitado acima do limite recomendado")

    if approved:
        reasons.append("perfil enquadrado nas politicas de credito")

    return {
        "approved": approved,
        "risk_score": risk_score,
        "suggested_rate": suggested_rate,
        "monthly_payment": monthly_payment,
        "reasons": reasons,
    }


def approve_loan(db: Session, client_id: int, product_id: int, amount: float, rate: float, term: int) -> Loan:
    client = db.get(Client, client_id)
    product = db.get(Product, product_id)
    if client is None or product is None:
        raise ValueError("Client or product not found")

    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank).joinedload(Bank.agencies)).where(GameSession.id == client.game_session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    agency = _get_active_agency(session)
    monthly_payment = _calculate_monthly_payment(amount, rate, term)
    loan = Loan(
        client_id=client_id,
        product_id=product_id,
        agency_id=agency.id,
        amount=amount,
        interest_rate=rate,
        term_months=term,
        monthly_payment=monthly_payment,
        status="active",
    )
    db.add(loan)
    session.bank.capital = round(session.bank.capital - amount + product.commission, 2)
    session.bank.valuation = round(session.bank.valuation + (amount * (rate / 100)), 2)
    db.flush()
    return loan


def process_client_service(db: Session, session_id: int, client_id: int, action: dict) -> dict:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank).joinedload(Bank.agencies)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    client = db.get(Client, client_id)
    if session is None or client is None or client.game_session_id != session_id:
        raise ValueError("Session or client not found")

    agency = _get_active_agency(session)
    action_type = action.get("type")
    revenue = 0.0
    score_change = 0
    satisfaction_change = 0
    success = True
    extra: dict = {}

    if action_type == "open_account":
        account_type = action.get("account_type") or (client.demand_details or {}).get("account_type", "checking")
        initial_deposit = float(action.get("initial_deposit") or (client.demand_details or {}).get("initial_deposit", 150.0))
        account = Account(client_id=client.id, agency_id=agency.id, account_type=account_type, balance=initial_deposit)
        db.add(account)
        revenue = 25.0
        score_change = 20
        satisfaction_change = 10
        session.bank.capital = round(session.bank.capital + initial_deposit + revenue, 2)
        extra["account_type"] = account_type
        update_goal_progress(db, session_id, "accounts_opened", 1)
    elif action_type == "sell_product":
        product = db.get(Product, action.get("product_id"))
        if product is None:
            raise ValueError("Product not found")
        revenue = product.commission or 40.0
        score_change = 15
        satisfaction_change = 8
        session.bank.capital = round(session.bank.capital + revenue, 2)
        session.bank.valuation = round(session.bank.valuation + revenue * 3, 2)
        extra["product_id"] = product.id
        extra["product_type"] = product.product_type
        update_goal_progress(db, session_id, "product_sales", 1)
    elif action_type == "approve_loan":
        product_id = int(action["product_id"])
        amount = float(action["amount"])
        term = int(action["term"])
        evaluation = evaluate_loan_request(db, client_id, product_id, amount, term)
        if not evaluation["approved"]:
            success = False
            score_change = -8
            satisfaction_change = -10
            extra["evaluation"] = evaluation
        else:
            product = db.get(Product, product_id)
            if product is None:
                raise ValueError("Product not found")
            product_commission = product.commission
            approved_rate = float(action.get("rate") or evaluation["suggested_rate"])
            loan = approve_loan(db, client_id, product_id, amount, approved_rate, term)
            revenue = round(product_commission + (amount * 0.01), 2)
            session.bank.capital = round(session.bank.capital + revenue, 2)
            score_change = 28
            satisfaction_change = 12
            extra["loan_id"] = loan.id
            extra["evaluation"] = evaluation
            update_goal_progress(db, session_id, "loans_approved", 1)
    elif action_type == "deny_loan":
        success = True
        score_change = -3
        satisfaction_change = -8
    elif action_type == "deposit":
        amount = float(action.get("amount") or (client.demand_details or {}).get("amount", 200.0))
        revenue = round(amount * 0.002, 2)
        score_change = 6
        satisfaction_change = 4
        session.bank.capital = round(session.bank.capital + amount + revenue, 2)
        extra["amount"] = amount
    elif action_type == "withdrawal":
        amount = float(action.get("amount") or (client.demand_details or {}).get("amount", 150.0))
        if session.bank.capital < amount:
            success = False
            score_change = -10
            satisfaction_change = -15
        else:
            session.bank.capital = round(session.bank.capital - amount, 2)
            score_change = 5
            satisfaction_change = 3
            extra["amount"] = amount
    elif action_type == "complaint":
        resolved = bool(action.get("resolved", True))
        score_change = 10 if resolved else -8
        satisfaction_change = 12 if resolved else -12
        extra["resolved"] = resolved
    else:
        raise ValueError("Unsupported action")

    client.status = "served"
    client.served_at = datetime.now(UTC).replace(tzinfo=None)
    client.satisfaction = int(_clamp(client.satisfaction + satisfaction_change, 0, 100))
    session.score += score_change
    session.bank.reputation = int(_clamp(session.bank.reputation + (satisfaction_change / 5), 0, 100))

    update_goal_progress(db, session_id, "clients_served", 1)
    if revenue:
        update_goal_progress(db, session_id, "revenue", revenue)

    details = dict(client.demand_details or {})
    details["service_result"] = {
        "success": success,
        "action_type": action_type,
        "score_change": score_change,
        "satisfaction_change": satisfaction_change,
        "revenue": round(revenue, 2),
        **extra,
    }
    client.demand_details = details

    db.commit()
    return {
        "success": success,
        "score_change": score_change,
        "satisfaction_change": satisfaction_change,
        "revenue": round(revenue, 2),
        **extra,
    }


def end_of_day_summary(db: Session, session_id: int) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise ValueError("Session not found")

    clients = db.scalars(
        select(Client).where(Client.game_session_id == session_id, Client.session_day == session.current_day)
    ).all()
    served = [client for client in clients if client.status == "served"]
    angry = [client for client in clients if client.status == "left_angry"]
    revenue = round(sum((client.demand_details or {}).get("service_result", {}).get("revenue", 0.0) for client in clients), 2)
    avg_satisfaction = round(sum(client.satisfaction for client in clients) / len(clients), 2) if clients else 0.0
    active_loans = db.scalars(
        select(Loan).join(Client, Client.id == Loan.client_id).where(Client.game_session_id == session_id, Loan.status == "active")
    ).all()
    default_risk = round(
        sum(calculate_default_probability(loan.client, loan, session) for loan in active_loans) / len(active_loans),
        4,
    ) if active_loans else 0.0

    return {
        "day": session.current_day,
        "clients_served": len(served),
        "clients_left_angry": len(angry),
        "revenue": revenue,
        "average_satisfaction": avg_satisfaction,
        "active_loans": len(active_loans),
        "default_risk_average": default_risk,
    }


def end_of_week_report(db: Session, session_id: int) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise ValueError("Session not found")

    score_data = calculate_score(db, session_id)
    goals = db.scalars(select(WeeklyGoal).where(WeeklyGoal.game_session_id == session_id)).all()
    promotion = check_promotion(db, session_id)
    db.flush()

    return {
        "week_number": session.week_number,
        "score": score_data["total_score"],
        "completed_goals": score_data["completed_goals"],
        "goals_total": len(goals),
        "performance": score_data,
        "xp_gained": score_data["total_score"] // 10,
        "promotion": promotion,
    }
