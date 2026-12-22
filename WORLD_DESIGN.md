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
| **Ranger Headquarters** | `(0, 0)` | `~2.2 m` (flat plateau) | Command Cabin, Fire Lookout Tower, Helipad (`H`), Equipment Rack, Radio Mast, Regional Map Kiosk, Field Briefing Table |
| **Greenwood Forest** | `(-68, 42)` | `2.0 – 9.0 m` | Dense healthy pine canopy basin, mossy granite boulders, winding dirt trail from HQ, forest clearing |
| **Pinewood Village** | `(76, 38)` | `1.8 – 6.5 m` | Six stylised timber cabins, central village green, wooden signpost, gravel access road from HQ |
| **Highland Ridge** | `(0, -88)` | `18.0 – 28.0 m` | Elevated granite ridge overlooking the entire reserve, switchback trail north from HQ, observation cairn & wind mast |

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
- Single procedural terrain mesh (`76 × 76` segments = ~11.5k triangles).
- Instanced conifer canopies & trunks (`InstancedMesh`) to keep draw calls low (~35–45 total draw calls).
- Capped device pixel ratio (`<= 1.5`) with Quality preset selector in Settings (`Low` / `Balanced` / `High`).
- Shadows optional / `1024×1024` basic shadow map on Balanced, disabled on Low.
