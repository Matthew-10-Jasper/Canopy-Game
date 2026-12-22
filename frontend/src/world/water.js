import * as THREE from "three";
import { WATER_LEVEL } from "./config.js";
import { getRiverCenterX, getRiverHalfWidth } from "./terrain.js";

/**
 * Tiny procedural scrolling ripple canvas texture (128x128) — zero network requests,
 * almost zero GPU overhead on integrated graphics.
 */
function createWaterTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#2E8A99";
  ctx.fillRect(0, 0, 128, 128);

  // Soft undulating light streaks suggesting flowing creek water
  for (let i = 0; i < 28; i++) {
    const x = (i * 23) % 128;
    const y = (i * 37) % 128;
    const w = 10 + (i % 4) * 5;
    const h = 24 + (i % 3) * 14;
    const grad = ctx.createLinearGradient(x, y, x, y + h);
    grad.addColorStop(0, "rgba(186, 238, 245, 0)");
    grad.addColorStop(0.5, "rgba(210, 248, 252, 0.34)");
    grad.addColorStop(1, "rgba(186, 238, 245, 0)");
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, w, h);
    ctx.fillRect(x - 128, y, w, h);
    ctx.fillRect(x, y - 128, w, h);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 18);
  return tex;
}

/**
 * Build the animated Everwild Creek water ribbon meandering through the carved valley.
 */
export function createRiver() {
  const segmentsZ = 72;
  const minZ = -132;
  const maxZ = 148;

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= segmentsZ; i++) {
    const t = i / segmentsZ;
    const z = minZ + t * (maxZ - minZ);
    const cx = getRiverCenterX(z);
    const hw = getRiverHalfWidth(z) + 1.65; // slight tuck into sandy banks

    positions.push(cx - hw, WATER_LEVEL, z);
    positions.push(cx + hw, WATER_LEVEL, z);
    uvs.push(0, t * 14);
    uvs.push(1, t * 14);

    if (i < segmentsZ) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geom = new THREE.BufferGeometry();
  geom.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geom.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geom.setIndex(indices);
  geom.computeVertexNormals();

  const texture = createWaterTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: texture,
    color: "#43A8B5",
    transparent: true,
    opacity: 0.84,
    roughness: 0.22,
    metalness: 0.14,
  });

  const mesh = new THREE.Mesh(geom, mat);
  mesh.receiveShadow = true;
  mesh.name = "EverwildCreek";

  return {
    mesh,
    update(dt, elapsed) {
      texture.offset.y -= dt * 0.22;
      texture.offset.x = Math.sin(elapsed * 0.35) * 0.06;
    },
  };
}
