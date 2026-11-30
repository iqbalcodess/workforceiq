from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session
from sqlalchemy.sql import case, func

from app import models
from app.database import get_db
from app.schemas.department import DepartmentCreate, DepartmentOut, DepartmentUpdate
from app.services.auth_service import current_user, write_user

router = APIRouter(prefix="/departments", tags=["Departments"])


def _department_stats(db: Session, department_ids: list[int] | None = None) -> dict[int, dict]:
    query = db.query(
        models.Employee.department_id,
        func.count(models.Employee.id),
        func.coalesce(func.sum(case((models.Employee.employment_status == "Active", 1), else_=0)), 0),
        func.coalesce(func.sum(models.Employee.salary), 0),
        func.avg(models.Employee.salary),
    )
    if department_ids is not None:
        query = query.filter(models.Employee.department_id.in_(department_ids))
    rows = query.group_by(models.Employee.department_id).all()
    return {
        department_id: {
            "count": int(count),
            "active": int(active),
            "total_salary": float(total_salary),
            "average_salary": float(average or 0),
        }
        for department_id, count, active, total_salary, average in rows
    }


def department_payload(db: Session, department: models.Department, stats: dict[int, dict] | None = None) -> DepartmentOut:
    summary = (stats or _department_stats(db, [department.id])).get(
        department.id,
        {"count": 0, "active": 0, "total_salary": 0, "average_salary": 0},
    )
    return DepartmentOut(
        id=department.id,
        name=department.name,
        manager=department.manager,
        budget=department.budget,
        employee_count=summary["count"],
        active_count=summary["active"],
        total_salary=round(summary["total_salary"], 2),
        average_salary=round(summary["average_salary"], 2),
    )


@router.get("", response_model=list[DepartmentOut])
def list_departments(db: Session = Depends(get_db), user=Depends(current_user)):
    departments = db.query(models.Department).order_by(models.Department.name.asc()).all()
    stats = _department_stats(db, [department.id for department in departments]) if departments else {}
    return [department_payload(db, department, stats) for department in departments]


@router.get("/{department_id}", response_model=DepartmentOut)
def get_department(
    department_id: int, db: Session = Depends(get_db), user=Depends(current_user)
):
    department = db.query(models.Department).filter(models.Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    return department_payload(db, department)


@router.post("", response_model=DepartmentOut, status_code=status.HTTP_201_CREATED)
def create_department(
    payload: DepartmentCreate, db: Session = Depends(get_db), user=Depends(write_user)
):
    department = models.Department(**payload.model_dump())
    db.add(department)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Department name already exists") from exc
    db.refresh(department)
    return department_payload(db, department)


@router.put("/{department_id}", response_model=DepartmentOut)
def update_department(
    department_id: int,
    payload: DepartmentUpdate,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    department = db.query(models.Department).filter(models.Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    for key, value in payload.model_dump(exclude_unset=True).items():
        setattr(department, key, value)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(status_code=409, detail="Department name already exists") from exc
    db.refresh(department)
    return department_payload(db, department)


@router.delete("/{department_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_department(
    department_id: int, db: Session = Depends(get_db), user=Depends(write_user)
):
    department = db.query(models.Department).filter(models.Department.id == department_id).first()
    if not department:
        raise HTTPException(status_code=404, detail="Department not found")
    employee_count = (
        db.query(models.Employee).filter(models.Employee.department_id == department_id).count()
    )
    if employee_count:
        raise HTTPException(
            status_code=409,
            detail="Reassign or remove employees before deleting this department",
        )
    db.delete(department)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409,
            detail="Reassign or remove employees before deleting this department",
        ) from exc
    return Response(status_code=status.HTTP_204_NO_CONTENT)
