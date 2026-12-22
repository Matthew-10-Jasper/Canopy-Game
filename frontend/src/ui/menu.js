/**
 * Cinematic Main Menu wired cleanly to New Game, Continue, Settings, Credits, and Exit.
 */
export function createMainMenu({ onNewGame, onContinue, onSettings, onCredits, onExit }) {
  const el = document.createElement("section");
  el.id = "main-menu";
  el.className = "menu-overlay";
  el.setAttribute("aria-label", "Main menu");

  el.innerHTML = `
    <div class="menu-backdrop-grad"></div>
    <div class="menu-panel">
      <p class="menu-eyebrow">EVERWILD RESERVE &middot; PHASES I&ndash;V</p>
      <h1 class="menu-title">THE LAST<br/>CANOPY</h1>
      <p class="menu-tagline">Wildfire Emergency Response &middot; Coordinator Foundation</p>

      <nav class="menu-buttons" aria-label="Primary">
        <button type="button" class="menu-btn primary" data-act="new">New Game</button>
        <button type="button" class="menu-btn" data-act="continue">Continue</button>
        <button type="button" class="menu-btn" data-act="settings">Settings</button>
        <button type="button" class="menu-btn" data-act="credits">Credits</button>
        <button type="button" class="menu-btn subtle" data-act="exit">Exit</button>
      </nav>
    </div>
    <div class="menu-footer-note">
      <span>Healthy Reserve Baseline</span>
      <span id="menu-backend-badge" class="status-pill offline">Backend: Checking...</span>
    </div>
  `;

  const continueBtn = el.querySelector('[data-act="continue"]');
  const backendBadge = el.querySelector("#menu-backend-badge");

  el.querySelector('[data-act="new"]').addEventListener("click", onNewGame);
  continueBtn.addEventListener("click", onContinue);
  el.querySelector('[data-act="settings"]').addEventListener("click", onSettings);
  el.querySelector('[data-act="credits"]').addEventListener("click", onCredits);
  el.querySelector('[data-act="exit"]').addEventListener("click", onExit);

  return {
    el,
    setVisible(show) {
      el.classList.toggle("hidden", !show);
    },
    setContinueEnabled(enabled) {
      continueBtn.disabled = !enabled;
      continueBtn.title = enabled ? "Resume your saved position in Everwild Reserve" : "No saved patrol yet — start a New Game";
    },
    setBackendStatus(ok, detail, phase = 2) {
      backendBadge.className = `status-pill ${ok ? "online" : "offline"}`;
      backendBadge.textContent = ok ? `API Online · Phase ${phase}` : detail || "API Offline (Local Mode)";
    },
  };
}
