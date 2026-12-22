/**
 * Non-intrusive scripted emergency report toast notifications (INFO / WARNING / CRITICAL).
 * Never blocks movement or camera controls.
 */
export function createAlertStack() {
  const el = document.createElement("div");
  el.id = "alert-stack";
  el.className = "alert-stack";
  el.setAttribute("aria-live", "polite");

  function push(reports) {
    if (!Array.isArray(reports) || reports.length === 0) return;
    // Show up to 2 most recent fresh alerts cleanly to avoid stacking clutter
    reports.slice(-2).forEach((rep) => {
      const card = document.createElement("div");
      const sev = (rep.severity || "INFO").toLowerCase();
      const sym = sev === "critical" ? "▲ " : sev === "warning" ? "◆ " : "● ";
      card.className = `alert-toast sev-${sev}`;
      card.innerHTML = `
        <div class="alert-toast-head">
          <span class="sev-badge sev-${sev}">${sym}${rep.severity}</span>
          <span class="alert-time">${rep.sim_time || ""}</span>
        </div>
        <p class="alert-msg">${rep.message}</p>
      `;
      el.appendChild(card);
      setTimeout(() => {
        card.classList.add("fade-out");
        setTimeout(() => card.remove(), 420);
      }, 6200);
    });
  }

  return { el, push };
}
