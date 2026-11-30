import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database import Base, get_db
from app.main import app
from app.models import Department, User
from app.utils.security import hash_password


@pytest.fixture()
def database_session(tmp_path):
    engine = create_engine(
        f"sqlite:///{tmp_path / 'test_workforceiq.db'}",
        connect_args={"check_same_thread": False},
    )
    Base.metadata.create_all(bind=engine)
    Session = sessionmaker(autocommit=False, autoflush=False, bind=engine)
    session = Session()
    yield session, Session
    session.close()
    engine.dispose()


@pytest.fixture()
def client(database_session):
    session, Session = database_session

    def override_get_db():
        db = Session()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    test_client = TestClient(app)
    yield test_client
    app.dependency_overrides.clear()


@pytest.fixture()
def auth_headers(client, database_session):
    session, _ = database_session
    session.add(
        User(
            email="test.admin@workforceiq.local",
            full_name="Test Administrator",
            hashed_password=hash_password("TestPassword123!"),
            role="admin",
        )
    )
    session.add_all(
        [
            Department(name="Engineering", manager="Test Manager", budget=1000000),
            Department(name="Sales", manager="Sales Manager", budget=500000),
        ]
    )
    session.commit()
    response = client.post(
        "/api/auth/login",
        json={"email": "test.admin@workforceiq.local", "password": "TestPassword123!"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def viewer_headers(client, database_session):
    session, _ = database_session
    session.add(
        User(
            email="viewer@workforceiq.local",
            full_name="Read Only Viewer",
            hashed_password=hash_password("ViewerPassword123!"),
            role="viewer",
        )
    )
    session.commit()
    response = client.post(
        "/api/auth/login",
        json={"email": "viewer@workforceiq.local", "password": "ViewerPassword123!"},
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


@pytest.fixture()
def employee_payload():
    return {
        "employee_id": "TEST-001",
        "full_name": "Alex Morgan",
        "email": "alex.morgan@example.com",
        "phone": "+1-555-0199",
        "department_id": 1,
        "designation": "Software Engineer",
        "joining_date": "2024-01-15",
        "employment_status": "Active",
        "salary": 85000,
        "gender": "Prefer not to say",
        "age": 30,
        "experience_years": 5,
        "education": "Bachelor of Science",
        "work_location": "Remote",
        "job_satisfaction": 3,
        "overtime": False,
        "years_at_company": 2,
        "performance_rating": 4,
    }
