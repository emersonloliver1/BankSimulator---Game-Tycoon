from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class RenegotiationTermOffer(BaseModel):
    key: str
    label: str
    monthly_payment: float
    term_months: int
    interest_rate: float
    late_fee_discount_pct: float = 0.0
    projected_recovery: float
    payment_relief_pct: float


class RenegotiationPreviewRead(BaseModel):
    eligible: bool
    target_type: str
    target_id: int
    debt_amount: float
    current_payment: float
    payment_label: str
    reasons: list[str] = Field(default_factory=list)
    limits: dict = Field(default_factory=dict)
    recommended_offer_key: str | None = None
    offers: list[RenegotiationTermOffer] = Field(default_factory=list)
    last_case: "RenegotiationHistoryRead | None" = None


class RenegotiationSubmitRequest(BaseModel):
    offer_key: str | None = None
    term_months: int | None = Field(default=None, gt=0)
    interest_rate: float | None = Field(default=None, ge=0)
    late_fee_discount_pct: float | None = Field(default=None, ge=0, le=100)


class RenegotiationSubmitResponse(BaseModel):
    success: bool
    accepted: bool
    message: str
    reaction_chance: float
    reaction_reason: str
    case: "RenegotiationHistoryRead | None" = None
    applied_terms: dict | None = None


class RenegotiationHistoryRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    target_type: str
    target_id: int
    status: str
    origin: str
    created_day: int
    week_number: int
    debt_amount: float
    projected_recovery: float
    offered_terms: dict = Field(default_factory=dict)
    outcome: dict = Field(default_factory=dict)
    created_at: datetime
