from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.client import Account, Client
    from app.models.employee import Employee
    from app.models.game import GameSession
    from app.models.interbank import InterbankLoan
    from app.models.loan import Loan, Product
    from app.models.policy import BankPolicy
    from app.models.shareholder import Shareholder
    from app.models.treasury import CashFlowProjection, GovernmentBond, TreasuryPosition


class Bank(Base):
    __tablename__ = "banks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    capital: Mapped[float] = mapped_column(Float, default=1_000_000.0)
    reputation: Mapped[int] = mapped_column(Integer, default=50)
    valuation: Mapped[float] = mapped_column(Float, default=1_000_000.0)
    deposit_liabilities: Mapped[float] = mapped_column(Float, default=0.0)
    cdb_liabilities: Mapped[float] = mapped_column(Float, default=0.0)
    compulsory_reserve_rate: Mapped[float] = mapped_column(Float, default=0.21)
    interbank_exposure_limit: Mapped[float] = mapped_column(Float, default=0.25)
    has_collection_dept: Mapped[bool] = mapped_column(Boolean, default=False)
    collection_dept_cost: Mapped[float] = mapped_column(Float, default=5_000.0)
    collection_company_name: Mapped[str | None] = mapped_column(String(100), nullable=True, default=None)
    collection_company_efficiency: Mapped[float] = mapped_column(Float, default=0.5)
    founder_shares_pct: Mapped[float] = mapped_column(Float, default=100.0)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False)
    ipo_week: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    agencies: Mapped[list["Agency"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    clients: Mapped[list["Client"]] = relationship(back_populates="bank", foreign_keys="Client.bank_id")
    products: Mapped[list["Product"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    policy: Mapped["BankPolicy | None"] = relationship(back_populates="bank", uselist=False, cascade="all, delete-orphan")
    interbank_loans: Mapped[list["InterbankLoan"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    treasury_positions: Mapped[list["TreasuryPosition"]] = relationship(
        back_populates="bank",
        cascade="all, delete-orphan",
        order_by="TreasuryPosition.day",
    )
    government_bonds: Mapped[list["GovernmentBond"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    cash_flow_projections: Mapped[list["CashFlowProjection"]] = relationship(
        back_populates="bank",
        cascade="all, delete-orphan",
        order_by="CashFlowProjection.day",
    )
    sessions: Mapped[list["GameSession"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    shareholders: Mapped[list["Shareholder"]] = relationship(back_populates="bank", cascade="all, delete-orphan")


class Agency(Base):
    __tablename__ = "agencies"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"))
    name: Mapped[str] = mapped_column(String(100))
    location: Mapped[str] = mapped_column(String(100))
    level: Mapped[int] = mapped_column(Integer, default=1)
    max_tellers: Mapped[int] = mapped_column(Integer, default=3)

    bank: Mapped[Bank] = relationship(back_populates="agencies")
    employees: Mapped[list["Employee"]] = relationship(back_populates="agency", cascade="all, delete-orphan")
    accounts: Mapped[list["Account"]] = relationship(back_populates="agency", cascade="all, delete-orphan")
    loans: Mapped[list["Loan"]] = relationship(back_populates="agency", cascade="all, delete-orphan")
