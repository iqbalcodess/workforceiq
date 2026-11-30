from fastapi import APIRouter, Depends

from app.ml.service import get_metrics, predict_attrition
from app.schemas.ml import AttritionPredictionOut, AttritionPredictionRequest
from app.services.auth_service import current_user

router = APIRouter(prefix="/ml", tags=["Retention Intelligence"])


@router.post("/predict-attrition", response_model=AttritionPredictionOut)
def predict(payload: AttritionPredictionRequest, user=Depends(current_user)):
    return predict_attrition(payload)


@router.get("/model-metrics")
def model_metrics(user=Depends(current_user)):
    return get_metrics()
