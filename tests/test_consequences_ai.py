"""Backend unit & API tests for Phase 5 AI Assistant, Consequences & Endings."""

from __future__ import annotations

from unittest.mock import patch

from fastapi.testclient import TestClient

from backend.ai_assistant import answer_emergency_briefing
from backend.consequences import compute_consequences, evaluate_ending
from backend.emergency import EmergencyManager
from backend.main import app
from backend.simulation import WildfireSimulation

client = TestClient(app)


def test_consequence_indicators_react_to_mission_completion():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()
    before = compute_consequences(sim, em)["indicators"]

    em.interact_mission("missing_hikers", "pickup", sim)
    em.interact_mission("missing_hikers", "deliver", sim)
    em.interact_mission("wildlife_protection", "guide", sim)
    em.interact_mission("wildlife_protection", "deliver", sim)

    after = compute_consequences(sim, em)["indicators"]
    assert after["human_safety"] > before["human_safety"]
    assert after["wildlife_protection"] > before["wildlife_protection"]
    assert after["emergency_resources"] < before["emergency_resources"]


def test_ai_briefing_fallback_answers_all_key_questions(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()

    q_situation = answer_emergency_briefing("What is the current wildfire situation?", sim, em)
    assert q_situation["source"] == "fallback"
    assert "burning" in q_situation["answer"].lower()

    q_threat = answer_emergency_briefing("Which location is under the greatest threat?", sim, em)
    assert "greenwood" in q_threat["answer"].lower()

    q_missions = answer_emergency_briefing("What missions are still incomplete?", sim, em)
    assert "missing hikers" in q_missions["answer"].lower()

    q_teams = answer_emergency_briefing("Which emergency teams are available?", sim, em)
    assert "5 team" in q_teams["answer"].lower()

    q_res = answer_emergency_briefing("What resources are running low?", sim, em)
    assert "inventory" in q_res["answer"].lower()

    q_prio = answer_emergency_briefing("What should I prioritise next?", sim, em)
    assert "priority" in q_prio["answer"].lower()


def test_ai_briefing_uses_mocked_gemini_and_falls_back_on_error(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "fake-test-key")
    sim = WildfireSimulation(seed=202604)
    em = EmergencyManager()

    with patch("backend.ai_assistant._call_gemini_text", return_value="Greenwood Forest has 1 active burning zone."):
        res_ok = answer_emergency_briefing("Unique test question A?", sim, em)
        assert res_ok["source"] == "gemini"
        assert "greenwood" in res_ok["answer"].lower()

    with patch("backend.ai_assistant._call_gemini_text", side_effect=RuntimeError("quota error")):
        res_err = answer_emergency_briefing("Unique test question B?", sim, em)
        assert res_err["source"] == "fallback"


def test_all_three_endings_and_end_of_game_report():
    # Ending 1: THE FOREST LIVES
    sim1 = WildfireSimulation(seed=202603)
    em1 = EmergencyManager()
    em1.assign_team("search_rescue", "missing_hikers", sim1)
    em1.interact_mission("missing_hikers", "pickup", sim1)
    em1.interact_mission("missing_hikers", "deliver", sim1)
    em1.assign_team("medical_response", "injured_ranger", sim1)
    em1.interact_mission("injured_ranger", "pickup", sim1)
    em1.interact_mission("injured_ranger", "deliver", sim1)
    em1.assign_team("emergency_logistics", "village_evacuation", sim1)
    em1.interact_mission("village_evacuation", "evacuate", sim1)
    em1.interact_mission("village_evacuation", "deliver", sim1)
    em1.assign_team("wildlife_protection", "wildlife_protection", sim1)
    em1.interact_mission("wildlife_protection", "guide", sim1)
    em1.interact_mission("wildlife_protection", "deliver", sim1)
    e1 = evaluate_ending(sim1, em1)
    assert e1["ending_id"] == "the_forest_lives"
    assert len(e1["missions_completed"]) == 4
    assert "human_safety" in e1["scores"]

    # Ending 2: A COSTLY VICTORY
    sim2 = WildfireSimulation(seed=202603)
    em2 = EmergencyManager()
    em2.interact_mission("missing_hikers", "pickup", sim2)
    em2.interact_mission("missing_hikers", "deliver", sim2)
    em2.interact_mission("supply_delivery", "collect", sim2)
    em2.interact_mission("supply_delivery", "deliver", sim2)
    sim2.step(steps=20)
    e2 = evaluate_ending(sim2, em2)
    assert e2["ending_id"] == "a_costly_victory"

    # Ending 3: THE BURNING LEGACY
    sim3 = WildfireSimulation(seed=202603)
    em3 = EmergencyManager()
    sim3.step(steps=40)
    em3.sync_with_simulation(sim3)
    e3 = evaluate_ending(sim3, em3)
    assert e3["ending_id"] == "the_burning_legacy"


def test_phase4_and_phase5_api_routes():
    client.post("/api/simulation/start", json={"seed": 202603})
    assert client.post("/api/emergency/reset").status_code == 200
    st = client.get("/api/emergency/state").json()
    assert len(st["emergency"]["missions"]) == 5
    assert "indicators" in st["consequences"]

    assert (
        client.post("/api/emergency/team/assign", json={"team_id": "search_rescue", "mission_id": "missing_hikers"}).status_code
        == 200
    )
    assert (
        client.post("/api/emergency/mission/interact", json={"mission_id": "missing_hikers", "action": "pickup"}).status_code
        == 200
    )
    assert (
        client.post("/api/emergency/mission/interact", json={"mission_id": "missing_hikers", "action": "deliver"}).status_code
        == 200
    )
    assert client.post("/api/ai/briefing", json={"question": "What missions are still incomplete?"}).status_code == 200
    assert client.get("/api/consequences").status_code == 200
    end = client.post("/api/ending/evaluate").json()
    assert end["ending_id"] in ("the_forest_lives", "a_costly_victory", "the_burning_legacy")
