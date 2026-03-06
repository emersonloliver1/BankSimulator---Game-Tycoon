from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class BankSnapshot(SchemaBase):
    id: int
    name: str
    capital: float
    reputation: int
    valuation: float


class QueueClientSummary(SchemaBase):
    id: int
    name: str
    income: float
    credit_score: int
    risk_profile: str
    satisfaction: int
    demand_type: str
    demand_details: dict | None = None
    status: str
    patience: int
    session_day: int
    session_period: str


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
    occurred_at: datetime | None = None


class EventPreview(BaseModel):
    title: str
    event_type: str


class DaySummary(BaseModel):
    day: int
    clients_served: int
    clients_left_angry: int
    revenue: float
    average_satisfaction: float
    active_loans: int
    default_risk_average: float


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
    selic_rate: float
    inflation: float
    economic_scenario: str
    bank: BankSnapshot
    queue: list[QueueClientSummary] = Field(default_factory=list)
    goals: list[GoalRead] = Field(default_factory=list)
    events: list[EventRead] = Field(default_factory=list)


class NewSessionRequest(BaseModel):
    mode: Literal["career", "sandbox"]
    player_role: Literal["teller", "analyst", "manager", "director", "owner"]
    bank_name: str = Field(min_length=2, max_length=100)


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


class SummaryResponse(BaseModel):
    session_id: int
    day_summary: DaySummary
    week_report: WeekReport | None = None
