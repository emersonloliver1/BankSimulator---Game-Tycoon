"""API routes for the Prestige system."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.auth import get_current_user
from app.database import get_db
from app.engine.prestige import (
    calculate_prestige_value,
    execute_prestige,
    get_available_perks,
    get_prestige_profile_data,
)
from app.models.game import GameSession
from app.models.user import User
from app.schemas.market import (
    PrestigeCalculateResponse,
    PrestigeExecuteRequest,
    PrestigeExecuteResponse,
    PrestigeProfileResponse,
)

router = APIRouter(prefix="/prestige", tags=["prestige"])


@router.get("/profile")
def prestige_profile(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PrestigeProfileResponse:
    data = get_prestige_profile_data(db, user.id)
    return PrestigeProfileResponse(**data)


@router.get("/perks")
def prestige_perks(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> list[dict]:
    from app.engine.prestige import get_or_create_profile
    profile = get_or_create_profile(db, user.id)
    return get_available_perks(profile.prestige_level)


@router.post("/calculate/{session_id}")
def prestige_calculate(
    session_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PrestigeCalculateResponse:
    session = db.get(GameSession, session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    data = calculate_prestige_value(db, session)
    return PrestigeCalculateResponse(**data)


@router.post("/execute/{session_id}")
def prestige_execute(
    session_id: int,
    req: PrestigeExecuteRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
) -> PrestigeExecuteResponse:
    session = db.get(GameSession, session_id)
    if session is None or session.user_id != user.id:
        raise HTTPException(status_code=404, detail="Session not found")
    try:
        result = execute_prestige(db, user.id, session, req.chosen_perk_id)
        db.commit()
        return PrestigeExecuteResponse(**result)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
