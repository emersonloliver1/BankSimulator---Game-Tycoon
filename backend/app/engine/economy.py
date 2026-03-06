from __future__ import annotations

import random

from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.game import GameEvent, GameSession
from app.models.loan import Loan


def _clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(value, maximum))


def update_economy(db: Session, session: GameSession) -> dict:
    selic_delta = random.choice([-0.5, -0.25, 0.0, 0.25, 0.5])
    session.selic_rate = round(_clamp(session.selic_rate + selic_delta, 7.5, 18.0), 2)

    inflation_delta = selic_delta * 0.35 + random.uniform(-0.2, 0.25)
    session.inflation = round(_clamp(session.inflation + inflation_delta, 2.5, 12.0), 2)

    if session.selic_rate >= 15.5 or session.inflation >= 8.0:
        session.economic_scenario = "crisis"
    elif session.selic_rate >= 14.0 or session.inflation >= 6.5:
        session.economic_scenario = "recession"
    elif session.selic_rate <= 10.0 and session.inflation <= 4.0:
        session.economic_scenario = "growth"
    else:
        session.economic_scenario = "stable"

    generated_event = None
    if random.random() <= 0.1:
        generated_event = generate_random_event(session, force=True)
        if generated_event is not None:
            db.add(generated_event)

    db.flush()
    return {
        "selic_rate": session.selic_rate,
        "inflation": session.inflation,
        "economic_scenario": session.economic_scenario,
        "event": generated_event,
    }


def calculate_default_probability(client: Client, loan: Loan, session: GameSession) -> float:
    score_factor = (1000 - client.credit_score) / 1000
    income_commitment = loan.monthly_payment / max(client.income, 1.0)
    scenario_factor = {
        "growth": -0.03,
        "stable": 0.0,
        "recession": 0.08,
        "crisis": 0.16,
    }[session.economic_scenario]
    selic_factor = max(0.0, (session.selic_rate - 10.0) * 0.01)
    risk_factor = {"low": -0.03, "medium": 0.04, "high": 0.12}[client.risk_profile]

    probability = 0.03 + (score_factor * 0.45) + (income_commitment * 0.6) + scenario_factor + selic_factor + risk_factor
    return round(_clamp(probability, 0.01, 0.95), 4)


def generate_random_event(session: GameSession, force: bool = False) -> GameEvent | None:
    if not force and random.random() > 0.1:
        return None

    event_payload = random.choice(
        [
            {
                "event_type": "crisis",
                "title": "Crise de Liquidez Regional",
                "description": "Clientes ficam mais conservadores e a inadimplencia tende a subir.",
                "effect": {"reputation": -4, "loan_risk": 0.08},
            },
            {
                "event_type": "competitor",
                "title": "Concorrente Lanca Taxas Agressivas",
                "description": "O mercado local reage com disputa por clientes e margens menores.",
                "effect": {"product_sales": -1, "reputation": -2},
            },
            {
                "event_type": "regulation",
                "title": "Nova Regulacao do Banco Central",
                "description": "Exigencias de credito ficam mais rigidas para produtos arriscados.",
                "effect": {"loan_risk": -0.04, "compliance_cost": 1200},
            },
            {
                "event_type": "pandemic",
                "title": "Surto de Saude na Regiao",
                "description": "Movimento fisico cai e clientes passam a buscar apoio emergencial.",
                "effect": {"queue_size": -2, "loan_risk": 0.12},
            },
            {
                "event_type": "boom",
                "title": "Boom Economico Local",
                "description": "Empresas contratam mais e a propensao de consumo aumenta.",
                "effect": {"product_sales": 2, "reputation": 3, "loan_risk": -0.05},
            },
        ]
    )

    return GameEvent(
        game_session_id=session.id,
        day=session.current_day,
        event_type=event_payload["event_type"],
        title=event_payload["title"],
        description=event_payload["description"],
        effect=event_payload["effect"],
    )
