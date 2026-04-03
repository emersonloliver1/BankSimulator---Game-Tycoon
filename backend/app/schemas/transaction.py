from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class TransactionCreateRequest(BaseModel):
    type: Literal["revenue", "expense"]
    category: str = Field(min_length=1, max_length=50)
    description: str = Field(min_length=1, max_length=255)
    amount: float = Field(gt=0)
    day: int = Field(ge=1)
    period: Literal["morning", "afternoon"]


class TransactionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    type: Literal["revenue", "expense"]
    category: str
    description: str
    amount: float
    day: int
    period: Literal["morning", "afternoon"]
    event_time: datetime


class TransactionsResponse(BaseModel):
    transactions: list[TransactionRead]

