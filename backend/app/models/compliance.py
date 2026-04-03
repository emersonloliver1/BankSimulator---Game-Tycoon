from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Bank
    from app.models.client import Client


class BaselIndicator(Base):
    __tablename__ = "basel_indicators"
    __table_args__ = (
        UniqueConstraint("bank_id", "day", name="uq_basel_bank_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    tier1_capital: Mapped[float] = mapped_column(Float, default=0.0)
    tier2_capital: Mapped[float] = mapped_column(Float, default=0.0)
    total_capital: Mapped[float] = mapped_column(Float, default=0.0)
    risk_weighted_assets: Mapped[float] = mapped_column(Float, default=0.0)
    basel_ratio: Mapped[float] = mapped_column(Float, default=0.0)
    minimum_required: Mapped[float] = mapped_column(Float, default=10.5)
    buffer_conservation: Mapped[float] = mapped_column(Float, default=2.5)
    status: Mapped[str] = mapped_column(String(20), default="adequate")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship()


class SuspiciousActivity(Base):
    __tablename__ = "suspicious_activities"
    __table_args__ = (
        Index("ix_suspicious_bank_status_day", "bank_id", "status", "day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    type: Mapped[str] = mapped_column(String(40))
    description: Mapped[str] = mapped_column(Text, default="")
    amount: Mapped[float] = mapped_column(Float, default=0.0)
    day: Mapped[int] = mapped_column(Integer)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    is_real: Mapped[int] = mapped_column(Integer, default=1)
    reported_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    penalty_amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    deadline_day: Mapped[int] = mapped_column(Integer)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship()
    client: Mapped["Client"] = relationship()


class Audit(Base):
    __tablename__ = "audits"
    __table_args__ = (
        Index("ix_audit_bank_week", "bank_id", "week"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    type: Mapped[str] = mapped_column(String(20))
    week: Mapped[int] = mapped_column(Integer)
    areas_evaluated: Mapped[str] = mapped_column(Text, default="[]")
    findings: Mapped[str] = mapped_column(Text, default="[]")
    result: Mapped[str] = mapped_column(String(20), default="approved")
    penalties: Mapped[str] = mapped_column(Text, default="[]")
    response_deadline: Mapped[int | None] = mapped_column(Integer, nullable=True)
    response: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship()


class DailyBalanceSheet(Base):
    __tablename__ = "daily_balance_sheets"
    __table_args__ = (
        UniqueConstraint("bank_id", "day", name="uq_balance_bank_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    cash_and_equivalents: Mapped[float] = mapped_column(Float, default=0.0)
    compulsory_reserve: Mapped[float] = mapped_column(Float, default=0.0)
    government_bonds: Mapped[float] = mapped_column(Float, default=0.0)
    credit_operations: Mapped[float] = mapped_column(Float, default=0.0)
    provision_pcld: Mapped[float] = mapped_column(Float, default=0.0)
    interbank_assets: Mapped[float] = mapped_column(Float, default=0.0)
    fixed_assets: Mapped[float] = mapped_column(Float, default=0.0)
    total_assets: Mapped[float] = mapped_column(Float, default=0.0)
    demand_deposits: Mapped[float] = mapped_column(Float, default=0.0)
    time_deposits_cdb: Mapped[float] = mapped_column(Float, default=0.0)
    interbank_liabilities: Mapped[float] = mapped_column(Float, default=0.0)
    labor_obligations: Mapped[float] = mapped_column(Float, default=0.0)
    total_liabilities: Mapped[float] = mapped_column(Float, default=0.0)
    equity_capital: Mapped[float] = mapped_column(Float, default=0.0)
    retained_earnings: Mapped[float] = mapped_column(Float, default=0.0)
    total_equity: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship()


class DailyRegulatorySnapshot(Base):
    __tablename__ = "daily_regulatory_snapshots"
    __table_args__ = (
        UniqueConstraint("bank_id", "day", name="uq_regulatory_bank_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    basel_ratio: Mapped[float] = mapped_column(Float, default=0.0)
    basel_status: Mapped[str] = mapped_column(String(20), default="adequate")
    compulsory_deficit: Mapped[float] = mapped_column(Float, default=0.0)
    lcr: Mapped[float] = mapped_column(Float, default=1.0)
    pending_pld_alerts: Mapped[int] = mapped_column(Integer, default=0)
    overdue_pld_alerts: Mapped[int] = mapped_column(Integer, default=0)
    last_audit_result: Mapped[str | None] = mapped_column(String(20), nullable=True)
    provision_adequacy: Mapped[float] = mapped_column(Float, default=1.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship()
