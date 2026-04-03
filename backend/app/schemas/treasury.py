from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class SchemaBase(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class TreasuryPositionRead(SchemaBase):
    day: int
    demand_deposits: float
    compulsory_reserve_rate: float
    compulsory_reserve_amount: float
    available_cash: float
    reserve_deficit: float
    penalty_amount: float


class BondRead(SchemaBase):
    id: int
    type: str
    face_value: float
    purchase_price: float
    current_price: float
    purchase_day: int
    maturity_day: int
    status: str
    unrealized_pnl: float = 0.0


class BondPortfolioRead(BaseModel):
    bonds: list[BondRead] = Field(default_factory=list)
    total_invested: float
    total_current: float
    unrealized_pnl: float
    count: int


class BuyBondRequest(BaseModel):
    type: str
    face_value: float = Field(gt=0)
    maturity_day: int = Field(gt=0)
    coupon_rate: float | None = None


class BondSaleResponse(BaseModel):
    bond_id: int
    profit: float
    capital: float


class CashFlowRead(SchemaBase):
    day: int
    projected_inflows: float
    projected_outflows: float
    net_flow: float
    liquidity_coverage_ratio: float
    maturity_gap: str = "{}"


class TreasurySummary(BaseModel):
    position: TreasuryPositionRead
    bonds: list[BondRead] = Field(default_factory=list)
    bond_total_value: float
    cashflow: CashFlowRead | None = None
