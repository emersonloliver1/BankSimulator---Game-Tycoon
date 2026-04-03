from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.engine.client_generator import generate_brazilian_name
from app.engine.guiche import process_guiche_tick
from app.engine.interbank import create_manual_interbank_loan, get_interbank_summary
from app.engine.simulation_service import train_employee as train_employee_service
from app.models.bank import Bank
from app.models.client import Account, Client
from app.models.employee import Employee
from app.models.game import GameEvent, GameSession, WeeklyGoal
from app.models.loan import Loan, Product
from app.schemas.branch import EmployeeTrainingRequest
from app.schemas.bank import (
    BankRead,
    EmployeeActionResponse,
    EmployeeRead,
    EmployeesResponse,
    EventsResponse,
    FinancialsResponse,
    GuicheTickResponse,
    GoalsResponse,
    HireEmployeeRequest,
    ProductRead,
    ProductsResponse,
)
from app.schemas.game import EventRead, GoalRead


router = APIRouter(prefix="/game", tags=["bank"])


ROLE_SALARY = {"teller": 3200.0, "analyst": 5200.0, "manager": 7800.0, "director": 12000.0}

DESK_BASE_COST = 25_000.0
DESK_COST_INCREMENT = 10_000.0  # each additional desk gets more expensive


def _get_session_with_bank(db: Session, session_id: int) -> GameSession:
    session = db.execute(
        select(GameSession)
        .options(joinedload(GameSession.bank).joinedload(Bank.agencies), joinedload(GameSession.bank).joinedload(Bank.products), joinedload(GameSession.goals), joinedload(GameSession.events))
        .where(GameSession.id == session_id)
    ).unique().scalar_one_or_none()
    if session is None:
        raise HTTPException(status_code=404, detail="Session not found")
    return session


@router.get("/{session_id}/bank", response_model=BankRead)
def get_bank(session_id: int, db: Session = Depends(get_db)) -> BankRead:
    session = _get_session_with_bank(db, session_id)
    return BankRead.model_validate(session.bank)


@router.get("/{session_id}/financials", response_model=FinancialsResponse)
def get_financials(session_id: int, db: Session = Depends(get_db)) -> FinancialsResponse:
    session = _get_session_with_bank(db, session_id)
    clients = db.scalars(select(Client).where(Client.game_session_id == session_id)).all()
    total_revenue = round(sum((client.demand_details or {}).get("service_result", {}).get("revenue", 0.0) for client in clients), 2)
    total_accounts = db.scalar(
        select(func.count(Account.id)).join(Client, Client.id == Account.client_id).where(Client.game_session_id == session_id)
    )
    active_loans = db.scalar(
        select(func.count(Loan.id)).join(Client, Client.id == Loan.client_id).where(Client.game_session_id == session_id, Loan.status == "active")
    )
    return FinancialsResponse(
        capital=session.bank.capital,
        deposit_liabilities=session.bank.deposit_liabilities,
        cdb_liabilities=session.bank.cdb_liabilities,
        valuation=session.bank.valuation,
        reputation=session.bank.reputation,
        total_clients=len(clients),
        total_accounts=total_accounts or 0,
        active_loans=active_loans or 0,
        total_revenue=total_revenue,
    )


@router.get("/{session_id}/employees", response_model=EmployeesResponse)
def list_employees(session_id: int, db: Session = Depends(get_db)) -> EmployeesResponse:
    session = _get_session_with_bank(db, session_id)
    agency = session.bank.agencies[0]
    return EmployeesResponse(employees=[EmployeeRead.model_validate(employee) for employee in agency.employees])


@router.post("/{session_id}/employee/hire", response_model=EmployeeActionResponse)
def hire_employee(session_id: int, payload: HireEmployeeRequest, db: Session = Depends(get_db)) -> EmployeeActionResponse:
    session = _get_session_with_bank(db, session_id)
    agency = session.bank.agencies[0]
    if payload.role == "teller":
        current_tellers = sum(1 for employee in agency.employees if employee.role == "teller")
        if current_tellers >= agency.max_tellers:
            raise HTTPException(status_code=400, detail=f"Limite de atendentes atingido ({agency.max_tellers})")
    employee = Employee(
        agency_id=agency.id,
        name=payload.name or generate_brazilian_name(),
        role=payload.role,
        salary=payload.salary or ROLE_SALARY.get(payload.role, 3200.0),
        skill=55,
        motivation=72,
    )
    db.add(employee)
    session.bank.capital = round(session.bank.capital - (employee.salary * 0.6), 2)
    db.commit()
    db.refresh(employee)
    return EmployeeActionResponse(success=True, message="Employee hired", employee=EmployeeRead.model_validate(employee))


@router.post("/{session_id}/employee/{employee_id}/fire", response_model=EmployeeActionResponse)
def fire_employee(session_id: int, employee_id: int, db: Session = Depends(get_db)) -> EmployeeActionResponse:
    session = _get_session_with_bank(db, session_id)
    agency_id = session.bank.agencies[0].id
    employee = db.scalar(select(Employee).where(Employee.id == employee_id, Employee.agency_id == agency_id))
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    db.delete(employee)
    db.commit()
    return EmployeeActionResponse(success=True, message="Employee fired")


@router.post("/{session_id}/employee/{employee_id}/train", response_model=EmployeeActionResponse)
def train_employee(
    session_id: int,
    employee_id: int,
    payload: EmployeeTrainingRequest | None = None,
    db: Session = Depends(get_db),
) -> EmployeeActionResponse:
    session = _get_session_with_bank(db, session_id)
    agency_id = session.bank.agencies[0].id
    employee = db.scalar(select(Employee).where(Employee.id == employee_id, Employee.agency_id == agency_id))
    if employee is None:
        raise HTTPException(status_code=404, detail="Employee not found")
    try:
        training_type = "general" if payload is None else payload.training_type
        train_employee_service(db, employee, training_type, session.bank)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    db.commit()
    db.refresh(employee)
    return EmployeeActionResponse(success=True, message="Employee trained", employee=EmployeeRead.model_validate(employee))


@router.post("/{session_id}/agency/buy-desk")
def buy_desk(session_id: int, db: Session = Depends(get_db)):
    session = _get_session_with_bank(db, session_id)
    agency = session.bank.agencies[0]
    cost = DESK_BASE_COST + (agency.max_tellers - 3) * DESK_COST_INCREMENT
    if session.bank.capital < cost:
        raise HTTPException(status_code=400, detail=f"Capital insuficiente. Custo: R$ {cost:,.2f}")
    session.bank.capital = round(session.bank.capital - cost, 2)
    agency.max_tellers += 1
    db.commit()
    return {
        "success": True,
        "new_max_tellers": agency.max_tellers,
        "cost": cost,
        "next_cost": cost + DESK_COST_INCREMENT,
        "message": f"Novo guiche adquirido! Total: {agency.max_tellers}",
    }


@router.post("/{session_id}/guiche/tick", response_model=GuicheTickResponse)
def guiche_tick(session_id: int, db: Session = Depends(get_db)) -> GuicheTickResponse:
    try:
        result = process_guiche_tick(db, session_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return GuicheTickResponse(**result)


@router.get("/{session_id}/products", response_model=ProductsResponse)
def list_products(session_id: int, db: Session = Depends(get_db)) -> ProductsResponse:
    session = _get_session_with_bank(db, session_id)
    return ProductsResponse(products=[ProductRead.model_validate(product) for product in session.bank.products])


@router.get("/{session_id}/goals", response_model=GoalsResponse)
def list_goals(session_id: int, db: Session = Depends(get_db)) -> GoalsResponse:
    goal_rows = db.scalars(select(WeeklyGoal).where(WeeklyGoal.game_session_id == session_id)).all()
    goal_models = [GoalRead.model_validate(goal) for goal in goal_rows]
    return GoalsResponse(goals=goal_models)


@router.get("/{session_id}/events", response_model=EventsResponse)
def list_events(session_id: int, db: Session = Depends(get_db)) -> EventsResponse:
    event_rows = db.scalars(select(GameEvent).where(GameEvent.game_session_id == session_id)).all()
    event_models = [EventRead.model_validate(event) for event in event_rows]
    return EventsResponse(events=event_models)


# Interbank endpoints


@router.get("/{session_id}/interbank")
def get_interbank_status(session_id: int, db: Session = Depends(get_db)):
    session = _get_session_with_bank(db, session_id)
    return get_interbank_summary(db, session.bank_id, session.bank.valuation, session.selic_rate)


@router.post("/{session_id}/interbank/borrow")
def borrow_interbank(session_id: int, amount: float, term_days: int, db: Session = Depends(get_db)):
    session = _get_session_with_bank(db, session_id)
    result = create_manual_interbank_loan(
        db, session.bank_id, session.selic_rate,
        amount, term_days, session.current_day, session.week_number, session.bank.valuation,
    )
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result["message"])
    db.commit()
    return result
