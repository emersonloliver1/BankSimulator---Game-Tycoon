from __future__ import annotations

from sqlalchemy.orm import Session

from app.engine.goals import calculate_score, check_promotion, generate_weekly_goals, update_goal_progress
from app.engine.simulation import start_new_session
from app.models.client import Client
from app.models.game import GameSession


def test_generate_weekly_goals_by_role() -> None:
    session = GameSession(id=1, bank_id=1, mode="career", player_role="manager", week_number=2)

    goals = generate_weekly_goals(session)

    assert 3 <= len(goals) <= 5
    assert all(goal.goal_type for goal in goals)
    assert any(goal.goal_type == "revenue" for goal in goals)


def test_score_calculation_and_promotion(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="teller", bank_name="Banco Meta")
    client = Client(
        game_session_id=session.id,
        name="Cliente Satisfeito",
        income=9000.0,
        credit_score=820,
        risk_profile="low",
        satisfaction=92,
        demand_type="deposit",
        demand_details={"service_result": {"revenue": 1200.0}},
        status="served",
        patience=80,
        session_day=1,
        session_period="morning",
    )
    db_session.add(client)
    db_session.commit()

    for goal in session.goals:
        update_goal_progress(db_session, session.id, goal.goal_type, goal.target_value)
    db_session.commit()

    score = calculate_score(db_session, session.id)
    promotion = check_promotion(db_session, session.id)

    assert score["total_score"] >= 320
    assert promotion is not None
    assert promotion["new_role"] == "analyst"
