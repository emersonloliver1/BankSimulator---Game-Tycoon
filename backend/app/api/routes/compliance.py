from __future__ import annotations

import json

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.accounting import get_absolute_day
from app.engine.basel import calculate_basel_index, get_latest_basel_indicator
from app.engine.financial_statements import generate_balance_sheet, generate_regulatory_snapshot
from app.engine.pld import archive_activity, report_activity
from app.models.compliance import Audit, SuspiciousActivity
from app.models.game import GameSession
from app.schemas.compliance import (
    ActivityDecisionResponse,
    AuditHistoryResponse,
    AuditPenaltyRead,
    AuditRead,
    BalanceSheetRead,
    BaselIndicatorRead,
    RegulatorySnapshotRead,
    SuspiciousActivityListResponse,
    SuspiciousActivityRead,
)


router = APIRouter(prefix="/game", tags=["compliance"])


def _get_session_with_bank(db: Session, session_id: int) -> GameSession:
    session = db.execute(
        select(GameSession).options(joinedload(GameSession.bank)).where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


def _serialize_audit(record: Audit) -> AuditRead:
    findings = json.loads(record.findings or "[]")
    penalties = json.loads(record.penalties or "[]")
    areas = json.loads(record.areas_evaluated or "[]")
    return AuditRead.model_validate(
        {
            "id": record.id,
            "type": record.type,
            "week": record.week,
            "areas_evaluated": areas,
            "findings": findings,
            "result": record.result,
            "penalties": [AuditPenaltyRead.model_validate(item) for item in penalties],
            "response_deadline": record.response_deadline,
            "response": record.response,
        }
    )


@router.get("/{session_id}/compliance/basel", response_model=BaselIndicatorRead)
def get_basel_indicator(session_id: int, db: Session = Depends(get_db)) -> BaselIndicatorRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    indicator = get_latest_basel_indicator(db, session.bank_id, absolute_day)
    if indicator is None or indicator.day != absolute_day:
        indicator = calculate_basel_index(db, session.bank, absolute_day)
        db.commit()
        db.refresh(indicator)
    return BaselIndicatorRead.model_validate(indicator)


@router.get("/{session_id}/compliance/pld", response_model=SuspiciousActivityListResponse)
def get_pending_pld_alerts(session_id: int, db: Session = Depends(get_db)) -> SuspiciousActivityListResponse:
    session = _get_session_with_bank(db, session_id)
    alerts = db.scalars(
        select(SuspiciousActivity)
        .where(
            SuspiciousActivity.bank_id == session.bank_id,
            SuspiciousActivity.status == "pending",
        )
        .order_by(SuspiciousActivity.deadline_day.asc(), SuspiciousActivity.id.asc())
    ).all()
    return SuspiciousActivityListResponse(
        alerts=[SuspiciousActivityRead.model_validate(alert) for alert in alerts]
    )


@router.post("/{session_id}/compliance/pld/{alert_id}/report", response_model=ActivityDecisionResponse)
def report_pld_alert(session_id: int, alert_id: int, db: Session = Depends(get_db)) -> ActivityDecisionResponse:
    session = _get_session_with_bank(db, session_id)
    alert = db.get(SuspiciousActivity, alert_id)
    if alert is None or alert.bank_id != session.bank_id:
        raise HTTPException(status_code=404, detail="Alert not found")
    result = report_activity(db, alert_id)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=str(result["reason"]))
    db.commit()
    return ActivityDecisionResponse.model_validate(result)


@router.post("/{session_id}/compliance/pld/{alert_id}/archive", response_model=ActivityDecisionResponse)
def archive_pld_alert(session_id: int, alert_id: int, db: Session = Depends(get_db)) -> ActivityDecisionResponse:
    session = _get_session_with_bank(db, session_id)
    alert = db.get(SuspiciousActivity, alert_id)
    if alert is None or alert.bank_id != session.bank_id:
        raise HTTPException(status_code=404, detail="Alert not found")
    result = archive_activity(db, alert_id)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=str(result["reason"]))
    db.commit()
    return ActivityDecisionResponse.model_validate(result)


@router.get("/{session_id}/compliance/audits", response_model=AuditHistoryResponse)
def get_audit_history(session_id: int, db: Session = Depends(get_db)) -> AuditHistoryResponse:
    session = _get_session_with_bank(db, session_id)
    records = db.scalars(
        select(Audit)
        .where(Audit.bank_id == session.bank_id)
        .order_by(Audit.week.desc(), Audit.id.desc())
    ).all()
    return AuditHistoryResponse(audits=[_serialize_audit(record) for record in records])


@router.get("/{session_id}/compliance/balance-sheet", response_model=BalanceSheetRead)
def get_balance_sheet(session_id: int, db: Session = Depends(get_db)) -> BalanceSheetRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    sheet = generate_balance_sheet(db, session.bank, absolute_day)
    db.commit()
    db.refresh(sheet)
    return BalanceSheetRead.model_validate(sheet)


@router.get("/{session_id}/compliance/regulatory", response_model=RegulatorySnapshotRead)
def get_regulatory_snapshot(session_id: int, db: Session = Depends(get_db)) -> RegulatorySnapshotRead:
    session = _get_session_with_bank(db, session_id)
    absolute_day = get_absolute_day(session)
    basel = get_latest_basel_indicator(db, session.bank_id, absolute_day)
    if basel is None or basel.day != absolute_day:
        calculate_basel_index(db, session.bank, absolute_day)
    snapshot = generate_regulatory_snapshot(db, session.bank, absolute_day)
    db.commit()
    db.refresh(snapshot)
    return RegulatorySnapshotRead.model_validate(snapshot)
