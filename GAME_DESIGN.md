# THE LAST CANOPY — Game Design Document

## 1. High Concept
**The Last Canopy** is a cinematic third-person 3D disaster-management adventure game centered on wildfire prevention, forest protection, and emergency coordination inside the fictional **Everwild Reserve**.

The player steps into the role of a **Wildfire Emergency Response Coordinator**, exploring a living mountain forest, managing readiness from Ranger Headquarters, and responding to escalating wildfire emergencies in later phases.

## 2. Core Design Pillars
1. **Grounded Third-Person Presence** — Feel physically inside Everwild Reserve, walking timber trails, ascending toward Highland Ridge, and briefing from Ranger HQ.
2. **Clarity Under Pressure** — Diegetic landmarks (lookout tower, helipad, village smoke stacks, ridge cairn), clean iconography, and crisp UI overlays instead of cluttered spreadsheets.
3. **Lightweight Stylised 3D Craft** — Cohesive sunlit alpine palette, crisp silhouettes, soft exponential fog, and efficient instanced geometry built to run smoothly on Intel Pentium Gold / 8 GB RAM / integrated graphics.
4. **Real-World Ecological Theme** — Celebrate healthy forest canopies, fire-lookout heritage, community preparedness, and coordinated emergency response.

## 3. Target Experience (Phase 1 Scope)
Phase 1 establishes a **healthy, tranquil Everwild Reserve** and delivers the playable foundation:
- Cinematic main menu (`New Game`, `Continue`, `Settings`, `Credits`, `Exit`).
- Skippable opening cinematic camera flyover introducing the four key landmarks.
- Responsive third-person player movement (`WASD` / Arrows, `Shift` sprint) and mouse camera orbit (drag or pointer lock).
- Terrain height snapping and bounding-box / cylinder collisions.
- `E`-key environmental interactions at Ranger Headquarters.
- Initial Coordinator Briefing (served via FastAPI) and interactive Regional Reserve Map.

## 4. Visual Direction & Palette
- **Style:** Stylised low-poly alpine adventure (*Firewatch* warmth meets crisp *A Short Hike* readability).
- **Primary Palette:**
  - Deep Pine: `#1D3B32` / `#2A5244`
  - Meadow Sage: `#55784C` / `#6F8E57`
  - Highland Granite: `#6E747B` / `#8C9197`
  - Timber & Earth: `#6F4B32` / `#9F7D59`
  - Coordinator Accent (Emergency Amber): `#F59E0B` / `#D97706`
  - Reserve Telemetry Teal: `#2DD4BF`
  - Menu Slate Night: `#0B1419` / `#14232B`

## 5. Planned Six-Phase Evolution (High Level)
- **Phase 1 (Current):** Core 3D world foundation, movement, camera, collisions, HQ interactions, briefing, regional map, FastAPI skeleton.
- **Phase 2:** Ambient wildlife/weather systems, expanded HQ interior & watchtower climb, full sector telemetry.
- **Phase 3:** Wildfire ignition & cellular/wind spread simulation (separate from Phase 1).
- **Phase 4:** Firefighting tools, water drops, firebreaks, and crew dispatch mechanics.
- **Phase 5:** Rescue missions, Pinewood Village evacuation flow, and dynamic incident command.
- **Phase 6:** Campaign progression, polish, audio design, multiple outcomes, and release optimization.

## 6. Strict Phase 1 Exclusions
No wildfire spread simulation, firefighting mechanics, rescue progression, AI-generated incidents, advanced resource management, multiple endings, or multiplayer are implemented in Phase 1.
