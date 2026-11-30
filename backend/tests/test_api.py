from datetime import date


def test_health_endpoint(client):
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "healthy"


def test_login_success_and_failure(client, auth_headers):
    assert auth_headers["Authorization"].startswith("Bearer ")
    response = client.post(
        "/api/auth/login",
        json={"email": "test.admin@workforceiq.local", "password": "wrong-password"},
    )
    assert response.status_code == 401


def test_protected_route_requires_token(client):
    response = client.get("/api/employees")
    assert response.status_code == 401


def test_create_employee_and_duplicate_validation(client, auth_headers, employee_payload):
    response = client.post("/api/employees", json=employee_payload, headers=auth_headers)
    assert response.status_code == 201
    assert response.json()["employee_id"] == "TEST-001"
    assert response.json()["attrition"] is False

    duplicate = client.post("/api/employees", json=employee_payload, headers=auth_headers)
    assert duplicate.status_code == 409
    assert "already exists" in duplicate.json()["detail"]


def test_invalid_employee_input(client, auth_headers, employee_payload):
    invalid = {**employee_payload, "email": "not-an-email", "salary": -10}
    response = client.post("/api/employees", json=invalid, headers=auth_headers)
    assert response.status_code == 422
    assert response.json()["detail"] == "Request validation failed"


def test_update_and_delete_employee(client, auth_headers, employee_payload):
    created = client.post("/api/employees", json=employee_payload, headers=auth_headers)
    employee_id = created.json()["id"]

    updated = client.put(
        f"/api/employees/{employee_id}",
        json={"salary": 99000, "employment_status": "Terminated"},
        headers=auth_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["salary"] == 99000
    assert updated.json()["attrition"] is True

    deleted = client.delete(f"/api/employees/{employee_id}", headers=auth_headers)
    assert deleted.status_code == 204
    assert client.get(f"/api/employees/{employee_id}", headers=auth_headers).status_code == 404


def test_department_operations(client, auth_headers):
    created = client.post(
        "/api/departments",
        json={"name": "Research", "manager": "Research Lead", "budget": 750000},
        headers=auth_headers,
    )
    assert created.status_code == 201
    department_id = created.json()["id"]

    updated = client.put(
        f"/api/departments/{department_id}",
        json={"budget": 900000},
        headers=auth_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["budget"] == 900000

    deleted = client.delete(f"/api/departments/{department_id}", headers=auth_headers)
    assert deleted.status_code == 204

    removal = client.delete("/api/departments/1", headers=auth_headers)
    assert removal.status_code == 204


def test_department_delete_conflict_with_employee(client, auth_headers, employee_payload):
    client.post("/api/employees", json=employee_payload, headers=auth_headers)
    response = client.delete("/api/departments/1", headers=auth_headers)
    assert response.status_code == 409


def test_attendance_creation_and_duplicate(client, auth_headers, employee_payload):
    employee = client.post("/api/employees", json=employee_payload, headers=auth_headers).json()
    payload = {
        "employee_id": employee["id"],
        "date": "2025-01-10",
        "status": "Present",
        "working_hours": 8.5,
    }
    response = client.post("/api/attendance", json=payload, headers=auth_headers)
    assert response.status_code == 201
    assert response.json()["employee_name"] == "Alex Morgan"

    duplicate = client.post("/api/attendance", json=payload, headers=auth_headers)
    assert duplicate.status_code == 409


def test_leave_approval_workflow(client, auth_headers, employee_payload):
    employee = client.post("/api/employees", json=employee_payload, headers=auth_headers).json()
    created = client.post(
        "/api/leaves",
        json={
            "employee_id": employee["id"],
            "leave_type": "Casual Leave",
            "start_date": "2025-02-01",
            "end_date": "2025-02-03",
            "reason": "Synthetic demonstration request",
        },
        headers=auth_headers,
    )
    assert created.status_code == 201
    leave_id = created.json()["id"]
    assert created.json()["days"] == 3

    approved = client.put(
        f"/api/leaves/{leave_id}/status",
        json={"status": "Approved", "reviewer_note": "Approved for demo"},
        headers=auth_headers,
    )
    assert approved.status_code == 200
    assert approved.json()["status"] == "Approved"

    second = client.put(
        f"/api/leaves/{leave_id}/status",
        json={"status": "Rejected"},
        headers=auth_headers,
    )
    assert second.status_code == 409


def test_analytics_endpoints_return_database_metrics(client, auth_headers, employee_payload):
    client.post("/api/employees", json=employee_payload, headers=auth_headers)
    for path in [
        "/api/analytics/overview",
        "/api/analytics/departments",
        "/api/analytics/attrition",
        "/api/analytics/salary",
        "/api/analytics/hiring-trends",
        "/api/analytics/distributions",
        "/api/analytics/attendance",
    ]:
        response = client.get(path, headers=auth_headers)
        assert response.status_code == 200, path

    overview = client.get("/api/analytics/overview", headers=auth_headers).json()
    assert overview["total_employees"] == 1
    assert overview["departments"] == 2


def test_analytics_works_with_empty_database(client, auth_headers):
    response = client.get("/api/analytics/overview", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["total_employees"] == 0
    assert response.json()["attrition_rate"] == 0


def test_reports_export_actual_data(client, auth_headers, employee_payload):
    client.post("/api/employees", json=employee_payload, headers=auth_headers)
    response = client.get("/api/reports/employees?format=csv", headers=auth_headers)
    assert response.status_code == 200
    assert "TEST-001" in response.text
    assert "attachment" in response.headers["content-disposition"]


def test_model_metrics_endpoint(client, auth_headers):
    response = client.get("/api/ml/model-metrics", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["accuracy"] >= 0
    assert "confusion_matrix" in response.json()


def test_read_only_role_cannot_write_or_export(client, viewer_headers, employee_payload):
    created = client.post("/api/employees", json=employee_payload, headers=viewer_headers)
    assert created.status_code == 403

    report = client.get("/api/reports/employees?format=csv", headers=viewer_headers)
    assert report.status_code == 403

    listing = client.get("/api/employees", headers=viewer_headers)
    assert listing.status_code == 200


def test_tampered_token_is_rejected(client, auth_headers):
    token = auth_headers["Authorization"].split(" ", 1)[1]
    tampered = token[:-2] + ("aa" if token[-2:] != "aa" else "bb")
    response = client.get("/api/employees", headers={"Authorization": f"Bearer {tampered}"})
    assert response.status_code == 401


def test_logout_revokes_token(client, auth_headers):
    assert client.get("/api/employees", headers=auth_headers).status_code == 200
    assert client.post("/api/auth/logout", headers=auth_headers).status_code == 204
    assert client.get("/api/employees", headers=auth_headers).status_code == 401


def test_password_change_invalidates_existing_token(client, auth_headers):
    response = client.post(
        "/api/auth/change-password",
        json={"current_password": "TestPassword123!", "new_password": "UpdatedPassword123!"},
        headers=auth_headers,
    )
    assert response.status_code == 204
    assert client.get("/api/employees", headers=auth_headers).status_code == 401

    relogin = client.post(
        "/api/auth/login",
        json={"email": "test.admin@workforceiq.local", "password": "UpdatedPassword123!"},
    )
    assert relogin.status_code == 200
    new_headers = {"Authorization": f"Bearer {relogin.json()['access_token']}"}
    assert client.get("/api/employees", headers=new_headers).status_code == 200


def test_attendance_department_filter_does_not_duplicate(client, auth_headers, database_session, employee_payload):
    session, _ = database_session
    from app.models import Attendance, Employee

    client.post("/api/employees", json=employee_payload, headers=auth_headers)
    employees = session.query(Employee).all()
    for employee in employees:
        session.add(
            Attendance(
                employee_id=employee.id,
                date=date(2025, 3, 3),
                status="Present",
                working_hours=8,
            )
        )
    session.commit()

    response = client.get("/api/attendance?department_id=1", headers=auth_headers)
    assert response.status_code == 200
    assert response.json()["total"] == 1
    assert len(response.json()["items"]) == 1

    stats = client.get("/api/attendance/stats?department_id=1&status=Present", headers=auth_headers)
    assert stats.status_code == 200
    assert stats.json()["total_records"] == 1


def test_empty_database_reports_and_invalid_date_range(client, auth_headers):
    salary = client.get("/api/reports/salary?format=csv", headers=auth_headers)
    assert salary.status_code == 200
    assert "salary" in salary.text

    attrition = client.get("/api/reports/attrition?format=xlsx", headers=auth_headers)
    assert attrition.status_code == 200
    assert attrition.headers["content-type"].startswith("application/vnd.openxmlformats")

    invalid_range = client.get(
        "/api/analytics/overview?start_date=2025-06-01&end_date=2025-01-01",
        headers=auth_headers,
    )
    assert invalid_range.status_code == 400


def test_prediction_excludes_protected_attributes(client, auth_headers):
    response = client.post(
        "/api/ml/predict-attrition",
        json={
            "department": "Engineering",
            "designation": "Software Engineer",
            "work_location": "Remote",
            "salary": 80000,
            "experience_years": 4,
            "job_satisfaction": 2,
            "overtime": True,
            "years_at_company": 2,
            "performance_rating": 3,
        },
        headers=auth_headers,
    )
    assert response.status_code == 200
    assert 0 <= response.json()["attrition_risk"] <= 1
    assert response.json()["protected_attributes_used"] == []
