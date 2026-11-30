from typing import Optional

from pydantic import BaseModel, ConfigDict, Field, field_validator


class DepartmentBase(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    manager: str = Field(min_length=2, max_length=120)
    budget: float = Field(ge=0)

    @field_validator("name", "manager")
    @classmethod
    def stripped(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value


class DepartmentCreate(DepartmentBase):
    pass


class DepartmentUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    manager: Optional[str] = Field(default=None, min_length=2, max_length=120)
    budget: Optional[float] = Field(default=None, ge=0)


class DepartmentSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    manager: str
    budget: float


class DepartmentOut(DepartmentSummary):
    employee_count: int = 0
    active_count: int = 0
    total_salary: float = 0
    average_salary: float = 0
