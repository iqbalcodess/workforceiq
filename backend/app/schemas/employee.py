import re
from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from app.schemas.department import DepartmentSummary

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
STATUSES = {"Active", "On Leave", "Terminated"}
GENDERS = {"Female", "Male", "Non-binary", "Prefer not to say"}


def _validated_email(value: str) -> str:
    value = value.strip().lower()
    if not EMAIL_PATTERN.fullmatch(value):
        raise ValueError("Enter a valid email address")
    return value


def _stripped(value: str) -> str:
    value = value.strip()
    if not value:
        raise ValueError("This field cannot be empty")
    return value


class EmployeeBase(BaseModel):
    employee_id: str = Field(min_length=2, max_length=32)
    full_name: str = Field(min_length=2, max_length=160)
    email: str = Field(max_length=255)
    phone: str = Field(min_length=7, max_length=32)
    department_id: int
    designation: str = Field(min_length=2, max_length=120)
    joining_date: date
    employment_status: str = "Active"
    salary: float = Field(ge=0)
    gender: str
    age: int = Field(ge=18, le=100)
    experience_years: float = Field(ge=0, le=60)
    education: str = Field(min_length=2, max_length=120)
    work_location: str = Field(min_length=2, max_length=120)
    job_satisfaction: int = Field(default=3, ge=1, le=4)
    overtime: bool = False
    years_at_company: float = Field(default=0, ge=0, le=60)
    performance_rating: float = Field(default=3, ge=1, le=5)
    attrition: bool = False

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        return _validated_email(value)

    @field_validator("employee_id", "full_name", "phone", "designation", "education", "work_location")
    @classmethod
    def stripped(cls, value: str) -> str:
        return _stripped(value)

    @field_validator("employment_status")
    @classmethod
    def valid_status(cls, value: str) -> str:
        if value not in STATUSES:
            raise ValueError(f"Employment status must be one of {sorted(STATUSES)}")
        return value

    @field_validator("gender")
    @classmethod
    def valid_gender(cls, value: str) -> str:
        if value not in GENDERS:
            raise ValueError(f"Gender must be one of {sorted(GENDERS)}")
        return value

    @model_validator(mode="after")
    def check_dates(self):
        if self.years_at_company > (date.today() - self.joining_date).days / 365.25 + 1:
            raise ValueError("Years at company cannot exceed time since joining date")
        if self.experience_years + 1 < self.years_at_company:
            raise ValueError("Years at company cannot exceed total experience")
        return self


class EmployeeCreate(EmployeeBase):
    pass


class EmployeeUpdate(BaseModel):
    employee_id: Optional[str] = Field(default=None, min_length=2, max_length=32)
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=160)
    email: Optional[str] = None
    phone: Optional[str] = Field(default=None, min_length=7, max_length=32)
    department_id: Optional[int] = None
    designation: Optional[str] = Field(default=None, min_length=2, max_length=120)
    joining_date: Optional[date] = None
    employment_status: Optional[str] = None
    salary: Optional[float] = Field(default=None, ge=0)
    gender: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=18, le=100)
    experience_years: Optional[float] = Field(default=None, ge=0, le=60)
    education: Optional[str] = Field(default=None, min_length=2, max_length=120)
    work_location: Optional[str] = Field(default=None, min_length=2, max_length=120)
    job_satisfaction: Optional[int] = Field(default=None, ge=1, le=4)
    overtime: Optional[bool] = None
    years_at_company: Optional[float] = Field(default=None, ge=0, le=60)
    performance_rating: Optional[float] = Field(default=None, ge=1, le=5)
    attrition: Optional[bool] = None

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: Optional[str]) -> Optional[str]:
        return _validated_email(value) if value is not None else None

    @field_validator("employee_id", "full_name", "phone", "designation", "education", "work_location")
    @classmethod
    def stripped(cls, value: Optional[str]) -> Optional[str]:
        return _stripped(value) if value is not None else None

    @field_validator("employment_status")
    @classmethod
    def valid_status(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in STATUSES:
            raise ValueError(f"Employment status must be one of {sorted(STATUSES)}")
        return value

    @field_validator("gender")
    @classmethod
    def valid_gender(cls, value: Optional[str]) -> Optional[str]:
        if value is not None and value not in GENDERS:
            raise ValueError(f"Gender must be one of {sorted(GENDERS)}")
        return value

    @model_validator(mode="after")
    def check_partial_dates(self):
        if self.joining_date and self.years_at_company is not None:
            if self.years_at_company > (date.today() - self.joining_date).days / 365.25 + 1:
                raise ValueError("Years at company cannot exceed time since joining date")
        if self.years_at_company is not None and self.experience_years is not None:
            if self.experience_years + 1 < self.years_at_company:
                raise ValueError("Years at company cannot exceed total experience")
        return self


class EmployeeOut(EmployeeBase):
    model_config = ConfigDict(from_attributes=True)

    id: int
    department: Optional[DepartmentSummary] = None
    created_at: Optional[datetime] = None


class EmployeeListOut(BaseModel):
    items: list[EmployeeOut]
    total: int
    page: int
    page_size: int
    total_pages: int
