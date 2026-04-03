from __future__ import annotations

import random

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.config import settings
from app.engine.internal_score import adjust_score_for_event
from app.engine.provisioning import create_risk_classification
from app.models.bank import Agency, Bank
from app.models.client import Client
from app.models.loan import CreditCardAccount, CreditCardInvoice, Product
from app.models.policy import BankPolicy


CARD_CYCLE_DAYS = settings.days_per_session * 4


def _next_card_due_day(current_day: int) -> int:
    return current_day + CARD_CYCLE_DAYS


def _get_spending_profile(client: Client) -> dict:
    """Return spending-behaviour profile based on personality, score, income and satisfaction."""
    personality = getattr(client, "personality", None)

    if personality is None:
        return {
            "spend_range": (0.08, 0.22),
            "initial_limit_pct": 0.18,
            "initial_income_pct": 0.12,
            "spike_chance": 0.0,
            "spike_multiplier": (1.0, 1.0),
            "payment_penalty": 0.0,
            "mid_cycle_chance": 0.0,
            "mid_cycle_range": (0.0, 0.0),
        }

    profiles = {
        "receptivo": {
            "spend_range": (0.12, 0.30),
            "initial_limit_pct": 0.22,
            "initial_income_pct": 0.15,
            "spike_chance": 0.10,
            "spike_multiplier": (2.0, 4.0),
            "payment_penalty": 0.03,
            "mid_cycle_chance": 0.15,
            "mid_cycle_range": (0.03, 0.10),
        },
        "cauteloso": {
            "spend_range": (0.05, 0.14),
            "initial_limit_pct": 0.10,
            "initial_income_pct": 0.08,
            "spike_chance": 0.02,
            "spike_multiplier": (1.5, 2.5),
            "payment_penalty": -0.05,
            "mid_cycle_chance": 0.03,
            "mid_cycle_range": (0.02, 0.05),
        },
        "impaciente": {
            "spend_range": (0.20, 0.45),
            "initial_limit_pct": 0.35,
            "initial_income_pct": 0.25,
            "spike_chance": 0.20,
            "spike_multiplier": (3.0, 6.0),
            "payment_penalty": 0.10,
            "mid_cycle_chance": 0.30,
            "mid_cycle_range": (0.05, 0.15),
        },
        "desconfiado": {
            "spend_range": (0.06, 0.16),
            "initial_limit_pct": 0.12,
            "initial_income_pct": 0.09,
            "spike_chance": 0.04,
            "spike_multiplier": (1.8, 3.0),
            "payment_penalty": 0.02,
            "mid_cycle_chance": 0.05,
            "mid_cycle_range": (0.02, 0.06),
        },
        "fiel": {
            "spend_range": (0.10, 0.25),
            "initial_limit_pct": 0.20,
            "initial_income_pct": 0.14,
            "spike_chance": 0.07,
            "spike_multiplier": (2.0, 3.5),
            "payment_penalty": -0.08,
            "mid_cycle_chance": 0.10,
            "mid_cycle_range": (0.03, 0.08),
        },
    }

    profile = dict(profiles.get(personality, profiles["receptivo"]))

    # Compulsive profile (rare)
    score = client.serasim_score or client.credit_score or 500
    if personality == "impaciente" and score < 500 and random.random() < 0.35:
        profile["spend_range"] = (0.60, 1.00)
        profile["spike_chance"] = 0.30
        profile["spike_multiplier"] = (1.5, 2.0)
        profile["payment_penalty"] = 0.18
        profile["mid_cycle_chance"] = 0.45
        profile["mid_cycle_range"] = (0.10, 0.25)

    # --- Modifiers (accumulate) ---
    income = getattr(client, "income", 0) or 0
    satisfaction = getattr(client, "satisfaction", 50) or 50
    spend_mult = 1.0

    if income < 3000:
        spend_mult *= 1.2
        profile["spike_chance"] += 0.05
        profile["payment_penalty"] += 0.05
    if income > 8000:
        spend_mult *= 1.15
        profile["spike_chance"] += 0.03
        profile["payment_penalty"] -= 0.03
    if income > 15000:
        spend_mult *= 1.3
        profile["spike_chance"] += 0.08
        profile["payment_penalty"] -= 0.05

    if score < 400:
        profile["payment_penalty"] += 0.10
        profile["mid_cycle_chance"] += 0.10
    elif score <= 600:
        profile["payment_penalty"] += 0.04
    if score > 750:
        profile["payment_penalty"] -= 0.06
        profile["spike_chance"] -= 0.02

    if satisfaction < 30:
        profile["payment_penalty"] += 0.06
    if satisfaction > 70:
        profile["payment_penalty"] -= 0.03

    # Apply spend_range multiplier
    sr = profile["spend_range"]
    profile["spend_range"] = (sr[0] * spend_mult, sr[1] * spend_mult)

    # Clamp
    profile["spike_chance"] = min(profile["spike_chance"], 0.50)
    profile["mid_cycle_chance"] = min(profile["mid_cycle_chance"], 0.60)

    return profile


def _calculate_spending_spike(profile: dict, credit_limit: float, used_amount: float) -> float:
    if random.random() >= profile["spike_chance"]:
        return 0.0
    available = credit_limit - used_amount
    if available <= 0:
        return 0.0
    base = credit_limit * random.uniform(0.15, 0.35)
    mult = random.uniform(*profile["spike_multiplier"])
    return round(min(base * mult, available), 2)


def issue_credit_card(
    db: Session,
    *,
    client: Client,
    product: Product,
    agency_id: int,
    current_day: int,
    credit_limit: float,
    used_amount: float | None = None,
    bank: Bank,
) -> CreditCardAccount:
    # Ensure credit_limit is always positive
    credit_limit = max(500.0, credit_limit)
    # Cap credit_limit at 15% of bank capital (only when capital is positive)
    if bank.capital > 0:
        cap = round(max(500.0, bank.capital * 0.15), 2)
        credit_limit = min(credit_limit, cap)

    card = CreditCardAccount(
        client_id=client.id,
        product_id=product.id,
        agency_id=agency_id,
        credit_limit=round(max(500.0, credit_limit), 2),
        used_amount=round(max(0.0, used_amount or 0.0), 2),
        bill_due_day=_next_card_due_day(current_day),
        status="active",
    )
    db.add(card)
    db.flush()
    create_risk_classification(
        db,
        bank.id,
        card_id=card.id,
        credit_score=client.behavioral_score or client.credit_score,
    )

    if card.used_amount > 0:
        invoice_amount = round(card.used_amount, 2)
    else:
        profile = _get_spending_profile(client)
        base_spend = min(
            card.credit_limit * profile["initial_limit_pct"],
            client.income * profile["initial_income_pct"],
        )
        invoice_amount = round(base_spend * random.uniform(0.85, 1.15), 2)
        spike = _calculate_spending_spike(profile, card.credit_limit, invoice_amount)
        invoice_amount = round(min(invoice_amount + spike, card.credit_limit), 2)
    if card.used_amount == 0.0 and invoice_amount > 0:
        card.used_amount = invoice_amount

    # Deduct the used_amount (initial spend) from bank capital
    bank.capital = round(bank.capital - card.used_amount, 2)

    db.add(
        CreditCardInvoice(
            card_id=card.id,
            cycle_day=current_day,
            due_day=_next_card_due_day(current_day),
            amount=invoice_amount,
            status="pending",
        )
    )
    db.flush()
    return card


def _process_mid_cycle_spending(db: Session, bank_id: int, bank: Bank, current_day: int) -> dict:
    """Extra spending on cards whose bill has not yet come due."""
    cards = db.scalars(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(joinedload(CreditCardAccount.client))
        .where(
            Agency.bank_id == bank_id,
            CreditCardAccount.status == "active",
            CreditCardAccount.bill_due_day > current_day,
        )
    ).all()

    extra_spend_total = 0.0
    cards_affected = 0

    for card in cards:
        client = card.client
        profile = _get_spending_profile(client)

        if random.random() >= profile["mid_cycle_chance"]:
            continue

        # Guard against negative credit limits
        if card.credit_limit <= 0:
            card.credit_limit = max(500.0, card.credit_limit)
            continue
        spend = card.credit_limit * random.uniform(*profile["mid_cycle_range"])
        available = card.credit_limit - card.used_amount
        if available <= 0:
            continue
        spend = min(spend, available)
        spend = round(spend, 2)
        if spend <= 0:
            continue

        card.used_amount = round(min(card.used_amount + spend, card.credit_limit), 2)
        bank.capital = round(bank.capital - spend, 2)

        # Find pending invoice for this card
        pending_invoice = db.scalar(
            select(CreditCardInvoice)
            .where(
                CreditCardInvoice.card_id == card.id,
                CreditCardInvoice.status == "pending",
            )
            .order_by(CreditCardInvoice.due_day.desc())
        )

        if pending_invoice is not None:
            pending_invoice.amount = round(pending_invoice.amount + spend, 2)
        else:
            db.add(
                CreditCardInvoice(
                    card_id=card.id,
                    cycle_day=current_day,
                    due_day=card.bill_due_day,
                    amount=spend,
                    status="pending",
                )
            )

        extra_spend_total += spend
        cards_affected += 1

    db.flush()
    return {"extra_spend": round(extra_spend_total, 2), "cards_affected": cards_affected}


def process_daily_credit_cards(db: Session, bank_id: int, current_day: int) -> dict:
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {
            "paid": 0,
            "overdue": 0,
            "defaulted": 0,
            "revenue": 0.0,
            "losses": 0.0,
            "card_fee_revenue": 0.0,
            "card_late_fee_revenue": 0.0,
        }

    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))
    card_late_fee_rate = policy.card_late_fee_rate if policy else 1.5

    # Auto-heal any cards with negative/zero credit limits
    bad_cards = db.scalars(
        select(CreditCardAccount)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(joinedload(CreditCardAccount.client))
        .where(Agency.bank_id == bank_id, CreditCardAccount.credit_limit <= 0)
    ).all()
    for bc in bad_cards:
        bc.credit_limit = round(max(500.0, bc.client.income * 0.5), 2)

    mid_cycle = _process_mid_cycle_spending(db, bank_id, bank, current_day)

    invoices = db.scalars(
        select(CreditCardInvoice)
        .join(CreditCardAccount, CreditCardAccount.id == CreditCardInvoice.card_id)
        .join(Client, Client.id == CreditCardAccount.client_id)
        .join(Agency, Agency.id == CreditCardAccount.agency_id)
        .options(
            joinedload(CreditCardInvoice.card).joinedload(CreditCardAccount.client),
            joinedload(CreditCardInvoice.card).joinedload(CreditCardAccount.product),
        )
        .where(
            Agency.bank_id == bank_id,
            CreditCardInvoice.status.in_(["pending", "overdue"]),
            CreditCardInvoice.due_day <= current_day,
            CreditCardAccount.status.in_(["active", "overdue", "blocked"]),
        )
        .order_by(CreditCardInvoice.due_day.asc())
    ).all()

    summary = {
        "paid": 0,
        "overdue": 0,
        "defaulted": 0,
        "revenue": 0.0,
        "losses": 0.0,
        "card_fee_revenue": 0.0,
        "card_late_fee_revenue": 0.0,
    }
    for invoice in invoices:
        card = invoice.card
        client = card.client
        profile = _get_spending_profile(client)
        score_factor = (1000 - (client.serasim_score or client.credit_score or 500)) / 1000
        commitment = invoice.amount / max(client.income, 1.0)
        base_prob = 0.08 + (score_factor * 0.45) + (commitment * 0.5) + profile["payment_penalty"]
        probability = min(0.92, max(0.05, base_prob))

        if invoice.status == "overdue":
            probability = min(0.97, probability * 1.25)
            daily_rate = card_late_fee_rate / 100 / 30
            daily_interest = round(invoice.amount * daily_rate, 2)
            invoice.late_interest_accrued = round(invoice.late_interest_accrued + daily_interest, 2)

        if random.random() > probability:
            was_late = invoice.status == "overdue"
            invoice.status = "late_paid" if was_late or invoice.late_interest_accrued > 0 else "paid"
            total_invoice = round(invoice.amount + invoice.late_interest_accrued, 2)
            invoice.paid_amount = total_invoice
            invoice.paid_day = current_day
            card.used_amount = round(max(0.0, card.used_amount - invoice.amount), 2)
            # Ensure credit_limit is never negative (guard against data corruption)
            card.credit_limit = round(max(500.0, card.credit_limit), 2)
            card.bill_due_day = _next_card_due_day(current_day)
            card.status = "active"
            monthly_annual_fee = round((card.product.annual_fee or 0.0) / 12.0, 2)
            total_revenue = round(total_invoice + monthly_annual_fee, 2)
            bank.capital = round(bank.capital + total_revenue, 2)
            summary["paid"] += 1
            summary["revenue"] += total_revenue
            summary["card_fee_revenue"] += monthly_annual_fee
            summary["card_late_fee_revenue"] += invoice.late_interest_accrued
            adjust_score_for_event(client, "payment_on_time", True)

            base_new = max(0.0, card.credit_limit) * random.uniform(*profile["spend_range"])
            spike = _calculate_spending_spike(profile, max(0.0, card.credit_limit), card.used_amount)
            available = max(0.0, card.credit_limit - card.used_amount)
            new_spend = round(min(base_new + spike, available), 2)
            if new_spend > 0:
                card.used_amount = round(min(card.used_amount + new_spend, card.credit_limit), 2)
                bank.capital = round(bank.capital - new_spend, 2)
                db.add(
                    CreditCardInvoice(
                        card_id=card.id,
                        cycle_day=current_day,
                        due_day=_next_card_due_day(current_day),
                        amount=new_spend,
                        status="pending",
                    )
                )
            continue

        invoice.status = "overdue"
        invoice.missed_cycles += 1
        bank.reputation = max(0, bank.reputation - 1)
        summary["overdue"] += 1
        adjust_score_for_event(client, "late_payment", False)
        if invoice.missed_cycles >= 4:
            card.status = "defaulted"
            invoice.status = "defaulted"
            loss = round(max(invoice.amount - invoice.paid_amount, 0.0), 2)
            bank.capital = round(bank.capital - loss, 2)
            bank.valuation = round(bank.valuation - (loss * 0.4), 2)
            bank.reputation = max(0, bank.reputation - 2)
            summary["defaulted"] += 1
            summary["losses"] += loss
            adjust_score_for_event(client, "default", False)
        elif invoice.missed_cycles >= 2:
            card.status = "blocked"
        else:
            card.status = "overdue"

    db.flush()
    summary["revenue"] = round(summary["revenue"], 2)
    summary["losses"] = round(summary["losses"], 2)
    summary["card_fee_revenue"] = round(summary["card_fee_revenue"], 2)
    summary["card_late_fee_revenue"] = round(summary["card_late_fee_revenue"], 2)
    summary["mid_cycle_extra_spend"] = mid_cycle["extra_spend"]
    return summary


def recommend_limit_increase(db: Session, client: Client, card: CreditCardAccount, bank: Bank) -> dict:
    """Analyse whether a credit-limit increase is recommended for *card*."""
    # Auto-heal negative credit limits (fix corrupt data)
    if card.credit_limit <= 0:
        card.credit_limit = round(max(500.0, client.income * 0.5), 2)
        db.flush()

    # Count invoices by status
    invoices = db.scalars(
        select(CreditCardInvoice).where(CreditCardInvoice.card_id == card.id)
    ).all()
    total = len(invoices)
    paid = sum(1 for i in invoices if i.status in ("paid", "late_paid"))
    overdue = sum(1 for i in invoices if i.status == "overdue")
    defaulted = sum(1 for i in invoices if i.status == "defaulted")

    # Payment history
    if total == 0:
        history = "sem_historico"
        history_score = 0.5
    else:
        paid_ratio = paid / total
        if paid_ratio >= 0.9 and defaulted == 0:
            history = "excelente"
            history_score = 1.0
        elif paid_ratio >= 0.7 and defaulted == 0:
            history = "bom"
            history_score = 0.7
        elif paid_ratio >= 0.5:
            history = "regular"
            history_score = 0.4
        else:
            history = "ruim"
            history_score = 0.1

    score = client.serasim_score or client.credit_score or 500
    score_factor = min(1.0, score / 800)
    usage_pct = round((card.used_amount / card.credit_limit * 100) if card.credit_limit > 0 else 0, 1)

    # Calculate adjustment
    adjustment = (
        history_score * 0.4
        + score_factor * 0.3
        + (1 if usage_pct < 80 else 0) * 0.15
        + (min(client.income / 10000, 1.0)) * 0.15
    ) - 0.3
    adjustment = max(-0.20, min(0.50, adjustment))

    recommended = round(card.credit_limit * (1 + adjustment), 2)
    max_safe = round(client.income * 3, 2)
    if bank.capital > 0:
        cap = round(bank.capital * 0.15, 2)
        max_safe = round(min(max_safe, cap), 2)
    recommended = min(recommended, max_safe)

    # Risk level
    if history in ("ruim",) or defaulted > 0:
        risk = "critical"
    elif history == "regular" or overdue > 1:
        risk = "high"
    elif score < 500 or usage_pct > 80:
        risk = "medium"
    else:
        risk = "low"

    reasons: list[str] = []
    if history == "excelente":
        reasons.append("Historico de pagamentos excelente")
    elif history == "ruim":
        reasons.append("Historico de pagamentos ruim - alto risco")
    if score >= 700:
        reasons.append(f"Score de credito alto ({score})")
    elif score < 400:
        reasons.append(f"Score de credito baixo ({score}) - risco elevado")
    if usage_pct > 80:
        reasons.append(f"Utilizacao alta do limite ({usage_pct}%)")
    if defaulted > 0:
        reasons.append(f"{defaulted} fatura(s) inadimplida(s)")
    if not reasons:
        reasons.append("Perfil dentro dos parametros normais")

    # Build invoice history sorted by cycle_day for consumption chart
    invoice_history = sorted(
        [
            {
                "cycle_day": inv.cycle_day,
                "amount": round(inv.amount, 2),
                "status": inv.status,
                "usage_pct": round(inv.amount / card.credit_limit * 100, 1) if card.credit_limit > 0 else 0,
            }
            for inv in invoices
        ],
        key=lambda x: x["cycle_day"],
    )

    return {
        "recommended_limit": recommended,
        "max_safe_limit": max_safe,
        "risk_level": risk,
        "reasons": reasons,
        "current_usage_pct": usage_pct,
        "payment_history": history,
        "current_limit": card.credit_limit,
        "invoices_total": total,
        "invoices_paid": paid,
        "invoices_overdue": overdue,
        "invoices_defaulted": defaulted,
        "invoice_history": invoice_history,
    }
