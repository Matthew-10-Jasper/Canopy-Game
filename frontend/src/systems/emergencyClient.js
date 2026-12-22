/**
 * Frontend client for Phase 4 Emergency Management & Phase 5 Consequences/AI APIs.
 */
export function createEmergencyClient({ onUpdate, onToast }) {
  let state = null;
  let consequences = null;

  async function refresh() {
    try {
      const res = await fetch("/api/emergency/state");
      if (!res.ok) return null;
      const data = await res.json();
      state = data.emergency || data;
      consequences = data.consequences || consequences;
      onUpdate?.(state, consequences);
      return state;
    } catch {
      return null;
    }
  }

  async function reset() {
    try {
      const res = await fetch("/api/emergency/reset", { method: "POST" });
      if (!res.ok) return;
      const data = await res.json();
      state = data.emergency;
      consequences = data.consequences;
      onUpdate?.(state, consequences);
    } catch {}
  }

  async function interactMission(missionId, action) {
    try {
      const res = await fetch("/api/emergency/mission/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mission_id: missionId, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.(data.detail || "Unable to interact with mission.", "critical");
        return false;
      }
      state = data.state;
      consequences = data.consequences || consequences;
      onUpdate?.(state, consequences);
      onToast?.(data.message || "Mission updated.", "info");
      return true;
    } catch {
      return false;
    }
  }

  async function assignTeam(teamId, missionId) {
    try {
      const res = await fetch("/api/emergency/team/assign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ team_id: teamId, mission_id: missionId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        onToast?.(data.detail || "Could not assign team.", "warning");
        return false;
      }
      state = data.state;
      consequences = data.consequences || consequences;
      onUpdate?.(state, consequences);
      onToast?.(data.message || "Team assigned.", "info");
      return true;
    } catch {
      return false;
    }
  }

  async function releaseTeam(teamId) {
    try {
      const res = await fetch("/api/emergency/team/release", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ team_id: teamId }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) return false;
      state = data.state;
      consequences = data.consequences || consequences;
      onUpdate?.(state, consequences);
      return true;
    } catch {
      return false;
    }
  }

  async function askBriefingAI(question) {
    const res = await fetch("/api/ai/briefing", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || "Briefing assistant unavailable.");
    return data;
  }

  async function evaluateEnding() {
    const res = await fetch("/api/ending/evaluate", { method: "POST" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || "Could not evaluate ending.");
    return data;
  }

  return {
    refresh,
    reset,
    interactMission,
    assignTeam,
    releaseTeam,
    askBriefingAI,
    evaluateEnding,
    getState: () => state,
    getConsequences: () => consequences,
  };
}
