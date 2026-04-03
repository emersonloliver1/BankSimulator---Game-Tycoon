from __future__ import annotations

import random

from sqlalchemy.orm import Session

from app.engine.utils import clamp as _clamp
from app.models.client import Client
from app.models.game import GameEvent, GameSession
from app.models.loan import Loan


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


def calculate_default_probability(
    client: Client,
    loan: Loan,
    session: GameSession,
    late_fee_rate: float = 0.0,
    event_loan_risk: float = 0.0,
) -> float:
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

    probability = (
        0.03
        + (score_factor * 0.45)
        + (income_commitment * 0.6)
        + scenario_factor
        + selic_factor
        + risk_factor
        + event_loan_risk
    )
    if late_fee_rate > 2.0:
        probability *= 1 + (late_fee_rate - 2.0) * 0.15
    return round(_clamp(probability, 0.01, 0.95), 4)


_EVENT_POOL = [
    {
        "event_type": "crisis",
        "title": "Crise de Liquidez Regional",
        "description": "Clientes ficam mais conservadores e a inadimplencia tende a subir.",
        "effect": {"reputation": -4, "loan_risk": 0.08},
        "duration_days": 3,
    },
    {
        "event_type": "competitor",
        "title": "Concorrente Lanca Taxas Agressivas",
        "description": "O mercado local reage com disputa por clientes e margens menores.",
        "effect": {"product_sales": -1, "reputation": -2},
        "duration_days": 2,
    },
    {
        "event_type": "regulation",
        "title": "Nova Regulacao do Banco Central",
        "description": "Exigencias de credito ficam mais rigidas para produtos arriscados.",
        "effect": {"loan_risk": -0.04, "compliance_cost": 1200},
        "duration_days": 3,
    },
    {
        "event_type": "pandemic",
        "title": "Surto de Saude na Regiao",
        "description": "Movimento fisico cai e clientes passam a buscar apoio emergencial.",
        "effect": {"queue_size": -2, "loan_risk": 0.12},
        "duration_days": 4,
    },
    {
        "event_type": "boom",
        "title": "Boom Economico Local",
        "description": "Empresas contratam mais e a propensao de consumo aumenta.",
        "effect": {"product_sales": 2, "reputation": 3, "loan_risk": -0.05},
        "duration_days": 3,
    },
    {
        "event_type": "bank_run",
        "title": "Corrida Bancaria na Regiao",
        "description": "Rumores de insolvencia provocam saques em massa. Liquidez sob pressao.",
        "effect": {"reputation": -6, "queue_size": 3, "loan_risk": 0.10},
        "duration_days": 2,
    },
    {
        "event_type": "tech_innovation",
        "title": "Inovacao Tecnologica no Setor",
        "description": "Novas fintechs atraem clientes jovens, mas tambem geram oportunidades.",
        "effect": {"product_sales": 1, "reputation": -1, "loan_risk": -0.02},
        "duration_days": 3,
    },
    {
        "event_type": "government_stimulus",
        "title": "Pacote de Estimulo do Governo",
        "description": "Injecao de credito no mercado aumenta demanda por emprestimos.",
        "effect": {"product_sales": 3, "loan_risk": -0.06, "reputation": 2},
        "duration_days": 4,
    },
    {
        "event_type": "fraud_scandal",
        "title": "Escandalo de Fraude no Setor",
        "description": "Fraude em banco concorrente abala confianca do mercado.",
        "effect": {"reputation": -3, "loan_risk": 0.05, "queue_size": -1},
        "duration_days": 3,
    },
    {
        "event_type": "interest_rate_shock",
        "title": "Choque de Juros do Banco Central",
        "description": "Aumento inesperado da Selic pressiona custos de captacao.",
        "effect": {"loan_risk": 0.07, "compliance_cost": 800},
        "duration_days": 2,
    },
    {
        "event_type": "consumer_confidence",
        "title": "Alta na Confianca do Consumidor",
        "description": "Indicadores positivos elevam propensao ao consumo e credito.",
        "effect": {"product_sales": 2, "reputation": 2, "loan_risk": -0.04},
        "duration_days": 3,
    },
    {
        "event_type": "natural_disaster",
        "title": "Desastre Natural na Regiao",
        "description": "Enchentes afetam a economia local. Clientes buscam credito emergencial.",
        "effect": {"queue_size": 2, "loan_risk": 0.09, "reputation": -2},
        "duration_days": 4,
    },
]


def generate_random_event(session: GameSession, force: bool = False) -> GameEvent | None:
    if not force and random.random() > 0.1:
        return None

    event_payload = random.choice(_EVENT_POOL)

    return GameEvent(
        game_session_id=session.id,
        day=session.current_day,
        event_type=event_payload["event_type"],
        title=event_payload["title"],
        description=event_payload["description"],
        effect=event_payload["effect"],
        duration_days=event_payload.get("duration_days", 1),
    )


def get_active_event_effects(session: GameSession) -> dict:
    """Aggregate effects from all currently active events for the session.

    An event is active if the current day falls within
    ``[event.day, event.day + event.duration_days)``.
    """
    aggregated: dict[str, float] = {}
    current_day = session.current_day
    for event in (session.events or []):
        duration = getattr(event, "duration_days", 1) or 1
        if event.day <= current_day < event.day + duration:
            for key, value in (event.effect or {}).items():
                if isinstance(value, (int, float)):
                    aggregated[key] = aggregated.get(key, 0.0) + value
    return aggregated


def apply_active_events(session: GameSession) -> dict:
    """Read active events and apply their effects to the session's bank.

    Returns the aggregated effects dict for informational purposes.
    """
    effects = get_active_event_effects(session)
    bank = session.bank

    # Reputation adjustment (applied once per period advance)
    rep_delta = effects.get("reputation", 0.0)
    if rep_delta:
        bank.reputation = int(_clamp(bank.reputation + rep_delta, 0, 100))

    # Compliance cost (one-time deduction per day the event is active)
    compliance = effects.get("compliance_cost", 0.0)
    if compliance > 0:
        bank.capital = round(bank.capital - compliance, 2)

    return effects
