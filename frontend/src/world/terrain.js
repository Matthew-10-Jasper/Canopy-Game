import * as THREE from "three";
import { ROADS, WORLD_BOUNDS, WORLD_LOCATIONS } from "./config.js";

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Minimum distance from point (x, z) to any road polyline segment.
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
 * Deterministic terrain height function used identically for rendering,
 * building placement, foliage grounding, and player ground snapping!
 */
export function getTerrainHeight(x, z) {
  // Base gentle alpine undulations
  let h =
    Math.sin(x * 0.032) * Math.cos(z * 0.029) * 3.1 +
    Math.sin(x * 0.075 + 1.2) * Math.sin(z * 0.068 - 0.5) * 1.15 +
    1.8;

  // Dramatic Highland Ridge rising north at (0, -88)
  const ridgeDist = Math.hypot((x - WORLD_LOCATIONS.highland_ridge.x) * 0.72, z - WORLD_LOCATIONS.highland_ridge.z);
  const ridgeMask = 1.0 - smoothstep(14, 62, ridgeDist);
  h += ridgeMask * 22.5;

  // Slight flat summit pad at Highland Ridge overlook
  const summitDist = Math.hypot(x, z - WORLD_LOCATIONS.highland_ridge.z);
  const summitBlend = 1.0 - smoothstep(6, 15, summitDist);
  h = THREE.MathUtils.lerp(h, 22.8, summitBlend);

  // Outer mountain rim framing the horizon
  const edgeDist = Math.max(Math.abs(x), Math.abs(z));
  const rim = smoothstep(118, 158, edgeDist);
  h += rim * (20 + Math.sin(x * 0.08 + z * 0.05) * 6.5);

  // Flatten Ranger Headquarters clearing at (0, 0) -> y = 2.2
  const hqDist = Math.hypot(x - WORLD_LOCATIONS.ranger_hq.x, z - WORLD_LOCATIONS.ranger_hq.z);
  const hqBlend = 1.0 - smoothstep(18, 34, hqDist);
  h = THREE.MathUtils.lerp(h, 2.2, hqBlend);

  // Flatten Pinewood Village plateau at (76, 38) -> y = 2.8
  const vilDist = Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z);
  const vilBlend = 1.0 - smoothstep(16, 32, vilDist);
  h = THREE.MathUtils.lerp(h, 2.8, vilBlend);

  // Gently cradle Greenwood Forest basin around (-68, 42)
  const forestDist = Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z);
  const forestClear = 1.0 - smoothstep(5, 16, forestDist);
  h = THREE.MathUtils.lerp(h, 2.5, forestClear * 0.7);

  return h;
}

/**
 * Create the stylized low-poly vertex-colored Everwild Reserve terrain mesh.
 */
export function createTerrain() {
  const { terrainSize, terrainSegments } = WORLD_BOUNDS;
  const geom = new THREE.PlaneGeometry(terrainSize, terrainSize, terrainSegments, terrainSegments);
  geom.rotateX(-Math.PI / 2);

  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const colMeadow = new THREE.Color("#567A4D");
  const colLush = new THREE.Color("#3D613D");
  const colHighGrass = new THREE.Color("#6B7D55");
  const colRock = new THREE.Color("#737982");
  const colDirt = new THREE.Color("#9B7A57");
  const colHQPad = new THREE.Color("#8B765D");
  const colVillage = new THREE.Color("#788656");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = getTerrainHeight(x, z);
    pos.setY(i, y);

    // Subtle organic variation
    const n = (Math.sin(x * 0.14 + z * 0.11) + 1) * 0.5;
    tmp.copy(colMeadow).lerp(colLush, n * 0.55);

    if (y > 9.5) {
      tmp.lerp(colHighGrass, smoothstep(9.5, 16, y) * 0.85);
    }
    if (y > 16.5) {
      tmp.lerp(colRock, smoothstep(16.5, 25, y) * 0.92);
    }

    // Dirt trails & service roads
    const road = getDistanceToRoad(x, z);
    if (road.dist < road.width + 1.8) {
      const roadBlend = 1.0 - smoothstep(road.width * 0.45, road.width + 1.6, road.dist);
      tmp.lerp(colDirt, roadBlend * 0.92);
    }

    // HQ cleared gravel yard
    const hqDist = Math.hypot(x, z);
    if (hqDist < 20) {
      const hqFactor = 1.0 - smoothstep(12, 20, hqDist);
      tmp.lerp(colHQPad, hqFactor * 0.68);
    }

    // Village sunny green
    const vilDist = Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z);
    if (vilDist < 20) {
      const vFactor = 1.0 - smoothstep(10, 20, vilDist);
      tmp.lerp(colVillage, vFactor * 0.5);
    }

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
