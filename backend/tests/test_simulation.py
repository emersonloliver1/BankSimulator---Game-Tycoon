from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.simulation import advance_period, end_of_day_summary, evaluate_loan_request, get_session_state, process_client_service, start_new_session
from app.models.client import Client
from app.models.loan import Loan, Product


def test_session_flow_and_loan_processing(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="teller", bank_name="Banco Teste")
    state = get_session_state(db_session, session.id)

    assert state["bank"]["name"] == "Banco Teste"
    assert state["queue"]

    first_client_id = state["queue"][0]["id"]
    service_result = process_client_service(
        db_session,
        session.id,
        first_client_id,
        {"type": "open_account", "account_type": "checking", "initial_deposit": 250.0},
    )
    assert service_result["success"] is True
    assert service_result["revenue"] == 25.0

    session = db_session.get(type(session), session.id)
    assert session is not None
    afternoon_state = advance_period(db_session, session.id)
    assert afternoon_state["session"]["current_period"] == "afternoon"

    analyst_client = Client(
        game_session_id=session.id,
        name="Cliente Premium",
        income=15000.0,
        credit_score=860,
        risk_profile="low",
        satisfaction=60,
        demand_type="loan_request",
        demand_details={"amount": 20000.0, "term_months": 24},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    db_session.add(analyst_client)
    db_session.commit()
    db_session.refresh(analyst_client)

    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    evaluation = evaluate_loan_request(db_session, analyst_client.id, product.id, 20000.0, 24)
    assert evaluation["approved"] is True
    loan_result = process_client_service(
        db_session,
        session.id,
        analyst_client.id,
        {"type": "approve_loan", "product_id": product.id, "amount": 20000.0, "term": 24},
    )
    assert loan_result["success"] is True
    assert loan_result["loan_id"] is not None
    assert db_session.get(Loan, loan_result["loan_id"]) is not None

    end_state = advance_period(db_session, session.id)
    assert end_state["session"]["current_period"] == "end_of_day"

    summary = end_of_day_summary(db_session, session.id)
    assert summary["clients_served"] >= 2
    assert summary["revenue"] > 0
