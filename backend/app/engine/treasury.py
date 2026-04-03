from __future__ import annotations

import json

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.bank import Agency, Bank
from app.models.client import Account
from app.models.employee import Employee
from app.models.loan import CDBInvestment, Loan, LoanPayment
from app.models.treasury import CashFlowProjection, GovernmentBond, TreasuryPosition


class TreasuryLiquidityError(ValueError):
    pass


def calculate_demand_deposits(db: Session, bank_id: int) -> float:
    balances = db.scalars(
        select(Account.balance)
        .join(Agency, Agency.id == Account.agency_id)
        .where(
            Agency.bank_id == bank_id,
            Account.account_type == "checking",
        )
    ).all()
    return round(sum(balance or 0.0 for balance in balances), 2)


def _get_treasury_position(db: Session, bank_id: int, current_day: int) -> TreasuryPosition | None:
    return db.scalar(
        select(TreasuryPosition).where(
            TreasuryPosition.bank_id == bank_id,
            TreasuryPosition.day == current_day,
        )
    )


def get_latest_treasury_position(db: Session, bank_id: int, current_day: int | None = None) -> TreasuryPosition | None:
    query = select(TreasuryPosition).where(TreasuryPosition.bank_id == bank_id)
    if current_day is not None:
        query = query.where(TreasuryPosition.day <= current_day)
    return db.scalar(query.order_by(TreasuryPosition.day.desc()))


def build_compulsory_snapshot(db: Session, bank: Bank, current_day: int) -> dict[str, float | int]:
    demand_deposits = calculate_demand_deposits(db, bank.id)
    rate = float(bank.compulsory_reserve_rate or 0.21)
    required = round(demand_deposits * rate, 2)
    deficit = round(max(required - float(bank.capital or 0.0), 0.0), 2)
    return {
        "day": current_day,
        "demand_deposits": demand_deposits,
        "compulsory_reserve_rate": rate,
        "compulsory_reserve_amount": required,
        "available_cash": round(max(float(bank.capital or 0.0) - required, 0.0), 2),
        "reserve_deficit": deficit,
        "penalty_amount": round(deficit * 0.001, 2) if deficit > 0 else 0.0,
    }


def process_compulsory_reserve(db: Session, bank: Bank, current_day: int) -> TreasuryPosition:
    snapshot = build_compulsory_snapshot(db, bank, current_day)
    available = float(snapshot["available_cash"])
    deficit = float(snapshot["reserve_deficit"])
    penalty = float(snapshot["penalty_amount"])

    if penalty > 0:
        bank.capital = round(float(bank.capital or 0.0) - penalty, 2)

    position = _get_treasury_position(db, bank.id, current_day)
    if position is None:
        position = TreasuryPosition(bank_id=bank.id, day=current_day)
        db.add(position)

    position.demand_deposits = float(snapshot["demand_deposits"])
    position.compulsory_reserve_rate = float(snapshot["compulsory_reserve_rate"])
    position.compulsory_reserve_amount = float(snapshot["compulsory_reserve_amount"])
    position.available_cash = available
    position.reserve_deficit = deficit
    position.penalty_amount = penalty
    db.flush()
    return position


def get_available_cash(db: Session, bank: Bank) -> float:
    demand_deposits = calculate_demand_deposits(db, bank.id)
    required = round(demand_deposits * float(bank.compulsory_reserve_rate or 0.21), 2)
    return round(max(float(bank.capital or 0.0) - required, 0.0), 2)


def _serialize_gap_bucket(amounts: dict[str, float]) -> str:
    return json.dumps({key: round(value, 2) for key, value in amounts.items()}, sort_keys=True)


def calculate_cash_flow_projection(db: Session, bank: Bank, current_day: int) -> CashFlowProjection:
    loan_payments = db.scalars(
        select(LoanPayment)
        .join(Loan, Loan.id == LoanPayment.loan_id)
        .join(Agency, Agency.id == Loan.agency_id)
        .where(
            Agency.bank_id == bank.id,
            LoanPayment.status == "pending",
            LoanPayment.due_day.between(current_day, current_day + 30),
        )
    ).all()
    inflows = sum(payment.amount for payment in loan_payments)

    maturing_bonds = db.scalars(
        select(GovernmentBond).where(
            GovernmentBond.bank_id == bank.id,
            GovernmentBond.status == "held",
            GovernmentBond.maturity_day.between(current_day, current_day + 30),
        )
    ).all()
    inflows += sum(bond.face_value for bond in maturing_bonds)

    employees = db.scalars(
        select(Employee)
        .join(Agency, Agency.id == Employee.agency_id)
        .where(Agency.bank_id == bank.id)
    ).all()
    salary_cost = sum(employee.salary for employee in employees)

    maturing_cdb = db.scalars(
        select(CDBInvestment).where(
            CDBInvestment.bank_id == bank.id,
            CDBInvestment.status == "active",
            CDBInvestment.maturity_day.between(current_day, current_day + 30),
        )
    ).all()
    cdb_outflow = sum(cdb.amount + cdb.accrued_interest for cdb in maturing_cdb)

    compulsory = round(calculate_demand_deposits(db, bank.id) * float(bank.compulsory_reserve_rate or 0.21), 2)
    outflows = salary_cost + cdb_outflow + compulsory
    net = inflows - outflows

    liquid_assets = float(bank.capital or 0.0) + sum(bond.current_price for bond in maturing_bonds if bond.type == "LFT")
    lcr = round(liquid_assets / max(outflows, 1.0), 4)
    maturity_gap = _serialize_gap_bucket(
        {
            "loan_inflows_30d": inflows,
            "cdb_outflows_30d": cdb_outflow,
            "salary_outflows_30d": salary_cost,
            "compulsory_buffer": compulsory,
        }
    )

    projection = db.scalar(
        select(CashFlowProjection).where(
            CashFlowProjection.bank_id == bank.id,
            CashFlowProjection.day == current_day,
        )
    )
    if projection is None:
        projection = CashFlowProjection(bank_id=bank.id, day=current_day)
        db.add(projection)

    projection.projected_inflows = round(inflows, 2)
    projection.projected_outflows = round(outflows, 2)
    projection.net_flow = round(net, 2)
    projection.liquidity_coverage_ratio = round(min(lcr, 5.0), 4)
    projection.maturity_gap = maturity_gap
    db.flush()
    return projection


def get_latest_cash_flow_projection(db: Session, bank_id: int, current_day: int | None = None) -> CashFlowProjection | None:
    query = select(CashFlowProjection).where(CashFlowProjection.bank_id == bank_id)
    if current_day is not None:
        query = query.where(CashFlowProjection.day <= current_day)
    return db.scalar(query.order_by(CashFlowProjection.day.desc()))
