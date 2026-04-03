from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Index, Integer, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Bank


class TreasuryPosition(Base):
    __tablename__ = "treasury_positions"
    __table_args__ = (
        UniqueConstraint("bank_id", "day", name="uq_treasury_bank_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    demand_deposits: Mapped[float] = mapped_column(Float, default=0.0)
    compulsory_reserve_rate: Mapped[float] = mapped_column(Float, default=0.21)
    compulsory_reserve_amount: Mapped[float] = mapped_column(Float, default=0.0)
    available_cash: Mapped[float] = mapped_column(Float, default=0.0)
    reserve_deficit: Mapped[float] = mapped_column(Float, default=0.0)
    penalty_amount: Mapped[float] = mapped_column(Float, default=0.0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship(back_populates="treasury_positions")


class GovernmentBond(Base):
    __tablename__ = "government_bonds"
    __table_args__ = (
        Index("ix_bond_bank_status", "bank_id", "status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    type: Mapped[str] = mapped_column(String(20))
    face_value: Mapped[float] = mapped_column(Float)
    purchase_price: Mapped[float] = mapped_column(Float)
    current_price: Mapped[float] = mapped_column(Float)
    purchase_day: Mapped[int] = mapped_column(Integer)
    maturity_day: Mapped[int] = mapped_column(Integer)
    coupon_rate: Mapped[float | None] = mapped_column(Float, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="held")
    sold_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    sold_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship(back_populates="government_bonds")


class CashFlowProjection(Base):
    __tablename__ = "cash_flow_projections"
    __table_args__ = (
        UniqueConstraint("bank_id", "day", name="uq_cashflow_bank_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    day: Mapped[int] = mapped_column(Integer)
    projected_inflows: Mapped[float] = mapped_column(Float, default=0.0)
    projected_outflows: Mapped[float] = mapped_column(Float, default=0.0)
    net_flow: Mapped[float] = mapped_column(Float, default=0.0)
    liquidity_coverage_ratio: Mapped[float] = mapped_column(Float, default=1.0)
    maturity_gap: Mapped[str] = mapped_column(String, default="{}")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    bank: Mapped["Bank"] = relationship(back_populates="cash_flow_projections")
