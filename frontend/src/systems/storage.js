/**
 * Phase 6 hardened localStorage persistence:
 *  - Saves full progress metadata (checkpoint, briefingRead, sim/emergency snapshot)
 *  - Stores volume, mute, FPS toggle, quality, and camera accessibility options
 *  - Gracefully rejects corrupted or incompatible JSON (never crashes on load!)
 *  - Never stores API keys or secrets.
 */

const SAVE_KEY = "tlc_save_v2";
const LEGACY_SAVE_KEY = "tlc_phase1_save";
const SETTINGS_KEY = "tlc_settings_v2";
const SAVE_VERSION = 2;

export const DEFAULT_SETTINGS = {
  quality: "balanced",
  sensitivity: 1.0,
  invertY: false,
  masterVolume: 0.7,
  musicVolume: 0.55,
  sfxVolume: 0.75,
  muted: false,
  showFps: false,
};

function clampNum(v, min, max, fallback) {
  return typeof v === "number" && Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
}

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return { ...DEFAULT_SETTINGS };
    return {
      quality: ["low", "balanced", "high"].includes(p.quality) ? p.quality : "balanced",
      sensitivity: clampNum(p.sensitivity, 0.4, 2.2, 1.0),
      invertY: Boolean(p.invertY),
      masterVolume: clampNum(p.masterVolume, 0, 1, 0.7),
      musicVolume: clampNum(p.musicVolume, 0, 1, 0.55),
      sfxVolume: clampNum(p.sfxVolume, 0, 1, 0.75),
      muted: Boolean(p.muted),
      showFps: Boolean(p.showFps),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota/privacy mode errors
  }
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY) || window.localStorage.getItem(LEGACY_SAVE_KEY);
    if (!raw) return null;
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return null;
    if (typeof p.x !== "number" || !Number.isFinite(p.x) || typeof p.z !== "number" || !Number.isFinite(p.z)) {
      return null;
    }
    return {
      version: p.version || 1,
      x: Math.max(-145, Math.min(145, p.x)),
      z: Math.max(-145, Math.min(145, p.z)),
      yaw: clampNum(p.yaw, -Math.PI * 4, Math.PI * 4, Math.PI),
      briefingRead: Boolean(p.briefingRead),
      completedMissions: Array.isArray(p.completedMissions) ? p.completedMissions.slice(0, 10) : [],
      endingId: typeof p.endingId === "string" ? p.endingId : null,
      simTick: typeof p.simTick === "number" ? p.simTick : 0,
      savedAt: typeof p.savedAt === "string" ? p.savedAt : "",
    };
  } catch {
    return null;
  }
}

export function writeSave(data) {
  try {
    window.localStorage.setItem(
      SAVE_KEY,
      JSON.stringify({
        version: SAVE_VERSION,
        x: Number(data.x.toFixed(2)),
        z: Number(data.z.toFixed(2)),
        yaw: Number((data.yaw || 0).toFixed(3)),
        briefingRead: Boolean(data.briefingRead),
        completedMissions: Array.isArray(data.completedMissions) ? data.completedMissions : [],
        endingId: data.endingId || null,
        simTick: typeof data.simTick === "number" ? data.simTick : 0,
        savedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function clearSave() {
  try {
    window.localStorage.removeItem(SAVE_KEY);
    window.localStorage.removeItem(LEGACY_SAVE_KEY);
  } catch {
    // Ignore storage errors
  }
}
