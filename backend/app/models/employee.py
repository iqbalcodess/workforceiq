from sqlalchemy import Boolean, Column, Date, DateTime, Float, ForeignKey, Integer, String
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from app.database import Base


class Employee(Base):
    __tablename__ = "employees"

    id = Column(Integer, primary_key=True, index=True)
    employee_id = Column(String(32), unique=True, index=True, nullable=False)
    full_name = Column(String(160), nullable=False, index=True)
    email = Column(String(255), unique=True, index=True, nullable=False)
    phone = Column(String(32), nullable=False)
    department_id = Column(Integer, ForeignKey("departments.id"), nullable=False, index=True)
    designation = Column(String(120), nullable=False)
    joining_date = Column(Date, nullable=False, index=True)
    employment_status = Column(String(32), nullable=False, default="Active", index=True)
    salary = Column(Float, nullable=False)
    gender = Column(String(24), nullable=False)
    age = Column(Integer, nullable=False)
    experience_years = Column(Float, nullable=False)
    education = Column(String(120), nullable=False)
    work_location = Column(String(120), nullable=False)
    job_satisfaction = Column(Integer, nullable=False, default=3)
    overtime = Column(Boolean, nullable=False, default=False)
    years_at_company = Column(Float, nullable=False, default=0)
    performance_rating = Column(Float, nullable=False, default=3)
    attrition = Column(Boolean, nullable=False, default=False, index=True)
    created_at = Column(DateTime(timezone=True), server_default=func.now())

    department = relationship("Department", back_populates="employees")
    attendance_records = relationship("Attendance", back_populates="employee", cascade="all, delete-orphan")
    leave_requests = relationship("LeaveRequest", back_populates="employee", cascade="all, delete-orphan")
