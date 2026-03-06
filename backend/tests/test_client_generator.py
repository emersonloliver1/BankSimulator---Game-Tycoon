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
        assert 1500 <= client["income"] <= 50000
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
        }
        assert 30 <= client["patience"] <= 120
        assert client["session_day"] == 1
        assert client["session_period"] == "morning"
        assert len(client["name"].split()) == 2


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
