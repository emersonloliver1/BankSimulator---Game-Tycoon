"""Engine module for advanced financial products: Mortgage, Working Capital, Pension."""

from __future__ import annotations

from math import pow

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.accounting import decrease_deposit_liabilities, increase_deposit_liabilities
from app.models.bank import Bank
from app.models.client import Account
from app.models.loan import Loan, MortgageDetail, PensionFund, Product
from app.models.policy import BankPolicy


def _calculate_monthly_payment_price(amount: float, annual_rate: float, term: int) -> float:
    """PRICE (fixed payment) amortization."""
    monthly_rate = annual_rate / 100 / 12
    if monthly_rate == 0:
        return round(amount / term, 2)
    payment = amount * (monthly_rate * pow(1 + monthly_rate, term)) / (pow(1 + monthly_rate, term) - 1)
    return round(payment, 2)


def _calculate_monthly_payment_sac(amount: float, annual_rate: float, term: int, installment: int = 1) -> float:
    """SAC (decreasing payment) amortization for a given installment."""
    monthly_rate = annual_rate / 100 / 12
    amortization = amount / term
    remaining = amount - amortization * (installment - 1)
    interest = remaining * monthly_rate
    return round(amortization + interest, 2)


def evaluate_mortgage(
    db: Session,
    client_income: float,
    client_score: int,
    property_value: float,
    down_payment: float,
    term_months: int,
    selic_rate: float,
    bank_id: int,
    financial_label: str = "renda",
) -> dict:
    """Evaluate a mortgage application."""
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))

    reasons: list[str] = []
    approved = True

    min_score = policy.min_score_mortgage if policy else 700
    min_income = policy.min_income_mortgage if policy else 8000.0
    min_down_pct = policy.mortgage_down_payment_pct if policy else 20.0

    if client_score < min_score:
        approved = False
        reasons.append(f"Score ({client_score}) abaixo do mínimo ({min_score})")
    if client_income < min_income:
        approved = False
        reasons.append(f"{financial_label.capitalize()} ({client_income:.0f}) abaixo do mínimo ({min_income:.0f})")

    down_pct = (down_payment / property_value * 100) if property_value > 0 else 0
    if down_pct < min_down_pct:
        approved = False
        reasons.append(f"Entrada ({down_pct:.1f}%) abaixo do mínimo ({min_down_pct:.0f}%)")

    loan_amount = property_value - down_payment
    rate = selic_rate + 2.0 + max(0, (700 - client_score) / 200)  # Selic + 2-5%
    monthly_payment = _calculate_monthly_payment_price(loan_amount, rate, term_months)

    if monthly_payment > client_income * 0.30:
        approved = False
        reasons.append(f"Parcela ({monthly_payment:.0f}) compromete mais de 30% do {financial_label.lower()}")

    if loan_amount > client_income * 120:
        approved = False
        reasons.append("Valor financiado acima do limite recomendado")

    if approved:
        reasons.append("Perfil enquadrado para financiamento imobiliário")

    return {
        "approved": approved,
        "loan_amount": round(loan_amount, 2),
        "rate": round(rate, 2),
        "monthly_payment": monthly_payment,
        "term_months": term_months,
        "down_payment_pct": round(down_pct, 2),
        "appraisal_fee": 2500.0,
        "reasons": reasons,
    }


def approve_mortgage(
    db: Session,
    client_id: int,
    product_id: int,
    property_value: float,
    down_payment: float,
    rate: float,
    term_months: int,
    amortization_type: str,
    agency_id: int,
    bank: Bank,
) -> dict:
    """Approve and create a mortgage loan."""
    loan_amount = round(property_value - down_payment, 2)
    monthly_payment = _calculate_monthly_payment_price(loan_amount, rate, term_months)
    appraisal_fee = 2500.0

    loan = Loan(
        client_id=client_id,
        product_id=product_id,
        agency_id=agency_id,
        amount=loan_amount,
        interest_rate=rate,
        term_months=term_months,
        monthly_payment=monthly_payment,
        status="active",
        remaining_balance=loan_amount,
    )
    db.add(loan)
    db.flush()

    detail = MortgageDetail(
        loan_id=loan.id,
        property_value=property_value,
        down_payment=down_payment,
        amortization_type=amortization_type,
        appraisal_fee=appraisal_fee,
    )
    db.add(detail)

    # Only the financed amount leaves the bank's cash position at approval time.
    # The buyer's down payment reduces the principal but does not become bank capital here.
    bank.capital = round(bank.capital - loan_amount + appraisal_fee, 2)
    bank.valuation = round(bank.valuation + loan_amount * (rate / 100) * 0.5, 2)

    # Credit loan to client account
    account = db.scalar(
        select(Account).where(Account.client_id == client_id).order_by(Account.balance.desc())
    )
    if account:
        account.balance = round(account.balance + loan_amount, 2)
        increase_deposit_liabilities(bank, loan_amount)

    return {
        "loan_id": loan.id,
        "amount": loan_amount,
        "rate": rate,
        "monthly_payment": monthly_payment,
        "appraisal_fee": appraisal_fee,
    }


def evaluate_working_capital(
    db: Session,
    client_income: float,
    client_score: int,
    amount: float,
    term_months: int,
    selic_rate: float,
    bank_id: int,
    financial_label: str = "renda",
) -> dict:
    """Evaluate a working capital loan application."""
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))

    reasons: list[str] = []
    approved = True

    min_score = policy.min_score_working_capital if policy else 600
    min_income = policy.min_income_working_capital if policy else 15000.0

    if client_score < min_score:
        approved = False
        reasons.append(f"Score ({client_score}) abaixo do mínimo ({min_score})")
    if client_income < min_income:
        approved = False
        reasons.append(f"{financial_label.capitalize()} ({client_income:.0f}) abaixo do mínimo ({min_income:.0f})")

    rate = selic_rate + 8.0 + max(0, (700 - client_score) / 100)  # Selic + 8-15%
    opening_fee = round(amount * 0.02, 2)
    monthly_payment = _calculate_monthly_payment_price(amount, rate, term_months)

    if monthly_payment > client_income * 0.35:
        approved = False
        reasons.append(f"Parcela ({monthly_payment:.0f}) compromete mais de 35% do {financial_label.lower()}")

    if amount > client_income * 30:
        approved = False
        reasons.append("Valor acima do limite recomendado para capital de giro")

    if approved:
        reasons.append("Perfil enquadrado para capital de giro")

    return {
        "approved": approved,
        "amount": round(amount, 2),
        "rate": round(rate, 2),
        "monthly_payment": monthly_payment,
        "term_months": term_months,
        "opening_fee": opening_fee,
        "reasons": reasons,
    }


def create_pension_fund(
    db: Session,
    client_id: int,
    product_id: int,
    bank_id: int,
    monthly_contribution: float,
    maturity_day: int,
    current_day: int,
    admin_fee_pct: float | None = None,
) -> PensionFund:
    """Create a new pension fund for a client."""
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == bank_id))
    fee = admin_fee_pct if admin_fee_pct is not None else (policy.pension_admin_fee_pct if policy else 2.0)

    pension = PensionFund(
        client_id=client_id,
        bank_id=bank_id,
        product_id=product_id,
        monthly_contribution=monthly_contribution,
        admin_fee_pct=fee,
        balance=monthly_contribution,
        total_contributed=monthly_contribution,
        started_day=current_day,
        maturity_day=maturity_day,
    )
    db.add(pension)

    # Deduct first contribution from client account
    account = db.scalar(
        select(Account).where(Account.client_id == client_id).order_by(Account.balance.desc())
    )
    if account and account.balance >= monthly_contribution:
        account.balance = round(account.balance - monthly_contribution, 2)
        bank = db.get(Bank, bank_id)
        if bank is not None:
            decrease_deposit_liabilities(bank, monthly_contribution)

    return pension


def process_daily_pension(db: Session, bank_id: int, current_day: int, selic_rate: float) -> dict:
    """Process daily pension fund operations: contributions, admin fees, interest accrual."""
    bank = db.get(Bank, bank_id)
    if bank is None:
        return {"admin_revenue": 0.0, "contributions": 0, "matured": 0}

    pensions = db.scalars(
        select(PensionFund).where(
            PensionFund.bank_id == bank_id,
            PensionFund.status == "active",
        )
    ).all()

    total_admin_revenue = 0.0
    contributions = 0
    matured = 0

    for pension in pensions:
        # Daily interest accrual (Selic - admin fee)
        net_annual_rate = max(0, (selic_rate / 100.0) - (pension.admin_fee_pct / 100.0))
        daily_rate = net_annual_rate / 252.0
        daily_interest = round(pension.balance * daily_rate, 4)
        pension.balance = round(pension.balance + daily_interest, 4)

        # Admin fee revenue for the bank (daily portion)
        admin_daily = round(pension.balance * (pension.admin_fee_pct / 100.0) / 252.0, 4)
        total_admin_revenue += admin_daily
        bank.capital = round(bank.capital + admin_daily, 2)

        # Monthly contribution every 5 game days
        days_since_start = current_day - pension.started_day
        if days_since_start > 0 and days_since_start % 5 == 0:
            account = db.scalar(
                select(Account).where(Account.client_id == pension.client_id).order_by(Account.balance.desc())
            )
            if account and account.balance >= pension.monthly_contribution:
                account.balance = round(account.balance - pension.monthly_contribution, 2)
                decrease_deposit_liabilities(bank, pension.monthly_contribution)
                pension.balance = round(pension.balance + pension.monthly_contribution, 2)
                pension.total_contributed = round(pension.total_contributed + pension.monthly_contribution, 2)
                contributions += 1

        # Check maturity
        if current_day >= pension.maturity_day:
            # Pay out to client account
            account = db.scalar(
                select(Account).where(Account.client_id == pension.client_id).order_by(Account.balance.desc())
            )
            if account:
                account.balance = round(account.balance + pension.balance, 2)
                increase_deposit_liabilities(bank, pension.balance)
            bank.capital = round(bank.capital - pension.balance + pension.total_contributed, 2)
            pension.status = "matured"
            matured += 1

    return {
        "admin_revenue": round(total_admin_revenue, 2),
        "contributions": contributions,
        "matured": matured,
    }
