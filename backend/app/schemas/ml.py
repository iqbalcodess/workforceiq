from pydantic import BaseModel, Field, field_validator


class AttritionPredictionRequest(BaseModel):
    department: str = Field(min_length=2, max_length=120)
    designation: str = Field(min_length=2, max_length=120)
    work_location: str = Field(min_length=2, max_length=120)
    salary: float = Field(ge=0)
    experience_years: float = Field(ge=0, le=60)
    job_satisfaction: int = Field(ge=1, le=4)
    overtime: bool = False
    years_at_company: float = Field(ge=0, le=60)
    performance_rating: float = Field(ge=1, le=5)

    @field_validator("department", "designation", "work_location")
    @classmethod
    def stripped(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("This field cannot be empty")
        return value


class AttritionPredictionOut(BaseModel):
    attrition_risk: float
    risk_level: str
    prediction: int
    model_type: str
    trained_on: int
    disclaimer: str
    protected_attributes_used: list[str] = []
