from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class LeaveCreate(BaseModel):
    employee_id: int
    leave_type: str = Field(min_length=2, max_length=48)
    start_date: date
    end_date: date
    reason: str = Field(min_length=3, max_length=1000)

    @field_validator("leave_type")
    @classmethod
    def valid_leave_type(cls, value: str) -> str:
        allowed = {"Casual Leave", "Sick Leave", "Earned Leave", "Unpaid Leave", "Maternity/Paternity Leave"}
        if value not in allowed:
            raise ValueError(f"Leave type must be one of {sorted(allowed)}")
        return value

    @model_validator(mode="after")
    def valid_range(self):
        if self.end_date < self.start_date:
            raise ValueError("End date cannot be before start date")
        return self


class LeaveStatusUpdate(BaseModel):
    status: str
    reviewer_note: Optional[str] = Field(default=None, max_length=1000)

    @field_validator("status")
    @classmethod
    def valid_status(cls, value: str) -> str:
        if value not in {"Approved", "Rejected"}:
            raise ValueError("Status must be Approved or Rejected")
        return value


class LeaveOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    employee_id: int
    leave_type: str
    start_date: date
    end_date: date
    reason: str
    status: str
    reviewer_note: Optional[str] = None
    applied_at: Optional[datetime] = None
    reviewed_at: Optional[datetime] = None
    employee_name: Optional[str] = None
    employee_code: Optional[str] = None
    department: Optional[str] = None
    days: int = 0


class LeaveListOut(BaseModel):
    items: list[LeaveOut]
    total: int
    page: int
    page_size: int
    total_pages: int = 1
