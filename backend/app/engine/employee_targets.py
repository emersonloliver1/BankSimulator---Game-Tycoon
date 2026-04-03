"""Employee targets engine - Metas semanais por funcionario."""

from __future__ import annotations

from sqlalchemy import desc, select
from sqlalchemy.orm import Session

from app.models.bank import Agency
from app.models.branch_management import EmployeeTarget
from app.models.employee import Employee


TARGET_TYPES_BY_ROLE = {
    "teller": ["accounts_opened", "products_sold"],
    "analyst": ["loans_prepared", "accounts_opened"],
    "manager": ["complaints_resolved", "collections"],
    "director": ["audits_reviewed", "products_sold"],
}

BASE_TARGETS = {
    "accounts_opened": 5,
    "loans_prepared": 3,
    "products_sold": 4,
    "collections": 2,
    "complaints_resolved": 3,
    "audits_reviewed": 2,
}


def generate_weekly_targets(db: Session, bank_id: int, week: int) -> list[EmployeeTarget]:
    """Gera metas semanais para todos os funcionarios."""
    existing = db.execute(
        select(EmployeeTarget.id)
        .join(Employee, Employee.id == EmployeeTarget.employee_id)
        .join(Agency, Agency.id == Employee.agency_id)
        .where(Agency.bank_id == bank_id, EmployeeTarget.week == week)
        .limit(1)
    ).scalar_one_or_none()
    if existing is not None:
        return []

    employees = db.scalars(
        select(Employee).where(Employee.agency_id.in_(select(Agency.id).where(Agency.bank_id == bank_id)))
    ).all()

    created_targets: list[EmployeeTarget] = []
    for employee in employees:
        role = employee.role or "teller"
        target_types = TARGET_TYPES_BY_ROLE.get(role, ["accounts_opened"])
        for target_type in target_types:
            base = BASE_TARGETS.get(target_type, 3)
            adjusted = max(1, base + ((employee.skill or 50) // 25) - 2)
            bonus = round(employee.salary * 0.10, 2)
            target = EmployeeTarget(
                employee_id=employee.id,
                week=week,
                target_type=target_type,
                target_value=adjusted,
                current_progress=0,
                bonus_amount=bonus,
            )
            db.add(target)
            created_targets.append(target)

    db.flush()
    return created_targets


def update_target_progress(db: Session, employee_id: int, target_type: str, increment: int = 1) -> None:
    """Incrementa progresso da meta mais recente do tipo informado."""
    target = db.execute(
        select(EmployeeTarget)
        .where(
            EmployeeTarget.employee_id == employee_id,
            EmployeeTarget.target_type == target_type,
        )
        .order_by(desc(EmployeeTarget.week), desc(EmployeeTarget.id))
    ).scalars().first()
    if target is not None:
        target.current_progress = (target.current_progress or 0) + increment


def evaluate_weekly_targets(db: Session, bank_id: int, week: int) -> dict:
    """Avalia metas da semana e aplica bonus/penalidades de motivacao."""
    employees = db.scalars(
        select(Employee).where(Employee.agency_id.in_(select(Agency.id).where(Agency.bank_id == bank_id)))
    ).all()

    results = {"achieved": 0, "missed": 0, "total_bonus": 0.0}
    for employee in employees:
        targets = db.scalars(
            select(EmployeeTarget).where(EmployeeTarget.employee_id == employee.id, EmployeeTarget.week == week)
        ).all()
        if not targets:
            continue

        all_achieved = True
        for target in targets:
            if (target.current_progress or 0) >= target.target_value:
                results["achieved"] += 1
            else:
                results["missed"] += 1
                all_achieved = False

        if all_achieved:
            employee.motivation = min((employee.motivation or 50) + 10, 100)
            results["total_bonus"] += round(sum(target.bonus_amount for target in targets), 2)
        else:
            employee.motivation = max((employee.motivation or 50) - 5, 0)

    db.flush()
    results["total_bonus"] = round(results["total_bonus"], 2)
    return results
