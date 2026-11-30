import csv
import os
import secrets
from datetime import date, timedelta
from pathlib import Path

from app.database import DATA_DIR, SessionLocal, create_tables
from app.ml.service import train_model
from app.ml.synthetic_data import DEPARTMENTS, generate_employee_records
from app.utils.security import hash_password

EMPLOYEE_FIELDS = [
    "employee_id", "full_name", "email", "phone", "department_name", "designation",
    "joining_date", "employment_status", "salary", "gender", "age", "experience_years",
    "education", "work_location", "job_satisfaction", "overtime", "years_at_company",
    "performance_rating", "attrition",
]

ATTENDANCE_STATUSES = ["Present", "Late", "Half Day", "Absent"]
LEAVE_TYPES = ["Casual Leave", "Sick Leave", "Earned Leave", "Unpaid Leave", "Maternity/Paternity Leave"]


def _write_credentials(email: str, password: str, role: str) -> None:
    path = DATA_DIR / "demo_credentials.txt"
    existing = path.read_text(encoding="utf-8") if path.exists() else "Local development demo credentials\n"
    existing += f"{role}: {email} / {password}\n"
    path.write_text(existing, encoding="utf-8")
    os.chmod(path, 0o600)


def _ensure_users(db) -> None:
    from app.models import User

    if db.query(User).count():
        return
    admin_email = os.getenv("DEMO_ADMIN_EMAIL", "admin@workforceiq.local").strip().lower()
    hr_email = os.getenv("DEMO_HR_EMAIL", "hr@workforceiq.local").strip().lower()
    admin_password = os.getenv("DEMO_ADMIN_PASSWORD") or secrets.token_urlsafe(12)
    hr_password = os.getenv("DEMO_HR_PASSWORD") or secrets.token_urlsafe(12)

    db.add_all(
        [
            User(email=admin_email, full_name="Demo Administrator", hashed_password=hash_password(admin_password), role="admin"),
            User(email=hr_email, full_name="Demo HR Manager", hashed_password=hash_password(hr_password), role="hr_manager"),
        ]
    )
    db.commit()
    _write_credentials(admin_email, admin_password, "Administrator")
    _write_credentials(hr_email, hr_password, "HR Manager")


def _ensure_departments(db) -> dict[str, int]:
    from app.models import Department

    for department in DEPARTMENTS:
        if not db.query(Department).filter(Department.name == department["name"]).first():
            db.add(Department(**department))
    db.commit()
    return {department.name: department.id for department in db.query(Department).all()}


def _write_sample_csv(records: list[dict]) -> Path:
    path = DATA_DIR / "sample_employees.csv"
    with path.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.DictWriter(handle, fieldnames=EMPLOYEE_FIELDS)
        writer.writeheader()
        for record in records:
            writer.writerow({key: record[key] for key in EMPLOYEE_FIELDS})
    return path


def _seed_employees(db, department_ids: dict[str, int]) -> int:
    from app.models import Employee

    if db.query(Employee).count():
        return db.query(Employee).count()
    records = generate_employee_records(count=650, seed=2026)
    from datetime import datetime

    employees = []
    for record in records:
        values = {key: value for key, value in record.items() if key != "department_name"}
        values["department_id"] = department_ids[record["department_name"]]
        values["joining_date"] = (
            record["joining_date"] if isinstance(record["joining_date"], date) else datetime.strptime(record["joining_date"], "%Y-%m-%d").date()
        )
        employees.append(Employee(**values))
    db.add_all(employees)
    db.commit()
    _write_sample_csv(records)
    return len(employees)


def _seed_attendance(db) -> int:
    import random

    from app.models import Attendance, Employee

    if db.query(Attendance).count():
        return db.query(Attendance).count()
    rng = random.Random(404)
    employees = db.query(Employee).filter(Employee.employment_status != "Terminated").all()
    start = date.today() - timedelta(days=150)
    records = []
    for day_offset in range(151):
        current = start + timedelta(days=day_offset)
        if current.weekday() >= 5:
            continue
        for employee in employees:
            status = rng.choices(ATTENDANCE_STATUSES, weights=[82, 8, 6, 4])[0]
            hours = {"Present": rng.uniform(7.5, 9.5), "Late": rng.uniform(5.5, 7.5), "Half Day": rng.uniform(3.5, 5), "Absent": 0}[status]
            records.append(
                Attendance(
                    employee_id=employee.id,
                    date=current,
                    status=status,
                    working_hours=round(hours, 1),
                )
            )
    db.add_all(records)
    db.commit()
    return len(records)


def _seed_leaves(db) -> int:
    import random

    from app.models import Employee, LeaveRequest

    if db.query(LeaveRequest).count():
        return db.query(LeaveRequest).count()
    rng = random.Random(606)
    employees = db.query(Employee).filter(Employee.employment_status != "Terminated").all()
    records = []
    for index, employee in enumerate(employees):
        if index % 3:
            continue
        start = date.today() - timedelta(days=rng.randint(10, 170))
        duration = rng.randint(1, 5)
        status = rng.choices(["Approved", "Pending", "Rejected"], weights=[70, 18, 12])[0]
        records.append(
            LeaveRequest(
                employee_id=employee.id,
                leave_type=rng.choice(LEAVE_TYPES),
                start_date=start,
                end_date=start + timedelta(days=duration - 1),
                reason="Synthetic demonstration leave request.",
                status=status,
                reviewer_note="Reviewed in demo data." if status != "Pending" else None,
            )
        )
    db.add_all(records)
    db.commit()
    return len(records)


def seed() -> None:
    create_tables()
    db = SessionLocal()
    try:
        _ensure_users(db)
        department_ids = _ensure_departments(db)
        employee_count = _seed_employees(db, department_ids)
        attendance_count = _seed_attendance(db)
        leave_count = _seed_leaves(db)
        print(f"Seeded departments: {len(department_ids)}")
        print(f"Seeded employees: {employee_count}")
        print(f"Seeded attendance records: {attendance_count}")
        print(f"Seeded leave requests: {leave_count}")
        print(f"Sample CSV: {DATA_DIR / 'sample_employees.csv'}")
        print(f"Demo credentials: {DATA_DIR / 'demo_credentials.txt'}")
    finally:
        db.close()
    metrics = train_model()
    print(
        "Model trained: "
        f"accuracy={metrics['accuracy']}, precision={metrics['precision']}, "
        f"recall={metrics['recall']}, f1={metrics['f1_score']}"
    )


if __name__ == "__main__":
    seed()
