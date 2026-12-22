/**
 * THE LAST CANOPY — Phase 2 World Coordinates & Configuration
 * Single source of truth shared across terrain, river, roads, buildings,
 * regional map, discovery banners, and backend API.
 */

export const WORLD_BOUNDS = {
  minX: -145,
  maxX: 145,
  minZ: -145,
  maxZ: 145,
  terrainSize: 330,
  terrainSegments: 88,
};

export const WATER_LEVEL = 0.72;

export const WORLD_LOCATIONS = {
  ranger_hq: {
    id: "ranger_hq",
    name: "Ranger Headquarters",
    subtitle: "Operational Command Plateau",
    x: 0,
    z: 0,
    radius: 29,
    color: "#F59E0B",
    status: "Operational",
    summary: "Command Cabin, Equipment Garage, Parking Lot, Fire Lookout Tower, and Helipad.",
  },
  greenwood_forest: {
    id: "greenwood_forest",
    name: "Greenwood Forest",
    subtitle: "Old-Growth Canopy Basin",
    x: -68,
    z: 42,
    radius: 44,
    color: "#34D399",
    status: "Healthy Canopy",
    summary: "Dense mixed pines and broadleaf trees, winding trails, forest stream, and wildlife overlook.",
  },
  pinewood_village: {
    id: "pinewood_village",
    name: "Pinewood Village",
    subtitle: "Valley Timber Community",
    x: 76,
    z: 38,
    radius: 34,
    color: "#60A5FA",
    status: "Calm",
    summary: "Timber houses, Community Hall, Forest Clinic, streetlights, and paved village walkways.",
  },
  highland_ridge: {
    id: "highland_ridge",
    name: "Highland Ridge",
    subtitle: "Northern Overlook & Lookout Tower",
    x: 0,
    z: -88,
    radius: 34,
    color: "#A78BFA",
    status: "Clear Visibility",
    summary: "Elevated rocky ridge with narrow switchback trail, summit Fire Lookout Tower, and panoramic viewpoints.",
  },
};

export const LOCATIONS_LIST = Object.values(WORLD_LOCATIONS);

export const ROADS = [
  // HQ -> Greenwood Forest dirt trail (crosses river via wooden footbridge!)
  {
    id: "greenwood_trail",
    width: 4.0,
    points: [
      [-10, 8],
      [-24, 17],
      [-37, 25],
      [-52, 34],
      [-68, 42],
      [-86, 49],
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
      [84, 41],
    ],
  },
  // HQ -> Highland Ridge northbound switchback track
  {
    id: "ridge_track",
    width: 3.6,
    points: [
      [0, -14],
      [8, -32],
      [-7, -54],
      [5, -72],
      [0, -86],
    ],
  },
  // Village internal cross-path (Community Hall -> Clinic)
  {
    id: "village_lane",
    width: 3.2,
    points: [
      [76, 24],
      [76, 38],
      [88, 39],
    ],
  },
  // Secondary loop trail inside Greenwood Forest
  {
    id: "greenwood_loop",
    width: 2.8,
    points: [
      [-52, 34],
      [-56, 18],
      [-76, 22],
      [-82, 38],
      [-68, 42],
    ],
  },
];

// Wooden footbridge crossing Everwild Creek along the HQ -> Greenwood trail
export const RIVER_BRIDGE = {
  x: -36.5,
  z: 24.5,
  rotY: -0.54, // aligned with trail heading southwest
  length: 14.5,
  width: 4.4,
  deckY: 2.15,
};

// Interactive stations across Everwild Reserve (preserves all 5 Phase 1 HQ stations!)
export const HQ_INTERACTIONS = [
  {
    id: "briefing_table",
    label: "Coordinator Briefing Table",
    prompt: "Press E to read Morning Briefing",
    x: 0.6,
    z: 4.8,
    radius: 3.4,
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
    body: "All four reserve relay beacons are online and returning green telemetry. Clear skies, gentle westerly breeze, healthy canopy moisture across Greenwood, Pinewood, and Highland sectors. (Active incident dispatch begins in Phase 3.)",
  },
  {
    id: "lookout_ladder",
    label: "HQ Lookout Tower Base",
    prompt: "Press E to inspect Lookout Notes",
    x: 12.0,
    z: -4.8,
    radius: 3.8,
    action: "inspect_station",
    title: "HQ Lookout Tower — Sightline Log",
    body: "North sightline toward Highland Ridge Lookout Tower is clear. West across Everwild Creek into Greenwood Forest shows dense, healthy mixed canopy. Southeast toward Pinewood Village is quiet and calm.",
  },
  {
    id: "supply_rack",
    label: "Equipment Garage & Crates",
    prompt: "Press E to inspect Field Equipment",
    x: -11.0,
    z: -8.6,
    radius: 3.6,
    action: "inspect_station",
    title: "Equipment Staging — Phase 2",
    body: "Patrol response truck is parked outside the garage bay. Standard radios, trail markers, and first-aid kits are staged cleanly for baseline reserve operations.",
  },
  {
    id: "wildlife_point",
    label: "Wildlife Observation Point",
    prompt: "Press E to observe Greenwood Basin",
    x: -55.5,
    z: 30.0,
    radius: 4.0,
    action: "inspect_station",
    title: "Wildlife Observation Point",
    body: "From this quiet timber blind beside Everwild Creek, you can hear steady water movement and spot songbirds circling the canopy ridge. Healthy understory growth keeps soil moisture high across Greenwood Forest.",
  },
  {
    id: "village_board",
    label: "Pinewood Community Board",
    prompt: "Press E to read Village Notice",
    x: 76.0,
    z: 34.5,
    radius: 3.6,
    action: "inspect_station",
    title: "Pinewood Village — Community Status",
    body: "Residents, Community Hall, and the Pinewood Clinic all report normal weekday activity. Streetlights run on dusk timers and the gravel access road to Ranger HQ is completely clear.",
  },
  {
    id: "ridge_viewpoint",
    label: "Highland Scenic Viewpoint",
    prompt: "Press E to survey Everwild Reserve",
    x: 8.5,
    z: -82.5,
    radius: 4.2,
    action: "inspect_station",
    title: "Highland Ridge — Panoramic Overlook",
    body: "From 23 meters above the valley floor, the entire connected reserve unfolds: the winding stream of Everwild Creek, the dense canopy of Greenwood Forest, Ranger Headquarters, and the rooftops of Pinewood Village.",
  },
];

export const PLAYER_SPAWN = {
  x: 0,
  z: 13.5,
  yaw: Math.PI,
};

export const QUALITY_PRESETS = {
  low: {
    label: "Low (Max FPS)",
    pixelRatio: 1.0,
    shadows: false,
    shadowMapSize: 512,
    treeCount: 220,
    grassCount: 200,
    bushCount: 75,
  },
  balanced: {
    label: "Balanced (Recommended)",
    pixelRatio: 1.25,
    shadows: true,
    shadowMapSize: 1024,
    treeCount: 340,
    grassCount: 340,
    bushCount: 120,
  },
  high: {
    label: "High",
    pixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 2048,
    treeCount: 440,
    grassCount: 460,
    bushCount: 165,
  },
};

export function getNearestLocation(x, z) {
  let best = null;
  let bestDist = Infinity;
  for (const loc of LOCATIONS_LIST) {
    const d = Math.hypot(x - loc.x, z - loc.z);
    if (d <= loc.radius && d < bestDist) {
      best = loc;
      bestDist = d;
    }
  }
  return best || { id: "wilderness", name: "Everwild Backcountry", subtitle: "Connected Reserve Trail", color: "#94A3B8" };
}
