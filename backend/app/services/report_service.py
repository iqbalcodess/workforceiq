from datetime import date, datetime
from io import BytesIO
import re

import pandas as pd
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app import models

REPORT_TYPES = {"employees", "departments", "attendance", "leaves", "salary", "attrition"}


DANGEROUS_PREFIX = re.compile(r"^(?:[=@\t\r]|[+-](?![\d.]))")


def _safe_cell(value):
    if isinstance(value, str) and DANGEROUS_PREFIX.match(value):
        return f"'{value}"
    return value


def _records_to_frame(rows: list[dict], columns: list[str] | None = None) -> pd.DataFrame:
    frame = pd.DataFrame(rows, columns=columns)
    for column in frame.columns:
        if frame[column].map(lambda value: isinstance(value, (date, datetime))).any():
            frame[column] = frame[column].apply(lambda value: value.isoformat() if value else None)
        if frame[column].dtype == object:
            frame[column] = frame[column].apply(_safe_cell)
    return frame


def build_report(
    db: Session,
    report_type: str,
    department_id: int | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
) -> pd.DataFrame:
    if report_type not in REPORT_TYPES:
        raise ValueError("Unsupported report type")

    if report_type == "employees":
        query = db.query(models.Employee, models.Department).join(
            models.Department, models.Employee.department_id == models.Department.id
        )
        if department_id:
            query = query.filter(models.Employee.department_id == department_id)
        rows = [
            {
                "employee_id": employee.employee_id,
                "full_name": employee.full_name,
                "email": employee.email,
                "phone": employee.phone,
                "department": department.name,
                "designation": employee.designation,
                "joining_date": employee.joining_date,
                "employment_status": employee.employment_status,
                "salary": employee.salary,
                "gender": employee.gender,
                "age": employee.age,
                "experience_years": employee.experience_years,
                "education": employee.education,
                "work_location": employee.work_location,
                "job_satisfaction": employee.job_satisfaction,
                "overtime": employee.overtime,
                "years_at_company": employee.years_at_company,
                "performance_rating": employee.performance_rating,
                "attrition": employee.attrition,
            }
            for employee, department in query.order_by(models.Employee.employee_id).all()
        ]
        return _records_to_frame(rows)

    if report_type == "departments":
        rows = []
        query = db.query(models.Department)
        if department_id:
            query = query.filter(models.Department.id == department_id)
        for department in query.order_by(models.Department.name).all():
            employees = (
                db.query(models.Employee)
                .filter(models.Employee.department_id == department.id)
                .all()
            )
            salaries = [employee.salary for employee in employees]
            rows.append(
                {
                    "department": department.name,
                    "manager": department.manager,
                    "budget": department.budget,
                    "employee_count": len(employees),
                    "active_count": sum(1 for item in employees if item.employment_status == "Active"),
                    "total_salary": round(sum(salaries), 2),
                    "average_salary": round(sum(salaries) / len(salaries), 2) if salaries else 0,
                    "attrition_count": sum(1 for item in employees if item.attrition),
                    "attrition_rate": round(sum(1 for item in employees if item.attrition) / len(employees) * 100, 1) if employees else 0,
                }
            )
        return _records_to_frame(rows)

    if report_type == "attendance":
        query = db.query(models.Attendance, models.Employee, models.Department).join(
            models.Employee, models.Attendance.employee_id == models.Employee.id
        ).join(models.Department, models.Employee.department_id == models.Department.id)
        if department_id:
            query = query.filter(models.Department.id == department_id)
        if start_date:
            query = query.filter(models.Attendance.date >= start_date)
        if end_date:
            query = query.filter(models.Attendance.date <= end_date)
        rows = [
            {
                "employee_id": employee.employee_id,
                "employee_name": employee.full_name,
                "department": department.name,
                "date": record.date,
                "status": record.status,
                "working_hours": record.working_hours,
                "note": record.note or "",
            }
            for record, employee, department in query.order_by(models.Attendance.date.desc()).all()
        ]
        return _records_to_frame(rows)

    if report_type == "leaves":
        query = db.query(models.LeaveRequest, models.Employee, models.Department).join(
            models.Employee, models.LeaveRequest.employee_id == models.Employee.id
        ).join(models.Department, models.Employee.department_id == models.Department.id)
        if department_id:
            query = query.filter(models.Department.id == department_id)
        if start_date:
            query = query.filter(models.LeaveRequest.start_date >= start_date)
        if end_date:
            query = query.filter(models.LeaveRequest.end_date <= end_date)
        rows = [
            {
                "employee_id": employee.employee_id,
                "employee_name": employee.full_name,
                "department": department.name,
                "leave_type": leave.leave_type,
                "start_date": leave.start_date,
                "end_date": leave.end_date,
                "days": (leave.end_date - leave.start_date).days + 1,
                "reason": leave.reason,
                "status": leave.status,
                "reviewer_note": leave.reviewer_note or "",
            }
            for leave, employee, department in query.order_by(models.LeaveRequest.start_date.desc()).all()
        ]
        return _records_to_frame(rows)

    frame = build_report(db, "employees", department_id, start_date, end_date)
    if report_type == "salary":
        columns = ["employee_id", "full_name", "department", "designation", "experience_years", "salary", "employment_status"]
    else:
        columns = ["employee_id", "full_name", "department", "designation", "experience_years", "job_satisfaction", "overtime", "years_at_company", "performance_rating", "attrition"]
    return frame.reindex(columns=columns)


def report_response(frame: pd.DataFrame, filename: str, export_format: str) -> StreamingResponse:
    timestamp = datetime.now().strftime("%Y%m%d_%H%M")
    safe_name = filename.replace(" ", "_").lower()
    if export_format == "csv":
        content = frame.to_csv(index=False).encode("utf-8-sig")
        media_type = "text/csv; charset=utf-8"
        extension = "csv"
    else:
        buffer = BytesIO()
        with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
            frame.to_excel(writer, index=False, sheet_name="Report")
            worksheet = writer.sheets["Report"]
            for column_cells in worksheet.columns:
                length = max(len(str(cell.value or "")) for cell in column_cells)
                worksheet.column_dimensions[column_cells[0].column_letter].width = min(max(length + 2, 12), 42)
        content = buffer.getvalue()
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        extension = "xlsx"
    return StreamingResponse(
        BytesIO(content),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{safe_name}_{timestamp}.{extension}"'},
    )
