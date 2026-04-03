from __future__ import annotations

from unittest.mock import MagicMock

from app.engine.behavioral_scoring import calculate_behavioral_score


def _mock_client(**kwargs):
    client = MagicMock()
    defaults = {
        "total_payments": 100,
        "on_time_payments": 95,
        "late_payments_count": 5,
        "serasim_score": 750,
        "relationship_months": 24,
        "products_count": 3,
        "income_commitment_ratio": 0.25,
        "average_balance": 5000,
        "income": 10000,
    }
    defaults.update(kwargs)
    for key, value in defaults.items():
        setattr(client, key, value)
    return client


def test_perfect_client_near_max() -> None:
    client = _mock_client(
        total_payments=100,
        on_time_payments=100,
        late_payments_count=0,
        serasim_score=1000,
        relationship_months=60,
        products_count=5,
        income_commitment_ratio=0.0,
        average_balance=10000,
        income=10000,
    )
    score = calculate_behavioral_score(client)
    assert score == 1000.0


def test_terrible_client_near_zero() -> None:
    client = _mock_client(
        total_payments=100,
        on_time_payments=0,
        late_payments_count=50,
        serasim_score=0,
        relationship_months=0,
        products_count=0,
        income_commitment_ratio=1.0,
        average_balance=0,
        income=10000,
    )
    score = calculate_behavioral_score(client)
    assert score == 0.0


def test_new_client_uses_serasim_fallback() -> None:
    client = _mock_client(
        total_payments=0,
        on_time_payments=0,
        late_payments_count=0,
        serasim_score=600,
        relationship_months=0,
        products_count=0,
        income_commitment_ratio=0.0,
        average_balance=0,
        income=5000,
    )
    score = calculate_behavioral_score(client)
    assert 200 <= score <= 300
