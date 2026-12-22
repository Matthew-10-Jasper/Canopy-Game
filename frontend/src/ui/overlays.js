import { LOCATIONS_LIST, QUALITY_PRESETS, RIVER_BRIDGE, ROADS } from "../world/config.js";
import { getRiverCenterX } from "../world/terrain.js";

const ZONE_FILL = {
  HEALTHY: "rgba(52, 211, 153, 0.11)",
  WARNING: "rgba(245, 158, 11, 0.34)",
  BURNING: "rgba(239, 68, 68, 0.56)",
  BURNED: "rgba(38, 34, 32, 0.72)",
};

const ZONE_STROKE = {
  HEALTHY: "rgba(148, 163, 184, 0.14)",
  WARNING: "rgba(245, 158, 11, 0.65)",
  BURNING: "rgba(254, 202, 202, 0.85)",
  BURNED: "rgba(120, 113, 108, 0.5)",
};

const INDICATOR_LABELS = {
  human_safety: "Human Safety",
  wildlife_protection: "Wildlife Protection",
  forest_conservation: "Forest Conservation",
  team_readiness: "Team Readiness",
  emergency_resources: "Emergency Resources",
  community_confidence: "Community Confidence",
};

const AI_QUICK_QUESTIONS = [
  "What is the current wildfire situation?",
  "Which location is under the greatest threat?",
  "What missions are still incomplete?",
  "Which emergency teams are available?",
  "What resources are running low?",
  "What should I prioritise next?",
];

export function createOverlays({
  settings,
  onSettingsChange,
  onCloseAny,
  simActions,
  emergencyActions,
  onRestartAll,
  onResetSave,
}) {
  const host = document.createElement("div");
  host.id = "modal-host";
  host.className = "modal-host hidden";
  host.innerHTML = `<div id="modal-card" class="modal-card" role="dialog" aria-modal="true"></div>`;

  const card = host.querySelector("#modal-card");
  let isOpen = false;
  let activeModal = null;
  let activeTab = "missions";
  let lastBriefing = null;
  let lastSim = null;
  let lastEmergency = null;
  let lastConsequences = null;
  let lastPlayerPos = { x: 0, z: 0 };
  let aiChatHistory = [];
  let aiBusy = false;

  function close() {
    isOpen = false;
    activeModal = null;
    host.classList.add("hidden");
    card.innerHTML = "";
    onCloseAny?.();
  }

  host.addEventListener("click", (e) => {
    if (e.target === host) close();
  });

  function renderHeader(eyebrow, title) {
    return `
      <div class="modal-head">
        <div>
          <p class="modal-eyebrow">${eyebrow}</p>
          <h2>${title}</h2>
        </div>
        <button type="button" class="modal-close" data-close aria-label="Close">&times;</button>
      </div>
    `;
  }

  function bindClose() {
    card.querySelectorAll("[data-close]").forEach((b) => b.addEventListener("click", close));
  }

  function renderSimControlsBar(sim) {
    if (!sim) return "";
    return `
      <div class="sim-controls-bar">
        <button type="button" class="ctrl-btn ${sim.paused ? "active-amber" : ""}" data-sim="toggle-pause">
          ${sim.paused ? "Resume" : "Pause"}
        </button>
        <button type="button" class="ctrl-btn ${sim.speed === 1 ? "active" : ""}" data-sim="speed-1">1&times;</button>
        <button type="button" class="ctrl-btn ${sim.speed === 2 ? "active" : ""}" data-sim="speed-2">2&times;</button>
        <button type="button" class="ctrl-btn ${sim.speed === 4 ? "active" : ""}" data-sim="speed-4">4&times;</button>
        <button type="button" class="ctrl-btn" data-sim="step">+1 Tick</button>
        <button type="button" class="ctrl-btn danger" data-sim="reset">Reset Sim</button>
        <button type="button" class="ctrl-btn end-btn" data-sim="ending">Conclude &amp; Report</button>
      </div>
    `;
  }

  function bindSimControls() {
    card.querySelectorAll("[data-sim]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const act = btn.dataset.sim;
        if (act === "toggle-pause") simActions?.onTogglePause?.();
        else if (act === "speed-1") simActions?.onSetSpeed?.(1);
        else if (act === "speed-2") simActions?.onSetSpeed?.(2);
        else if (act === "speed-4") simActions?.onSetSpeed?.(4);
        else if (act === "step") simActions?.onStep?.();
        else if (act === "reset") simActions?.onReset?.();
        else if (act === "ending") emergencyActions?.onEvaluateEnding?.();
      });
    });
  }

  function renderMissionsTab() {
    const em = lastEmergency;
    if (!em) return `<p class="modal-body">Emergency management state loading...</p>`;
    const availTeams = em.teams.filter((t) => t.status === "AVAILABLE");

    return `
      <div class="missions-list">
        ${em.missions
          .map((m) => {
            const costTxt = Object.entries(m.resource_cost)
              .map(([k, v]) => `${em.resource_labels[k] || k}: ${v}`)
              .join(" · ");
            const assigned = em.teams.find((t) => t.id === m.assigned_team_id);
            const activeObj = m.objectives.find((o) => !o.done)?.label || "All objectives completed.";
            const canAssign = m.status === "AVAILABLE" || m.status === "IN_PROGRESS";
            const options = availTeams
              .map((t) => `<option value="${t.id}">${t.name} (${t.category})</option>`)
              .join("");

            return `
              <div class="mission-card st-${m.status.toLowerCase()}">
                <div class="mission-head">
                  <div>
                    <strong>${m.title}</strong>
                    <span class="mission-loc">${m.location_name}</span>
                  </div>
                  <div class="mission-badges">
                    <span class="urg-badge urg-${m.urgency.toLowerCase()}">${m.urgency}</span>
                    <span class="state-chip st-${m.status === "COMPLETED" ? "healthy" : m.status === "FAILED" ? "burning" : m.status === "IN_PROGRESS" ? "warning" : "burned"}">${m.status.replace("_", " ")}</span>
                  </div>
                </div>
                <p class="mission-desc">${m.description}</p>
                <div class="mission-obj">Next: <strong>${activeObj}</strong> &middot; Cost: <span>${costTxt}</span></div>
                ${
                  canAssign
                    ? `
                  <div class="mission-team-row">
                    <span class="team-assigned-lbl">${assigned ? `Assigned: <strong>${assigned.name}</strong>` : `Rec: ${m.recommended_category}`}</span>
                    ${
                      availTeams.length
                        ? `<div class="assign-wrap">
                            <select class="team-select" data-mission="${m.id}">
                              <option value="">Assign team...</option>
                              ${options}
                            </select>
                            <button type="button" class="ctrl-btn" data-assign="${m.id}">Dispatch</button>
                          </div>`
                        : `<span class="mission-loc">No free teams</span>`
                    }
                  </div>`
                    : `<p class="mission-summary">${m.consequence_summary || ""}</p>`
                }
              </div>`;
          })
          .join("")}
      </div>
      <p class="modal-footnote">Move to the glowing 3D mission beacons inside Everwild Reserve and press <strong>E</strong> to complete physical rescue &amp; delivery steps.</p>
    `;
  }

  function renderTeamsResourcesTab() {
    const em = lastEmergency;
    if (!em) return `<p class="modal-body">Loading reserve teams...</p>`;

    const resRows = Object.entries(em.resources)
      .map(([k, val]) => {
        const max = em.max_resources[k] || 6;
        const pct = Math.round((val / max) * 100);
        return `
          <div class="cc-stat">
            <span>${em.resource_labels[k] || k}</span>
            <strong>${val} / ${max}</strong>
            <div class="mini-bar"><i style="width:${pct}%;background:${val <= 2 ? "#F43F5E" : "#2DD4BF"};"></i></div>
          </div>`;
      })
      .join("");

    const teamRows = em.teams
      .map(
        (t) => `
        <div class="loc-status-row">
          <div>
            <strong>${t.name}</strong>
            <div class="legend-coords">${t.category} &middot; ${t.location} &middot; Ready ${t.readiness}%</div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="state-chip ${t.status === "AVAILABLE" ? "st-healthy" : "st-warning"}">${t.status}</span>
            ${t.status === "ASSIGNED" ? `<button type="button" class="ctrl-btn" data-release="${t.id}">Release</button>` : ""}
          </div>
        </div>`
      )
      .join("");

    const ev = em.evacuation;
    const wl = em.wildlife;
    return `
      <div class="cc-grid two-col">${resRows}</div>
      <div class="cc-loc-grid" style="margin-top:12px;">
        <div class="cc-stat">
          <span>Pinewood Evacuation (${ev.threat_level})</span>
          <strong>${ev.evacuated_residents} / ${ev.total_residents} Safe</strong>
          <div class="legend-coords">Road: ${ev.road_status}</div>
        </div>
        <div class="cc-stat">
          <span>Wildlife Protection</span>
          <strong>${wl.protected_wildlife} / ${wl.total_needing_help} Guided</strong>
          <div class="legend-coords">Habitat dmg: ${wl.habitat_damage_pct}%</div>
        </div>
      </div>
      <div class="teams-scroll">${teamRows}</div>
    `;
  }

  function renderWeatherImpactTab() {
    const sim = lastSim;
    const cons = lastConsequences;
    if (!sim) return `<p class="modal-body">Simulation offline.</p>`;
    const w = sim.weather;
    const imp = sim.impact;

    const indHtml = cons
      ? Object.entries(cons.indicators)
          .map(
            ([k, v]) => `
            <div class="cc-stat">
              <span>${INDICATOR_LABELS[k] || k}</span>
              <strong>${v} / 100</strong>
              <div class="mini-bar"><i style="width:${v}%;background:${v >= 70 ? "#34D399" : v >= 45 ? "#F59E0B" : "#F43F5E"};"></i></div>
            </div>`
          )
          .join("")
      : "";

    return `
      <div class="cc-grid">
        <div class="cc-stat"><span>Weather</span><strong>${w.temperature_c}&deg;C · ${w.humidity_pct}%</strong></div>
        <div class="cc-stat"><span>Wind</span><strong>${w.wind_cardinal} ${w.wind_speed_kmh} km/h</strong></div>
        <div class="cc-stat"><span>Rain / Risk</span><strong>${w.rainfall_mm}mm · ${w.risk_level}</strong></div>
      </div>
      <p class="legend-eyebrow" style="margin:12px 0 6px;">CONSEQUENCE INDICATORS (AVG: ${cons?.average_score ?? "--"})</p>
      <div class="cc-grid">${indHtml}</div>
      <p class="modal-body" style="margin:10px 0 0;font-size:0.8rem;">
        Affected: <strong>${imp.affected_area_ha} / ${imp.total_area_ha} ha</strong> (${imp.burning_zones} burning, ${imp.warning_zones} warning, ${imp.burned_zones} burned) &middot; Forest health: <strong>${imp.forest_condition_pct}%</strong>
      </p>
      ${renderSimControlsBar(sim)}
      <p class="modal-footnote">${sim.model_note}</p>
    `;
  }

  function renderAIAssistantTab() {
    const bubbles = aiChatHistory.length
      ? aiChatHistory
          .map(
            (m) => `
          <div class="ai-msg ${m.role}">
            <div class="ai-msg-meta">${m.role === "user" ? "Coordinator" : `HQ Assistant · ${m.source === "gemini" ? "Live AI" : "Rule-based"}`}</div>
            <p>${m.text}</p>
          </div>`
          )
          .join("")
      : `<p class="modal-body" style="color:var(--muted);font-style:italic;">Ask about wildfire conditions, threatened locations, incomplete missions, team availability, resources, or priorities.</p>`;

    const chips = AI_QUICK_QUESTIONS.map(
      (q) => `<button type="button" class="ctrl-btn ai-chip" data-aiq="${q}" ${aiBusy ? "disabled" : ""}>${q}</button>`
    ).join("");

    return `
      <div class="ai-log" id="ai-log">${bubbles}${aiBusy ? `<div class="ai-msg assistant"><p><em>Analyzing live Everwild Reserve telemetry...</em></p></div>` : ""}</div>
      <div class="ai-chips">${chips}</div>
      <form id="ai-form" class="ai-form" autocomplete="off">
        <input id="ai-input" type="text" maxlength="300" placeholder="Ask HQ Intelligence..." ${aiBusy ? "disabled" : ""} />
        <button type="submit" class="menu-btn primary compact" ${aiBusy ? "disabled" : ""}>Ask</button>
      </form>
    `;
  }

  function renderReportsTab() {
    const reports = lastSim?.reports || [];
    const decs = lastConsequences?.decision_log || [];
    return `
      <div class="reports-scroll">
        ${[...reports]
          .reverse()
          .map(
            (r) => `
          <div class="report-item sev-${(r.severity || "INFO").toLowerCase()}">
            <div class="report-head">
              <span class="sev-badge sev-${(r.severity || "INFO").toLowerCase()}">${r.severity}</span>
              <span class="report-time">${r.sim_time}</span>
            </div>
            <p>${r.message}</p>
          </div>`
          )
          .join("")}
        ${[...decs]
          .reverse()
          .map(
            (d) => `
          <div class="report-item sev-info">
            <div class="report-head">
              <span class="sev-badge sev-info">OUTCOME</span>
              <span class="report-time">${d.sim_time}</span>
            </div>
            <p>${d.reason}</p>
          </div>`
          )
          .join("")}
      </div>
      ${renderSimControlsBar(lastSim)}
    `;
  }

  function renderCommandCentre() {
    const mc = lastEmergency?.mission_counts;
    let body = "";
    if (activeTab === "missions") body = renderMissionsTab();
    else if (activeTab === "teams") body = renderTeamsResourcesTab();
    else if (activeTab === "weather") body = renderWeatherImpactTab();
    else if (activeTab === "ai") body = renderAIAssistantTab();
    else if (activeTab === "reports") body = renderReportsTab();

    card.className = "modal-card cc-card";
    card.innerHTML = `
      ${renderHeader("RANGER HQ · COMMAND CENTRE", `Emergency Operations${mc ? ` (${mc.completed}/${mc.total} Complete)` : ""}`)}
      <div class="cc-tabs" role="tablist">
        <button type="button" class="cc-tab ${activeTab === "missions" ? "active" : ""}" data-tab="missions">Missions</button>
        <button type="button" class="cc-tab ${activeTab === "teams" ? "active" : ""}" data-tab="teams">Teams &amp; Gear</button>
        <button type="button" class="cc-tab ${activeTab === "weather" ? "active" : ""}" data-tab="weather">Impact &amp; Sim</button>
        <button type="button" class="cc-tab ${activeTab === "ai" ? "active" : ""}" data-tab="ai">HQ Intel (AI)</button>
        <button type="button" class="cc-tab ${activeTab === "reports" ? "active" : ""}" data-tab="reports">Reports</button>
      </div>
      <div class="cc-tab-body">${body}</div>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Return to World</button>
      </div>
    `;

    card.querySelectorAll("[data-tab]").forEach((t) => {
      t.addEventListener("click", () => {
        activeTab = t.dataset.tab;
        renderCommandCentre();
      });
    });

    card.querySelectorAll("[data-assign]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mid = btn.dataset.assign;
        const sel = card.querySelector(`.team-select[data-mission="${mid}"]`);
        if (sel && sel.value) emergencyActions?.onAssignTeam?.(sel.value, mid);
      });
    });

    card.querySelectorAll("[data-release]").forEach((btn) => {
      btn.addEventListener("click", () => emergencyActions?.onReleaseTeam?.(btn.dataset.release));
    });

    card.querySelectorAll("[data-aiq]").forEach((chip) => {
      chip.addEventListener("click", () => askQuestion(chip.dataset.aiq));
    });

    const aiForm = card.querySelector("#ai-form");
    if (aiForm) {
      aiForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const inp = card.querySelector("#ai-input");
        if (inp && inp.value.trim()) askQuestion(inp.value.trim());
      });
    }

    const aiLog = card.querySelector("#ai-log");
    if (aiLog) aiLog.scrollTop = aiLog.scrollHeight;

    bindSimControls();
    bindClose();
  }

  async function askQuestion(q) {
    if (aiBusy) return;
    aiBusy = true;
    aiChatHistory.push({ role: "user", text: q });
    renderCommandCentre();
    try {
      const res = await emergencyActions?.onAskAI?.(q);
      if (res) {
        aiChatHistory.push({ role: "assistant", text: res.answer, source: res.source });
      }
    } catch {
      aiChatHistory.push({ role: "assistant", text: "HQ intelligence is temporarily unavailable.", source: "fallback" });
    } finally {
      aiBusy = false;
      if (isOpen && activeModal === "command" && activeTab === "ai") renderCommandCentre();
    }
  }

  function openBriefing(briefing, simSnapshot = null, initialTab = "missions") {
    isOpen = true;
    activeModal = "command";
    lastBriefing = briefing || lastBriefing;
    if (simSnapshot) lastSim = simSnapshot;
    activeTab = initialTab;
    renderCommandCentre();
    host.classList.remove("hidden");
  }

  function openReports(simSnapshot) {
    openBriefing(lastBriefing, simSnapshot, "reports");
  }

  function openStationInfo(title, body) {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE · STATION", title)}
      <p class="modal-body">${body}</p>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Done</button>
      </div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  function renderRegionalMapSvg(playerX, playerZ, sim, em) {
    const project = (val) => ((val + 145) / 290) * 420;
    const zonesSvg = (sim?.zones || [])
      .map((z) => {
        const x = project(z.center_x - z.half_size);
        const y = project(z.center_z - z.half_size);
        const w = project(z.center_x + z.half_size) - x;
        const originMark = z.is_origin
          ? `<text x="${project(z.center_x)}" y="${project(z.center_z) + 4}" text-anchor="middle" fill="#FEF08A" font-size="12" font-weight="900">★</text>`
          : "";
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" fill="${ZONE_FILL[z.state] || ZONE_FILL.HEALTHY}" stroke="${ZONE_STROKE[z.state] || ZONE_STROKE.HEALTHY}" stroke-width="1" />${originMark}`;
      })
      .join("");

    const creekPts = [];
    for (let z = -135; z <= 145; z += 14) {
      creekPts.push(`${project(getRiverCenterX(z)).toFixed(1)},${project(z).toFixed(1)}`);
    }
    const riverSvg = `<polyline points="${creekPts.join(" ")}" fill="none" stroke="#38BDF8" stroke-width="6" stroke-linecap="round" opacity="0.6" />`;
    const bridgeSvg = `<rect x="${project(RIVER_BRIDGE.x) - 6}" y="${project(RIVER_BRIDGE.z) - 3}" width="12" height="6" rx="1" fill="#D9B382" transform="rotate(32 ${project(RIVER_BRIDGE.x)} ${project(RIVER_BRIDGE.z)})" />`;

    const hazSet = new Set(sim?.impact?.hazardous_routes || []);
    const roadPaths = ROADS.map((road) => {
      const d = road.points
        .map(([x, z], i) => `${i === 0 ? "M" : "L"} ${project(x).toFixed(1)} ${project(z).toFixed(1)}`)
        .join(" ");
      const isHaz = hazSet.has(road.id);
      return `<path d="${d}" fill="none" stroke="${isHaz ? "#F43F5E" : "#C8A984"}" stroke-width="${isHaz ? 3.8 : 2.6}" stroke-dasharray="${isHaz ? "5 3" : "6 4"}" opacity="0.88" />`;
    }).join("");

    // Active mission objective pins
    const missionPins = (em?.missions || [])
      .filter((m) => m.status === "AVAILABLE" || m.status === "IN_PROGRESS")
      .map((m) => {
        const pt = m.status === "IN_PROGRESS" ? m.destination : m.target;
        const cx = project(pt.x);
        const cy = project(pt.z);
        return `<rect x="${cx - 4.5}" y="${cy - 4.5}" width="9" height="9" transform="rotate(45 ${cx} ${cy})" fill="${m.status === "IN_PROGRESS" ? "#2DD4BF" : "#FDE047"}" stroke="#0B1419" stroke-width="1.2" />`;
      })
      .join("");

    const markers = LOCATIONS_LIST.map((loc) => {
      const cx = project(loc.x);
      const cy = project(loc.z);
      const st = sim?.impact?.location_status?.[loc.id]?.state || "HEALTHY";
      return `
        <g>
          <circle cx="${cx}" cy="${cy}" r="5.5" fill="${loc.color}" stroke="#0B1419" stroke-width="1.5" />
          <text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="#F8FAFC" font-size="10.5" font-weight="700" paint-order="stroke" stroke="#0B1419" stroke-width="3">${loc.name}</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="${st === "BURNING" ? "#FCA5A5" : st === "WARNING" ? "#FDE68A" : "#CBD5E1"}" font-size="8.5" font-weight="700">${st}</text>
        </g>`;
    }).join("");

    const windDeg = sim?.weather?.wind_direction_deg ?? 65;
    const windText = sim?.weather ? `${sim.weather.wind_cardinal} ${sim.weather.wind_speed_kmh} km/h` : "W —";
    const px = project(playerX);
    const pz = project(playerZ);

    return `
      <svg viewBox="0 0 420 420" class="reserve-map-svg" aria-label="Everwild Reserve Map">
        <rect width="420" height="420" rx="12" fill="#0F1F24" />
        ${zonesSvg}
        ${riverSvg}
        ${bridgeSvg}
        ${roadPaths}
        ${missionPins}
        ${markers}
        <g>
          <circle cx="${px}" cy="${pz}" r="8.5" fill="#F59E0B" fill-opacity="0.3" />
          <circle cx="${px}" cy="${pz}" r="4.2" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2" />
        </g>
        <g transform="translate(382, 42)">
          <circle r="24" fill="rgba(11,20,25,0.82)" stroke="rgba(45,212,191,0.5)" stroke-width="1.2" />
          <g transform="rotate(${windDeg})">
            <path d="M0 -15 L5 6 L0 2 L-5 6 Z" fill="#2DD4BF" />
          </g>
          <text y="34" text-anchor="middle" fill="#2DD4BF" font-size="8.5" font-weight="700">WIND ${windText}</text>
        </g>
      </svg>
    `;
  }

  function renderRegionalMap() {
    card.className = "modal-card map-card";
    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE · LIVE OPERATIONS MAP", "Regional Fire & Mission Map")}
      <div class="map-layout">
        <div class="map-svg-wrap">
          ${renderRegionalMapSvg(lastPlayerPos.x, lastPlayerPos.z, lastSim, lastEmergency)}
        </div>
        <div class="map-legend">
          <p class="legend-eyebrow">MAP LEGEND</p>
          <div class="legend-swatches">
            <span><i style="background:#34D399;"></i>Healthy</span>
            <span><i style="background:#F59E0B;"></i>Warning</span>
            <span><i style="background:#EF4444;"></i>Burning</span>
            <span><i style="background:#44403C;"></i>Burned</span>
            <span><i style="background:#FDE047;"></i>Mission Target</span>
            <span><i style="background:#2DD4BF;"></i>Safe Drop-Off</span>
          </div>
          ${LOCATIONS_LIST.map(
            (loc) => `
              <div class="legend-row" style="margin-top:8px;">
                <span class="legend-dot" style="background:${loc.color};"></span>
                <div>
                  <strong>${loc.name}</strong>
                  <div class="legend-coords">(${loc.x}, ${loc.z}) &middot; ${lastSim?.impact?.location_status?.[loc.id]?.state || loc.status}</div>
                </div>
              </div>`
          ).join("")}
          <div class="legend-player">
            <span>Coordinator:</span>
            <strong>(${lastPlayerPos.x.toFixed(1)}, ${lastPlayerPos.z.toFixed(1)})</strong>
          </div>
          ${renderSimControlsBar(lastSim)}
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Close Map [M]</button>
      </div>
    `;
    bindSimControls();
    bindClose();
  }

  function openRegionalMap(playerX, playerZ, simSnapshot = null) {
    isOpen = true;
    activeModal = "map";
    lastPlayerPos = { x: playerX, z: playerZ };
    if (simSnapshot) lastSim = simSnapshot;
    renderRegionalMap();
    host.classList.remove("hidden");
  }

  function openEndingReport(report) {
    isOpen = true;
    activeModal = "ending";
    const scoresHtml = Object.entries(report.scores || {})
      .map(
        ([k, v]) => `
        <div class="cc-stat">
          <span>${INDICATOR_LABELS[k] || k}</span>
          <strong>${v}/100</strong>
          <div class="mini-bar"><i style="width:${v}%;background:${v >= 70 ? "#34D399" : v >= 45 ? "#F59E0B" : "#F43F5E"};"></i></div>
        </div>`
      )
      .join("");
    const doneHtml = (report.missions_completed || []).map((m) => `<li><strong>${m.title}</strong> — ${m.summary}</li>`).join("") || "<li>None completed</li>";
    const incHtml = (report.missions_incomplete || []).map((m) => `<li>${m.title} (${m.status})</li>`).join("") || "<li>All completed!</li>";
    const env = report.environmental_consequences || {};

    card.className = `modal-card ending-modal tone-${report.tone || "mixed"}`;
    card.innerHTML = `
      ${renderHeader("END-OF-GAME REPORT · EVERWILD RESERVE", report.ending_title)}
      <p class="modal-body" style="font-size:0.96rem;">${report.narrative}</p>
      <div class="cc-grid">${scoresHtml}</div>
      <div class="cc-loc-grid" style="margin-top:12px;">
        <div class="briefing-box"><h3>Missions Completed (${report.missions_completed.length})</h3><ul>${doneHtml}</ul></div>
        <div class="briefing-box"><h3>Incomplete / Failed (${report.missions_incomplete.length})</h3><ul>${incHtml}</ul></div>
      </div>
      <p class="modal-footnote" style="margin-top:12px;">
        Environmental Impact: ${env.affected_area_ha}/${env.total_area_ha} ha affected &middot; Forest health ${env.forest_condition_pct}% &middot; Evacuated ${env.evacuated_residents}/24 &middot; Wildlife protected ${env.protected_wildlife}/12 &middot; Overall Avg: <strong>${report.average_score}/100</strong>
      </p>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" id="btn-restart-ending">Start New Operation</button>
      </div>
    `;
    card.querySelector("#btn-restart-ending").addEventListener("click", () => {
      close();
      onRestartAll?.();
    });
    host.classList.remove("hidden");
  }

  function refreshSimulation(simSnapshot) {
    lastSim = simSnapshot;
    if (!isOpen) return;
    if (activeModal === "command") renderCommandCentre();
    else if (activeModal === "map") renderRegionalMap();
  }

  function refreshEmergency(emSnapshot, consSnapshot) {
    lastEmergency = emSnapshot;
    lastConsequences = consSnapshot;
    if (!isOpen) return;
    if (activeModal === "command") renderCommandCentre();
    else if (activeModal === "map") renderRegionalMap();
  }

  function openSettings() {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    const qualityOpts = Object.entries(QUALITY_PRESETS)
      .map(([k, v]) => `<option value="${k}" ${settings.quality === k ? "selected" : ""}>${v.label}</option>`)
      .join("");
    card.innerHTML = `
      ${renderHeader("PREFERENCES & ACCESSIBILITY", "Settings")}
      <div class="settings-form">
        <label class="setting-row"><span>Graphics Quality</span><select id="set-quality">${qualityOpts}</select></label>
        <label class="setting-row"><span>Mouse Sensitivity (<strong id="sens-val">${settings.sensitivity.toFixed(1)}</strong>)</span><input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" value="${settings.sensitivity}" /></label>
        <label class="setting-row checkbox-row"><span>Invert Vertical Camera Look</span><input id="set-invert" type="checkbox" ${settings.invertY ? "checked" : ""} /></label>
        <label class="setting-row"><span>Master Volume (<strong id="vol-m-val">${Math.round((settings.masterVolume ?? 0.7) * 100)}%</strong>)</span><input id="set-vol-master" type="range" min="0" max="1" step="0.05" value="${settings.masterVolume ?? 0.7}" /></label>
        <label class="setting-row"><span>Ambience &amp; Music (<strong id="vol-mu-val">${Math.round((settings.musicVolume ?? 0.55) * 100)}%</strong>)</span><input id="set-vol-music" type="range" min="0" max="1" step="0.05" value="${settings.musicVolume ?? 0.55}" /></label>
        <label class="setting-row"><span>Effects (SFX) (<strong id="vol-s-val">${Math.round((settings.sfxVolume ?? 0.75) * 100)}%</strong>)</span><input id="set-vol-sfx" type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume ?? 0.75}" /></label>
        <label class="setting-row checkbox-row"><span>Mute All Audio</span><input id="set-muted" type="checkbox" ${settings.muted ? "checked" : ""} /></label>
        <label class="setting-row checkbox-row"><span>Show Performance FPS Counter</span><input id="set-fps" type="checkbox" ${settings.showFps ? "checked" : ""} /></label>
      </div>
      <div class="modal-actions" style="justify-content:space-between;">
        <button type="button" class="ctrl-btn danger" id="btn-reset-save">Reset Saved Progress</button>
        <button type="button" class="menu-btn primary compact" data-close>Save &amp; Close</button>
      </div>
    `;
    card.querySelector("#set-quality").addEventListener("change", (e) => onSettingsChange({ quality: e.target.value }));
    card.querySelector("#set-sens").addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      card.querySelector("#sens-val").textContent = val.toFixed(1);
      onSettingsChange({ sensitivity: val });
    });
    card.querySelector("#set-invert").addEventListener("change", (e) => onSettingsChange({ invertY: e.target.checked }));
    card.querySelector("#set-vol-master").addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      card.querySelector("#vol-m-val").textContent = `${Math.round(val * 100)}%`;
      onSettingsChange({ masterVolume: val });
    });
    card.querySelector("#set-vol-music").addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      card.querySelector("#vol-mu-val").textContent = `${Math.round(val * 100)}%`;
      onSettingsChange({ musicVolume: val });
    });
    card.querySelector("#set-vol-sfx").addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      card.querySelector("#vol-s-val").textContent = `${Math.round(val * 100)}%`;
      onSettingsChange({ sfxVolume: val });
    });
    card.querySelector("#set-muted").addEventListener("change", (e) => onSettingsChange({ muted: e.target.checked }));
    card.querySelector("#set-fps").addEventListener("change", (e) => onSettingsChange({ showFps: e.target.checked }));

    const resetBtn = card.querySelector("#btn-reset-save");
    let armed = false;
    resetBtn.addEventListener("click", () => {
      if (!armed) {
        armed = true;
        resetBtn.textContent = "Confirm Clear Save?";
        setTimeout(() => { armed = false; resetBtn.textContent = "Reset Saved Progress"; }, 3500);
        return;
      }
      onResetSave?.();
      resetBtn.textContent = "Save Cleared ✓";
      resetBtn.disabled = true;
    });
    bindClose();
    host.classList.remove("hidden");
  }

  function openCredits() {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("v1.0 RELEASE", "Credits")}
      <p class="modal-body"><strong>The Last Canopy</strong> — Complete Phases 1–6<br/>A third-person 3D wildfire disaster-management adventure built around Everwild Reserve.</p>
      <div class="briefing-box">
        <ul>
          <li>3D Engine: Three.js (ES Modules) + Vite</li>
          <li>Backend &amp; Simulation: Python FastAPI, Pydantic (deterministic zone wildfire &amp; consequence engine)</li>
          <li>Audio: Original procedural Web Audio API soundscape (zero external URLs)</li>
          <li>AI Intelligence: Optional Google Gemini API with factual rule-based fallback</li>
        </ul>
      </div>
      <div class="modal-actions"><button type="button" class="menu-btn primary compact" data-close>Back</button></div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  function openPause({ onResume, onMap, onBriefing, onSettings, onMainMenu }) {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE", "Paused")}
      <div class="pause-actions">
        <button type="button" class="menu-btn primary compact" data-p="resume">Resume Operation</button>
        <button type="button" class="menu-btn compact" data-p="map">Regional Fire Map [M]</button>
        <button type="button" class="menu-btn compact" data-p="briefing">Command Centre [B]</button>
        <button type="button" class="menu-btn compact" data-p="settings">Settings</button>
        <button type="button" class="menu-btn subtle compact" data-p="menu">Return to Main Menu</button>
      </div>
    `;
    card.querySelector('[data-p="resume"]').addEventListener("click", () => { close(); onResume?.(); });
    card.querySelector('[data-p="map"]').addEventListener("click", onMap);
    card.querySelector('[data-p="briefing"]').addEventListener("click", onBriefing);
    card.querySelector('[data-p="settings"]').addEventListener("click", onSettings);
    card.querySelector('[data-p="menu"]').addEventListener("click", () => { close(); onMainMenu?.(); });
    bindClose();
    host.classList.remove("hidden");
  }

  function openExit() {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("SESSION", "Exit The Last Canopy")}
      <p class="modal-body">Your latest patrol coordinates are saved locally — you may safely close this tab anytime.</p>
      <div class="modal-actions"><button type="button" class="menu-btn primary compact" data-close>Return to Menu</button></div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  return {
    el: host,
    isOpen: () => isOpen,
    close,
    refreshSimulation,
    refreshEmergency,
    openBriefing,
    openReports,
    openStationInfo,
    openRegionalMap,
    openEndingReport,
    openSettings,
    openCredits,
    openPause,
    openExit,
  };
}
