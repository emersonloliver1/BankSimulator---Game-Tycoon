from __future__ import annotations

import random

from app.models.client import Client


BANK_NAMES = [
    "Banco Alfa",
    "Banco Real",
    "Itabank",
    "BradFin",
    "Caixa Sul",
    "Banco Norte",
    "Safira Bank",
    "Banco Prisma",
]


def generate_serasim_data(client: Client) -> dict:
    score = client.credit_score + random.randint(-40, 40)
    score = max(80, min(980, score))

    if score >= 800:
        grade = "A"
    elif score >= 650:
        grade = "B"
    elif score >= 500:
        grade = "C"
    elif score >= 350:
        grade = "D"
    else:
        grade = "E"

    num_debts = 0
    if score < 500:
        num_debts = random.randint(1, 3)
    elif score < 650:
        num_debts = random.choices([0, 1], weights=[0.6, 0.4])[0]

    debts = []
    for _ in range(num_debts):
        debts.append(
            {
                "bank": random.choice(BANK_NAMES),
                "amount": round(random.uniform(500, 25000), 2),
                "status": random.choice(["active", "overdue", "negotiating"]),
            }
        )

    credit_history_months = random.randint(6, 180)
    if client.income > 8000:
        credit_history_months = max(credit_history_months, 36)

    recent_queries = random.randint(0, 8)
    is_negative = score < 350 or any(debt["status"] == "overdue" for debt in debts)
    aml_risk_score = int(max(1, min(99, random.gauss(35, 18))))
    pep_flag = random.random() < 0.025
    sanctions_hit = random.random() < 0.003
    if sanctions_hit:
        aml_risk_score = max(aml_risk_score, 95)
    elif pep_flag:
        aml_risk_score = max(aml_risk_score, 70)

    return {
        "score": score,
        "grade": grade,
        "debts": debts,
        "credit_history_months": credit_history_months,
        "recent_queries": recent_queries,
        "is_negative": is_negative,
        "aml_risk_score": aml_risk_score,
        "pep_flag": pep_flag,
        "sanctions_hit": sanctions_hit,
    }


def get_consultation_cost(demand_type: str) -> float:
    costs = {
        "open_account": 5.0,
        "loan_request": 12.0,
        "buy_card": 10.0,
        "buy_insurance": 8.0,
    }
    return costs.get(demand_type, 7.0)
