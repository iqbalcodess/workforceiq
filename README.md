# WorkforceIQ

**Intelligent Workforce Management & HR Analytics Platform**

WorkforceIQ is a portfolio-grade HR SaaS demonstration built with React, FastAPI, SQLite, Pandas, NumPy, Plotly and scikit-learn. It is designed to be run locally on a MacBook and demonstrated in software developer, full-stack, SQL and data analyst interviews.

> All employee data is **synthetic demonstration data**. No real personal information is included.

## Live demo

Temporary public tunnel URLs for this running demonstration:

- Frontend: https://double-cut-represents-mental.trycloudflare.com
- Backend API docs: https://everyone-psp-isle-sol.trycloudflare.com/docs
- Backend health: https://everyone-psp-isle-sol.trycloudflare.com/api/health

These tunnels are account-less and temporary; they remain available only while the local machine and tunnel processes are running.

---

## 1. Project introduction

Most HR systems either store records without useful analysis or show dashboards that are disconnected from real data. WorkforceIQ connects daily HR operations to analytics: every employee, attendance and leave change is stored in SQLite and every metric is recalculated from those records.

The project includes:

- Secure JWT login with password hashing and role checks.
- Complete employee, department, attendance and leave management.
- Interactive analytics with live KPIs and charts.
- Retention Intelligence with descriptive attrition analysis and an ethical ML demonstration.
- CSV and Excel exports generated from current database records.
- Automated backend tests with Pytest and FastAPI TestClient.

---

## 2. Problem statement

HR teams need to answer questions such as:

- How many employees are active, and where are they located?
- Which departments have high payroll or attrition?
- Are overtime, salary, satisfaction or tenure associated with attrition?
- Who has pending leave, and what is the attendance rate?
- How can HR data be exported for further analysis?

WorkforceIQ solves this by providing one local application where records are maintained and analytics are computed from the same source of truth.

---

## 3. Project objectives

1. Demonstrate a clean full-stack architecture with separate frontend and backend modules.
2. Implement realistic CRUD operations backed by a relational database.
3. Apply authentication, authorization, validation and secure error handling.
4. Convert raw HR records into meaningful KPIs and visualisations.
5. Demonstrate a responsible machine learning workflow with evaluation metrics.
6. Provide downloadable CSV and Excel reports built from real records.
7. Include automated tests for major backend workflows.

---

## 4. Key features

| Module | Features |
| --- | --- |
| Authentication | Login, logout, JWT expiry, bcrypt hashing, role checks, change password |
| Overview | Live KPI cards, department chart, hiring trend, attendance overview, recent hires |
| Employees | Add, edit, delete, profile view, search, filters, sorting, pagination |
| Departments | Add, edit, delete, manager, budget, employee distribution, salary analysis |
| Attendance | Mark attendance, present/absent/late/half-day, working hours, date filters, department stats |
| Leave Management | Apply, approve, reject, reviewer notes, pending history, status tabs |
| Workforce Analytics | Department, hiring, attrition, salary, gender, status and attendance visualisations |
| Retention Intelligence | Attrition pattern analysis, insights, confusion matrix, risk estimate form |
| Reports | Employee, department, attendance, leave, salary and attrition exports |
| Settings | Profile, role, password change, system status, demo-data notice |

UI details include a dark navy sidebar, professional light workspace, rounded cards, subtle shadows, loading states, empty states, toast notifications, confirmation dialogs and responsive layouts.

---

## 5. Technology stack

**Frontend:** React 18, Vite 5, JavaScript, Tailwind CSS 3, React Router 6, Axios, Recharts, Lucide React.

**Backend:** Python 3, FastAPI, SQLAlchemy 2, Pydantic 2, PyJWT, bcrypt, python-dotenv.

**Database:** SQLite.

**Analytics:** Pandas, NumPy, Plotly.

**Machine learning:** scikit-learn Random Forest, joblib.

**Testing:** Pytest, FastAPI TestClient, HTTPX.

**Exports:** Pandas CSV writer and openpyxl for `.xlsx`.

The project was verified with Python 3.14.7 and Node 24.21.0. Dependency ranges in `requirements.txt` and `package.json` are pinned to stable major versions.

---

## 6. Application architecture

```text
React pages (Vite)
    ↓ Axios + JWT
FastAPI routers under /api
    ↓ Pydantic validation
Services and analytics modules
    ↓ SQLAlchemy ORM
SQLite: data/workforceiq.db

Pandas / NumPy → metrics and chart data
Plotly → optional chart JSON endpoint
scikit-learn → trained model in ml_models/
Pandas / openpyxl → CSV and Excel responses
```

Important backend files:

- `backend/app/main.py` — app setup, CORS, routers and error handlers.
- `backend/app/database.py` — engine, sessions and table creation.
- `backend/app/models/` — SQLAlchemy tables.
- `backend/app/schemas/` — Pydantic request and response models.
- `backend/app/routes/` — REST endpoints.
- `backend/app/services/` — authentication and report logic.
- `backend/app/analytics/service.py` — database-backed metrics.
- `backend/app/ml/` — dataset generation, training and prediction.
- `backend/app/utils/seed.py` — safe demo-data seeding.

Important frontend files:

- `frontend/src/main.jsx` — routing and providers.
- `frontend/src/context/` — authentication and toast state.
- `frontend/src/services/api.js` — Axios client, token header and downloads.
- `frontend/src/layouts/AppLayout.jsx` — sidebar and topbar shell.
- `frontend/src/pages/` — the nine application modules.
- `frontend/src/components/` — reusable UI and charts.

---

## 7. Database structure

SQLite file: `data/workforceiq.db` (gitignored).

| Table | Important columns | Relationships |
| --- | --- | --- |
| `users` | id, email, full_name, hashed_password, role, is_active | Authentication only; no employee link |
| `departments` | id, name, manager, budget | Has many employees |
| `employees` | id, employee_id, full_name, email, phone, department_id, designation, joining_date, employment_status, salary, gender, age, experience_years, education, work_location, job_satisfaction, overtime, years_at_company, performance_rating, attrition | Belongs to department; has attendance and leave records |
| `attendance` | id, employee_id, date, status, working_hours, note | Unique constraint on employee + date |
| `leaves` | id, employee_id, leave_type, start_date, end_date, reason, status, reviewer_note, applied_at, reviewed_at | Belongs to employee |

Foreign keys are enabled for SQLite. Deleting a department is blocked while employees are assigned to it. Deleting an employee cascades their attendance and leave records.

`attrition` is a historical label used only for analytics and model training. The API keeps it consistent with `employment_status`: terminated employees are labelled as attrition cases.

---

## 8. Installation instructions for macOS

Install Homebrew if needed:

```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
```

Install Python and Node:

```bash
brew install python node
python3 --version
node --version
npm --version
```

Clone or open the project folder:

```bash
cd ~/Documents/workforceIQ
```

---

## 9. Backend setup

From the project root:

```bash
python3 -m venv backend/.venv
source backend/.venv/bin/activate
pip install --upgrade pip
pip install -r backend/requirements.txt
cp backend/.env.example backend/.env
```

`backend/.env` controls local settings:

```env
SECRET_KEY=replace-with-a-long-random-string
ACCESS_TOKEN_EXPIRE_MINUTES=480
CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

Change `SECRET_KEY` to a long random string before sharing the project. CORS allows only the frontend development origins listed above.

Seed the database, sample CSV and model:

```bash
cd backend
python -m app.utils.seed
```

The seed command is idempotent: it only creates records that are missing. It generates:

- 10 departments.
- 650 synthetic employees.
- Approximately 49,000 attendance records.
- Approximately 155 leave requests.
- `data/sample_employees.csv`.
- A trained model in `ml_models/`.
- Local demo credentials in `data/demo_credentials.txt`.

The application also works with an empty database: analytics return zero values, lists are empty and the ML endpoint falls back to synthetic training data if needed.

---

## 10. Frontend setup

Open a second terminal from the project root:

```bash
cd frontend
npm install
```

If your npm cache has permission problems, use a project-local cache:

```bash
npm_config_cache=/tmp/workforceiq-npm-cache npm install
```

The frontend uses `http://localhost:8000/api` by default. To override it, create `frontend/.env` from the example:

```bash
cp frontend/.env.example frontend/.env
```

---

## 11. Demo login instructions

The seed script generates local passwords because credentials should not be hardcoded in the frontend or committed to Git.

After running `python -m app.utils.seed`, read them locally:

```bash
cat data/demo_credentials.txt
```

The file contains one Administrator and one HR Manager account, for example:

```text
Administrator: admin@workforceiq.local / <generated-password>
HR Manager: hr@workforceiq.local / <generated-password>
```

Open `http://localhost:5173`, or the temporary public frontend URL listed under **Live demo**, then enter one of those email/password pairs and sign in.

To choose your own demo passwords before seeding:

```bash
export DEMO_ADMIN_PASSWORD='LocalDemo!123'
export DEMO_HR_PASSWORD='LocalHR!123'
cd backend
python -m app.utils.seed
```

If the database already exists, delete only the generated app database first and seed again:

```bash
rm ../data/workforceiq.db
python -m app.utils.seed
```

---

## 12. Running the application

Terminal 1 — backend:

```bash
cd ~/Documents/workforceIQ/backend
source .venv/bin/activate
uvicorn app.main:app --reload --port 8000
```

Terminal 2 — frontend:

```bash
cd ~/Documents/workforceIQ/frontend
npm run dev
```

Open:

- App: `http://localhost:5173`
- Swagger API docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/api/health`

Production-style frontend build check:

```bash
cd frontend
npm run build
```

---

## 13. API documentation

All protected endpoints require:

```text
Authorization: Bearer <access_token>
```

### Authentication

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Returns JWT and user profile |
| GET | `/api/auth/me` | Authenticated | Returns current user |
| POST | `/api/auth/logout` | Authenticated | Revokes the current JWT |
| POST | `/api/auth/change-password` | Authenticated | Updates password hash and invalidates older tokens |

### Employees

| Method | Endpoint | Description |
| --- | --- | --- |
| GET | `/api/employees` | List with search, department, status, sort and pagination |
| POST | `/api/employees` | Create employee |
| GET | `/api/employees/{id}` | Get one employee |
| PUT | `/api/employees/{id}` | Update employee |
| DELETE | `/api/employees/{id}` | Delete employee |

Example login:

```bash
curl -X POST http://localhost:8000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@workforceiq.local","password":"<generated-password>"}'
```

### Other resources

| Method | Endpoint pattern | Description |
| --- | --- | --- |
| GET/POST/PUT/DELETE | `/api/departments` | Department CRUD |
| GET/POST | `/api/attendance` | Attendance list and creation |
| GET | `/api/attendance/stats` | Attendance statistics |
| GET/POST | `/api/leaves` | Leave list and creation |
| PUT | `/api/leaves/{id}/status` | Approve or reject leave |
| GET | `/api/leaves/stats` | Leave status counts |
| GET | `/api/analytics/overview` | KPI metrics |
| GET | `/api/analytics/departments` | Department analysis |
| GET | `/api/analytics/attrition` | Attrition analysis |
| GET | `/api/analytics/salary` | Salary analysis |
| GET | `/api/analytics/hiring-trends` | Monthly hiring counts |
| GET | `/api/analytics/distributions` | Gender, status and location counts |
| GET | `/api/analytics/attendance` | Attendance analytics |
| GET | `/api/analytics/charts` | Plotly chart JSON |
| POST | `/api/ml/predict-attrition` | Demonstration risk estimate |
| GET | `/api/ml/model-metrics` | Evaluation metrics |
| GET | `/api/reports/{type}` | CSV/Excel report export |

Report types: `employees`, `departments`, `attendance`, `leaves`, `salary`, `attrition`. Add `?format=csv` or `?format=xlsx`.

Status codes follow REST conventions: `200` success, `201` created, `204` deleted, `400` invalid reference, `401` unauthenticated, `403` forbidden, `404` not found, `409` duplicate/conflict, `422` validation error, `500` generic hidden error.

---

## 14. Analytics methodology

Analytics are calculated by `backend/app/analytics/service.py`:

1. SQLAlchemy queries load current SQLite records.
2. Pandas groups records by department, date, salary band, satisfaction, overtime and tenure.
3. NumPy handles safe rounding and missing numeric values.
4. Plotly generates optional chart JSON for `/api/analytics/charts`.
5. React renders the same database-derived values with Recharts.

Key formulas:

- `Attrition rate = attrition records / total records × 100`.
- `Attendance rate = Present records / all attendance records × 100`.
- `Average salary = mean(salary)`.
- `New hires = joining dates inside the selected date window`.
- `Budget utilisation = department payroll / department budget × 100`.

Filters apply on every request, so no dashboard number is hardcoded.

---

## 15. Machine learning methodology

`backend/app/ml/service.py` implements the ML demonstration.

1. Labelled historical employee records come from the `attrition` column.
2. If fewer than 30 labelled rows or only one class are available, a deterministic synthetic fallback dataset is used.
3. Missing values are imputed; categorical fields are one-hot encoded.
4. Data is split into 80% training and 20% testing with stratification where possible.
5. A Random Forest classifier is trained with balanced class weights.
6. Accuracy, precision, recall, F1 score and a confusion matrix are stored in `ml_models/model_metrics.json`.
7. The fitted pipeline is saved to `ml_models/attrition_model.joblib`.

**Features used:** department, designation, work location, salary, experience, job satisfaction, overtime, years at company and performance rating.

**Explicitly excluded:** gender and age.

Retrain manually:

```bash
cd backend
source .venv/bin/activate
python -c "from app.ml.service import train_model; print(train_model())"
```

### Responsible-use statement

This is an analytical demonstration, not an automated HR decision system.

- A risk score is an estimate, not a fact.
- Descriptive associations are not proof of causation.
- The model may be wrong and must be evaluated before any use.
- Gender and age are not used as model inputs.
- The app does not recommend firing, rejecting or penalising anyone.
- Employment decisions must remain with accountable humans and follow local law and policy.

---

## 16. Testing instructions

From `backend/`:

```bash
source .venv/bin/activate
python -m pytest tests -q
```

Tests use an isolated temporary SQLite database and cover:

- Health and authentication.
- Protected routes.
- Employee create, update, delete and duplicate/invalid input.
- Department operations and delete conflicts.
- Attendance creation and duplicate prevention.
- Leave approval workflow.
- Analytics with data and with an empty database.
- CSV export of real records.
- Model metrics and prediction validation.

A full run during development produced **15 passed** tests.

Frontend build verification:

```bash
cd frontend
npm run build
```

---

## 17. Screenshots section

After running the app, capture screenshots in `docs/screenshots/`:

```text
docs/screenshots/01-login.png
docs/screenshots/02-overview.png
docs/screenshots/03-employees.png
docs/screenshots/04-analytics.png
docs/screenshots/05-retention.png
docs/screenshots/06-reports.png
```

Suggested interview flow:

1. Show the login page and sign in with generated credentials.
2. Show the Overview KPIs and explain they come from SQLite.
3. Add or edit an employee and show the change in the table.
4. Mark attendance and approve a pending leave request.
5. Open Analytics and apply a department filter.
6. Open Retention Intelligence and explain the ethics note and confusion matrix.
7. Download a CSV or Excel report.

---

## 18. Future enhancements

- Multi-tenant organisations with organisation-scoped users and data.
- Role-specific employee self-service portal.
- Email notifications for leave decisions.
- Scheduled report generation and audit logs.
- PostgreSQL support for production deployments.
- Model drift monitoring and experiment tracking.
- Accessibility audit and automated frontend tests with Playwright.
- CI workflow for backend tests and frontend builds.

---

## 19. Current limitations

- Designed for local demonstration, not production deployment.
- Demo credentials are generated locally and stored in a gitignored file.
- There is no organisation multi-tenancy or employee self-service account.
- The attrition model is a demonstration on synthetic data and is not a validated production model.
- Attendance history is synthetic and does not include shift schedules or holidays.
- Excel export uses a single worksheet per report.

---

## License

MIT License. See `LICENSE`.
