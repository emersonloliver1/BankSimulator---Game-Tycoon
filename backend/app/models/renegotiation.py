from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, JSON, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.database import Base


class RenegotiationCase(Base):
    __tablename__ = "renegotiation_cases"

    id: Mapped[int] = mapped_column(primary_key=True)
    bank_id: Mapped[int] = mapped_column(ForeignKey("banks.id"), index=True)
    client_id: Mapped[int] = mapped_column(ForeignKey("clients.id"), index=True)
    target_type: Mapped[str] = mapped_column(String(20), index=True)
    target_id: Mapped[int] = mapped_column(Integer, index=True)
    status: Mapped[str] = mapped_column(String(20), default="accepted", index=True)
    origin: Mapped[str] = mapped_column(String(20), default="backoffice")
    created_day: Mapped[int] = mapped_column(Integer, default=1, index=True)
    week_number: Mapped[int] = mapped_column(Integer, default=1, index=True)
    debt_amount: Mapped[float] = mapped_column(Float, default=0.0)
    projected_recovery: Mapped[float] = mapped_column(Float, default=0.0)
    snapshot: Mapped[dict] = mapped_column(JSON, default=dict)
    offered_terms: Mapped[dict] = mapped_column(JSON, default=dict)
    outcome: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=func.now(), onupdate=func.now())
