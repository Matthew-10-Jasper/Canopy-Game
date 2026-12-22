# THE LAST CANOPY — Phase 1

A cinematic third-person 3D disaster-management adventure game about wildfire prevention and forest stewardship inside the fictional **Everwild Reserve**.

> **Status:** **Phase 1 Complete** (Foundation & Exploration only). Phases 2–6 (wildfire spread simulation, firefighting, rescue missions, AI incidents, advanced resource management, endings, multiplayer) have **not** been started.

---

## Project Architecture

```text
├── backend/
│   ├── __init__.py
│   ├── main.py              # FastAPI server (/api/health, /api/world, /api/briefing, /api/checkpoint)
│   └── requirements.txt     # Python dependencies
├── frontend/
│   ├── index.html
│   ├── package.json         # Three.js + Vite
│   ├── vite.config.js       # Proxies /api to FastAPI (127.0.0.1:8000)
│   └── src/
│       ├── main.js          # Three.js scene, lighting, state machine, game loop
│       ├── style.css        # Cinematic alpine HUD & menu styling
│       ├── world/
│       │   ├── config.js    # Locked coordinates, roads, HQ interactions, quality presets
│       │   ├── terrain.js   # Height function + vertex-colored terrain mesh + trails
│       │   ├── buildings.js # Ranger HQ, Pinewood Village, Highland Ridge + colliders
│       │   └── foliage.js   # Instanced conifers, boulders, grass, sky dome, clouds, motes
│       ├── entities/
│       │   └── player.js    # Stylized third-person Wildfire Coordinator character
│       ├── systems/
│       │   ├── controller.js   # WASD + Shift sprint + mouse drag/pointer-lock orbit + collisions
│       │   ├── interactions.js # E-key proximity interactions at Ranger HQ
│       │   └── storage.js      # localStorage persistence for Continue & Settings
│       └── ui/
│           ├── menu.js      # Main Menu (New Game, Continue, Settings, Credits, Exit)
│           ├── cinematic.js # Skippable 4-beat opening camera flyover
│           └── overlays.js  # Briefing modal, interactive SVG Regional Map, Settings, Credits, Exit
├── tests/
│   ├── __init__.py
│   └── test_backend.py      # FastAPI automated tests
├── GAME_DESIGN.md
├── WORLD_DESIGN.md
├── DEVELOPMENT_PLAN.md
├── .gitignore
└── README.md
```

---

## Everwild Reserve World Locations

| Location | Coordinates `(x, z)` | Description |
|----------|----------------------|-------------|
| **Ranger Headquarters** | `(0, 0)` | Command Cabin, Fire Lookout Tower, Helipad, Radio Mast, Briefing Table, Map Kiosk |
| **Greenwood Forest** | `(-68, 42)` | Healthy western pine basin connected via dirt trail |
| **Pinewood Village** | `(76, 38)` | Six stylised timber cabins linked via gravel service road |
| **Highland Ridge** | `(0, -88)` | Elevated northern granite overlook with cairn & spinning wind vane |

---

## Phase 1 Features

- **Cinematic Main Menu** over the live 3D rotating reserve (`New Game`, `Continue`, `Settings`, `Credits`, `Exit`).
- **Opening Cinematic Flyover** (4 beats across Highland Ridge, Greenwood Forest, Pinewood Village, and Ranger HQ; skippable with `Space` / `Esc`).
- **Third-Person Exploration** (`WASD`/Arrows, `Shift` sprint, mouse-drag or pointer-lock camera rotation, scroll zoom).
- **Terrain & Collision System** (deterministic ground height snapping, circle/box collision resolution, world boundary clamp).
- **E-Key HQ Interactions:** Briefing Table, Regional Map Kiosk, Reserve Radio Mast, Fire Lookout Tower Base, Readiness Crates.
- **Interactive Regional Map (`M`):** Vector topographical map displaying all 4 locations, coordinates, roads, and live player position.
- **Initial Coordinator Briefing (`B`):** Served from FastAPI `/api/briefing` with graceful offline fallback.
- **Low-End Hardware Optimization:** Instanced conifers/rocks/grass, capped pixel ratio, and `Low` / `Balanced` / `High` presets in Settings (built for Intel Pentium Gold, 8 GB RAM, integrated graphics).

---

## Commands to Run

### 1. Start the FastAPI Backend
```bash
pip install -r backend/requirements.txt
uvicorn backend.main:app --reload --port 8000
```
Health check: http://127.0.0.1:8000/api/health

### 2. Start the Vite + Three.js Frontend
```bash
cd frontend
npm install
npm run dev
```
Open: http://127.0.0.1:5173

### 3. Tests & Checks
```bash
# Backend automated tests
python -m pytest -v

# Frontend JS syntax checks
cd frontend
npm run check

# Production bundle build
npm run build
```

---

## Known Phase 1 Limitations
- Uses stylized procedural Three.js geometry instead of imported GLTF characters/buildings (intentionally lightweight for integrated graphics).
- Pointer lock is optional; click-drag camera orbit works smoothly on all browsers and trackpads.
- Audio/ambient soundscape and climbable lookout tower views are deferred to Phase 2.
- Checkpoints are stored in browser `localStorage` and synced best-effort to FastAPI in-memory state (no database).
