from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, contains_eager, joinedload

from app import models
from app.database import get_db
from app.schemas.attendance import AttendanceCreate, AttendanceListOut, AttendanceOut
from app.services.auth_service import current_user, write_user

router = APIRouter(prefix="/attendance", tags=["Attendance"])


def attendance_out(record: models.Attendance) -> AttendanceOut:
    return AttendanceOut(
        id=record.id,
        employee_id=record.employee_id,
        date=record.date,
        status=record.status,
        working_hours=record.working_hours,
        note=record.note,
        employee_name=record.employee.full_name if record.employee else None,
        employee_code=record.employee.employee_id if record.employee else None,
        department=record.employee.department.name if record.employee and record.employee.department else None,
    )


@router.get("", response_model=AttendanceListOut)
def list_attendance(
    start_date: date | None = None,
    end_date: date | None = None,
    employee_id: int | None = None,
    department_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    if department_id:
        query = (
            db.query(models.Attendance)
            .join(models.Employee)
            .join(models.Department)
            .options(
                contains_eager(models.Attendance.employee)
                .contains_eager(models.Employee.department)
            )
        )
    else:
        query = db.query(models.Attendance).options(
            joinedload(models.Attendance.employee).joinedload(models.Employee.department)
        )
    if start_date:
        query = query.filter(models.Attendance.date >= start_date)
    if end_date:
        query = query.filter(models.Attendance.date <= end_date)
    if employee_id:
        query = query.filter(models.Attendance.employee_id == employee_id)
    if department_id:
        query = query.filter(models.Employee.department_id == department_id)
    if status_filter:
        query = query.filter(models.Attendance.status == status_filter)

    total = query.count()
    records = (
        query.order_by(models.Attendance.date.desc(), models.Attendance.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "items": [attendance_out(record) for record in records],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/stats")
def attendance_stats(
    start_date: date | None = None,
    end_date: date | None = None,
    department_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    query = db.query(models.Attendance, models.Employee, models.Department).join(
        models.Employee, models.Attendance.employee_id == models.Employee.id
    ).join(models.Department, models.Employee.department_id == models.Department.id)
    if start_date:
        query = query.filter(models.Attendance.date >= start_date)
    if end_date:
        query = query.filter(models.Attendance.date <= end_date)
    if department_id:
        query = query.filter(models.Department.id == department_id)
    if status_filter:
        query = query.filter(models.Attendance.status == status_filter)

    totals = {"Present": 0, "Absent": 0, "Late": 0, "Half Day": 0}
    by_department: dict[str, dict] = {}
    total_hours = 0.0
    for record, employee, department in query.all():
        totals[record.status] = totals.get(record.status, 0) + 1
        total_hours += record.working_hours
        entry = by_department.setdefault(
            department.name,
            {"department": department.name, "total": 0, "present": 0, "late": 0, "hours": 0.0},
        )
        entry["total"] += 1
        entry["present"] += 1 if record.status == "Present" else 0
        entry["late"] += 1 if record.status == "Late" else 0
        entry["hours"] += record.working_hours

    entries = sorted(by_department.values(), key=lambda item: item["total"], reverse=True)
    for entry in entries:
        entry["attendance_rate"] = round(entry["present"] / entry["total"] * 100, 1) if entry["total"] else 0
        entry["hours"] = round(entry["hours"], 1)

    all_records = sum(totals.values())
    return {
        "totals": totals,
        "total_records": all_records,
        "attendance_rate": round(totals.get("Present", 0) / all_records * 100, 1) if all_records else 0,
        "average_hours": round(total_hours / all_records, 1) if all_records else 0,
        "by_department": entries,
    }


@router.post("", response_model=AttendanceOut, status_code=status.HTTP_201_CREATED)
def create_attendance(
    payload: AttendanceCreate, db: Session = Depends(get_db), user=Depends(write_user)
):
    employee = db.query(models.Employee).filter(models.Employee.id == payload.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    record = models.Attendance(**payload.model_dump())
    db.add(record)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=409, detail="Attendance for this employee and date already exists"
        ) from exc
    db.refresh(record)
    return attendance_out(record)
