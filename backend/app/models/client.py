from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Agency, Bank
    from app.models.game import GameSession
    from app.models.loan import CreditCardAccount, Loan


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
    person_type: Mapped[str] = mapped_column(String(2), default="pf")
    cpf: Mapped[str | None] = mapped_column(String(14), nullable=True)
    cnpj: Mapped[str | None] = mapped_column(String(18), nullable=True)
    address: Mapped[str | None] = mapped_column(String(200), nullable=True)
    company_legal_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    trade_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    monthly_revenue: Mapped[float | None] = mapped_column(Float, nullable=True)
    company_size: Mapped[str | None] = mapped_column(String(20), nullable=True)
    business_context: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    actual_income: Mapped[float | None] = mapped_column(Float, nullable=True)
    income_verified: Mapped[bool] = mapped_column(Boolean, default=False)
    serasim_score: Mapped[int | None] = mapped_column(Integer, nullable=True)
    serasim_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    internal_score: Mapped[int] = mapped_column(Integer, default=50)
    is_bank_client: Mapped[bool] = mapped_column(Boolean, default=False)
    bank_id: Mapped[int | None] = mapped_column(ForeignKey("banks.id"), nullable=True)
    relationship_start: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    personality: Mapped[str | None] = mapped_column(String(30), nullable=True)
    pre_approved_loans: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    behavioral_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    relationship_months: Mapped[int] = mapped_column(Integer, default=0)
    products_count: Mapped[int] = mapped_column(Integer, default=0)
    on_time_payments: Mapped[int] = mapped_column(Integer, default=0)
    late_payments_count: Mapped[int] = mapped_column(Integer, default=0)
    total_payments: Mapped[int] = mapped_column(Integer, default=0)
    average_balance: Mapped[float] = mapped_column(Float, default=0.0)
    income_commitment_ratio: Mapped[float] = mapped_column(Float, default=0.0)

    session: Mapped["GameSession"] = relationship(back_populates="clients")
    bank: Mapped["Bank | None"] = relationship(back_populates="clients", foreign_keys=[bank_id])
    accounts: Mapped[list["Account"]] = relationship(back_populates="client", cascade="all, delete-orphan")
    loans: Mapped[list["Loan"]] = relationship(back_populates="client", cascade="all, delete-orphan")
    credit_cards: Mapped[list["CreditCardAccount"]] = relationship(back_populates="client", cascade="all, delete-orphan")


class Account(Base):
    __tablename__ = "accounts"

    id: Mapped[int] = mapped_column(primary_key=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"))
    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id"))
    account_type: Mapped[str] = mapped_column(String(20))
    account_number: Mapped[str | None] = mapped_column(String(16), unique=True, nullable=True, index=True)
    balance: Mapped[float] = mapped_column(Float, default=0.0)
    opened_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    client: Mapped[Client] = relationship(back_populates="accounts")
    agency: Mapped["Agency"] = relationship(back_populates="accounts")
