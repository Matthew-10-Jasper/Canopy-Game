import * as THREE from "three";
import { WORLD_LOCATIONS } from "./config.js";
import { getDistanceToRiver, getDistanceToRoad, getTerrainHeight } from "./terrain.js";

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

export function createSkyDome() {
  const geom = new THREE.SphereGeometry(310, 24, 16);
  const pos = geom.attributes.position;
  const colors = new Float32Array(pos.count * 3);

  const horizon = new THREE.Color("#F4D8AF");
  const midSky = new THREE.Color("#7AB3C7");
  const zenith = new THREE.Color("#265674");
  const tmp = new THREE.Color();

  for (let i = 0; i < pos.count; i++) {
    const y = Math.max(0, pos.getY(i) / 310);
    if (y < 0.34) tmp.copy(horizon).lerp(midSky, y / 0.34);
    else tmp.copy(midSky).lerp(zenith, Math.min(1, (y - 0.34) / 0.66));
    colors[i * 3] = tmp.r;
    colors[i * 3 + 1] = tmp.g;
    colors[i * 3 + 2] = tmp.b;
  }

  geom.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  return new THREE.Mesh(
    geom,
    new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false, fog: false })
  );
}

export function createClouds() {
  const rand = mulberry32(404);
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#FFFBEB", transparent: true, opacity: 0.72, fog: false });
  for (let i = 0; i < 14; i++) {
    const puff = new THREE.Group();
    const lobes = 2 + Math.floor(rand() * 3);
    for (let j = 0; j < lobes; j++) {
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(6 + rand() * 5, 0), mat);
      m.position.set(j * 6.5 - lobes * 3, rand() * 1.8, rand() * 2.5);
      m.scale.set(1.45, 0.52, 0.9);
      puff.add(m);
    }
    puff.position.set(-200 + rand() * 400, 76 + rand() * 26, -200 + rand() * 400);
    puff.userData.speed = 0.75 + rand() * 0.85;
    group.add(puff);
  }
  return group;
}

export function createAtmosphereMotes() {
  const rand = mulberry32(909);
  const count = 110;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * 190;
    positions[i * 3 + 1] = 3.0 + rand() * 20;
    positions[i * 3 + 2] = (rand() - 0.5) * 190;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  return new THREE.Points(
    geom,
    new THREE.PointsMaterial({ color: "#FDE68A", size: 0.4, transparent: true, opacity: 0.62, depthWrite: false })
  );
}

/**
 * Simple animated soaring birds circling lazily above Greenwood Forest & Highland Ridge.
 */
export function createSoaringBirds() {
  const group = new THREE.Group();
  const mat = new THREE.MeshBasicMaterial({ color: "#1E293B", side: THREE.DoubleSide });
  const birds = [];
  const centers = [
    { x: -64, y: 34, z: 36, r: 24, speed: 0.24 },
    { x: 0, y: 44, z: -84, r: 28, speed: 0.19 },
    { x: 52, y: 30, z: 22, r: 22, speed: 0.22 },
  ];

  centers.forEach((c, ci) => {
    for (let i = 0; i < 3; i++) {
      const bird = new THREE.Group();
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.06, 0.3), mat);
      wingL.position.x = -0.46;
      const wingR = wingL.clone();
      wingR.position.x = 0.46;
      bird.add(wingL, wingR);
      group.add(bird);
      birds.push({
        bird,
        wingL,
        wingR,
        cx: c.x,
        cy: c.y + i * 2.2,
        cz: c.z,
        r: c.r + i * 4,
        speed: c.speed + i * 0.03,
        phase: ci * 2.1 + i * 1.4,
      });
    }
  });

  return {
    group,
    update(elapsed) {
      for (const b of birds) {
        const a = elapsed * b.speed + b.phase;
        const x = b.cx + Math.cos(a) * b.r;
        const z = b.cz + Math.sin(a) * b.r;
        b.bird.position.set(x, b.cy + Math.sin(elapsed * 1.4 + b.phase) * 0.8, z);
        b.bird.rotation.y = -a;
        const flap = Math.sin(elapsed * 4.5 + b.phase) * 0.28;
        b.wingL.rotation.z = flap;
        b.wingR.rotation.z = -flap;
      }
    },
  };
}

/**
 * Multi-variety GPU-efficient instanced Everwild Reserve vegetation:
 *  1) Tall pine trees
 *  2) Broadleaf deciduous trees
 *  3) Small young saplings
 *  4) Dead / fallen logs & branches
 *  5) Shrubs & bushes
 *  + swaying grass/fern patches & granite boulders
 */
export function createForestFoliage({ treeCount = 340, grassCount = 340, bushCount = 120 } = {}) {
  const rand = mulberry32(2026);
  const group = new THREE.Group();
  group.name = "ForestFoliage";

  const treeColliders = [];
  const pines = [];
  const broadleaf = [];
  const saplings = [];

  const isClear = (x, z, pad = 2.6) => {
    if (Math.hypot(x, z) < 27) return false;
    if (Math.hypot(x - WORLD_LOCATIONS.pinewood_village.x, z - WORLD_LOCATIONS.pinewood_village.z) < 26) return false;
    if (Math.hypot(x, z - WORLD_LOCATIONS.highland_ridge.z) < 15) return false;
    if (Math.hypot(x - 8.5, z + 82.5) < 7.5) return false;
    if (Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z) < 6) return false;
    if (Math.hypot(x + 55.5, z - 30.0) < 6.5) return false;
    const road = getDistanceToRoad(x, z);
    if (road.dist < road.width + pad) return false;
    const river = getDistanceToRiver(x, z);
    if (river.dist < river.halfWidth + 2.8) return false;
    return true;
  };

  let attempts = 0;
  while (pines.length + broadleaf.length + saplings.length < treeCount && attempts < treeCount * 16) {
    attempts++;
    const x = (rand() - 0.5) * 268;
    const z = (rand() - 0.5) * 268;
    if (!isClear(x, z, 2.5)) continue;
    const y = getTerrainHeight(x, z);
    if (y > 20.5) continue;

    const inGreenwood = Math.hypot(x - WORLD_LOCATIONS.greenwood_forest.x, z - WORLD_LOCATIONS.greenwood_forest.z) < 52;
    if (!inGreenwood && rand() < 0.22) continue;

    const roll = rand();
    const entry = { x, y, z, scale: 0.8 + rand() * 0.72, rot: rand() * Math.PI * 2, lean: (rand() - 0.5) * 0.06 };
    if (roll < 0.58) {
      pines.push(entry);
      if (Math.abs(x) < 120 && Math.abs(z) < 120) treeColliders.push({ type: "circle", x, z, radius: 0.65 * entry.scale });
    } else if (roll < 0.82) {
      broadleaf.push(entry);
      if (Math.abs(x) < 120 && Math.abs(z) < 120) treeColliders.push({ type: "circle", x, z, radius: 0.62 * entry.scale });
    } else {
      saplings.push({ ...entry, scale: 0.42 + rand() * 0.34 });
    }
  }

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  // --- 1. Tall Pine Trees ---
  const trunkMat = new THREE.MeshStandardMaterial({ color: "#5A3D28", roughness: 0.94, flatShading: true });
  const pTrunkG = new THREE.CylinderGeometry(0.26, 0.44, 3.6, 6);
  pTrunkG.translate(0, 1.8, 0);
  const pTier1G = new THREE.ConeGeometry(2.65, 4.5, 7);
  pTier1G.translate(0, 4.6, 0);
  const pTier2G = new THREE.ConeGeometry(1.95, 3.9, 7);
  pTier2G.translate(0, 7.0, 0);
  const pTier3G = new THREE.ConeGeometry(1.22, 3.0, 6);
  pTier3G.translate(0, 9.1, 0);

  const pTrunks = new THREE.InstancedMesh(pTrunkG, trunkMat, pines.length);
  const pC1 = new THREE.InstancedMesh(pTier1G, new THREE.MeshStandardMaterial({ color: "#1C4435", roughness: 0.9, flatShading: true }), pines.length);
  const pC2 = new THREE.InstancedMesh(pTier2G, new THREE.MeshStandardMaterial({ color: "#275A46", roughness: 0.88, flatShading: true }), pines.length);
  const pC3 = new THREE.InstancedMesh(pTier3G, new THREE.MeshStandardMaterial({ color: "#347259", roughness: 0.86, flatShading: true }), pines.length);
  pTrunks.castShadow = true;
  pC1.castShadow = true;

  pines.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.15, t.z);
    dummy.rotation.set(t.lean, t.rot, t.lean * 0.6);
    dummy.scale.set(t.scale, t.scale * (0.95 + (i % 5) * 0.05), t.scale);
    dummy.updateMatrix();
    pTrunks.setMatrixAt(i, dummy.matrix);
    pC1.setMatrixAt(i, dummy.matrix);
    pC2.setMatrixAt(i, dummy.matrix);
    pC3.setMatrixAt(i, dummy.matrix);
    const tint = 0.84 + rand() * 0.3;
    col.setRGB(tint, tint * 1.02, tint * 0.98);
    pC1.setColorAt(i, col);
    pC2.setColorAt(i, col);
    pC3.setColorAt(i, col);
  });
  group.add(pTrunks, pC1, pC2, pC3);

  // --- 2. Broadleaf Deciduous Trees ---
  const bTrunkG = new THREE.CylinderGeometry(0.28, 0.45, 3.8, 6);
  bTrunkG.translate(0, 1.9, 0);
  const bCrownG = new THREE.DodecahedronGeometry(2.55, 0);
  bCrownG.translate(0, 5.2, 0);
  const bSubG = new THREE.DodecahedronGeometry(1.7, 0);
  bSubG.translate(1.2, 4.6, 0.7);

  const bTrunks = new THREE.InstancedMesh(bTrunkG, trunkMat, broadleaf.length);
  const bCrownMat = new THREE.MeshStandardMaterial({ color: "#6F8E47", roughness: 0.9, flatShading: true });
  const bCrowns = new THREE.InstancedMesh(bCrownG, bCrownMat, broadleaf.length);
  const bSubs = new THREE.InstancedMesh(bSubG, bCrownMat, broadleaf.length);
  bTrunks.castShadow = true;
  bCrowns.castShadow = true;

  broadleaf.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.15, t.z);
    dummy.rotation.set(t.lean, t.rot, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    bTrunks.setMatrixAt(i, dummy.matrix);
    bCrowns.setMatrixAt(i, dummy.matrix);
    bSubs.setMatrixAt(i, dummy.matrix);
    // Mix healthy sunlit olive, sage, and warm golden-green leaves!
    const hueShift = (rand() - 0.5) * 0.08;
    col.setHSL(0.22 + hueShift, 0.36 + rand() * 0.14, 0.36 + rand() * 0.12);
    bCrowns.setColorAt(i, col);
    bSubs.setColorAt(i, col);
  });
  group.add(bTrunks, bCrowns, bSubs);

  // --- 3. Small Young Saplings ---
  const sTrunkG = new THREE.CylinderGeometry(0.14, 0.22, 2.0, 5);
  sTrunkG.translate(0, 1.0, 0);
  const sConeG = new THREE.ConeGeometry(1.3, 3.1, 6);
  sConeG.translate(0, 2.8, 0);
  const sTrunks = new THREE.InstancedMesh(sTrunkG, trunkMat, saplings.length);
  const sCones = new THREE.InstancedMesh(sConeG, new THREE.MeshStandardMaterial({ color: "#4D8B55", roughness: 0.9, flatShading: true }), saplings.length);
  saplings.forEach((t, i) => {
    dummy.position.set(t.x, t.y - 0.08, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.scale * 1.45);
    dummy.updateMatrix();
    sTrunks.setMatrixAt(i, dummy.matrix);
    sCones.setMatrixAt(i, dummy.matrix);
  });
  group.add(sTrunks, sCones);

  // --- 4. Dead / Fallen Logs & Forest Debris ---
  const logCount = 34;
  const logG = new THREE.CylinderGeometry(0.22, 0.34, 4.4, 6);
  logG.rotateZ(Math.PI / 2);
  const deadMat = new THREE.MeshStandardMaterial({ color: "#6E5A47", roughness: 0.95, flatShading: true });
  const logs = new THREE.InstancedMesh(logG, deadMat, logCount);
  let lPlaced = 0;
  while (lPlaced < logCount) {
    const x = (rand() - 0.5) * 210;
    const z = (rand() - 0.5) * 210;
    if (!isClear(x, z, 2.0)) continue;
    const y = getTerrainHeight(x, z);
    if (y > 16) continue;
    dummy.position.set(x, y + 0.14, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, (rand() - 0.5) * 0.14);
    const s = 0.65 + rand() * 0.7;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    logs.setMatrixAt(lPlaced, dummy.matrix);
    lPlaced++;
  }
  group.add(logs);

  // --- 5. Shrubs & Bushes ---
  const bushG = new THREE.DodecahedronGeometry(0.95, 0);
  const bushMat = new THREE.MeshStandardMaterial({ color: "#3F6A42", roughness: 0.92, flatShading: true });
  const bushes = new THREE.InstancedMesh(bushG, bushMat, bushCount);
  let bPlaced = 0;
  while (bPlaced < bushCount) {
    const x = (rand() - 0.5) * 225;
    const z = (rand() - 0.5) * 225;
    if (Math.hypot(x, z) < 20) continue;
    if (getDistanceToRoad(x, z).dist < 3.0) continue;
    if (getDistanceToRiver(x, z).dist < 4.5) continue;
    const y = getTerrainHeight(x, z);
    if (y > 19) continue;
    dummy.position.set(x, y + 0.25, z);
    dummy.rotation.set(rand(), rand() * 3, rand());
    const s = 0.65 + rand() * 0.9;
    dummy.scale.set(s * 1.25, s * 0.75, s);
    dummy.updateMatrix();
    bushes.setMatrixAt(bPlaced, dummy.matrix);
    col.setHSL(0.28 + (rand() - 0.5) * 0.05, 0.32, 0.28 + rand() * 0.1);
    bushes.setColorAt(bPlaced, col);
    bPlaced++;
  }
  group.add(bushes);

  // --- Granite Boulders & Creek Stones ---
  const rockCount = 72;
  const rockGeom = new THREE.DodecahedronGeometry(1.1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: "#767D86", roughness: 0.93, flatShading: true });
  const rocks = new THREE.InstancedMesh(rockGeom, rockMat, rockCount);
  let rPlaced = 0;
  while (rPlaced < rockCount) {
    const x = (rand() - 0.5) * 235;
    const z = (rand() - 0.5) * 235;
    if (Math.hypot(x, z) < 22) continue;
    if (getDistanceToRoad(x, z).dist < 4.0) continue;
    const y = getTerrainHeight(x, z);
    const s = 0.6 + rand() * 1.4;
    dummy.position.set(x, y + s * 0.18, z);
    dummy.rotation.set(rand() * 2, rand() * 3, rand() * 2);
    dummy.scale.set(s * 1.25, s * 0.68, s);
    dummy.updateMatrix();
    rocks.setMatrixAt(rPlaced, dummy.matrix);
    rPlaced++;
  }
  group.add(rocks);

  // --- Grass & Fern Patches (gentle animated wind sway group!) ---
  const tuftGeom = new THREE.ConeGeometry(0.32, 0.95, 4);
  tuftGeom.translate(0, 0.45, 0);
  const tuftMat = new THREE.MeshStandardMaterial({ color: "#689254", roughness: 0.92, flatShading: true });
  const tufts = new THREE.InstancedMesh(tuftGeom, tuftMat, grassCount);
  let gPlaced = 0;
  while (gPlaced < grassCount) {
    const x = (rand() - 0.5) * 200;
    const z = (rand() - 0.5) * 200;
    if (Math.hypot(x, z) < 16) continue;
    if (getDistanceToRoad(x, z).dist < 3.1) continue;
    if (getDistanceToRiver(x, z).dist < 3.8) continue;
    const y = getTerrainHeight(x, z);
    if (y > 18) continue;
    dummy.position.set(x, y - 0.04, z);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    const s = 0.6 + rand() * 0.9;
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    tufts.setMatrixAt(gPlaced, dummy.matrix);
    gPlaced++;
  }
  group.add(tufts);

  // Lightweight zero-shader-overhead wind sway update
  function updateWind(elapsed) {
    const sway = Math.sin(elapsed * 0.85) * 0.0085;
    pC2.rotation.z = sway;
    pC3.rotation.z = sway * 1.4;
    bCrowns.rotation.z = sway * 0.9;
    bSubs.rotation.z = sway * 0.9;
    tufts.position.x = Math.sin(elapsed * 1.6) * 0.09;
    tufts.position.z = Math.cos(elapsed * 1.2) * 0.05;
  }

  return { group, treeColliders, updateWind };
}
