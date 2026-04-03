"""Motor de auditorias internas, externas e do Bacen."""

from __future__ import annotations

import json
import random

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.engine.basel import get_latest_basel_indicator
from app.engine.provisioning import calculate_total_provision, get_portfolio_by_rating
from app.models.bank import Bank
from app.models.compliance import Audit, SuspiciousActivity


def should_trigger_audit(week: int, bank_id: int, db: Session) -> str | None:
    """Determina o tipo de auditoria prioritario para a semana."""
    latest_basel = get_latest_basel_indicator(db, bank_id)
    if week >= 8 and latest_basel is not None and latest_basel.basel_ratio < 10.5:
        return "bacen"
    if week > 0 and week % 12 == 0:
        return "external"
    if week > 0 and week % 4 == 0:
        return "internal"
    if week >= 8 and random.random() < 0.10:
        return "bacen"
    return None


def run_audit(db: Session, bank: Bank, audit_type: str, week: int, current_day: int) -> Audit:
    """Executa a auditoria e persiste os achados encontrados."""
    findings: list[dict[str, object]] = []

    portfolio = get_portfolio_by_rating(db, bank.id)
    total_balance = sum(float(bucket["balance"]) for bucket in portfolio.values())
    total_provision = calculate_total_provision(db, bank.id)
    if total_balance > 0 and (total_provision / total_balance) < 0.01:
        findings.append(
            {
                "area": "provisao",
                "severity": "high",
                "description": "Provisao abaixo do patamar minimo da carteira",
                "recommendation": "Revisar ratings e provisoes constituidas",
            }
        )

    latest_basel = get_latest_basel_indicator(db, bank.id, current_day)
    if latest_basel is not None and latest_basel.basel_ratio < 10.5:
        severity = "critical" if latest_basel.basel_ratio < 8.0 else "high"
        findings.append(
            {
                "area": "basileia",
                "severity": severity,
                "description": f"Indice de Basileia em {latest_basel.basel_ratio:.2f}% (minimo 10.5%)",
                "recommendation": "Aumentar capital ou reduzir exposicao a risco",
            }
        )

    missed_pld = db.scalar(
        select(func.count(SuspiciousActivity.id)).where(
            SuspiciousActivity.bank_id == bank.id,
            SuspiciousActivity.status == "missed",
        )
    ) or 0
    archived_real = db.scalar(
        select(func.count(SuspiciousActivity.id)).where(
            SuspiciousActivity.bank_id == bank.id,
            SuspiciousActivity.status == "archived",
            SuspiciousActivity.is_real == 1,
        )
    ) or 0
    if missed_pld > 0 or archived_real > 0:
        findings.append(
            {
                "area": "pld",
                "severity": "critical" if missed_pld > 2 else "high",
                "description": f"{missed_pld} alertas vencidos e {archived_real} alertas reais arquivados",
                "recommendation": "Reforcar o fluxo de tratamento PLD/COAF",
            }
        )

    critical_count = sum(1 for finding in findings if finding["severity"] == "critical")
    high_count = sum(1 for finding in findings if finding["severity"] == "high")
    if critical_count > 0:
        result = "failed"
    elif high_count > 0:
        result = "qualified"
    else:
        result = "approved"

    penalties: list[dict[str, float | int | str]] = []
    if result == "failed":
        penalty_amount = float(50_000 * critical_count)
        bank.capital = round(float(bank.capital or 0.0) - penalty_amount, 2)
        bank.reputation = max(int(bank.reputation or 50) - 10, 0)
        penalties.append({"type": "fine", "amount": penalty_amount})
        penalties.append({"type": "reputation_loss", "amount": 10})
    elif result == "qualified":
        bank.reputation = max(int(bank.reputation or 50) - 3, 0)
    else:
        bank.reputation = min(int(bank.reputation or 50) + 5, 100)

    audit = Audit(
        bank_id=bank.id,
        type=audit_type,
        week=week,
        areas_evaluated=json.dumps(["provisao", "basileia", "pld", "documentacao", "politica"]),
        findings=json.dumps(findings),
        result=result,
        penalties=json.dumps(penalties),
        response_deadline=current_day + 20 if result == "qualified" else None,
    )
    db.add(audit)
    db.flush()
    return audit
