"""Schemas for competitors, shareholders, prestige, and advanced products."""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


# --- Competitor / Market ---

class CompetitorBankRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    brand_color: str
    strategy: str
    capital: float
    reputation: int
    market_share: float
    base_loan_rate: float
    base_card_fee: float
    total_clients: int
    total_loans: int


class MarketRankingEntry(BaseModel):
    id: int
    name: str
    is_player: bool
    capital: float
    reputation: int
    market_share: float
    total_clients: int
    total_loans: int
    base_loan_rate: float | None = None
    strategy: str | None = None
    brand_color: str


class MarketRankingResponse(BaseModel):
    ranking: list[MarketRankingEntry]
    player_position: int
    total_banks: int


class MarketEventRead(BaseModel):
    id: int
    week: int
    event_type: str
    title: str
    description: str
    effect: dict | None = None


class MarketEventsResponse(BaseModel):
    events: list[MarketEventRead]


# --- Shareholders ---

class ShareholderRead(BaseModel):
    id: int
    name: str
    type: str = Field(alias="shareholder_type")
    shares_pct: float
    invested_amount: float
    expected_return_pct: float
    satisfaction: int
    joined_week: int

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class OwnershipStructureResponse(BaseModel):
    founder_pct: float
    is_public: bool
    ipo_week: int | None = None
    shareholders: list[ShareholderRead]


class SellSharesRequest(BaseModel):
    pct: float = Field(gt=0, le=40)
    investor_type: str


class SellSharesResponse(BaseModel):
    shareholder_id: int
    name: str
    type: str
    shares_pct: float
    investment: float
    new_founder_pct: float


class BuyBackRequest(BaseModel):
    shareholder_id: int
    pct: float = Field(gt=0)


class BuyBackResponse(BaseModel):
    cost: float
    pct_bought: float
    new_founder_pct: float
    shareholder_remaining: float


class IPORequest(BaseModel):
    shares_pct: float = Field(ge=20, le=40)


class IPOResponse(BaseModel):
    capital_raised: float
    shares_sold: float
    new_valuation: float
    new_founder_pct: float


class ValuationBreakdown(BaseModel):
    capital: float
    revenue_projection: float
    portfolio: float
    client_base: float
    reputation_multiplier: float
    debt: float


class ValuationResponse(BaseModel):
    total: float
    breakdown: ValuationBreakdown


class DividendRead(BaseModel):
    id: int
    week: int
    total_amount: float
    per_share_amount: float


class DividendHistoryResponse(BaseModel):
    dividends: list[DividendRead]


# --- Prestige ---

class PrestigePerk(BaseModel):
    id: str
    name: str
    description: str
    effect: dict
    level: int | None = None


class PrestigeHistoryEntry(BaseModel):
    id: int
    level: int
    bank_name: str
    valuation: float
    reputation: int
    weeks_played: int
    points: int
    perk: dict | None = None
    sold_at: str | None = None


class PrestigeProfileResponse(BaseModel):
    level: int
    total_banks_sold: int
    total_value_sold: float
    prestige_points: int
    active_perks: list[PrestigePerk]
    available_perks: list[PrestigePerk]
    bonuses: dict
    history: list[PrestigeHistoryEntry]


class PrestigeCalculateResponse(BaseModel):
    total_points: int
    valuation: float
    breakdown: dict


class PrestigeExecuteRequest(BaseModel):
    chosen_perk_id: str


class PrestigeExecuteResponse(BaseModel):
    new_level: int
    points_earned: int
    total_points: int
    perk_chosen: PrestigePerk | None = None
    all_bonuses: dict
    valuation_sold: float


# --- Advanced Products ---

class MortgageEvaluateRequest(BaseModel):
    client_id: int
    product_id: int
    property_value: float = Field(gt=0)
    down_payment: float = Field(ge=0)
    term_months: int = Field(ge=60, le=360)


class MortgageEvaluateResponse(BaseModel):
    approved: bool
    loan_amount: float
    rate: float
    monthly_payment: float
    term_months: int
    down_payment_pct: float
    appraisal_fee: float
    reasons: list[str]


class MortgageApproveRequest(BaseModel):
    client_id: int
    product_id: int
    property_value: float = Field(gt=0)
    down_payment: float = Field(ge=0)
    rate: float = Field(gt=0)
    term_months: int = Field(ge=60, le=360)
    amortization_type: str = "SAC"


class WorkingCapitalEvaluateRequest(BaseModel):
    client_id: int
    product_id: int
    amount: float = Field(gt=0)
    term_months: int = Field(ge=3, le=24)


class WorkingCapitalEvaluateResponse(BaseModel):
    approved: bool
    amount: float
    rate: float
    monthly_payment: float
    term_months: int
    opening_fee: float
    reasons: list[str]


class PensionCreateRequest(BaseModel):
    client_id: int
    product_id: int
    monthly_contribution: float = Field(gt=0)
    maturity_months: int = Field(ge=12, le=360)


class PensionFundRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    client_id: int
    client_name: str | None = None
    monthly_contribution: float
    admin_fee_pct: float
    balance: float
    total_contributed: float
    started_day: int
    maturity_day: int
    status: str


class PensionListResponse(BaseModel):
    pensions: list[PensionFundRead]
