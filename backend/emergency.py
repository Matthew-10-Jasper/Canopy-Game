"""THE LAST CANOPY — Phase 4: Rescue, Teams, Evacuation, Wildlife & Resources.

Deterministic, lightweight emergency management system tightly integrated with
Phase 3 WildfireSimulation state. Zero external APIs, zero database dependencies.
"""

from __future__ import annotations

from enum import Enum
from typing import Any

from pydantic import BaseModel, Field

from backend.simulation import WildfireSimulation


class MissionStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    IN_PROGRESS = "IN_PROGRESS"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"


class TeamStatus(str, Enum):
    AVAILABLE = "AVAILABLE"
    ASSIGNED = "ASSIGNED"


# ---------------------------------------------------------------------------
# Request Models
# ---------------------------------------------------------------------------

class MissionInteractRequest(BaseModel):
    mission_id: str = Field(..., min_length=1, max_length=64)
    action: str = Field(..., min_length=1, max_length=32)


class TeamAssignRequest(BaseModel):
    team_id: str = Field(..., min_length=1, max_length=64)
    mission_id: str = Field(..., min_length=1, max_length=64)


class TeamReleaseRequest(BaseModel):
    team_id: str = Field(..., min_length=1, max_length=64)


# ---------------------------------------------------------------------------
# Initial Definitions (coordinates match frontend/src/world/config.js)
# ---------------------------------------------------------------------------

INITIAL_RESOURCES: dict[str, int] = {
    "medical_supplies": 6,
    "rescue_equipment": 6,
    "transport_capacity": 5,
    "emergency_provisions": 6,
}

RESOURCE_LABELS: dict[str, str] = {
    "medical_supplies": "Medical Supplies",
    "rescue_equipment": "Rescue Equipment",
    "transport_capacity": "Transport Capacity",
    "emergency_provisions": "Emergency Provisions",
}

def _build_initial_teams() -> list[dict[str, Any]]:
    return [
        {
            "id": "forest_rangers",
            "name": "Alpha Ridge Rangers",
            "category": "Forest Rangers",
            "readiness": 88,
            "status": TeamStatus.AVAILABLE.value,
            "assigned_mission_id": None,
            "location": "Ranger Headquarters",
            "specialty_missions": ["missing_hikers", "injured_ranger"],
        },
        {
            "id": "search_rescue",
            "name": "Everwild SAR-1",
            "category": "Search and Rescue",
            "readiness": 90,
            "status": TeamStatus.AVAILABLE.value,
            "assigned_mission_id": None,
            "location": "Ranger Headquarters",
            "specialty_missions": ["missing_hikers", "injured_ranger"],
        },
        {
            "id": "medical_response",
            "name": "Pinewood Med-Team",
            "category": "Medical Response",
            "readiness": 86,
            "status": TeamStatus.AVAILABLE.value,
            "assigned_mission_id": None,
            "location": "Pinewood Village",
            "specialty_missions": ["injured_ranger", "supply_delivery"],
        },
        {
            "id": "wildlife_protection",
            "name": "Canopy Bio-Unit",
            "category": "Wildlife Protection",
            "readiness": 85,
            "status": TeamStatus.AVAILABLE.value,
            "assigned_mission_id": None,
            "location": "Greenwood Forest",
            "specialty_missions": ["wildlife_protection"],
        },
        {
            "id": "emergency_logistics",
            "name": "HQ Supply Convoy",
            "category": "Emergency Logistics",
            "readiness": 88,
            "status": TeamStatus.AVAILABLE.value,
            "assigned_mission_id": None,
            "location": "Ranger Headquarters",
            "specialty_missions": ["village_evacuation", "supply_delivery"],
        },
    ]


def _build_initial_missions() -> list[dict[str, Any]]:
    return [
        {
            "id": "missing_hikers",
            "title": "Missing Hikers",
            "description": "Two hikers reported stranded along the western Greenwood trail. Locate them and guide them safely to the Ranger HQ Helipad.",
            "location_id": "greenwood_forest",
            "location_name": "Greenwood Forest",
            "status": MissionStatus.AVAILABLE.value,
            "urgency": "HIGH",
            "step": 0,  # 0: find hikers, 1: escort to safe zone, 2: complete
            "total_steps": 2,
            "objectives": [
                {"label": "Locate stranded hikers in Greenwood Forest", "done": False},
                {"label": "Guide hikers to Ranger HQ Helipad safe zone", "done": False},
            ],
            "target": {"x": -74.0, "z": 48.0, "label": "Stranded Hikers"},
            "destination": {"x": 14.5, "z": 11.5, "label": "HQ Helipad Safe Zone"},
            "resource_cost": {"rescue_equipment": 1, "transport_capacity": 1},
            "resources_spent": False,
            "assigned_team_id": None,
            "recommended_category": "Search and Rescue",
            "deadline_tick": 34,
            "consequence_summary": "",
        },
        {
            "id": "injured_ranger",
            "title": "Injured Ranger",
            "description": "A field ranger twisted an ankle near the northern ridge trail. Reach them and coordinate evacuation to Pinewood Clinic.",
            "location_id": "highland_ridge",
            "location_name": "Highland Ridge",
            "status": MissionStatus.AVAILABLE.value,
            "urgency": "HIGH",
            "step": 0,
            "total_steps": 2,
            "objectives": [
                {"label": "Reach the injured ranger below Highland Ridge", "done": False},
                {"label": "Evacuate ranger to Pinewood Clinic", "done": False},
            ],
            "target": {"x": -10.0, "z": -68.0, "label": "Injured Ranger"},
            "destination": {"x": 84.5, "z": 39.5, "label": "Pinewood Clinic"},
            "resource_cost": {"medical_supplies": 2, "rescue_equipment": 1},
            "resources_spent": False,
            "assigned_team_id": None,
            "recommended_category": "Medical Response",
            "deadline_tick": 32,
            "consequence_summary": "",
        },
        {
            "id": "village_evacuation",
            "title": "Pinewood Village Evacuation",
            "description": "Assist residents gathering at the Community Hall and escort two evacuation waves safely to the Ranger HQ Safe Zone.",
            "location_id": "pinewood_village",
            "location_name": "Pinewood Village",
            "status": MissionStatus.AVAILABLE.value,
            "urgency": "MODERATE",
            "step": 0,  # 0: assist wave 1 at Community Hall, 1: escort wave 1 to HQ, 2: confirm wave 2 -> complete
            "total_steps": 2,
            "objectives": [
                {"label": "Meet residents at Pinewood Community Hall", "done": False},
                {"label": "Escort evacuation convoy to Ranger HQ Safe Zone", "done": False},
            ],
            "target": {"x": 76.0, "z": 27.0, "label": "Community Hall Assembly"},
            "destination": {"x": 0.0, "z": 12.0, "label": "Ranger HQ Safe Zone"},
            "resource_cost": {"transport_capacity": 2, "emergency_provisions": 1},
            "resources_spent": False,
            "assigned_team_id": None,
            "recommended_category": "Emergency Logistics",
            "deadline_tick": 38,
            "consequence_summary": "",
        },
        {
            "id": "wildlife_protection",
            "title": "Wildlife Protection",
            "description": "Displaced forest deer are pausing near Everwild Creek. Guide them northward toward the Northern Alpine Sanctuary.",
            "location_id": "greenwood_forest",
            "location_name": "Greenwood Forest",
            "status": MissionStatus.AVAILABLE.value,
            "urgency": "MODERATE",
            "step": 0,
            "total_steps": 2,
            "objectives": [
                {"label": "Locate displaced wildlife near Everwild Creek", "done": False},
                {"label": "Guide wildlife to Northern Alpine Sanctuary", "done": False},
            ],
            "target": {"x": -58.0, "z": 28.0, "label": "Displaced Wildlife"},
            "destination": {"x": 18.0, "z": -56.0, "label": "Northern Alpine Sanctuary"},
            "resource_cost": {"rescue_equipment": 1, "emergency_provisions": 1},
            "resources_spent": False,
            "assigned_team_id": None,
            "recommended_category": "Wildlife Protection",
            "deadline_tick": 36,
            "consequence_summary": "",
        },
        {
            "id": "supply_delivery",
            "title": "Emergency Supply Delivery",
            "description": "Collect emergency medical & provision crates at Ranger Headquarters and deliver them to Pinewood Clinic.",
            "location_id": "ranger_hq",
            "location_name": "Ranger Headquarters",
            "status": MissionStatus.AVAILABLE.value,
            "urgency": "MODERATE",
            "step": 0,
            "total_steps": 2,
            "objectives": [
                {"label": "Collect emergency crates at HQ Readiness Rack", "done": False},
                {"label": "Deliver supplies to Pinewood Clinic", "done": False},
            ],
            "target": {"x": -11.0, "z": -8.6, "label": "HQ Supply Crates"},
            "destination": {"x": 84.5, "z": 39.5, "label": "Pinewood Clinic"},
            "resource_cost": {"medical_supplies": 1, "emergency_provisions": 2},
            "resources_spent": False,
            "assigned_team_id": None,
            "recommended_category": "Emergency Logistics",
            "deadline_tick": 40,
            "consequence_summary": "",
        },
    ]


# ---------------------------------------------------------------------------
# Phase 4 Emergency Management Class
# ---------------------------------------------------------------------------

class EmergencyManager:
    """Authoritative Phase 4 missions, teams, evacuation, wildlife & resources."""

    def __init__(self) -> None:
        self.reset()

    def reset(self) -> None:
        self.resources: dict[str, int] = dict(INITIAL_RESOURCES)
        self.max_resources: dict[str, int] = dict(INITIAL_RESOURCES)
        self.teams: list[dict[str, Any]] = _build_initial_teams()
        self.missions: list[dict[str, Any]] = _build_initial_missions()
        self.evacuation: dict[str, Any] = {
            "community": "Pinewood Village",
            "total_residents": 24,
            "evacuated_residents": 0,
            "remaining_residents": 24,
            "safe_location": "Ranger HQ Safe Zone (0, 12)",
            "road_status": "OPEN",
            "threat_level": "HEALTHY",
        }
        self.wildlife: dict[str, Any] = {
            "total_needing_help": 12,
            "protected_wildlife": 0,
            "remaining_wildlife": 12,
            "safe_habitat": "Northern Alpine Sanctuary (18, -56)",
            "threatened_habitats": [],
            "habitat_damage_pct": 0.0,
        }
        # Cumulative decision delta log (consumed by Phase 5 ConsequenceEngine!)
        self.events: list[dict[str, Any]] = []
        self._last_synced_tick = -1
        self._alerted_deadlines: set[str] = set()

    def _find_mission(self, mission_id: str) -> dict[str, Any]:
        for m in self.missions:
            if m["id"] == mission_id:
                return m
        raise ValueError(f"Unknown mission: {mission_id}")

    def _find_team(self, team_id: str) -> dict[str, Any]:
        for t in self.teams:
            if t["id"] == team_id:
                return t
        raise ValueError(f"Unknown team: {team_id}")

    def _record_event(self, sim_tick: int, sim_time: str, category: str, message: str, deltas: dict[str, int]) -> None:
        self.events.append(
            {
                "id": f"EVT-{len(self.events) + 1:03d}",
                "tick": sim_tick,
                "sim_time": sim_time,
                "category": category,
                "message": message,
                "deltas": deltas,
            }
        )

    def sync_with_simulation(self, sim: WildfireSimulation) -> None:
        """Keep evacuation, wildlife, mission urgency & deadlines synced to Phase 3."""
        impact = sim.get_impact()
        snap_time = sim.get_snapshot()["sim_time"]
        tick = sim.tick_count

        # Update Pinewood Village evacuation threat & road status
        v_state = impact["location_status"]["pinewood_village"]["state"]
        self.evacuation["threat_level"] = v_state
        haz = set(impact["hazardous_routes"])
        if "pinewood_road" in haz:
            self.evacuation["road_status"] = "HAZARDOUS"
        elif v_state in ("WARNING", "BURNING"):
            self.evacuation["road_status"] = "CRITICAL"
        else:
            self.evacuation["road_status"] = "OPEN"

        # Update wildlife threatened habitats & damage %
        self.wildlife["threatened_habitats"] = list(impact["habitats_at_risk"])
        gw = impact["location_status"]["greenwood_forest"]
        dmg_ratio = 0.0
        if gw["zones_total"] > 0:
            dmg_ratio = (gw["zones_burned"] * 1.0 + gw["zones_burning"] * 0.55) / gw["zones_total"]
        self.wildlife["habitat_damage_pct"] = round(min(100.0, dmg_ratio * 100.0), 1)

        if tick == self._last_synced_tick:
            return
        self._last_synced_tick = tick

        # Escalate urgency / apply fair delay consequences
        for m in self.missions:
            if m["status"] in (MissionStatus.COMPLETED.value, MissionStatus.FAILED.value):
                continue
            remaining = m["deadline_tick"] - tick
            if remaining <= 8 and m["urgency"] != "CRITICAL":
                m["urgency"] = "CRITICAL"
                key = f"urg_{m['id']}"
                if key not in self._alerted_deadlines:
                    self._alerted_deadlines.add(key)
                    self._record_event(
                        tick,
                        snap_time,
                        "urgency",
                        f"Delayed response: {m['title']} has escalated to CRITICAL urgency.",
                        {"community_confidence": -4, "team_readiness": -2},
                    )
            elif remaining <= 0 and m["status"] == MissionStatus.AVAILABLE.value:
                m["status"] = MissionStatus.FAILED.value
                m["consequence_summary"] = "Mission expired before a rescue could be initiated."
                if m["assigned_team_id"]:
                    try:
                        tm = self._find_team(m["assigned_team_id"])
                        tm["status"] = TeamStatus.AVAILABLE.value
                        tm["assigned_mission_id"] = None
                        tm["readiness"] = max(20, tm["readiness"] - 10)
                    except ValueError:
                        pass
                    m["assigned_team_id"] = None
                self._record_event(
                    tick,
                    snap_time,
                    "mission_failed",
                    f"Mission incomplete: {m['title']} could not be completed in time.",
                    {"human_safety": -10 if m["location_id"] != "greenwood_forest" or m["id"] == "missing_hikers" else -4, "wildlife_protection": -12 if m["id"] == "wildlife_protection" else 0, "team_readiness": -8, "community_confidence": -8},
                )

    def _can_afford(self, cost: dict[str, int]) -> tuple[bool, list[str]]:
        missing = []
        for k, v in cost.items():
            if self.resources.get(k, 0) < v:
                missing.append(f"{RESOURCE_LABELS.get(k, k)} (need {v}, have {self.resources.get(k, 0)})")
        return len(missing) == 0, missing

    def _consume_resources(self, cost: dict[str, int]) -> None:
        for k, v in cost.items():
            self.resources[k] = max(0, self.resources.get(k, 0) - v)

    def assign_team(self, team_id: str, mission_id: str, sim: WildfireSimulation) -> dict[str, Any]:
        team = self._find_team(team_id)
        mission = self._find_mission(mission_id)

        if mission["status"] in (MissionStatus.COMPLETED.value, MissionStatus.FAILED.value):
            raise ValueError("Cannot assign a team to a finished mission.")
        if team["status"] != TeamStatus.AVAILABLE.value:
            raise ValueError(f"{team['name']} is currently assigned to another mission.")

        # Release any previously assigned team from this mission
        if mission["assigned_team_id"]:
            old_team = self._find_team(mission["assigned_team_id"])
            old_team["status"] = TeamStatus.AVAILABLE.value
            old_team["assigned_mission_id"] = None
            old_team["location"] = "Ranger Headquarters"

        team["status"] = TeamStatus.ASSIGNED.value
        team["assigned_mission_id"] = mission_id
        team["location"] = mission["location_name"]
        mission["assigned_team_id"] = team_id

        is_specialist = mission_id in team["specialty_missions"]
        snap_time = sim.get_snapshot()["sim_time"]
        self._record_event(
            sim.tick_count,
            snap_time,
            "team_assign",
            f"Assigned {team['name']} to {mission['title']}" + (" (specialist match!)." if is_specialist else " (general support)."),
            {"team_readiness": 3 if is_specialist else -1},
        )
        return {
            "assigned": True,
            "specialist_match": is_specialist,
            "message": f"{team['name']} dispatched to {mission['title']}."
            + (" Specialist match boosts outcome!" if is_specialist else ""),
            "state": self.get_snapshot(sim),
        }

    def release_team(self, team_id: str, sim: WildfireSimulation) -> dict[str, Any]:
        team = self._find_team(team_id)
        if team["assigned_mission_id"]:
            try:
                m = self._find_mission(team["assigned_team_id"])
                m["assigned_team_id"] = None
            except ValueError:
                pass
        team["status"] = TeamStatus.AVAILABLE.value
        team["assigned_mission_id"] = None
        team["location"] = "Ranger Headquarters"
        return {"released": True, "state": self.get_snapshot(sim)}

    def interact_mission(self, mission_id: str, action: str, sim: WildfireSimulation) -> dict[str, Any]:
        """Advance a physical 3D mission step (`pickup`/`collect`/`evacuate_start` -> `deliver`/`complete`)."""
        self.sync_with_simulation(sim)
        mission = self._find_mission(mission_id)
        snap_time = sim.get_snapshot()["sim_time"]

        if mission["status"] in (MissionStatus.COMPLETED.value, MissionStatus.FAILED.value):
            raise ValueError(f"{mission['title']} is already {mission['status'].lower()}.")

        # Step 0 -> Step 1: Initiate rescue / pickup / collect
        if mission["step"] == 0 and action in ("pickup", "start", "collect", "evacuate", "guide"):
            # Consume limited resources once (specialist team saves 1 unit of first non-zero cost item!)
            if not mission["resources_spent"]:
                effective_cost = dict(mission["resource_cost"])
                if mission["assigned_team_id"]:
                    tm = self._find_team(mission["assigned_team_id"])
                    if mission_id in tm["specialty_missions"]:
                        for rk, rv in effective_cost.items():
                            if rv > 1:
                                effective_cost[rk] = rv - 1
                                break
                ok, missing = self._can_afford(effective_cost)
                if not ok:
                    self._record_event(
                        sim.tick_count,
                        snap_time,
                        "resource_shortage",
                        f"Insufficient resources to launch {mission['title']}: {', '.join(missing)}.",
                        {"team_readiness": -2},
                    )
                    raise ValueError(f"Insufficient resources: {', '.join(missing)}.")
                self._consume_resources(effective_cost)
                mission["resources_spent"] = True

            mission["step"] = 1
            mission["status"] = MissionStatus.IN_PROGRESS.value
            mission["objectives"][0]["done"] = True

            # Partial evacuation / wildlife progress immediately visible
            if mission_id == "village_evacuation":
                self.evacuation["evacuated_residents"] = 12
                self.evacuation["remaining_residents"] = 12
            elif mission_id == "wildlife_protection":
                self.wildlife["protected_wildlife"] = 4
                self.wildlife["remaining_wildlife"] = 8

            msg = f"{mission['title']} in progress — escort/deliver to {mission['destination']['label']}."
            return {"message": msg, "mission": mission, "state": self.get_snapshot(sim)}

        # Step 1 -> Step 2: Reach safe zone / clinic / sanctuary -> COMPLETED
        if mission["step"] == 1 and action in ("deliver", "complete", "drop", "escort"):
            mission["step"] = 2
            mission["status"] = MissionStatus.COMPLETED.value
            mission["objectives"][1]["done"] = True

            # Specialist team bonus
            bonus = 0
            if mission["assigned_team_id"]:
                tm = self._find_team(mission["assigned_team_id"])
                if mission_id in tm["specialty_missions"]:
                    bonus = 4
                    tm["readiness"] = min(100, tm["readiness"] + 5)
                tm["status"] = TeamStatus.AVAILABLE.value
                tm["assigned_mission_id"] = None
                tm["location"] = mission["destination"]["label"]

            deltas: dict[str, int] = {}
            if mission_id == "missing_hikers":
                deltas = {"human_safety": 12 + bonus, "community_confidence": 8}
                mission["consequence_summary"] = "Both hikers reached the HQ Helipad safely."
            elif mission_id == "injured_ranger":
                deltas = {"team_readiness": 12 + bonus, "human_safety": 10}
                mission["consequence_summary"] = "Injured ranger stabilized and delivered to Pinewood Clinic."
            elif mission_id == "village_evacuation":
                self.evacuation["evacuated_residents"] = self.evacuation["total_residents"]
                self.evacuation["remaining_residents"] = 0
                deltas = {"human_safety": 16 + bonus, "community_confidence": 12}
                mission["consequence_summary"] = "All 24 Pinewood Village residents reached the safe zone."
            elif mission_id == "wildlife_protection":
                self.wildlife["protected_wildlife"] = self.wildlife["total_needing_help"]
                self.wildlife["remaining_wildlife"] = 0
                deltas = {"wildlife_protection": 22 + bonus, "forest_conservation": 6}
                mission["consequence_summary"] = "Displaced wildlife guided safely to the Northern Alpine Sanctuary."
            elif mission_id == "supply_delivery":
                deltas = {"community_confidence": 10 + bonus, "team_readiness": 8, "human_safety": 6}
                mission["consequence_summary"] = "Emergency supplies delivered to Pinewood Clinic."

            self._record_event(
                sim.tick_count,
                snap_time,
                "mission_completed",
                f"COMPLETED: {mission['title']} — {mission['consequence_summary']}",
                deltas,
            )
            return {
                "message": f"Mission Complete: {mission['title']}!",
                "mission": mission,
                "state": self.get_snapshot(sim),
            }

        raise ValueError(f"Action '{action}' is not valid for {mission['title']} at step {mission['step']}.")

    def get_snapshot(self, sim: WildfireSimulation) -> dict[str, Any]:
        self.sync_with_simulation(sim)
        available_teams = sum(1 for t in self.teams if t["status"] == TeamStatus.AVAILABLE.value)
        completed = sum(1 for m in self.missions if m["status"] == MissionStatus.COMPLETED.value)
        failed = sum(1 for m in self.missions if m["status"] == MissionStatus.FAILED.value)
        pending = len(self.missions) - completed - failed
        total_res = sum(self.resources.values())
        max_res = max(1, sum(self.max_resources.values()))

        return {
            "missions": [
                {**m, "objectives": [dict(o) for o in m["objectives"]]}
                for m in self.missions
            ],
            "mission_counts": {
                "total": len(self.missions),
                "completed": completed,
                "pending": pending,
                "failed": failed,
            },
            "teams": [dict(t) for t in self.teams],
            "available_team_count": available_teams,
            "resources": dict(self.resources),
            "max_resources": dict(self.max_resources),
            "resource_labels": dict(RESOURCE_LABELS),
            "resource_pct": round((total_res / max_res) * 100.0, 1),
            "evacuation": dict(self.evacuation),
            "wildlife": dict(self.wildlife),
            "events": list(self.events),
        }


# Singleton in-memory emergency manager
_emergency_mgr: EmergencyManager | None = None


def get_emergency_manager() -> EmergencyManager:
    global _emergency_mgr
    if _emergency_mgr is None:
        _emergency_mgr = EmergencyManager()
    return _emergency_mgr


def reset_emergency_manager() -> EmergencyManager:
    global _emergency_mgr
    _emergency_mgr = EmergencyManager()
    return _emergency_mgr
