from __future__ import annotations

from app.engine.provisioning import RATING_TABLE, get_initial_rating, get_rating_for_days_overdue


def test_rating_by_days_overdue() -> None:
    assert get_rating_for_days_overdue(0) == "A"
    assert get_rating_for_days_overdue(15) == "B"
    assert get_rating_for_days_overdue(30) == "B"
    assert get_rating_for_days_overdue(31) == "C"
    assert get_rating_for_days_overdue(60) == "C"
    assert get_rating_for_days_overdue(61) == "D"
    assert get_rating_for_days_overdue(90) == "D"
    assert get_rating_for_days_overdue(91) == "E"
    assert get_rating_for_days_overdue(181) == "H"


def test_initial_rating_by_score() -> None:
    assert get_initial_rating(850, False) == "A"
    assert get_initial_rating(700, False) == "B"
    assert get_initial_rating(550, False) == "C"
    assert get_initial_rating(400, False) == "D"
    assert get_initial_rating(200, False) == "E"


def test_collateral_improves_initial_rating() -> None:
    assert get_initial_rating(700, True) == "A"
    assert get_initial_rating(550, True) == "B"
    assert get_initial_rating(850, True) == "A"


def test_provision_percentages() -> None:
    assert RATING_TABLE["A"]["provision"] == 0.005
    assert RATING_TABLE["H"]["provision"] == 1.00
