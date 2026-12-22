"""Backend unit & API tests for Phase 4 Rescue & Emergency Management."""

from __future__ import annotations

import pytest

from backend.emergency import EmergencyManager, MissionStatus, TeamStatus
from backend.simulation import WildfireSimulation


def test_five_missions_and_five_teams_initialized():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()
    snap = em.get_snapshot(sim)

    assert len(snap["missions"]) == 5
    assert {m["id"] for m in snap["missions"]} == {
        "missing_hikers",
        "injured_ranger",
        "village_evacuation",
        "wildlife_protection",
        "supply_delivery",
    }
    assert len(snap["teams"]) == 5
    assert snap["available_team_count"] == 5
    assert snap["resources"]["medical_supplies"] == 6


def test_mission_progression_completion_and_resource_consumption():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()

    # Step 0 -> Step 1: locate missing hikers (consumes 1 rescue_equipment, 1 transport_capacity)
    res1 = em.interact_mission("missing_hikers", "pickup", sim)
    assert res1["mission"]["status"] == MissionStatus.IN_PROGRESS.value
    assert em.resources["rescue_equipment"] == 5
    assert em.resources["transport_capacity"] == 4

    # Cannot pick up again while in progress
    with pytest.raises(ValueError):
        em.interact_mission("missing_hikers", "pickup", sim)

    # Step 1 -> Step 2: reach HQ Helipad -> COMPLETED
    res2 = em.interact_mission("missing_hikers", "deliver", sim)
    assert res2["mission"]["status"] == MissionStatus.COMPLETED.value
    assert all(o["done"] for o in res2["mission"]["objectives"])
    assert any(e["category"] == "mission_completed" for e in em.events)


def test_insufficient_resources_blocks_mission():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()
    em.resources["medical_supplies"] = 0

    with pytest.raises(ValueError, match="Insufficient resources"):
        em.interact_mission("injured_ranger", "pickup", sim)
    assert any(e["category"] == "resource_shortage" for e in em.events)


def test_team_assignment_availability_and_specialist_bonus():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()

    res = em.assign_team("search_rescue", "missing_hikers", sim)
    assert res["specialist_match"] is True
    sar = next(t for t in em.teams if t["id"] == "search_rescue")
    assert sar["status"] == TeamStatus.ASSIGNED.value

    # Cannot double-assign the same busy team
    with pytest.raises(ValueError, match="currently assigned"):
        em.assign_team("search_rescue", "injured_ranger", sim)

    # Completing mission frees the team again
    em.interact_mission("missing_hikers", "pickup", sim)
    em.interact_mission("missing_hikers", "deliver", sim)
    sar_after = next(t for t in em.teams if t["id"] == "search_rescue")
    assert sar_after["status"] == TeamStatus.AVAILABLE.value


def test_evacuation_and_wildlife_protection_outcomes():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()

    # Pinewood Village evacuation wave 1 -> wave 2 complete
    em.interact_mission("village_evacuation", "evacuate", sim)
    assert em.evacuation["evacuated_residents"] == 12
    assert em.evacuation["remaining_residents"] == 12
    em.interact_mission("village_evacuation", "deliver", sim)
    assert em.evacuation["evacuated_residents"] == 24
    assert em.evacuation["remaining_residents"] == 0

    # Wildlife protection rescue
    em.interact_mission("wildlife_protection", "guide", sim)
    assert em.wildlife["protected_wildlife"] == 4
    em.interact_mission("wildlife_protection", "deliver", sim)
    assert em.wildlife["protected_wildlife"] == 12
    assert em.wildlife["remaining_wildlife"] == 0


def test_delayed_mission_escalates_and_fails():
    sim = WildfireSimulation(seed=202603)
    em = EmergencyManager()
    sim.step(steps=26)
    em.sync_with_simulation(sim)
    ranger_m = next(m for m in em.missions if m["id"] == "injured_ranger")
    assert ranger_m["urgency"] == "CRITICAL"

    sim.step(steps=10)
    em.sync_with_simulation(sim)
    ranger_after = next(m for m in em.missions if m["id"] == "injured_ranger")
    assert ranger_after["status"] == MissionStatus.FAILED.value
