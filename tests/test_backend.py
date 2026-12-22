"""Automated tests for The Last Canopy Phase 1 FastAPI backend."""

from __future__ import annotations

from fastapi.testclient import TestClient

from backend.main import app

client = TestClient(app)


def test_health_endpoint():
    r = client.get("/api/health")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "ok"
    assert data["game"] == "The Last Canopy"
    assert data["phase"] == 6
    assert data["version"] == "1.0.0"
    assert data["reserve"] == "Everwild Reserve"


def test_world_layout_has_all_four_locations():
    r = client.get("/api/world")
    assert r.status_code == 200
    data = r.json()
    ids = {loc["id"] for loc in data["locations"]}
    assert ids == {
        "ranger_hq",
        "greenwood_forest",
        "pinewood_village",
        "highland_ridge",
    }
    assert data["river"]["name"] == "Everwild Creek"
    for loc in data["locations"]:
        assert -150 <= loc["x"] <= 150
        assert -150 <= loc["z"] <= 150


def test_briefing_endpoint():
    r = client.get("/api/briefing")
    assert r.status_code == 200
    data = r.json()
    assert data["phase"] == 3
    assert "Everwild Reserve" in data["summary"]
    assert len(data["objectives"]) >= 3


def test_checkpoint_validation():
    ok = client.post("/api/checkpoint", json={"x": 4.2, "z": -6.5, "briefing_read": True})
    assert ok.status_code == 200
    assert ok.json()["saved"] is True

    bad = client.post("/api/checkpoint", json={"x": 999.0, "z": 0.0})
    assert bad.status_code == 422
