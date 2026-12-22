import * as THREE from "three";
import { RIVER_BRIDGE, ROADS, WATER_LEVEL, WORLD_BOUNDS, WORLD_LOCATIONS } from "./config.js";

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Deterministic winding centerline X for Everwild Creek at any world Z.
 * Threads cleanly between Ranger HQ (0,0) and Greenwood Forest (-68,42).
 */
export function getRiverCenterX(z) {
  return -36.5 + Math.sin(z * 0.032 - 0.55) * 14.0 + Math.cos(z * 0.017) * 5.0;
}

export function getRiverHalfWidth(z) {
  return 4.3 + Math.sin(z * 0.065) * 1.1;
}

export function getDistanceToRiver(x, z) {
  const cx = getRiverCenterX(z);
  const hw = getRiverHalfWidth(z);
  return { dist: Math.abs(x - cx), halfWidth: hw, centerX: cx };
}

/**
 * Minimum distance from (x, z) to any road/trail polyline segment.
 */
export function getDistanceToRoad(x, z) {
  let best = Infinity;
  let bestWidth = 4.0;
  for (const road of ROADS) {
    const pts = road.points;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i];
      const [bx, bz] = pts[i + 1];
      const abx = bx - ax;
      const abz = bz - az;
      const lenSq = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * abx + (z - az) * abz) / lenSq));
      const px = ax + t * abx;
      const pz = az + t * abz;
      const d = Math.hypot(x - px, z - pz);
      if (d < best) {
        best = d;
        bestWidth = road.width;
      }
    }
  }
  return { dist: best, width: bestWidth };
}

/**
 * Continuous deterministic terrain height function used identically by:
 * terrain mesh, water bed carving, buildings, foliage, camera collision, and player grounding!
 */
export function getTerrainHeight(x, z) {
  // Base uneven alpine hills & valleys
  let h =
    Math.sin(x * 0.028) * Math.cos(z * 0.026) * 3.8 +
    Math.sin(x * 0.065 + 1.1) * Math.sin(z * 0.06 - 0.6) * 1.35 +
    2.4;

  // Northern Highland Ridge massif (0, -88)
  const ridgeDist = Math.hypot((x - WORLD_LOCATIONS.highland_ridge.x) * 0.68, z - WORLD_LOCATIONS.highland_ridge.z);
  const ridgeMask = 1.0 - smoothstep(14, 64, ridgeDist);
  h += ridgeMask * 22.8;

  // Flat summit lookout terrace at Highland Ridge
  const summitDist = Math.hypot(x - 1.5, z - (WORLD_LOCATIONS.highland_ridge.z + 1.5));
  const summitBlend = 1.0 - smoothstep(7, 16, summitDist);
  h = THREE.MathUtils.lerp(h, 23.0, summitBlend);

  // Subtle western hills cradling Greenwood Forest
  const gwHill = Math.sin((x + 68) * 0.045) * Math.cos((z - 42) * 0.045) * 2.2;
  const gwMask = 1.0 - smoothstep(10, 56, Math.hypot(x + 68, z - 42));
  h += gwHill * gwMask;

  // Outer perimeter natural framing ridges
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  const rim = smoothstep(122, 165, edgeDist);
  h += rim * (22 + Math.sin(x * 0.085 + z * 0.055) * 7.5);

  // Flatten Ranger HQ compound plateau (0, 0) -> y = 2.2
  const hqDist = Math.hypot(x - WORLD_LOCATIONS.ranger_hq.x, z - WORLD_LOCATIONS.ranger_hq.z);
  const hqBlend = 1.0 - smoothstep(20, 35, hqDist);
  h = THREE.MathUtils.lerp(h, 2.2, hqBlend);

  // Flatten Pinewood Village plateau (76, 38) -> y = 2.8
  const vilDist = Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z);
  const vilBlend = 1.0 - smoothstep(18, 34, vilDist);
  h = THREE.MathUtils.lerp(h, 2.8, vilBlend);

  // Carve Everwild Creek riverbed cleanly below water level
  const river = getDistanceToRiver(x, z);
  const carve = 1.0 - smoothstep(river.halfWidth * 0.45, river.halfWidth + 5.8, river.dist);
  if (carve > 0 && h < 18) {
    const bedY = WATER_LEVEL - 1.35;
    h = THREE.MathUtils.lerp(h, bedY, carve * 0.94);
  }

  return h;
}

/**
 * Walkable height including the wooden footbridge deck over Everwild Creek.
 */
export function getWalkableHeight(x, z) {
  const groundY = getTerrainHeight(x, z);
  const dx = x - RIVER_BRIDGE.x;
  const dz = z - RIVER_BRIDGE.z;
  const cos = Math.cos(-RIVER_BRIDGE.rotY);
  const sin = Math.sin(-RIVER_BRIDGE.rotY);
  const localX = dx * cos - dz * sin;
  const localZ = dx * sin + dz * cos;

  if (Math.abs(localX) <= RIVER_BRIDGE.length * 0.52 && Math.abs(localZ) <= RIVER_BRIDGE.width * 0.54) {
    // Gentle arch along bridge deck
    const arch = Math.cos((localX / (RIVER_BRIDGE.length * 0.5)) * (Math.PI / 2)) * 0.55;
    const bridgeY = RIVER_BRIDGE.deckY + Math.max(0, arch);
    return Math.max(groundY, bridgeY);
  }
  return groundY;
}

/**
 * Build stylized vertex-colored terrain mesh with forest floor, sandy creek banks,
 * sunlit meadow, rocky mountain faces, and dirt trail blending.
 */
export function createTerrain() {
  const { terrainSize, terrainSegments } = WORLD_BOUNDS;
  const geom = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegments, terrainSegments);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const colMeadow = new THREE.Color("#587D4B");
  const colForestFloor = new THREE.Color("#365938");
  const colMoss = new THREE.Color("#4B6E46");
  const colHighGrass = new THREE.Color("#6D7F57");
  const colRock = new THREE.Color("#767C85");
  const colGranite = new THREE.Color("#8D9299");
  const colDirt = new THREE.Color("#9A7856");
  const colSand = new THREE.Color("#B49D79");
  const colHQPad = new THREE.Color("#8E7B63");
  const colVillage = new THREE.Color("#7A8858");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Organic floor tint variation
    const n1 = (Math.sin(x * 0.13 + z * 0.09) + 1) * 0.5;
    const n2 = (Math.cos(x * 0.07 - z * 0.12) + 1) * 0.5;
    tmp.copy(colMeadow).lerp(colForestFloor, n1 * 0.58);

    // Deeper mossy floor inside Greenwood Forest
    const gwDist = Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z);
    if (gwDist < 54) {
      tmp.lerp(colMoss, (1 - smoothstep(14, 54, gwDist)) * 0.55);
    }

    // Elevation rock shading on Highland Ridge & outer peaks
    if (y > 9.0) tmp.lerp(colHighGrass, smoothstep(9.0, 15.5, y) * 0.8);
    if (y > 15.5) tmp.lerp(colRock, smoothstep(15.5, 22.0, y) * 0.9);
    if (y > 23.0) tmp.lerp(colGranite, smoothstep(23.0, 32.0, y) * 0.72);

    // Sandy pebble creek banks
    const river = getDistanceToRiver(x, z);
    if (river.dist < river.halfWidth + 4.4 && y < 6.0) {
      const bankBlend = 1.0 - smoothstep(river.halfWidth * 0.5, river.halfWidth + 4.2, river.dist);
      tmp.lerp(colSand, bankBlend * 0.88);
    }

    // Natural dirt trails & roads
    const road = getDistanceToRoad(x, z);
    if (road.dist < road.width + 1.8) {
      const roadBlend = 1.0 - smoothstep(road.width * 0.45, road.width + 1.7, road.dist);
      tmp.lerp(colDirt, roadBlend * 0.9);
    }

    // HQ & Village yards
    const hqDist = Math.hypot(x, z);
    if (hqDist < 24) tmp.lerp(colHQPad, (1 - smoothstep(14, 24, hqDist)) * 0.65);

    const vilDist = Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z);
    if (vilDist < 22) tmp.lerp(colVillage, (1 - smoothstep(12, 22, vilDist)) * 0.48);

    // Slight natural hue jitter
    tmp.offsetHSL(0, 0, (n2 - 0.5) * 0.035);

    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geom.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.02,
    flatShading: true,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.name = "EverwildTerrain";
  return mesh;
}

/**
 * Low-poly distant alpine mountain peaks ringing the horizon for cinematic scale!
 */
export function createDistantMountains() {
  const group = new THREE.Group();
  group.name = "DistantMountains";

  const rockMat = new THREE.MeshStandardMaterial({
    color: "#5C6D79",
    roughness: 0.95,
    flatShading: true,
  });
  const snowMat = new THREE.MeshStandardMaterial({
    color: "#DDE6EA",
    roughness: 0.88,
    flatShading: true,
  });

  const peakCount = 22;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2 + (i % 2) * 0.09;
    const dist = 192 + Math.sin(i * 3.1) * 20;
    const height = 56 + ((i * 19) % 36);
    const radius = 32 + ((i * 13) % 18);

    const peak = new THREE.Group();
    const cone = new THREE.Mesh(new THREE.ConeGeometry(radius, height, 6), rockMat);
    cone.position.y = height * 0.45 - 6;
    peak.add(cone);

    // Subtle snow cap on tallest alpine peaks
    if (height > 68) {
      const cap = new THREE.Mesh(new THREE.ConeGeometry(radius * 0.34, height * 0.28, 6), snowMat);
      cap.position.y = height * 0.81 - 6;
      peak.add(cap);
    }

    peak.position.set(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    peak.rotation.y = i * 1.4;
    group.add(peak);
  }
  return group;
}
