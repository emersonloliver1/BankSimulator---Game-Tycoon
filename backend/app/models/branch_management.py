from __future__ import annotations

from sqlalchemy import Float, ForeignKey, Index, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class DailyBriefing(Base):
    __tablename__ = "daily_briefings"
    __table_args__ = (
        UniqueConstraint("session_id", "day", name="uq_briefing_session_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    yesterday_summary: Mapped[str] = mapped_column(Text, default="{}")
    today_priorities: Mapped[str] = mapped_column(Text, default="[]")
    staff_allocation: Mapped[str] = mapped_column(Text, default="{}")
    campaign_id: Mapped[int | None] = mapped_column(ForeignKey("campaigns.id"), nullable=True)


class EmployeeTarget(Base):
    __tablename__ = "employee_targets"
    __table_args__ = (
        Index("ix_target_employee_week", "employee_id", "week"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    employee_id: Mapped[int] = mapped_column(ForeignKey("employees.id"), index=True)
    week: Mapped[int] = mapped_column(Integer)
    target_type: Mapped[str] = mapped_column(String(50))
    target_value: Mapped[int] = mapped_column(Integer, default=5)
    current_progress: Mapped[int] = mapped_column(Integer, default=0)
    bonus_amount: Mapped[float] = mapped_column(Float, default=0.0)


class Campaign(Base):
    __tablename__ = "campaigns"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    product_type: Mapped[str] = mapped_column(String(50))
    bonus_description: Mapped[str] = mapped_column(String(255), default="")
    marketing_cost: Mapped[float] = mapped_column(Float, default=5000.0)
    demand_multiplier: Mapped[float] = mapped_column(Float, default=1.5)
    duration_days: Mapped[int] = mapped_column(Integer, default=5)
    days_remaining: Mapped[int] = mapped_column(Integer, default=5)
    status: Mapped[str] = mapped_column(String(20), default="active")
    results: Mapped[str] = mapped_column(Text, default="{}")
