from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Bank


class Shareholder(Base):
    __tablename__ = "shareholders"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    shareholder_type: Mapped[str] = mapped_column(String(20))  # angel, venture, institutional, public
    shares_pct: Mapped[float] = mapped_column(Float)
    invested_amount: Mapped[float] = mapped_column(Float)
    expected_return_pct: Mapped[float] = mapped_column(Float)  # annual
    satisfaction: Mapped[int] = mapped_column(Integer, default=70)
    patience: Mapped[int] = mapped_column(Integer, default=30)  # weeks
    joined_week: Mapped[int] = mapped_column(Integer)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship(back_populates="shareholders")


class ShareTransaction(Base):
    __tablename__ = "share_transactions"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    transaction_type: Mapped[str] = mapped_column(String(20))  # sell_shares, buy_back, dividend, ipo
    shares_pct: Mapped[float] = mapped_column(Float, default=0.0)
    amount: Mapped[float] = mapped_column(Float)
    counterparty: Mapped[str] = mapped_column(String(100))
    week: Mapped[int] = mapped_column(Integer)
    day: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())


class DividendPayment(Base):
    __tablename__ = "dividend_payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    week: Mapped[int] = mapped_column(Integer)
    total_amount: Mapped[float] = mapped_column(Float)
    per_share_amount: Mapped[float] = mapped_column(Float)
    paid_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
