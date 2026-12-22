import * as THREE from "three";

const BEATS = [
  {
    duration: 4.0,
    eyebrow: "NORTHERN OVERLOOK",
    caption: "Highland Ridge watches silently over the basin of Everwild Reserve.",
    from: new THREE.Vector3(-42, 46, -124),
    to: new THREE.Vector3(36, 38, -108),
    lookAt: new THREE.Vector3(0, 14, -40),
  },
  {
    duration: 4.0,
    eyebrow: "WESTERN BASIN",
    caption: "Greenwood Forest stands lush and quiet beneath the afternoon sun.",
    from: new THREE.Vector3(-104, 24, 68),
    to: new THREE.Vector3(-44, 18, 56),
    lookAt: new THREE.Vector3(-68, 5, 42),
  },
  {
    duration: 3.8,
    eyebrow: "SOUTHEAST VALLEY",
    caption: "Pinewood Village depends on early readiness and steady eyes on the ridge.",
    from: new THREE.Vector3(110, 22, 62),
    to: new THREE.Vector3(58, 17, 54),
    lookAt: new THREE.Vector3(76, 4, 38),
  },
  {
    duration: 3.8,
    eyebrow: "COORDINATOR ARRIVAL",
    caption: "Ranger Headquarters awaits your morning briefing. Welcome to The Last Canopy.",
    from: new THREE.Vector3(24, 18, 32),
    to: new THREE.Vector3(4, 9.5, 22),
    lookAt: new THREE.Vector3(0, 4.5, -2),
  },
];

/**
 * Skippable 4-beat opening cinematic camera flyover introducing all four reserve locations.
 */
export function createCinematicController({ camera, onComplete }) {
  const el = document.createElement("div");
  el.id = "cinematic-overlay";
  el.className = "cinematic-overlay hidden";
  el.innerHTML = `
    <div class="cinematic-bar top"></div>
    <div class="cinematic-bar bottom">
      <div class="cinematic-caption-wrap">
        <p id="cin-eyebrow" class="cin-eyebrow"></p>
        <p id="cin-caption" class="cin-caption"></p>
      </div>
      <button type="button" id="btn-skip-cin" class="hud-chip-btn">Skip Intro [Space]</button>
    </div>
  `;

  const eyebrowEl = el.querySelector("#cin-eyebrow");
  const captionEl = el.querySelector("#cin-caption");
  const skipBtn = el.querySelector("#btn-skip-cin");

  let active = false;
  let beatIndex = 0;
  let beatElapsed = 0;
  const pos = new THREE.Vector3();

  function finish() {
    if (!active) return;
    active = false;
    el.classList.add("hidden");
    onComplete();
  }

  function start() {
    active = true;
    beatIndex = 0;
    beatElapsed = 0;
    el.classList.remove("hidden");
    eyebrowEl.textContent = BEATS[0].eyebrow;
    captionEl.textContent = BEATS[0].caption;
  }

  function update(dt) {
    if (!active) return;
    beatElapsed += dt;
    const beat = BEATS[beatIndex];
    const t = Math.min(1, beatElapsed / beat.duration);
    // Smoothstep ease
    const e = t * t * (3 - 2 * t);

    pos.lerpVectors(beat.from, beat.to, e);
    camera.position.copy(pos);
    camera.lookAt(beat.lookAt);

    if (beatElapsed >= beat.duration) {
      beatIndex++;
      beatElapsed = 0;
      if (beatIndex >= BEATS.length) {
        finish();
        return;
      }
      eyebrowEl.textContent = BEATS[beatIndex].eyebrow;
      captionEl.textContent = BEATS[beatIndex].caption;
    }
  }

  skipBtn.addEventListener("click", finish);

  return {
    el,
    start,
    skip: finish,
    isActive: () => active,
    update,
  };
}
