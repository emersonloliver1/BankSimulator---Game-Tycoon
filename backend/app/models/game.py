from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Bank
    from app.models.client import Client
    from app.models.user import User


class GameSession(Base):
    __tablename__ = "game_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"))
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True, index=True)
    mode: Mapped[str] = mapped_column(String(20))
    player_role: Mapped[str] = mapped_column(String(30))
    current_day: Mapped[int] = mapped_column(Integer, default=1)
    current_period: Mapped[str] = mapped_column(String(10), default="morning")
    score: Mapped[int] = mapped_column(Integer, default=0)
    week_number: Mapped[int] = mapped_column(Integer, default=1)
    timer_duration: Mapped[int] = mapped_column(Integer, default=900)
    period_time_remaining: Mapped[int] = mapped_column(Integer, default=900)
    status: Mapped[str] = mapped_column(String(20), default="active")
    started_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    selic_rate: Mapped[float] = mapped_column(Float, default=13.75)
    inflation: Mapped[float] = mapped_column(Float, default=4.5)
    economic_scenario: Mapped[str] = mapped_column(String(20), default="stable")

    bank: Mapped["Bank"] = relationship(back_populates="sessions")
    user: Mapped["User | None"] = relationship(back_populates="sessions")
    clients: Mapped[list["Client"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    goals: Mapped[list["WeeklyGoal"]] = relationship(back_populates="session", cascade="all, delete-orphan")
    events: Mapped[list["GameEvent"]] = relationship(back_populates="session", cascade="all, delete-orphan")


class WeeklyGoal(Base):
    __tablename__ = "weekly_goals"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"))
    description: Mapped[str] = mapped_column(String(200))
    target_value: Mapped[float] = mapped_column(Float)
    current_value: Mapped[float] = mapped_column(Float, default=0.0)
    goal_type: Mapped[str] = mapped_column(String(30))
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)

    session: Mapped[GameSession] = relationship(back_populates="goals")


class GameEvent(Base):
    __tablename__ = "game_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"))
    day: Mapped[int] = mapped_column(Integer)
    event_type: Mapped[str] = mapped_column(String(30))
    title: Mapped[str] = mapped_column(String(100))
    description: Mapped[str] = mapped_column(String(500))
    effect: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    duration_days: Mapped[int] = mapped_column(Integer, default=1)
    occurred_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    session: Mapped[GameSession] = relationship(back_populates="events")
