from __future__ import annotations

from sqlalchemy.orm import Session

from app.engine.economy import calculate_default_probability, generate_random_event, update_economy
from app.engine.simulation import approve_loan, start_new_session
from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import Product


def test_default_probability_increases_in_crisis(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="analyst", bank_name="Banco Risco")
    product = db_session.query(Product).filter(Product.product_type == "personal_loan").one()
    client = Client(
        game_session_id=session.id,
        name="Cliente Risco",
        income=4000.0,
        credit_score=540,
        risk_profile="medium",
        satisfaction=55,
        demand_type="loan_request",
        demand_details={"amount": 10000.0, "term_months": 24},
        status="served",
        patience=60,
        session_day=1,
        session_period="morning",
    )
    db_session.add(client)
    db_session.commit()
    db_session.refresh(client)

    loan = approve_loan(db_session, client.id, product.id, 10000.0, 22.0, 24)
    stable_session = db_session.get(GameSession, session.id)
    assert stable_session is not None
    stable_session.economic_scenario = "stable"
    stable_session.selic_rate = 11.0
    stable_probability = calculate_default_probability(client, loan, stable_session)

    stable_session.economic_scenario = "crisis"
    stable_session.selic_rate = 16.0
    crisis_probability = calculate_default_probability(client, loan, stable_session)

    assert crisis_probability > stable_probability


def test_economy_update_and_event_generation(monkeypatch, db_session: Session) -> None:
    session = start_new_session(db_session, mode="sandbox", player_role="manager", bank_name="Banco Macro")

    monkeypatch.setattr("app.engine.economy.random.choice", lambda seq: seq[-1])
    monkeypatch.setattr("app.engine.economy.random.uniform", lambda a, b: b)
    monkeypatch.setattr("app.engine.economy.random.random", lambda: 0.0)

    result = update_economy(db_session, session)

    assert result["selic_rate"] >= 13.75
    assert result["economic_scenario"] in {"stable", "recession", "crisis", "growth"}
    assert generate_random_event(session, force=True) is not None
