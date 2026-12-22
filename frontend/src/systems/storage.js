/**
 * Lightweight localStorage persistence for Phase 1 Continue & Settings.
 */

const SAVE_KEY = "tlc_phase1_save";
const SETTINGS_KEY = "tlc_phase1_settings";

export const DEFAULT_SETTINGS = {
  quality: "balanced",
  sensitivity: 1.0,
  invertY: false,
};

export function loadSettings() {
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      quality: ["low", "balanced", "high"].includes(parsed.quality) ? parsed.quality : "balanced",
      sensitivity: typeof parsed.sensitivity === "number" ? Math.max(0.4, Math.min(2.2, parsed.sensitivity)) : 1.0,
      invertY: Boolean(parsed.invertY),
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings) {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

export function loadSave() {
  try {
    const raw = window.localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (typeof parsed.x !== "number" || typeof parsed.z !== "number") return null;
    return {
      x: parsed.x,
      z: parsed.z,
      yaw: typeof parsed.yaw === "number" ? parsed.yaw : Math.PI,
      briefingRead: Boolean(parsed.briefingRead),
      savedAt: parsed.savedAt || "",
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
        ...data,
        savedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore storage errors
  }
}
