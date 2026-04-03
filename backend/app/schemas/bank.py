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
    deposit_liabilities: float = 0.0
    cdb_liabilities: float = 0.0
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
    annual_fee: float
    is_active: bool


class CreateProductRequest(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    product_type: str
    interest_rate: float = Field(ge=0)
    commission: float = Field(ge=0)
    min_credit_score: int = Field(ge=0, le=1000)
    min_income: float = Field(ge=0)
    annual_fee: float = Field(default=0.0, ge=0)
    is_active: bool = True


class UpdateProductRequest(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    interest_rate: float | None = Field(default=None, ge=0)
    commission: float | None = Field(default=None, ge=0)
    min_credit_score: int | None = Field(default=None, ge=0, le=1000)
    min_income: float | None = Field(default=None, ge=0)
    annual_fee: float | None = Field(default=None, ge=0)
    is_active: bool | None = None


class ProductRecommendationResponse(BaseModel):
    name: str
    product_type: str
    interest_rate: float
    commission: float
    annual_fee: float
    min_credit_score: int
    min_income: float
    reasoning: str


class EmployeeRead(SchemaBase):
    id: int
    agency_id: int
    name: str
    role: str
    salary: float
    skill: int
    motivation: int
    experience: int
    specialization: str | None = None
    autonomous_actions_today: int = 0
    errors_today: int = 0
    clients_served_today: int = 0
    revenue_generated_today: float = 0.0
    hired_at: datetime


class FinancialsResponse(BaseModel):
    capital: float
    deposit_liabilities: float = 0.0
    cdb_liabilities: float = 0.0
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


class GuicheTickResult(BaseModel):
    employee_id: int
    employee_name: str
    client_id: int
    client_name: str
    action_type: str
    success: bool
    revenue: float
    satisfaction_change: int


class GuicheState(BaseModel):
    employee_id: int
    status: str
    cooldown_remaining: float


class GuicheTickResponse(BaseModel):
    results: list[GuicheTickResult]
    guiche_states: list[GuicheState]
