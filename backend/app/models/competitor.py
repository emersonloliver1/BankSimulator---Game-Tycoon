from __future__ import annotations

from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.dialects.postgresql import JSON
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class CompetitorBank(Base):
    __tablename__ = "competitor_banks"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"), index=True)
    name: Mapped[str] = mapped_column(String(100))
    brand_color: Mapped[str] = mapped_column(String(20))
    strategy: Mapped[str] = mapped_column(String(20))  # aggressive, conservative, balanced
    capital: Mapped[float] = mapped_column(Float, default=800_000.0)
    reputation: Mapped[int] = mapped_column(Integer, default=45)
    market_share: Mapped[float] = mapped_column(Float, default=0.0)
    base_loan_rate: Mapped[float] = mapped_column(Float, default=22.0)
    base_card_fee: Mapped[float] = mapped_column(Float, default=15.0)
    total_clients: Mapped[int] = mapped_column(Integer, default=0)
    total_loans: Mapped[int] = mapped_column(Integer, default=0)
    selic_sensitivity: Mapped[float] = mapped_column(Float, default=0.5)
    risk_appetite: Mapped[float] = mapped_column(Float, default=0.5)
    founded_week: Mapped[int] = mapped_column(Integer, default=1)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())


class MarketEvent(Base):
    __tablename__ = "market_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"), index=True)
    week: Mapped[int] = mapped_column(Integer)
    event_type: Mapped[str] = mapped_column(String(30))  # rate_war, scandal, merger, expansion, new_product
    source_bank_id: Mapped[int | None] = mapped_column(ForeignKey("competitor_banks.id"), nullable=True)
    title: Mapped[str] = mapped_column(String(200))
    description: Mapped[str] = mapped_column(String(500))
    effect: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
