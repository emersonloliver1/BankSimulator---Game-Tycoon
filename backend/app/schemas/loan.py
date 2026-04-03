from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.provisioning import CollateralInfo
from app.schemas.renegotiation import RenegotiationHistoryRead


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class EvaluateLoanRequest(BaseModel):
    client_id: int
    product_id: int
    amount: float = Field(gt=0)
    term: int = Field(gt=0)
    collateral_type: str | None = "none"
    collateral_value: float | None = Field(default=0.0, ge=0)
    collateral_description: str | None = ""


class EvaluateLoanResponse(BaseModel):
    approved: bool
    risk_score: float
    suggested_rate: float
    monthly_payment: float
    reasons: list[str]
    collateral: CollateralInfo | None = None


class ApproveLoanRequest(BaseModel):
    client_id: int
    product_id: int
    amount: float = Field(gt=0)
    term: int = Field(gt=0)
    rate: float | None = Field(default=None, gt=0)
    collateral_type: str | None = "none"
    collateral_value: float | None = Field(default=0.0, ge=0)
    collateral_description: str | None = ""


class DenyLoanRequest(BaseModel):
    client_id: int
    reason: str | None = None


class LoanRead(SchemaBase):
    id: int
    client_id: int
    product_id: int
    agency_id: int
    amount: float
    interest_rate: float
    term_months: int
    monthly_payment: float
    status: str
    approved_at: datetime
    payments_made: int
    missed_payments: int = 0
    remaining_balance: float | None = None


class LoanPaymentRead(SchemaBase):
    id: int
    loan_id: int
    installment_number: int
    amount: float
    status: str
    due_day: int
    paid_day: int | None = None


class LoanDetailRead(SchemaBase):
    id: int
    client_id: int
    client_name: str
    product_name: str
    product_type: str
    amount: float
    interest_rate: float
    term_months: int
    monthly_payment: float
    status: str
    payments_made: int
    missed_payments: int
    remaining_balance: float | None = None
    approved_at: datetime
    payments: list[LoanPaymentRead]
    renegotiation_eligible: bool = False
    renegotiation_status: str | None = None
    last_renegotiation: RenegotiationHistoryRead | None = None


class LoanProposalRequest(BaseModel):
    amount: float = Field(gt=0)
    term_months: int = Field(ge=3, le=60)
    interest_rate: float = Field(gt=0)
    mode: str
    package_type: str | None = None
    product_id: int | None = None
    preapproved: bool = False


class MarketContext(BaseModel):
    market_avg_rate: float
    player_position: str
    competitors_preview: list[dict] = Field(default_factory=list)


class RateBreakdown(BaseModel):
    base_rate: float
    product_spread: float
    risk_spread: float
    scenario_adjustment: float
    client_grade: str
    economic_scenario: str


class BundleOffer(BaseModel):
    product_type: str
    label: str
    description: str
    rate_discount: float
    monthly_cost: float


class LoanProposalResponse(BaseModel):
    auto_proposal: dict
    packages: list[dict]
    limits: dict
    market_context: MarketContext | None = None
    rate_breakdown: RateBreakdown | None = None
    acceptance_estimate: float = 0.5
    bundles: list[BundleOffer] = Field(default_factory=list)


class AcceptanceEstimateRequest(BaseModel):
    amount: float
    term_months: int
    interest_rate: float


class AcceptanceEstimateResponse(BaseModel):
    acceptance_probability: float
    factors: dict = Field(default_factory=dict)


class ClientReactionResponse(BaseModel):
    accepted: bool
    reaction_type: str
    reason: str | None = None
    counter_proposal: dict | None = None


class CollectionActionRequest(BaseModel):
    action: str


class CollectionActionResponse(BaseModel):
    success: bool
    message: str
    recovered_amount: float | None = None
    new_terms: dict | None = None


class ApproveLoanResponse(BaseModel):
    loan: LoanRead
    evaluation: EvaluateLoanResponse


class LoansResponse(BaseModel):
    loans: list[LoanRead]
