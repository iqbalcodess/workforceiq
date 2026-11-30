from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.services.auth_service import write_user
from app.services.report_service import REPORT_TYPES, build_report, report_response

router = APIRouter(prefix="/reports", tags=["Reports"])


def _generate(report_type: str, export_format: str, department_id, start_date, end_date, db):
    try:
        frame = build_report(db, report_type, department_id, start_date, end_date)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    return report_response(frame, f"workforceiq_{report_type}_report", export_format)


@router.get("/employees")
def employees_report(
    format: Literal["csv", "xlsx"] = "csv",
    department_id: int | None = None,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    return _generate("employees", format, department_id, None, None, db)


@router.get("/attendance")
def attendance_report(
    format: Literal["csv", "xlsx"] = "csv",
    department_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    return _generate("attendance", format, department_id, start_date, end_date, db)


@router.get("/{report_type}")
def generic_report(
    report_type: str,
    format: Literal["csv", "xlsx"] = "csv",
    department_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    if report_type not in REPORT_TYPES:
        raise HTTPException(status_code=404, detail="Report type not found")
    return _generate(report_type, format, department_id, start_date, end_date, db)
