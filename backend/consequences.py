"""THE LAST CANOPY — Phase 5: Decision Consequence Engine & Ending Evaluation.

Computes the 6 central consequence indicators deterministically from real
Phase 3 wildfire simulation state + Phase 4 mission, team, evacuation, wildlife,
and resource events. Evaluates 3 distinct endings with NO multiple-choice ending prompt.
"""

from __future__ import annotations

from typing import Any

from backend.emergency import EmergencyManager
from backend.simulation import WildfireSimulation


def _clamp(val: float, low: float = 0.0, high: float = 100.0) -> int:
    return int(round(max(low, min(high, val))))


def compute_consequences(sim: WildfireSimulation, em: EmergencyManager) -> dict[str, Any]:
    """Derive all 6 authoritative consequence indicators with explainable reasons."""
    impact = sim.get_impact()
    snap = em.get_snapshot(sim)

    # Baseline starting indicators
    human_safety = 60.0
    wildlife_protection = 58.0
    forest_conservation = impact["forest_condition_pct"]  # grounded directly in Phase 3 forest health!
    team_readiness = 74.0
    community_confidence = 60.0

    # Emergency Resources mirrors % remaining of the finite supply pool
    emergency_resources = snap["resource_pct"]

    # Apply every recorded Phase 4 event delta deterministically
    decision_log: list[dict[str, Any]] = []
    for ev in em.events:
        d = ev.get("deltas") or {}
        human_safety += d.get("human_safety", 0)
        wildlife_protection += d.get("wildlife_protection", 0)
        forest_conservation += d.get("forest_conservation", 0)
        team_readiness += d.get("team_readiness", 0)
        community_confidence += d.get("community_confidence", 0)
        if d:
            decision_log.append(
                {
                    "sim_time": ev["sim_time"],
                    "category": ev["category"],
                    "reason": ev["message"],
                    "deltas": dict(d),
                }
            )

    # Ongoing Phase 3 environmental pressure on Human Safety & Wildlife Protection
    if impact["location_status"]["pinewood_village"]["state"] == "BURNING" and snap["evacuation"]["remaining_residents"] > 0:
        human_safety -= 12
    elif impact["location_status"]["pinewood_village"]["state"] == "WARNING" and snap["evacuation"]["remaining_residents"] > 0:
        human_safety -= 5

    wildlife_protection -= snap["wildlife"]["habitat_damage_pct"] * 0.25

    indicators = {
        "human_safety": _clamp(human_safety),
        "wildlife_protection": _clamp(wildlife_protection),
        "forest_conservation": _clamp(forest_conservation),
        "team_readiness": _clamp(team_readiness),
        "emergency_resources": _clamp(emergency_resources),
        "community_confidence": _clamp(community_confidence),
    }
    avg_score = round(sum(indicators.values()) / len(indicators), 1)

    return {
        "indicators": indicators,
        "average_score": avg_score,
        "decision_log": decision_log[-14:],
    }


def evaluate_ending(
    sim: WildfireSimulation,
    em: EmergencyManager,
    ai_narrative: str | None = None,
) -> dict[str, Any]:
    """Deterministically evaluate one of the 3 endings + full End-of-Game Report."""
    impact = sim.get_impact()
    em_snap = em.get_snapshot(sim)
    cons = compute_consequences(sim, em)
    ind = cons["indicators"]
    avg = cons["average_score"]
    mc = em_snap["mission_counts"]

    completed_missions = [m for m in em_snap["missions"] if m["status"] == "COMPLETED"]
    incomplete_missions = [m for m in em_snap["missions"] if m["status"] != "COMPLETED"]

    if mc["completed"] >= 4 and ind["human_safety"] >= 75 and ind["wildlife_protection"] >= 65 and avg >= 70:
        ending_id = "the_forest_lives"
        ending_title = "THE FOREST LIVES"
        tone = "hopeful"
        fallback_narrative = (
            "Through swift coordination across Everwild Reserve, you safeguarded Pinewood Village, "
            "guided displaced wildlife to the Northern Alpine Sanctuary, and kept canopy losses limited. "
            "As evening rain settles over the ridges, the last embers quiet beneath a living forest."
        )
    elif mc["completed"] >= 2 and avg >= 48:
        ending_id = "a_costly_victory"
        ending_title = "A COSTLY VICTORY"
        tone = "mixed"
        fallback_narrative = (
            "The immediate crisis across Everwild Reserve has been contained, and critical lives were spared — "
            "yet scorched corridors and delayed objectives leave a heavy recovery ahead. "
            "Pinewood and the reserve endure, carrying the lessons of this fire into the seasons to come."
        )
    else:
        ending_id = "the_burning_legacy"
        ending_title = "THE BURNING LEGACY"
        tone = "somber"
        fallback_narrative = (
            "Too many emergencies escalated before help arrived. Significant portions of Everwild Reserve "
            "suffered damage, wildlife habitats thinned, and community confidence faltered. "
            "Rebuilding trust, forests, and emergency readiness will take years of steady stewardship."
        )

    return {
        "ending_id": ending_id,
        "ending_title": ending_title,
        "tone": tone,
        "narrative": ai_narrative or fallback_narrative,
        "narrative_source": "gemini" if ai_narrative else "template",
        "scores": ind,
        "average_score": avg,
        "resources_remaining": em_snap["resources"],
        "missions_completed": [
            {"id": m["id"], "title": m["title"], "summary": m["consequence_summary"]}
            for m in completed_missions
        ],
        "missions_incomplete": [
            {"id": m["id"], "title": m["title"], "status": m["status"]}
            for m in incomplete_missions
        ],
        "major_decisions": cons["decision_log"][-8:],
        "environmental_consequences": {
            "affected_area_ha": impact["affected_area_ha"],
            "total_area_ha": impact["total_area_ha"],
            "forest_condition_pct": impact["forest_condition_pct"],
            "habitats_at_risk": impact["habitats_at_risk"],
            "infrastructure_at_risk": impact["infrastructure_at_risk"],
            "evacuated_residents": em_snap["evacuation"]["evacuated_residents"],
            "protected_wildlife": em_snap["wildlife"]["protected_wildlife"],
        },
        "sim_time": sim.get_snapshot()["sim_time"],
        "model_note": sim.get_snapshot()["model_note"],
    }
