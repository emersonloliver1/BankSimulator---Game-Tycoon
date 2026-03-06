from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.game import GameSession, WeeklyGoal
from app.models.loan import Loan


ROLE_GOAL_TEMPLATES = {
    "teller": [
        ("clients_served", "Atender clientes com agilidade", 14),
        ("accounts_opened", "Abrir novas contas", 4),
        ("revenue", "Gerar receita de servicos", 600),
        ("satisfaction", "Manter satisfacao media elevada", 78),
    ],
    "analyst": [
        ("clients_served", "Atender carteira do dia", 10),
        ("loans_approved", "Aprovar credito com qualidade", 3),
        ("revenue", "Gerar receita com operacoes", 1_800),
        ("satisfaction", "Sustentar boa experiencia", 76),
    ],
    "manager": [
        ("clients_served", "Garantir volume de atendimento", 18),
        ("product_sales", "Aumentar vendas de produtos", 6),
        ("revenue", "Bater meta comercial", 3_500),
        ("satisfaction", "Elevar satisfacao da agencia", 80),
    ],
    "director": [
        ("clients_served", "Escalar capacidade da operacao", 22),
        ("product_sales", "Expandir portfolio vendido", 8),
        ("revenue", "Maximizar resultado semanal", 5_000),
        ("satisfaction", "Consolidar excelencia de atendimento", 82),
    ],
    "owner": [
        ("clients_served", "Crescer a base de clientes", 25),
        ("loans_approved", "Expandir carteira de credito", 7),
        ("revenue", "Aumentar lucro do banco", 7_500),
        ("satisfaction", "Preservar reputacao premium", 84),
    ],
}


def generate_weekly_goals(session: GameSession) -> list[WeeklyGoal]:
    templates = ROLE_GOAL_TEMPLATES.get(session.player_role, ROLE_GOAL_TEMPLATES["teller"])
    multiplier = 1 + ((session.week_number - 1) * 0.15)
    goals: list[WeeklyGoal] = []

    for goal_type, description, target in templates:
        adjusted_target = round(target * multiplier, 2)
        goals.append(
            WeeklyGoal(
                game_session_id=session.id,
                description=description,
                target_value=adjusted_target,
                current_value=0.0,
                goal_type=goal_type,
                is_completed=False,
            )
        )

    return goals


def update_goal_progress(db: Session, session_id: int, goal_type: str, increment: float) -> None:
    goals = db.scalars(
        select(WeeklyGoal).where(WeeklyGoal.game_session_id == session_id, WeeklyGoal.goal_type == goal_type)
    ).all()

    for goal in goals:
        goal.current_value = round(goal.current_value + increment, 2)
        goal.is_completed = goal.current_value >= goal.target_value


def calculate_score(db: Session, session_id: int) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise ValueError("Session not found")

    goals = db.scalars(select(WeeklyGoal).where(WeeklyGoal.game_session_id == session_id)).all()
    clients = db.scalars(select(Client).where(Client.game_session_id == session_id)).all()
    loans = db.scalars(
        select(Loan).join(Client, Client.id == Loan.client_id).where(Client.game_session_id == session_id)
    ).all()

    served_clients = [client for client in clients if client.status == "served"]
    avg_satisfaction = round(
        sum(client.satisfaction for client in served_clients) / len(served_clients),
        2,
    ) if served_clients else 0.0
    revenue = round(sum((client.demand_details or {}).get("service_result", {}).get("revenue", 0.0) for client in clients), 2)
    efficiency = round(len(served_clients) / len(clients), 2) if clients else 0.0

    for goal in goals:
        if goal.goal_type == "satisfaction":
            goal.current_value = avg_satisfaction
            goal.is_completed = avg_satisfaction >= goal.target_value

    completed_goals = sum(1 for goal in goals if goal.is_completed)
    loan_quality_bonus = sum(20 for loan in loans if loan.status == "active")

    score_components = {
        "goals": completed_goals * 120,
        "satisfaction": int(avg_satisfaction * 1.5),
        "revenue": int(revenue / 25),
        "efficiency": int(efficiency * 180),
        "loan_quality": loan_quality_bonus,
    }
    total_score = sum(score_components.values())
    session.score = total_score
    db.flush()

    return {
        "total_score": total_score,
        "components": score_components,
        "completed_goals": completed_goals,
        "average_satisfaction": avg_satisfaction,
        "revenue": revenue,
        "efficiency": efficiency,
    }


def check_promotion(db: Session, session_id: int) -> dict | None:
    session = db.get(GameSession, session_id)
    if session is None or session.mode != "career":
        return None

    role_order = ["teller", "analyst", "manager", "director", "owner"]
    thresholds = {"teller": 320, "analyst": 650, "manager": 1050, "director": 1550}

    if session.player_role not in thresholds:
        return None

    score_data = calculate_score(db, session_id)
    goals = db.scalars(select(WeeklyGoal).where(WeeklyGoal.game_session_id == session_id)).all()
    completed_goals = sum(1 for goal in goals if goal.is_completed)
    threshold = thresholds[session.player_role]

    if score_data["total_score"] < threshold or completed_goals < 3:
        return None

    next_role = role_order[role_order.index(session.player_role) + 1]
    previous_role = session.player_role
    session.player_role = next_role
    db.flush()
    return {
        "old_role": previous_role,
        "new_role": next_role,
        "requirements_met": True,
        "completed_goals": completed_goals,
        "score": score_data["total_score"],
    }
