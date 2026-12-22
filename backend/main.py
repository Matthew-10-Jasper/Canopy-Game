"""THE LAST CANOPY — Phase 1 Backend API.

Lightweight FastAPI foundation serving health status, locked Everwild Reserve
world coordinates, and the initial coordinator briefing.

Phase 1 boundaries: no wildfire spread simulation, firefighting mechanics,
AI-generated incidents, resource economy, or multiplayer.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from backend.ai_assistant import BriefingQuestionRequest, answer_emergency_briefing
from backend.consequences import compute_consequences, evaluate_ending
from backend.emergency import (
    MissionInteractRequest,
    TeamAssignRequest,
    TeamReleaseRequest,
    get_emergency_manager,
    reset_emergency_manager,
)
from backend.simulation import (
    SimulationControlRequest,
    SimulationStartRequest,
    SimulationTickRequest,
    get_or_create_simulation,
    start_simulation,
)

app = FastAPI(
    title="The Last Canopy API",
    version="1.0.0",
    description="Release API for The Last Canopy — Everwild Reserve (Phases 1–6).",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5173",
        "http://localhost:5173",
        "http://127.0.0.1:4173",
        "http://localhost:4173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

# Locked Phase 1 world layout (single source of truth echoed by frontend/src/world/config.js)
WORLD_LOCATIONS: list[dict[str, Any]] = [
    {
        "id": "ranger_hq",
        "name": "Ranger Headquarters",
        "x": 0.0,
        "z": 0.0,
        "radius": 26.0,
        "status": "Healthy — Operational",
        "description": "Central command plateau housing the Command Cabin, Fire Lookout Tower, helipad, and briefing kiosk.",
    },
    {
        "id": "greenwood_forest",
        "name": "Greenwood Forest",
        "x": -68.0,
        "z": 42.0,
        "radius": 44.0,
        "status": "Healthy — Dense Canopy",
        "description": "Old-growth western pine basin with mossy granite ridges and trail access from HQ.",
    },
    {
        "id": "pinewood_village",
        "name": "Pinewood Village",
        "x": 76.0,
        "z": 38.0,
        "radius": 32.0,
        "status": "Healthy — Calm",
        "description": "Timber valley community southeast of Headquarters connected by the gravel service road.",
    },
    {
        "id": "highland_ridge",
        "name": "Highland Ridge",
        "x": 0.0,
        "z": -88.0,
        "radius": 34.0,
        "status": "Healthy — Clear Visibility",
        "description": "Northern granite ridge overlook providing unobstructed sightlines across Everwild Reserve.",
    },
]

INITIAL_BRIEFING: dict[str, Any] = {
    "phase": 3,
    "code": "EW-BRIEF-003",
    "title": "Everwild Reserve — Wildfire Simulation Briefing",
    "date_label": "Day 1 · 16:15 Local Time",
    "sender": "Regional Forestry Directorate",
    "summary": (
        "Alert, Coordinator. Automated ridge sensors have detected an initial wildfire outbreak "
        "in Greenwood Forest. Use the Command Centre, Regional Map, weather telemetry, and "
        "emergency reports to monitor simplified fire progression across all four sectors of Everwild Reserve."
    ),
    "objectives": [
        "Monitor the outbreak in Greenwood Forest and track wind direction toward the creek and ridge.",
        "Open the Regional Map [M] to inspect Healthy, Warning, Burning, and Burned zones.",
        "Review Emergency Reports [R] and Command Centre controls (Pause, Resume, Speed).",
        "Observe how Everwild Creek, humidity, wind, and rainfall influence fire progression.",
    ],
    "note": "Simplified educational game simulation — active firefighting and rescue missions begin in Phase 4+.",
}


# Minimal in-memory checkpoint note for Phase 1 Continue parity (frontend also uses localStorage)
class CheckpointPayload(BaseModel):
    x: float = Field(..., ge=-150.0, le=150.0)
    z: float = Field(..., ge=-150.0, le=150.0)
    briefing_read: bool = False


_latest_checkpoint: dict[str, Any] = {}


@app.get("/api/health")
def health_check() -> dict[str, Any]:
    """Backend health endpoint for Phase 1 verification."""
    return {
        "status": "ok",
        "game": "The Last Canopy",
        "reserve": "Everwild Reserve",
        "phase": 6,
        "version": "1.0.0",
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/world")
def get_world_layout() -> dict[str, Any]:
    """Return locked Everwild Reserve world-coordinate layout."""
    return {
        "reserve": "Everwild Reserve",
        "bounds": {"min_x": -150, "max_x": 150, "min_z": -150, "max_z": 150},
        "river": {"name": "Everwild Creek", "bridge": {"x": -36.5, "z": 24.5}},
        "locations": WORLD_LOCATIONS,
    }


@app.get("/api/briefing")
def get_initial_briefing() -> dict[str, Any]:
    """Return the Phase 1 opening Coordinator briefing."""
    return INITIAL_BRIEFING


@app.post("/api/checkpoint")
def save_checkpoint(payload: CheckpointPayload) -> dict[str, Any]:
    """Persist lightweight Phase 1 player position in memory."""
    _latest_checkpoint.clear()
    _latest_checkpoint.update(
        {
            "x": round(payload.x, 2),
            "z": round(payload.z, 2),
            "briefing_read": payload.briefing_read,
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
    )
    return {"saved": True, "checkpoint": _latest_checkpoint}


# ---------------------------------------------------------------------------
# Phase 3 Wildfire & Emergency Simulation Endpoints
# ---------------------------------------------------------------------------

@app.post("/api/simulation/start")
def api_simulation_start(req: SimulationStartRequest | None = None) -> dict[str, Any]:
    """Start or reset the deterministic Everwild Reserve wildfire simulation."""
    sim = start_simulation(req or SimulationStartRequest())
    return sim.get_snapshot()


@app.get("/api/simulation/state")
def api_simulation_state() -> dict[str, Any]:
    """Return full current wildfire simulation state."""
    return get_or_create_simulation().get_snapshot()


@app.post("/api/simulation/tick")
def api_simulation_tick(req: SimulationTickRequest | None = None) -> dict[str, Any]:
    """Advance simulation by controlled ticks (honors pause unless force=True)."""
    payload = req or SimulationTickRequest()
    sim = get_or_create_simulation()
    advanced = sim.step(steps=payload.steps, force=payload.force)
    snap = sim.get_snapshot()
    snap["advanced"] = advanced
    return snap


@app.post("/api/simulation/control")
def api_simulation_control(req: SimulationControlRequest) -> dict[str, Any]:
    """Update simulation pause state or speed (1x, 2x, 4x)."""
    sim = get_or_create_simulation()
    if req.paused is not None:
        sim.paused = req.paused
    if req.speed is not None:
        if req.speed not in (1, 2, 4):
            from fastapi import HTTPException
            raise HTTPException(status_code=400, detail="Speed must be 1, 2, or 4.")
        sim.speed = req.speed
    return sim.get_snapshot()


@app.get("/api/simulation/weather")
def api_simulation_weather() -> dict[str, Any]:
    """Return current in-game weather telemetry."""
    sim = get_or_create_simulation()
    return {"sim_time": sim.get_snapshot()["sim_time"], "weather": dict(sim.weather)}


@app.get("/api/simulation/reports")
def api_simulation_reports() -> dict[str, Any]:
    """Return scripted emergency reports generated so far."""
    sim = get_or_create_simulation()
    return {"count": len(sim.reports), "reports": list(sim.reports)}


@app.get("/api/simulation/impact")
def api_simulation_impact() -> dict[str, Any]:
    """Return environmental impact metrics across Everwild Reserve."""
    sim = get_or_create_simulation()
    return {"sim_time": sim.get_snapshot()["sim_time"], "impact": sim.get_impact()}


# ---------------------------------------------------------------------------
# Phase 4: Rescue Missions, Teams, Evacuation, Wildlife & Resources
# ---------------------------------------------------------------------------

@app.get("/api/emergency/state")
def api_emergency_state() -> dict[str, Any]:
    """Return full Phase 4 emergency state + Phase 5 consequence indicators."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    return {
        "emergency": em.get_snapshot(sim),
        "consequences": compute_consequences(sim, em),
    }


@app.post("/api/emergency/reset")
def api_emergency_reset() -> dict[str, Any]:
    """Reset Phase 4 emergency missions/teams/resources."""
    sim = get_or_create_simulation()
    em = reset_emergency_manager()
    return {
        "emergency": em.get_snapshot(sim),
        "consequences": compute_consequences(sim, em),
    }


@app.post("/api/emergency/mission/interact")
def api_mission_interact(req: MissionInteractRequest) -> dict[str, Any]:
    """Advance a physical 3D mission step with deterministic resource validation."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    try:
        res = em.interact_mission(req.mission_id, req.action, sim)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    res["consequences"] = compute_consequences(sim, em)
    return res


@app.post("/api/emergency/team/assign")
def api_team_assign(req: TeamAssignRequest) -> dict[str, Any]:
    """Assign an available emergency response team to an active mission."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    try:
        res = em.assign_team(req.team_id, req.mission_id, sim)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    res["consequences"] = compute_consequences(sim, em)
    return res


@app.post("/api/emergency/team/release")
def api_team_release(req: TeamReleaseRequest) -> dict[str, Any]:
    """Release an assigned team back to available reserve readiness."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    try:
        res = em.release_team(req.team_id, sim)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    res["consequences"] = compute_consequences(sim, em)
    return res


# ---------------------------------------------------------------------------
# Phase 5: AI Briefing Assistant, Consequences & Final Ending Evaluation
# ---------------------------------------------------------------------------

@app.post("/api/ai/briefing")
def api_ai_briefing(req: BriefingQuestionRequest) -> dict[str, Any]:
    """Ask the HQ Emergency Briefing Assistant about live reserve conditions."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    return answer_emergency_briefing(req.question, sim, em)


@app.get("/api/consequences")
def api_consequences() -> dict[str, Any]:
    """Return the 6 central consequence indicators and explainable decision log."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    return compute_consequences(sim, em)


@app.post("/api/ending/evaluate")
def api_ending_evaluate() -> dict[str, Any]:
    """Evaluate final ending deterministically and return End-of-Game Report."""
    sim = get_or_create_simulation()
    em = get_emergency_manager()
    return evaluate_ending(sim, em)


@app.post("/api/game/reset")
def api_game_reset() -> dict[str, Any]:
    """Reset both wildfire simulation and emergency state in one clean call."""
    sim = start_simulation(SimulationStartRequest())
    em = reset_emergency_manager()
    return {
        "reset": True,
        "simulation": sim.get_snapshot(),
        "emergency": em.get_snapshot(sim),
        "consequences": compute_consequences(sim, em),
    }
