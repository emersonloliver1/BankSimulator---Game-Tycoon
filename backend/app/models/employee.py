from __future__ import annotations

from datetime import datetime

from sqlalchemy import DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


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
    hired_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    agency: Mapped["Agency"] = relationship(back_populates="employees")
