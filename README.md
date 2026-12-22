# Canopy-Game: THE LAST CANOPY — v1.0 Release

A cinematic third-person 3D wildfire disaster-management adventure inside **Everwild Reserve** — built with **Three.js (ES Modules)**, **Vite**, **Python FastAPI**, and an original procedural **Web Audio API** soundscape.

**All 6 development phases are complete (v1.0 Release).**

---

## Key Features

- **Connected 3D Alpine World (`Everwild Reserve`, `300m × 300m`):**
  - **Ranger Headquarters `(0, 0)`** — Command Cabin (`EVERWILD HQ`), Equipment Garage, Parking Area + Ranger Truck, Fire Lookout Tower, Helipad, Radio Mast, Map Kiosk, Briefing Table.
  - **Greenwood Forest `(-68, 42)`** — Multi-variety instanced pines, broadleaf trees, saplings, dead logs, shrubs, winding trail & arched wooden footbridge over animated **Everwild Creek**, Wildlife Observation Point.
  - **Pinewood Village `(76, 38)`** — 6 timber cottages, Community Hall, Forest Clinic (medical cross), 6 streetlights, notice board.
  - **Highland Ridge `(0, -88)`** — Elevated rocky summit, Fire Lookout Tower, Scenic Viewpoint Terrace, wind anemometer mast, 22 snow-capped distant peaks.
- **Deterministic Wildfire & Weather Simulation (`backend/simulation.py`):** 6×6 zone grid (`450 ha` educational scale), states (`HEALTHY`, `WARNING`, `BURNING`, `BURNED`), wind/slope/fuel/moisture/humidity/rainfall/barrier effects, lightweight `InstancedMesh` flames & smoke billows, 2 reusable fire lights, and proximity smoke haze. *(Simplified educational game simulation — not a real-world wildfire prediction model.)*
- **5 Physical Rescue & Management Missions (`backend/emergency.py`):** *Missing Hikers*, *Injured Ranger*, *Pinewood Village Evacuation*, *Wildlife Protection*, and *Emergency Supply Delivery* — plus **5 assignable specialist teams** and **4 finite resources**.
- **AI Intelligence & Consequence System (`backend/ai_assistant.py`, `backend/consequences.py`):** Optional Gemini-powered HQ Briefing Assistant (env-var key only, cached, strict factual rule-based fallback), 6 consequence indicators (`0–100`), **3 deterministic endings** (*THE FOREST LIVES*, *A COSTLY VICTORY*, *THE BURNING LEGACY*), and full End-of-Game Report.
- **Phase 6 Polish:** Procedural Web Audio soundscape (forest wind, creek, fire crackle, birds, footsteps, UI/alert/ending chimes with Master/Music/SFX/Mute sliders), character interaction & NPC idle animations, hardened save/restore (`localStorage` v2 + two-click reset), colour-independent symbols, and optional live FPS counter.

---

## Commands to Run

### 1. Start the FastAPI Backend
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
Health check: `http://127.0.0.1:8000/api/health`

*(Optional)* Set `GEMINI_API_KEY` and `GEMINI_MODEL` (`gemini-3.5-flash-lite`) in your environment for live AI emergency briefings. The game works completely without an API key via its rule-based fallback.

### 2. Start the Vite + Three.js Frontend
```bash
cd frontend
npm install
npm run dev
```
Open: `http://127.0.0.1:5173/`

### 3. Tests & Production Build
```bash
python -m pytest -v
npm --prefix frontend run check
npm --prefix frontend run build
```

---

## Controls
- `WASD` / Arrow Keys — Move · `Shift` — Sprint · `Space` — Jump
- `Mouse Drag` (or pointer lock) — Rotate Camera · `Scroll` — Zoom
- `E` — Interact (HQ stations, rescue pickups, drop-offs)
- `M` — Regional Fire & Mission Map · `B` — Command Centre · `R` — Emergency Reports · `Esc` — Pause Menu
