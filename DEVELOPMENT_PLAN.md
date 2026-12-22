# THE LAST CANOPY — Six-Phase Development Plan

## Phase 1: Foundation & Exploration (COMPLETE)
- Project structure (Vite + Three.js ES modules + FastAPI backend).
- Git initialization, documentation (`GAME_DESIGN.md`, `WORLD_DESIGN.md`, `DEVELOPMENT_PLAN.md`, `README.md`).
- Cinematic main menu (`New Game`, `Continue`, `Settings`, `Credits`, `Exit`).
- Skippable opening cinematic camera flyover.
- Stylised third-person Wildfire Emergency Response Coordinator character.
- `E`-key Ranger HQ interactions, initial briefing modal (backed by FastAPI), interactive Regional Map.

## Phase 2: Cinematic 3D Forest Environment (CURRENT — COMPLETE)
- Upgraded terrain with meaningful valleys, hills, winding **Everwild Creek**, sandy banks, and distant snow-capped mountain ring.
- Arched **wooden footbridge** connecting Ranger HQ to Greenwood Forest with walkable deck height.
- Expanded **Ranger Headquarters** (Command Cabin + `EVERWILD HQ` sign, Equipment Garage, Parking Area with Ranger Truck, Helipad, Lookout Tower, stepping-stone pathways).
- Expanded **Greenwood Forest** (5 vegetation varieties via `InstancedMesh`, loop trail, Wildlife Observation Point).
- Expanded **Pinewood Village** (6 timber houses, Community Hall, Clinic with medical cross emblem, 6 streetlights, notice board).
- Expanded **Highland Ridge** (Summit Fire Lookout Tower, Scenic Viewpoint Terrace, wind anemometer mast).
- Animated flowing water, wind-swaying canopies/grass, soaring birds, clouds, and dust motes.
- Player jump (`Space`) with gravity/coyote time, **camera collision ray-stepping**, pause menu (`Esc`), and **Location Discovery Banner**.

## Phase 3: Wildfire Simulation Engine (NOT STARTED)
- Grid/sector wildfire ignition & wind-driven spread simulation.
- Smoke plumes, ember glow, heat-index map overlay on the regional map.
- Dynamic environmental transition from healthy canopy to threatened zones.

## Phase 4: Firefighting & Response Mechanics (NOT STARTED)
- Coordinator firefighting tools, firebreak clearing, water-drop requests via helipad.
- Dispatchable ranger units and equipment allocation.

## Phase 5: Rescue Missions & Incident Command (NOT STARTED)
- Pinewood Village evacuation workflows and stranded hiker rescues.
- Dynamic radio incident feeds and branching tactical objectives.

## Phase 6: Campaign Polish & Release (NOT STARTED)
- Full campaign arc, multiple evaluation outcomes, audio mix, accessibility, and final Pentium-class profiling.
