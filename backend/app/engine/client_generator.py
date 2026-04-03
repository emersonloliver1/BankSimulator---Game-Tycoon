from __future__ import annotations

import random
from collections.abc import Sequence

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.client import Client
from app.models.game import GameSession
from app.models.loan import CreditCardAccount, Product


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

COMPANY_PREFIXES = [
    "Atlas",
    "Horizonte",
    "Prime",
    "Nova Era",
    "Costa",
    "Litoral",
    "Ponto Certo",
    "Vale Verde",
    "Impulso",
    "Forte Caixa",
]

COMPANY_SUFFIXES = [
    "Comercio",
    "Logistica",
    "Distribuidora",
    "Servicos",
    "Tecnologia",
    "Industria",
    "Alimentos",
    "Construtora",
    "Transportes",
    "Holding",
]

COMPANY_SIZE_OPTIONS = ["mei", "micro", "pequena", "media"]

STREETS = [
    "Rua das Flores",
    "Av. Paulista",
    "Rua XV de Novembro",
    "Av. Brasil",
    "Rua Sao Paulo",
    "Av. Rio Branco",
    "Rua Augusta",
    "Rua da Consolacao",
    "Av. Presidente Vargas",
    "Rua Liberdade",
    "Av. Atlantica",
    "Rua Oscar Freire",
]

CITIES = [
    "Sao Paulo - SP",
    "Rio de Janeiro - RJ",
    "Belo Horizonte - MG",
    "Curitiba - PR",
    "Porto Alegre - RS",
    "Salvador - BA",
    "Brasilia - DF",
    "Recife - PE",
    "Fortaleza - CE",
    "Campinas - SP",
]


def clamp(value: float, minimum: float, maximum: float) -> float:
    return max(minimum, min(value, maximum))


PERSONALITIES = ["receptivo", "cauteloso", "impaciente", "desconfiado", "fiel"]
PERSONALITY_WEIGHTS_NEW = [0.25, 0.30, 0.20, 0.20, 0.05]
PERSONALITY_WEIGHTS_RETURNING = [0.20, 0.25, 0.15, 0.10, 0.30]


def generate_personality(is_returning: bool = False) -> str:
    weights = PERSONALITY_WEIGHTS_RETURNING if is_returning else PERSONALITY_WEIGHTS_NEW
    return random.choices(PERSONALITIES, weights=weights, k=1)[0]


LOAN_PRODUCT_TYPES = ("personal_loan", "payroll_loan")
CAMPAIGN_PRODUCT_TO_DEMAND = {
    "checking_account": "open_account",
    "savings_account": "open_account",
    "personal_loan": "loan_request",
    "payroll_loan": "loan_request",
    "insurance": "buy_insurance",
    "credit_card": "buy_card",
    "cdb": "invest_cdb",
    "mortgage": "request_mortgage",
    "working_capital": "request_working_capital",
    "pension": "buy_pension",
}


def generate_brazilian_name() -> str:
    return f"{random.choice(FIRST_NAMES)} {random.choice(LAST_NAMES)}"


def generate_cpf() -> str:
    nums = [random.randint(0, 9) for _ in range(11)]
    return f"{''.join(map(str, nums[:3]))}.{''.join(map(str, nums[3:6]))}.{''.join(map(str, nums[6:9]))}-{''.join(map(str, nums[9:]))}"


def generate_cnpj() -> str:
    nums = [random.randint(0, 9) for _ in range(14)]
    return f"{''.join(map(str, nums[:2]))}.{''.join(map(str, nums[2:5]))}.{''.join(map(str, nums[5:8]))}/{''.join(map(str, nums[8:12]))}-{''.join(map(str, nums[12:]))}"


def generate_company_names() -> tuple[str, str]:
    prefix = random.choice(COMPANY_PREFIXES)
    suffix = random.choice(COMPANY_SUFFIXES)
    legal_name = f"{prefix} {suffix} LTDA"
    trade_name = f"{prefix} {suffix}"
    return legal_name, trade_name


def generate_address() -> str:
    street = random.choice(STREETS)
    number = random.randint(10, 9999)
    city = random.choice(CITIES)
    return f"{street}, {number} - {city}"


def generate_actual_income(declared_income: float) -> float:
    if random.random() < 0.8:
        return round(declared_income * random.uniform(0.95, 1.05), 2)
    return round(declared_income * random.uniform(0.5, 0.9), 2)


def generate_actual_revenue(declared_revenue: float) -> float:
    if random.random() < 0.78:
        return round(declared_revenue * random.uniform(0.92, 1.08), 2)
    return round(declared_revenue * random.uniform(0.65, 0.9), 2)


def _pick_loan_product_id(loan_product_ids: Sequence[int] | None) -> int | None:
    if not loan_product_ids:
        return None
    return int(random.choice(list(loan_product_ids)))


def _apply_campaign_multiplier(weights: dict[str, float], campaign: dict | None) -> None:
    if not campaign:
        return

    target_demand = CAMPAIGN_PRODUCT_TO_DEMAND.get(str(campaign.get("product_type") or ""))
    multiplier = float(campaign.get("multiplier") or 1.0)
    if target_demand and target_demand in weights and multiplier > 1:
        weights[target_demand] = round(weights[target_demand] * multiplier, 6)


def generate_demand(
    client_profile: dict,
    loan_product_ids: Sequence[int] | None = None,
    campaign: dict | None = None,
) -> tuple[str, dict]:
    income = float(client_profile["income"])
    credit_score = int(client_profile["credit_score"])
    scenario = client_profile.get("economic_scenario", "stable")
    person_type = client_profile.get("person_type", "pf")
    is_company = person_type == "pj"

    weights = {
        "open_account": 0.10,
        "deposit": 0.12,
        "withdrawal": 0.10,
        "complaint": 0.07,
        "loan_request": 0.15,
        "buy_insurance": 0.09,
        "buy_card": 0.12,
        "invest_cdb": 0.12,
        "request_mortgage": 0.04,
        "request_working_capital": 0.04,
        "buy_pension": 0.05,
    }

    if is_company:
        weights.update(
            {
                "open_account": 0.16,
                "deposit": 0.10,
                "withdrawal": 0.05,
                "complaint": 0.05,
                "loan_request": 0.15,
                "buy_insurance": 0.10,
                "buy_card": 0.12,
                "invest_cdb": 0.12,
                "request_mortgage": 0.03,
                "request_working_capital": 0.10,
                "buy_pension": 0.02,
            }
        )

    if income >= 12_000:
        weights.update(
            {
                "open_account": 0.06,
                "deposit": 0.14,
                "withdrawal": 0.03,
                "complaint": 0.03,
                "loan_request": 0.06,
                "buy_insurance": 0.16,
                "buy_card": 0.14,
                "invest_cdb": 0.18,
                "request_mortgage": 0.08,
                "request_working_capital": 0.06,
                "buy_pension": 0.06,
            }
        )
    elif income <= 3_000:
        weights.update({
            "loan_request": 0.28, "withdrawal": 0.2, "complaint": 0.12,
            "buy_insurance": 0.04, "invest_cdb": 0.06,
            "request_mortgage": 0.0, "request_working_capital": 0.0, "buy_pension": 0.02,
        })

    if not is_company:
        weights["request_working_capital"] = 0.0

    if credit_score < 450:
        weights["loan_request"] += 0.08
        weights["complaint"] += 0.04
    elif credit_score > 780:
        weights["buy_card"] += 0.05
        weights["deposit"] += 0.05
        weights["invest_cdb"] += 0.05

    if scenario in {"recession", "crisis"}:
        weights["loan_request"] += 0.08
        weights["withdrawal"] += 0.06
        weights["deposit"] = max(0.05, weights["deposit"] - 0.05)

    _apply_campaign_multiplier(weights, campaign)
    demand_type = random.choices(list(weights.keys()), weights=list(weights.values()), k=1)[0]

    if demand_type == "loan_request":
        amount = round(clamp(income * random.uniform(2.0, 8.0), 1_000.0, 120_000.0), 2)
        term = random.choice([12, 24, 36, 48, 60])
        purpose_options = ["expansao", "equipamentos", "reforma"] if is_company else ["reforma", "veiculo", "emergencia"]
        details = {"amount": amount, "term_months": term, "purpose": random.choice(purpose_options)}
        product_id = _pick_loan_product_id(loan_product_ids)
        if product_id is not None:
            details["product_id"] = product_id
    elif demand_type == "open_account":
        account_types = ["checking"] if is_company else ["checking", "savings"]
        details = {"account_type": random.choice(account_types), "initial_deposit": round(clamp(income * random.uniform(0.1, 0.5), 100.0, 10_000.0), 2)}
    elif demand_type == "deposit":
        details = {"amount": round(clamp(income * random.uniform(0.08, 0.35), 80.0, 15_000.0), 2)}
    elif demand_type == "withdrawal":
        details = {"amount": round(clamp(income * random.uniform(0.05, 0.2), 50.0, 6_000.0), 2)}
    elif demand_type == "buy_insurance":
        details = {"coverage": random.choice(["basic", "premium", "family"]), "monthly_price": random.choice([39.9, 59.9, 89.9])}
    elif demand_type == "buy_card":
        details = {"card_tier": random.choice(["classic", "gold", "platinum"]), "desired_limit": round(clamp(income * random.uniform(0.5, 2.0), 500.0, 35_000.0), 2)}
    elif demand_type == "invest_cdb":
        cdb_amount = round(clamp(income * random.uniform(0.5, 3.0), 500.0, 80_000.0), 2)
        details = {
            "amount": cdb_amount,
            "term_days": random.choice([15, 30, 60, 90, 180]),
            "desired_rate_pct": random.choice([100, 105, 110, 115, 120]),
        }
    elif demand_type == "request_mortgage":
        property_value = round(clamp(income * random.uniform(30, 80), 150_000, 2_000_000), 2)
        down_pct = random.uniform(0.15, 0.40)
        details = {
            "property_value": property_value,
            "down_payment": round(property_value * down_pct, 2),
            "term_months": random.choice([120, 180, 240, 300, 360]),
        }
    elif demand_type == "request_working_capital":
        wc_amount = round(clamp(income * random.uniform(2, 15), 10_000, 500_000), 2)
        details = {
            "amount": wc_amount,
            "term_months": random.choice([6, 12, 18, 24]),
            "purpose": random.choice(["estoque", "equipamento", "expansao", "fluxo_caixa"]),
        }
    elif demand_type == "buy_pension":
        contribution = round(clamp(income * random.uniform(0.05, 0.15), 200, 5_000), 2)
        details = {
            "monthly_contribution": contribution,
            "maturity_months": random.choice([60, 120, 180, 240, 360]),
        }
    else:
        details = {"reason": random.choice(["fila_lenta", "taxa_alta", "app_instavel", "atendimento_ruim"])}

    return demand_type, details


_NON_CLIENT_DEMANDS = {"open_account", "loan_request", "buy_insurance", "buy_card", "complaint", "request_mortgage", "request_working_capital", "buy_pension"}


def generate_client_queue(
    session: GameSession,
    day: int,
    period: str,
    count: int | None = None,
    loan_product_ids: Sequence[int] | None = None,
    db_session: Session | None = None,
) -> list[dict]:
    if count is None:
        if period == "morning":
            count = random.randint(5, 8)
        elif period == "afternoon":
            count = random.randint(3, 5)
        else:
            return []

    campaign = None
    if db_session is not None:
        from app.engine.campaigns import get_active_campaign_multiplier

        campaign = get_active_campaign_multiplier(db_session, session.bank_id)

    queue: list[dict] = []
    campaign_hits = 0
    for _ in range(count):
        person_type = random.choices(["pf", "pj"], weights=[0.78, 0.22], k=1)[0]
        if person_type == "pj":
            income = round(clamp(random.triangular(12_000.0, 220_000.0, 45_000.0), 12_000.0, 220_000.0), 2)
            actual_income = generate_actual_revenue(income)
            legal_name, trade_name = generate_company_names()
            cpf = None
            cnpj = generate_cnpj()
            name = trade_name
            company_size = random.choices(COMPANY_SIZE_OPTIONS, weights=[0.12, 0.38, 0.32, 0.18], k=1)[0]
            business_context = {
                "sector": random.choice(["varejo", "servicos", "industria", "logistica", "tecnologia"]),
                "years_in_business": random.randint(1, 18),
            }
            monthly_revenue = income
        else:
            income = round(clamp(random.triangular(1_500.0, 50_000.0, 3_500.0), 1_500.0, 50_000.0), 2)
            actual_income = generate_actual_income(income)
            legal_name = None
            trade_name = None
            cpf = generate_cpf()
            cnpj = None
            name = generate_brazilian_name()
            company_size = None
            business_context = None
            monthly_revenue = None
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
            "person_type": person_type,
        }
        demand_type, demand_details = generate_demand(
            profile,
            loan_product_ids=loan_product_ids,
            campaign=campaign,
        )

        # New clients cannot deposit/withdraw — they need an account first
        while demand_type not in _NON_CLIENT_DEMANDS:
            demand_type, demand_details = generate_demand(
                profile,
                loan_product_ids=loan_product_ids,
                campaign=campaign,
            )

        if campaign and demand_type == CAMPAIGN_PRODUCT_TO_DEMAND.get(str(campaign.get("product_type") or "")):
            campaign_hits += 1

        personality = generate_personality(is_returning=False)
        # Mood (patience) based on personality
        if personality in ("cauteloso", "fiel"):
            initial_mood = random.randint(70, 100)
        elif personality == "impaciente":
            initial_mood = random.randint(50, 85)
        else:
            initial_mood = random.randint(60, 95)

        queue.append(
            {
                "game_session_id": session.id,
                "name": name,
                "person_type": person_type,
                "cpf": cpf,
                "cnpj": cnpj,
                "address": generate_address(),
                "income": income,
                "monthly_revenue": monthly_revenue,
                "company_legal_name": legal_name,
                "trade_name": trade_name,
                "company_size": company_size,
                "business_context": business_context,
                "actual_income": actual_income,
                "income_verified": False,
                "credit_score": credit_score,
                "risk_profile": risk_profile,
                "serasim_score": None,
                "serasim_data": None,
                "internal_score": 50,
                "is_bank_client": False,
                "bank_id": None,
                "satisfaction": random.randint(45, 75),
                "demand_type": demand_type,
                "demand_details": demand_details,
                "status": "waiting",
                "patience": initial_mood,
                "session_day": day,
                "session_period": period,
                "personality": personality,
            }
        )

    if db_session is not None and campaign_hits > 0:
        from app.engine.campaigns import register_campaign_generated_clients

        register_campaign_generated_clients(db_session, session.bank_id, campaign_hits)

    return queue


def generate_returning_clients(db_session: Session, game_session: GameSession, day: int, period: str) -> list[dict]:
    from app.engine.campaigns import get_active_campaign_multiplier
    from app.models.client import Account

    loan_product_ids = db_session.scalars(
        select(Product.id).where(
            Product.bank_id == game_session.bank_id,
            Product.is_active.is_(True),
            Product.product_type.in_(LOAN_PRODUCT_TYPES),
        )
    ).all()
    campaign = get_active_campaign_multiplier(db_session, game_session.bank_id)
    existing = db_session.scalars(
        select(Client)
        .where(
            Client.bank_id == game_session.bank_id,
            Client.is_bank_client.is_(True),
        )
        .order_by(func.random())
        .limit(random.randint(1, 2))
    ).all()

    # Guarantee a pre-approved client appears regularly (40% chance per period)
    existing_ids = {c.id for c in existing}
    if random.random() < 0.40:
        pre_q = select(Client).where(
            Client.bank_id == game_session.bank_id,
            Client.is_bank_client.is_(True),
            Client.pre_approved_loans.isnot(None),
        )
        if existing_ids:
            pre_q = pre_q.where(Client.id.notin_(existing_ids))
        pre_approved_client = db_session.scalar(
            pre_q.order_by(func.random()).limit(1)
        )
        if pre_approved_client:
            pa_loans = (pre_approved_client.pre_approved_loans or {}).get("loans", [])
            if pa_loans:
                existing = list(existing) + [pre_approved_client]

    returning = []
    for client in existing:
        # Check if client has accounts with balance (for deposit/withdrawal eligibility)
        account_balance = db_session.scalar(
            select(func.coalesce(func.sum(Account.balance), 0.0)).where(Account.client_id == client.id)
        ) or 0.0

        profile = {
            "income": client.monthly_revenue or client.income,
            "credit_score": client.credit_score,
            "risk_profile": client.risk_profile,
            "economic_scenario": game_session.economic_scenario,
            "person_type": client.person_type,
        }
        demand_type, demand_details = generate_demand(
            profile,
            loan_product_ids=loan_product_ids,
            campaign=campaign,
        )

        # Skip open_account (already a client) and withdrawal if no balance
        max_attempts = 15
        attempts = 0
        while attempts < max_attempts:
            if demand_type == "open_account":
                demand_type, demand_details = generate_demand(
                    profile,
                    loan_product_ids=loan_product_ids,
                    campaign=campaign,
                )
                attempts += 1
                continue
            if demand_type == "withdrawal" and account_balance < 50:
                demand_type, demand_details = generate_demand(
                    profile,
                    loan_product_ids=loan_product_ids,
                    campaign=campaign,
                )
                attempts += 1
                continue
            if demand_type == "invest_cdb" and account_balance < 500:
                demand_type, demand_details = generate_demand(
                    profile,
                    loan_product_ids=loan_product_ids,
                    campaign=campaign,
                )
                attempts += 1
                continue
            break

        # Check if returning client has active credit card — may request limit increase
        active_card = db_session.scalar(
            select(CreditCardAccount).where(
                CreditCardAccount.client_id == client.id,
                CreditCardAccount.status == "active",
            )
        )
        if active_card and random.random() < 0.20:
            # Auto-heal negative credit limits
            if active_card.credit_limit <= 0:
                active_card.credit_limit = round(max(500.0, client.income * 0.5), 2)
            demand_type = "limit_increase"
            desired_pct = random.uniform(0.20, 0.80)
            demand_details = {
                "card_id": active_card.id,
                "current_limit": active_card.credit_limit,
                "desired_increase_pct": round(desired_pct, 2),
                "desired_limit": round(active_card.credit_limit * (1 + desired_pct), 2),
            }

        # Cap withdrawal amount to account balance
        if demand_type == "withdrawal" and account_balance > 0:
            max_withdrawal = account_balance * 0.8
            amount = demand_details.get("amount", 150.0)
            demand_details["amount"] = round(min(amount, max_withdrawal), 2)

        # CDB amount is limited to account balance
        if demand_type == "invest_cdb" and account_balance > 0:
            invest_pct = random.uniform(0.3, 0.85)
            demand_details["amount"] = round(account_balance * invest_pct, 2)

        # Clients with pre-approved loans have 70% chance to come requesting it
        if client.pre_approved_loans and demand_type != "loan_request" and random.random() < 0.70:
            pre_approved_list = client.pre_approved_loans.get("loans", [])
            if pre_approved_list:
                demand_type = "loan_request"
                pa = pre_approved_list[0]
                demand_details = {
                    "amount": pa.get("amount", 0),
                    "term_months": pa.get("term_months", 24),
                    "purpose": "pre_aprovado",
                }
                product_id = pa.get("product_id")
                if product_id:
                    demand_details["product_id"] = product_id

        # Attach pre-approved loan info when client has a loan request and pre-approved offers
        if demand_type == "loan_request" and client.pre_approved_loans:
            pre_approved_list = client.pre_approved_loans.get("loans", [])
            if pre_approved_list:
                pa = pre_approved_list[0]
                demand_details["has_pre_approved"] = True
                demand_details["pre_approved_product_id"] = pa["product_id"]
                demand_details["product_type"] = pa.get("product_type", "personal_loan")
                demand_details["product_name"] = pa.get("product_name", "Emprestimo")
                demand_details["amount"] = pa.get("amount", 0)
                demand_details["term_months"] = pa.get("term_months", 24)
                demand_details["interest_rate"] = pa.get("interest_rate", 0)
                demand_details["monthly_payment"] = pa.get("monthly_payment", 0)

        returning.append(
            {
                "client_id": client.id,
                "demand_type": demand_type,
                "demand_details": demand_details,
                "session_day": day,
                "session_period": period,
                "personality": generate_personality(is_returning=True),
            }
        )

    return returning
