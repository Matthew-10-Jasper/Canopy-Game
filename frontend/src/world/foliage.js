import * as THREE from "three";
import { WORLD_LOCATIONS } from "./config.js";
import { getDistanceToRoad, getTerrainHeight } from "./terrain.js";

// Deterministic PRNG so the reserve layout is stable across reloads
function mulberry32(seed) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Create a lightweight stylized alpine sky dome with sunlit golden-afternoon horizon.
 */
export function createSkyDome() {
  const geom = new THREE.SphereGeometry(290, 24, 16);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const horizon = new THREE.Color("#F3D9B1");
  const midSky = new THREE.Color("#7FB6C9");
  const zenith = new THREE.Color("#2C5D7A");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i) / 290);
    if (y < 0.32) {
      tmp.copy(horizon).lerp(midSky, y / 0.32);
    } else {
      tmp.copy(midSky).lerp(zenith, Math.min(1, (y - 0.32) / 0.68));
    }
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const mat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  return new THREE.Mesh(geom, mat);
}

/**
 * Create soft drifting low-poly stylized clouds.
 */
export function createClouds() {
  const rand = mulberry32(404);
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({
    color: "#FFFBEB",
    transparent: true,
    opacity: 0.72,
    fog: false,
  });

  for (let i = 0; i < 12; i++) {
    const puff = new THREE.Group();
    const lobes = 2 + Math.floor(rand() * 3);
    for (let j = 0; j < lobes; j++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + rand() * 5, 0), mat);
      m.position.set(j * 6.5 - lobes * 3, rand() * 1.8, rand() * 2.5);
      m.scale.set(1.4, 0.55, 0.9);
      puff.add(m);
    }
    puff.position.set(-180 + rand() * 360, 72 + rand() * 24, -180 + rand() * 360);
    puff.userData.speed = 0.7 + rand() * 0.8;
    group.add(puff);
  }
  return group;
}

/**
 * Create subtle drifting sunlit pollen motes for atmosphere.
 */
export function createAtmosphereMotes() {
  const rand = mulberry32(909);
  const count = 90;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 180;
    positions[i * 3 + 1] = 3.5 + rand() * 18;
    positions[i * 3 + 2] = (rand() - 0.5) * 180;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: "#FDE68A",
    size: 0.38,
    transparent: true,
    opacity: 0.65,
    depthWrite: false,
  });
  return new THREE.Points(geom, mat);
}

/**
 * Create instanced healthy conifers, granite boulders, and grass tufts.
 * Uses InstancedMesh to keep draw calls minimal for integrated graphics!
 */
export function createForestFoliage({ treeCount = 280, grassCount = 260 } = {}) {
  const rand = mulberry32(2026);
  const group = new THREE.Group();
  group.name = "ForestFoliage";

  const treeTransforms = [];
  const treeColliders = [];

  // Place trees thoughtfully: dense in Greenwood Forest, clear of HQ/roads/village/summit
  let attempts = 0;
  while (treeTransforms.length < treeCount && attempts < treeCount * 14) {
    attempts++;
    const x = (rand() - 0.5) * 265;
    const z = (rand() - 0.5) * 265;

    // Keep clear of HQ, Pinewood Village, Highland summit, and roads
    if (Math.hypot(x, z) < 25) continue;
    if (Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z) < 22) continue;
    if (Math.hypot(x, z - WORLD_LOCATIONS.highland_ridge.z) < 13) continue;
    if (Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z) < 6) continue;
    const road = getDistanceToRoad(x, z);
    if (road.dist < road.width + 2.8) continue;

    const y = getTerrainHeight(x, z);
    if (y > 21) continue; // Rocky peak stays open

    // Slightly favor lush clustering in Greenwood Forest
    const inGreenwood = Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z) < 48;
    if (!inGreenwood && rand() < 0.25) continue;

    const scale = 0.8 + rand() * 0.72;
    treeTransforms.push({ x, y, z, scale, rot: rand() * Math.PI * 2 });
    if (Math.abs(x) < 120 && Math.abs(z) < 120) {
      treeColliders.push({ type: "circle", x, z, radius: 0.65 * scale });
    }
  }

  const trunkGeom = new THREE.CylinderGeometry(0.28, 0.44, 3.2, 6);
  trunkGeom.translate(0, 1.6, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#5A3D28", roughness: 0.94, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeom, trunkMat, treeTransforms.length);
  trunks.castShadow = true;

  const tier1Geom = new THREE.ConeGeometry(2.6, 4.4, 7);
  tier1Geom.translate(0, 4.4, 0);
  const tier2Geom = new THREE.ConeGeometry(1.95, 3.8, 7);
  tier2Geom.translate(0, 6.7, 0);
  const tier3Geom = new THREE.ConeGeometry(1.25, 2.9, 6);
  tier3Geom.translate(0, 8.7, 0);

  const leafMat1 = new THREE.MeshStandardMaterial({ color: "#1E4637", roughness: 0.9, flatShading: true });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: "#285946", roughness: 0.88, flatShading: true });
  const leafMat3 = new THREE.MeshStandardMaterial({ color: "#347259", roughness: 0.86, flatShading: true });

  const c1 = new THREE.InstancedMesh(tier1Geom, leafMat1, treeTransforms.length);
  const c2 = new THREE.InstancedMesh(tier2Geom, leafMat2, treeTransforms.length);
  const c3 = new THREE.InstancedMesh(tier3Geom, leafMat3, treeTransforms.length);
  c1.castShadow = true;
  c2.castShadow = true;

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  treeTransforms.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.15, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    c1.setMatrixAt(i, dummy.matrix);
    c2.setMatrixAt(i, dummy.matrix);
    c3.setMatrixAt(i, dummy.matrix);

    const tint = 0.86 + rand() * 0.28;
    col.setRGB(tint, tint * (0.98 + rand() * 0.08), tint);
    c1.setColorAt(i, col);
    c2.setColorAt(i, col);
    c3.setColorAt(i, col);
  });

  group.add(trunks, c1, c2, c3);

  // Granite boulders (instanced)
  const rockCount = 58;
  const rockGeom = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: "#767D86", roughness: 0.93, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeom, rockMat, rockCount);
  let placed = 0;
  while (placed < rockCount) {
    const x = (rand() - 0.5) * 230;
    const z = (rand() - 0.5) * 230;
    if (Math.hypot(x, z) < 22) continue;
    if (getDistanceToRoad(x, z).dist < 4.5) continue;
    const y = getTerrainHeight(x, z);
    const s = 0.7 + rand() * 1.3;
    dummy.position.set(x, y + s * 0.2, z);
    dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    dummy.scale.set(s * 1.2, s * 0.72, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(placed, dummy.matrix);
    placed++;
  }
  group.add(rocks);

  // Subtle swaying grass/fern tufts
  const tuftGeom = new THREE.ConeGeometry(0.32, 0.9, 4);
  tuftGeom.translate(0, 0.45, 0);
  const tuftMat = new THREE.MeshStandardMaterial({ color: "#658C52", roughness: 0.92, flatShading: true });
  const tufts = new THREE.InstancedMesh(tuftGeom, tuftMat, grassCount);
  let gPlaced = 0;
  while (gPlaced < grassCount) {
    const x = (rand() - 0.5) * 190;
    const z = (rand() - 0.5) * 190;
    if (Math.hypot(x, z) < 16) continue;
    if (getDistanceToRoad(x, z).dist < 3.4) continue;
    const y = getTerrainHeight(x, z);
    if (y > 18) continue;
    dummy.position.set(x, y - 0.05, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.65 + rand() * 0.85;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    tufts.setMatrixAt(gPlaced, dummy.matrix);
    gPlaced++;
  }
  group.add(tufts);

  return { group, treeColliders };
}
