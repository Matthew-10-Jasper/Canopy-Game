/**
 * THE LAST CANOPY — Locked Phase 1 World Coordinates & Configuration
 * Matches WORLD_DESIGN.md and backend/main.py WORLD_LOCATIONS.
 */

export const WORLD_BOUNDS = {
  minX: -145,
  maxX: 145,
  minZ: -145,
  maxZ: 145,
  terrainSize: 320,
  terrainSegments: 76,
};

export const WORLD_LOCATIONS = {
  ranger_hq: {
    id: "ranger_hq",
    name: "Ranger Headquarters",
    x: 0,
    z: 0,
    radius: 26,
    color: "#F59E0B",
    status: "Operational",
    summary: "Command Cabin, Fire Lookout Tower, Helipad, and Coordinator stations.",
  },
  greenwood_forest: {
    id: "greenwood_forest",
    name: "Greenwood Forest",
    x: -68,
    z: 42,
    radius: 44,
    color: "#34D399",
    status: "Healthy Canopy",
    summary: "Old-growth western pine basin connected by a dirt trail from Headquarters.",
  },
  pinewood_village: {
    id: "pinewood_village",
    name: "Pinewood Village",
    x: 76,
    z: 38,
    radius: 32,
    color: "#60A5FA",
    status: "Calm",
    summary: "Timber valley community southeast of HQ along the gravel service road.",
  },
  highland_ridge: {
    id: "highland_ridge",
    name: "Highland Ridge",
    x: 0,
    z: -88,
    radius: 34,
    color: "#A78BFA",
    status: "Clear Visibility",
    summary: "Northern granite overlook with panoramic views across Everwild Reserve.",
  },
};

export const LOCATIONS_LIST = Object.values(WORLD_LOCATIONS);

export const ROADS = [
  // HQ -> Greenwood Forest dirt trail
  {
    id: "greenwood_trail",
    width: 4.0,
    points: [
      [-10, 8],
      [-26, 17],
      [-46, 30],
      [-64, 40],
      [-74, 46],
    ],
  },
  // HQ -> Pinewood Village gravel service road
  {
    id: "pinewood_road",
    width: 4.8,
    points: [
      [10, 8],
      [28, 17],
      [50, 28],
      [70, 36],
      [82, 40],
    ],
  },
  // HQ -> Highland Ridge northbound switchback track
  {
    id: "ridge_track",
    width: 3.6,
    points: [
      [0, -14],
      [7, -34],
      [-6, -56],
      [3, -74],
      [0, -86],
    ],
  },
];

export const HQ_INTERACTIONS = [
  {
    id: "briefing_table",
    label: "Coordinator Briefing Table",
    prompt: "Press E to read Morning Briefing",
    x: 0.6,
    z: 4.8,
    radius: 3.3,
    action: "open_briefing",
  },
  {
    id: "map_board",
    label: "Regional Map Kiosk",
    prompt: "Press E to inspect Regional Map",
    x: -10.5,
    z: 5.5,
    radius: 3.4,
    action: "open_map",
  },
  {
    id: "radio_console",
    label: "Reserve Radio Mast",
    prompt: "Press E to check Reserve Comms",
    x: 7.5,
    z: 2.5,
    radius: 3.2,
    action: "inspect_station",
    title: "Baseline Comms — Everwild Reserve",
    body: "All four reserve relay beacons are online and returning green telemetry. Clear skies, steady gentle westerly breeze, healthy canopy moisture across Greenwood, Pinewood, and Highland sectors. (Active incident dispatch unlocks in later phases.)",
  },
  {
    id: "lookout_ladder",
    label: "Fire Lookout Tower Base",
    prompt: "Press E to inspect Lookout Notes",
    x: 12.0,
    z: -4.8,
    radius: 3.8,
    action: "inspect_station",
    title: "Lookout Tower — Visual Check",
    body: "North sightline toward Highland Ridge is unobstructed. West across Greenwood Forest shows lush, unbroken alpine canopy. Southeast toward Pinewood Village is quiet and calm. Climbable tower view is planned for Phase 2.",
  },
  {
    id: "supply_rack",
    label: "HQ Readiness Crates",
    prompt: "Press E to inspect Field Equipment",
    x: -11.0,
    z: -8.6,
    radius: 3.4,
    action: "inspect_station",
    title: "Readiness Staging — Phase 1",
    body: "Standard patrol kits, signal flares, trail maps, and field radios are stowed and accounted for. Advanced resource management and firefighting gear deployment belong to later phases.",
  },
];

export const PLAYER_SPAWN = {
  x: 0,
  z: 13.5,
  yaw: Math.PI, // Facing north toward Ranger HQ cabin & Highland Ridge
};

export const QUALITY_PRESETS = {
  low: {
    label: "Low (Max FPS)",
    pixelRatio: 1.0,
    shadows: false,
    shadowMapSize: 512,
    treeCount: 185,
    grassCount: 160,
  },
  balanced: {
    label: "Balanced (Recommended)",
    pixelRatio: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    treeCount: 280,
    grassCount: 260,
  },
  high: {
    label: "High",
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    treeCount: 380,
    grassCount: 380,
  },
};

/**
 * Determine which named Everwild Reserve sector the player is currently inside.
 */
export function getNearestLocation(x, z) {
  let best = WORLD_LOCATIONS.ranger_hq;
  let bestDist = Infinity;
  for (const loc of LOCATIONS_LIST) {
    const dx = x - loc.x;
    const dz = z - loc.z;
    const d = Math.hypot(dx, dz);
    if (d <= loc.radius && d < bestDist) {
      best = loc;
      bestDist = d;
    }
  }
  if (bestDist < Infinity) return best;
  return { id: "wilderness", name: "Everwild Backcountry", color: "#94A3B8" };
}
