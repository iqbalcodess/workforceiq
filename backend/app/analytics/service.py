from datetime import date, datetime, timedelta
import json

from fastapi import HTTPException
import numpy as np
import pandas as pd
import plotly.graph_objects as go
from sqlalchemy.orm import Session, selectinload

from app import models

EMPLOYEE_COLUMNS = [
    "id", "employee_id", "full_name", "email", "department_id", "designation",
    "joining_date", "employment_status", "salary", "gender", "age",
    "experience_years", "education", "work_location", "job_satisfaction",
    "overtime", "years_at_company", "performance_rating", "attrition",
]


def _round(value, digits=2):
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return 0
    return round(float(value), digits)


def _validate_range(start_date: date | None, end_date: date | None) -> None:
    if start_date and end_date and end_date < start_date:
        raise HTTPException(status_code=400, detail="End date cannot be before start date")


def employee_dataframe(db: Session, department_id: int | None = None) -> pd.DataFrame:
    query = db.query(models.Employee).options(selectinload(models.Employee.department))
    if department_id:
        query = query.filter(models.Employee.department_id == department_id)
    rows = []
    for employee in query.all():
        row = {column: getattr(employee, column) for column in EMPLOYEE_COLUMNS}
        row["department"] = employee.department.name if employee.department else "Unassigned"
        rows.append(row)
    if not rows:
        return pd.DataFrame(columns=EMPLOYEE_COLUMNS + ["department"])
    df = pd.DataFrame(rows)
    df["joining_date"] = pd.to_datetime(df["joining_date"], errors="coerce")
    return df


def _group_metric(df: pd.DataFrame, column: str, label: str = "name") -> list[dict]:
    if df.empty or column not in df.columns:
        return []
    grouped = (
        df.groupby(column, dropna=False)
        .agg(count=("id", "size"), attrition=("attrition", "sum"), average_salary=("salary", "mean"))
        .reset_index()
        .sort_values("count", ascending=False)
    )
    return [
        {
            label: str(row[column]),
            "count": int(row["count"]),
            "attrition_count": int(row["attrition"]),
            "attrition_rate": _round(row["attrition"] / row["count"] * 100, 1),
            "average_salary": _round(row["average_salary"]),
        }
        for _, row in grouped.iterrows()
    ]


def _bucket(value: float, edges: list[float], labels: list[str]) -> str:
    for index, edge in enumerate(edges):
        if value < edge:
            return labels[index]
    return labels[-1]


def overview(db: Session, department_id: int | None = None, start_date: date | None = None, end_date: date | None = None) -> dict:
    _validate_range(start_date, end_date)
    df = employee_dataframe(db, department_id)
    departments_query = db.query(models.Department)
    total_departments = departments_query.count() if not department_id else 1
    start = start_date or date.today() - timedelta(days=30)
    end = end_date or date.today()
    new_hires = (
        df["joining_date"].between(pd.Timestamp(start), pd.Timestamp(end)).sum() if not df.empty else 0
    )
    return {
        "total_employees": int(len(df)),
        "active_employees": int((df["employment_status"] == "Active").sum()) if not df.empty else 0,
        "departments": int(total_departments),
        "attrition_rate": _round(df["attrition"].mean() * 100, 1) if not df.empty else 0,
        "average_salary": _round(df["salary"].mean()) if not df.empty else 0,
        "new_hires": int(new_hires),
        "total_payroll": _round(df["salary"].sum()) if not df.empty else 0,
        "period": {"start": start.isoformat(), "end": end.isoformat()},
        "data_source": "Synthetic demonstration records stored in SQLite",
    }


def departments(db: Session, department_id: int | None = None) -> list[dict]:
    df = employee_dataframe(db, department_id)
    result = []
    query = db.query(models.Department)
    if department_id:
        query = query.filter(models.Department.id == department_id)
    for department in query.order_by(models.Department.name).all():
        subset = df[df["department_id"] == department.id] if not df.empty else df
        result.append(
            {
                "id": department.id,
                "name": department.name,
                "manager": department.manager,
                "budget": _round(department.budget),
                "employee_count": int(len(subset)),
                "active_count": int((subset["employment_status"] == "Active").sum()) if not subset.empty else 0,
                "attrition_count": int(subset["attrition"].sum()) if not subset.empty else 0,
                "attrition_rate": _round(subset["attrition"].mean() * 100, 1) if not subset.empty else 0,
                "total_salary": _round(subset["salary"].sum()) if not subset.empty else 0,
                "average_salary": _round(subset["salary"].mean()) if not subset.empty else 0,
                "budget_utilization": _round(subset["salary"].sum() / department.budget * 100, 1)
                if department.budget and not subset.empty
                else 0,
            }
        )
    return result


def _insights(df: pd.DataFrame) -> list[str]:
    insights = []
    if df.empty:
        return ["No employee records are available yet."]

    def rate(mask):
        subset = df[mask]
        return _round(subset["attrition"].mean() * 100, 1) if not subset.empty else 0

    overtime_rate = rate(df["overtime"])
    non_overtime_rate = rate(~df["overtime"])
    insights.append(
        f"Employees recorded with overtime show {overtime_rate}% attrition versus {non_overtime_rate}% without overtime."
    )
    satisfied = rate(df["job_satisfaction"] >= 3)
    dissatisfied = rate(df["job_satisfaction"] <= 2)
    insights.append(
        f"Low job satisfaction (1-2) is associated with {dissatisfied}% attrition versus {satisfied}% for satisfaction 3-4."
    )
    median_salary = df["salary"].median()
    below = rate(df["salary"] < median_salary)
    above = rate(df["salary"] >= median_salary)
    insights.append(
        f"Employees below the median salary show {below}% attrition versus {above}% at or above it."
    )
    short_tenure = rate(df["years_at_company"] <= 2)
    long_tenure = rate(df["years_at_company"] > 2)
    insights.append(
        f"Employees with two years or less at the company show {short_tenure}% attrition versus {long_tenure}% for longer tenure."
    )
    return insights


def attrition(db: Session, department_id: int | None = None) -> dict:
    df = employee_dataframe(db, department_id)
    salary_labels = ["Under 50k", "50k-75k", "75k-100k", "100k-150k", "150k+"]
    df["salary_band"] = df["salary"].apply(lambda value: _bucket(value, [50000, 75000, 100000, 150000], salary_labels)) if not df.empty else []
    exp_labels = ["0-2 years", "3-5 years", "6-10 years", "11-20 years", "20+ years"]
    df["experience_band"] = df["experience_years"].apply(lambda value: _bucket(value, [3, 6, 11, 21], exp_labels)) if not df.empty else []
    tenure_labels = ["0-1 year", "2-3 years", "4-7 years", "8+ years"]
    df["tenure_band"] = df["years_at_company"].apply(lambda value: _bucket(value, [2, 4, 8], tenure_labels)) if not df.empty else []
    return {
        "summary": {
            "total_records": int(len(df)),
            "attrition_count": int(df["attrition"].sum()) if not df.empty else 0,
            "attrition_rate": _round(df["attrition"].mean() * 100, 1) if not df.empty else 0,
        },
        "by_department": _group_metric(df, "department"),
        "by_salary_band": _group_metric(df, "salary_band", "band"),
        "by_experience_band": _group_metric(df, "experience_band", "band"),
        "by_job_satisfaction": _group_metric(df, "job_satisfaction", "score"),
        "by_overtime": _group_metric(df, "overtime", "group"),
        "by_tenure_band": _group_metric(df, "tenure_band", "band"),
        "insights": _insights(df),
        "ethics_note": (
            "These are descriptive associations in synthetic demonstration data, not causal findings. "
            "Gender and age are excluded from attrition modelling and must not be used for employment decisions. "
            "Predictions are estimates for exploration only, never an automated HR decision system."
        ),
    }


def hiring_trends(db: Session, department_id: int | None = None, start_date: date | None = None, end_date: date | None = None, months: int = 24) -> list[dict]:
    _validate_range(start_date, end_date)
    df = employee_dataframe(db, department_id)
    if df.empty:
        return []
    joins = df["joining_date"].dropna()
    if start_date:
        joins = joins[joins >= pd.Timestamp(start_date)]
    if end_date:
        joins = joins[joins <= pd.Timestamp(end_date)]
    series = joins.dt.to_period("M").value_counts().sort_index()
    if start_date or end_date:
        first = pd.Period(start_date or end_date or date.today(), freq="M")
        last = pd.Period(end_date or date.today(), freq="M")
        if (last - first).n > 59:
            first = last - 59
        periods = [first + index for index in range((last - first).n + 1)]
    else:
        today = pd.Period(date.today(), freq="M")
        first = today - (months - 1)
        periods = [first + index for index in range(months)]
    series = series.reindex(periods, fill_value=0)
    return [{"month": str(period), "hires": int(value)} for period, value in series.items()]


def salary_analysis(db: Session, department_id: int | None = None) -> dict:
    df = employee_dataframe(db, department_id)
    labels = ["Under 50k", "50k-75k", "75k-100k", "100k-150k", "150k+"]
    distribution = []
    if not df.empty:
        bands = df["salary"].apply(lambda value: _bucket(value, [50000, 75000, 100000, 150000], labels))
        distribution = [
            {"band": label, "count": int((bands == label).sum())} for label in labels
        ]
    return {
        "summary": {
            "average_salary": _round(df["salary"].mean()) if not df.empty else 0,
            "median_salary": _round(df["salary"].median()) if not df.empty else 0,
            "minimum_salary": _round(df["salary"].min()) if not df.empty else 0,
            "maximum_salary": _round(df["salary"].max()) if not df.empty else 0,
            "total_payroll": _round(df["salary"].sum()) if not df.empty else 0,
        },
        "distribution": distribution,
        "by_department": _group_metric(df, "department"),
        "by_experience": _group_metric(df, "experience_years", "experience"),
    }


def distributions(db: Session, department_id: int | None = None) -> dict:
    df = employee_dataframe(db, department_id)
    return {
        "gender": _group_metric(df, "gender"),
        "employment_status": _group_metric(df, "employment_status"),
        "work_location": _group_metric(df, "work_location"),
    }


def attendance_overview(db: Session, start_date: date | None = None, end_date: date | None = None, department_id: int | None = None) -> dict:
    _validate_range(start_date, end_date)
    query = db.query(models.Attendance, models.Employee, models.Department).join(
        models.Employee, models.Attendance.employee_id == models.Employee.id
    ).join(models.Department, models.Employee.department_id == models.Department.id)
    if start_date:
        query = query.filter(models.Attendance.date >= start_date)
    if end_date:
        query = query.filter(models.Attendance.date <= end_date)
    if department_id:
        query = query.filter(models.Department.id == department_id)

    rows = [
        {
            "date": record.date,
            "status": record.status,
            "hours": record.working_hours,
            "department": department.name,
            "employee_id": employee.id,
        }
        for record, employee, department in query.all()
    ]
    if not rows:
        return {
            "totals": {"Present": 0, "Absent": 0, "Late": 0, "Half Day": 0},
            "total_records": 0,
            "attendance_rate": 0,
            "average_hours": 0,
            "by_department": [],
            "daily_trend": [],
        }
    df = pd.DataFrame(rows)
    totals = df["status"].value_counts().to_dict()
    by_department = [
        {
            "department": str(department),
            "count": int(group.shape[0]),
            "attendance_rate": _round((group["status"] == "Present").mean() * 100, 1),
            "average_hours": _round(group["hours"].mean(), 1),
        }
        for department, group in df.groupby("department")
    ]
    daily = [
        {"date": str(day), "count": int(group.shape[0]), "present": int((group["status"] == "Present").sum())}
        for day, group in df.groupby("date")
    ]
    return {
        "totals": {key: int(totals.get(key, 0)) for key in ["Present", "Absent", "Late", "Half Day"]},
        "total_records": int(len(df)),
        "attendance_rate": _round((df["status"] == "Present").mean() * 100, 1),
        "average_hours": _round(df["hours"].mean(), 1),
        "by_department": sorted(by_department, key=lambda item: item["count"], reverse=True),
        "daily_trend": daily[-30:],
    }


def chart_figures(db: Session, department_id: int | None = None) -> dict:
    dept = departments(db, department_id)
    trends = hiring_trends(db, department_id)
    salary_data = salary_analysis(db, department_id)
    department_figure = go.Figure(
        data=[go.Bar(x=[item["name"] for item in dept], y=[item["employee_count"] for item in dept])],
        layout=go.Layout(title="Employees by Department", template="plotly_white"),
    )
    trend_figure = go.Figure(
        data=[go.Scatter(x=[item["month"] for item in trends], y=[item["hires"] for item in trends], mode="lines")],
        layout=go.Layout(title="Monthly Hiring Trend", template="plotly_white"),
    )
    salary_figure = go.Figure(
        data=[go.Bar(x=[item["band"] for item in salary_data["distribution"]], y=[item["count"] for item in salary_data["distribution"]])],
        layout=go.Layout(title="Salary Distribution", template="plotly_white"),
    )
    return {
        "department_distribution": json.loads(department_figure.to_json()),
        "hiring_trend": json.loads(trend_figure.to_json()),
        "salary_distribution": json.loads(salary_figure.to_json()),
    }
