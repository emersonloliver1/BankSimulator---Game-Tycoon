from __future__ import annotations

import random

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.engine.behavioral_scoring import record_payment_outcome
from app.engine.economy import calculate_default_probability
from app.engine.internal_score import adjust_score_for_event
from app.models.bank import Agency, Bank
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import CreditCardAccount, CreditCardInvoice, Loan, LoanPayment, Product
from app.models.policy import BankPolicy


def create_payment_schedule(db: Session, loan: Loan, start_day: int) -> None:
    for installment_number in range(1, loan.term_months + 1):
        db.add(
            LoanPayment(
                loan_id=loan.id,
                installment_number=installment_number,
                amount=loan.monthly_payment,
                status="pending",
                due_day=start_day + installment_number,
            )
        )
    db.flush()


def extend_payment_schedule(db: Session, loan: Loan, extra_installments: int) -> None:
    if extra_installments <= 0:
        return

    pending_payments = sorted((payment for payment in loan.payments if payment.status == "pending"), key=lambda item: item.installment_number)
    for payment in pending_payments:
        payment.amount = loan.monthly_payment

    next_installment = max((payment.installment_number for payment in loan.payments), default=loan.payments_made) + 1
    next_due_day = max((payment.due_day for payment in loan.payments), default=0) + 1

    for index in range(extra_installments):
        db.add(
            LoanPayment(
                loan_id=loan.id,
                installment_number=next_installment + index,
                amount=loan.monthly_payment,
                status="pending",
                due_day=next_due_day + index,
            )
        )
    db.flush()


def process_daily_payments(
    db: Session,
    bank_id: int,
    current_day: int,
    economic_scenario: str,
    selic_rate: float,
) -> dict:
    session_stub = GameSession(bank_id=bank_id, economic_scenario=economic_scenario, selic_rate=selic_rate)
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {
            "paid": 0,
            "missed": 0,
            "defaulted": 0,
            "paid_off": 0,
            "revenue": 0.0,
            "losses": 0.0,
            "late_fee_revenue": 0.0,
        }

    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))
    late_fee_rate = policy.late_fee_rate if policy else 1.0
    late_penalty_pct = policy.late_penalty_pct if policy else 2.0

    due_payments = db.scalars(
        select(LoanPayment)
        .join(Loan, Loan.id == LoanPayment.loan_id)
        .join(Agency, Agency.id == Loan.agency_id)
        .join(Client, Client.id == Loan.client_id)
        .options(
            joinedload(LoanPayment.loan).joinedload(Loan.client),
            joinedload(LoanPayment.loan).joinedload(Loan.product),
        )
        .where(
            Agency.bank_id == bank_id,
            LoanPayment.status.in_(["pending", "missed"]),
            LoanPayment.due_day <= current_day,
            Loan.status.in_(["active", "overdue"]),
        )
        .order_by(LoanPayment.due_day.asc(), LoanPayment.installment_number.asc())
    ).all()

    summary = {
        "paid": 0,
        "missed": 0,
        "defaulted": 0,
        "paid_off": 0,
        "revenue": 0.0,
        "losses": 0.0,
        "late_fee_revenue": 0.0,
    }

    for payment in due_payments:
        loan = payment.loan
        client = loan.client
        previous_status = payment.status
        is_payroll = getattr(loan.product, "product_type", None) == "payroll_loan"
        days_late = current_day - payment.due_day
        if days_late > 0 and not is_payroll:
            daily_rate = late_fee_rate / 100 / 30
            daily_interest = round(payment.amount * daily_rate, 2)
            if previous_status == "pending":
                penalty = round(payment.amount * (late_penalty_pct / 100), 2)
                payment.late_interest_accrued = round(payment.late_interest_accrued + penalty + daily_interest, 2)
            else:
                payment.late_interest_accrued = round(payment.late_interest_accrued + daily_interest, 2)

        if is_payroll:
            paid = True
        else:
            default_prob = calculate_default_probability(client, loan, session_stub, late_fee_rate=late_fee_rate)
            if loan.status == "overdue":
                default_prob = min(0.95, default_prob * 1.5)
            paid = random.random() > default_prob
        if paid:
            payment.status = "late_paid" if previous_status == "missed" or days_late > 0 else "paid"
            payment.paid_day = current_day
            loan.payments_made += 1
            loan.missed_payments = max(0, loan.missed_payments - 1)
            total_payment = round(payment.amount + payment.late_interest_accrued, 2)
            bank.capital = round(bank.capital + total_payment, 2)

            # Debit from client's account (real banking: payment comes from account)
            client_account = db.scalars(
                select(Account).where(Account.client_id == client.id).order_by(Account.balance.desc())
            ).first()
            if client_account is not None:
                debit = min(total_payment, client_account.balance)
                client_account.balance = round(client_account.balance - debit, 2)
            if loan.remaining_balance is not None:
                loan.remaining_balance = round(max(0.0, loan.remaining_balance - payment.amount), 2)
            summary["paid"] += 1
            summary["revenue"] += payment.amount
            summary["late_fee_revenue"] += payment.late_interest_accrued
            adjust_score_for_event(client, "payment_on_time", True)
            record_payment_outcome(client, on_time=True)

            if payment.late_interest_accrued > 0 and client.satisfaction is not None:
                satisfaction_hit = min(15, round(late_fee_rate * 3))
                client.satisfaction = max(0, client.satisfaction - satisfaction_hit)

            if loan.payments_made >= loan.term_months or (loan.remaining_balance is not None and loan.remaining_balance <= 0):
                loan.status = "paid_off"
                summary["paid_off"] += 1
            elif loan.status == "overdue" and loan.missed_payments < 2:
                loan.status = "active"
            continue

        if previous_status == "pending":
            payment.status = "missed"
            loan.missed_payments += 1
            bank.reputation = max(0, bank.reputation - 1)
            summary["missed"] += 1
            adjust_score_for_event(client, "late_payment", False)
            record_payment_outcome(client, on_time=False)

        if loan.missed_payments >= 4:
            loss = loan.remaining_balance or max(0.0, loan.monthly_payment * (loan.term_months - loan.payments_made))
            loan.status = "defaulted"
            bank.valuation = round(bank.valuation - (loss * 0.5), 2)
            bank.reputation = max(0, bank.reputation - 3)
            summary["defaulted"] += 1
            summary["losses"] += loss
            adjust_score_for_event(client, "default", False)
        elif loan.missed_payments >= 2:
            loan.status = "overdue"

    db.flush()
    return {
        **summary,
        "revenue": round(summary["revenue"], 2),
        "losses": round(summary["losses"], 2),
        "late_fee_revenue": round(summary["late_fee_revenue"], 2),
    }


def process_automatic_collection(db: Session, bank_id: int, current_day: int) -> dict:
    bank = db.get(Bank, bank_id)
    if bank is None or not bank.has_collection_dept:
        return {"active": False, "charged": 0, "renegotiated": 0, "written_off": 0, "recovered": 0.0, "cost": 0.0, "opportunities": 0}

    bank.capital = round(bank.capital - bank.collection_dept_cost, 2)
    overdue_loans = (
        db.execute(
            select(Loan)
            .join(Agency, Agency.id == Loan.agency_id)
            .options(joinedload(Loan.client), joinedload(Loan.payments))
            .where(
                Agency.bank_id == bank_id,
                Loan.status.in_(["active", "overdue"]),
                Loan.missed_payments >= 1,
            )
        )
        .unique()
        .scalars()
        .all()
    )

    results = {"active": True, "charged": 0, "renegotiated": 0, "written_off": 0, "recovered": 0.0, "cost": 0.0, "opportunities": 0}
    results["cost"] += bank.collection_dept_cost

    for loan in overdue_loans:
        efficiency = getattr(bank, "collection_company_efficiency", 0.5)
        recovery_chance = (0.3 + (random.random() * 0.3)) * (1.0 + efficiency)
        recovery_chance = min(0.95, recovery_chance)
        oldest_missed = next((payment for payment in loan.payments if payment.status == "missed"), None)

        if loan.missed_payments == 1 and oldest_missed is not None:
            bank.capital = round(bank.capital - 50.0, 2)
            results["cost"] += 50.0
            if random.random() < recovery_chance:
                oldest_missed.status = "late_paid"
                oldest_missed.paid_day = current_day
                loan.payments_made += 1
                loan.missed_payments = 0
                loan.status = "active"
                if loan.remaining_balance is not None:
                    loan.remaining_balance = round(max(0.0, loan.remaining_balance - oldest_missed.amount), 2)
                recovered_total = round(oldest_missed.amount + oldest_missed.late_interest_accrued, 2)
                bank.capital = round(bank.capital + recovered_total, 2)
                results["charged"] += 1
                results["recovered"] += recovered_total
        elif 2 <= loan.missed_payments <= 3:
            results["opportunities"] += 1
        elif loan.missed_payments >= 4:
            remaining = loan.remaining_balance or max(0.0, loan.monthly_payment * (loan.term_months - loan.payments_made))
            bank.valuation = round(bank.valuation - (remaining * 0.3), 2)
            loan.status = "defaulted"
            results["written_off"] += 1

    # --- Card collection ---
    overdue_cards = (
        db.execute(
            select(CreditCardAccount)
            .join(Agency, Agency.id == CreditCardAccount.agency_id)
            .options(
                joinedload(CreditCardAccount.client),
                joinedload(CreditCardAccount.invoices),
            )
            .where(
                Agency.bank_id == bank_id,
                CreditCardAccount.status.in_(["overdue", "blocked"]),
            )
        )
        .unique()
        .scalars()
        .all()
    )

    for card in overdue_cards:
        overdue_invoices = [inv for inv in card.invoices if inv.status == "overdue"]
        if not overdue_invoices:
            continue
        max_missed = max(inv.missed_cycles for inv in overdue_invoices)
        efficiency = getattr(bank, "collection_company_efficiency", 0.5)
        recovery_chance = min(0.95, (0.3 + (random.random() * 0.3)) * (1.0 + efficiency))

        if max_missed <= 2:
            bank.capital = round(bank.capital - 50.0, 2)
            results["cost"] += 50.0
            if random.random() < recovery_chance:
                oldest = min(overdue_invoices, key=lambda i: i.due_day)
                oldest.status = "late_paid"
                oldest.paid_day = current_day
                oldest.paid_amount = round(oldest.amount + oldest.late_interest_accrued, 2)
                card.used_amount = round(max(0.0, card.used_amount - oldest.amount), 2)
                bank.capital = round(bank.capital + oldest.paid_amount, 2)
                remaining_overdue = [i for i in overdue_invoices if i.id != oldest.id and i.status == "overdue"]
                if not remaining_overdue:
                    card.status = "active"
                results["charged"] += 1
                results["recovered"] += oldest.paid_amount
        elif max_missed <= 3:
            results["opportunities"] += 1
        else:
            total_loss = sum(i.amount - i.paid_amount for i in overdue_invoices)
            for inv in overdue_invoices:
                inv.status = "defaulted"
            card.status = "defaulted"
            bank.valuation = round(bank.valuation - (total_loss * 0.3), 2)
            results["written_off"] += 1

    db.flush()
    results["recovered"] = round(results["recovered"], 2)
    results["cost"] = round(results["cost"], 2)
    return results
