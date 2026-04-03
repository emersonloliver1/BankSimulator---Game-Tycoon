from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.game import GameSession


def _create_session(client) -> int:
    response = client.post(
        "/api/game/new",
        json={"mode": "career", "player_role": "manager", "bank_name": "Banco Comitê"},
    )
    assert response.status_code == 200
    return response.json()["session"]["id"]


def _get_product_id(client, session_id: int, product_type: str) -> int:
    products = client.get(f"/api/game/{session_id}/products").json()["products"]
    return next(product["id"] for product in products if product["product_type"] == product_type)


def _add_client(db_session: Session, session_id: int, **kwargs) -> Client:
    client = Client(
        game_session_id=session_id,
        name=kwargs.pop("name", "Cliente Comitê"),
        person_type=kwargs.pop("person_type", "pf"),
        cpf=kwargs.pop("cpf", "12345678901"),
        cnpj=kwargs.pop("cnpj", None),
        income=kwargs.pop("income", 15_000.0),
        monthly_revenue=kwargs.pop("monthly_revenue", None),
        credit_score=kwargs.pop("credit_score", 780),
        serasim_score=kwargs.pop("serasim_score", 780),
        serasim_data=kwargs.pop("serasim_data", {
            "score": 780,
            "grade": "B",
            "debts": [],
            "credit_history_months": 72,
            "recent_queries": 1,
            "is_negative": False,
        }),
        actual_income=kwargs.pop("actual_income", 15_000.0),
        income_verified=kwargs.pop("income_verified", True),
        internal_score=kwargs.pop("internal_score", 72),
        risk_profile=kwargs.pop("risk_profile", "low"),
        satisfaction=kwargs.pop("satisfaction", 70),
        demand_type=kwargs.pop("demand_type", "loan_request"),
        demand_details=kwargs.pop("demand_details", {"amount": 20_000.0, "term_months": 24}),
        status=kwargs.pop("status", "waiting"),
        patience=kwargs.pop("patience", 100),
        session_day=kwargs.pop("session_day", 1),
        session_period=kwargs.pop("session_period", "morning"),
        personality=kwargs.pop("personality", "fiel"),
        business_context=kwargs.pop("business_context", None),
        company_size=kwargs.pop("company_size", None),
        company_legal_name=kwargs.pop("company_legal_name", None),
        trade_name=kwargs.pop("trade_name", None),
        **kwargs,
    )
    db_session.add(client)
    db_session.commit()
    db_session.refresh(client)
    return client


def test_credit_committee_approves_immediately_for_strong_loan(client, db_session: Session) -> None:
    session_id = _create_session(client)
    product_id = _get_product_id(client, session_id, "personal_loan")
    strong_client = _add_client(db_session, session_id, name="PF Forte")

    response = client.post(
        f"/api/game/{session_id}/client/{strong_client.id}/credit-committee/submit",
        json={"product_id": product_id, "amount": 20_000.0, "term_months": 24, "interest_rate": 2.2},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "approved_immediate"
    assert payload["execution_result"]["loan_id"] is not None
    assert payload["committee_meta"]["route_label"] == "Aprovacao imediata"


def test_credit_committee_rejects_immediately_for_negative_client(client, db_session: Session) -> None:
    session_id = _create_session(client)
    product_id = _get_product_id(client, session_id, "personal_loan")
    negative_client = _add_client(
        db_session,
        session_id,
        name="PF Negativado",
        credit_score=320,
        serasim_score=320,
        serasim_data={
            "score": 320,
            "grade": "E",
            "debts": [{"bank": "Banco X", "amount": 12000.0, "status": "overdue"}],
            "credit_history_months": 12,
            "recent_queries": 7,
            "is_negative": True,
        },
        demand_details={"amount": 12_000.0, "term_months": 18},
    )

    response = client.post(
        f"/api/game/{session_id}/client/{negative_client.id}/credit-committee/submit",
        json={"product_id": product_id, "amount": 12_000.0, "term_months": 18, "interest_rate": 3.4},
    )

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "rejected_immediate"
    assert any("negativado" in reason.lower() for reason in payload["reasons"])


def test_credit_committee_pending_case_is_resolved_at_end_of_day(client, db_session: Session) -> None:
    session_id = _create_session(client)
    product_id = _get_product_id(client, session_id, "working_capital")
    pj_client = _add_client(
        db_session,
        session_id,
        name="Empresa Moderada",
        person_type="pj",
        cpf=None,
        cnpj="12.345.678/0001-90",
        income=25_000.0,
        monthly_revenue=25_000.0,
        actual_income=25_000.0,
        company_size="micro",
        company_legal_name="Empresa Moderada LTDA",
        trade_name="Empresa Moderada",
        business_context={"sector": "servicos", "years_in_business": 4},
        credit_score=610,
        serasim_score=610,
        risk_profile="medium",
        serasim_data={
            "score": 610,
            "grade": "C",
            "debts": [{"bank": "Banco Y", "amount": 15_000.0, "status": "active"}],
            "credit_history_months": 36,
            "recent_queries": 4,
            "is_negative": False,
        },
        demand_type="request_working_capital",
        demand_details={"amount": 40_000.0, "term_months": 12},
        personality=None,
    )

    submit_response = client.post(
        f"/api/game/{session_id}/client/{pj_client.id}/credit-committee/submit",
        json={"product_id": product_id, "amount": 40_000.0, "term_months": 12, "interest_rate": 24.0},
    )
    assert submit_response.status_code == 200
    assert submit_response.json()["status"] == "pending_analysis"
    assert submit_response.json()["committee_meta"]["queue_position"] == 1

    advance_to_afternoon = client.post(f"/api/game/{session_id}/advance")
    assert advance_to_afternoon.status_code == 200

    end_of_day = client.post(f"/api/game/{session_id}/advance")
    assert end_of_day.status_code == 200
    committee_results = end_of_day.json()["committee_results"]
    assert committee_results
    assert committee_results[0]["status"] == "approved_final"
    assert committee_results[0]["execution_result"]["loan_id"] is not None


def test_credit_committee_rejects_pending_case_when_budget_is_exhausted(client, db_session: Session) -> None:
    session_id = _create_session(client)
    product_id = _get_product_id(client, session_id, "working_capital")
    pj_client = _add_client(
        db_session,
        session_id,
        name="Empresa Sem Budget",
        person_type="pj",
        cpf=None,
        cnpj="98.765.432/0001-10",
        income=22_000.0,
        monthly_revenue=22_000.0,
        actual_income=22_000.0,
        company_size="micro",
        company_legal_name="Empresa Sem Budget LTDA",
        trade_name="Sem Budget",
        business_context={"sector": "varejo", "years_in_business": 3},
        credit_score=600,
        serasim_score=600,
        risk_profile="medium",
        serasim_data={
            "score": 600,
            "grade": "C",
            "debts": [{"bank": "Banco Z", "amount": 12_000.0, "status": "active"}],
            "credit_history_months": 24,
            "recent_queries": 3,
            "is_negative": False,
        },
        demand_type="request_working_capital",
        demand_details={"amount": 80_000.0, "term_months": 12},
        personality=None,
    )

    submit_response = client.post(
        f"/api/game/{session_id}/client/{pj_client.id}/credit-committee/submit",
        json={"product_id": product_id, "amount": 80_000.0, "term_months": 12, "interest_rate": 24.0},
    )
    assert submit_response.status_code == 200
    assert submit_response.json()["status"] == "pending_analysis"

    session = db_session.scalar(select(GameSession).where(GameSession.id == session_id))
    assert session is not None
    session.bank.capital = 8_000.0
    db_session.commit()

    client.post(f"/api/game/{session_id}/advance")
    end_of_day = client.post(f"/api/game/{session_id}/advance")
    assert end_of_day.status_code == 200
    committee_results = end_of_day.json()["committee_results"]
    assert committee_results
    assert committee_results[0]["status"] == "rejected_final"
    assert any("limite diario" in reason.lower() for reason in committee_results[0]["reasons"])
