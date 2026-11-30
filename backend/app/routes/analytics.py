from datetime import date

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.analytics import service
from app.database import get_db
from app.services.auth_service import current_user

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get("/overview")
def overview(
    department_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.overview(db, department_id, start_date, end_date)


@router.get("/departments")
def departments(
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.departments(db, department_id)


@router.get("/attrition")
def attrition(
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.attrition(db, department_id)


@router.get("/salary")
def salary(
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.salary_analysis(db, department_id)


@router.get("/hiring-trends")
def hiring_trends(
    department_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    months: int = Query(default=24, ge=3, le=60),
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.hiring_trends(db, department_id, start_date, end_date, months)


@router.get("/distributions")
def distributions(
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.distributions(db, department_id)


@router.get("/attendance")
def attendance(
    start_date: date | None = None,
    end_date: date | None = None,
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.attendance_overview(db, start_date, end_date, department_id)


@router.get("/charts")
def charts(
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    return service.chart_figures(db, department_id)
