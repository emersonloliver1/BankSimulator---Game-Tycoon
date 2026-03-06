from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class Bank(Base):
    __tablename__ = "banks"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    capital: Mapped[float] = mapped_column(Float, default=1_000_000.0)
    reputation: Mapped[int] = mapped_column(Integer, default=50)
    valuation: Mapped[float] = mapped_column(Float, default=1_000_000.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    agencies: Mapped[list["Agency"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    products: Mapped[list["Product"]] = relationship(back_populates="bank", cascade="all, delete-orphan")
    sessions: Mapped[list["GameSession"]] = relationship(back_populates="bank", cascade="all, delete-orphan")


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
