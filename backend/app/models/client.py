from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Client(Base):
    __tablename__ = "clients"

    id: Mapped[int] = mapped_column(primary_key=True)
    game_session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"))
    name: Mapped[str] = mapped_column(String(100))
    income: Mapped[float] = mapped_column(Float)
    credit_score: Mapped[int] = mapped_column(Integer)
    risk_profile: Mapped[str] = mapped_column(String(20))
    satisfaction: Mapped[int] = mapped_column(Integer, default=50)
    demand_type: Mapped[str] = mapped_column(String(30))
    demand_details: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="waiting")
    arrived_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    patience: Mapped[int] = mapped_column(Integer, default=60)
    session_day: Mapped[int] = mapped_column(Integer, default=1)
    session_period: Mapped[str] = mapped_column(String(20), default="morning")
    served_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    session: Mapped["GameSession"] = relationship(back_populates="clients")
    accounts: Mapped[list["Account"]] = relationship(back_populates="client", cascade="all, delete-orphan")
    loans: Mapped[list["Loan"]] = relationship(back_populates="client", cascade="all, delete-orphan")


class Account(Base):
    __tablename__ = "accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id"))
    account_type: Mapped[str] = mapped_column(String(20))
    balance: Mapped[float] = mapped_column(Float, default=0.0)
    opened_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped[Client] = relationship(back_populates="accounts")
    agency: Mapped["Agency"] = relationship(back_populates="accounts")
