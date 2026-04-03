from __future__ import annotations

import random
from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.engine.simulation import process_client_service
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.employee import Employee
from app.models.game import GameSession
from app.models.loan import Product


ALLOWED_DEMANDS = {"deposit", "withdrawal", "complaint", "buy_insurance", "buy_pension"}


def _cooldown_seconds(skill: int) -> float:
    return max(8.0, 20.0 - skill / 10.0)


def process_guiche_tick(db: Session, session_id: int) -> dict:
    session = db.execute(
        select(GameSession)
        .options(
            joinedload(GameSession.bank)
            .joinedload(Bank.agencies)
            .joinedload(Agency.employees)
        )
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()

    if session is None:
        raise ValueError("Session not found")

    if session.current_period not in ("morning", "afternoon"):
        return {"results": [], "guiche_states": []}

    agency = session.bank.agencies[0]
    tellers = [employee for employee in agency.employees if employee.role == "teller"]
    active_tellers = tellers[: agency.max_tellers]

    now = datetime.now(UTC).replace(tzinfo=None)
    results: list[dict] = []
    guiche_states: list[dict] = []

    # Cache product ids for auto-selling
    insurance_product = db.scalar(
        select(Product).where(
            Product.bank_id == session.bank_id,
            Product.product_type == "insurance",
            Product.is_active.is_(True),
        )
    )
    pension_product = db.scalar(
        select(Product).where(
            Product.bank_id == session.bank_id,
            Product.product_type == "pension",
            Product.is_active.is_(True),
        )
    )

    waiting_clients = db.scalars(
        select(Client).where(
            Client.game_session_id == session_id,
            Client.session_day == session.current_day,
            Client.session_period == session.current_period,
            Client.status == "waiting",
            Client.demand_type.in_(sorted(ALLOWED_DEMANDS)),
        )
    ).all()
    available_clients = list(waiting_clients)

    for teller in active_tellers:
        cooldown = _cooldown_seconds(teller.skill)

        if teller.last_auto_served_at is not None:
            elapsed = (now - teller.last_auto_served_at).total_seconds()
            if elapsed < cooldown:
                guiche_states.append(
                    {
                        "employee_id": teller.id,
                        "status": "cooldown",
                        "cooldown_remaining": round(cooldown - elapsed, 1),
                    }
                )
                continue

        if teller.motivation < 30 and random.random() < 0.5:
            guiche_states.append(
                {
                    "employee_id": teller.id,
                    "status": "idle",
                    "cooldown_remaining": 0.0,
                }
            )
            continue

        if not available_clients:
            guiche_states.append(
                {
                    "employee_id": teller.id,
                    "status": "idle",
                    "cooldown_remaining": 0.0,
                }
            )
            continue

        client = available_clients.pop(0)
        action_type = client.demand_type

        # Build action dict — complaints need auto-resolution based on skill
        if action_type == "complaint":
            if teller.skill >= 50:
                resolved = True
            elif teller.skill >= 30:
                resolved = random.random() < 0.7
            else:
                resolved = random.random() < 0.4
            action = {"type": "complaint", "resolved": resolved}
        elif action_type == "buy_insurance":
            if insurance_product is None:
                guiche_states.append(
                    {
                        "employee_id": teller.id,
                        "status": "idle",
                        "cooldown_remaining": 0.0,
                    }
                )
                continue
            action = {"type": "sell_product", "product_id": insurance_product.id}
        elif action_type == "buy_pension":
            if pension_product is None:
                guiche_states.append(
                    {
                        "employee_id": teller.id,
                        "status": "idle",
                        "cooldown_remaining": 0.0,
                    }
                )
                continue
            action = {"type": "sell_product", "product_id": pension_product.id}
        else:
            action = {"type": action_type}

        try:
            result = process_client_service(
                db=db,
                session_id=session_id,
                client_id=client.id,
                action=action,
            )
        except Exception:
            guiche_states.append(
                {
                    "employee_id": teller.id,
                    "status": "idle",
                    "cooldown_remaining": 0.0,
                }
            )
            continue

        skill_bonus = round((teller.skill - 50) / 5)
        client.satisfaction = max(0, min(100, client.satisfaction + skill_bonus))
        teller.last_auto_served_at = now
        teller.experience = min(100, teller.experience + 1)

        results.append(
            {
                "employee_id": teller.id,
                "employee_name": teller.name,
                "client_id": client.id,
                "client_name": client.name,
                "action_type": action_type,
                "success": result.get("success", True),
                "revenue": result.get("revenue", 0.0),
                "satisfaction_change": result.get("satisfaction_change", 0),
            }
        )
        guiche_states.append(
            {
                "employee_id": teller.id,
                "status": "served",
                "cooldown_remaining": round(cooldown, 1),
            }
        )

    db.commit()
    return {"results": results, "guiche_states": guiche_states}
