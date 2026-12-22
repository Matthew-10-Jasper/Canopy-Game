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
    version="0.2.0-phase2",
    description="Phase 2 connected Everwild Reserve API.",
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
    "phase": 2,
    "code": "EW-BRIEF-002",
    "title": "Everwild Reserve — Connected Sector Briefing",
    "date_label": "Day 1 · 16:15 Local Time",
    "sender": "Regional Forestry Directorate",
    "summary": (
        "Welcome to Everwild Reserve, Coordinator. Skies are clear, Everwild Creek runs steady, "
        "and all four connected sectors — Ranger Headquarters, Greenwood Forest, Pinewood Village, "
        "and Highland Ridge — report healthy baseline conditions."
    ),
    "objectives": [
        "Inspect Ranger Headquarters (Command Cabin, Equipment Garage, Parking Lot, Helipad & Lookout Tower).",
        "Cross the wooden footbridge over Everwild Creek to explore Greenwood Forest and its Wildlife Point.",
        "Follow the gravel road to Pinewood Village (Community Hall, Clinic & Streetlights).",
        "Ascend the northern trail to the Highland Ridge Lookout Tower and Scenic Viewpoint.",
    ],
    "note": "Phase 2 healthy world state: active wildfire simulation and firefighting begin in later phases.",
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
        "phase": 2,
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
