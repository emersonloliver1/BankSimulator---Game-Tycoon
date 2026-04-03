from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_user
from app.database import get_db
from app.engine.account_utils import backfill_account_numbers
from app.engine.simulation import (
    advance_period,
    end_of_week_report,
    end_of_day_summary,
    get_session_state,
    list_user_sessions,
    start_new_session,
    tick_spawn_clients,
)
from app.models.game import GameSession
from app.models.loan import DailyProfitSnapshot
from app.models.user import User
from app.schemas.game import (
    AdvancePeriodResponse,
    DaySummary,
    MySessionsResponse,
    NewSessionRequest,
    NewSessionResponse,
    QueueClientSummary,
    SessionState,
    SummaryResponse,
    TickResponse,
    WeekReport,
)


router = APIRouter(prefix="/game", tags=["game"])


@router.post("/admin/backfill-account-numbers")
def backfill_accounts(db: Session = Depends(get_db)) -> dict[str, int]:
    count = backfill_account_numbers(db)
    db.commit()
    return {"updated": count}


@router.post("/new", response_model=NewSessionResponse)
def create_session(
    payload: NewSessionRequest,
    db: Session = Depends(get_db),
    user: User | None = Depends(get_current_user),
) -> NewSessionResponse:
    session = start_new_session(db, payload.mode, payload.player_role, payload.bank_name, user_id=None if user is None else user.id)
    return NewSessionResponse(session=SessionState.model_validate(get_session_state(db, session.id)))


@router.get("/my-sessions", response_model=MySessionsResponse)
def get_my_sessions(user: User = Depends(require_user), db: Session = Depends(get_db)) -> MySessionsResponse:
    sessions = list_user_sessions(db, user.id)
    return MySessionsResponse(sessions=[SessionState.model_validate(session) for session in sessions])


class SaveTimerRequest(BaseModel):
    time_remaining: int = Field(ge=0, le=3600)


@router.post("/{session_id}/save-timer")
def save_timer(session_id: int, payload: SaveTimerRequest, db: Session = Depends(get_db)):
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    session.period_time_remaining = payload.time_remaining
    db.commit()
    return {"ok": True}


@router.get("/{session_id}", response_model=SessionState)
def get_session(session_id: int, db: Session = Depends(get_db)) -> SessionState:
    try:
        state = get_session_state(db, session_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return SessionState.model_validate(state)


@router.post("/{session_id}/advance", response_model=AdvancePeriodResponse)
def advance_game_period(session_id: int, db: Session = Depends(get_db)) -> AdvancePeriodResponse:
    try:
        result = advance_period(db, session_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return AdvancePeriodResponse.model_validate(result)


@router.post("/{session_id}/tick", response_model=TickResponse)
def tick(session_id: int, db: Session = Depends(get_db)) -> TickResponse:
    try:
        result = tick_spawn_clients(db, session_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return TickResponse(
        new_clients=[QueueClientSummary.model_validate(c) for c in result["clients"]],
        budget_exhausted=result["budget_exhausted"],
    )


class DaySummaryHistoryResponse(BaseModel):
    summaries: list[DaySummary] = Field(default_factory=list)


@router.get("/{session_id}/day-summaries", response_model=DaySummaryHistoryResponse)
def get_day_summaries(session_id: int, db: Session = Depends(get_db)) -> DaySummaryHistoryResponse:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    snapshots = db.scalars(
        select(DailyProfitSnapshot)
        .where(DailyProfitSnapshot.bank_id == session.bank_id)
        .order_by(DailyProfitSnapshot.week_number.asc(), DailyProfitSnapshot.day.asc())
    ).all()
    summaries = [
        DaySummary(
            day=s.day,
            week_number=s.week_number,
            clients_served=s.clients_served,
            clients_left_angry=s.clients_left_angry,
            revenue=s.service_revenue,
            average_satisfaction=s.average_satisfaction,
            active_loans=s.active_loans,
            default_risk_average=s.default_risk_average,
            loan_revenue=s.loan_interest_revenue,
            missed_payments=s.missed_payments,
            defaulted_loans=s.defaulted_loans,
            paid_off_loans=s.paid_off_loans,
            collection_recovered=s.collection_recovered,
            collection_active=s.collection_recovered > 0,
            card_revenue=s.card_revenue,
            overdue_cards=s.overdue_cards,
            defaulted_cards=s.defaulted_cards,
            late_fee_revenue=s.late_fee_revenue,
            card_fee_revenue=s.card_fee_revenue,
            card_late_fee_revenue=s.card_late_fee_revenue,
            collection_cost=s.collection_cost,
            defaulted_loan_amount=s.defaulted_loan_amount,
            defaulted_card_amount=s.defaulted_card_amount,
            salary_expense=s.salary_expense,
            renegotiated_cases=s.renegotiated_cases,
            renegotiated_amount=s.renegotiated_amount,
        )
        for s in snapshots
    ]
    return DaySummaryHistoryResponse(summaries=summaries)


@router.get("/{session_id}/summary", response_model=SummaryResponse)
def get_session_summary(session_id: int, db: Session = Depends(get_db)) -> SummaryResponse:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    day_summary = end_of_day_summary(db, session_id)
    week_report = end_of_week_report(db, session_id) if session.current_day == 5 else None
    db.commit()
    return SummaryResponse(
        session_id=session_id,
        day_summary=DaySummary.model_validate(day_summary),
        week_report=None if week_report is None else WeekReport.model_validate(week_report),
    )
