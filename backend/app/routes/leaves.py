from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session, joinedload
from sqlalchemy.sql import func

from app import models
from app.database import get_db
from app.schemas.leaves import LeaveCreate, LeaveListOut, LeaveOut, LeaveStatusUpdate
from app.services.auth_service import current_user, write_user

router = APIRouter(prefix="/leaves", tags=["Leave Management"])


def leave_out(record: models.LeaveRequest) -> LeaveOut:
    days = (record.end_date - record.start_date).days + 1
    return LeaveOut(
        id=record.id,
        employee_id=record.employee_id,
        leave_type=record.leave_type,
        start_date=record.start_date,
        end_date=record.end_date,
        reason=record.reason,
        status=record.status,
        reviewer_note=record.reviewer_note,
        applied_at=record.applied_at,
        reviewed_at=record.reviewed_at,
        employee_name=record.employee.full_name if record.employee else None,
        employee_code=record.employee.employee_id if record.employee else None,
        department=record.employee.department.name if record.employee and record.employee.department else None,
        days=days,
    )


@router.get("", response_model=LeaveListOut)
def list_leaves(
    status_filter: str | None = Query(default=None, alias="status"),
    leave_type: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    db: Session = Depends(get_db),
    user=Depends(current_user),
):
    query = db.query(models.LeaveRequest).options(
        joinedload(models.LeaveRequest.employee).joinedload(models.Employee.department)
    )
    if status_filter:
        query = query.filter(models.LeaveRequest.status == status_filter)
    if leave_type:
        query = query.filter(models.LeaveRequest.leave_type == leave_type)
    if start_date:
        query = query.filter(models.LeaveRequest.start_date >= start_date)
    if end_date:
        query = query.filter(models.LeaveRequest.end_date <= end_date)

    total = query.count()
    records = (
        query.order_by(models.LeaveRequest.applied_at.desc(), models.LeaveRequest.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )
    return {
        "items": [leave_out(record) for record in records],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, (total + page_size - 1) // page_size),
    }


@router.get("/stats")
def leave_stats(db: Session = Depends(get_db), user=Depends(current_user)):
    rows = (
        db.query(models.LeaveRequest.status, func.count(models.LeaveRequest.id))
        .group_by(models.LeaveRequest.status)
        .all()
    )
    by_type = (
        db.query(models.LeaveRequest.leave_type, func.count(models.LeaveRequest.id))
        .filter(models.LeaveRequest.status == "Approved")
        .group_by(models.LeaveRequest.leave_type)
        .all()
    )
    return {
        "by_status": {status: count for status, count in rows},
        "approved_by_type": {leave_type: count for leave_type, count in by_type},
    }


@router.post("", response_model=LeaveOut, status_code=status.HTTP_201_CREATED)
def create_leave(
    payload: LeaveCreate, db: Session = Depends(get_db), user=Depends(write_user)
):
    employee = db.query(models.Employee).filter(models.Employee.id == payload.employee_id).first()
    if not employee:
        raise HTTPException(status_code=404, detail="Employee not found")
    record = models.LeaveRequest(**payload.model_dump())
    db.add(record)
    db.commit()
    db.refresh(record)
    return leave_out(record)


@router.put("/{leave_id}/status", response_model=LeaveOut)
def update_leave_status(
    leave_id: int,
    payload: LeaveStatusUpdate,
    db: Session = Depends(get_db),
    user=Depends(write_user),
):
    record = db.query(models.LeaveRequest).filter(models.LeaveRequest.id == leave_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Leave request not found")
    if record.status != "Pending":
        raise HTTPException(status_code=409, detail="This leave request has already been reviewed")
    record.status = payload.status
    record.reviewer_note = payload.reviewer_note
    record.reviewed_at = func.now()
    db.commit()
    db.refresh(record)
    return leave_out(record)
