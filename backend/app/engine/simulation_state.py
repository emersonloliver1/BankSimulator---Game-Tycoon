from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload, subqueryload

from app.config import settings
from app.engine.client_profile import get_client_display_name
from app.engine.employee_targets import generate_weekly_targets
from app.engine.economy import generate_random_event
from app.engine.seed import seed_session_basics
from app.engine.simulation_queue import _create_clients_for_period
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.game import GameSession


def _serialize_session(session: GameSession) -> dict:
    waiting_clients = [
        {
            "id": client.id,
            "name": get_client_display_name(client),
            "person_type": client.person_type,
            "income": client.income,
            "monthly_revenue": client.monthly_revenue,
            "credit_score": client.credit_score,
            "risk_profile": client.risk_profile,
            "satisfaction": client.satisfaction,
            "demand_type": client.demand_type,
            "demand_details": client.demand_details,
            "status": client.status,
            "patience": client.patience,
            "session_day": client.session_day,
            "session_period": client.session_period,
            "cpf": client.cpf,
            "cnpj": client.cnpj,
            "address": client.address,
            "company_legal_name": client.company_legal_name,
            "trade_name": client.trade_name,
            "company_size": client.company_size,
            "is_bank_client": client.is_bank_client,
            "internal_score": client.internal_score,
            "serasim_score": client.serasim_score,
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
        "period_time_remaining": session.period_time_remaining,
        "selic_rate": session.selic_rate,
        "inflation": session.inflation,
        "economic_scenario": session.economic_scenario,
        "bank": {
            "id": session.bank.id,
            "name": session.bank.name,
            "capital": session.bank.capital,
            "reputation": session.bank.reputation,
            "valuation": session.bank.valuation,
            "founder_shares_pct": session.bank.founder_shares_pct,
            "is_public": session.bank.is_public,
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
                "duration_days": getattr(event, "duration_days", 1) or 1,
            }
            for event in session.events
        ],
    }


def _serialize_session_optimized(session: GameSession, waiting_clients: list[Client]) -> dict:
    queue = [
        {
            "id": client.id,
            "name": get_client_display_name(client),
            "person_type": client.person_type,
            "income": client.income,
            "monthly_revenue": client.monthly_revenue,
            "credit_score": client.credit_score,
            "risk_profile": client.risk_profile,
            "satisfaction": client.satisfaction,
            "demand_type": client.demand_type,
            "demand_details": client.demand_details,
            "status": client.status,
            "patience": client.patience,
            "session_day": client.session_day,
            "session_period": client.session_period,
            "cpf": client.cpf,
            "cnpj": client.cnpj,
            "address": client.address,
            "company_legal_name": client.company_legal_name,
            "trade_name": client.trade_name,
            "company_size": client.company_size,
            "is_bank_client": client.is_bank_client,
            "internal_score": client.internal_score,
            "serasim_score": client.serasim_score,
        }
        for client in waiting_clients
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
        "period_time_remaining": session.period_time_remaining,
        "selic_rate": session.selic_rate,
        "inflation": session.inflation,
        "economic_scenario": session.economic_scenario,
        "bank": {
            "id": session.bank.id,
            "name": session.bank.name,
            "capital": session.bank.capital,
            "reputation": session.bank.reputation,
            "valuation": session.bank.valuation,
            "founder_shares_pct": session.bank.founder_shares_pct,
            "is_public": session.bank.is_public,
        },
        "agency": {
            "id": session.bank.agencies[0].id,
            "bank_id": session.bank.id,
            "name": session.bank.agencies[0].name,
            "location": session.bank.agencies[0].location,
            "level": session.bank.agencies[0].level,
            "max_tellers": session.bank.agencies[0].max_tellers,
        } if session.bank.agencies else None,
        "queue": queue,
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
                "duration_days": getattr(event, "duration_days", 1) or 1,
            }
            for event in session.events
        ],
    }


def get_session_state(db: Session, session_id: int) -> dict:
    session = db.execute(
        select(GameSession)
        .options(
            subqueryload(GameSession.bank).subqueryload(Bank.agencies).subqueryload(Agency.employees),
            subqueryload(GameSession.bank).subqueryload(Bank.products),
            subqueryload(GameSession.goals),
            subqueryload(GameSession.events),
        )
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    waiting_clients = db.scalars(
        select(Client).where(
            Client.game_session_id == session_id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
            Client.status.in_(["waiting", "being_served"]),
        ).order_by(Client.is_bank_client.asc(), Client.id.asc())
    ).all()

    return _serialize_session_optimized(session, waiting_clients)


def list_user_sessions(db: Session, user_id: int) -> list[dict]:
    sessions = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank))
        .where(GameSession.user_id == user_id)
        .order_by(GameSession.started_at.desc())
    ).unique().scalars().all()
    return [
        {
            "id": session.id,
            "user_id": session.user_id,
            "status": session.status,
            "mode": session.mode,
            "player_role": session.player_role,
            "current_day": session.current_day,
            "current_period": session.current_period,
            "score": session.score,
            "timer_duration": session.timer_duration,
            "period_time_remaining": session.period_time_remaining,
            "week_number": session.week_number,
            "economic_scenario": session.economic_scenario,
            "selic_rate": session.selic_rate,
            "inflation": session.inflation,
            "started_at": session.started_at.isoformat() if session.started_at else None,
            "bank": {
                "id": session.bank.id,
                "name": session.bank.name,
                "capital": session.bank.capital,
                "reputation": session.bank.reputation,
                "valuation": session.bank.valuation,
                "founder_shares_pct": session.bank.founder_shares_pct,
                "is_public": session.bank.is_public,
            } if session.bank else None,
            "clients": [],
            "bank_products": [],
            "goals": [],
            "events": [],
            "employees": [],
        }
        for session in sessions
    ]


def start_new_session(
    db: Session,
    mode: str,
    player_role: str,
    bank_name: str,
    user_id: int | None = None,
) -> GameSession:
    bank = Bank(name=bank_name)
    db.add(bank)
    db.flush()

    duration = settings.game_session_duration_minutes * 60
    session = GameSession(
        bank_id=bank.id,
        user_id=user_id,
        mode=mode,
        player_role="owner",
        timer_duration=duration,
        period_time_remaining=duration,
    )
    db.add(session)
    db.flush()

    seed_session_basics(db, bank, session)
    generate_weekly_targets(db, bank.id, session.week_number)
    _create_clients_for_period(db, session, session.current_day, session.current_period)

    maybe_event = generate_random_event(session)
    if maybe_event is not None:
        db.add(maybe_event)

    db.commit()
    db.refresh(session)
    return session
