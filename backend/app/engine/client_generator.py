from __future__ import annotations

import random

from app.models.game import GameSession


FIRST_NAMES = [
    "Ana",
    "Beatriz",
    "Bruno",
    "Caio",
    "Camila",
    "Carla",
    "Daniel",
    "Eduarda",
    "Felipe",
    "Fernanda",
    "Gabriel",
    "Giovana",
    "Gustavo",
    "Helena",
    "Igor",
    "Isabela",
    "Joao",
    "Julia",
    "Larissa",
    "Lucas",
    "Marcos",
    "Mariana",
    "Mateus",
    "Nicolas",
    "Patricia",
    "Pedro",
    "Rafaela",
    "Renata",
    "Ricardo",
    "Thiago",
    "Valentina",
    "Vinicius",
]

LAST_NAMES = [
    "Almeida",
    "Araujo",
    "Barbosa",
    "Cardoso",
    "Carvalho",
    "Costa",
    "Dias",
    "Fernandes",
    "Ferreira",
    "Gomes",
    "Lima",
    "Martins",
    "Melo",
    "Mendes",
    "Moreira",
    "Nascimento",
    "Nogueira",
    "Oliveira",
    "Pereira",
    "Ribeiro",
    "Rocha",
    "Santos",
    "Silva",
    "Souza",
    "Teixeira",
]


def clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(value, maximum))


def generate_brazilian_name() -> str:
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"


def generate_demand(client_profile: dict) -> tuple[str, dict]:
    income = float(client_profile["income"])
    credit_score = int(client_profile["credit_score"])
    scenario = client_profile.get("economic_scenario", "stable")

    weights = {
        "open_account": 0.14,
        "deposit": 0.16,
        "withdrawal": 0.14,
        "complaint": 0.08,
        "loan_request": 0.2,
        "buy_insurance": 0.12,
        "buy_card": 0.16,
    }

    if income >= 12_000:
        weights.update(
            {
                "open_account": 0.1,
                "deposit": 0.22,
                "withdrawal": 0.03,
                "complaint": 0.03,
                "loan_request": 0.1,
                "buy_insurance": 0.28,
                "buy_card": 0.24,
            }
        )
    elif income <= 3_000:
        weights.update({"loan_request": 0.28, "withdrawal": 0.2, "complaint": 0.12, "buy_insurance": 0.04})

    if credit_score < 450:
        weights["loan_request"] += 0.08
        weights["complaint"] += 0.04
    elif credit_score > 780:
        weights["buy_card"] += 0.05
        weights["deposit"] += 0.05

    if scenario in {"recession", "crisis"}:
        weights["loan_request"] += 0.08
        weights["withdrawal"] += 0.06
        weights["deposit"] = max(0.05, weights["deposit"] - 0.05)

    demand_type = random.choices(list(weights.keys()), weights=list(weights.values()), k=1)[0]

    if demand_type == "loan_request":
        amount = round(clamp(income * random.uniform(2.0, 8.0), 1_000.0, 120_000.0), 2)
        term = random.choice([12, 24, 36, 48, 60])
        details = {"amount": amount, "term_months": term, "purpose": random.choice(["capital_giro", "reforma", "veiculo", "emergencia"])}
    elif demand_type == "open_account":
        details = {"account_type": random.choice(["checking", "savings", "salary"]), "initial_deposit": round(clamp(income * random.uniform(0.1, 0.5), 100.0, 10_000.0), 2)}
    elif demand_type == "deposit":
        details = {"amount": round(clamp(income * random.uniform(0.08, 0.35), 80.0, 15_000.0), 2)}
    elif demand_type == "withdrawal":
        details = {"amount": round(clamp(income * random.uniform(0.05, 0.2), 50.0, 6_000.0), 2)}
    elif demand_type == "buy_insurance":
        details = {"coverage": random.choice(["basic", "premium", "family"]), "monthly_price": random.choice([39.9, 59.9, 89.9])}
    elif demand_type == "buy_card":
        details = {"card_tier": random.choice(["classic", "gold", "platinum"]), "desired_limit": round(clamp(income * random.uniform(0.5, 2.0), 500.0, 35_000.0), 2)}
    else:
        details = {"reason": random.choice(["fila_lenta", "taxa_alta", "app_instavel", "atendimento_ruim"])}

    return demand_type, details


def generate_client_queue(session: GameSession, day: int, period: str) -> list[dict]:
    if period == "morning":
        count = random.randint(5, 8)
    elif period == "afternoon":
        count = random.randint(4, 6)
    else:
        return []

    queue: list[dict] = []
    for _ in range(count):
        income = round(random.triangular(1_500.0, 50_000.0, 3_500.0), 2)
        credit_score = int(clamp(280 + (income / 60) + random.gauss(0, 90), 80, 980))

        if credit_score >= 760 and income >= 8_000:
            risk_profile = "low"
        elif credit_score >= 520:
            risk_profile = "medium"
        else:
            risk_profile = "high"

        profile = {
            "income": income,
            "credit_score": credit_score,
            "risk_profile": risk_profile,
            "economic_scenario": session.economic_scenario,
        }
        demand_type, demand_details = generate_demand(profile)

        queue.append(
            {
                "game_session_id": session.id,
                "name": generate_brazilian_name(),
                "income": income,
                "credit_score": credit_score,
                "risk_profile": risk_profile,
                "satisfaction": random.randint(45, 75),
                "demand_type": demand_type,
                "demand_details": demand_details,
                "status": "waiting",
                "patience": random.randint(30, 120),
                "session_day": day,
                "session_period": period,
            }
        )

    return queue
