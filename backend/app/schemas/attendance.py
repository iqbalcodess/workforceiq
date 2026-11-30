from datetime import date
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class AttendanceCreate(BaseModel):
    employee_id: int
    date: date
    status: str = "Present"
    working_hours: float = Field(default=8, ge=0, le=24)
    note: Optional[str] = Field(default=None, max_length=255)

    @field_validator("status")
    @classmethod
    def valid_status(cls, value: str) -> str:
        allowed = {"Present", "Absent", "Late", "Half Day"}
        if value not in allowed:
            raise ValueError(f"Status must be one of {sorted(allowed)}")
        return value


class AttendanceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    date: date
    status: str
    working_hours: float
    note: Optional[str] = None
    employee_name: Optional[str] = None
    employee_code: Optional[str] = None
    department: Optional[str] = None


class AttendanceListOut(BaseModel):
    items: list[AttendanceOut]
    total: int
    page: int
    page_size: int
    total_pages: int = 1
