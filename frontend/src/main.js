import * as THREE from "three";
import "./style.css";
import { createPlayerCharacter } from "./entities/player.js";
import { createPlayerController } from "./systems/controller.js";
import { createInteractionSystem } from "./systems/interactions.js";
import { loadSave, loadSettings, saveSettings, writeSave } from "./systems/storage.js";
import { createCinematicController } from "./ui/cinematic.js";
import { createMainMenu } from "./ui/menu.js";
import { createOverlays } from "./ui/overlays.js";
import { buildWorldStructures } from "./world/buildings.js";
import { getNearestLocation, PLAYER_SPAWN, QUALITY_PRESETS } from "./world/config.js";
import { createAtmosphereMotes, createClouds, createForestFoliage, createSkyDome } from "./world/foliage.js";
import { createTerrain } from "./world/terrain.js";

const FALLBACK_BRIEFING = {
  code: "EW-BRIEF-001",
  date_label: "Day 1 · 16:15 Local Time",
  sender: "Regional Forestry Directorate",
  title: "Everwild Reserve — Morning Readiness Briefing",
  summary:
    "Welcome to Everwild Reserve, Coordinator. Skies are clear and all four reserve sectors report nominal baseline conditions. Orient yourself around Ranger Headquarters, confirm trail links to Greenwood Forest and Pinewood Village, and verify visibility toward Highland Ridge.",
  objectives: [
    "Familiarize yourself with Ranger Headquarters and its interactive stations.",
    "Inspect the Regional Map Kiosk to confirm all four sector coordinates.",
    "Verify baseline communications at the Radio Mast and Fire Lookout Tower base.",
    "Explore the trails toward Greenwood Forest, Pinewood Village, and Highland Ridge.",
  ],
  note: "Phase 1 foundation state (offline fallback active). Active wildfire systems belong to later phases.",
};

// App state machine: "menu" | "cinematic" | "playing"
let mode = "menu";
let briefingRead = false;
let saveTimer = 0;

const settings = loadSettings();
const canvas = document.getElementById("game-canvas");
const uiRoot = document.getElementById("ui-root");
const hud = document.getElementById("game-hud");
const hudSectorName = document.getElementById("hud-sector-name");
const hudSectorDot = document.getElementById("hud-sector-dot");
const hudCoords = document.getElementById("hud-coords");
const hudPrompt = document.getElementById("hud-interact-prompt");
const hudPromptText = document.getElementById("hud-interact-text");

// ---------------------------------------------------------------------------
// Three.js Renderer, Scene & Lightweight Golden-Afternoon Lighting
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: "default",
});
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.06;
renderer.setSize(window.innerWidth, window.innerHeight);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#A9C8D3");
scene.fog = new THREE.FogExp2("#B8CECB", 0.0046);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 420);
camera.position.set(22, 16, 26);

// Warm sunlight + cool alpine hemisphere bounce
const hemiLight = new THREE.HemisphereLight("#D8F1F8", "#3F5943", 0.85);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight("#FFE6B8", 1.75);
sunLight.position.set(68, 86, 52);
sunLight.shadow.camera.near = 10;
sunLight.shadow.camera.far = 230;
const sc = 88;
sunLight.shadow.camera.left = -sc;
sunLight.shadow.camera.right = sc;
sunLight.shadow.camera.top = sc;
sunLight.shadow.camera.bottom = -sc;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

// ---------------------------------------------------------------------------
// World Assembly
// ---------------------------------------------------------------------------
scene.add(createSkyDome());
const clouds = createClouds();
scene.add(clouds);
const motes = createAtmosphereMotes();
scene.add(motes);
scene.add(createTerrain());

const structures = buildWorldStructures();
scene.add(structures.group);

let foliageObj = createForestFoliage(QUALITY_PRESETS[settings.quality]);
scene.add(foliageObj.group);

const colliders = [...structures.colliders, ...foliageObj.treeColliders];

const player = createPlayerCharacter();
scene.add(player.mesh);

const controller = createPlayerController({
  player,
  camera,
  domElement: canvas,
  colliders,
  settings,
});
controller.setSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);

// ---------------------------------------------------------------------------
// Quality preset application (low-end Pentium Gold friendly!)
// ---------------------------------------------------------------------------
function applyQuality(presetKey) {
  const preset = QUALITY_PRESETS[presetKey] || QUALITY_PRESETS.balanced;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.pixelRatio));
  renderer.shadowMap.enabled = preset.shadows;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  sunLight.castShadow = preset.shadows;
  sunLight.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
  sunLight.shadow.map?.dispose();
  sunLight.shadow.map = null;
}
applyQuality(settings.quality);

// ---------------------------------------------------------------------------
// Backend API helpers (graceful fallback if FastAPI is offline)
// ---------------------------------------------------------------------------
async function checkBackendHealth() {
  try {
    const res = await fetch("/api/health", { method: "GET" });
    if (!res.ok) throw new Error("not ok");
    const data = await res.json();
    menu.setBackendStatus(data.status === "ok");
  } catch {
    menu.setBackendStatus(false, "API Offline · Local Mode");
  }
}

async function fetchBriefing() {
  try {
    const res = await fetch("/api/briefing");
    if (!res.ok) throw new Error("bad status");
    return await res.json();
  } catch {
    return FALLBACK_BRIEFING;
  }
}

function persistProgress() {
  const pos = player.mesh.position;
  writeSave({ x: pos.x, z: pos.z, yaw: player.mesh.rotation.y, briefingRead });
  menu.setContinueEnabled(true);
  // Best-effort sync to FastAPI in-memory checkpoint
  fetch("/api/checkpoint", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ x: pos.x, z: pos.z, briefing_read: briefingRead }),
  }).catch(() => {});
}

// ---------------------------------------------------------------------------
// UI Mounting (Menu, Opening Cinematic, Overlays)
// ---------------------------------------------------------------------------
const overlays = createOverlays({
  settings,
  onSettingsChange(patch) {
    Object.assign(settings, patch);
    saveSettings(settings);
    if (patch.quality) applyQuality(patch.quality);
  },
  onCloseAny() {
    if (mode === "playing") controller.setEnabled(true);
  },
});

async function openBriefingModal() {
  controller.setEnabled(false);
  briefingRead = true;
  const briefing = await fetchBriefing();
  overlays.openBriefing(briefing);
  persistProgress();
}

function openMapModal() {
  controller.setEnabled(false);
  const p = player.mesh.position;
  overlays.openRegionalMap(p.x, p.z);
}

const interactions = createInteractionSystem({
  player,
  onInteract(spot) {
    if (spot.action === "open_briefing") {
      openBriefingModal();
    } else if (spot.action === "open_map") {
      openMapModal();
    } else {
      controller.setEnabled(false);
      overlays.openStationInfo(spot.title, spot.body);
    }
  },
});

function enterPlayMode() {
  mode = "playing";
  menu.setVisible(false);
  hud.classList.remove("hidden");
  controller.setEnabled(true);
}

function returnToMenu() {
  if (mode === "playing") persistProgress();
  mode = "menu";
  overlays.close();
  controller.setEnabled(false);
  hud.classList.add("hidden");
  menu.setVisible(true);
  menu.setContinueEnabled(Boolean(loadSave()));
}

const cinematic = createCinematicController({
  camera,
  onComplete() {
    enterPlayMode();
    openBriefingModal();
  },
});

const menu = createMainMenu({
  onNewGame() {
    briefingRead = false;
    controller.setSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);
    persistProgress();
    menu.setVisible(false);
    hud.classList.add("hidden");
    mode = "cinematic";
    cinematic.start();
  },
  onContinue() {
    const save = loadSave();
    if (!save) return;
    briefingRead = save.briefingRead;
    controller.setSpawn(save.x, save.z, save.yaw);
    enterPlayMode();
  },
  onSettings: () => overlays.openSettings(),
  onCredits: () => overlays.openCredits(),
  onExit: () => overlays.openExit(),
});

menu.setContinueEnabled(Boolean(loadSave()));
uiRoot.appendChild(menu.el);
uiRoot.appendChild(cinematic.el);
uiRoot.appendChild(overlays.el);

// HUD button bindings
document.getElementById("hud-btn-map").addEventListener("click", openMapModal);
document.getElementById("hud-btn-briefing").addEventListener("click", openBriefingModal);
document.getElementById("hud-btn-menu").addEventListener("click", returnToMenu);

// Keyboard shortcuts
window.addEventListener("keydown", (e) => {
  if (mode === "cinematic" && (e.code === "Space" || e.code === "Escape")) {
    e.preventDefault();
    cinematic.skip();
    return;
  }
  if (e.code === "Escape") {
    if (overlays.isOpen()) {
      overlays.close();
    } else if (mode === "playing") {
      returnToMenu();
    }
    return;
  }
  if (mode === "playing" && !overlays.isOpen()) {
    if (e.code === "KeyM") {
      openMapModal();
      return;
    }
    if (e.code === "KeyB") {
      openBriefingModal();
      return;
    }
    interactions.handleKeyDown(e, true);
  }
});

// Resize handling
window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Main Animation Loop (delta clamped for stability)
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  // Gentle ambient world life
  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 190) c.position.x = -190;
  });
  motes.rotation.y = elapsed * 0.015;
  if (structures.animProps.windVane) {
    structures.animProps.windVane.rotation.y += dt * 1.9;
  }
  if (structures.animProps.beacon) {
    const pulse = 0.75 + Math.sin(elapsed * 2.4) * 0.25;
    structures.animProps.beacon.scale.setScalar(0.9 + pulse * 0.25);
  }
  structures.animProps.rings.forEach((r, idx) => {
    r.position.y += Math.sin(elapsed * 2.6 + idx) * 0.0022;
    r.rotation.z = elapsed * 0.7 + idx;
  });

  if (mode === "menu") {
    // Sweeping live scenic orbit around Ranger Headquarters & Reserve
    const a = elapsed * 0.1;
    camera.position.set(Math.sin(a) * 32 + 4, 15.5 + Math.sin(elapsed * 0.22) * 1.6, Math.cos(a) * 32);
    camera.lookAt(0, 4.5, -6);
    player.updateAnimation(dt, 0, elapsed);
  } else if (mode === "cinematic") {
    cinematic.update(dt);
  } else if (mode === "playing") {
    controller.update(dt, elapsed);

    const p = player.mesh.position;
    const loc = getNearestLocation(p.x, p.z);
    hudSectorName.textContent = loc.name;
    hudSectorDot.style.background = loc.color;
    hudSectorDot.style.boxShadow = `0 0 10px ${loc.color}`;
    hudCoords.textContent = `X ${p.x.toFixed(1)} · Z ${p.z.toFixed(1)} · ${p.y.toFixed(1)}m`;

    const activeSpot = overlays.isOpen() ? null : interactions.update();
    hudPrompt.classList.toggle("hidden", !activeSpot);
    if (activeSpot) hudPromptText.textContent = activeSpot.prompt;

    saveTimer += dt;
    if (saveTimer > 8) {
      saveTimer = 0;
      persistProgress();
    }
  }

  renderer.render(scene, camera);
}

checkBackendHealth();
animate();
