from __future__ import annotations

from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.loan import LoanDetailRead
from app.schemas.renegotiation import RenegotiationHistoryRead


class PortfolioLoansSummary(BaseModel):
    total_active_loans: int
    total_outstanding: float
    total_overdue: int
    total_defaulted: int
    overdue_percentage: float
    daily_revenue: float
    collection_dept_active: bool
    total_paid_off: int = 0
    loan_profit: float = 0.0
    card_profit: float = 0.0
    late_fee_profit: float = 0.0
    pension_profit: float = 0.0
    total_profit: float = 0.0
    profit_margin: float = 0.0
    renegotiated_cases: int = 0
    renegotiated_amount: float = 0.0


class LatestInvoiceInfo(BaseModel):
    amount: float
    paid_amount: float
    due_day: int
    paid_day: int | None = None
    late_interest_accrued: float = 0.0
    missed_cycles: int = 0
    status: str = "pending"


class InvoiceHistoryItem(BaseModel):
    id: int
    cycle_day: int
    due_day: int
    amount: float
    paid_amount: float
    status: str
    paid_day: int | None = None
    late_interest_accrued: float = 0.0
    missed_cycles: int = 0


class CreditCardSummary(BaseModel):
    id: int
    client_id: int
    client_name: str
    card_product: str
    credit_limit: float = Field(ge=0)
    used_amount: float = Field(ge=0)
    bill_status: str
    overdue_amount: float
    card_status: str = "active"
    bill_due_day: int = 0
    annual_fee: float = 0.0
    interest_rate: float = 0.0
    latest_invoice: LatestInvoiceInfo | None = None
    invoices: list[InvoiceHistoryItem] = []
    renegotiation_eligible: bool = False
    renegotiation_status: str | None = None
    last_renegotiation: RenegotiationHistoryRead | None = None


class IssueCreditCardRequest(BaseModel):
    product_id: int | None = None
    credit_limit: float
    used_amount: float = 0.0


class IssueCreditCardResponse(BaseModel):
    card_id: int
    client_id: int
    credit_limit: float
    used_amount: float
    due_day: int
    status: str


class PortfolioLoansListResponse(BaseModel):
    loans: list[LoanDetailRead] = Field(default_factory=list)


class PortfolioCardsResponse(BaseModel):
    cards: list[CreditCardSummary] = Field(default_factory=list)


class AccountSummary(BaseModel):
    id: int
    client_id: int
    client_name: str
    account_type: str
    account_number: str | None = None
    balance: float
    opened_at: datetime

    model_config = ConfigDict(from_attributes=True)


class PortfolioAccountsResponse(BaseModel):
    accounts: list[AccountSummary] = Field(default_factory=list)


class ProfitSnapshotRead(BaseModel):
    day: int
    week_number: int = 1
    loan_interest_revenue: float
    late_fee_revenue: float
    card_fee_revenue: float
    card_late_fee_revenue: float
    collection_cost: float
    total_revenue: float
    total_cost: float
    net_profit: float
    clients_served: int = 0
    clients_left_angry: int = 0
    service_revenue: float = 0.0
    average_satisfaction: float = 0.0
    active_loans: int = 0
    default_risk_average: float = 0.0
    missed_payments: int = 0
    defaulted_loans: int = 0
    paid_off_loans: int = 0
    collection_recovered: float = 0.0
    card_revenue: float = 0.0
    overdue_cards: int = 0
    defaulted_cards: int = 0
    defaulted_loan_amount: float = 0.0
    defaulted_card_amount: float = 0.0
    salary_expense: float = 0.0
    insurance_revenue: float = 0.0
    cdb_interest_paid: float = 0.0
    mortgage_revenue: float = 0.0
    working_capital_revenue: float = 0.0
    pension_admin_revenue: float = 0.0
    renegotiated_cases: int = 0
    renegotiated_amount: float = 0.0

    model_config = ConfigDict(from_attributes=True)


class ProfitHistoryResponse(BaseModel):
    snapshots: list[ProfitSnapshotRead]
