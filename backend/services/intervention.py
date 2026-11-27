"""Service 7: Intervention Service (5-Level hierarchy & policy eligibility)."""

from fastapi import APIRouter

router = APIRouter()

LEVELS = [
    {"level": 0, "name": "Self-Management", "owner": "Personnel (Self-Directed)"},
    {"level": 1, "name": "Preventive Welfare", "owner": "Unit Welfare Officer"},
    {"level": 2, "name": "Organizational Adjustment", "owner": "Welfare Officer + Duty Roster Authority"},
    {"level": 3, "name": "Professional Support", "owner": "Occupational / Clinical Professional"},
    {"level": 4, "name": "Safety Pathway", "owner": "Senior Welfare Officer & Clinical On-Call"},
]


@router.get("/levels")
def list_intervention_levels():
    return {"levels": LEVELS}

