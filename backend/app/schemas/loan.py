from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class EvaluateLoanRequest(BaseModel):
    client_id: int
    product_id: int
    amount: float = Field(gt=0)
    term: int = Field(gt=0)


class EvaluateLoanResponse(BaseModel):
    approved: bool
    risk_score: float
    suggested_rate: float
    monthly_payment: float
    reasons: list[str]


class ApproveLoanRequest(BaseModel):
    client_id: int
    product_id: int
    amount: float = Field(gt=0)
    term: int = Field(gt=0)
    rate: float | None = Field(default=None, gt=0)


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


class ApproveLoanResponse(BaseModel):
    loan: LoanRead
    evaluation: EvaluateLoanResponse


class LoansResponse(BaseModel):
    loans: list[LoanRead]
