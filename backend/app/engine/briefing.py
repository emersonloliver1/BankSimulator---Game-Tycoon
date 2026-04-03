"""Daily briefing engine - Reuniao matinal com resumo e prioridades."""

from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.models.branch_management import DailyBriefing
from app.models.game import GameSession
from app.models.loan import DailyProfitSnapshot


VALID_PRIORITIES = ["captacao", "credito", "recuperacao", "vendas", "compliance"]


def _absolute_day_to_week_day(absolute_day: int) -> tuple[int, int]:
    week = ((absolute_day - 1) // settings.days_per_session) + 1
    day = ((absolute_day - 1) % settings.days_per_session) + 1
    return week, day


def get_absolute_day(week_number: int, current_day: int) -> int:
    return ((week_number - 1) * settings.days_per_session) + current_day


def generate_yesterday_summary(db: Session, session_id: int, absolute_day: int) -> dict:
    """Gera resumo do dia anterior."""
    session = db.execute(
        select(GameSession).join(GameSession.bank).where(GameSession.id == session_id)
    ).scalar_one_or_none()
    if session is None:
        raise ValueError("Session not found")

    if absolute_day <= 1:
        return {"message": "Primeiro dia - sem dados anteriores"}

    yesterday_week, yesterday_day = _absolute_day_to_week_day(absolute_day - 1)
    snapshot = db.execute(
        select(DailyProfitSnapshot)
        .where(
            DailyProfitSnapshot.bank_id == session.bank_id,
            DailyProfitSnapshot.week_number == yesterday_week,
            DailyProfitSnapshot.day == yesterday_day,
        )
    ).scalar_one_or_none()

    if snapshot is None:
        return {"message": "Primeiro dia - sem dados anteriores"}

    return {
        "receita_total": snapshot.total_revenue or 0,
        "lucro_liquido": snapshot.net_profit or 0,
        "emprestimos_ativos": snapshot.active_loans or 0,
        "inadimplencia": snapshot.defaulted_loans or 0,
        "provisao": snapshot.provision_expense or 0,
        "clientes_atendidos": snapshot.clients_served or 0,
        "campaign_cost": snapshot.campaign_cost or 0,
    }


def create_briefing(db: Session, session_id: int, day: int, priorities: list[str]) -> DailyBriefing:
    """Cria briefing matinal com prioridades escolhidas pelo jogador."""
    existing = db.execute(
        select(DailyBriefing).where(DailyBriefing.session_id == session_id, DailyBriefing.day == day)
    ).scalar_one_or_none()
    if existing is not None:
        raise ValueError("Briefing do dia ja existe")

    session = db.get(GameSession, session_id)
    if session is None:
        raise ValueError("Session not found")

    valid = [priority for priority in priorities if priority in VALID_PRIORITIES][:2]
    summary = generate_yesterday_summary(db, session_id, day)
    from app.engine.campaigns import get_active_campaign

    campaign = get_active_campaign(db, session.bank_id)
    briefing = DailyBriefing(
        session_id=session_id,
        day=day,
        yesterday_summary=json.dumps(summary),
        today_priorities=json.dumps(valid),
        campaign_id=None if campaign is None else campaign.id,
    )
    db.add(briefing)
    db.flush()
    return briefing


def get_briefing(db: Session, session_id: int, day: int) -> DailyBriefing | None:
    return db.execute(
        select(DailyBriefing).where(DailyBriefing.session_id == session_id, DailyBriefing.day == day)
    ).scalar_one_or_none()


def get_today_priorities(db: Session, session_id: int, day: int) -> list[str]:
    """Retorna prioridades do dia atual."""
    briefing = get_briefing(db, session_id, day)
    if briefing is None:
        return []
    return json.loads(briefing.today_priorities or "[]")
