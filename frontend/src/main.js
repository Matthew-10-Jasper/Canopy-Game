import * as THREE from "three";
import "./style.css";
import { createPlayerCharacter } from "./entities/player.js";
import { createAudioSystem } from "./systems/audio.js";
import { createPlayerController } from "./systems/controller.js";
import { createEmergencyClient } from "./systems/emergencyClient.js";
import { createInteractionSystem } from "./systems/interactions.js";
import { createSimulationClient } from "./systems/simulationClient.js";
import { clearSave, loadSave, loadSettings, saveSettings, writeSave } from "./systems/storage.js";
import { createAlertStack } from "./ui/alerts.js";
import { createCinematicController } from "./ui/cinematic.js";
import { createDiscoveryBanner } from "./ui/discovery.js";
import { createMainMenu } from "./ui/menu.js";
import { createOverlays } from "./ui/overlays.js";
import { buildWorldStructures } from "./world/buildings.js";
import { getNearestLocation, PLAYER_SPAWN, QUALITY_PRESETS } from "./world/config.js";
import {
  createAtmosphereMotes,
  createClouds,
  createForestFoliage,
  createSkyDome,
  createSoaringBirds,
} from "./world/foliage.js";
import { createMissionMarkers } from "./world/missionMarkers.js";
import { createDistantMountains, createTerrain, getDistanceToRiver } from "./world/terrain.js";
import { createRiver } from "./world/water.js";
import { createWildfireVisuals } from "./world/wildfireVisuals.js";

const FALLBACK_BRIEFING = {
  code: "EW-BRIEF-005",
  date_label: "Day 1 · 16:15 Local Time",
  sender: "Regional Forestry Directorate",
  title: "Everwild Reserve — Emergency Operations",
  summary:
    "Explore Everwild Reserve, coordinate rescue missions in Greenwood, Pinewood, and Highland Ridge, assign specialist teams, manage limited supplies, and consult HQ Intelligence [B].",
  objectives: [
    "Locate stranded hikers in Greenwood Forest and guide them to the HQ Helipad.",
    "Stabilize the injured ranger near Highland Ridge and evacuate to Pinewood Clinic.",
    "Assist Pinewood Village evacuation and protect displaced wildlife near Everwild Creek.",
  ],
  note: "Simplified educational simulation — Phase 6 campaign polish not started.",
};

let mode = "menu";
let briefingRead = false;
let saveTimer = 0;
let activeMissionSpot = null;
let prevPx = PLAYER_SPAWN.x;
let prevPz = PLAYER_SPAWN.z;

const settings = loadSettings();
const canvas = document.getElementById("game-canvas");
const uiRoot = document.getElementById("ui-root");
const hud = document.getElementById("game-hud");
const hudSectorName = document.getElementById("hud-sector-name");
const hudSectorDot = document.getElementById("hud-sector-dot");
const hudCoords = document.getElementById("hud-coords");
const hudWeatherChip = document.getElementById("hud-weather-chip");
const hudWeatherText = document.getElementById("hud-weather-text");
const hudRiskPill = document.getElementById("hud-risk-pill");
const hudAlertCount = document.getElementById("hud-alert-count");
const hudPrompt = document.getElementById("hud-interact-prompt");
const hudPromptText = document.getElementById("hud-interact-text");
const hudFps = document.getElementById("hud-fps");
const audio = createAudioSystem(settings);
window.addEventListener("pointerdown", () => audio.unlock(), { once: true });
window.addEventListener("keydown", () => audio.unlock(), { once: true });

// ---------------------------------------------------------------------------
// Renderer, Scene & Lighting
// ---------------------------------------------------------------------------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "default" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
renderer.setSize(window.innerWidth, window.innerHeight);

const BASE_FOG_COLOR = new THREE.Color("#B8CECB");
const SMOKE_FOG_COLOR = new THREE.Color("#8D8782");
const scene = new THREE.Scene();
scene.background = BASE_FOG_COLOR.clone();
scene.fog = new THREE.FogExp2("#B8CECB", 0.0041);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.3, 460);
camera.position.set(22, 16, 26);

const hemiLight = new THREE.HemisphereLight("#DCF4FB", "#3D5B42", 0.88);
scene.add(hemiLight);

const sunLight = new THREE.DirectionalLight("#FFE4B0", 1.82);
sunLight.position.set(76, 92, 58);
sunLight.shadow.camera.near = 12;
sunLight.shadow.camera.far = 260;
const sc = 96;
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
scene.add(createDistantMountains());
const clouds = createClouds();
scene.add(clouds);
const motes = createAtmosphereMotes();
scene.add(motes);
const birds = createSoaringBirds();
scene.add(birds.group);

scene.add(createTerrain());
const river = createRiver();
scene.add(river.mesh);

const structures = buildWorldStructures();
scene.add(structures.group);

const foliage = createForestFoliage(QUALITY_PRESETS[settings.quality]);
scene.add(foliage.group);

const wildfireVisuals = createWildfireVisuals(scene);
scene.add(wildfireVisuals.group);

const missionMarkers = createMissionMarkers();
scene.add(missionMarkers.group);

const colliders = [...structures.colliders, ...foliage.treeColliders];

const player = createPlayerCharacter();
scene.add(player.mesh);

const controller = createPlayerController({ player, camera, domElement: canvas, colliders, settings });
controller.setSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);

window.__TLC_PERF__ = {
  fps: 0,
  drawCalls: () => renderer.info.render.calls,
  triangles: () => renderer.info.render.triangles,
  geometries: () => renderer.info.memory.geometries,
  textures: () => renderer.info.memory.textures,
};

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
// Simulation, Emergency & AI Clients
// ---------------------------------------------------------------------------
const discovery = createDiscoveryBanner();
const alerts = createAlertStack();

const emergencyClient = createEmergencyClient({
  onUpdate(emSnap, consSnap) {
    missionMarkers.syncMissions(emSnap);
    overlays.refreshEmergency(emSnap, consSnap);
  },
  onToast(message, sev) {
    alerts.push([{ severity: (sev || "INFO").toUpperCase(), sim_time: simClient.getState()?.sim_time || "", message }]);
  },
});

const simClient = createSimulationClient({
  onStateUpdate(snap) {
    wildfireVisuals.syncSnapshot(snap);
    overlays.refreshSimulation(snap);
    updateWeatherHud(snap);
    emergencyClient.refresh();
  },
  onNewReports(freshReports) {
    if (mode === "playing") {
      alerts.push(freshReports);
      const topSev = freshReports.some((r) => r.severity === "CRITICAL")
        ? "CRITICAL"
        : freshReports.some((r) => r.severity === "WARNING")
        ? "WARNING"
        : "INFO";
      audio.playAlert(topSev);
    }
  },
});

function updateWeatherHud(snap) {
  if (!snap || !snap.weather) return;
  const w = snap.weather;
  hudWeatherChip.classList.remove("hidden");
  hudWeatherText.textContent = `${w.temperature_c}°C · ${w.humidity_pct}% RH · ${w.wind_cardinal} ${w.wind_speed_kmh} km/h${w.rainfall_mm > 0 ? ` · Rain ${w.rainfall_mm}mm` : ""}${snap.paused ? " · PAUSED" : ""}`;
  hudRiskPill.textContent = w.risk_level;
  hudRiskPill.className = `risk-pill risk-${(w.risk_level || "LOW").toLowerCase()}`;
  hudAlertCount.textContent = String((snap.reports || []).length);
}

async function restartWholeOperation() {
  briefingRead = false;
  discovery.reset();
  controller.setSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);
  try {
    await fetch("/api/game/reset", { method: "POST" });
  } catch {}
  await simClient.init();
  await emergencyClient.refresh();
  persistProgress();
  enterPlayMode();
}

const overlays = createOverlays({
  settings,
  onSettingsChange(patch) {
    Object.assign(settings, patch);
    saveSettings(settings);
    if (patch.quality) applyQuality(patch.quality);
    if ("showFps" in patch) hudFps.classList.toggle("hidden", !settings.showFps);
    audio.updateSettings(patch);
  },
  onCloseAny() {
    if (mode === "playing") controller.setEnabled(true);
  },
  onResetSave() {
    clearSave();
    menu.setContinueEnabled(false);
    audio.playUiClick();
  },
  simActions: {
    onTogglePause: () => {
      const s = simClient.getState();
      if (s) simClient.setControl({ paused: !s.paused });
    },
    onSetSpeed: (speed) => simClient.setControl({ speed }),
    onStep: () => simClient.advanceTick(1),
    onReset: () => {
      simClient.reset(202603);
      emergencyClient.reset();
    },
  },
  emergencyActions: {
    onAssignTeam: (teamId, missionId) => emergencyClient.assignTeam(teamId, missionId),
    onReleaseTeam: (teamId) => emergencyClient.releaseTeam(teamId),
    onAskAI: (question) => emergencyClient.askBriefingAI(question),
    onEvaluateEnding: async () => {
      try {
        const rep = await emergencyClient.evaluateEnding();
        audio.playEndingChord(rep.tone);
        overlays.openEndingReport(rep);
      } catch (err) {
        alerts.push([{ severity: "WARNING", sim_time: "", message: err.message }]);
      }
    },
  },
  onRestartAll: restartWholeOperation,
});

async function checkBackendHealth() {
  try {
    const res = await fetch("/api/health");
    if (!res.ok) throw new Error("not ok");
    const data = await res.json();
    menu.setBackendStatus(data.status === "ok", null, data.phase || 5);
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
  const completedMissions = (emergencyClient.getState()?.missions || [])
    .filter((m) => m.status === "COMPLETED")
    .map((m) => m.id);
  writeSave({
    x: pos.x,
    z: pos.z,
    yaw: player.mesh.rotation.y,
    briefingRead,
    completedMissions,
    simTick: simClient.getState()?.tick || 0,
  });
  menu.setContinueEnabled(true);
  fetch("/api/checkpoint", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ x: pos.x, z: pos.z, briefing_read: briefingRead }),
  }).catch(() => {});
}

async function openCommandModal(tab = "missions") {
  controller.setEnabled(false);
  briefingRead = true;
  await emergencyClient.refresh();
  const briefing = await fetchBriefing();
  overlays.openBriefing(briefing, simClient.getState(), tab);
  persistProgress();
}

function openMapModal() {
  controller.setEnabled(false);
  const p = player.mesh.position;
  overlays.openRegionalMap(p.x, p.z, simClient.getState());
}

function openReportsModal() {
  controller.setEnabled(false);
  overlays.openReports(simClient.getState());
}

function openPauseModal() {
  controller.setEnabled(false);
  overlays.openPause({
    onResume: () => controller.setEnabled(true),
    onMap: openMapModal,
    onBriefing: () => openCommandModal("missions"),
    onSettings: () => overlays.openSettings(),
    onMainMenu: returnToMenu,
  });
}

const interactions = createInteractionSystem({
  player,
  onInteract(spot) {
    if (spot.action === "open_briefing") openCommandModal("missions");
    else if (spot.action === "open_map") openMapModal();
    else if (spot.id === "radio_console") openCommandModal("ai");
    else if (spot.id === "supply_rack") openCommandModal("teams");
    else {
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
  const snap = simClient.getState();
  if (snap) updateWeatherHud(snap);
}

function returnToMenu() {
  if (mode === "playing") persistProgress();
  mode = "menu";
  overlays.close();
  controller.setEnabled(false);
  hud.classList.add("hidden");
  discovery.reset();
  menu.setVisible(true);
  menu.setContinueEnabled(Boolean(loadSave()));
}

const cinematic = createCinematicController({
  camera,
  onComplete() {
    enterPlayMode();
    openCommandModal("missions");
  },
});

const menu = createMainMenu({
  onNewGame() {
    briefingRead = false;
    discovery.reset();
    controller.setSpawn(PLAYER_SPAWN.x, PLAYER_SPAWN.z, PLAYER_SPAWN.yaw);
    persistProgress();
    simClient.reset(202603);
    emergencyClient.reset();
    menu.setVisible(false);
    hud.classList.add("hidden");
    mode = "cinematic";
    cinematic.start();
  },
  onContinue() {
    const save = loadSave();
    if (!save) return;
    briefingRead = save.briefingRead;
    discovery.reset();
    controller.setSpawn(save.x, save.z, save.yaw);
    simClient.init();
    emergencyClient.refresh();
    enterPlayMode();
  },
  onSettings: () => overlays.openSettings(),
  onCredits: () => overlays.openCredits(),
  onExit: () => overlays.openExit(),
});

menu.setContinueEnabled(Boolean(loadSave()));
uiRoot.appendChild(menu.el);
uiRoot.appendChild(cinematic.el);
uiRoot.appendChild(discovery.el);
uiRoot.appendChild(alerts.el);
uiRoot.appendChild(overlays.el);

document.getElementById("hud-btn-map").addEventListener("click", openMapModal);
document.getElementById("hud-btn-briefing").addEventListener("click", () => openCommandModal("missions"));
document.getElementById("hud-btn-reports").addEventListener("click", openReportsModal);
document.getElementById("hud-btn-menu").addEventListener("click", openPauseModal);

window.addEventListener("keydown", (e) => {
  if (mode === "cinematic" && (e.code === "Space" || e.code === "Escape")) {
    e.preventDefault();
    cinematic.skip();
    return;
  }
  if (e.code === "Escape") {
    if (overlays.isOpen()) overlays.close();
    else if (mode === "playing") openPauseModal();
    return;
  }
  if (mode === "playing" && !overlays.isOpen()) {
    if (e.code === "KeyM") {
      openMapModal();
      return;
    }
    if (e.code === "KeyB") {
      openCommandModal("missions");
      return;
    }
    if (e.code === "KeyR") {
      openReportsModal();
      return;
    }
    if (e.code === "KeyE" && activeMissionSpot) {
      player.triggerInteract();
      audio.playInteract();
      emergencyClient.interactMission(activeMissionSpot.missionId, activeMissionSpot.action).then((ok) => {
        if (ok && activeMissionSpot.action === "deliver") audio.playMissionComplete();
      });
      return;
    }
    if (e.code === "KeyE" && interactions.getActive()) {
      player.triggerInteract();
      audio.playInteract();
    }
    interactions.handleKeyDown(e, true);
  }
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------------------
// Main Animation Loop
// ---------------------------------------------------------------------------
const clock = new THREE.Clock();
let fpsAccum = 0;
let fpsFrames = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;

  fpsAccum += dt;
  fpsFrames++;
  if (fpsAccum >= 0.5) {
    window.__TLC_PERF__.fps = Math.round(fpsFrames / fpsAccum);
    if (settings.showFps) hudFps.textContent = `${window.__TLC_PERF__.fps} FPS`;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  river.update(dt, elapsed);
  foliage.updateWind(elapsed);
  birds.update(elapsed);
  wildfireVisuals.update(elapsed, player.mesh.position);
  missionMarkers.update(elapsed, player.mesh.position);
  simClient.update(dt, mode === "playing");

  clouds.children.forEach((c) => {
    c.position.x += c.userData.speed * dt;
    if (c.position.x > 210) c.position.x = -210;
  });
  motes.rotation.y = elapsed * 0.015;
  if (structures.animProps.windVane) structures.animProps.windVane.rotation.y += dt * 1.9;
  structures.animProps.beacons.forEach((b, i) => {
    const pulse = 0.8 + Math.sin(elapsed * 2.4 + i) * 0.2;
    b.scale.setScalar(0.88 + pulse * 0.24);
  });
  structures.animProps.rings.forEach((r, idx) => {
    r.position.y += Math.sin(elapsed * 2.6 + idx) * 0.002;
    r.rotation.z = elapsed * 0.7 + idx;
  });

  const smokeNear = wildfireVisuals.getLocalSmokeDensity(player.mesh.position);
  const simSnap = simClient.getState();
  const creekDist = getDistanceToRiver(player.mesh.position.x, player.mesh.position.z).dist;
  const moveDelta = Math.hypot(player.mesh.position.x - prevPx, player.mesh.position.z - prevPz);
  prevPx = player.mesh.position.x;
  prevPz = player.mesh.position.z;
  const speedNow = dt > 0 ? moveDelta / dt : 0;
  audio.update(dt, {
    isPlaying: mode === "playing" && !overlays.isOpen(),
    moving: mode === "playing" && !overlays.isOpen() && controller.isGrounded() && speedNow > 1.2,
    sprinting: speedNow > 9.5,
    windSpeed: simSnap?.weather?.wind_speed_kmh || 16,
    creekDist,
    fireNear: smokeNear,
    forestHealth: simSnap?.impact?.forest_condition_pct ?? 90,
  });
  const targetFogDensity = 0.0041 + smokeNear * 0.0068;
  scene.fog.density += (targetFogDensity - scene.fog.density) * Math.min(1, dt * 1.8);
  scene.fog.color.copy(BASE_FOG_COLOR).lerp(SMOKE_FOG_COLOR, smokeNear * 0.58);
  scene.background.copy(scene.fog.color);

  if (mode === "menu") {
    const a = elapsed * 0.095;
    camera.position.set(Math.sin(a) * 34 + 3, 16.5 + Math.sin(elapsed * 0.22) * 1.8, Math.cos(a) * 34);
    camera.lookAt(0, 4.2, -5);
    player.updateAnimation(dt, 0, elapsed, true);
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
    discovery.notify(loc);

    // Physical mission markers take priority when standing right at a rescue target or drop-off
    activeMissionSpot = overlays.isOpen() ? null : missionMarkers.findNearbyMissionSpot(p, emergencyClient.getState());
    const hqSpot = overlays.isOpen() || activeMissionSpot ? null : interactions.update();
    const promptSpot = activeMissionSpot || hqSpot;
    hudPrompt.classList.toggle("hidden", !promptSpot);
    if (promptSpot) hudPromptText.textContent = promptSpot.prompt;

    saveTimer += dt;
    if (saveTimer > 8) {
      saveTimer = 0;
      persistProgress();
    }
  }

  renderer.render(scene, camera);
}

hudFps.classList.toggle("hidden", !settings.showFps);
checkBackendHealth();
simClient.init().then(() => emergencyClient.refresh());
animate();
