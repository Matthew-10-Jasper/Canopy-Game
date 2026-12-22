import * as THREE from "three";
import { WORLD_BOUNDS } from "../world/config.js";
import { getTerrainHeight, getWalkableHeight } from "../world/terrain.js";

const PLAYER_RADIUS = 0.62;
const WALK_SPEED = 7.8;
const SPRINT_SPEED = 13.2;
const JUMP_VELOCITY = 9.4;
const GRAVITY = 24.0;
const COYOTE_TIME = 0.12;

/**
 * Check if a camera test point lies inside any solid building collider (with margin).
 */
function hitsBuildingCollider(x, z, colliders, margin = 0.55) {
  for (const col of colliders) {
    if (col.type === "box") {
      if (
        x >= col.minX - margin &&
        x <= col.maxX + margin &&
        z >= col.minZ - margin &&
        z <= col.maxZ + margin
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Phase 2 Third-person Controller:
 *  - WASD / Arrows movement relative to camera
 *  - Shift sprint
 *  - Space jump with gravity, ground detection & coyote time
 *  - Walkable bridge deck support over Everwild Creek
 *  - Mouse drag / pointer-lock orbit + scroll zoom
 *  - Building & tree collision + CAMERA collision ray-stepping (prevents clipping!)
 */
export function createPlayerController({ player, camera, domElement, colliders, settings }) {
  const keys = new Set();
  let enabled = false;

  let yaw = 0;
  let pitch = 0.34;
  let distance = 9.6;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let currentSpeed = 0;

  let velY = 0;
  let grounded = true;
  let coyoteTimer = 0;

  const targetCamPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();

  function setSpawn(x, z, facingYaw = Math.PI) {
    const y = getWalkableHeight(x, z);
    player.mesh.position.set(x, y, z);
    player.mesh.rotation.y = facingYaw;
    yaw = facingYaw + Math.PI;
    velY = 0;
    grounded = true;
    coyoteTimer = 0;
    currentSpeed = 0;
  }

  function resolveCollisions(pos) {
    pos.x = Math.max(WORLD_BOUNDS.minX, Math.min(WORLD_BOUNDS.maxX, pos.x));
    pos.z = Math.max(WORLD_BOUNDS.minZ, Math.min(WORLD_BOUNDS.maxZ, pos.z));

    for (const col of colliders) {
      if (col.type === "circle") {
        const dx = pos.x - col.x;
        const dz = pos.z - col.z;
        const dist = Math.hypot(dx, dz);
        const minDist = col.radius + PLAYER_RADIUS;
        if (dist < minDist) {
          if (dist > 0.0001) {
            const push = minDist - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            pos.x += minDist;
          }
        }
      } else if (col.type === "box") {
        const closestX = Math.max(col.minX, Math.min(pos.x, col.maxX));
        const closestZ = Math.max(col.minZ, Math.min(pos.z, col.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;
        if (distSq < PLAYER_RADIUS * PLAYER_RADIUS) {
          const dist = Math.sqrt(distSq);
          if (dist > 0.0001) {
            const push = PLAYER_RADIUS - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            pos.z = col.maxZ + PLAYER_RADIUS;
          }
        }
      }
    }
  }

  /**
   * Pull camera inward if a building wall or steep hillside sits between focus and camera.
   */
  function computeSafeCameraPos(focusX, focusY, focusZ, desiredX, desiredY, desiredZ) {
    const steps = 8;
    let safeDistRatio = 1.0;
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const tx = focusX + (desiredX - focusX) * t;
      const tz = focusZ + (desiredZ - focusZ) * t;
      const ty = focusY + (desiredY - focusY) * t;
      if (ty < focusY + 3.8 && hitsBuildingCollider(tx, tz, colliders, 0.45)) {
        safeDistRatio = Math.max(0.28, (i - 0.8) / steps);
        break;
      }
    }
    const cx = focusX + (desiredX - focusX) * safeDistRatio;
    const cz = focusZ + (desiredZ - focusZ) * safeDistRatio;
    const terrainAtCam = getTerrainHeight(cx, cz);
    const cy = Math.max(terrainAtCam + 1.45, focusY + (desiredY - focusY) * safeDistRatio);
    return { x: cx, y: cy, z: cz };
  }

  function onKeyDown(e) {
    if (e.code === "Space" && enabled) {
      e.preventDefault();
      if (grounded || coyoteTimer > 0) {
        velY = JUMP_VELOCITY;
        grounded = false;
        coyoteTimer = 0;
      }
    }
    keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onMouseDown(e) {
    if (!enabled) return;
    if (e.button === 0 || e.button === 2) {
      isDragging = true;
      lastMouseX = e.clientX;
      lastMouseY = e.clientY;
    }
  }
  function onMouseUp() {
    isDragging = false;
  }
  function onMouseMove(e) {
    if (!enabled) return;
    const sens = 0.0038 * (settings.sensitivity || 1.0);
    const invert = settings.invertY ? -1 : 1;

    if (document.pointerLockElement === domElement) {
      yaw -= e.movementX * sens;
      pitch = Math.max(0.12, Math.min(1.08, pitch + e.movementY * sens * invert));
      return;
    }
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    yaw -= dx * sens;
    pitch = Math.max(0.12, Math.min(1.08, pitch + dy * sens * invert));
  }
  function onWheel(e) {
    if (!enabled) return;
    distance = Math.max(5.2, Math.min(16.5, distance + e.deltaY * 0.006));
  }
  function onContextMenu(e) {
    if (enabled) e.preventDefault();
  }

  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  domElement.addEventListener("mousedown", onMouseDown);
  window.addEventListener("mouseup", onMouseUp);
  window.addEventListener("mousemove", onMouseMove);
  domElement.addEventListener("wheel", onWheel, { passive: true });
  domElement.addEventListener("contextmenu", onContextMenu);

  function update(dt, elapsed) {
    const pos = player.mesh.position;

    if (enabled) {
      let forwardInput = 0;
      let rightInput = 0;
      if (keys.has("KeyW") || keys.has("ArrowUp")) forwardInput += 1;
      if (keys.has("KeyS") || keys.has("ArrowDown")) forwardInput -= 1;
      if (keys.has("KeyD") || keys.has("ArrowRight")) rightInput += 1;
      if (keys.has("KeyA") || keys.has("ArrowLeft")) rightInput -= 1;

      const mag = Math.hypot(forwardInput, rightInput);
      const sprinting = keys.has("ShiftLeft") || keys.has("ShiftRight");
      const maxSpeed = sprinting ? SPRINT_SPEED : WALK_SPEED;

      if (mag > 0) {
        forwardInput /= mag;
        rightInput /= mag;
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const moveX = -sinY * forwardInput + cosY * rightInput;
        const moveZ = -cosY * forwardInput - sinY * rightInput;

        pos.x += moveX * maxSpeed * dt;
        pos.z += moveZ * maxSpeed * dt;
        resolveCollisions(pos);

        const targetRot = Math.atan2(moveX, moveZ);
        let diff = targetRot - player.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.mesh.rotation.y += diff * Math.min(1, dt * 11);

        currentSpeed = sprinting ? 1.32 : 0.9;
      } else {
        currentSpeed *= 0.78;
      }
    } else {
      currentSpeed = 0;
    }

    // Vertical physics: Jump + Gravity + Walkable Bridge / Terrain snapping
    const groundY = getWalkableHeight(pos.x, pos.z);
    if (grounded) {
      if (pos.y > groundY + 0.38) {
        grounded = false;
        coyoteTimer = COYOTE_TIME;
      } else {
        pos.y = THREE.MathUtils.lerp(pos.y, groundY, Math.min(1, dt * 18));
        velY = 0;
      }
    } else {
      coyoteTimer = Math.max(0, coyoteTimer - dt);
      velY -= GRAVITY * dt;
      pos.y += velY * dt;
      if (pos.y <= groundY) {
        pos.y = groundY;
        velY = 0;
        grounded = true;
      }
    }

    player.updateAnimation(dt, currentSpeed, elapsed, grounded);

    if (enabled) {
      const horizDist = Math.cos(pitch) * distance;
      const vertDist = Math.sin(pitch) * distance + 1.85;
      const focusX = pos.x;
      const focusY = pos.y + 1.85;
      const focusZ = pos.z;

      const desiredX = pos.x + Math.sin(yaw) * horizDist;
      const desiredZ = pos.z + Math.cos(yaw) * horizDist;
      const desiredY = pos.y + vertDist;

      const safe = computeSafeCameraPos(focusX, focusY, focusZ, desiredX, desiredY, desiredZ);
      targetCamPos.set(safe.x, safe.y, safe.z);
      camera.position.lerp(targetCamPos, Math.min(1, dt * 10));
      lookAtPos.set(focusX, focusY, focusZ);
      camera.lookAt(lookAtPos);
    }
  }

  return {
    setEnabled(val) {
      enabled = Boolean(val);
      if (!enabled) {
        isDragging = false;
        keys.clear();
        if (document.pointerLockElement === domElement) {
          document.exitPointerLock?.();
        }
      }
    },
    isGrounded: () => grounded,
    setSpawn,
    update,
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      domElement.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("mouseup", onMouseUp);
      window.removeEventListener("mousemove", onMouseMove);
      domElement.removeEventListener("wheel", onWheel);
      domElement.removeEventListener("contextmenu", onContextMenu);
    },
  };
}
