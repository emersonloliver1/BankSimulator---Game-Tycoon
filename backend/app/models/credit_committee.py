from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, JSON, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.client import Client
    from app.models.employee import Employee
    from app.models.game import GameSession
    from app.models.loan import Collateral


class CreditCommitteeCase(Base):
    __tablename__ = "credit_committee_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("game_sessions.id"), index=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    demand_type: Mapped[str] = mapped_column(String(40))
    product_type: Mapped[str] = mapped_column(String(40))
    person_type: Mapped[str] = mapped_column(String(2), default="pf")
    status: Mapped[str] = mapped_column(String(40), index=True)
    submitted_day: Mapped[int] = mapped_column(Integer)
    submitted_period: Mapped[str] = mapped_column(String(20))
    resolved_day: Mapped[int | None] = mapped_column(Integer, nullable=True)
    requested_terms: Mapped[dict] = mapped_column(JSON, default=dict)
    recommended_terms: Mapped[dict] = mapped_column(JSON, default=dict)
    metrics_snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    reasons: Mapped[list[str]] = mapped_column(JSON, default=list)
    committee_score: Mapped[float] = mapped_column(Float, default=0.0)
    hard_veto: Mapped[bool] = mapped_column(Boolean, default=False)
    execution_result: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    resolved_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    authority_level: Mapped[str | None] = mapped_column(String(20), nullable=True)
    income_commitment: Mapped[float | None] = mapped_column(Float, nullable=True)
    total_debt: Mapped[float | None] = mapped_column(Float, nullable=True)
    payment_capacity: Mapped[float | None] = mapped_column(Float, nullable=True)
    collateral_id: Mapped[int | None] = mapped_column(ForeignKey("collaterals.id"), nullable=True)
    provision_impact: Mapped[float | None] = mapped_column(Float, nullable=True)
    risk_classification: Mapped[str | None] = mapped_column(String(1), nullable=True)
    parecer_tecnico: Mapped[str | None] = mapped_column(Text, nullable=True)
    analyst_employee_id: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), nullable=True)
    reviewer_employee_id: Mapped[int | None] = mapped_column(ForeignKey("employees.id"), nullable=True)

    session: Mapped["GameSession"] = relationship()
    client: Mapped["Client"] = relationship()
    collateral: Mapped["Collateral | None"] = relationship("Collateral")
    analyst_employee: Mapped["Employee | None"] = relationship("Employee", foreign_keys=[analyst_employee_id])
    reviewer_employee: Mapped["Employee | None"] = relationship("Employee", foreign_keys=[reviewer_employee_id])
