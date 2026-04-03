from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.accounting import get_absolute_day
from app.engine.government_bonds import buy_bond, get_bond_portfolio, sell_bond
from app.engine.treasury import (
    TreasuryLiquidityError,
    build_compulsory_snapshot,
    calculate_cash_flow_projection,
    get_latest_cash_flow_projection,
    get_latest_treasury_position,
)
from app.models.bank import Bank
from app.models.game import GameSession
from app.schemas.treasury import (
    BondPortfolioRead,
    BondRead,
    BondSaleResponse,
    BuyBondRequest,
    CashFlowRead,
    TreasuryPositionRead,
    TreasurySummary,
)


router = APIRouter(prefix="/game", tags=["treasury"])


def _get_session_with_bank(db: Session, session_id: int) -> GameSession:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def _serialize_bond(bond) -> BondRead:
    return BondRead.model_validate(
        {
            "id": bond.id,
            "type": bond.type,
            "face_value": bond.face_value,
            "purchase_price": bond.purchase_price,
            "current_price": bond.current_price,
            "purchase_day": bond.purchase_day,
            "maturity_day": bond.maturity_day,
            "status": bond.status,
            "unrealized_pnl": round((bond.current_price or 0.0) - (bond.purchase_price or 0.0), 2),
        }
    )


def _get_current_position(db: Session, bank: Bank, absolute_day: int) -> TreasuryPositionRead:
    position = get_latest_treasury_position(db, bank.id, absolute_day)
    if position is not None and position.day == absolute_day:
        return TreasuryPositionRead.model_validate(position)
    return TreasuryPositionRead.model_validate(build_compulsory_snapshot(db, bank, absolute_day))


def _get_current_cashflow(db: Session, bank: Bank, absolute_day: int) -> CashFlowRead:
    projection = get_latest_cash_flow_projection(db, bank.id, absolute_day)
    if projection is None or projection.day != absolute_day:
        projection = calculate_cash_flow_projection(db, bank, absolute_day)
    return CashFlowRead.model_validate(projection)


@router.get("/{session_id}/treasury", response_model=TreasurySummary)
def get_treasury_summary(session_id: int, db: Session = Depends(get_db)) -> TreasurySummary:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    portfolio = get_bond_portfolio(db, session.bank_id)
    return TreasurySummary(
        position=_get_current_position(db, session.bank, absolute_day),
        bonds=[_serialize_bond(bond) for bond in portfolio["bonds"]],
        bond_total_value=float(portfolio["total_current"]),
        cashflow=_get_current_cashflow(db, session.bank, absolute_day),
    )


@router.get("/{session_id}/treasury/bonds", response_model=BondPortfolioRead)
def get_treasury_bonds(session_id: int, db: Session = Depends(get_db)) -> BondPortfolioRead:
    session = _get_session_with_bank(db, session_id)
    portfolio = get_bond_portfolio(db, session.bank_id)
    return BondPortfolioRead(
        bonds=[_serialize_bond(bond) for bond in portfolio["bonds"]],
        total_invested=float(portfolio["total_invested"]),
        total_current=float(portfolio["total_current"]),
        unrealized_pnl=float(portfolio["unrealized_pnl"]),
        count=int(portfolio["count"]),
    )


@router.post("/{session_id}/treasury/bonds/buy", response_model=BondRead)
def buy_treasury_bond(session_id: int, payload: BuyBondRequest, db: Session = Depends(get_db)) -> BondRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    try:
        bond = buy_bond(
            db=db,
            bank=session.bank,
            bond_type=payload.type,
            face_value=payload.face_value,
            current_day=absolute_day,
            maturity_day=payload.maturity_day,
            selic=session.selic_rate,
            inflation=session.inflation,
            coupon_rate=payload.coupon_rate,
        )
    except TreasuryLiquidityError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    db.refresh(bond)
    return _serialize_bond(bond)


@router.post("/{session_id}/treasury/bonds/{bond_id}/sell", response_model=BondSaleResponse)
def sell_treasury_bond(session_id: int, bond_id: int, db: Session = Depends(get_db)) -> BondSaleResponse:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    try:
        profit = sell_bond(db, session.bank, bond_id, absolute_day)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    db.commit()
    db.refresh(session.bank)
    return BondSaleResponse(bond_id=bond_id, profit=profit, capital=session.bank.capital)


@router.get("/{session_id}/treasury/cashflow", response_model=CashFlowRead)
def get_treasury_cashflow(session_id: int, db: Session = Depends(get_db)) -> CashFlowRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    return _get_current_cashflow(db, session.bank, absolute_day)


@router.get("/{session_id}/treasury/compulsory", response_model=TreasuryPositionRead)
def get_treasury_compulsory(session_id: int, db: Session = Depends(get_db)) -> TreasuryPositionRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    return _get_current_position(db, session.bank, absolute_day)
