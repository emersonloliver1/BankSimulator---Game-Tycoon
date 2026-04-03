from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bank import Bank
from app.models.interbank import InterbankLoan


def _get_exposure_base(bank: Bank, valuation: float | None = None) -> float:
    return round(max(float(bank.capital or 0.0), float(valuation or 0.0), 0.0), 2)


def _get_max_exposure(bank: Bank, valuation: float | None = None) -> float:
    return round(_get_exposure_base(bank, valuation) * float(bank.interbank_exposure_limit or 0.25), 2)


def _get_current_exposure(loans: list[InterbankLoan]) -> float:
    return round(sum(loan.remaining_amount for loan in loans if loan.status == "active"), 2)


def process_daily_interbank(db: Session, bank_id: int, selic_rate: float, current_day: int, week_number: int) -> dict:
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"overnight_interest": 0.0, "manual_payments": 0.0, "new_overnight": 0.0}

    active_loans = db.scalars(
        select(InterbankLoan).where(
            InterbankLoan.bank_id == bank_id,
            InterbankLoan.status == "active",
        )
    ).all()

    overnight_interest_total = 0.0
    manual_payments_total = 0.0
    cdi_rate = round(max(selic_rate - 0.10, 0.0), 2)

    for loan in active_loans:
        if loan.loan_type == "overnight":
            annual_rate = float(loan.cdi_rate or cdi_rate) + float(loan.spread or 0.0)
            daily_rate = annual_rate / 100.0 / 252
            interest = round(loan.remaining_amount * daily_rate, 2)
            loan.remaining_amount = round(loan.remaining_amount + interest, 2)
            loan.total_interest_paid = round(loan.total_interest_paid + interest, 2)
            loan.interest_rate = round(annual_rate, 2)
            overnight_interest_total += interest

    for loan in active_loans:
        if loan.loan_type == "manual" and loan.days_remaining > 0:
            payment = min(loan.daily_payment, loan.remaining_amount)
            daily_rate = loan.interest_rate / 100.0 / 252
            interest_portion = round(loan.remaining_amount * daily_rate, 2)
            principal_portion = round(payment - interest_portion, 2)
            if principal_portion < 0:
                principal_portion = 0.0
                interest_portion = payment

            loan.remaining_amount = round(loan.remaining_amount - principal_portion, 2)
            loan.total_interest_paid = round(loan.total_interest_paid + interest_portion, 2)
            loan.days_remaining -= 1
            bank.capital = round(bank.capital - payment, 2)
            manual_payments_total += payment

            if loan.remaining_amount <= 0 or loan.days_remaining <= 0:
                loan.remaining_amount = 0.0
                loan.status = "paid_off"

    for loan in active_loans:
        if loan.loan_type == "overnight" and loan.status == "active" and bank.capital > 0:
            payoff = min(bank.capital, loan.remaining_amount)
            bank.capital = round(bank.capital - payoff, 2)
            loan.remaining_amount = round(loan.remaining_amount - payoff, 2)
            if loan.remaining_amount <= 0:
                loan.remaining_amount = 0.0
                loan.status = "paid_off"

    new_overnight = 0.0
    if bank.capital < 0:
        requested_amount = round(abs(bank.capital), 2)
        current_exposure = _get_current_exposure(active_loans)
        max_exposure = _get_max_exposure(bank)

        # Overnight always covers negative capital (mandatory — BC doesn't allow negative)
        # If over exposure limit, apply penalty spread instead of blocking
        base_spread = 2.0
        if current_exposure + requested_amount > max_exposure:
            # Over-limit: emergency borrowing at punitive rate (spread 5-8%)
            over_ratio = (current_exposure + requested_amount) / max(max_exposure, 1.0)
            base_spread = round(2.0 + min(over_ratio * 3.0, 6.0), 2)

        borrow_amount = requested_amount
        existing_overnight = next(
            (loan for loan in active_loans if loan.loan_type == "overnight" and loan.status == "active"),
            None,
        )

        if existing_overnight is not None:
            existing_overnight.remaining_amount = round(existing_overnight.remaining_amount + borrow_amount, 2)
            existing_overnight.original_amount = round(existing_overnight.original_amount + borrow_amount, 2)
            existing_overnight.cdi_rate = cdi_rate
            existing_overnight.spread = base_spread
            existing_overnight.interest_rate = round(cdi_rate + base_spread, 2)
            existing_overnight.counterparty = existing_overnight.counterparty or "mercado_cdi"
        else:
            db.add(
                InterbankLoan(
                    bank_id=bank_id,
                    loan_type="overnight",
                    original_amount=borrow_amount,
                    remaining_amount=borrow_amount,
                    interest_rate=round(cdi_rate + base_spread, 2),
                    daily_payment=0.0,
                    term_days=0,
                    days_remaining=0,
                    total_interest_paid=0.0,
                    cdi_rate=cdi_rate,
                    spread=base_spread,
                    counterparty="mercado_cdi",
                    status="active",
                    created_at_day=current_day,
                    created_at_week=week_number,
                )
            )

        bank.capital = round(bank.capital + borrow_amount, 2)
        new_overnight = borrow_amount

    db.flush()
    return {
        "overnight_interest": round(overnight_interest_total, 2),
        "manual_payments": round(manual_payments_total, 2),
        "new_overnight": round(new_overnight, 2),
    }


def create_manual_interbank_loan(
    db: Session,
    bank_id: int,
    selic_rate: float,
    amount: float,
    term_days: int,
    current_day: int,
    week_number: int,
    valuation: float,
) -> dict:
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"success": False, "message": "Banco nao encontrado"}

    active_loans = db.scalars(
        select(InterbankLoan).where(
            InterbankLoan.bank_id == bank_id,
            InterbankLoan.status == "active",
        )
    ).all()
    current_exposure = _get_current_exposure(active_loans)
    max_limit = _get_max_exposure(bank, valuation)
    available = round(max(max_limit - current_exposure, 0.0), 2)
    if amount > available:
        return {"success": False, "message": f"Limite disponivel: R$ {available:,.2f}"}

    if term_days < 5 or term_days > 20:
        return {"success": False, "message": "Prazo deve ser entre 5 e 20 dias"}

    if amount <= 0:
        return {"success": False, "message": "Valor deve ser positivo"}

    cdi_rate = round(max(selic_rate - 0.10, 0.0), 2)
    spread = 1.0
    rate = round(cdi_rate + spread, 2)
    daily_rate = rate / 100.0 / 252

    if daily_rate > 0:
        pmt = amount * (daily_rate * (1 + daily_rate) ** term_days) / ((1 + daily_rate) ** term_days - 1)
    else:
        pmt = amount / term_days
    pmt = round(pmt, 2)

    loan = InterbankLoan(
        bank_id=bank_id,
        loan_type="manual",
        original_amount=amount,
        remaining_amount=amount,
        interest_rate=rate,
        daily_payment=pmt,
        term_days=term_days,
        days_remaining=term_days,
        cdi_rate=cdi_rate,
        spread=spread,
        counterparty="mesa_interbancaria",
        status="active",
        created_at_day=current_day,
        created_at_week=week_number,
    )
    db.add(loan)
    bank.capital = round(bank.capital + amount, 2)

    overnights = db.scalars(
        select(InterbankLoan).where(
            InterbankLoan.bank_id == bank_id,
            InterbankLoan.loan_type == "overnight",
            InterbankLoan.status == "active",
        )
    ).all()
    for overnight in overnights:
        if bank.capital > 0 and overnight.remaining_amount > 0:
            payoff = min(bank.capital, overnight.remaining_amount)
            bank.capital = round(bank.capital - payoff, 2)
            overnight.remaining_amount = round(overnight.remaining_amount - payoff, 2)
            if overnight.remaining_amount <= 0:
                overnight.remaining_amount = 0.0
                overnight.status = "paid_off"

    db.flush()

    total_cost = round(pmt * term_days, 2)
    return {
        "success": True,
        "loan_id": loan.id,
        "amount": amount,
        "rate": rate,
        "term_days": term_days,
        "daily_payment": pmt,
        "total_cost": total_cost,
        "total_interest": round(total_cost - amount, 2),
        "message": f"Emprestimo interbancario de R$ {amount:,.2f} contratado",
    }


def get_total_interbank_debt(db: Session, bank_id: int) -> float:
    loans = db.scalars(
        select(InterbankLoan).where(
            InterbankLoan.bank_id == bank_id,
            InterbankLoan.status == "active",
        )
    ).all()
    return round(sum(loan.remaining_amount for loan in loans), 2)


def get_interbank_summary(db: Session, bank_id: int, valuation: float, selic_rate: float) -> dict:
    loans = db.scalars(
        select(InterbankLoan).where(InterbankLoan.bank_id == bank_id).order_by(InterbankLoan.created_at.desc())
    ).all()
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {
            "total_debt": 0.0,
            "overnight_debt": 0.0,
            "manual_debt": 0.0,
            "max_limit": 0.0,
            "available_limit": 0.0,
            "overnight_rate": round(max(selic_rate - 0.10, 0.0) + 2.0, 2),
            "manual_rate": round(max(selic_rate - 0.10, 0.0) + 1.0, 2),
            "selic_rate": selic_rate,
            "cdi_rate": round(max(selic_rate - 0.10, 0.0), 2),
            "loans": [],
        }

    active_loans = [loan for loan in loans if loan.status == "active"]
    total_debt = round(sum(loan.remaining_amount for loan in active_loans), 2)
    overnight_debt = round(sum(loan.remaining_amount for loan in active_loans if loan.loan_type == "overnight"), 2)
    manual_debt = round(sum(loan.remaining_amount for loan in active_loans if loan.loan_type == "manual"), 2)
    cdi_rate = round(max(selic_rate - 0.10, 0.0), 2)
    max_limit = _get_max_exposure(bank, valuation)
    available_limit = round(max(0, max_limit - total_debt), 2)

    loans_data = [
        {
            "id": loan.id,
            "loan_type": loan.loan_type,
            "original_amount": loan.original_amount,
            "remaining_amount": loan.remaining_amount,
            "interest_rate": loan.interest_rate,
            "daily_payment": loan.daily_payment,
            "term_days": loan.term_days,
            "days_remaining": loan.days_remaining,
            "total_interest_paid": loan.total_interest_paid,
            "cdi_rate": loan.cdi_rate,
            "spread": loan.spread,
            "counterparty": loan.counterparty,
            "status": loan.status,
            "created_at_day": loan.created_at_day,
            "created_at_week": loan.created_at_week,
        }
        for loan in loans
    ]

    return {
        "total_debt": total_debt,
        "overnight_debt": overnight_debt,
        "manual_debt": manual_debt,
        "max_limit": max_limit,
        "available_limit": available_limit,
        "overnight_rate": round(cdi_rate + 2.0, 2),
        "manual_rate": round(cdi_rate + 1.0, 2),
        "selic_rate": selic_rate,
        "cdi_rate": cdi_rate,
        "loans": loans_data,
    }
