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

## Phase 3: Wildfire & Emergency Simulation (CURRENT — COMPLETE)
- Deterministic 6×6 zone-based educational wildfire simulation (`backend/simulation.py`, 36 zones = 450 ha).
- Zone states: `HEALTHY`, `WARNING`, `BURNING`, `BURNED` with fuel load, vegetation density, moisture, slope, wind alignment, humidity, rainfall, and river/road/rock barriers.
- Dynamic scripted weather progression (temperature, humidity, wind speed/direction, rainfall, dryness, risk level).
- Lightweight 3D `InstancedMesh` flames, wind-leaning smoke billows, ground state overlays, 2 reusable local `PointLight`s, and subtle proximity smoke visibility fog.
- Scripted, deduplicated emergency reporting system (`INFO` / `WARNING` / `CRITICAL` with simulated timestamps).
- Upgraded Regional Fire Map (`M`) with 6×6 zones, fire origin, wind compass arrow, and hazardous route highlights.
- Upgraded HQ Command Centre (`B`) with Briefing, Weather & Sim controls (`Pause`/`Resume`/`1×`/`2×`/`4×`/`+1 Tick`/`Reset`), Environmental Impact, and Reports (`R`).
- FastAPI simulation endpoints: `/api/simulation/start`, `/state`, `/tick`, `/control`, `/weather`, `/reports`, `/impact`.

## Phase 4: Rescue & Emergency Management (COMPLETE)
- 5 physical 3D interactive missions inside Everwild Reserve (`Missing Hikers`, `Injured Ranger`, `Pinewood Village Evacuation`, `Wildlife Protection`, `Emergency Supply Delivery`) with glowing pickup & safe-zone beacons.
- 5 assignable Emergency Response Teams (`Forest Rangers`, `Search and Rescue`, `Medical Response`, `Wildlife Protection`, `Emergency Logistics`) with specialist match bonuses & readiness tracking.
- Limited emergency resources (`Medical Supplies`, `Rescue Equipment`, `Transport Capacity`, `Emergency Provisions`) with strict insufficiency feedback.
- Live Pinewood Village evacuation & Greenwood wildlife protection tracking linked to Phase 3 wildfire simulation.

## Phase 5: AI Intelligence & Consequence System (COMPLETE)
- Optional cached Gemini AI Emergency Briefing Assistant (`backend/ai_assistant.py`) grounded strictly in verified live game state, with factual rule-based fallback when no API key is set.
- Central Decision Consequence Engine (`backend/consequences.py`) tracking 6 indicators (`Human Safety`, `Wildlife Protection`, `Forest Conservation`, `Team Readiness`, `Emergency Resources`, `Community Confidence`) + explainable decision log.
- 3 deterministic endings evaluated from cumulative gameplay (`THE FOREST LIVES`, `A COSTLY VICTORY`, `THE BURNING LEGACY`) with full End-of-Game Report & restart flow.
- API routes: `/api/emergency/state`, `/mission/interact`, `/team/assign`, `/team/release`, `/reset`, `/api/ai/briefing`, `/api/consequences`, `/api/ending/evaluate`.

## Phase 6: Final Polish, Optimisation, Testing & Release (COMPLETE — v1.0)
- Original procedural Web Audio API soundscape (`frontend/src/systems/audio.js`) with Master, Ambience/Music, Effects volumes, Mute toggle, wind/creek/fire spatialization, bird chirps, footsteps, alert chimes, and ending chords.
- Character interaction/reach animation, sprint lean, NPC idle/grazing animations.
- Hardened v2 save/restore persistence (`frontend/src/systems/storage.js`) with corrupt-save resilience & two-click Reset Saved Progress.
- Accessibility polish: colour-independent alert symbols (`▲`, `◆`, `●`), optional FPS counter badge, updated v1.0 Main Menu & wildfire-focused opening cinematic.
- Clean unified `/api/game/reset` endpoint & full release verification (`pytest`, `npm run check`, `vite build`).
- Full campaign arc, multiple evaluation outcomes, audio mix, accessibility, and final Pentium-class profiling.
