from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.economy import calculate_default_probability
from app.engine.goals import calculate_score
from app.models.client import Client
from app.models.game import GameSession, WeeklyGoal
from app.models.loan import Loan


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
    db.flush()

    return {
        "week_number": session.week_number,
        "score": score_data["total_score"],
        "completed_goals": score_data["completed_goals"],
        "goals_total": len(goals),
        "performance": score_data,
        "xp_gained": score_data["total_score"] // 10,
        "promotion": None,
    }
