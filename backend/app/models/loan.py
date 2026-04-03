from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, CheckConstraint, DateTime, Float, ForeignKey, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Agency, Bank
    from app.models.client import Client


class Product(Base):
    __tablename__ = "products"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"))
    name: Mapped[str] = mapped_column(String(100))
    product_type: Mapped[str] = mapped_column(String(30))
    interest_rate: Mapped[float] = mapped_column(Float)
    commission: Mapped[float] = mapped_column(Float, default=0.0)
    min_credit_score: Mapped[int] = mapped_column(Integer, default=0)
    min_income: Mapped[float] = mapped_column(Float, default=0.0)
    annual_fee: Mapped[float] = mapped_column(Float, default=0.0)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)

    bank: Mapped["Bank"] = relationship(back_populates="products")
    loans: Mapped[list["Loan"]] = relationship(back_populates="product", cascade="all, delete-orphan")


class Loan(Base):
    __tablename__ = "loans"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id"))
    amount: Mapped[float] = mapped_column(Float)
    interest_rate: Mapped[float] = mapped_column(Float)
    term_months: Mapped[int] = mapped_column(Integer)
    monthly_payment: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="active")
    approved_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    payments_made: Mapped[int] = mapped_column(Integer, default=0)
    missed_payments: Mapped[int] = mapped_column(Integer, default=0)
    remaining_balance: Mapped[float | None] = mapped_column(Float, nullable=True)

    client: Mapped["Client"] = relationship(back_populates="loans")
    product: Mapped[Product] = relationship(back_populates="loans")
    agency: Mapped["Agency"] = relationship(back_populates="loans")
    payments: Mapped[list["LoanPayment"]] = relationship(
        back_populates="loan",
        cascade="all, delete-orphan",
        order_by="LoanPayment.installment_number",
    )
    risk_classification: Mapped["CreditRiskClassification | None"] = relationship(
        back_populates="loan",
        cascade="all, delete-orphan",
        uselist=False,
    )
    collateral: Mapped["Collateral | None"] = relationship(
        back_populates="loan",
        cascade="all, delete-orphan",
        uselist=False,
    )


class LoanPayment(Base):
    __tablename__ = "loan_payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id", ondelete="CASCADE"), index=True)
    installment_number: Mapped[int] = mapped_column(Integer)
    amount: Mapped[float] = mapped_column(Float)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    due_day: Mapped[int] = mapped_column(Integer)
    paid_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    late_interest_accrued: Mapped[float] = mapped_column(Float, default=0.0)

    loan: Mapped[Loan] = relationship(back_populates="payments")


class CreditCardAccount(Base):
    __tablename__ = "credit_card_accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id"))
    credit_limit: Mapped[float] = mapped_column(Float)
    used_amount: Mapped[float] = mapped_column(Float, default=0.0)
    bill_due_day: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="active")
    opened_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped["Client"] = relationship(back_populates="credit_cards")
    product: Mapped[Product] = relationship()
    agency: Mapped["Agency"] = relationship()
    invoices: Mapped[list["CreditCardInvoice"]] = relationship(
        back_populates="card",
        cascade="all, delete-orphan",
        order_by="CreditCardInvoice.cycle_day",
    )
    risk_classification: Mapped["CreditRiskClassification | None"] = relationship(
        back_populates="card",
        cascade="all, delete-orphan",
        uselist=False,
    )


class CreditCardInvoice(Base):
    __tablename__ = "credit_card_invoices"

    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int] = mapped_column(ForeignKey("credit_card_accounts.id", ondelete="CASCADE"), index=True)
    cycle_day: Mapped[int] = mapped_column(Integer)
    due_day: Mapped[int] = mapped_column(Integer)
    amount: Mapped[float] = mapped_column(Float)
    paid_amount: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    paid_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    missed_cycles: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    late_interest_accrued: Mapped[float] = mapped_column(Float, default=0.0)

    card: Mapped[CreditCardAccount] = relationship(back_populates="invoices")


class InsurancePolicy(Base):
    __tablename__ = "insurance_policies"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    monthly_premium: Mapped[float] = mapped_column(Float)
    coverage_type: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20), default="active")
    started_day: Mapped[int] = mapped_column(Integer)
    last_charged_day: Mapped[int] = mapped_column(Integer)
    missed_payments: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped["Client"] = relationship()
    product: Mapped[Product] = relationship()


class CDBInvestment(Base):
    __tablename__ = "cdb_investments"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    amount: Mapped[float] = mapped_column(Float)
    annual_rate: Mapped[float] = mapped_column(Float)
    started_day: Mapped[int] = mapped_column(Integer)
    maturity_day: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="active")
    accrued_interest: Mapped[float] = mapped_column(Float, default=0.0)
    withdrawn_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped["Client"] = relationship()


class MortgageDetail(Base):
    __tablename__ = "mortgage_details"

    id: Mapped[int] = mapped_column(primary_key=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id", ondelete="CASCADE"), unique=True, index=True)
    property_value: Mapped[float] = mapped_column(Float)
    down_payment: Mapped[float] = mapped_column(Float)
    amortization_type: Mapped[str] = mapped_column(String(10), default="SAC")  # SAC or PRICE
    appraisal_fee: Mapped[float] = mapped_column(Float, default=2500.0)

    loan: Mapped[Loan] = relationship()


class PensionFund(Base):
    __tablename__ = "pension_funds"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("products.id"))
    monthly_contribution: Mapped[float] = mapped_column(Float)
    admin_fee_pct: Mapped[float] = mapped_column(Float, default=2.0)
    balance: Mapped[float] = mapped_column(Float, default=0.0)
    total_contributed: Mapped[float] = mapped_column(Float, default=0.0)
    started_day: Mapped[int] = mapped_column(Integer)
    maturity_day: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="active")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped["Client"] = relationship()
    product: Mapped[Product] = relationship()


class DailyProfitSnapshot(Base):
    __tablename__ = "daily_profit_snapshots"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"))
    day: Mapped[int] = mapped_column(Integer)
    week_number: Mapped[int] = mapped_column(Integer, default=1)
    loan_interest_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    late_fee_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    card_fee_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    card_late_fee_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    collection_cost: Mapped[float] = mapped_column(Float, default=0.0)
    campaign_cost: Mapped[float] = mapped_column(Float, default=0.0)
    total_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    total_cost: Mapped[float] = mapped_column(Float, default=0.0)
    net_profit: Mapped[float] = mapped_column(Float, default=0.0)
    # Operational fields (persisted DaySummary)
    clients_served: Mapped[int] = mapped_column(Integer, default=0)
    clients_left_angry: Mapped[int] = mapped_column(Integer, default=0)
    service_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    average_satisfaction: Mapped[float] = mapped_column(Float, default=0.0)
    active_loans: Mapped[int] = mapped_column(Integer, default=0)
    default_risk_average: Mapped[float] = mapped_column(Float, default=0.0)
    missed_payments: Mapped[int] = mapped_column(Integer, default=0)
    defaulted_loans: Mapped[int] = mapped_column(Integer, default=0)
    paid_off_loans: Mapped[int] = mapped_column(Integer, default=0)
    collection_recovered: Mapped[float] = mapped_column(Float, default=0.0)
    card_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    overdue_cards: Mapped[int] = mapped_column(Integer, default=0)
    defaulted_cards: Mapped[int] = mapped_column(Integer, default=0)
    defaulted_loan_amount: Mapped[float] = mapped_column(Float, default=0.0)
    defaulted_card_amount: Mapped[float] = mapped_column(Float, default=0.0)
    salary_expense: Mapped[float] = mapped_column(Float, default=0.0)
    insurance_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    cdb_interest_paid: Mapped[float] = mapped_column(Float, default=0.0)
    mortgage_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    working_capital_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    pension_admin_revenue: Mapped[float] = mapped_column(Float, default=0.0)
    renegotiated_cases: Mapped[int] = mapped_column(Integer, default=0)
    renegotiated_amount: Mapped[float] = mapped_column(Float, default=0.0)
    dividend_paid: Mapped[float] = mapped_column(Float, default=0.0)
    provision_expense: Mapped[float] = mapped_column(Float, default=0.0)
    total_provision: Mapped[float] = mapped_column(Float, default=0.0)
    collateral_recovery: Mapped[float] = mapped_column(Float, default=0.0)

    bank: Mapped["Bank"] = relationship()


class CreditRiskClassification(Base):
    __tablename__ = "credit_risk_classifications"
    __table_args__ = (
        CheckConstraint("loan_id IS NOT NULL OR card_id IS NOT NULL", name="ck_risk_has_target"),
        Index("ix_risk_bank_classification", "bank_id", "classification"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    loan_id: Mapped[int | None] = mapped_column(ForeignKey("loans.id"), nullable=True)
    card_id: Mapped[int | None] = mapped_column(ForeignKey("credit_card_accounts.id"), nullable=True)
    classification: Mapped[str] = mapped_column(String(1), default="A")
    provision_percentage: Mapped[float] = mapped_column(Float, default=0.005)
    days_overdue: Mapped[int] = mapped_column(Integer, default=0)
    reclassified_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    previous_classification: Mapped[str | None] = mapped_column(String(1), nullable=True)
    reason: Mapped[str] = mapped_column(String(50), default="initial_rating")

    bank: Mapped["Bank"] = relationship()
    loan: Mapped["Loan | None"] = relationship(back_populates="risk_classification")
    card: Mapped["CreditCardAccount | None"] = relationship(back_populates="risk_classification")


class Collateral(Base):
    __tablename__ = "collaterals"
    __table_args__ = (
        Index("ix_collateral_bank_status", "bank_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    loan_id: Mapped[int] = mapped_column(ForeignKey("loans.id"))
    type: Mapped[str] = mapped_column(String(30), default="none")
    description: Mapped[str] = mapped_column(String(255), default="")
    appraised_value: Mapped[float] = mapped_column(Float, default=0.0)
    ltv_ratio: Mapped[float] = mapped_column(Float, default=0.0)
    status: Mapped[str] = mapped_column(String(20), default="active")
    executed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    recovery_amount: Mapped[float | None] = mapped_column(Float, nullable=True)

    bank: Mapped["Bank"] = relationship()
    loan: Mapped["Loan"] = relationship(back_populates="collateral")
