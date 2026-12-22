/**
 * Subtle cinematic Location Discovery Banner shown when entering a major reserve location.
 */
export function createDiscoveryBanner() {
  const el = document.createElement("div");
  el.id = "discovery-banner";
  el.className = "discovery-banner hidden";
  el.innerHTML = `
    <p class="disc-eyebrow" id="disc-eyebrow">EVERWILD RESERVE</p>
    <h2 class="disc-title" id="disc-title">RANGER HEADQUARTERS</h2>
    <p class="disc-sub" id="disc-sub">Operational Command Plateau</p>
  `;

  const eyebrowEl = el.querySelector("#disc-eyebrow");
  const titleEl = el.querySelector("#disc-title");
  const subEl = el.querySelector("#disc-sub");
  const discovered = new Set();
  let hideTimer = null;
  let lastSectorId = null;

  function show(loc) {
    if (!loc || loc.id === "wilderness") {
      lastSectorId = "wilderness";
      return;
    }
    if (loc.id === lastSectorId) return;
    lastSectorId = loc.id;

    const firstTime = !discovered.has(loc.id);
    discovered.add(loc.id);

    eyebrowEl.textContent = firstTime ? "LOCATION DISCOVERED" : "ENTERING SECTOR";
    titleEl.textContent = loc.name.toUpperCase();
    titleEl.style.color = loc.color || "#F8FAFC";
    subEl.textContent = loc.subtitle || "";

    el.classList.remove("hidden");
    el.classList.remove("show");
    void el.offsetWidth; // trigger clean replay
    el.classList.add("show");

    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      el.classList.remove("show");
      setTimeout(() => el.classList.add("hidden"), 450);
    }, 3400);
  }

  function reset() {
    lastSectorId = null;
    discovered.clear();
    clearTimeout(hideTimer);
    el.classList.add("hidden");
  }

  return { el, notify: show, reset };
}
