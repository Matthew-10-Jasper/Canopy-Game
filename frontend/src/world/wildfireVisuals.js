import * as THREE from "three";
import { getTerrainHeight } from "./terrain.js";

/**
 * Lightweight InstancedMesh 3D wildfire visuals synced directly to backend simulation zones:
 *  - Stylised flickering inner/outer low-poly flames for BURNING zones
 *  - Wind-leaning animated smoke billows for BURNING / high-heat WARNING zones
 *  - Ground state overlay discs (WARNING amber, BURNING ember, BURNED charcoal ash)
 *  - 2 reusable local PointLights near closest active burning zones
 *
 * Uses ~6 draw calls total for the entire 36-zone reserve (Pentium Gold friendly!).
 */
const MAX_FLAMES = 120;
const MAX_SMOKE = 96;
const MAX_PATCHES = 36;

export function createWildfireVisuals(scene) {
  const group = new THREE.Group();
  group.name = "WildfireVisuals";

  // 1) Ground zone tint discs (WARNING / BURNING / BURNED)
  const patchGeom = new THREE.CircleGeometry(18.5, 16);
  patchGeom.rotateX(-Math.PI / 2);
  const patchMat = new THREE.MeshBasicMaterial({
    color: "#FFFFFF",
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const patches = new THREE.InstancedMesh(patchGeom, patchMat, MAX_PATCHES);
  patches.count = 0;
  group.add(patches);

  // 2) Outer low-poly flames (orange-red)
  const outerFlameGeom = new THREE.ConeGeometry(2.6, 8.6, 6);
  outerFlameGeom.translate(0, 4.3, 0);
  const outerFlameMat = new THREE.MeshBasicMaterial({
    color: "#EA580C",
    transparent: true,
    opacity: 0.88,
  });
  const outerFlames = new THREE.InstancedMesh(outerFlameGeom, outerFlameMat, MAX_FLAMES);
  outerFlames.count = 0;
  group.add(outerFlames);

  // 3) Inner bright flames (amber-yellow)
  const innerFlameGeom = new THREE.ConeGeometry(1.45, 5.4, 5);
  innerFlameGeom.translate(0, 2.7, 0);
  const innerFlameMat = new THREE.MeshBasicMaterial({
    color: "#FDE047",
    transparent: true,
    opacity: 0.94,
  });
  const innerFlames = new THREE.InstancedMesh(innerFlameGeom, innerFlameMat, MAX_FLAMES);
  innerFlames.count = 0;
  group.add(innerFlames);

  // 4) Soft drifting smoke billows
  const smokeGeom = new THREE.DodecahedronGeometry(4.2, 0);
  const smokeMat = new THREE.MeshBasicMaterial({
    color: "#4B5563",
    transparent: true,
    opacity: 0.44,
    depthWrite: false,
  });
  const smoke = new THREE.InstancedMesh(smokeGeom, smokeMat, MAX_SMOKE);
  smoke.count = 0;
  group.add(smoke);

  // 5) Only TWO reusable PointLights attached to closest burning zones
  const fireLightA = new THREE.PointLight("#FB923C", 0, 56, 1.4);
  const fireLightB = new THREE.PointLight("#F97316", 0, 48, 1.5);
  scene.add(fireLightA, fireLightB);

  // Cached descriptors built only when simulation snapshot changes
  let flameSeeds = [];
  let smokeSeeds = [];
  let activeZones = [];
  let windVx = 0.85;
  let windVz = -0.35;
  let rainfall = 0;

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  function syncSnapshot(snapshot) {
    if (!snapshot || !Array.isArray(snapshot.zones)) return;
    flameSeeds = [];
    smokeSeeds = [];
    activeZones = [];

    const w = snapshot.weather || {};
    const rad = ((w.wind_direction_deg ?? 65) * Math.PI) / 180;
    const wSpd = Math.min(2.2, (w.wind_speed_kmh ?? 18) / 18);
    windVx = Math.sin(rad) * wSpd;
    windVz = -Math.cos(rad) * wSpd;
    rainfall = w.rainfall_mm ?? 0;

    let patchIdx = 0;

    snapshot.zones.forEach((z, zi) => {
      if (z.state === "HEALTHY") return;
      const baseY = getTerrainHeight(z.center_x, z.center_z);

      // Ground patch marker
      if (patchIdx < MAX_PATCHES) {
        dummy.position.set(z.center_x, baseY + 0.32, z.center_z);
        dummy.rotation.set(0, 0, 0);
        const s = z.state === "BURNING" ? 1.0 : z.state === "BURNED" ? 0.96 : 0.78;
        dummy.scale.set(s, 1, s);
        dummy.updateMatrix();
        patches.setMatrixAt(patchIdx, dummy.matrix);
        if (z.state === "BURNING") color.set("#EA580C");
        else if (z.state === "BURNED") color.set("#262220");
        else color.set("#F59E0B");
        patches.setColorAt(patchIdx, color);
        patchIdx++;
      }

      if (z.state === "BURNING") {
        activeZones.push({ x: z.center_x, y: baseY, z: z.center_z, intensity: z.intensity || 0.6 });
        const fCount = Math.min(6, Math.max(2, Math.round(2 + (z.intensity || 0.5) * 4)));
        for (let k = 0; k < fCount && flameSeeds.length < MAX_FLAMES; k++) {
          const ang = ((zi * 7 + k * 2.1) % 6.28);
          const radOff = 3.5 + ((zi + k * 3) % 10);
          const fx = z.center_x + Math.cos(ang) * radOff;
          const fz = z.center_z + Math.sin(ang) * radOff;
          flameSeeds.push({
            x: fx,
            y: getTerrainHeight(fx, fz) - 0.2,
            z: fz,
            intensity: z.intensity || 0.6,
            phase: zi * 1.7 + k * 0.9,
          });
        }
        const sCount = Math.min(5, Math.max(2, Math.round(2 + (z.intensity || 0.5) * 3)));
        for (let k = 0; k < sCount && smokeSeeds.length < MAX_SMOKE; k++) {
          smokeSeeds.push({
            x: z.center_x + (k - 1.5) * 3.8,
            y: baseY + 5.5,
            z: z.center_z + ((k % 2) - 0.5) * 4.2,
            intensity: z.intensity || 0.6,
            phase: (zi * 0.6 + k * 0.23) % 1.0,
          });
        }
      } else if (z.state === "WARNING" && (z.heat || 0) >= 0.4 && smokeSeeds.length < MAX_SMOKE) {
        // Light wisp warning smoke for threatened zones
        smokeSeeds.push({
          x: z.center_x,
          y: baseY + 4.0,
          z: z.center_z,
          intensity: 0.28,
          phase: (zi * 0.37) % 1.0,
        });
      }
    });

    patches.count = patchIdx;
    patches.instanceMatrix.needsUpdate = true;
    if (patches.instanceColor) patches.instanceColor.needsUpdate = true;
    outerFlames.count = flameSeeds.length;
    innerFlames.count = flameSeeds.length;
    smoke.count = smokeSeeds.length;
  }

  function update(elapsed, playerPos) {
    // Animate flickering low-poly flames
    for (let i = 0; i < flameSeeds.length; i++) {
      const f = flameSeeds[i];
      const flick = 0.8 + Math.sin(elapsed * 8.5 + f.phase) * 0.22 + Math.cos(elapsed * 13.0 + f.phase * 1.5) * 0.1;
      const rainScale = Math.max(0.45, 1.0 - rainfall * 0.16);
      const sx = (0.75 + f.intensity * 0.65) * rainScale;
      const sy = (0.65 + f.intensity * 0.95) * flick * rainScale;
      dummy.position.set(f.x, f.y, f.z);
      dummy.rotation.set(windVz * 0.12, f.phase + elapsed * 0.6, -windVx * 0.12);
      dummy.scale.set(sx, sy, sx);
      dummy.updateMatrix();
      outerFlames.setMatrixAt(i, dummy.matrix);

      dummy.scale.set(sx * 0.78, sy * 0.85, sx * 0.78);
      dummy.updateMatrix();
      innerFlames.setMatrixAt(i, dummy.matrix);
    }
    if (flameSeeds.length > 0) {
      outerFlames.instanceMatrix.needsUpdate = true;
      innerFlames.instanceMatrix.needsUpdate = true;
    }

    // Animate wind-leaning rising smoke billows
    for (let i = 0; i < smokeSeeds.length; i++) {
      const s = smokeSeeds[i];
      const cycle = (s.phase + elapsed * 0.085) % 1.0;
      const rise = cycle * 38.0 * (0.55 + s.intensity * 0.6);
      const driftX = windVx * cycle * 24.0;
      const driftZ = windVz * cycle * 24.0;
      const scale = (0.65 + cycle * 2.1) * (0.6 + s.intensity * 0.65) * Math.max(0.55, 1.0 - rainfall * 0.12);
      dummy.position.set(s.x + driftX, s.y + rise, s.z + driftZ);
      dummy.rotation.set(elapsed * 0.18 + i, elapsed * 0.22 + i, 0);
      dummy.scale.set(scale, scale * 0.72, scale);
      dummy.updateMatrix();
      smoke.setMatrixAt(i, dummy.matrix);
    }
    if (smokeSeeds.length > 0) {
      smoke.instanceMatrix.needsUpdate = true;
    }

    // Attach 2 local flickering PointLights to closest active burning zones
    if (activeZones.length > 0 && playerPos) {
      const sorted = [...activeZones].sort(
        (a, b) =>
          Math.hypot(a.x - playerPos.x, a.z - playerPos.z) -
          Math.hypot(b.x - playerPos.x, b.z - playerPos.z)
      );
      const zA = sorted[0];
      fireLightA.position.set(zA.x, zA.y + 6.5, zA.z);
      fireLightA.intensity = (2.4 + Math.sin(elapsed * 9.0) * 0.55) * (0.6 + zA.intensity * 0.8);
      if (sorted[1]) {
        const zB = sorted[1];
        fireLightB.position.set(zB.x, zB.y + 6.5, zB.z);
        fireLightB.intensity = (2.0 + Math.cos(elapsed * 7.8) * 0.5) * (0.6 + zB.intensity * 0.75);
      } else {
        fireLightB.intensity = 0;
      }
    } else {
      fireLightA.intensity = 0;
      fireLightB.intensity = 0;
    }
  }

  /**
   * Compute subtle fog haze factor (0..1) based on player proximity to active smoke/fire.
   */
  function getLocalSmokeDensity(playerPos) {
    if (!playerPos || activeZones.length === 0) return 0;
    let peak = 0;
    for (const z of activeZones) {
      const d = Math.hypot(playerPos.x - z.x, playerPos.z - z.z);
      if (d < 85) {
        const contrib = (1.0 - d / 85) * (0.45 + z.intensity * 0.55);
        if (contrib > peak) peak = contrib;
      }
    }
    return Math.min(1, peak);
  }

  return {
    group,
    syncSnapshot,
    update,
    getLocalSmokeDensity,
    dispose() {
      patchGeom.dispose();
      patchMat.dispose();
      outerFlameGeom.dispose();
      outerFlameMat.dispose();
      innerFlameGeom.dispose();
      innerFlameMat.dispose();
      smokeGeom.dispose();
      smokeMat.dispose();
      scene.remove(fireLightA, fireLightB);
    },
  };
}
