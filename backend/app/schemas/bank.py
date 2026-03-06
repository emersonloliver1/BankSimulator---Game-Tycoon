from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.game import EventRead, GoalRead


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class BankRead(SchemaBase):
    id: int
    name: str
    capital: float
    reputation: int
    valuation: float
    created_at: datetime


class ProductRead(SchemaBase):
    id: int
    bank_id: int
    name: str
    product_type: str
    interest_rate: float
    commission: float
    min_credit_score: int
    min_income: float
    is_active: bool


class EmployeeRead(SchemaBase):
    id: int
    agency_id: int
    name: str
    role: str
    salary: float
    skill: int
    motivation: int
    experience: int
    hired_at: datetime


class FinancialsResponse(BaseModel):
    capital: float
    valuation: float
    reputation: int
    total_clients: int
    total_accounts: int
    active_loans: int
    total_revenue: float


class HireEmployeeRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    role: str = "teller"
    salary: float | None = Field(default=None, gt=0)


class EmployeeActionResponse(BaseModel):
    success: bool
    message: str
    employee: EmployeeRead | None = None


class EmployeesResponse(BaseModel):
    employees: list[EmployeeRead]


class ProductsResponse(BaseModel):
    products: list[ProductRead]


class GoalsResponse(BaseModel):
    goals: list[GoalRead]


class EventsResponse(BaseModel):
    events: list[EventRead]
