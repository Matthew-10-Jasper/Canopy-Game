import * as THREE from "three";
import { WORLD_BOUNDS } from "../world/config.js";
import { getTerrainHeight } from "../world/terrain.js";

const PLAYER_RADIUS = 0.62;
const WALK_SPEED = 7.6;
const SPRINT_SPEED = 12.8;

/**
 * Third-person WASD movement + smooth mouse camera orbit + terrain height & collision resolver.
 * Supports BOTH click-drag orbit AND optional pointer-lock camera rotation for smooth laptop/trackpad play.
 */
export function createPlayerController({ player, camera, domElement, colliders, settings }) {
  const keys = new Set();
  let enabled = false;

  let yaw = 0; // camera orbit angle around player (0 = looking north / -Z)
  let pitch = 0.34;
  let distance = 9.5;
  let isDragging = false;
  let lastMouseX = 0;
  let lastMouseY = 0;
  let currentSpeed = 0;

  const targetCamPos = new THREE.Vector3();
  const lookAtPos = new THREE.Vector3();

  function setSpawn(x, z, facingYaw = Math.PI) {
    const y = getTerrainHeight(x, z);
    player.mesh.position.set(x, y, z);
    player.mesh.rotation.y = facingYaw;
    yaw = facingYaw + Math.PI;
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

  function onKeyDown(e) {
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
      pitch = Math.max(0.12, Math.min(1.05, pitch + e.movementY * sens * invert));
      return;
    }
    if (!isDragging) return;
    const dx = e.clientX - lastMouseX;
    const dy = e.clientY - lastMouseY;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    yaw -= dx * sens;
    pitch = Math.max(0.12, Math.min(1.05, pitch + dy * sens * invert));
  }
  function onWheel(e) {
    if (!enabled) return;
    distance = Math.max(5.5, Math.min(16, distance + e.deltaY * 0.006));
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

        // Forward vector away from camera toward player view direction
        const sinY = Math.sin(yaw);
        const cosY = Math.cos(yaw);
        const moveX = -sinY * forwardInput + cosY * rightInput;
        const moveZ = -cosY * forwardInput - sinY * rightInput;

        pos.x += moveX * maxSpeed * dt;
        pos.z += moveZ * maxSpeed * dt;
        resolveCollisions(pos);

        // Smoothly rotate player toward travel direction
        const targetRot = Math.atan2(moveX, moveZ);
        let diff = targetRot - player.mesh.rotation.y;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        player.mesh.rotation.y += diff * Math.min(1, dt * 11);

        currentSpeed = sprinting ? 1.3 : 0.88;
      } else {
        currentSpeed *= 0.78;
      }
    } else {
      currentSpeed = 0;
    }

    // Snap smoothly to terrain height
    const groundY = getTerrainHeight(pos.x, pos.z);
    pos.y = THREE.MathUtils.lerp(pos.y, groundY, Math.min(1, dt * 16));

    player.updateAnimation(dt, currentSpeed, elapsed);

    if (enabled) {
      const horizDist = Math.cos(pitch) * distance;
      const vertDist = Math.sin(pitch) * distance + 1.8;
      const desiredX = pos.x + Math.sin(yaw) * horizDist;
      const desiredZ = pos.z + Math.cos(yaw) * horizDist;
      const camGround = getTerrainHeight(desiredX, desiredZ);
      const desiredY = Math.max(camGround + 1.4, pos.y + vertDist);

      targetCamPos.set(desiredX, desiredY, desiredZ);
      camera.position.lerp(targetCamPos, Math.min(1, dt * 9));
      lookAtPos.set(pos.x, pos.y + 1.85, pos.z);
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
