from __future__ import annotations

import random

from app.engine.client_generator import generate_client_queue, generate_demand
from app.models.game import GameSession


def test_generate_client_queue_returns_valid_clients() -> None:
    random.seed(7)
    session = GameSession(id=1, bank_id=1, mode="career", player_role="teller", economic_scenario="stable")

    queue = generate_client_queue(session, day=1, period="morning")

    assert 5 <= len(queue) <= 8
    for client in queue:
        assert client["person_type"] in {"pf", "pj"}
        assert 80 <= client["credit_score"] <= 980
        assert client["risk_profile"] in {"low", "medium", "high"}
        assert client["demand_type"] in {
            "open_account",
            "deposit",
            "withdrawal",
            "complaint",
            "loan_request",
            "buy_insurance",
            "buy_card",
            "request_mortgage",
            "request_working_capital",
            "buy_pension",
        }
        assert 30 <= client["patience"] <= 120
        assert client["session_day"] == 1
        assert client["session_period"] == "morning"
        if client["person_type"] == "pf":
            assert 1500 <= client["income"] <= 50000
            assert client["cpf"] is not None
            assert client["cnpj"] is None
            assert len(client["name"].split()) == 2
        else:
            assert client["income"] >= 12000
            assert client["cnpj"] is not None
            assert client["cpf"] is None
            if client["demand_type"] == "request_working_capital":
                assert client["monthly_revenue"] is not None


def test_generate_demand_biases_high_income_profiles() -> None:
    random.seed(11)
    demand_type, details = generate_demand(
        {
            "income": 18000,
            "credit_score": 840,
            "risk_profile": "low",
            "economic_scenario": "growth",
        }
    )

    assert demand_type in {"buy_insurance", "buy_card", "deposit", "open_account", "loan_request"}
    assert isinstance(details, dict)


def test_generate_demand_assigns_only_loan_product_ids(monkeypatch) -> None:
    monkeypatch.setattr("app.engine.client_generator.random.choices", lambda *args, **kwargs: ["loan_request"])
    monkeypatch.setattr("app.engine.client_generator.random.uniform", lambda a, b: 2.0)
    monkeypatch.setattr("app.engine.client_generator.random.choice", lambda seq: seq[0])

    demand_type, details = generate_demand(
        {
            "income": 8000,
            "credit_score": 700,
            "risk_profile": "medium",
            "economic_scenario": "stable",
        },
        loan_product_ids=[11, 22],
    )

    assert demand_type == "loan_request"
    assert details["product_id"] in {11, 22}


def test_generate_demand_working_capital_only_for_pj(monkeypatch) -> None:
    monkeypatch.setattr("app.engine.client_generator.random.choices", lambda *args, **kwargs: ["request_working_capital"])
    monkeypatch.setattr("app.engine.client_generator.random.choice", lambda seq: seq[0])
    monkeypatch.setattr("app.engine.client_generator.random.uniform", lambda a, b: 2.0)

    demand_type, details = generate_demand(
        {
            "income": 50000,
            "credit_score": 700,
            "risk_profile": "medium",
            "economic_scenario": "stable",
            "person_type": "pj",
        }
    )

    assert demand_type == "request_working_capital"
    assert details["amount"] >= 10000
