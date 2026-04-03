from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class BaselIndicatorRead(SchemaBase):
    id: int
    day: int
    tier1_capital: float
    tier2_capital: float
    total_capital: float
    risk_weighted_assets: float
    basel_ratio: float
    minimum_required: float
    buffer_conservation: float
    status: str


class SuspiciousActivityRead(SchemaBase):
    id: int
    client_id: int
    type: str
    description: str
    amount: float
    day: int
    status: str
    is_real: int
    reported_at: datetime | None = None
    penalty_amount: float | None = None
    deadline_day: int


class SuspiciousActivityListResponse(BaseModel):
    alerts: list[SuspiciousActivityRead] = Field(default_factory=list)


class ActivityDecisionResponse(BaseModel):
    success: bool
    reason: str | None = None
    was_real: bool | None = None
    risk: bool | None = None


class AuditFindingRead(BaseModel):
    area: str
    severity: str
    description: str
    recommendation: str


class AuditPenaltyRead(BaseModel):
    type: str
    amount: float | int


class AuditRead(SchemaBase):
    id: int
    type: str
    week: int
    areas_evaluated: list[str] = Field(default_factory=list)
    findings: list[AuditFindingRead] = Field(default_factory=list)
    result: str
    penalties: list[AuditPenaltyRead] = Field(default_factory=list)
    response_deadline: int | None = None
    response: str | None = None


class AuditHistoryResponse(BaseModel):
    audits: list[AuditRead] = Field(default_factory=list)


class BalanceSheetRead(SchemaBase):
    id: int
    day: int
    cash_and_equivalents: float
    compulsory_reserve: float
    government_bonds: float
    credit_operations: float
    provision_pcld: float
    interbank_assets: float
    fixed_assets: float
    total_assets: float
    demand_deposits: float
    time_deposits_cdb: float
    interbank_liabilities: float
    labor_obligations: float
    total_liabilities: float
    equity_capital: float
    retained_earnings: float
    total_equity: float


class RegulatorySnapshotRead(SchemaBase):
    id: int
    day: int
    basel_ratio: float
    basel_status: str
    compulsory_deficit: float
    lcr: float
    pending_pld_alerts: int
    overdue_pld_alerts: int
    last_audit_result: str | None = None
    provision_adequacy: float
