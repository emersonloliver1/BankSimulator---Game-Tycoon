"""Engine module for AI competitor banks and market simulation."""

from __future__ import annotations

import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.client import Client
from app.models.competitor import CompetitorBank, MarketEvent
from app.models.game import GameSession
from app.models.loan import Loan, Product


COMPETITOR_TEMPLATES = [
    {
        "name": "Banco Horizonte",
        "brand_color": "#1E40AF",
        "strategy": "balanced",
        "capital": 900_000,
        "reputation": 50,
        "base_loan_rate": 22.0,
        "base_card_fee": 14.0,
        "selic_sensitivity": 0.5,
        "risk_appetite": 0.5,
    },
    {
        "name": "Banco Atlântico",
        "brand_color": "#059669",
        "strategy": "conservative",
        "capital": 1_200_000,
        "reputation": 60,
        "base_loan_rate": 18.0,
        "base_card_fee": 18.0,
        "selic_sensitivity": 0.3,
        "risk_appetite": 0.3,
    },
    {
        "name": "FinBank Digital",
        "brand_color": "#7C3AED",
        "strategy": "aggressive",
        "capital": 600_000,
        "reputation": 40,
        "base_loan_rate": 28.0,
        "base_card_fee": 8.0,
        "selic_sensitivity": 0.7,
        "risk_appetite": 0.8,
    },
    {
        "name": "Banco Nacional",
        "brand_color": "#DC2626",
        "strategy": "conservative",
        "capital": 1_500_000,
        "reputation": 65,
        "base_loan_rate": 16.0,
        "base_card_fee": 20.0,
        "selic_sensitivity": 0.4,
        "risk_appetite": 0.25,
    },
    {
        "name": "CréditoYa",
        "brand_color": "#F59E0B",
        "strategy": "aggressive",
        "capital": 500_000,
        "reputation": 35,
        "base_loan_rate": 32.0,
        "base_card_fee": 5.0,
        "selic_sensitivity": 0.8,
        "risk_appetite": 0.9,
    },
]

MARKET_EVENT_TEMPLATES = [
    {
        "event_type": "rate_war",
        "title": "{bank} inicia guerra de taxas!",
        "description": "{bank} reduziu suas taxas de empréstimo em {pct}%. Clientes estão migrando.",
        "effect": {"loan_rate_change": -3.0, "reputation_change": 5, "client_steal_chance": 0.15},
    },
    {
        "event_type": "scandal",
        "title": "Escândalo no {bank}!",
        "description": "Investigação revela irregularidades no {bank}. Clientes buscam alternativas.",
        "effect": {"reputation_change": -20, "client_loss_chance": 0.25},
    },
    {
        "event_type": "merger",
        "title": "{bank} anuncia fusão!",
        "description": "{bank} se fundiu com outro banco regional, aumentando sua presença no mercado.",
        "effect": {"capital_change": 0.3, "market_share_boost": 5.0},
    },
    {
        "event_type": "expansion",
        "title": "{bank} abre novas agências",
        "description": "{bank} inaugurou 3 novas agências na região, ampliando atendimento.",
        "effect": {"total_clients_change": 50, "reputation_change": 8},
    },
    {
        "event_type": "new_product",
        "title": "{bank} lança produto inovador",
        "description": "{bank} lançou um novo produto digital que está atraindo jovens clientes.",
        "effect": {"total_clients_change": 30, "reputation_change": 5},
    },
]


def seed_competitors(db: Session, session: GameSession) -> list[CompetitorBank]:
    """Create 3-5 AI competitor banks for a game session."""
    count = random.randint(3, 5)
    templates = random.sample(COMPETITOR_TEMPLATES, k=min(count, len(COMPETITOR_TEMPLATES)))

    competitors = []
    for tmpl in templates:
        # Add some randomness to initial values
        competitor = CompetitorBank(
            game_session_id=session.id,
            name=tmpl["name"],
            brand_color=tmpl["brand_color"],
            strategy=tmpl["strategy"],
            capital=round(tmpl["capital"] * random.uniform(0.8, 1.2), 2),
            reputation=tmpl["reputation"] + random.randint(-5, 5),
            base_loan_rate=round(tmpl["base_loan_rate"] * random.uniform(0.9, 1.1), 2),
            base_card_fee=round(tmpl["base_card_fee"] * random.uniform(0.9, 1.1), 2),
            selic_sensitivity=tmpl["selic_sensitivity"],
            risk_appetite=tmpl["risk_appetite"],
            total_clients=random.randint(80, 300),
            total_loans=random.randint(20, 80),
            founded_week=1,
        )
        competitors.append(competitor)
        db.add(competitor)

    db.flush()
    _recalculate_market_share(db, session)
    return competitors


def _recalculate_market_share(db: Session, session: GameSession) -> None:
    """Recalculate market share for all banks including the player."""
    competitors = db.scalars(
        select(CompetitorBank).where(
            CompetitorBank.game_session_id == session.id,
            CompetitorBank.is_active.is_(True),
        )
    ).all()

    bank = db.get(Bank, session.bank_id)
    if bank is None:
        return

    player_clients = db.scalar(
        select(func.count(Client.id)).where(
            Client.bank_id == bank.id,
            Client.is_bank_client.is_(True),
        )
    ) or 0

    # Score = reputation * 2 + clients + capital/10000
    player_score = bank.reputation * 2 + player_clients + bank.capital / 10_000
    total_score = player_score

    comp_scores = []
    for comp in competitors:
        score = comp.reputation * 2 + comp.total_clients + comp.capital / 10_000
        comp_scores.append((comp, score))
        total_score += score

    if total_score <= 0:
        return

    # Distribute market share proportionally
    for comp, score in comp_scores:
        comp.market_share = round(score / total_score * 100, 2)

    # Player's share is implicit (100 - sum of competitors)


def simulate_competitor_turn(db: Session, session: GameSession) -> dict:
    """Simulate one week of competitor activity. Called at end of each week."""
    competitors = db.scalars(
        select(CompetitorBank).where(
            CompetitorBank.game_session_id == session.id,
            CompetitorBank.is_active.is_(True),
        )
    ).all()

    # Auto-seed competitors if none exist (e.g. session created before competitor system)
    if not competitors:
        seed_competitors(db, session)
        db.flush()
        competitors = db.scalars(
            select(CompetitorBank).where(
                CompetitorBank.game_session_id == session.id,
                CompetitorBank.is_active.is_(True),
            )
        ).all()

    events_generated = []
    clients_stolen = 0
    clients_gained = 0

    for comp in competitors:
        # 1. Adjust rates based on economy and strategy
        selic_effect = (session.selic_rate - 13.75) * comp.selic_sensitivity
        if comp.strategy == "aggressive":
            comp.base_loan_rate = round(max(12, comp.base_loan_rate + selic_effect * 0.8 + random.uniform(-2, 1)), 2)
            comp.base_card_fee = round(max(0, comp.base_card_fee + random.uniform(-3, 1)), 2)
        elif comp.strategy == "conservative":
            comp.base_loan_rate = round(max(10, comp.base_loan_rate + selic_effect * 0.4 + random.uniform(-1, 1)), 2)
            comp.base_card_fee = round(max(5, comp.base_card_fee + random.uniform(-1, 2)), 2)
        else:
            comp.base_loan_rate = round(max(11, comp.base_loan_rate + selic_effect * 0.6 + random.uniform(-1.5, 1.5)), 2)
            comp.base_card_fee = round(max(3, comp.base_card_fee + random.uniform(-2, 2)), 2)

        # 2. Organic growth/decline based on reputation and economy
        scenario_factor = {"stable": 1.0, "growth": 1.3, "recession": 0.7, "crisis": 0.4}[session.economic_scenario]
        growth = int(random.uniform(-5, 15) * scenario_factor * (comp.reputation / 50))
        comp.total_clients = max(10, comp.total_clients + growth)
        comp.total_loans = max(5, comp.total_loans + int(growth * 0.3))

        # 3. Capital changes
        weekly_revenue = comp.total_loans * comp.base_loan_rate * 10 + comp.total_clients * 5
        weekly_cost = comp.total_clients * 3 + comp.total_loans * 50
        comp.capital = round(comp.capital + (weekly_revenue - weekly_cost) * scenario_factor, 2)

        # 4. Reputation drift
        if comp.strategy == "aggressive" and comp.risk_appetite > 0.7:
            comp.reputation = max(10, min(95, comp.reputation + random.randint(-3, 2)))
        else:
            comp.reputation = max(10, min(95, comp.reputation + random.randint(-1, 3)))

        # 5. Try to steal player clients (if competitor has better rates)
        bank = db.get(Bank, session.bank_id)
        if bank and comp.reputation > bank.reputation and comp.base_loan_rate < 20:
            steal_chance = 0.05 * (comp.reputation - bank.reputation) / 100
            if random.random() < steal_chance:
                stolen = random.randint(1, 3)
                clients_stolen += stolen
                comp.total_clients += stolen

    # 6. Generate market event (15% chance per week)
    if random.random() < 0.15 and competitors:
        source = random.choice(competitors)
        template = random.choice(MARKET_EVENT_TEMPLATES)
        pct = random.randint(5, 15)

        event = MarketEvent(
            game_session_id=session.id,
            week=session.week_number,
            event_type=template["event_type"],
            source_bank_id=source.id,
            title=template["title"].format(bank=source.name, pct=pct),
            description=template["description"].format(bank=source.name, pct=pct),
            effect=template["effect"],
        )
        db.add(event)

        # Apply event effects to source bank
        effect = template["effect"]
        if "reputation_change" in effect:
            source.reputation = max(5, min(95, source.reputation + effect["reputation_change"]))
        if "capital_change" in effect:
            source.capital = round(source.capital * (1 + effect["capital_change"]), 2)
        if "total_clients_change" in effect:
            source.total_clients = max(10, source.total_clients + effect["total_clients_change"])
        if "loan_rate_change" in effect:
            source.base_loan_rate = round(max(8, source.base_loan_rate + effect["loan_rate_change"]), 2)

        events_generated.append({
            "title": event.title,
            "event_type": event.event_type,
            "source_bank": source.name,
        })

    _recalculate_market_share(db, session)

    return {
        "events": events_generated,
        "clients_stolen": clients_stolen,
        "clients_gained": clients_gained,
    }


def get_market_ranking(db: Session, session: GameSession) -> dict:
    """Get the full market ranking including player and competitors."""
    bank = db.get(Bank, session.bank_id)
    if bank is None:
        return {"ranking": [], "player_position": 1, "total_banks": 0}

    competitors = db.scalars(
        select(CompetitorBank).where(
            CompetitorBank.game_session_id == session.id,
            CompetitorBank.is_active.is_(True),
        )
    ).all()

    # Auto-seed competitors if none exist (e.g. session created before competitor system)
    if not competitors:
        seed_competitors(db, session)
        db.flush()
        competitors = db.scalars(
            select(CompetitorBank).where(
                CompetitorBank.game_session_id == session.id,
                CompetitorBank.is_active.is_(True),
            )
        ).all()

    player_clients = db.scalar(
        select(func.count(Client.id)).where(
            Client.bank_id == bank.id,
            Client.is_bank_client.is_(True),
        )
    ) or 0

    player_loans = db.scalar(
        select(func.count(Loan.id)).join(Client).where(
            Client.bank_id == bank.id,
            Loan.status.in_(["active", "overdue"]),
        )
    ) or 0

    competitor_share_sum = sum(c.market_share for c in competitors)
    player_share = round(100 - competitor_share_sum, 2)

    entries = [
        {
            "id": 0,
            "name": bank.name,
            "is_player": True,
            "capital": bank.capital,
            "reputation": bank.reputation,
            "market_share": max(0, player_share),
            "total_clients": player_clients,
            "total_loans": player_loans,
            "base_loan_rate": None,
            "strategy": None,
            "brand_color": "#3B82F6",
        }
    ]

    for comp in competitors:
        entries.append({
            "id": comp.id,
            "name": comp.name,
            "is_player": False,
            "capital": comp.capital,
            "reputation": comp.reputation,
            "market_share": comp.market_share,
            "total_clients": comp.total_clients,
            "total_loans": comp.total_loans,
            "base_loan_rate": comp.base_loan_rate,
            "strategy": comp.strategy,
            "brand_color": comp.brand_color,
        })

    entries.sort(key=lambda e: e["market_share"], reverse=True)

    player_position = next((i + 1 for i, e in enumerate(entries) if e["is_player"]), 1)

    return {
        "ranking": entries,
        "player_position": player_position,
        "total_banks": len(entries),
    }


def get_market_rates(db: Session, session: GameSession) -> dict:
    """Retorna taxas mensais de mercado com base nos concorrentes reais."""
    competitors = db.scalars(
        select(CompetitorBank).where(
            CompetitorBank.game_session_id == session.id,
            CompetitorBank.is_active.is_(True),
        )
    ).all()

    if not competitors:
        seed_competitors(db, session)
        db.flush()
        competitors = db.scalars(
            select(CompetitorBank).where(
                CompetitorBank.game_session_id == session.id,
                CompetitorBank.is_active.is_(True),
            )
        ).all()

    competitor_rates = [max(0.0, float(comp.base_loan_rate or 0.0) / 12.0) for comp in competitors]
    weighted_numerator = sum((float(comp.base_loan_rate or 0.0) / 12.0) * float(comp.market_share or 0.0) for comp in competitors)
    total_weight = sum(float(comp.market_share or 0.0) for comp in competitors)
    if total_weight > 0:
        average_rate = weighted_numerator / total_weight
    elif competitor_rates:
        average_rate = sum(competitor_rates) / len(competitor_rates)
    else:
        average_rate = max(0.0, float(session.selic_rate or 0.0) / 12.0)

    min_rate = min(competitor_rates) if competitor_rates else average_rate
    max_rate = max(competitor_rates) if competitor_rates else average_rate

    player_loan_products = db.scalars(
        select(Product).where(
            Product.bank_id == session.bank_id,
            Product.is_active.is_(True),
            Product.product_type.in_(["personal_loan", "payroll_loan"]),
        )
    ).all()
    if player_loan_products:
        player_monthly_rate = min(float(product.interest_rate or 0.0) / 12.0 for product in player_loan_products)
    else:
        player_monthly_rate = average_rate

    margin = 0.3
    if player_monthly_rate < average_rate - margin:
        player_position = "below_market"
    elif player_monthly_rate > average_rate + margin:
        player_position = "above_market"
    else:
        player_position = "at_market"

    ranked_competitors = sorted(competitors, key=lambda comp: float(comp.base_loan_rate or 0.0) / 12.0)
    competitors_preview = [
        {
            "name": comp.name,
            "rate": round(float(comp.base_loan_rate or 0.0) / 12.0, 2),
            "reputation": int(comp.reputation or 0),
        }
        for comp in ranked_competitors[:3]
    ]

    return {
        "average_rate": round(average_rate, 2),
        "min_rate": round(min_rate, 2),
        "max_rate": round(max_rate, 2),
        "player_position": player_position,
        "competitors": competitors_preview,
    }


def get_market_events(db: Session, session_id: int, limit: int = 20) -> list[dict]:
    """Get recent market events."""
    events = db.scalars(
        select(MarketEvent)
        .where(MarketEvent.game_session_id == session_id)
        .order_by(MarketEvent.created_at.desc())
        .limit(limit)
    ).all()

    return [
        {
            "id": e.id,
            "week": e.week,
            "event_type": e.event_type,
            "title": e.title,
            "description": e.description,
            "effect": e.effect,
        }
        for e in events
    ]
