from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.engine.treasury import TreasuryLiquidityError, get_available_cash
from app.models.bank import Bank
from app.models.treasury import GovernmentBond


def _as_decimal(rate: float) -> float:
    return rate / 100.0 if rate > 1 else rate


def calculate_lft_price(face_value: float, selic_daily: float, days_held: int) -> float:
    return round(face_value * (1 + _as_decimal(selic_daily)) ** max(days_held, 0), 2)


def calculate_ltn_price(face_value: float, purchase_rate: float, days_to_maturity: int) -> float:
    if days_to_maturity <= 0:
        return round(face_value, 2)
    rate = _as_decimal(purchase_rate)
    return round(face_value / (1 + rate) ** (days_to_maturity / 252), 2)


def calculate_ntnb_price(
    face_value: float,
    coupon_rate: float,
    inflation_accumulated: float,
    days_to_maturity: int,
    current_selic: float,
) -> float:
    adjusted_face = face_value * (1 + _as_decimal(inflation_accumulated))
    if days_to_maturity <= 0:
        return round(adjusted_face, 2)
    discount_rate = _as_decimal(current_selic) + max(_as_decimal(coupon_rate), 0.02)
    return round(adjusted_face / (1 + discount_rate) ** (days_to_maturity / 252), 2)


def buy_bond(
    db: Session,
    bank: Bank,
    bond_type: str,
    face_value: float,
    current_day: int,
    maturity_day: int,
    selic: float,
    inflation: float = 0.0,
    coupon_rate: float | None = None,
) -> GovernmentBond:
    days_to_maturity = maturity_day - current_day
    if days_to_maturity <= 0:
        raise ValueError("Maturity day must be greater than current day")

    normalized_type = bond_type.upper()
    if normalized_type == "LFT":
        purchase_price = round(face_value, 2)
    elif normalized_type == "LTN":
        purchase_price = calculate_ltn_price(face_value, selic, days_to_maturity)
    elif normalized_type == "NTNB":
        purchase_price = calculate_ntnb_price(face_value, coupon_rate or 0.06, inflation, days_to_maturity, selic)
    else:
        raise ValueError(f"Tipo de titulo invalido: {bond_type}")

    available = get_available_cash(db, bank)
    if purchase_price > available:
        raise TreasuryLiquidityError("Caixa disponivel insuficiente para compra de titulo")

    bond = GovernmentBond(
        bank_id=bank.id,
        type=normalized_type,
        face_value=round(face_value, 2),
        purchase_price=purchase_price,
        current_price=purchase_price,
        purchase_day=current_day,
        maturity_day=maturity_day,
        coupon_rate=coupon_rate,
        status="held",
    )
    db.add(bond)
    bank.capital = round(float(bank.capital or 0.0) - purchase_price, 2)
    db.flush()
    return bond


def sell_bond(db: Session, bank: Bank, bond_id: int, current_day: int) -> float:
    bond = db.scalar(select(GovernmentBond).where(GovernmentBond.id == bond_id))
    if bond is None or bond.bank_id != bank.id or bond.status != "held":
        raise ValueError("Titulo nao encontrado ou indisponivel")

    sell_price = round(bond.current_price, 2)
    profit = round(sell_price - bond.purchase_price, 2)
    bond.status = "sold"
    bond.sold_price = sell_price
    bond.sold_day = current_day
    bank.capital = round(float(bank.capital or 0.0) + sell_price, 2)
    db.flush()
    return profit


def mark_to_market(db: Session, bank_id: int, current_day: int, selic: float, inflation: float) -> None:
    bonds = db.scalars(
        select(GovernmentBond).where(
            GovernmentBond.bank_id == bank_id,
            GovernmentBond.status == "held",
        )
    ).all()
    bank = db.get(Bank, bank_id)
    if bank is None:
        return

    selic_daily = _as_decimal(selic) / 252
    for bond in bonds:
        days_to_maturity = bond.maturity_day - current_day
        days_held = max(current_day - bond.purchase_day, 0)

        if days_to_maturity <= 0:
            maturity_value = round(
                bond.face_value * (1 + _as_decimal(inflation)) if bond.type == "NTNB" else bond.face_value,
                2,
            )
            bond.current_price = maturity_value
            bond.status = "matured"
            bond.sold_price = maturity_value
            bond.sold_day = current_day
            bank.capital = round(float(bank.capital or 0.0) + maturity_value, 2)
            continue

        if bond.type == "LFT":
            bond.current_price = calculate_lft_price(bond.face_value, selic_daily, days_held)
        elif bond.type == "LTN":
            bond.current_price = calculate_ltn_price(bond.face_value, selic, days_to_maturity)
        elif bond.type == "NTNB":
            bond.current_price = calculate_ntnb_price(
                bond.face_value,
                bond.coupon_rate or 0.06,
                inflation,
                days_to_maturity,
                selic,
            )

    db.flush()


def get_bond_portfolio(db: Session, bank_id: int) -> dict[str, object]:
    bonds = db.scalars(
        select(GovernmentBond)
        .where(
            GovernmentBond.bank_id == bank_id,
            GovernmentBond.status == "held",
        )
        .order_by(GovernmentBond.maturity_day.asc(), GovernmentBond.id.asc())
    ).all()
    total_invested = round(sum(bond.purchase_price for bond in bonds), 2)
    total_current = round(sum(bond.current_price for bond in bonds), 2)
    return {
        "bonds": bonds,
        "total_invested": total_invested,
        "total_current": total_current,
        "unrealized_pnl": round(total_current - total_invested, 2),
        "count": len(bonds),
    }
