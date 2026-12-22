import { HQ_INTERACTIONS } from "../world/config.js";

/**
 * Proximity scanner for interactive Ranger Headquarters objects (E-key).
 */
export function createInteractionSystem({ player, onInteract }) {
  let activeSpot = null;

  function findClosest() {
    const px = player.mesh.position.x;
    const pz = player.mesh.position.z;
    let best = null;
    let bestDist = Infinity;

    for (const spot of HQ_INTERACTIONS) {
      const d = Math.hypot(px - spot.x, pz - spot.z);
      if (d <= spot.radius && d < bestDist) {
        best = spot;
        bestDist = d;
      }
    }
    activeSpot = best;
    return activeSpot;
  }

  function handleKeyDown(e, isPlaying) {
    if (!isPlaying) return;
    if (e.code === "KeyE" && activeSpot) {
      onInteract(activeSpot);
    }
  }

  return {
    update: findClosest,
    handleKeyDown,
    getActive: () => activeSpot,
  };
}
