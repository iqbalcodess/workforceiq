import math
import random
from datetime import date, timedelta

DEPARTMENTS = [
    {"name": "Engineering", "manager": "Anita Sharma", "budget": 5200000},
    {"name": "Product", "manager": "Rohan Mehta", "budget": 3100000},
    {"name": "Design", "manager": "Meera Iyer", "budget": 2400000},
    {"name": "Sales", "manager": "Vikram Rao", "budget": 3800000},
    {"name": "Marketing", "manager": "Neha Kapoor", "budget": 2600000},
    {"name": "Finance", "manager": "Arjun Malhotra", "budget": 2900000},
    {"name": "Human Resources", "manager": "Kavita Desai", "budget": 2100000},
    {"name": "Operations", "manager": "Sanjay Patel", "budget": 3300000},
    {"name": "Customer Success", "manager": "Ishita Verma", "budget": 2700000},
    {"name": "Data & Analytics", "manager": "Aditya Bose", "budget": 3500000},
]

DESIGNATIONS = {
    "Engineering": ["Software Engineer", "Senior Software Engineer", "Engineering Manager", "QA Engineer", "DevOps Engineer"],
    "Product": ["Product Manager", "Product Owner", "Business Analyst", "Associate Product Manager"],
    "Design": ["UI Designer", "UX Designer", "Product Designer", "Design Lead"],
    "Sales": ["Sales Executive", "Account Manager", "Sales Manager", "Business Development Manager"],
    "Marketing": ["Marketing Executive", "Content Strategist", "Marketing Manager", "SEO Specialist"],
    "Finance": ["Financial Analyst", "Accountant", "Finance Manager", "Payroll Specialist"],
    "Human Resources": ["HR Executive", "Talent Acquisition Specialist", "HR Manager", "People Operations Lead"],
    "Operations": ["Operations Executive", "Process Analyst", "Operations Manager", "Logistics Coordinator"],
    "Customer Success": ["Customer Success Manager", "Support Specialist", "Customer Success Lead"],
    "Data & Analytics": ["Data Analyst", "Business Intelligence Analyst", "Data Engineer", "Analytics Manager"],
}

LOCATIONS = ["New York", "San Francisco", "London", "Bengaluru", "Remote", "Austin", "Toronto"]
EDUCATION = ["Bachelor of Technology", "Bachelor of Science", "Master of Science", "MBA", "Bachelor of Arts", "PhD"]
GENDERS = ["Female", "Male", "Non-binary", "Prefer not to say"]


def _salary(dept_name: str, experience: float, rng: random.Random) -> float:
    base = {
        "Engineering": 82000, "Data & Analytics": 78000, "Product": 90000,
        "Finance": 74000, "Design": 70000, "Customer Success": 62000,
        "Sales": 65000, "Marketing": 64000, "Operations": 61000,
        "Human Resources": 67000,
    }.get(dept_name, 65000)
    return round(base + experience * rng.uniform(2600, 4300) + rng.uniform(-7000, 12000), -2)


def _attrition_probability(satisfaction: int, overtime: bool, salary: float, experience: float, tenure: float, performance: float) -> float:
    score = (
        -1.35
        + (1.15 if satisfaction <= 2 else -0.35)
        + (0.85 if overtime else 0)
        + (0.45 if tenure <= 2 else -0.2)
        + (0.35 if salary < 70000 else -0.25)
        + (0.25 if experience <= 2 else 0)
        + (0.3 if performance <= 2 else 0)
    )
    probability = 1 / (1 + math.exp(-score))
    return min(0.78, max(0.03, probability))


def generate_employee_records(count: int = 600, seed: int = 2026, reference_date: date | None = None) -> list[dict]:
    rng = random.Random(seed)
    reference_date = reference_date or date.today()
    records = []
    for index in range(1, count + 1):
        department = rng.choice(DEPARTMENTS)
        designation = rng.choice(DESIGNATIONS[department["name"]])
        experience = round(max(0, min(25, rng.gauss(6.5, 4.5))), 1)
        age = min(64, max(22, int(22 + experience + rng.uniform(2, 12))))
        years_at_company = round(min(experience, max(0.2, min(rng.gauss(4.2, 3.2), (reference_date - date(2005, 1, 1)).days / 365.25))), 1)
        joining_date = reference_date - timedelta(days=int(years_at_company * 365.25))
        salary = _salary(department["name"], experience, rng)
        satisfaction = rng.choices([1, 2, 3, 4], weights=[12, 20, 43, 25])[0]
        overtime = rng.random() < (0.42 if department["name"] in {"Engineering", "Operations", "Sales"} else 0.26)
        performance = round(rng.choices([1, 2, 3, 4, 5], weights=[3, 10, 42, 34, 11])[0] + rng.uniform(-0.2, 0.2), 1)
        performance = max(1, min(5, performance))
        probability = _attrition_probability(satisfaction, overtime, salary, experience, years_at_company, performance)
        attrition = rng.random() < probability
        status = "Terminated" if attrition else rng.choices(["Active", "On Leave"], weights=[94, 6])[0]
        first_name = ["Aarav", "Diya", "Kabir", "Ananya", "Riya", "Arnav", "Sanya", "Vivaan", "Ira", "Reyansh", "Nisha", "Kiran"][index % 12]
        last_name = ["Sharma", "Verma", "Patel", "Rao", "Iyer", "Mehta", "Nair", "Kapoor", "Desai", "Bose", "Singh", "Chatterjee"][(index * 5) % 12]
        records.append(
            {
                "employee_id": f"WFI-{index:04d}",
                "full_name": f"{first_name} {last_name}",
                "email": f"employee{index:04d}@example.com",
                "phone": f"+1-555-{1000 + index:04d}",
                "department_name": department["name"],
                "designation": designation,
                "joining_date": joining_date,
                "employment_status": status,
                "salary": salary,
                "gender": rng.choices(GENDERS, weights=[44, 48, 4, 4])[0],
                "age": age,
                "experience_years": experience,
                "education": rng.choice(EDUCATION),
                "work_location": rng.choice(LOCATIONS),
                "job_satisfaction": satisfaction,
                "overtime": overtime,
                "years_at_company": years_at_company,
                "performance_rating": performance,
                "attrition": attrition,
            }
        )
    return records
