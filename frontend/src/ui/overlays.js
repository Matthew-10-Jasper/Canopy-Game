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

/**
 * Reusable in-game modal system:
 *  - Command Centre (tabs: Briefing, Wildfire & Weather, Impact, Emergency Reports + Sim Controls)
 *  - Interactive Regional Reserve Map (6x6 sim zones, wind arrow, origin, hazardous routes, creek & bridge)
 *  - Station Inspection info card
 *  - Pause, Settings, Credits & Exit screens
 */
export function createOverlays({ settings, onSettingsChange, onCloseAny, simActions }) {
  const host = document.createElement("div");
  host.id = "modal-host";
  host.className = "modal-host hidden";
  host.innerHTML = `<div id="modal-card" class="modal-card" role="dialog" aria-modal="true"></div>`;

  const card = host.querySelector("#modal-card");
  let isOpen = false;
  let activeModal = null; // null | "command" | "map" | "reports" | "other"
  let activeTab = "briefing";
  let lastBriefing = null;
  let lastSim = null;
  let lastPlayerPos = { x: 0, z: 0 };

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
        <button type="button" class="ctrl-btn danger" data-sim="reset">Reset</button>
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
      });
    });
  }

  function renderReportsList(reports) {
    if (!reports || reports.length === 0) {
      return `<p class="modal-body" style="color:var(--muted);font-style:italic;">No emergency reports logged yet.</p>`;
    }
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
      </div>
    `;
  }

  function renderCommandCentre() {
    const briefing = lastBriefing || {};
    const sim = lastSim;
    const w = sim?.weather || {};
    const imp = sim?.impact || {};

    let tabBody = "";
    if (activeTab === "briefing") {
      const objs = (briefing.objectives || []).map((o) => `<li>${o}</li>`).join("");
      tabBody = `
        <p class="modal-sender">From: <strong>${briefing.sender || "Regional Forestry Directorate"}</strong> &middot; ${sim?.sim_time || briefing.date_label || ""}</p>
        <p class="modal-body">${briefing.summary || "Monitoring Everwild Reserve baseline wildfire simulation."}</p>
        <div class="briefing-box">
          <h3>Phase 3 Monitoring Objectives</h3>
          <ul>${objs}</ul>
        </div>
        <p class="modal-footnote">${sim?.model_note || briefing.note || ""}</p>
      `;
    } else if (activeTab === "weather" && sim) {
      tabBody = `
        <div class="cc-grid">
          <div class="cc-stat"><span>Temperature</span><strong>${w.temperature_c}&deg;C</strong></div>
          <div class="cc-stat"><span>Humidity</span><strong>${w.humidity_pct}%</strong></div>
          <div class="cc-stat"><span>Wind</span><strong>${w.wind_cardinal} ${w.wind_speed_kmh} km/h</strong></div>
          <div class="cc-stat"><span>Rainfall</span><strong>${w.rainfall_mm} mm/h</strong></div>
          <div class="cc-stat"><span>Dryness</span><strong>${Math.round((w.dryness_index || 0) * 100)}%</strong></div>
          <div class="cc-stat"><span>Fire Risk</span><strong class="risk-${(w.risk_level || "LOW").toLowerCase()}">${w.risk_level}</strong></div>
        </div>
        <p class="modal-body" style="margin-top:12px;">Condition: <strong>${w.condition}</strong> &middot; Sim Tick #${sim.tick} (${sim.sim_time}).</p>
        ${renderSimControlsBar(sim)}
        <p class="modal-footnote">${sim.model_note}</p>
      `;
    } else if (activeTab === "impact" && sim) {
      const locRows = Object.values(imp.location_status || {})
        .map(
          (l) => `
          <div class="loc-status-row">
            <strong>${l.name}</strong>
            <span class="state-chip st-${l.state.toLowerCase()}">${l.state}</span>
          </div>`
        )
        .join("");
      const habs = (imp.habitats_at_risk || []).length
        ? imp.habitats_at_risk.join(" &middot; ")
        : "None currently threatened";
      const infra = (imp.infrastructure_at_risk || []).length
        ? imp.infrastructure_at_risk.join(" &middot; ")
        : "None currently threatened";

      tabBody = `
        <div class="cc-grid">
          <div class="cc-stat"><span>Affected Area</span><strong>${imp.affected_area_ha} / ${imp.total_area_ha} ha</strong></div>
          <div class="cc-stat"><span>Forest Health</span><strong>${imp.forest_condition_pct}%</strong></div>
          <div class="cc-stat"><span>Burning Zones</span><strong style="color:#FB7185;">${imp.burning_zones}</strong></div>
          <div class="cc-stat"><span>Warning Zones</span><strong style="color:#FBBF24;">${imp.warning_zones}</strong></div>
          <div class="cc-stat"><span>Burned Zones</span><strong>${imp.burned_zones}</strong></div>
          <div class="cc-stat"><span>Healthy Zones</span><strong style="color:#34D399;">${imp.healthy_zones}</strong></div>
        </div>
        <div class="cc-loc-grid">${locRows}</div>
        <p class="modal-body" style="margin-top:10px;font-size:0.84rem;"><strong>Habitats at Risk:</strong> ${habs}<br/><strong>Infrastructure at Risk:</strong> ${infra}</p>
        ${renderSimControlsBar(sim)}
      `;
    } else if (activeTab === "reports") {
      tabBody = `
        ${renderReportsList(sim?.reports || [])}
        ${renderSimControlsBar(sim)}
      `;
    } else {
      tabBody = `<p class="modal-body">Simulation telemetry unavailable (backend offline).</p>`;
    }

    card.className = "modal-card cc-card";
    card.innerHTML = `
      ${renderHeader("RANGER HQ · COMMAND CENTRE", "Wildfire & Reserve Telemetry")}
      <div class="cc-tabs" role="tablist">
        <button type="button" class="cc-tab ${activeTab === "briefing" ? "active" : ""}" data-tab="briefing">Briefing</button>
        <button type="button" class="cc-tab ${activeTab === "weather" ? "active" : ""}" data-tab="weather">Weather &amp; Sim</button>
        <button type="button" class="cc-tab ${activeTab === "impact" ? "active" : ""}" data-tab="impact">Impact</button>
        <button type="button" class="cc-tab ${activeTab === "reports" ? "active" : ""}" data-tab="reports">Reports (${sim?.reports?.length || 0})</button>
      </div>
      <div class="cc-tab-body">${tabBody}</div>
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
    bindSimControls();
    bindClose();
  }

  function openBriefing(briefing, simSnapshot = null, initialTab = "briefing") {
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

  function renderRegionalMapSvg(playerX, playerZ, sim) {
    // Map covers [-145, 145] -> [0, 420]
    const project = (val) => ((val + 145) / 290) * 420;

    // 6x6 simulation zone grid overlay
    const zonesSvg = (sim?.zones || [])
      .map((z) => {
        const x = project(z.center_x - z.half_size);
        const y = project(z.center_z - z.half_size);
        const w = project(z.center_x + z.half_size) - x;
        const fill = ZONE_FILL[z.state] || ZONE_FILL.HEALTHY;
        const stroke = ZONE_STROKE[z.state] || ZONE_STROKE.HEALTHY;
        const originMark = z.is_origin
          ? `<text x="${project(z.center_x)}" y="${project(z.center_z) + 4}" text-anchor="middle" fill="#FEF08A" font-size="12" font-weight="900">★</text>`
          : "";
        return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${w.toFixed(1)}" fill="${fill}" stroke="${stroke}" stroke-width="1" />${originMark}`;
      })
      .join("");

    // Winding Everwild Creek + Wooden Bridge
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

    const markers = LOCATIONS_LIST.map((loc) => {
      const cx = project(loc.x);
      const cy = project(loc.z);
      const st = sim?.impact?.location_status?.[loc.id]?.state || "HEALTHY";
      return `
        <g class="map-loc" data-loc="${loc.id}" style="cursor:pointer;">
          <circle cx="${cx}" cy="${cy}" r="5.5" fill="${loc.color}" stroke="#0B1419" stroke-width="1.5" />
          <text x="${cx}" y="${cy - 10}" text-anchor="middle" fill="#F8FAFC" font-size="10.5" font-weight="700" paint-order="stroke" stroke="#0B1419" stroke-width="3">${loc.name}</text>
          <text x="${cx}" y="${cy + 14}" text-anchor="middle" fill="${st === "BURNING" ? "#FCA5A5" : st === "WARNING" ? "#FDE68A" : "#CBD5E1"}" font-size="8.5" font-weight="700">${st}</text>
        </g>
      `;
    }).join("");

    const windDeg = sim?.weather?.wind_direction_deg ?? 65;
    const windText = sim?.weather ? `${sim.weather.wind_cardinal} ${sim.weather.wind_speed_kmh} km/h` : "W —";

    const px = project(playerX);
    const pz = project(playerZ);

    return `
      <svg viewBox="0 0 420 420" class="reserve-map-svg" aria-label="Everwild Reserve Wildfire Map">
        <rect width="420" height="420" rx="12" fill="#0F1F24" />
        ${zonesSvg}
        ${riverSvg}
        ${bridgeSvg}
        ${roadPaths}
        ${markers}
        <!-- Live player marker -->
        <g>
          <circle cx="${px}" cy="${pz}" r="8.5" fill="#F59E0B" fill-opacity="0.3" />
          <circle cx="${px}" cy="${pz}" r="4.2" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2" />
        </g>
        <!-- Wind Direction Compass -->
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
    const sim = lastSim;
    const imp = sim?.impact;
    card.className = "modal-card map-card";
    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE · LIVE SIMULATION MAP", "Regional Fire & Terrain Map")}
      <div class="map-layout">
        <div class="map-svg-wrap">
          ${renderRegionalMapSvg(lastPlayerPos.x, lastPlayerPos.z, sim)}
        </div>
        <div class="map-legend" id="map-loc-detail">
          <p class="legend-eyebrow">ZONE STATES</p>
          <div class="legend-swatches">
            <span><i style="background:#34D399;"></i>Healthy</span>
            <span><i style="background:#F59E0B;"></i>Warning</span>
            <span><i style="background:#EF4444;"></i>Burning</span>
            <span><i style="background:#44403C;"></i>Burned</span>
            <span><i style="background:#F43F5E;"></i>Hazardous Trail</span>
            <span>&#9733; Origin</span>
          </div>
          ${imp ? `<p class="legend-coords" style="margin:6px 0 10px;">Affected: <strong>${imp.affected_area_ha} ha</strong> &middot; Condition: <strong>${imp.forest_condition_pct}%</strong> &middot; ${sim.sim_time}</p>` : ""}
          ${LOCATIONS_LIST.map(
            (loc) => `
              <div class="legend-row">
                <span class="legend-dot" style="background:${loc.color};"></span>
                <div>
                  <strong>${loc.name}</strong>
                  <div class="legend-coords">(${loc.x}, ${loc.z}) &middot; ${sim?.impact?.location_status?.[loc.id]?.state || loc.status}</div>
                </div>
              </div>`
          ).join("")}
          <div class="legend-player">
            <span>Coordinator:</span>
            <strong>(${lastPlayerPos.x.toFixed(1)}, ${lastPlayerPos.z.toFixed(1)})</strong>
          </div>
          ${renderSimControlsBar(sim)}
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

  function refreshSimulation(simSnapshot) {
    lastSim = simSnapshot;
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
      ${renderHeader("PREFERENCES", "Settings")}
      <div class="settings-form">
        <label class="setting-row">
          <span>Graphics Quality</span>
          <select id="set-quality">${qualityOpts}</select>
        </label>
        <label class="setting-row">
          <span>Mouse Sensitivity (<strong id="sens-val">${settings.sensitivity.toFixed(1)}</strong>)</span>
          <input id="set-sens" type="range" min="0.4" max="2.2" step="0.1" value="${settings.sensitivity}" />
        </label>
        <label class="setting-row checkbox-row">
          <span>Invert Vertical Camera Look</span>
          <input id="set-invert" type="checkbox" ${settings.invertY ? "checked" : ""} />
        </label>
      </div>
      <div class="modal-actions">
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
    bindClose();
    host.classList.remove("hidden");
  }

  function openCredits() {
    isOpen = true;
    activeModal = "other";
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("PROJECT FOUNDATION", "Credits")}
      <p class="modal-body">
        <strong>The Last Canopy</strong> — Phase 3: Wildfire &amp; Emergency Simulation<br/>
        An educational third-person 3D disaster-management adventure built around Everwild Reserve.
      </p>
      <div class="briefing-box">
        <ul>
          <li>3D Engine: Three.js (ES Modules) + Vite</li>
          <li>Backend &amp; Simulation: Python FastAPI, Pydantic (deterministic zone model)</li>
          <li>Instanced vegetation, fire &amp; smoke optimized for integrated graphics</li>
        </ul>
      </div>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Back</button>
      </div>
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
        <button type="button" class="menu-btn primary compact" data-p="resume">Resume Exploration</button>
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
      <p class="modal-body">
        Your latest patrol coordinates are saved locally — you may safely close this tab anytime.
      </p>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Return to Menu</button>
      </div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  return {
    el: host,
    isOpen: () => isOpen,
    close,
    refreshSimulation,
    openBriefing,
    openReports,
    openStationInfo,
    openRegionalMap,
    openSettings,
    openCredits,
    openPause,
    openExit,
  };
}
