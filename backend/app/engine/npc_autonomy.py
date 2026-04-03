"""NPC autonomy engine - Processamento batch de acoes autonomas por cargo."""

from __future__ import annotations

import random
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.compliance import SuspiciousActivity
from app.models.employee import Employee


MIN_SKILL_FOR_AUTONOMY = 40


def calculate_capacity(employee: Employee) -> int:
    """Calcula quantos clientes o NPC pode atender por periodo."""
    skill = employee.skill or 50
    motivation = employee.motivation or 50
    return max(1, (skill // 20) + (1 if motivation >= 80 else 0))


def _priority_bonus(employee: Employee, priorities: list[str]) -> int:
    mapping = {
        "credit": "credito",
        "service": "captacao",
        "commercial": "vendas",
        "compliance": "compliance",
    }
    expected_priority = mapping.get(employee.specialization or "")
    return 1 if expected_priority and expected_priority in priorities else 0


def _mark_employee_activity(employee: Employee, clients_served: int, errors: int = 0, revenue: float = 0.0) -> None:
    employee.autonomous_actions_today = (employee.autonomous_actions_today or 0) + clients_served
    employee.errors_today = (employee.errors_today or 0) + errors
    employee.clients_served_today = (employee.clients_served_today or 0) + clients_served
    employee.revenue_generated_today = round((employee.revenue_generated_today or 0.0) + revenue, 2)
    if clients_served > 0 or errors > 0:
        employee.last_auto_served_at = datetime.now(UTC).replace(tzinfo=None)


def _reset_daily_counters(employees: list[Employee]) -> None:
    for employee in employees:
        employee.autonomous_actions_today = 0
        employee.errors_today = 0
        employee.clients_served_today = 0
        employee.revenue_generated_today = 0.0


def process_teller_actions(
    db: Session,
    employee: Employee,
    session_id: int,
    pending_clients: list[Client],
    priorities: list[str],
) -> dict:
    """Caixa: processa depositos, saques e operacoes simples via process_client_service."""
    if (employee.skill or 0) < MIN_SKILL_FOR_AUTONOMY:
        return {"served": 0, "escalated": 0, "errors": 0, "revenue": 0.0}

    from app.engine.simulation_service import process_client_service

    capacity = calculate_capacity(employee) + _priority_bonus(employee, priorities)
    served = 0
    escalated = 0
    errors = 0
    revenue = 0.0
    simple_demands = {"deposit", "withdrawal", "bill_payment", "balance_inquiry"}

    for client in pending_clients[:capacity]:
        if client.demand_type not in simple_demands:
            escalated += 1
            continue
        if (client.income or 0) > 50000 and client.demand_type in {"deposit", "withdrawal"}:
            escalated += 1
            continue

        try:
            result = process_client_service(
                db=db, session_id=session_id, client_id=client.id,
                action={"type": client.demand_type},
            )
            if result.get("success"):
                served += 1
                revenue += result.get("revenue", 0.0)
            else:
                errors += 1
        except Exception:
            errors += 1
            client.status = "served"

        error_chance = max(0.01, (100 - (employee.skill or 50)) / 500)
        if random.random() < error_chance:
            errors += 1

    _mark_employee_activity(employee, served, errors, revenue)
    return {"served": served, "escalated": escalated, "errors": errors, "revenue": round(revenue, 2)}


def process_analyst_actions(db: Session, employee: Employee, session_id: int, pending_clients: list[Client], priorities: list[str]) -> dict:
    """Analista: abre contas via process_client_service e prepara pareceres de credito."""
    if (employee.skill or 0) < MIN_SKILL_FOR_AUTONOMY:
        return {"accounts_opened": 0, "pareceres_prepared": 0, "escalated": 0}

    from app.engine.employee_targets import update_target_progress
    from app.engine.simulation_service import process_client_service

    capacity = calculate_capacity(employee) + _priority_bonus(employee, priorities)
    accounts_opened = 0
    pareceres = 0
    escalated = 0

    for client in pending_clients[:capacity]:
        if client.demand_type == "open_account":
            try:
                result = process_client_service(
                    db=db, session_id=session_id, client_id=client.id,
                    action={"type": "open_account"},
                )
                if result.get("success"):
                    accounts_opened += 1
                    update_target_progress(db, employee.id, "accounts_opened", 1)
            except Exception:
                client.status = "served"
                accounts_opened += 1
        elif client.demand_type in {"loan_request", "buy_card", "request_mortgage", "request_working_capital"}:
            pareceres += 1
            escalated += 1
            update_target_progress(db, employee.id, "loans_prepared", 1)
        else:
            escalated += 1

    if "credito" in priorities and pareceres > 0:
        pareceres = min(pareceres + 1, capacity)

    _mark_employee_activity(employee, accounts_opened)
    return {
        "accounts_opened": accounts_opened,
        "pareceres_prepared": pareceres,
        "escalated": escalated,
    }


def process_manager_actions(db: Session, employee: Employee, bank: Bank, priorities: list[str]) -> dict:
    """Gerente: atende reclamacoes e renegociacoes pequenas."""
    if (employee.skill or 0) < MIN_SKILL_FOR_AUTONOMY:
        return {"complaints_resolved": 0, "renegotiations": 0}

    from app.engine.employee_targets import update_target_progress

    complaints = 0
    renegotiations = 0
    complaint_clients = db.scalars(
        select(Client).where(
            Client.bank_id == bank.id,
            Client.demand_type == "complaint",
            Client.status == "waiting",
        ).limit(calculate_capacity(employee) + _priority_bonus(employee, priorities))
    ).all()
    for client in complaint_clients:
        client.status = "served"
        client.satisfaction = min((client.satisfaction or 50) + 10, 100)
        complaints += 1
        update_target_progress(db, employee.id, "complaints_resolved", 1)

    if (employee.skill or 0) >= 70:
        colleagues = db.scalars(select(Employee).where(Employee.agency_id == employee.agency_id)).all()
        for colleague in colleagues:
            colleague.motivation = min((colleague.motivation or 50) + 1, 100)

    _mark_employee_activity(employee, complaints)
    return {"complaints_resolved": complaints, "renegotiations": renegotiations}


def process_director_actions(db: Session, employee: Employee, bank: Bank, priorities: list[str]) -> dict:
    """Diretor: ajustes administrativos e PLD simples."""
    if (employee.skill or 0) < MIN_SKILL_FOR_AUTONOMY:
        return {"pld_reviewed": 0, "efficiency_bonus": False}

    from app.engine.employee_targets import update_target_progress

    pld_reviewed = 0
    if "compliance" in priorities:
        alerts = db.scalars(
            select(SuspiciousActivity).where(
                SuspiciousActivity.bank_id == bank.id,
                SuspiciousActivity.status == "pending",
            ).limit(2 + _priority_bonus(employee, priorities))
        ).all()
        for alert in alerts:
            if (employee.skill or 0) >= 70:
                alert.status = "reported" if bool(alert.is_real) else "archived"
            else:
                alert.status = "reported"
            pld_reviewed += 1
            update_target_progress(db, employee.id, "audits_reviewed", 1)

    _mark_employee_activity(employee, pld_reviewed)
    return {"pld_reviewed": pld_reviewed, "efficiency_bonus": (employee.skill or 0) >= 70}


def process_all_npc_actions(
    db: Session,
    bank: Bank,
    session_id: int,
    current_day: int,
    current_period: str | None = None,
) -> dict:
    """Processa todas as acoes de NPCs no fim do periodo."""
    from app.engine.briefing import get_today_priorities

    priorities = get_today_priorities(db, session_id, current_day)
    employees = db.scalars(
        select(Employee).where(Employee.agency_id.in_(select(Agency.id).where(Agency.bank_id == bank.id)))
    ).all()
    if current_period == "morning":
        _reset_daily_counters(employees)

    pending = db.scalars(
        select(Client).where(
            Client.game_session_id == session_id,
            Client.status == "waiting",
        )
    ).all()

    results = {"teller": [], "analyst": [], "manager": [], "director": []}
    for employee in employees:
        if employee.role == "teller":
            result = process_teller_actions(db, employee, session_id, pending, priorities)
            results["teller"].append({"employee_id": employee.id, "employee_name": employee.name, **result})
            pending = [client for client in pending if client.status == "waiting"]
        elif employee.role == "analyst":
            result = process_analyst_actions(db, employee, session_id, pending, priorities)
            results["analyst"].append({"employee_id": employee.id, "employee_name": employee.name, **result})
            pending = [client for client in pending if client.status == "waiting"]
        elif employee.role == "manager":
            result = process_manager_actions(db, employee, bank, priorities)
            results["manager"].append({"employee_id": employee.id, "employee_name": employee.name, **result})
        elif employee.role == "director":
            result = process_director_actions(db, employee, bank, priorities)
            results["director"].append({"employee_id": employee.id, "employee_name": employee.name, **result})

    db.flush()
    return results
