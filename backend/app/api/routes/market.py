"""API routes for market (competitors) and shareholders."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.engine.competitors import get_market_events, get_market_ranking
from app.engine.shareholders import (
    buy_back_shares,
    execute_ipo,
    get_bank_valuation,
    get_dividend_history,
    get_ownership_structure,
    process_weekly_dividends,
    sell_shares,
)
from app.models.game import GameSession
from app.schemas.market import (
    BuyBackRequest,
    BuyBackResponse,
    DividendHistoryResponse,
    IPORequest,
    IPOResponse,
    MarketEventsResponse,
    MarketRankingResponse,
    OwnershipStructureResponse,
    SellSharesRequest,
    SellSharesResponse,
    ValuationResponse,
)

router = APIRouter(prefix="/game", tags=["market"])


def _get_session(db: Session, session_id: int) -> GameSession:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


# --- Market / Competitors ---

@router.get("/{session_id}/market/ranking")
def market_ranking(session_id: int, db: Session = Depends(get_db)) -> MarketRankingResponse:
    session = _get_session(db, session_id)
    data = get_market_ranking(db, session)
    return MarketRankingResponse(**data)


@router.get("/{session_id}/market/events")
def market_events(session_id: int, db: Session = Depends(get_db)) -> MarketEventsResponse:
    _get_session(db, session_id)
    events = get_market_events(db, session_id)
    return MarketEventsResponse(events=events)


# --- Shareholders ---

@router.get("/{session_id}/shareholders")
def shareholders(session_id: int, db: Session = Depends(get_db)) -> OwnershipStructureResponse:
    session = _get_session(db, session_id)
    data = get_ownership_structure(db, session.bank_id)
    return OwnershipStructureResponse(**data)


@router.post("/{session_id}/shareholders/sell")
def sell_bank_shares(session_id: int, req: SellSharesRequest, db: Session = Depends(get_db)) -> SellSharesResponse:
    session = _get_session(db, session_id)
    try:
        result = sell_shares(db, session, req.pct, req.investor_type)
        db.commit()
        return SellSharesResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{session_id}/shareholders/buyback")
def buyback_shares(session_id: int, req: BuyBackRequest, db: Session = Depends(get_db)) -> BuyBackResponse:
    session = _get_session(db, session_id)
    try:
        result = buy_back_shares(db, session, req.shareholder_id, req.pct)
        db.commit()
        return BuyBackResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.post("/{session_id}/shareholders/ipo")
def ipo(session_id: int, req: IPORequest, db: Session = Depends(get_db)) -> IPOResponse:
    session = _get_session(db, session_id)
    try:
        result = execute_ipo(db, session, req.shares_pct)
        db.commit()
        return IPOResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@router.get("/{session_id}/shareholders/valuation")
def valuation(session_id: int, db: Session = Depends(get_db)) -> ValuationResponse:
    session = _get_session(db, session_id)
    data = get_bank_valuation(db, session)
    return ValuationResponse(**data)


@router.get("/{session_id}/shareholders/dividends")
def dividends(session_id: int, db: Session = Depends(get_db)) -> DividendHistoryResponse:
    session = _get_session(db, session_id)
    data = get_dividend_history(db, session.bank_id)
    return DividendHistoryResponse(dividends=data)
