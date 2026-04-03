from __future__ import annotations

import random

from sqlalchemy.orm import Session

from app.engine.loan_payments import extend_payment_schedule
from app.models.bank import Bank
from app.models.loan import CreditCardAccount, CreditCardInvoice, Loan, LoanPayment


def charge_client(db: Session, loan: Loan, bank: Bank, current_day: int) -> dict:
    cost = 50 + random.randint(0, 150)
    bank.capital = round(bank.capital - cost, 2)

    recovery_chance = 0.3 + ((loan.client.satisfaction or 50) / 200)
    if loan.missed_payments <= 2:
        recovery_chance += 0.2

    missed_payment = next((payment for payment in loan.payments if payment.status == "missed"), None)
    recovered_amount = loan.monthly_payment if missed_payment is None else missed_payment.amount

    if random.random() < recovery_chance:
        if missed_payment is None:
            missed_payment = LoanPayment(
                loan_id=loan.id,
                installment_number=loan.payments_made + 1,
                amount=loan.monthly_payment,
                status="late_paid",
                due_day=current_day,
                paid_day=current_day,
            )
            db.add(missed_payment)
        else:
            missed_payment.status = "late_paid"
            missed_payment.paid_day = current_day

        bank.capital = round(bank.capital + recovered_amount, 2)
        loan.payments_made += 1
        loan.missed_payments = max(0, loan.missed_payments - 1)
        if loan.remaining_balance is not None:
            loan.remaining_balance = round(max(0.0, loan.remaining_balance - recovered_amount), 2)
        if loan.missed_payments < 2:
            loan.status = "active"
        db.flush()
        return {
            "success": True,
            "message": f"Cliente pagou {recovered_amount:.2f} apos cobranca",
            "recovered_amount": round(recovered_amount, 2),
        }

    db.flush()
    return {"success": False, "message": "Cliente nao respondeu a cobranca", "recovered_amount": 0.0}


def renegotiate_loan(db: Session, loan: Loan, bank: Bank) -> dict:
    bank.capital = round(bank.capital - 100.0, 2)
    loan.term_months += 12
    loan.monthly_payment = round(loan.monthly_payment * 0.75, 2)
    loan.missed_payments = 0
    loan.status = "active"
    extend_payment_schedule(db, loan, 12)
    db.flush()
    return {
        "success": True,
        "message": f"Divida renegociada. Nova parcela: R${loan.monthly_payment:.2f}, prazo +12 meses",
        "new_terms": {"monthly_payment": loan.monthly_payment, "term_months": loan.term_months},
    }


def writeoff_loan(db: Session, loan: Loan, bank: Bank) -> dict:
    remaining = loan.remaining_balance or max(0.0, loan.monthly_payment * (loan.term_months - loan.payments_made))
    bank.valuation = round(bank.valuation - (remaining * 0.5), 2)
    bank.reputation = max(0, bank.reputation - 5)
    loan.status = "defaulted"
    db.flush()
    return {
        "success": True,
        "message": f"Emprestimo dado como prejuizo. Perda: R${remaining:.2f}",
        "recovered_amount": 0.0,
    }


# --------------- Card collection ---------------


def charge_card_client(db: Session, card: CreditCardAccount, bank: Bank, current_day: int) -> dict:
    cost = 50 + random.randint(0, 100)
    bank.capital = round(bank.capital - cost, 2)

    recovery_chance = 0.35 + ((card.client.satisfaction or 50) / 250)
    overdue_invoices = sorted(
        [inv for inv in card.invoices if inv.status == "overdue"],
        key=lambda i: i.due_day,
    )
    if not overdue_invoices:
        db.flush()
        return {"success": False, "message": "Nenhuma fatura em atraso", "recovered_amount": 0.0}

    oldest = overdue_invoices[0]
    recovered = round(oldest.amount + oldest.late_interest_accrued, 2)

    if random.random() < recovery_chance:
        oldest.status = "late_paid"
        oldest.paid_day = current_day
        oldest.paid_amount = recovered
        card.used_amount = round(max(0.0, card.used_amount - oldest.amount), 2)
        bank.capital = round(bank.capital + recovered, 2)
        remaining_overdue = [inv for inv in overdue_invoices if inv.id != oldest.id]
        if not remaining_overdue:
            card.status = "active"
        elif max(inv.missed_cycles for inv in remaining_overdue) < 2:
            card.status = "overdue"
        db.flush()
        return {
            "success": True,
            "message": f"Cliente pagou fatura de R${recovered:.2f} apos cobranca",
            "recovered_amount": recovered,
        }

    db.flush()
    return {"success": False, "message": "Cliente nao respondeu a cobranca do cartao", "recovered_amount": 0.0}


def renegotiate_card(db: Session, card: CreditCardAccount, bank: Bank, current_day: int) -> dict:
    bank.capital = round(bank.capital - 100.0, 2)

    overdue_invoices = [inv for inv in card.invoices if inv.status == "overdue"]
    if not overdue_invoices:
        db.flush()
        return {"success": False, "message": "Nenhuma fatura em atraso para renegociar", "recovered_amount": 0.0}

    total_debt = round(sum(inv.amount + inv.late_interest_accrued for inv in overdue_invoices), 2)
    for inv in overdue_invoices:
        inv.status = "late_paid"
        inv.paid_amount = 0.0
        inv.missed_cycles = 0

    installment = round(total_debt / 3, 2)
    for offset in range(1, 4):
        db.add(
            CreditCardInvoice(
                card_id=card.id,
                cycle_day=current_day,
                due_day=current_day + offset,
                amount=installment,
                status="pending",
            )
        )

    card.status = "overdue"
    db.flush()
    return {
        "success": True,
        "message": f"Divida de R${total_debt:.2f} parcelada em 3x de R${installment:.2f}",
        "new_terms": {"installments": 3, "installment_amount": installment, "total_debt": total_debt},
    }


def writeoff_card(db: Session, card: CreditCardAccount, bank: Bank) -> dict:
    unpaid = [inv for inv in card.invoices if inv.status in ("overdue", "pending")]
    total_loss = round(sum(inv.amount - inv.paid_amount for inv in unpaid), 2)
    for inv in unpaid:
        inv.status = "defaulted"
    card.status = "defaulted"
    bank.valuation = round(bank.valuation - (total_loss * 0.4), 2)
    bank.reputation = max(0, bank.reputation - 3)
    db.flush()
    return {
        "success": True,
        "message": f"Cartao dado como prejuizo. Perda: R${total_loss:.2f}",
        "recovered_amount": 0.0,
    }
