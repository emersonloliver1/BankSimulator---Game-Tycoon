from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class PrestigeProfile(Base):
    __tablename__ = "prestige_profiles"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), unique=True, index=True)
    prestige_level: Mapped[int] = mapped_column(Integer, default=0)
    total_banks_sold: Mapped[int] = mapped_column(Integer, default=0)
    total_value_sold: Mapped[float] = mapped_column(Float, default=0.0)
    prestige_points: Mapped[int] = mapped_column(Integer, default=0)
    permanent_bonuses: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    unlocked_perks: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())


class PrestigeHistory(Base):
    __tablename__ = "prestige_history"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    prestige_level: Mapped[int] = mapped_column(Integer)
    bank_name: Mapped[str] = mapped_column(String(100))
    final_valuation: Mapped[float] = mapped_column(Float)
    final_reputation: Mapped[int] = mapped_column(Integer)
    weeks_played: Mapped[int] = mapped_column(Integer)
    points_earned: Mapped[int] = mapped_column(Integer)
    perks_chosen: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    sold_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
