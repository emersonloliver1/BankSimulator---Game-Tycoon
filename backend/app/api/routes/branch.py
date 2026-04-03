from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.briefing import create_briefing, get_absolute_day, get_briefing
from app.engine.campaigns import cancel_campaign, create_campaign, get_active_campaign
from app.models.bank import Bank
from app.models.branch_management import Campaign, EmployeeTarget
from app.models.employee import Employee
from app.models.game import GameSession
from app.schemas.branch import (
    BriefingCreateRequest,
    BriefingRead,
    CampaignCreateRequest,
    CampaignRead,
    EmployeeTargetRead,
    EmployeeTargetsResponse,
    NPCActionEmployeeRead,
    NPCActionsResponse,
)


router = APIRouter(prefix="/game", tags=["branch"])


def _get_session_with_bank(db: Session, session_id: int) -> GameSession:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def _briefing_to_read(briefing) -> BriefingRead:
    return BriefingRead(
        id=briefing.id,
        session_id=briefing.session_id,
        day=briefing.day,
        yesterday_summary=json.loads(briefing.yesterday_summary or "{}"),
        today_priorities=json.loads(briefing.today_priorities or "[]"),
        staff_allocation=json.loads(briefing.staff_allocation or "{}"),
        campaign_id=briefing.campaign_id,
    )


def _campaign_to_read(campaign: Campaign) -> CampaignRead:
    return CampaignRead(
        id=campaign.id,
        bank_id=campaign.bank_id,
        name=campaign.name,
        product_type=campaign.product_type,
        bonus_description=campaign.bonus_description,
        marketing_cost=campaign.marketing_cost,
        demand_multiplier=campaign.demand_multiplier,
        duration_days=campaign.duration_days,
        days_remaining=campaign.days_remaining,
        status=campaign.status,
        results=json.loads(campaign.results or "{}"),
    )


@router.post("/{session_id}/briefing", response_model=BriefingRead)
def create_daily_briefing(
    session_id: int,
    payload: BriefingCreateRequest,
    db: Session = Depends(get_db),
) -> BriefingRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session.week_number, session.current_day)
    try:
        briefing = create_briefing(db, session_id, absolute_day, payload.priorities)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    db.refresh(briefing)
    return _briefing_to_read(briefing)


@router.get("/{session_id}/briefing/{day}", response_model=BriefingRead)
def get_daily_briefing(session_id: int, day: int, db: Session = Depends(get_db)) -> BriefingRead:
    _get_session_with_bank(db, session_id)
    briefing = get_briefing(db, session_id, day)
    if briefing is None:
        raise HTTPException(status_code=404, detail="Briefing not found")
    return _briefing_to_read(briefing)


@router.get("/{session_id}/employee-targets", response_model=EmployeeTargetsResponse)
def list_employee_targets(session_id: int, week: int | None = None, db: Session = Depends(get_db)) -> EmployeeTargetsResponse:
    session = _get_session_with_bank(db, session_id)
    target_week = week or session.week_number
    targets = db.execute(
        select(EmployeeTarget, Employee)
        .join(Employee, Employee.id == EmployeeTarget.employee_id)
        .where(
            Employee.agency_id.in_([agency.id for agency in session.bank.agencies]),
            EmployeeTarget.week == target_week,
        )
        .order_by(Employee.role.asc(), Employee.name.asc(), EmployeeTarget.target_type.asc())
    ).all()
    return EmployeeTargetsResponse(
        week=target_week,
        targets=[
            EmployeeTargetRead(
                id=target.id,
                employee_id=employee.id,
                employee_name=employee.name,
                employee_role=employee.role,
                week=target.week,
                target_type=target.target_type,
                target_value=target.target_value,
                current_progress=target.current_progress,
                bonus_amount=target.bonus_amount,
            )
            for target, employee in targets
        ],
    )


@router.post("/{session_id}/campaign", response_model=CampaignRead)
def create_branch_campaign(
    session_id: int,
    payload: CampaignCreateRequest,
    db: Session = Depends(get_db),
) -> CampaignRead:
    session = _get_session_with_bank(db, session_id)
    try:
        campaign = create_campaign(
            db=db,
            bank=session.bank,
            name=payload.name,
            product_type=payload.product_type,
            bonus_description=payload.bonus_description,
            marketing_cost=payload.marketing_cost,
            demand_multiplier=payload.demand_multiplier,
            duration_days=payload.duration_days,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    db.refresh(campaign)
    return _campaign_to_read(campaign)


@router.get("/{session_id}/campaign", response_model=CampaignRead | None)
def get_branch_campaign(session_id: int, db: Session = Depends(get_db)) -> CampaignRead | None:
    session = _get_session_with_bank(db, session_id)
    campaign = get_active_campaign(db, session.bank_id)
    if campaign is None:
        return None
    return _campaign_to_read(campaign)


@router.post("/{session_id}/campaign/{campaign_id}/cancel", response_model=CampaignRead)
def cancel_branch_campaign(session_id: int, campaign_id: int, db: Session = Depends(get_db)) -> CampaignRead:
    session = _get_session_with_bank(db, session_id)
    campaign = db.execute(
        select(Campaign).where(Campaign.id == campaign_id, Campaign.bank_id == session.bank_id)
    ).scalar_one_or_none()
    if campaign is None:
        raise HTTPException(status_code=404, detail="Campaign not found")
    cancel_campaign(db, campaign)
    db.commit()
    db.refresh(campaign)
    return _campaign_to_read(campaign)


@router.get("/{session_id}/npc-actions", response_model=NPCActionsResponse)
def get_npc_actions(session_id: int, db: Session = Depends(get_db)) -> NPCActionsResponse:
    session = _get_session_with_bank(db, session_id)
    employees = db.scalars(
        select(Employee)
        .where(Employee.agency_id.in_([agency.id for agency in session.bank.agencies]))
        .order_by(Employee.role.asc(), Employee.name.asc())
    ).all()
    return NPCActionsResponse(
        day=session.current_day,
        week_number=session.week_number,
        period=session.current_period,
        employees=[
            NPCActionEmployeeRead(
                employee_id=employee.id,
                name=employee.name,
                role=employee.role,
                specialization=employee.specialization,
                autonomous_actions_today=employee.autonomous_actions_today,
                errors_today=employee.errors_today,
                clients_served_today=employee.clients_served_today,
                revenue_generated_today=employee.revenue_generated_today,
            )
            for employee in employees
        ],
    )
