from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import get_db
from app.models.bank import Bank
from app.models.game import GameSession
from app.models.policy import BankPolicy
from app.schemas.policy import BankPolicyRead, BankPolicyUpdate


router = APIRouter(prefix="/game", tags=["policy"])


def _get_or_create_policy(db: Session, bank_id: int) -> BankPolicy:
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))
    if policy is None:
        policy = BankPolicy(bank_id=bank_id)
        db.add(policy)
        db.flush()
    return policy


@router.get("/{session_id}/policy", response_model=BankPolicyRead)
def get_policy(session_id: int, db: Session = Depends(get_db)) -> BankPolicyRead:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    policy = _get_or_create_policy(db, session.bank_id)
    return BankPolicyRead.model_validate(policy)


@router.put("/{session_id}/policy", response_model=BankPolicyRead)
def update_policy(
    session_id: int,
    payload: BankPolicyUpdate,
    db: Session = Depends(get_db),
) -> BankPolicyRead:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    policy = _get_or_create_policy(db, session.bank_id)

    for field, value in payload.model_dump(exclude_none=True).items():
        if field == "has_collection_dept":
            bank = db.get(Bank, session.bank_id)
            if bank is None:
                raise HTTPException(status_code=404, detail="Bank not found")
            bank.has_collection_dept = value
            continue
        setattr(policy, field, value)
    db.commit()
    db.refresh(policy)
    return BankPolicyRead.model_validate(policy)


@router.post("/{session_id}/collection-dept/toggle")
def toggle_collection_dept(
    session_id: int,
    enabled: bool,
    company_name: str | None = None,
    monthly_cost: float | None = None,
    efficiency: float | None = None,
    db: Session = Depends(get_db),
) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise HTTPException(status_code=404, detail="Bank not found")

    bank.has_collection_dept = enabled
    if enabled and monthly_cost is not None:
        bank.collection_dept_cost = monthly_cost
    if enabled and company_name is not None:
        bank.collection_company_name = company_name
    if enabled and efficiency is not None:
        bank.collection_company_efficiency = max(0.1, min(1.0, efficiency))
    if not enabled:
        bank.collection_company_name = None
        bank.collection_company_efficiency = 0.5
    db.commit()
    return {
        "active": bank.has_collection_dept,
        "monthly_cost": bank.collection_dept_cost,
        "company_name": bank.collection_company_name,
        "efficiency": bank.collection_company_efficiency,
    }


@router.get("/{session_id}/collection-dept/status")
def collection_dept_status(session_id: int, db: Session = Depends(get_db)) -> dict:
    session = db.get(GameSession, session_id)
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")

    bank = db.get(Bank, session.bank_id)
    if bank is None:
        raise HTTPException(status_code=404, detail="Bank not found")
    return {
        "active": bank.has_collection_dept,
        "monthly_cost": bank.collection_dept_cost,
        "company_name": bank.collection_company_name,
        "efficiency": bank.collection_company_efficiency,
    }
