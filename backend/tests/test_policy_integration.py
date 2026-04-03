from __future__ import annotations

from types import SimpleNamespace

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.loan_proposal import generate_loan_proposal
from app.engine.registration import evaluate_registration
from app.engine.simulation import evaluate_loan_request, start_new_session
from app.models.client import Client
from app.models.loan import Product
from app.models.policy import BankPolicy


def test_evaluate_loan_request_uses_policy_and_serasim_score(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="analyst", bank_name="Banco Politica")
    policy = db_session.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    assert policy is not None
    policy.min_score_personal_loan = 700
    policy.min_income_personal_loan = 4_000.0
    policy.max_credit_score_c = 10_000.0
    db_session.commit()

    product = db_session.scalar(select(Product).where(Product.product_type == "personal_loan"))
    assert product is not None

    client = Client(
        game_session_id=session.id,
        name="Cliente Score SeraSim",
        income=5_000.0,
        credit_score=820,
        serasim_score=650,
        serasim_data={"grade": "C"},
        risk_profile="low",
        satisfaction=60,
        demand_type="loan_request",
        demand_details={"amount": 12_000.0, "term_months": 24},
        status="waiting",
        patience=100,
        session_day=session.current_day,
        session_period=session.current_period,
    )
    db_session.add(client)
    db_session.commit()
    db_session.refresh(client)

    evaluation = evaluate_loan_request(db_session, client.id, product.id, 12_000.0, 24)

    assert evaluation["approved"] is False
    assert "score (650) abaixo do minimo da politica (700)" in evaluation["reasons"]
    assert "valor (12000) acima do limite para faixa C (10000)" in evaluation["reasons"]
    assert evaluation["policy_applied"]["min_score"] == 700
    assert evaluation["policy_applied"]["max_credit_amount"] == 10_000.0


def test_generate_loan_proposal_respects_policy_grade_limits() -> None:
    client = SimpleNamespace(
        income=10_000.0,
        credit_score=800,
        serasim_score=800,
        serasim_data={"grade": "E"},
    )
    product = SimpleNamespace(interest_rate=24.0)
    policy = SimpleNamespace(
        max_credit_score_e=5_000.0,
        max_credit_score_c=15_000.0,
    )

    proposal = generate_loan_proposal(client, product, policy, selic_rate=10.0)

    assert proposal["limits"]["max_amount"] == 5_000.0
    assert proposal["limits"]["min_rate"] == 1.8
    assert proposal["auto_proposal"]["amount"] <= 5_000.0


def test_evaluate_registration_adds_income_proof_reason_without_rejecting(db_session: Session) -> None:
    session = start_new_session(db_session, mode="career", player_role="teller", bank_name="Banco Cadastro")
    policy = db_session.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    assert policy is not None
    policy.min_score_checking = 0
    policy.min_income_checking = 0.0
    policy.income_proof_policy = "always"
    db_session.commit()

    client = Client(
        game_session_id=session.id,
        name="Cliente Sem Comprovante",
        income=3_500.0,
        credit_score=700,
        serasim_score=700,
        serasim_data={"grade": "B", "is_negative": False},
        risk_profile="low",
        satisfaction=55,
        demand_type="open_account",
        demand_details={"account_type": "checking"},
        income_verified=False,
        status="waiting",
        patience=90,
        session_day=session.current_day,
        session_period=session.current_period,
    )

    result = evaluate_registration(db_session, session, client)

    assert result["approved"] is True
    assert result["can_override"] is True
    assert "Comprovacao de renda obrigatoria pela politica do banco" in result["reasons"]
