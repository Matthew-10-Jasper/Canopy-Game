/**
 * Lightweight frontend client for the Phase 3 FastAPI Wildfire Simulation API.
 * Keeps rendering decoupled from simulation math and deduplicates report notifications.
 */
export function createSimulationClient({ onStateUpdate, onNewReports }) {
  let state = null;
  const seenReportIds = new Set();
  let tickTimer = 0;
  let requestInFlight = false;

  const BASE_TICK_INTERVAL_SECONDS = 5.5;

  function applySnapshot(next) {
    if (!next) return;
    state = next;
    const fresh = [];
    for (const rep of next.reports || []) {
      if (!seenReportIds.has(rep.id)) {
        seenReportIds.add(rep.id);
        fresh.push(rep);
      }
    }
    onStateUpdate?.(state);
    if (fresh.length > 0) onNewReports?.(fresh);
  }

  async function init() {
    try {
      const res = await fetch("/api/simulation/state");
      if (!res.ok) throw new Error("sim state failed");
      applySnapshot(await res.json());
      return true;
    } catch {
      return false;
    }
  }

  async function reset(seed = 202603) {
    seenReportIds.clear();
    tickTimer = 0;
    try {
      const res = await fetch("/api/simulation/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ seed }),
      });
      if (!res.ok) throw new Error("sim start failed");
      applySnapshot(await res.json());
    } catch {
      // Keep UI functional offline
    }
  }

  async function setControl(patch) {
    try {
      const res = await fetch("/api/simulation/control", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      if (!res.ok) throw new Error("sim control failed");
      applySnapshot(await res.json());
    } catch {
      // Ignore transient network errors
    }
  }

  async function advanceTick(steps = 1) {
    if (requestInFlight) return;
    requestInFlight = true;
    try {
      const res = await fetch("/api/simulation/tick", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ steps }),
      });
      if (!res.ok) return;
      applySnapshot(await res.json());
    } catch {
      // Ignore offline hiccup
    } finally {
      requestInFlight = false;
    }
  }

  function update(dt, isPlaying) {
    if (!isPlaying || !state || state.paused) return;
    const interval = BASE_TICK_INTERVAL_SECONDS / Math.max(1, state.speed || 1);
    tickTimer += dt;
    if (tickTimer >= interval) {
      tickTimer = 0;
      advanceTick(1);
    }
  }

  return {
    init,
    reset,
    setControl,
    advanceTick,
    update,
    getState: () => state,
  };
}
