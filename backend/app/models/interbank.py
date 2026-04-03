from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class InterbankLoan(Base):
    __tablename__ = "interbank_loans"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    loan_type: Mapped[str] = mapped_column(String(20))  # "overnight" or "manual"
    original_amount: Mapped[float] = mapped_column(Float)
    remaining_amount: Mapped[float] = mapped_column(Float)
    interest_rate: Mapped[float] = mapped_column(Float)  # annual rate
    daily_payment: Mapped[float] = mapped_column(Float, default=0.0)  # for manual loans
    term_days: Mapped[int] = mapped_column(Integer, default=0)  # 0 for overnight
    days_remaining: Mapped[int] = mapped_column(Integer, default=0)
    total_interest_paid: Mapped[float] = mapped_column(Float, default=0.0)
    cdi_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    spread: Mapped[float] = mapped_column(Float, default=0.0)
    counterparty: Mapped[str | None] = mapped_column(String(100), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="active")  # active, paid_off
    created_at_day: Mapped[int] = mapped_column(Integer)
    created_at_week: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship(back_populates="interbank_loans")
