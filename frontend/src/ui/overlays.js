import { LOCATIONS_LIST, QUALITY_PRESETS, RIVER_BRIDGE, ROADS } from "../world/config.js";
import { getRiverCenterX } from "../world/terrain.js";

/**
 * Reusable in-game modal system:
 *  - Initial Coordinator Briefing (fetched from /api/briefing with fallback)
 *  - Interactive Regional Reserve Map (SVG displaying all 4 coordinates + live player marker)
 *  - Station Inspection info card
 *  - Settings modal (Quality preset, Sensitivity, Invert Y)
 *  - Credits & Exit screens
 */
export function createOverlays({ settings, onSettingsChange, onCloseAny }) {
  const host = document.createElement("div");
  host.id = "modal-host";
  host.className = "modal-host hidden";
  host.innerHTML = `<div id="modal-card" class="modal-card" role="dialog" aria-modal="true"></div>`;

  const card = host.querySelector("#modal-card");
  let isOpen = false;

  function close() {
    isOpen = false;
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

  function openBriefing(briefing) {
    isOpen = true;
    card.className = "modal-card";
    const objectives = (briefing.objectives || [])
      .map((o) => `<li>${o}</li>`)
      .join("");
    card.innerHTML = `
      ${renderHeader(`${briefing.code || "EW-BRIEF-001"} · ${briefing.date_label || "Day 1"}`, briefing.title || "Morning Readiness Briefing")}
      <p class="modal-sender">From: <strong>${briefing.sender || "Regional Forestry Directorate"}</strong></p>
      <p class="modal-body">${briefing.summary}</p>
      <div class="briefing-box">
        <h3>Phase 1 Orientation Objectives</h3>
        <ul>${objectives}</ul>
      </div>
      <p class="modal-footnote">${briefing.note || ""}</p>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Acknowledge Briefing</button>
      </div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  function openStationInfo(title, body) {
    isOpen = true;
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("RANGER HEADQUARTERS · STATION", title)}
      <p class="modal-body">${body}</p>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Done</button>
      </div>
    `;
    bindClose();
    host.classList.remove("hidden");
  }

  function openRegionalMap(playerX, playerZ) {
    isOpen = true;
    card.className = "modal-card map-card";

    // Project world [-145, 145] -> SVG [0, 420]
    const project = (val) => ((val + 145) / 290) * 420;

    // Winding Everwild Creek SVG polyline
    const creekPts = [];
    for (let z = -135; z <= 145; z += 14) {
      creekPts.push(`${project(getRiverCenterX(z)).toFixed(1)},${project(z).toFixed(1)}`);
    }
    const riverSvg = `<polyline points="${creekPts.join(" ")}" fill="none" stroke="#38BDF8" stroke-width="6.5" stroke-linecap="round" opacity="0.58" />`;
    const bridgeSvg = `<rect x="${project(RIVER_BRIDGE.x) - 6}" y="${project(RIVER_BRIDGE.z) - 3}" width="12" height="6" rx="1" fill="#D9B382" transform="rotate(32 ${project(RIVER_BRIDGE.x)} ${project(RIVER_BRIDGE.z)})" />`;

    const roadPaths = ROADS.map((road) => {
      const d = road.points
        .map(([x, z], i) => `${i === 0 ? "M" : "L"} ${project(x).toFixed(1)} ${project(z).toFixed(1)}`)
        .join(" ");
      return `<path d="${d}" fill="none" stroke="#C8A984" stroke-width="3" stroke-dasharray="6 4" opacity="0.72" />`;
    }).join("");

    const markers = LOCATIONS_LIST.map((loc) => {
      const cx = project(loc.x);
      const cy = project(loc.z);
      return `
        <g class="map-loc" data-loc="${loc.id}" style="cursor:pointer;">
          <circle cx="${cx}" cy="${cy}" r="${Math.max(12, loc.radius * 0.6)}" fill="${loc.color}" fill-opacity="0.14" stroke="${loc.color}" stroke-width="1.5" />
          <circle cx="${cx}" cy="${cy}" r="5" fill="${loc.color}" />
          <text x="${cx}" y="${cy - 12}" text-anchor="middle" fill="#F8FAFC" font-size="11" font-weight="700">${loc.name}</text>
          <text x="${cx}" y="${cy + 18}" text-anchor="middle" fill="#94A3B8" font-size="9">(${loc.x}, ${loc.z})</text>
        </g>
      `;
    }).join("");

    const px = project(playerX);
    const pz = project(playerZ);

    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE · 300m × 300m", "Regional Topographical Map")}
      <div class="map-layout">
        <div class="map-svg-wrap">
          <svg viewBox="0 0 420 420" class="reserve-map-svg" aria-label="Everwild Reserve Map">
            <rect width="420" height="420" rx="12" fill="#102126" />
            <!-- Subtle elevation contour ellipses -->
            <ellipse cx="210" cy="82" rx="92" ry="52" fill="#2A3E44" fill-opacity="0.45" stroke="#476069" stroke-width="1" />
            <ellipse cx="210" cy="82" rx="52" ry="30" fill="#465760" fill-opacity="0.48" stroke="#6E828C" stroke-width="1" />
            <circle cx="111" cy="271" r="68" fill="#1F4A39" fill-opacity="0.42" stroke="#2D6A52" stroke-width="1" />
            <circle cx="320" cy="265" r="46" fill="#2B3E52" fill-opacity="0.32" stroke="#476484" stroke-width="1" />
            <!-- Everwild Creek river + wooden bridge -->
            ${riverSvg}
            ${bridgeSvg}
            <!-- Trails & roads -->
            ${roadPaths}
            <!-- Reserve locations -->
            ${markers}
            <!-- Live player marker -->
            <g>
              <circle cx="${px}" cy="${pz}" r="9" fill="#F59E0B" fill-opacity="0.28" />
              <circle cx="${px}" cy="${pz}" r="4.5" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2" />
            </g>
            <!-- Compass N -->
            <text x="394" y="28" text-anchor="middle" fill="#2DD4BF" font-size="13" font-weight="800">N</text>
            <path d="M394 34 L390 46 L394 43 L398 46 Z" fill="#2DD4BF" />
          </svg>
        </div>
        <div class="map-legend" id="map-loc-detail">
          <p class="legend-eyebrow">CLICK A SECTOR TO INSPECT</p>
          ${LOCATIONS_LIST.map(
            (loc) => `
              <div class="legend-row">
                <span class="legend-dot" style="background:${loc.color};"></span>
                <div>
                  <strong>${loc.name}</strong>
                  <div class="legend-coords">(${loc.x}, ${loc.z}) &middot; ${loc.status}</div>
                </div>
              </div>
            `
          ).join("")}
          <div class="legend-player">
            <span>Coordinator Position:</span>
            <strong>(${playerX.toFixed(1)}, ${playerZ.toFixed(1)})</strong>
          </div>
        </div>
      </div>
      <div class="modal-actions">
        <button type="button" class="menu-btn primary compact" data-close>Close Map [M]</button>
      </div>
    `;

    card.querySelectorAll(".map-loc").forEach((g) => {
      g.addEventListener("click", () => {
        const loc = LOCATIONS_LIST.find((l) => l.id === g.dataset.loc);
        if (!loc) return;
        const detail = card.querySelector("#map-loc-detail");
        const note = detail.querySelector(".legend-selected") || document.createElement("p");
        note.className = "legend-selected";
        note.innerHTML = `<strong style="color:${loc.color}">${loc.name}:</strong> ${loc.summary}`;
        detail.appendChild(note);
      });
    });

    bindClose();
    host.classList.remove("hidden");
  }

  function openSettings() {
    isOpen = true;
    card.className = "modal-card compact-card";
    const qualityOpts = Object.entries(QUALITY_PRESETS)
      .map(
        ([k, v]) =>
          `<option value="${k}" ${settings.quality === k ? "selected" : ""}>${v.label}</option>`
      )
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
        <button type="button" class="menu-btn primary compact" data-close>Save & Close</button>
      </div>
    `;

    card.querySelector("#set-quality").addEventListener("change", (e) => {
      onSettingsChange({ quality: e.target.value });
    });
    card.querySelector("#set-sens").addEventListener("input", (e) => {
      const val = parseFloat(e.target.value);
      card.querySelector("#sens-val").textContent = val.toFixed(1);
      onSettingsChange({ sensitivity: val });
    });
    card.querySelector("#set-invert").addEventListener("change", (e) => {
      onSettingsChange({ invertY: e.target.checked });
    });

    bindClose();
    host.classList.remove("hidden");
  }

  function openCredits() {
    isOpen = true;
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("PROJECT FOUNDATION", "Credits")}
      <p class="modal-body">
        <strong>The Last Canopy</strong> — Phase 1 Foundation<br/>
        A third-person 3D disaster-management adventure built to highlight wildfire preparedness and forest stewardship inside Everwild Reserve.
      </p>
      <div class="briefing-box">
        <ul>
          <li>3D Engine: Three.js (ES Modules) + Vite</li>
          <li>Backend API: Python FastAPI &amp; Pydantic</li>
          <li>Procedural stylised terrain, architecture &amp; foliage optimized for integrated graphics</li>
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
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("EVERWILD RESERVE", "Paused")}
      <div class="pause-actions">
        <button type="button" class="menu-btn primary compact" data-p="resume">Resume Exploration</button>
        <button type="button" class="menu-btn compact" data-p="map">Regional Map [M]</button>
        <button type="button" class="menu-btn compact" data-p="briefing">Coordinator Briefing [B]</button>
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
    card.className = "modal-card compact-card";
    card.innerHTML = `
      ${renderHeader("SESSION", "Exit The Last Canopy")}
      <p class="modal-body">
        Browser security prevents web apps from closing the tab automatically. Your latest patrol coordinates are saved locally — you may safely close this tab anytime.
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
    openBriefing,
    openStationInfo,
    openRegionalMap,
    openSettings,
    openCredits,
    openPause,
    openExit,
  };
}
