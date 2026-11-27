"""Tests for SAKSHAM API Gateway and domain service boundaries."""

from fastapi.testclient import TestClient
from backend.main import app

client = TestClient(app)


def test_gateway_health():
    res = client.get("/api/v1/health")
    assert res.status_code == 200
    body = res.json()
    assert body["status"] == "healthy"
    assert body["mounted_services"] == 12


def test_commander_blocked_from_individual_personnel():
    res = client.get("/api/v1/personnel?role=commander", headers={"X-Saksham-Role": "commander"})
    assert res.status_code == 403


def test_welfare_officer_can_access_pseudonymous_personnel():
    res = client.get("/api/v1/personnel?role=welfare_officer", headers={"X-Saksham-Role": "welfare_officer"})
    assert res.status_code == 200
    data = res.json()
    assert len(data) >= 1
    assert "welfareOutput" in data[0]


def test_organizational_cohort_aggregation_threshold():
    res = client.get("/api/v1/organizational/psychosocial-heatmap")
    assert res.status_code == 200
    cohorts = res.json()
    assert all(c["sampleSize"] >= 15 for c in cohorts)


def test_human_review_decision_and_urgent_safety_pathway():
    decision = client.post(
        "/api/v1/human-review/cases/REV-2026-0418/decision",
        headers={"X-Saksham-Role": "welfare_officer"},
        json={
            "status": "Modified",
            "decisionReason": "Adjusted to 48h rest block + daytime communications watch",
            "followUpDate": "2026-12-04",
        },
    )
    assert decision.status_code == 200
    assert decision.json()["ok"] is True

    urgent = client.post(
        "/api/v1/wellness/checkins",
        json={
            "id": "CHK-TEST-URG",
            "date": "2026-11-27",
            "sleepQuality": 1,
            "physicalFatigue": 5,
            "workloadManageability": 1,
            "recoverySatisfaction": 1,
            "voluntaryNote": "Requesting immediate welfare officer call",
            "urgentSupportRequested": True,
            "consentVerified": True,
            "syncStatus": "Synced",
        },
    )
    assert urgent.status_code == 200
    assert urgent.json()["safety_pathway_triggered"] is True

