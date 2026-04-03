from __future__ import annotations

from datetime import datetime
from typing import TYPE_CHECKING

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base

if TYPE_CHECKING:
    from app.models.bank import Agency


class Employee(Base):
    __tablename__ = "employees"

    id: Mapped[int] = mapped_column(primary_key=True)
    agency_id: Mapped[int] = mapped_column(ForeignKey("agencies.id"))
    name: Mapped[str] = mapped_column(String(100))
    role: Mapped[str] = mapped_column(String(30))
    salary: Mapped[float] = mapped_column(Float)
    skill: Mapped[int] = mapped_column(Integer, default=50)
    motivation: Mapped[int] = mapped_column(Integer, default=70)
    experience: Mapped[int] = mapped_column(Integer, default=0)
    specialization: Mapped[str | None] = mapped_column(String(30), nullable=True)
    autonomous_actions_today: Mapped[int] = mapped_column(Integer, default=0)
    errors_today: Mapped[int] = mapped_column(Integer, default=0)
    clients_served_today: Mapped[int] = mapped_column(Integer, default=0)
    revenue_generated_today: Mapped[float] = mapped_column(Float, default=0.0)
    last_auto_served_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, default=None)
    hired_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    agency: Mapped["Agency"] = relationship(back_populates="employees")
