# THE LAST CANOPY — World Design Document

## Everwild Reserve Coordinate System
Right-handed Three.js world space:
- **+X:** East
- **−X:** West
- **+Y:** Up (Elevation in meters)
- **+Z:** South
- **−Z:** North

Playable reserve extent: **`x ∈ [-150, +150]`**, **`z ∈ [-150, +150]`** (`300m × 300m` continuous terrain mesh with natural perimeter ridge framing).

## Primary Reserve Locations

| Location | World Center `(x, z)` | Elevation `y` | Role & Landmarks |
|----------|----------------------|---------------|------------------|
| **Ranger Headquarters** | `(0, 0)` | `~2.2 m` (flat plateau) | Command Cabin (`EVERWILD HQ`), Equipment Garage, Parking Area + Ranger Truck, Fire Lookout Tower, Helipad (`H`), stepping-stone paths, Briefing Table, Map Kiosk, Radio Mast |
| **Greenwood Forest** | `(-68, 42)` | `1.5 – 10.0 m` | Multi-variety pines, broadleaf trees, saplings, fallen logs, shrubs, winding loop trail, Everwild Creek bank & Wildlife Observation Point `(-55.5, 30.0)` |
| **Pinewood Village** | `(76, 38)` | `2.8 – 6.5 m` | Six timber cottages, Community Hall `(76, 22.5)`, Forest Clinic `(89.5, 39.5)`, 6 streetlights, village cross-lanes & notice board |
| **Highland Ridge** | `(0, -88)` | `18.0 – 28.0 m` | Elevated rocky granite massif, Summit Fire Lookout Tower `(0, -88)`, Scenic Viewpoint Terrace `(8.5, -82.5)`, anemometer mast & distant alpine peaks |

## River & Bridge
- **Everwild Creek:** Winding carved forest stream centered along `x ≈ -36.5 + 14 sin(0.032z - 0.55) + 5 cos(0.017z)` with animated scrolling ripple texture at water level `y = 0.72 m`.
- **Wooden Footbridge:** `(-36.5, 24.5)`, arched deck `y = 2.15 m`, aligned to the HQ → Greenwood trail so players cross seamlessly above the creek.

## Road & Trail Network
1. **HQ → Greenwood Trail:** Curved compacted earth trail from `(-12, 10)` through `(-40, 26)` into Greenwood Forest clearing `(-68, 42)`.
2. **HQ → Pinewood Road:** Gravel service road from `(14, 14)` curving through `(45, 28)` into Pinewood Village green `(76, 38)`.
3. **HQ → Highland Ridge Track:** Northbound ridge trail from `(0, -14)` rising gently past `(6, -48)` to the Highland Ridge overlook `(0, -88)`.

## Ranger Headquarters Interactive Coordinates (Phase 1)

| Object ID | Position `(x, z)` | Action |
|-----------|-------------------|--------|
| `briefing_table` | `(0.5, 4.8)` | Opens Initial Coordinator Briefing |
| `map_board` | `(-10.5, 5.5)` | Opens Interactive Regional Map |
| `radio_console` | `(7.5, 2.5)` | Checks Everwild Reserve baseline radio status |
| `lookout_ladder` | `(12.0, -4.5)` | Inspects the Fire Lookout Tower overlook notes |
| `supply_rack` | `(-11.0, -8.5)` | Reviews Phase 1 reserve readiness gear |

## Performance Budget (Low-End Hardware Target)
Target: **Intel Pentium Gold · 8 GB RAM · Integrated Graphics**
- Single procedural terrain mesh (`88 × 88` segments).
- Instanced multi-variety trees, saplings, logs, bushes, rocks, and grass (`InstancedMesh`).
- Lightweight instanced wildfire flames, smoke billows, and ground discs (~6 draw calls total + 2 reusable `PointLight`s).
- Capped device pixel ratio (`<= 1.5`) with Quality preset selector in Settings (`Low` / `Balanced` / `High`).

## Phase 3 Wildfire Simulation Architecture
> *Simplified educational game simulation — not a real-world wildfire prediction model.*

- **Grid:** `6 × 6` zone grid covering `x, z ∈ [-120, +120]` (`40 m × 40 m` per zone, `12.5 ha` educational display scale = `450 ha` total).
- **Default Origin:** `Z-4-1` (`-60, 60`) inside **Greenwood Forest**, seeded deterministically (`seed = 202603`).
- **Zone States:** `HEALTHY`, `WARNING`, `BURNING`, `BURNED`.
- **Natural & Artificial Barriers:** `river` (Everwild Creek, strongest damping `0.22×`), `rock` (high granite ridge `0.42×`), `road` (HQ clearing `0.56×`).
- **Weather Curve:** Warm & breezy → Dry & gusty crosswind → Cooling & light evening rain (no external weather APIs).
- **Emergency Reports:** Scripted, rule-key-deduplicated notifications (`INFO`, `WARNING`, `CRITICAL`) tied to live simulation state.
- **API Endpoints:**
  - `POST /api/simulation/start` — initialize/reset simulation
  - `GET /api/simulation/state` — full snapshot (zones, weather, impact, reports, controls)
  - `POST /api/simulation/tick` — advance controlled ticks (respects `paused`)
  - `POST /api/simulation/control` — pause/resume and speed (`1`, `2`, `4`)
  - `GET /api/simulation/weather` — current weather telemetry
  - `GET /api/simulation/reports` — scripted emergency report log
  - `GET /api/simulation/impact` — area, habitat, infrastructure, and sector impact stats

## Phase 4 & Phase 5 Mission Coordinates & Systems
| Mission ID | Pickup `(x, z)` | Safe Destination `(x, z)` |
|------------|-----------------|---------------------------|
| `missing_hikers` | `(-74.0, 48.0)` Greenwood Trail | `(14.5, 11.5)` HQ Helipad |
| `injured_ranger` | `(-10.0, -68.0)` Highland Slope | `(84.5, 39.5)` Pinewood Clinic |
| `village_evacuation` | `(76.0, 27.0)` Community Hall | `(0.0, 12.0)` HQ Safe Zone |
| `wildlife_protection` | `(-58.0, 28.0)` Everwild Creek | `(18.0, -56.0)` Northern Alpine Sanctuary |
| `supply_delivery` | `(-11.0, -8.6)` HQ Supply Crates | `(84.5, 39.5)` Pinewood Clinic |

- **Consequence Indicators:** `Human Safety`, `Wildlife Protection`, `Forest Conservation`, `Team Readiness`, `Emergency Resources`, `Community Confidence` (`0–100`).
- **Endings (deterministic):** `THE FOREST LIVES`, `A COSTLY VICTORY`, `THE BURNING LEGACY`.
