from __future__ import annotations

from pydantic import BaseModel, ConfigDict


class BankPolicyRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    bank_id: int
    min_score_checking: int
    min_score_savings: int
    min_score_credit_card: int
    min_score_personal_loan: int
    min_score_payroll_loan: int
    min_income_checking: float
    min_income_savings: float
    min_income_credit_card: float
    min_income_personal_loan: float
    min_income_payroll_loan: float
    income_proof_policy: str
    income_proof_threshold: float
    max_credit_score_a: float
    max_credit_score_b: float
    max_credit_score_c: float
    max_credit_score_d: float
    max_credit_score_e: float
    min_score_mortgage: int = 700
    min_income_mortgage: float = 8000.0
    min_score_working_capital: int = 600
    min_income_working_capital: float = 15000.0
    mortgage_down_payment_pct: float = 20.0
    pension_admin_fee_pct: float = 2.0
    late_fee_rate: float = 1.0
    late_penalty_pct: float = 2.0
    card_late_fee_rate: float = 1.5
    renegotiation_max_extension_months: int = 18
    renegotiation_max_rate_discount_pct: float = 15.0
    renegotiation_max_late_fee_discount_pct: float = 35.0
    renegotiation_card_max_installments: int = 12


class BankPolicyUpdate(BaseModel):
    min_score_checking: int | None = None
    min_score_savings: int | None = None
    min_score_credit_card: int | None = None
    min_score_personal_loan: int | None = None
    min_score_payroll_loan: int | None = None
    min_income_checking: float | None = None
    min_income_savings: float | None = None
    min_income_credit_card: float | None = None
    min_income_personal_loan: float | None = None
    min_income_payroll_loan: float | None = None
    income_proof_policy: str | None = None
    income_proof_threshold: float | None = None
    max_credit_score_a: float | None = None
    max_credit_score_b: float | None = None
    max_credit_score_c: float | None = None
    max_credit_score_d: float | None = None
    max_credit_score_e: float | None = None
    min_score_mortgage: int | None = None
    min_income_mortgage: float | None = None
    min_score_working_capital: int | None = None
    min_income_working_capital: float | None = None
    mortgage_down_payment_pct: float | None = None
    pension_admin_fee_pct: float | None = None
    late_fee_rate: float | None = None
    late_penalty_pct: float | None = None
    card_late_fee_rate: float | None = None
    renegotiation_max_extension_months: int | None = None
    renegotiation_max_rate_discount_pct: float | None = None
    renegotiation_max_late_fee_discount_pct: float | None = None
    renegotiation_card_max_installments: int | None = None
    has_collection_dept: bool | None = None
