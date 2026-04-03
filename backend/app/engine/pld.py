"""Motor de PLD/COAF e alertas de atividade suspeita."""

from __future__ import annotations

from datetime import UTC, datetime
import math
import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.client import Client
from app.models.compliance import SuspiciousActivity


def calculate_alerts_per_week(total_clients: int, is_crisis: bool = False) -> int:
    """Calcula a quantidade semanal de alertas PLD."""
    base = min(max(math.floor(total_clients / 50) + 1, 1), 5)
    if is_crisis:
        base += 1
    return base


def get_bank_clients(db: Session, bank_id: int) -> list[Client]:
    """Retorna clientes vinculados ao banco e elegiveis para alertas PLD."""
    return db.scalars(
        select(Client).where(
            Client.bank_id == bank_id,
            Client.is_bank_client.is_(True),
        )
    ).all()


def generate_suspicious_activity(
    db: Session,
    bank_id: int,
    current_day: int,
    clients: list[Client],
) -> SuspiciousActivity | None:
    """Gera um alerta PLD aleatorio com janela de tratamento de 5 dias."""
    if not clients:
        return None

    client = random.choice(clients)
    is_real = random.random() < 0.70
    declared_income = float(client.actual_income or client.income or 5_000.0)
    amount_base = random.randint(20, 300) * 1_000
    alert_options = [
        {
            "type": "structured_deposits",
            "description": f"Depositos fracionados em 5 dias somando R$ {amount_base:,.0f}",
            "amount": amount_base,
        },
        {
            "type": "income_mismatch",
            "description": f"Movimentacao mensal acima de {random.randint(5, 15)}x a renda declarada",
            "amount": declared_income * random.randint(5, 15),
        },
        {
            "type": "rapid_movement",
            "description": "Deposito seguido de saque acima de 80% no mesmo dia",
            "amount": random.randint(30, 150) * 1_000,
        },
        {
            "type": "large_cash",
            "description": f"Transacao em especie acima de R$ {amount_base:,.0f}",
            "amount": amount_base,
        },
        {
            "type": "third_party_pattern",
            "description": "Padrao recorrente de depositos de terceiros na mesma conta",
            "amount": random.randint(20, 100) * 1_000,
        },
    ]
    selected = random.choice(alert_options)

    alert = SuspiciousActivity(
        bank_id=bank_id,
        client_id=client.id,
        type=selected["type"],
        description=selected["description"],
        amount=round(float(selected["amount"]), 2),
        day=current_day,
        status="pending",
        is_real=1 if is_real else 0,
        deadline_day=current_day + 5,
    )
    db.add(alert)
    db.flush()
    return alert


def process_expired_alerts(db: Session, bank_id: int, current_day: int) -> dict[str, float | int]:
    """Marca alertas vencidos como perdidos e aplica penalidades aos casos reais."""
    expired_alerts = db.scalars(
        select(SuspiciousActivity).where(
            SuspiciousActivity.bank_id == bank_id,
            SuspiciousActivity.status == "pending",
            SuspiciousActivity.deadline_day <= current_day,
        )
    ).all()
    total_penalties = 0.0

    for alert in expired_alerts:
        alert.status = "missed"
        if int(alert.is_real or 0) != 1:
            continue
        penalty = float(random.randint(50, 500) * 1_000)
        alert.penalty_amount = penalty
        total_penalties += penalty

    if total_penalties > 0:
        bank = db.get(Bank, bank_id)
        if bank is not None:
            bank.capital = round(float(bank.capital or 0.0) - total_penalties, 2)

    db.flush()
    return {
        "expired_count": len(expired_alerts),
        "total_penalties": round(total_penalties, 2),
    }


def report_activity(db: Session, alert_id: int) -> dict[str, bool | str]:
    """Reporta um alerta ao COAF."""
    alert = db.get(SuspiciousActivity, alert_id)
    if alert is None or alert.status != "pending":
        return {"success": False, "reason": "Alerta nao encontrado ou ja processado"}

    alert.status = "reported"
    alert.reported_at = datetime.now(UTC).replace(tzinfo=None)
    db.flush()
    return {"success": True, "was_real": bool(alert.is_real)}


def archive_activity(db: Session, alert_id: int) -> dict[str, bool | str]:
    """Arquiva um alerta pendente, assumindo falso positivo."""
    alert = db.get(SuspiciousActivity, alert_id)
    if alert is None or alert.status != "pending":
        return {"success": False, "reason": "Alerta nao encontrado ou ja processado"}

    alert.status = "archived"
    db.flush()
    return {"success": True, "risk": bool(alert.is_real)}


def count_pending_alerts(db: Session, bank_id: int, current_day: int | None = None) -> tuple[int, int]:
    """Retorna contagens de alertas pendentes e vencidos."""
    pending_count = db.scalar(
        select(func.count(SuspiciousActivity.id)).where(
            SuspiciousActivity.bank_id == bank_id,
            SuspiciousActivity.status == "pending",
        )
    ) or 0
    overdue_count = 0
    if current_day is not None:
        overdue_count = db.scalar(
            select(func.count(SuspiciousActivity.id)).where(
                SuspiciousActivity.bank_id == bank_id,
                SuspiciousActivity.status == "pending",
                SuspiciousActivity.deadline_day <= current_day,
            )
        ) or 0
    return int(pending_count), int(overdue_count)
