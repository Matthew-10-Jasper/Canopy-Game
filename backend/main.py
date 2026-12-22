"""THE LAST CANOPY — Phase 1 Backend API.

Lightweight FastAPI foundation serving health status, locked Everwild Reserve
world coordinates, and the initial coordinator briefing.

Phase 1 boundaries: no wildfire spread simulation, firefighting mechanics,
AI-generated incidents, resource economy, or multiplayer.
"""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(
    title="The Last Canopy API",
    version="0.1.0-phase1",
    description="Phase 1 foundation API for Everwild Reserve.",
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
    "phase": 1,
    "code": "EW-BRIEF-001",
    "title": "Everwild Reserve — Morning Readiness Briefing",
    "date_label": "Day 1 · 16:15 Local Time",
    "sender": "Regional Forestry Directorate",
    "summary": (
        "Welcome to Everwild Reserve, Coordinator. Skies are clear, canopy humidity is stable, "
        "and all four reserve sectors report nominal baseline conditions. "
        "Use today's patrol window to orient yourself around Ranger Headquarters, confirm road "
        "connections to Greenwood Forest and Pinewood Village, and verify visibility toward Highland Ridge."
    ),
    "objectives": [
        "Familiarize yourself with Ranger Headquarters and its interactive stations.",
        "Inspect the Regional Map Kiosk to confirm all four sector coordinates.",
        "Verify baseline communications at the Radio Mast and Fire Lookout Tower base.",
        "Explore the surrounding trails toward Greenwood Forest, Pinewood Village, and Highland Ridge.",
    ],
    "note": "Phase 1 foundation state: active wildfire incidents and dispatch systems are scheduled for later phases.",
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
        "phase": 1,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@app.get("/api/world")
def get_world_layout() -> dict[str, Any]:
    """Return locked Everwild Reserve world-coordinate layout."""
    return {
        "reserve": "Everwild Reserve",
        "bounds": {"min_x": -150, "max_x": 150, "min_z": -150, "max_z": 150},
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
