from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app import models
from app.database import get_db
from app.schemas.employee import EmployeeCreate, EmployeeListOut, EmployeeOut, EmployeeUpdate
from app.services.auth_service import current_user, write_user

router = APIRouter(prefix="/employees", tags=["Employees"])

SORTABLE = {
    "full_name": models.Employee.full_name,
    "employee_id": models.Employee.employee_id,
    "joining_date": models.Employee.joining_date,
    "salary": models.Employee.salary,
    "experience_years": models.Employee.experience_years,
    "employment_status": models.Employee.employment_status,
    "created_at": models.Employee.created_at,
}


def get_employee_or_404(db: Session, employee_pk: int) -> models.Employee:
    employee = (
        db.query(models.Employee)
        .options(joinedload(models.Employee.department))
        .filter(models.Employee.id == employee_pk)
        .first()
    )
    if not employee:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Employee not found")
    return employee


def sync_attrition(employee: models.Employee) -> None:
    employee.attrition = employee.employment_status == "Terminated"


@router.get("", response_model=EmployeeListOut)
def list_employees(
    search: str = "",
    department_id: int | None = None,
    employment_status: str | None = None,
    sort_by: str = "full_name",
    sort_dir: str = "asc",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user: models.User = Depends(current_user),
):
    query = db.query(models.Employee).options(joinedload(models.Employee.department))
    if search.strip():
        term = f"%{search.strip()}%"
        query = query.filter(
            models.Employee.full_name.ilike(term)
            | models.Employee.employee_id.ilike(term)
            | models.Employee.email.ilike(term)
            | models.Employee.designation.ilike(term)
        )
    if department_id is not None:
        query = query.filter(models.Employee.department_id == department_id)
    if employment_status:
        query = query.filter(models.Employee.employment_status == employment_status)

    total = query.count()
    sort_column = SORTABLE.get(sort_by, models.Employee.full_name)
    order = sort_column.desc() if sort_dir.lower() == "desc" else sort_column.asc()
    employees = (
        query.order_by(order, models.Employee.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "items": employees,
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/{employee_pk}", response_model=EmployeeOut)
def get_employee(employee_pk: int, db: Session = Depends(get_db), user=Depends(current_user)):
    return get_employee_or_404(db, employee_pk)


@router.post("", response_model=EmployeeOut, status_code=status.HTTP_201_CREATED)
def create_employee(
    payload: EmployeeCreate, db: Session = Depends(get_db), user=Depends(write_user)
):
    if not db.query(models.Department).filter(models.Department.id == payload.department_id).first():
        raise HTTPException(status_code=400, detail="Department does not exist")

    employee = models.Employee(**payload.model_dump())
    sync_attrition(employee)
    db.add(employee)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "employees.employee_id" in str(exc) or "employee_id" in str(exc):
            raise HTTPException(status_code=409, detail="Employee ID already exists") from exc
        raise HTTPException(status_code=409, detail="Email address already exists") from exc
    db.refresh(employee)
    return employee


@router.put("/{employee_pk}", response_model=EmployeeOut)
def update_employee(
    employee_pk: int,
    payload: EmployeeUpdate,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    employee = get_employee_or_404(db, employee_pk)
    values = {
        key: value
        for key, value in payload.model_dump(exclude_unset=True).items()
        if value is not None and key != "attrition"
    }
    if "department_id" in values and not db.query(models.Department).filter(
        models.Department.id == values["department_id"]
    ).first():
        raise HTTPException(status_code=400, detail="Department does not exist")

    for key, value in values.items():
        setattr(employee, key, value)
    sync_attrition(employee)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        if "employee_id" in str(exc):
            raise HTTPException(status_code=409, detail="Employee ID already exists") from exc
        raise HTTPException(status_code=409, detail="Email address already exists") from exc
    db.refresh(employee)
    return employee


@router.delete("/{employee_pk}", status_code=status.HTTP_204_NO_CONTENT)
def delete_employee(
    employee_pk: int, db: Session = Depends(get_db), user=Depends(write_user)
):
    employee = get_employee_or_404(db, employee_pk)
    db.delete(employee)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
