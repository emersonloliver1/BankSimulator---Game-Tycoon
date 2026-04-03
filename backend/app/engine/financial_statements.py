"""Geracao de balanco patrimonial e snapshot regulatorio."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.engine.basel import get_latest_basel_indicator
from app.engine.government_bonds import get_bond_portfolio
from app.engine.provisioning import calculate_total_provision
from app.engine.treasury import calculate_demand_deposits, get_latest_cash_flow_projection, get_latest_treasury_position
from app.models.bank import Agency, Bank
from app.models.compliance import Audit, DailyBalanceSheet, DailyRegulatorySnapshot, SuspiciousActivity
from app.models.employee import Employee
from app.models.interbank import InterbankLoan
from app.models.loan import Loan


def generate_balance_sheet(db: Session, bank: Bank, current_day: int) -> DailyBalanceSheet:
    """Gera ou atualiza o balanco patrimonial diario."""
    treasury_position = get_latest_treasury_position(db, bank.id, current_day)
    compulsory = float(treasury_position.compulsory_reserve_amount if treasury_position is not None else 0.0)
    bonds = get_bond_portfolio(db, bank.id)
    government_bonds = float(bonds["total_current"])

    loans = db.scalars(
        select(Loan)
        .join(Agency, Agency.id == Loan.agency_id)
        .where(
            Agency.bank_id == bank.id,
            Loan.status.in_(["active", "overdue"]),
        )
    ).all()
    credit_operations = round(sum(float(loan.remaining_balance or loan.amount or 0.0) for loan in loans), 2)
    provision = float(calculate_total_provision(db, bank.id))
    interbank_assets = 0.0
    fixed_assets = 0.0
    cash = round(float(bank.capital or 0.0), 2)
    total_assets = round(cash + compulsory + government_bonds + credit_operations - provision + interbank_assets + fixed_assets, 2)

    demand_deposits = float(calculate_demand_deposits(db, bank.id))
    time_deposits_cdb = round(float(bank.cdb_liabilities or 0.0), 2)
    interbank_liabilities = round(
        float(
            db.scalar(
                select(func.coalesce(func.sum(InterbankLoan.remaining_amount), 0.0)).where(
                    InterbankLoan.bank_id == bank.id,
                    InterbankLoan.status == "active",
                )
            ) or 0.0
        ),
        2,
    )
    labor_obligations = round(
        float(
            db.scalar(
                select(func.coalesce(func.sum(Employee.salary), 0.0))
                .join(Agency, Agency.id == Employee.agency_id)
                .where(Agency.bank_id == bank.id)
            ) or 0.0
        ),
        2,
    )
    total_liabilities = round(demand_deposits + time_deposits_cdb + interbank_liabilities + labor_obligations, 2)

    equity_capital = round(float(bank.capital or 0.0), 2)
    retained_earnings = round(total_assets - total_liabilities - equity_capital, 2)
    total_equity = round(equity_capital + retained_earnings, 2)

    balance_sheet = db.scalar(
        select(DailyBalanceSheet).where(
            DailyBalanceSheet.bank_id == bank.id,
            DailyBalanceSheet.day == current_day,
        )
    )
    if balance_sheet is None:
        balance_sheet = DailyBalanceSheet(bank_id=bank.id, day=current_day)
        db.add(balance_sheet)

    balance_sheet.cash_and_equivalents = cash
    balance_sheet.compulsory_reserve = round(compulsory, 2)
    balance_sheet.government_bonds = round(government_bonds, 2)
    balance_sheet.credit_operations = credit_operations
    balance_sheet.provision_pcld = round(-provision, 2)
    balance_sheet.interbank_assets = round(interbank_assets, 2)
    balance_sheet.fixed_assets = round(fixed_assets, 2)
    balance_sheet.total_assets = total_assets
    balance_sheet.demand_deposits = round(demand_deposits, 2)
    balance_sheet.time_deposits_cdb = time_deposits_cdb
    balance_sheet.interbank_liabilities = interbank_liabilities
    balance_sheet.labor_obligations = labor_obligations
    balance_sheet.total_liabilities = total_liabilities
    balance_sheet.equity_capital = equity_capital
    balance_sheet.retained_earnings = retained_earnings
    balance_sheet.total_equity = total_equity
    db.flush()
    return balance_sheet


def generate_regulatory_snapshot(db: Session, bank: Bank, current_day: int) -> DailyRegulatorySnapshot:
    """Gera ou atualiza o snapshot regulatorio diario do banco."""
    basel = get_latest_basel_indicator(db, bank.id, current_day)
    treasury_position = get_latest_treasury_position(db, bank.id, current_day)
    cash_flow = get_latest_cash_flow_projection(db, bank.id, current_day)
    pending_pld_alerts = db.scalar(
        select(func.count(SuspiciousActivity.id)).where(
            SuspiciousActivity.bank_id == bank.id,
            SuspiciousActivity.status == "pending",
        )
    ) or 0
    overdue_pld_alerts = db.scalar(
        select(func.count(SuspiciousActivity.id)).where(
            SuspiciousActivity.bank_id == bank.id,
            SuspiciousActivity.status == "pending",
            SuspiciousActivity.deadline_day <= current_day,
        )
    ) or 0
    last_audit_result = db.scalar(
        select(Audit.result)
        .where(Audit.bank_id == bank.id)
        .order_by(Audit.week.desc(), Audit.id.desc())
        .limit(1)
    )
    total_provision = float(calculate_total_provision(db, bank.id))
    provision_adequacy = 1.0 if total_provision <= 0 else round(total_provision / max(total_provision, 1.0), 4)

    snapshot = db.scalar(
        select(DailyRegulatorySnapshot).where(
            DailyRegulatorySnapshot.bank_id == bank.id,
            DailyRegulatorySnapshot.day == current_day,
        )
    )
    if snapshot is None:
        snapshot = DailyRegulatorySnapshot(bank_id=bank.id, day=current_day)
        db.add(snapshot)

    snapshot.basel_ratio = float(basel.basel_ratio if basel is not None else 0.0)
    snapshot.basel_status = (basel.status if basel is not None else "adequate") or "adequate"
    snapshot.compulsory_deficit = float(treasury_position.reserve_deficit if treasury_position is not None else 0.0)
    snapshot.lcr = float(cash_flow.liquidity_coverage_ratio if cash_flow is not None else 1.0)
    snapshot.pending_pld_alerts = int(pending_pld_alerts)
    snapshot.overdue_pld_alerts = int(overdue_pld_alerts)
    snapshot.last_audit_result = last_audit_result
    snapshot.provision_adequacy = provision_adequacy
    db.flush()
    return snapshot
