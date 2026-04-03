from __future__ import annotations

from app.engine.collateral import MAX_LTV, validate_collateral


def test_valid_real_estate_collateral() -> None:
    result = validate_collateral("real_estate", 500_000, 350_000)
    assert result["valid"] is True
    assert result["ltv"] == 0.7
    assert result["max_ltv"] == MAX_LTV["real_estate"]


def test_invalid_ltv_too_high() -> None:
    result = validate_collateral("vehicle", 100_000, 80_000)
    assert result["valid"] is False


def test_no_collateral() -> None:
    result = validate_collateral("none", 0, 100_000)
    assert result["valid"] is True
    assert result["ltv"] == 0.0


def test_rate_discount() -> None:
    result = validate_collateral("real_estate", 500_000, 300_000)
    assert result["rate_discount"] == 0.40
