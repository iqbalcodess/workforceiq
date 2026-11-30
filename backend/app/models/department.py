from sqlalchemy import Column, Float, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class Department(Base):
    __tablename__ = "departments"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(120), unique=True, index=True, nullable=False)
    manager = Column(String(120), nullable=False)
    budget = Column(Float, nullable=False, default=0)

    employees = relationship("Employee", back_populates="department")
