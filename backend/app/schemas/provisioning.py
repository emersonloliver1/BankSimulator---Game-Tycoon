from __future__ import annotations

from typing import Optional

from pydantic import BaseModel, ConfigDict


class RatingBreakdown(BaseModel):
    count: int
    balance: float
    provision: float


class PortfolioProvisionResponse(BaseModel):
    total_provision: float
    total_balance: float
    provision_ratio: float
    by_rating: dict[str, RatingBreakdown]


class CollateralInfo(BaseModel):
    type: str
    appraised_value: float
    ltv_ratio: float
    rate_discount: float
    max_amount: float
    description: Optional[str] = None
    valid: Optional[bool] = None


class CollateralValidation(BaseModel):
    collateral_type: str
    appraised_value: float
    loan_amount: float


class CreditRiskClassificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    classification: str
    provision_percentage: float
    days_overdue: int
    reason: str
