from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user, require_user
from app.database import get_db
from app.engine.simulation import (
    advance_period,
    end_of_week_report,
    end_of_day_summary,
    get_session_state,
    list_user_sessions,
    start_new_session,
)
from app.models.game import GameSession
from app.models.user import User
from app.schemas.game import (
    AdvancePeriodResponse,
    DaySummary,
    MySessionsResponse,
    NewSessionRequest,
    NewSessionResponse,
    SessionState,
    SummaryResponse,
    WeekReport,
)


router = APIRouter(prefix="/game", tags=["game"])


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
