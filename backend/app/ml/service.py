from datetime import datetime, timezone
import json
import os
import tempfile
import threading

import joblib
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder
from sqlalchemy.orm import Session

from app import models
from app.database import ML_MODELS_DIR, SessionLocal
from app.ml.synthetic_data import generate_employee_records

MODEL_PATH = ML_MODELS_DIR / "attrition_model.joblib"
METRICS_PATH = ML_MODELS_DIR / "model_metrics.json"

_MODEL_CACHE: dict | None = None
_MODEL_LOCK = threading.RLock()

NUMERIC_FEATURES = [
    "salary", "experience_years", "job_satisfaction", "overtime",
    "years_at_company", "performance_rating",
]
CATEGORICAL_FEATURES = ["department", "designation", "work_location"]
FEATURES = NUMERIC_FEATURES + CATEGORICAL_FEATURES
PROTECTED_ATTRIBUTES = ["gender", "age"]

DISCLAIMER = (
    "This risk score is a statistical estimate from synthetic demonstration data. "
    "It is not a fact, diagnosis, or hiring decision. Gender and age are excluded, "
    "and no prediction should be used to fire, reject, or penalise an employee."
)


def _frame_from_db(db: Session) -> pd.DataFrame:
    rows = []
    for employee in db.query(models.Employee).all():
        rows.append(
            {
                "department": employee.department.name if employee.department else "Unknown",
                "designation": employee.designation,
                "work_location": employee.work_location,
                "salary": employee.salary,
                "experience_years": employee.experience_years,
                "job_satisfaction": employee.job_satisfaction,
                "overtime": int(employee.overtime),
                "years_at_company": employee.years_at_company,
                "performance_rating": employee.performance_rating,
                "attrition": int(employee.attrition),
            }
        )
    return pd.DataFrame(rows, columns=FEATURES + ["attrition"])


def _frame_from_synthetic() -> tuple[pd.DataFrame, str]:
    records = generate_employee_records(count=650, seed=77)
    rows = [
        {
            "department": record["department_name"],
            "designation": record["designation"],
            "work_location": record["work_location"],
            "salary": record["salary"],
            "experience_years": record["experience_years"],
            "job_satisfaction": record["job_satisfaction"],
            "overtime": int(record["overtime"]),
            "years_at_company": record["years_at_company"],
            "performance_rating": record["performance_rating"],
            "attrition": int(record["attrition"]),
        }
        for record in records
    ]
    return pd.DataFrame(rows, columns=FEATURES + ["attrition"]), "synthetic generator fallback"


def _build_pipeline() -> Pipeline:
    numeric = Pipeline([("imputer", SimpleImputer(strategy="median"))])
    categorical = Pipeline(
        [
            ("imputer", SimpleImputer(strategy="most_frequent")),
            ("onehot", OneHotEncoder(handle_unknown="ignore")),
        ]
    )
    preprocessor = ColumnTransformer(
        [("numeric", numeric, NUMERIC_FEATURES), ("categorical", categorical, CATEGORICAL_FEATURES)]
    )
    return Pipeline(
        [
            ("preprocessor", preprocessor),
            ("classifier", RandomForestClassifier(
                n_estimators=220,
                random_state=42,
                class_weight="balanced_subsample",
                min_samples_leaf=2,
                n_jobs=-1,
            )),
        ]
    )


def _atomic_write(artifact: dict, metrics: dict) -> None:
    model_fd, model_temp = tempfile.mkstemp(dir=MODEL_PATH.parent, prefix="model_", suffix=".tmp")
    metrics_fd, metrics_temp = tempfile.mkstemp(dir=METRICS_PATH.parent, prefix="metrics_", suffix=".tmp")
    os.close(model_fd)
    os.close(metrics_fd)
    try:
        joblib.dump(artifact, model_temp)
        with open(metrics_temp, "w", encoding="utf-8") as handle:
            json.dump(metrics, handle, indent=2)
        os.replace(model_temp, MODEL_PATH)
        os.replace(metrics_temp, METRICS_PATH)
    finally:
        for path in (model_temp, metrics_temp):
            if os.path.exists(path):
                os.unlink(path)


def train_model(db: Session | None = None) -> dict:
    global _MODEL_CACHE
    with _MODEL_LOCK:
        owns_session = db is None
        session = db or SessionLocal()
        try:
            frame = _frame_from_db(session)
            source = "SQLite employee records"
            if len(frame) < 30 or frame["attrition"].nunique() < 2:
                frame, source = _frame_from_synthetic()
        finally:
            if owns_session:
                session.close()

        X = frame[FEATURES]
        y = frame["attrition"].astype(int)
        stratify = y if y.nunique() > 1 and y.value_counts().min() >= 2 else None
        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.2, random_state=42, stratify=stratify
        )
        pipeline = _build_pipeline()
        pipeline.fit(X_train, y_train)
        predictions = pipeline.predict(X_test)
        matrix = confusion_matrix(y_test, predictions, labels=[0, 1])
        metrics = {
            "model_type": "Random Forest Classifier",
            "trained_at": datetime.now(timezone.utc).isoformat(),
            "training_rows": int(len(X_train)),
            "testing_rows": int(len(X_test)),
            "total_labelled_rows": int(len(frame)),
            "data_source": source,
            "accuracy": round(float(accuracy_score(y_test, predictions)), 4),
            "precision": round(float(precision_score(y_test, predictions, zero_division=0)), 4),
            "recall": round(float(recall_score(y_test, predictions, zero_division=0)), 4),
            "f1_score": round(float(f1_score(y_test, predictions, zero_division=0)), 4),
            "confusion_matrix": matrix.tolist(),
            "features": FEATURES,
            "protected_attributes_excluded": PROTECTED_ATTRIBUTES,
            "disclaimer": DISCLAIMER,
        }
        artifact = {"pipeline": pipeline, "metrics": metrics, "features": FEATURES}
        _atomic_write(artifact, metrics)
        _MODEL_CACHE = artifact
        return metrics


def load_model() -> dict:
    global _MODEL_CACHE
    with _MODEL_LOCK:
        if _MODEL_CACHE is None:
            if not MODEL_PATH.exists():
                train_model()
            _MODEL_CACHE = joblib.load(MODEL_PATH)
        return _MODEL_CACHE


def get_metrics() -> dict:
    with _MODEL_LOCK:
        if METRICS_PATH.exists():
            return json.loads(METRICS_PATH.read_text(encoding="utf-8"))
        return train_model()


def predict_attrition(payload) -> dict:
    artifact = load_model()
    pipeline = artifact["pipeline"]
    row = pd.DataFrame([{feature: getattr(payload, feature) for feature in FEATURES}])
    probability = float(pipeline.predict_proba(row)[0][1])
    prediction = int(probability >= 0.5)
    if probability < 0.35:
        level = "Low"
    elif probability < 0.65:
        level = "Moderate"
    else:
        level = "High"
    metrics = artifact["metrics"]
    return {
        "attrition_risk": round(probability, 4),
        "risk_level": level,
        "prediction": prediction,
        "model_type": metrics["model_type"],
        "trained_on": metrics["total_labelled_rows"],
        "disclaimer": DISCLAIMER,
        "protected_attributes_used": [],
    }
