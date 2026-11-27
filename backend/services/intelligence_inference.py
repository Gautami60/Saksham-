"""Service 6: Intelligence & Model Inference Service (Explainable risk fusion & model registry)."""

from fastapi import APIRouter
from backend.shared.store import MODEL_REGISTRY_STORE, PERSONNEL_STORE

router = APIRouter()


@router.get("/fusion/{pseudonym_id}")
def get_contextual_fusion(pseudonym_id: str):
    for person in PERSONNEL_STORE:
        if person["pseudonymId"] == pseudonym_id:
            return person["welfareOutput"]
    return PERSONNEL_STORE[0]["welfareOutput"]


@router.get("/models")
def list_models():
    return MODEL_REGISTRY_STORE

