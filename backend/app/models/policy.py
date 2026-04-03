from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import Float, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Bank


class BankPolicy(Base):
    __tablename__ = "bank_policies"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), unique=True)

    min_score_checking: Mapped[int] = mapped_column(Integer, default=0)
    min_score_savings: Mapped[int] = mapped_column(Integer, default=0)
    min_score_credit_card: Mapped[int] = mapped_column(Integer, default=450)
    min_score_personal_loan: Mapped[int] = mapped_column(Integer, default=520)
    min_score_payroll_loan: Mapped[int] = mapped_column(Integer, default=600)

    min_income_checking: Mapped[float] = mapped_column(Float, default=0.0)
    min_income_savings: Mapped[float] = mapped_column(Float, default=0.0)
    min_income_credit_card: Mapped[float] = mapped_column(Float, default=1200.0)
    min_income_personal_loan: Mapped[float] = mapped_column(Float, default=1800.0)
    min_income_payroll_loan: Mapped[float] = mapped_column(Float, default=2200.0)

    income_proof_policy: Mapped[str] = mapped_column(String(20), default="above_threshold")
    income_proof_threshold: Mapped[float] = mapped_column(Float, default=5000.0)

    max_credit_score_a: Mapped[float] = mapped_column(Float, default=50000.0)
    max_credit_score_b: Mapped[float] = mapped_column(Float, default=30000.0)
    max_credit_score_c: Mapped[float] = mapped_column(Float, default=15000.0)
    max_credit_score_d: Mapped[float] = mapped_column(Float, default=5000.0)
    max_credit_score_e: Mapped[float] = mapped_column(Float, default=0.0)
    min_score_mortgage: Mapped[int] = mapped_column(Integer, default=700)
    min_income_mortgage: Mapped[float] = mapped_column(Float, default=8000.0)
    min_score_working_capital: Mapped[int] = mapped_column(Integer, default=600)
    min_income_working_capital: Mapped[float] = mapped_column(Float, default=15000.0)
    mortgage_down_payment_pct: Mapped[float] = mapped_column(Float, default=20.0)
    pension_admin_fee_pct: Mapped[float] = mapped_column(Float, default=2.0)

    late_fee_rate: Mapped[float] = mapped_column(Float, default=1.0)
    late_penalty_pct: Mapped[float] = mapped_column(Float, default=2.0)
    card_late_fee_rate: Mapped[float] = mapped_column(Float, default=1.5)
    renegotiation_max_extension_months: Mapped[int] = mapped_column(Integer, default=18)
    renegotiation_max_rate_discount_pct: Mapped[float] = mapped_column(Float, default=15.0)
    renegotiation_max_late_fee_discount_pct: Mapped[float] = mapped_column(Float, default=35.0)
    renegotiation_card_max_installments: Mapped[int] = mapped_column(Integer, default=12)

    bank: Mapped["Bank"] = relationship(back_populates="policy")
