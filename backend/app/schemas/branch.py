from __future__ import annotations

from pydantic import BaseModel, Field

from app.schemas.bank import EmployeeRead


class BriefingCreateRequest(BaseModel):
    priorities: list[str] = Field(default_factory=list, max_length=2)


class BriefingRead(BaseModel):
    id: int
    session_id: int
    day: int
    yesterday_summary: dict = Field(default_factory=dict)
    today_priorities: list[str] = Field(default_factory=list)
    staff_allocation: dict = Field(default_factory=dict)
    campaign_id: int | None = None


class EmployeeTargetRead(BaseModel):
    id: int
    employee_id: int
    employee_name: str
    employee_role: str
    week: int
    target_type: str
    target_value: int
    current_progress: int
    bonus_amount: float


class EmployeeTargetsResponse(BaseModel):
    week: int
    targets: list[EmployeeTargetRead] = Field(default_factory=list)


class CampaignCreateRequest(BaseModel):
    name: str
    product_type: str
    bonus_description: str = ""
    marketing_cost: float = Field(default=5000.0, ge=0)
    demand_multiplier: float = Field(default=1.5, gt=0)
    duration_days: int = Field(default=5, ge=1)


class CampaignRead(BaseModel):
    id: int
    bank_id: int
    name: str
    product_type: str
    bonus_description: str
    marketing_cost: float
    demand_multiplier: float
    duration_days: int
    days_remaining: int
    status: str
    results: dict = Field(default_factory=dict)


class EmployeeTrainingRequest(BaseModel):
    training_type: str = "general"


class EmployeeTrainingResult(BaseModel):
    employee_id: int
    training_type: str
    new_skill: int
    specialization: str | None = None
    cost: float


class EmployeeTrainingResponse(BaseModel):
    success: bool
    message: str
    result: EmployeeTrainingResult
    employee: EmployeeRead


class NPCActionEmployeeRead(BaseModel):
    employee_id: int
    name: str
    role: str
    specialization: str | None = None
    autonomous_actions_today: int
    errors_today: int
    clients_served_today: int
    revenue_generated_today: float


class NPCActionsResponse(BaseModel):
    day: int
    week_number: int
    period: str
    employees: list[NPCActionEmployeeRead] = Field(default_factory=list)
