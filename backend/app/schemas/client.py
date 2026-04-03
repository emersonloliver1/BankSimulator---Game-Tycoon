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
    account_number: str | None = None
    balance: float
    opened_at: datetime


class ClientRead(SchemaBase):
    id: int
    game_session_id: int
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
    arrived_at: datetime
    patience: int
    session_day: int
    session_period: str
    served_at: datetime | None = None
    cpf: str | None = None
    cnpj: str | None = None
    address: str | None = None
    company_legal_name: str | None = None
    trade_name: str | None = None
    company_size: str | None = None
    business_context: dict | None = None
    actual_income: float | None = None
    income_verified: bool = False
    serasim_score: int | None = None
    serasim_data: dict | None = None
    internal_score: int = 50
    is_bank_client: bool = False
    bank_id: int | None = None
    relationship_start: datetime | None = None
    personality: str | None = None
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
    term_months: int | None = None
    credit_limit: float | None = None
    account_type: str | None = None
    initial_deposit: float | None = None
    resolved: bool | None = None
    denied: bool | None = None
    upsell_ids: list[int] | None = None
    card_id: int | None = None
    new_limit: float | None = None
    rate: float | None = None
    property_value: float | None = None
    down_payment: float | None = None
    amortization_type: str | None = None
    defense_override: bool | None = None
    collateral_type: str | None = None
    collateral_value: float | None = None
    collateral_description: str | None = None


class ServiceResult(BaseModel):
    success: bool
    score_change: int
    satisfaction_change: int
    revenue: float
    message: str | None = None
    loan_id: int | None = None
    account_type: str | None = None
    account_number: str | None = None
    product_id: int | None = None
    product_type: str | None = None
    amount: float | None = None
    credit_limit: float | None = None
    resolved: bool | None = None
    evaluation: dict | None = None
    card_id: int | None = None
    old_limit: float | None = None
    new_limit: float | None = None
    recommendation: dict | None = None


class SerasimConsultResponse(BaseModel):
    score: int
    grade: str
    debts: list[dict]
    credit_history_months: int
    recent_queries: int
    is_negative: bool
    aml_risk_score: int | None = None
    pep_flag: bool | None = None
    sanctions_hit: bool | None = None
    consultation_cost: float
    consultation_meta: dict | None = None


class RiskFactor(BaseModel):
    type: str
    severity: str
    label: str
    detail: str


class PolicyThresholds(BaseModel):
    min_score: int
    min_income: float
    original_min_score: int
    original_min_income: float
    income_proof_policy: str
    income_proof_threshold: float
    economic_scenario: str
    max_credit_for_grade: float | None = None
    client_grade: str | None = None
    payroll_margin: float | None = None


class RegistrationDecisionResponse(BaseModel):
    approved: bool
    reasons: list[str]
    can_override: bool
    offered_amount: float | None = None
    risk_factors: list[RiskFactor] = []
    policy_thresholds: PolicyThresholds | None = None
    operational_context: dict | None = None
    decision_breakdown: dict | None = None


class CompleteRegistrationRequest(BaseModel):
    cross_sell_ids: list[int] = []


class RegistrationOverrideRequest(BaseModel):
    approve: bool
    reason: str | None = None


class CreditDefenseResponse(BaseModel):
    approved: bool
    defense_type: str = "loan"
    product_type: str | None = None
    original_amount: float
    approved_amount: float
    interest_rate: float
    term_months: int
    monthly_payment: float
    total_cost: float
    income_commitment_pct: float
    analysis_fee: float
    reasons: list[str]
    # Card-specific fields
    card_tier: str | None = None
    approved_limit: float | None = None
    annual_fee: float | None = None


class CreditCommitteeSubmitRequest(BaseModel):
    demand_type: str | None = None
    product_id: int | None = None
    amount: float | None = None
    term_months: int | None = None
    interest_rate: float | None = None
    property_value: float | None = None
    down_payment: float | None = None
    amortization_type: str | None = None
    desired_limit: float | None = None
    card_tier: str | None = None
    annual_fee: float | None = None
    collateral_type: str | None = None
    collateral_value: float | None = None
    collateral_description: str | None = None


class CreditCommitteeCaseRead(BaseModel):
    case_id: int
    client_id: int
    client_name: str
    status: str
    product_type: str
    committee_score: float
    requested_terms: dict = {}
    recommended_terms: dict = {}
    reasons: list[str] = []
    resolved_day: int | None = None
    execution_result: dict | None = None
    committee_meta: dict | None = None


class CreditCommitteeSubmitResponse(BaseModel):
    case_id: int
    client_id: int
    client_name: str
    status: str
    committee_score: float
    requires_end_of_day: bool
    recommended_terms: dict = {}
    requested_terms: dict = {}
    reasons: list[str] = []
    analysis_fee: float = 0.0
    product_type: str
    execution_result: dict | None = None
    committee_meta: dict | None = None


class PreApprovedLoan(BaseModel):
    product_id: int
    product_type: str
    product_name: str
    amount: float
    term_months: int
    interest_rate: float  # annual
    monthly_payment: float


class QuickLoanContractRequest(BaseModel):
    product_id: int


class QuickLoanContractResponse(BaseModel):
    success: bool
    loan_id: int | None = None
    amount: float = 0.0
    term_months: int = 0
    interest_rate: float = 0.0
    monthly_payment: float = 0.0
    total_cost: float = 0.0
    product_type: str = ""
    product_name: str = ""
    message: str = ""


class CompleteRegistrationResponse(BaseModel):
    success: bool
    message: str = ""
    pre_approved_loans: list[PreApprovedLoan] = []


class PortfolioResponse(BaseModel):
    clients: list[ClientRead]
    total: int
    limit: int


class IncomeVerificationResponse(BaseModel):
    financial_label: str
    declared_amount: float
    verified_amount: float
    match: bool
    actual_income: float | None = None
    actual_monthly_revenue: float | None = None
