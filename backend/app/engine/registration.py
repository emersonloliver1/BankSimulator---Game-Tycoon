from __future__ import annotations

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.config import settings
from app.engine.accounting import increase_deposit_liabilities
from app.engine.account_utils import generate_account_number
from app.engine.client_profile import get_client_financial_base, get_financial_label, is_pj
from app.engine.credit_cards import issue_credit_card
from app.engine.registration_defense import credit_defense, override_decision
from app.engine.serasim import generate_serasim_data, get_consultation_cost
from app.models.bank import Agency
from app.models.client import Account, Client
from app.models.game import GameSession
from app.models.loan import Product
from app.models.policy import BankPolicy


def consult_serasim(db: Session, session: GameSession, client: Client) -> dict:
    serasim = generate_serasim_data(client)
    cost = get_consultation_cost(client.demand_type)
    consultation_meta = _build_consultation_meta(session, client, serasim)

    client.serasim_score = serasim["score"]
    client.serasim_data = serasim
    session.bank.capital = round(session.bank.capital - cost, 2)
    db.flush()

    return {**serasim, "consultation_cost": cost, "consultation_meta": consultation_meta}


def verify_income(client: Client) -> dict:
    client.income_verified = True
    declared_amount = get_client_financial_base(client, verified=False)
    verified_amount = float(client.actual_income or declared_amount)
    return {
        "financial_label": get_financial_label(client),
        "declared_amount": declared_amount,
        "verified_amount": verified_amount,
        "actual_income": verified_amount if not is_pj(client) else None,
        "actual_monthly_revenue": verified_amount if is_pj(client) else None,
        "match": abs(declared_amount - verified_amount) < 100,
    }


def evaluate_registration(db: Session, session: GameSession, client: Client) -> dict:
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    if policy is None:
        policy = BankPolicy(bank_id=session.bank_id)
        db.add(policy)
        db.flush()

    reasons: list[str] = []
    risk_factors: list[dict] = []
    approved = True

    serasim_score = client.serasim_score or client.credit_score
    income = get_client_financial_base(client)
    financial_label = get_financial_label(client)
    proof_label = "faturamento" if is_pj(client) else "renda"
    demand = client.demand_type

    # Account opening should almost always be approved — banks don't refuse deposits
    if demand == "open_account":
        serasim_data = client.serasim_data or {}
        if serasim_data.get("is_negative", False):
            risk_factors.append({
                "type": "negative_status",
                "severity": "medium",
                "label": "Cliente negativado",
                "detail": "Cliente possui restricoes no SeraSim, mas conta pode ser aberta normalmente",
            })

        initial_deposit = (client.demand_details or {}).get("initial_deposit", 0)
        if initial_deposit > 0:
            risk_factors.append({
                "type": "initial_deposit",
                "severity": "positive",
                "label": f"Deposito inicial: R$ {initial_deposit:,.2f}",
                "detail": "Cliente realizara deposito na abertura da conta",
            })

        account_type = (client.demand_details or {}).get("account_type", "checking")
        if is_pj(client) and account_type != "checking":
            decision_breakdown = _build_decision_breakdown(
                approved=False,
                reasons=["Pessoa juridica pode abrir apenas conta corrente"],
                risk_factors=risk_factors,
                offered_amount=None,
            )
            return {
                "approved": False,
                "reasons": ["Pessoa juridica pode abrir apenas conta corrente"],
                "can_override": False,
                "offered_amount": None,
                "risk_factors": risk_factors,
                "policy_thresholds": {
                    "min_score": 0,
                    "min_income": 0,
                    "original_min_score": 0,
                    "original_min_income": 0,
                    "income_proof_policy": "never",
                    "income_proof_threshold": 0,
                    "economic_scenario": session.economic_scenario or "stable",
                    "client_grade": (client.serasim_data or {}).get("grade", "C"),
                },
                "operational_context": _build_operational_context(
                    session=session,
                    client=client,
                    approved=False,
                    has_override=False,
                    has_committee=False,
                    income_verified=client.income_verified,
                ),
                "decision_breakdown": decision_breakdown,
            }

        if policy.income_proof_policy == "always" and not client.income_verified:
            reasons.append(f"Comprovacao de {proof_label} obrigatoria pela politica do banco")
        elif (
            policy.income_proof_policy == "above_threshold"
            and income >= policy.income_proof_threshold
            and not client.income_verified
        ):
            reasons.append(
                f"Comprovacao de {proof_label} obrigatoria para valores acima de {policy.income_proof_threshold:.0f}"
            )

        reasons.append("Conta aprovada automaticamente — abertura de conta nao requer analise de credito")
        decision_breakdown = _build_decision_breakdown(
            approved=True,
            reasons=reasons,
            risk_factors=risk_factors,
            offered_amount=None,
        )
        return {
            "approved": True,
            "reasons": reasons,
            "can_override": True,
            "offered_amount": None,
            "risk_factors": risk_factors,
            "policy_thresholds": {
                "min_score": 0,
                "min_income": 0,
                "original_min_score": 0,
                "original_min_income": 0,
                "income_proof_policy": policy.income_proof_policy,
                "income_proof_threshold": policy.income_proof_threshold,
                "economic_scenario": session.economic_scenario or "stable",
                "client_grade": (client.serasim_data or {}).get("grade", "C"),
            },
            "operational_context": _build_operational_context(
                session=session,
                client=client,
                approved=True,
                has_override=True,
                has_committee=False,
                income_verified=client.income_verified,
            ),
            "decision_breakdown": decision_breakdown,
        }

    min_score = 0
    min_income = 0.0

    # --- Economic scenario modifiers ---
    scenario = session.economic_scenario or "stable"
    scenario_score_penalty = {"stable": 0, "growth": -20, "recession": 50, "crisis": 100}.get(scenario, 0)
    scenario_income_mult = {"stable": 1.0, "growth": 0.9, "recession": 1.15, "crisis": 1.3}.get(scenario, 1.0)

    if demand == "buy_card":
        min_score = policy.min_score_credit_card
        min_income = policy.min_income_credit_card
    elif demand == "loan_request":
        purpose = (client.demand_details or {}).get("purpose", "")
        if purpose == "payroll":
            min_score = policy.min_score_payroll_loan
            min_income = policy.min_income_payroll_loan
        else:
            min_score = policy.min_score_personal_loan
            min_income = policy.min_income_personal_loan

    # Apply economic scenario adjustments
    original_min_score = min_score
    original_min_income = min_income
    min_score = min_score + scenario_score_penalty
    min_income = round(min_income * scenario_income_mult, 2)

    if scenario in {"recession", "crisis"}:
        risk_factors.append({
            "type": "economic_scenario",
            "severity": "high" if scenario == "crisis" else "medium",
            "label": f"Cenario economico: {scenario}",
            "detail": f"Score minimo ajustado de {original_min_score} para {min_score}, "
                      f"{financial_label.lower()} minima de {original_min_income:.0f} para {min_income:.0f}",
        })

    if serasim_score < min_score:
        approved = False
        reasons.append(f"Score SeraSim ({serasim_score}) abaixo do minimo ({min_score})")

    if income < min_income:
        approved = False
        reasons.append(f"{financial_label} ({income:.2f}) abaixo do minimo ({min_income:.2f})")

    # --- Income verification impact ---
    if policy.income_proof_policy == "always":
        if not client.income_verified:
            approved = False
            reasons.append(f"Comprovacao de {proof_label} obrigatoria pela politica do banco")
    elif policy.income_proof_policy == "above_threshold":
        if income >= policy.income_proof_threshold and not client.income_verified:
            approved = False
            reasons.append(
                f"Comprovacao de {proof_label} obrigatoria para valores acima de {policy.income_proof_threshold:.0f}"
            )

    if client.income_verified and client.actual_income is not None:
        declared_amount = get_client_financial_base(client, verified=False)
        if not abs(declared_amount - client.actual_income) < 100:
            discrepancy_pct = round(abs(declared_amount - client.actual_income) / max(declared_amount, 1) * 100, 1)
            risk_factors.append({
                "type": "income_mismatch",
                "severity": "high" if discrepancy_pct > 30 else "medium",
                "label": f"Divergencia de {financial_label.lower()} detectada",
                "detail": f"Diferenca de {discrepancy_pct}% entre declarada e verificada",
            })
            if discrepancy_pct > 30:
                approved = False
                reasons.append(
                    f"Divergencia de {financial_label.lower()} superior a 30% ({discrepancy_pct}%): "
                    f"declarada {declared_amount:.2f}, verificada {client.actual_income:.2f}"
                )
            elif discrepancy_pct > 15:
                reasons.append(
                    f"Atencao: divergencia de {financial_label.lower()} de {discrepancy_pct}% detectada"
                )
        else:
            risk_factors.append({
                "type": "income_verified",
                "severity": "positive",
                "label": f"{financial_label} comprovada",
                "detail": f"{financial_label} declarada compativel com comprovante",
            })

    serasim_data = client.serasim_data or {}
    if serasim_data.get("is_negative", False):
        approved = False
        reasons.append("Cliente negativado no SeraSim")

    # --- Credit history analysis ---
    credit_history = serasim_data.get("credit_history_months", 0)
    if credit_history > 0:
        if credit_history < 12:
            risk_factors.append({
                "type": "short_credit_history",
                "severity": "high",
                "label": "Historico de credito curto",
                "detail": f"Apenas {credit_history} meses de historico",
            })
            if demand in {"loan_request", "buy_card"}:
                reasons.append(f"Historico de credito muito curto ({credit_history} meses)")
        elif credit_history >= 60:
            risk_factors.append({
                "type": "long_credit_history",
                "severity": "positive",
                "label": "Historico de credito solido",
                "detail": f"{credit_history // 12} anos de historico",
            })

    # --- Recent queries analysis ---
    recent_queries = serasim_data.get("recent_queries", 0)
    if recent_queries > 5:
        risk_factors.append({
            "type": "high_queries",
            "severity": "high" if recent_queries > 7 else "medium",
            "label": "Muitas consultas recentes",
            "detail": f"{recent_queries} consultas — possivel desespero financeiro",
        })
        if demand in {"loan_request", "buy_card"} and recent_queries > 7:
            reasons.append(f"Excesso de consultas recentes ({recent_queries}) indica risco elevado")
    elif recent_queries <= 2:
        risk_factors.append({
            "type": "low_queries",
            "severity": "positive",
            "label": "Poucas consultas recentes",
            "detail": f"Apenas {recent_queries} consulta(s)",
        })

    # --- Debt-to-income analysis ---
    debts = serasim_data.get("debts", [])
    if debts:
        total_debt = sum(d.get("amount", 0) for d in debts)
        overdue_debts = [d for d in debts if d.get("status") == "overdue"]
        debt_to_income = round(total_debt / max(income, 1) * 100, 1)

        risk_factors.append({
            "type": "debt_ratio",
            "severity": "high" if debt_to_income > 50 else "medium" if debt_to_income > 25 else "low",
            "label": f"Endividamento: {debt_to_income}% do {financial_label.lower()}",
            "detail": f"Total de dividas: R$ {total_debt:,.2f} em {len(debts)} registro(s)",
        })

        if debt_to_income > 50 and demand in {"loan_request", "buy_card"}:
            reasons.append(
                f"Endividamento elevado: dividas totalizam {debt_to_income}% do {financial_label.lower()}"
            )

        if overdue_debts:
            risk_factors.append({
                "type": "overdue_debts",
                "severity": "high",
                "label": f"{len(overdue_debts)} divida(s) em atraso",
                "detail": f"Valor em atraso: R$ {sum(d['amount'] for d in overdue_debts):,.2f}",
            })

    if client.is_bank_client and client.internal_score < 30:
        approved = False
        reasons.append(f"Score interno ({client.internal_score}) muito baixo")

    offered_amount: float | None = None
    details = client.demand_details or {}
    is_payroll = demand == "loan_request" and details.get("purpose") == "payroll"

    if is_payroll:
        # Consignado: ignora limite por grade, valida margem consignavel (35% da renda)
        requested = float(details.get("amount", 0) or 0)
        term = int(details.get("term_months", 36) or 36)
        margin = income * 0.35
        if requested > 0 and term > 0:
            monthly = requested / term  # estimativa simplificada
            if monthly > margin:
                max_by_margin = round(margin * term, 2)
                offered_amount = max_by_margin
                reasons.append(
                    f"Parcela estimada ({monthly:.2f}) excede margem consignavel de 35% ({margin:.2f}). "
                    f"Valor ajustado para {max_by_margin:.2f}"
                )
    elif demand in {"loan_request", "buy_card"}:
        grade = serasim_data.get("grade", "E")
        max_credit = getattr(policy, f"max_credit_score_{grade.lower()}", 0)
        requested = details.get("amount", 0) or details.get("desired_limit", 0)
        if requested > max_credit > 0:
            offered_amount = max_credit
            reasons.append(
                f"Valor solicitado ({requested:.2f}) acima do limite para faixa {grade} ({max_credit:.2f}). "
                f"Ofertando valor maximo da politica: {max_credit:.2f}"
            )
        elif requested > max_credit and max_credit <= 0:
            approved = False
            reasons.append(
                f"Valor solicitado ({requested:.2f}) acima do limite para faixa {grade} (sem limite definido)"
            )

    if approved:
        reasons.append("Cliente aprovado - perfil dentro das politicas")

    # Build policy thresholds for frontend display
    policy_thresholds = {
        "min_score": min_score,
        "min_income": min_income,
        "original_min_score": original_min_score,
        "original_min_income": original_min_income,
        "income_proof_policy": policy.income_proof_policy,
        "income_proof_threshold": policy.income_proof_threshold,
        "economic_scenario": scenario,
    }
    grade = serasim_data.get("grade", "E")
    policy_thresholds["client_grade"] = grade
    if is_payroll:
        policy_thresholds["payroll_margin"] = round(income * 0.35, 2)
    elif demand in {"loan_request", "buy_card"}:
        policy_thresholds["max_credit_for_grade"] = getattr(
            policy, f"max_credit_score_{grade.lower()}", 0
        )

    has_committee = demand in {"loan_request", "buy_card", "request_mortgage", "request_working_capital"} and not approved
    can_override = True
    decision_breakdown = _build_decision_breakdown(
        approved=approved,
        reasons=reasons,
        risk_factors=risk_factors,
        offered_amount=offered_amount,
    )

    return {
        "approved": approved,
        "reasons": reasons,
        "can_override": can_override,
        "offered_amount": offered_amount,
        "risk_factors": risk_factors,
        "policy_thresholds": policy_thresholds,
        "operational_context": _build_operational_context(
            session=session,
            client=client,
            approved=approved,
            has_override=can_override,
            has_committee=has_committee,
            income_verified=client.income_verified,
        ),
        "decision_breakdown": decision_breakdown,
    }


def _build_consultation_meta(session: GameSession, client: Client, serasim: dict) -> dict:
    alerts: list[str] = []
    if serasim.get("is_negative"):
        alerts.append("Restricao relevante encontrada no bureau")
    if int(serasim.get("recent_queries") or 0) > 5:
        alerts.append("Volume alto de consultas recentes")
    if any(debt.get("status") == "overdue" for debt in serasim.get("debts", [])):
        alerts.append("Ha registros externos em atraso")
    if not alerts:
        alerts.append("Consulta sem apontamentos criticos")

    return {
        "protocol": f"SRS-{session.id}-{client.id}-{session.current_day:02d}",
        "provider_label": "SeraSim Bureau Nacional",
        "queried_at": datetime.now(UTC).replace(tzinfo=None).isoformat(),
        "alert_summary": alerts,
    }


def _build_operational_context(
    session: GameSession,
    client: Client,
    approved: bool,
    has_override: bool,
    has_committee: bool,
    income_verified: bool,
) -> dict:
    if income_verified:
        document_status = "ok"
    elif client.demand_type in {"loan_request", "buy_card"}:
        document_status = "pendente"
    else:
        document_status = "ok"

    if has_committee:
        approval_level = "comite"
        sla_label = "Responder ate o fechamento do dia"
        next_step = "Escalar para comite e registrar protocolo"
    elif has_override and not approved:
        approval_level = "gerencial"
        sla_label = "Decisao imediata em mesa"
        next_step = "Registrar reprova ou assumir override"
    elif approved:
        approval_level = "auto"
        sla_label = "Conclusao imediata"
        next_step = "Concluir onboarding e continuidade comercial"
    else:
        approval_level = "mesa"
        sla_label = "Encerrar atendimento nesta alcada"
        next_step = "Registrar decisao final da mesa"

    return {
        "protocol": f"CAD-{session.id}-{client.id}-{session.current_day:02d}",
        "approval_level": approval_level,
        "sla_label": sla_label,
        "document_status": document_status,
        "next_step_label": next_step,
    }


def _build_decision_breakdown(
    approved: bool,
    reasons: list[str],
    risk_factors: list[dict],
    offered_amount: float | None,
) -> dict:
    impediments = [reason for reason in reasons if any(word in reason.lower() for word in ("abaixo", "negativado", "divergencia", "excesso", "elevado", "curto"))]
    mitigants = [factor["label"] for factor in risk_factors if factor.get("severity") in {"positive", "low"}]
    commercial_conditions: list[str] = []

    if offered_amount is not None:
        commercial_conditions.append(f"Operacao condicionada a oferta ajustada de {offered_amount:.2f}")
    if approved and not commercial_conditions:
        commercial_conditions.append("Fluxo apto para conclusao sem condicionantes adicionais")
    if not approved and not impediments:
        impediments = list(reasons[:3]) or ["Politica interna nao aderente para a operacao solicitada"]
    if not mitigants:
        mitigants = ["Sem mitigadores adicionais relevantes na leitura automatica"]

    return {
        "impediments": impediments[:4],
        "mitigants": mitigants[:4],
        "commercial_conditions": commercial_conditions[:3],
    }


def complete_registration(
    db: Session,
    session: GameSession,
    client: Client,
    approved: bool,
    cross_sell_ids: list[int] | None = None,
) -> dict:
    created_accounts: list[str] = []
    created_products: list[str] = []
    pre_approved: list[dict] = []

    if approved:
        client.is_bank_client = True
        client.bank_id = session.bank_id
        client.relationship_start = datetime.now(UTC).replace(tzinfo=None)

        # For loan requests/open-account demand, ensure there is a suitable transacting account
        if client.demand_type in {"loan_request", "open_account"}:
            agency = session.bank.agencies[0] if session.bank.agencies else None
            if agency:
                requested_account_type = (client.demand_details or {}).get("account_type", "checking")
                account_type = "checking" if client.demand_type == "loan_request" else requested_account_type
                if is_pj(client) and account_type != "checking":
                    account_type = "checking"
                existing_account = db.scalar(
                    select(Account).where(Account.client_id == client.id, Account.account_type == account_type)
                )
                if existing_account is None:
                    acct_number = generate_account_number(db, agency.id)
                    initial_deposit = float((client.demand_details or {}).get("initial_deposit", 0) or 0)
                    account = Account(
                        client_id=client.id,
                        agency_id=agency.id,
                        account_type=account_type,
                        account_number=acct_number,
                        balance=initial_deposit,
                    )
                    db.add(account)
                    db.flush()
                    created_accounts.append(acct_number)
                    if initial_deposit > 0:
                        session.bank.capital = round(session.bank.capital + initial_deposit, 2)
                        increase_deposit_liabilities(session.bank, initial_deposit)

        # Process cross-sell products
        if cross_sell_ids:
            agency = session.bank.agencies[0] if session.bank.agencies else None
            cross_sell_revenue = 0.0
            for pid in cross_sell_ids:
                product = db.get(Product, pid)
                if product is not None and product.bank_id == session.bank_id and product.is_active:
                    cross_sell_revenue += product.commission or 30.0
                    created_products.append(product.name)

                    if product.product_type == "credit_card" and agency:
                        desired_limit = (client.demand_details or {}).get("desired_limit", 0)
                        financial_base = get_client_financial_base(client)
                        credit_limit = float(desired_limit) if desired_limit else round(max(500.0, min(financial_base * 1.5, 35_000.0)), 2)
                        issue_credit_card(
                            db,
                            client=client,
                            product=product,
                            agency_id=agency.id,
                            current_day=((session.week_number - 1) * settings.days_per_session + session.current_day),
                            credit_limit=credit_limit,
                            bank=session.bank,
                        )
                    elif product.product_type in {"checking_account", "savings_account"} and agency:
                        acct_type = "checking" if product.product_type == "checking_account" else "savings"
                        if is_pj(client) and acct_type != "checking":
                            continue
                        initial_deposit = float((client.demand_details or {}).get("initial_deposit", 0) or 0) if acct_type == (client.demand_details or {}).get("account_type", "checking") else 0.0
                        acct_number = generate_account_number(db, agency.id)
                        account = Account(
                            client_id=client.id,
                            agency_id=agency.id,
                            account_type=acct_type,
                            account_number=acct_number,
                            balance=initial_deposit,
                        )
                        db.add(account)
                        db.flush()
                        created_accounts.append(acct_number)
                        if initial_deposit > 0:
                            session.bank.capital = round(session.bank.capital + initial_deposit, 2)
                            increase_deposit_liabilities(session.bank, initial_deposit)
            if cross_sell_revenue > 0:
                session.bank.capital = round(session.bank.capital + cross_sell_revenue, 2)

        # Calculate pre-approved loans before marking as served
        pre_approved = calculate_pre_approved_loans(db, session, client)

    client.status = "served"
    db.flush()

    result = {
        "created_accounts": created_accounts,
        "created_products": created_products,
    }
    if approved and pre_approved:
        result["pre_approved_loans"] = pre_approved
    return result


def calculate_pre_approved_loans(
    db: Session, session: GameSession, client: Client
) -> list[dict]:
    """Calculate pre-approved loan values for a newly registered client."""
    policy = db.scalar(select(BankPolicy).where(BankPolicy.bank_id == session.bank_id))
    if policy is None:
        policy = BankPolicy(bank_id=session.bank_id)
        db.add(policy)
        db.flush()

    # Get all active loan products for this bank
    products = db.scalars(
        select(Product).where(
            Product.bank_id == session.bank_id,
            Product.is_active.is_(True),
            Product.product_type.in_(["personal_loan", "payroll_loan"]),
        )
    ).all()

    serasim_data = client.serasim_data or {}
    grade = serasim_data.get("grade", "E")
    serasim_score = client.serasim_score or client.credit_score or 0
    income = get_client_financial_base(client)

    grade_multipliers = {"A": 0.8, "B": 0.9, "C": 1.0, "D": 1.2, "E": 1.5}
    loans_list: list[dict] = []

    for product in products:
        if is_pj(client) and product.product_type == "payroll_loan":
            continue
        # Check eligibility: min_credit_score and min_income
        if serasim_score < product.min_credit_score:
            continue
        if income < product.min_income:
            continue

        policy_limit = getattr(policy, f"max_credit_score_{grade.lower()}", 0)

        if product.product_type == "payroll_loan":
            margin = income * 0.35
            term = 36
            amount = margin * term
            # Cap at policy grade limit
            if policy_limit > 0 and amount > policy_limit:
                amount = policy_limit
            rate = product.interest_rate  # annual
        else:
            # personal_loan
            if policy_limit > 0:
                amount = policy_limit * 0.6
            else:
                amount = income * 12 * 0.6
            term = 24
            mult = grade_multipliers.get(grade, 1.0)
            rate = product.interest_rate * mult  # annual

        # Calculate monthly payment using Price/PMT formula
        monthly_rate = rate / 100 / 12
        if monthly_rate > 0:
            monthly_payment = amount * (
                monthly_rate * (1 + monthly_rate) ** term
            ) / ((1 + monthly_rate) ** term - 1)
        else:
            monthly_payment = amount / term if term > 0 else 0

        # If monthly_payment exceeds 35% of income, adjust amount downward
        max_monthly = income * 0.35
        if monthly_payment > max_monthly and max_monthly > 0:
            if monthly_rate > 0:
                pmt_factor = (
                    monthly_rate * (1 + monthly_rate) ** term
                ) / ((1 + monthly_rate) ** term - 1)
                amount = max_monthly / pmt_factor
            else:
                amount = max_monthly * term
            monthly_payment = max_monthly

        # Round values
        amount = round(amount / 100) * 100
        monthly_payment = round(monthly_payment, 2)

        if amount <= 0:
            continue

        # Recalculate monthly_payment after rounding amount
        if monthly_rate > 0:
            monthly_payment = amount * (
                monthly_rate * (1 + monthly_rate) ** term
            ) / ((1 + monthly_rate) ** term - 1)
        else:
            monthly_payment = amount / term if term > 0 else 0
        monthly_payment = round(monthly_payment, 2)

        loans_list.append({
            "product_id": product.id,
            "product_type": product.product_type,
            "product_name": product.name,
            "amount": amount,
            "term_months": term,
            "interest_rate": round(rate, 2),
            "monthly_payment": monthly_payment,
            "approved_at_day": session.current_day,
        })

    client.pre_approved_loans = {"loans": loans_list}
    db.flush()
    return loans_list


def quick_contract_loan(
    db: Session, session: GameSession, client: Client, product_id: int
) -> dict:
    """Contract a pre-approved loan without full evaluation."""
    pre_approved_data = client.pre_approved_loans
    if not pre_approved_data or not pre_approved_data.get("loans"):
        return {"success": False, "message": "Nenhuma pre-aprovacao disponivel"}

    # Find the matching pre-approved loan
    pre_approved = None
    pre_approved_idx = None
    for idx, loan in enumerate(pre_approved_data["loans"]):
        if loan["product_id"] == product_id:
            pre_approved = loan
            pre_approved_idx = idx
            break

    if pre_approved is None:
        return {
            "success": False,
            "message": "Produto nao encontrado nas pre-aprovacoes",
        }

    # Capital may go negative — overnight/interbank covers the deficit
    # Import and call process_client_service
    from app.engine.simulation import process_client_service

    result = process_client_service(
        db=db,
        session_id=session.id,
        client_id=client.id,
        action={
            "type": "approve_loan",
            "product_id": product_id,
            "amount": pre_approved["amount"],
            "term_months": pre_approved["term_months"],
            "rate": pre_approved["interest_rate"],  # already annual
            "skip_evaluation": True,
        },
    )

    # Remove the used pre-approval from the list
    updated_loans = list(pre_approved_data["loans"])
    updated_loans.pop(pre_approved_idx)
    client.pre_approved_loans = {"loans": updated_loans}
    db.flush()

    return {
        "success": True,
        "message": "Emprestimo pre-aprovado contratado com sucesso",
        "loan_details": {
            "product_id": pre_approved["product_id"],
            "product_type": pre_approved["product_type"],
            "product_name": pre_approved["product_name"],
            "amount": pre_approved["amount"],
            "term_months": pre_approved["term_months"],
            "interest_rate": pre_approved["interest_rate"],
            "monthly_payment": pre_approved["monthly_payment"],
        },
        "service_result": result,
    }

