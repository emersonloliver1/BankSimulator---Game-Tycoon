"""Engine module for the Prestige system — sell bank and restart with permanent bonuses."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.shareholders import get_bank_valuation
from app.models.game import GameSession
from app.models.prestige import PrestigeHistory, PrestigeProfile


PRESTIGE_PERKS = {
    1: [
        {"id": "capital_10", "name": "+10% Capital Inicial", "description": "Comece com 10% a mais de capital", "effect": {"initial_capital_bonus": 0.10}},
        {"id": "reputation_5", "name": "+5 Reputação Inicial", "description": "Comece com 5 pontos extras de reputação", "effect": {"initial_reputation_bonus": 5}},
    ],
    2: [
        {"id": "salary_discount", "name": "-10% Custo Funcionários", "description": "Salários 10% menores", "effect": {"salary_discount": 0.10}},
        {"id": "extra_teller", "name": "+1 Guichê Inicial", "description": "Comece com 4 guichês ao invés de 3", "effect": {"extra_tellers": 1}},
    ],
    3: [
        {"id": "commission_15", "name": "+15% Comissão", "description": "Comissões de produtos 15% maiores", "effect": {"commission_bonus": 0.15}},
        {"id": "client_score_50", "name": "Clientes +50 Score", "description": "Clientes chegam com score 50 pontos maior", "effect": {"client_score_bonus": 50}},
    ],
    4: [
        {"id": "interbank_discount", "name": "-20% Taxa Interbancária", "description": "Empréstimos interbancários 20% mais baratos", "effect": {"interbank_discount": 0.20}},
        {"id": "exclusive_products", "name": "Produtos Exclusivos", "description": "Acesso a produtos premium desde o início", "effect": {"unlock_premium_products": True}},
    ],
    5: [
        {"id": "magnata_mode", "name": "Modo Magnata", "description": "Comece como Gerente com 2 agências", "effect": {"start_role": "manager", "start_agencies": 2}},
        {"id": "vip_clients", "name": "Clientes VIP", "description": "20% dos clientes são alta renda (>R$15k)", "effect": {"vip_client_chance": 0.20}},
    ],
}


def get_or_create_profile(db: Session, user_id: int) -> PrestigeProfile:
    """Get or create a prestige profile for a user."""
    profile = db.scalar(
        select(PrestigeProfile).where(PrestigeProfile.user_id == user_id)
    )
    if profile is None:
        profile = PrestigeProfile(user_id=user_id)
        db.add(profile)
        db.flush()
    return profile


def calculate_prestige_value(db: Session, session: GameSession) -> dict:
    """Calculate prestige points and value for selling the bank."""
    valuation = get_bank_valuation(db, session)
    bank = session.bank

    # Points calculation
    valuation_points = int(valuation["total"] / 100_000)  # 1 point per R$100k
    reputation_points = bank.reputation * 5
    weeks_bonus = session.week_number * 10

    # Goals completed bonus
    from app.models.game import WeeklyGoal
    completed_goals = db.scalar(
        select(func.count(WeeklyGoal.id)).where(
            WeeklyGoal.game_session_id == session.id,
            WeeklyGoal.is_completed.is_(True),
        )
    ) or 0
    goals_points = completed_goals * 15

    # Market position bonus
    from app.models.competitor import CompetitorBank
    competitors = db.scalars(
        select(CompetitorBank).where(
            CompetitorBank.game_session_id == session.id,
            CompetitorBank.is_active.is_(True),
        )
    ).all()
    comp_share_sum = sum(c.market_share for c in competitors)
    player_share = max(0, 100 - comp_share_sum)
    market_points = int(player_share * 3)

    # IPO bonus
    ipo_bonus = 200 if bank.is_public else 0

    total_points = valuation_points + reputation_points + weeks_bonus + goals_points + market_points + ipo_bonus

    return {
        "total_points": total_points,
        "valuation": valuation["total"],
        "breakdown": {
            "valuation_points": valuation_points,
            "reputation_points": reputation_points,
            "weeks_bonus": weeks_bonus,
            "goals_points": goals_points,
            "market_points": market_points,
            "ipo_bonus": ipo_bonus,
        },
    }


# Need this import for calculate_prestige_value
from sqlalchemy import func


def get_available_perks(prestige_level: int) -> list[dict]:
    """Get perks available for the next prestige level."""
    next_level = prestige_level + 1
    if next_level not in PRESTIGE_PERKS:
        return []
    return PRESTIGE_PERKS[next_level]


def get_all_active_perks(profile: PrestigeProfile) -> list[dict]:
    """Get all perks the user has unlocked across all prestige levels."""
    unlocked = profile.unlocked_perks or []
    active = []
    for level, perks in PRESTIGE_PERKS.items():
        if level > profile.prestige_level:
            break
        for perk in perks:
            if perk["id"] in unlocked:
                active.append({**perk, "level": level})
    return active


def execute_prestige(
    db: Session,
    user_id: int,
    session: GameSession,
    chosen_perk_id: str,
) -> dict:
    """Execute prestige: sell the bank, record history, increment level, apply perk."""
    profile = get_or_create_profile(db, user_id)
    prestige_data = calculate_prestige_value(db, session)

    # Validate perk choice
    available = get_available_perks(profile.prestige_level)
    chosen_perk = next((p for p in available if p["id"] == chosen_perk_id), None)
    if chosen_perk is None and available:
        chosen_perk = available[0]  # Default to first perk

    # Record history
    history = PrestigeHistory(
        user_id=user_id,
        prestige_level=profile.prestige_level + 1,
        bank_name=session.bank.name,
        final_valuation=prestige_data["valuation"],
        final_reputation=session.bank.reputation,
        weeks_played=session.week_number,
        points_earned=prestige_data["total_points"],
        perks_chosen={"perk_id": chosen_perk["id"], "perk_name": chosen_perk["name"]} if chosen_perk else None,
    )
    db.add(history)

    # Update profile
    profile.prestige_level += 1
    profile.total_banks_sold += 1
    profile.total_value_sold = round(profile.total_value_sold + prestige_data["valuation"], 2)
    profile.prestige_points += prestige_data["total_points"]

    unlocked = list(profile.unlocked_perks or [])
    if chosen_perk:
        unlocked.append(chosen_perk["id"])
    profile.unlocked_perks = unlocked

    # Aggregate permanent bonuses
    bonuses = {}
    for perk_id in unlocked:
        for _level, perks in PRESTIGE_PERKS.items():
            for perk in perks:
                if perk["id"] == perk_id:
                    for key, value in perk["effect"].items():
                        if isinstance(value, (int, float)):
                            bonuses[key] = bonuses.get(key, 0) + value
                        else:
                            bonuses[key] = value
    profile.permanent_bonuses = bonuses

    # End the game session
    session.status = "completed"

    db.flush()

    return {
        "new_level": profile.prestige_level,
        "points_earned": prestige_data["total_points"],
        "total_points": profile.prestige_points,
        "perk_chosen": chosen_perk,
        "all_bonuses": bonuses,
        "valuation_sold": prestige_data["valuation"],
    }


def apply_prestige_bonuses(profile: PrestigeProfile | None) -> dict:
    """Get bonuses to apply when creating a new session. Returns modifier dict."""
    if profile is None or not profile.permanent_bonuses:
        return {}
    return dict(profile.permanent_bonuses)


def get_prestige_profile_data(db: Session, user_id: int) -> dict:
    """Get full prestige profile data for display."""
    profile = get_or_create_profile(db, user_id)
    active_perks = get_all_active_perks(profile)
    available_perks = get_available_perks(profile.prestige_level)

    history = db.scalars(
        select(PrestigeHistory)
        .where(PrestigeHistory.user_id == user_id)
        .order_by(PrestigeHistory.sold_at.desc())
    ).all()

    return {
        "level": profile.prestige_level,
        "total_banks_sold": profile.total_banks_sold,
        "total_value_sold": profile.total_value_sold,
        "prestige_points": profile.prestige_points,
        "active_perks": active_perks,
        "available_perks": available_perks,
        "bonuses": profile.permanent_bonuses or {},
        "history": [
            {
                "id": h.id,
                "level": h.prestige_level,
                "bank_name": h.bank_name,
                "valuation": h.final_valuation,
                "reputation": h.final_reputation,
                "weeks_played": h.weeks_played,
                "points": h.points_earned,
                "perk": h.perks_chosen,
                "sold_at": h.sold_at.isoformat() if h.sold_at else None,
            }
            for h in history
        ],
    }
