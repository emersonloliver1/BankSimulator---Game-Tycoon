from __future__ import annotations

from datetime import datetime
from pydantic import BaseModel, ConfigDict, Field


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class AgencySnapshot(SchemaBase):
    id: int
    bank_id: int
    name: str
    location: str
    level: int
    max_tellers: int


class BankSnapshot(SchemaBase):
    id: int
    name: str
    capital: float
    reputation: int
    valuation: float
    founder_shares_pct: float = 100.0
    is_public: bool = False


class QueueClientSummary(SchemaBase):
    id: int
    name: str
    person_type: str = "pf"
    income: float
    monthly_revenue: float | None = None
    credit_score: int
    risk_profile: str
    satisfaction: int
    demand_type: str
    demand_details: dict | None = None
    status: str
    patience: int
    session_day: int
    session_period: str
    cpf: str | None = None
    cnpj: str | None = None
    address: str | None = None
    company_legal_name: str | None = None
    trade_name: str | None = None
    company_size: str | None = None
    is_bank_client: bool = False
    internal_score: int = 50
    serasim_score: int | None = None
    personality: str | None = None


class GoalRead(SchemaBase):
    id: int
    description: str
    target_value: float
    current_value: float
    goal_type: str
    is_completed: bool


class EventRead(SchemaBase):
    id: int
    day: int
    event_type: str
    title: str
    description: str
    effect: dict | None = None
    duration_days: int = 1
    occurred_at: datetime | None = None


class EventPreview(BaseModel):
    title: str
    event_type: str


class DaySummary(BaseModel):
    day: int
    week_number: int = 1
    clients_served: int
    clients_left_angry: int
    revenue: float
    average_satisfaction: float
    active_loans: int
    default_risk_average: float
    loan_revenue: float = 0.0
    missed_payments: int = 0
    defaulted_loans: int = 0
    paid_off_loans: int = 0
    collection_recovered: float = 0.0
    collection_active: bool = False
    card_revenue: float = 0.0
    overdue_cards: int = 0
    defaulted_cards: int = 0
    late_fee_revenue: float = 0.0
    card_fee_revenue: float = 0.0
    card_late_fee_revenue: float = 0.0
    collection_cost: float = 0.0
    defaulted_loan_amount: float = 0.0
    defaulted_card_amount: float = 0.0
    salary_expense: float = 0.0
    renegotiated_cases: int = 0
    renegotiated_amount: float = 0.0


class WeekPerformance(BaseModel):
    total_score: int
    components: dict[str, int]
    completed_goals: int
    average_satisfaction: float
    revenue: float
    efficiency: float


class PromotionInfo(BaseModel):
    old_role: str
    new_role: str
    requirements_met: bool
    completed_goals: int
    score: int


class WeekReport(BaseModel):
    week_number: int
    score: int
    completed_goals: int
    goals_total: int
    performance: WeekPerformance
    xp_gained: int
    promotion: PromotionInfo | None = None


class CreditCommitteeResult(BaseModel):
    case_id: int
    client_id: int
    client_name: str
    status: str
    product_type: str
    committee_score: float
    requested_terms: dict = Field(default_factory=dict)
    recommended_terms: dict = Field(default_factory=dict)
    reasons: list[str] = Field(default_factory=list)
    resolved_day: int | None = None
    execution_result: dict | None = None


class SessionState(BaseModel):
    id: int
    user_id: int | None = None
    mode: str
    player_role: str
    current_day: int
    current_period: str
    score: int
    week_number: int
    status: str
    timer_duration: int
    period_time_remaining: int
    selic_rate: float
    inflation: float
    economic_scenario: str
    bank: BankSnapshot
    agency: AgencySnapshot | None = None
    queue: list[QueueClientSummary] = Field(default_factory=list)
    goals: list[GoalRead] = Field(default_factory=list)
    events: list[EventRead] = Field(default_factory=list)


class NewSessionRequest(BaseModel):
    bank_name: str = Field(min_length=2, max_length=100)
    mode: str = "sandbox"
    player_role: str = "owner"


class NewSessionResponse(BaseModel):
    session: SessionState


class MySessionsResponse(BaseModel):
    sessions: list[SessionState] = Field(default_factory=list)


class AdvancePeriodResponse(BaseModel):
    session: SessionState
    new_clients: list[int] = Field(default_factory=list)
    event: EventPreview | None = None
    summary: DaySummary | None = None
    week_report: WeekReport | None = None
    committee_results: list[CreditCommitteeResult] = Field(default_factory=list)


class TickResponse(BaseModel):
    new_clients: list[QueueClientSummary] = Field(default_factory=list)
    budget_exhausted: bool = False


class SummaryResponse(BaseModel):
    session_id: int
    day_summary: DaySummary
    week_report: WeekReport | None = None
