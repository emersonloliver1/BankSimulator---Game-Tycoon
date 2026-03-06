from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.game import QueueClientSummary


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class AccountRead(SchemaBase):
    id: int
    client_id: int
    agency_id: int
    account_type: str
    balance: float
    opened_at: datetime


class ClientRead(SchemaBase):
    id: int
    game_session_id: int
    name: str
    income: float
    credit_score: int
    risk_profile: str
    satisfaction: int
    demand_type: str
    demand_details: dict | None = None
    status: str
    arrived_at: datetime
    patience: int
    session_day: int
    session_period: str
    served_at: datetime | None = None
    accounts: list[AccountRead] = Field(default_factory=list)


class QueueResponse(BaseModel):
    session_id: int
    current_day: int
    current_period: str
    queue: list[QueueClientSummary] = Field(default_factory=list)


class ServeClientAction(BaseModel):
    type: str
    product_id: int | None = None
    amount: float | None = None
    term: int | None = None
    account_type: str | None = None
    initial_deposit: float | None = None
    resolved: bool | None = None


class ServiceResult(BaseModel):
    success: bool
    score_change: int
    satisfaction_change: int
    revenue: float
    loan_id: int | None = None
    account_type: str | None = None
    product_id: int | None = None
    product_type: str | None = None
    amount: float | None = None
    resolved: bool | None = None
    evaluation: dict | None = None
