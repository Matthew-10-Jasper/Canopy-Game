/**
 * THE LAST CANOPY — Procedural Web Audio Soundscape Engine
 * Zero external audio URLs, zero downloads, unlocks strictly on user gesture.
 * Separate Master, Ambience/Music, and SFX buses with instant Mute control.
 */
export function createAudioSystem(initialSettings) {
  let ctx = null;
  let masterGain = null;
  let musicGain = null;
  let sfxGain = null;
  let windGain = null;
  let creekGain = null;
  let fireGain = null;
  let initialized = false;

  let stepTimer = 0;
  let birdTimer = 4.5;
  let crackleTimer = 0.8;

  const vols = {
    master: initialSettings.masterVolume ?? 0.7,
    music: initialSettings.musicVolume ?? 0.55,
    sfx: initialSettings.sfxVolume ?? 0.75,
    muted: Boolean(initialSettings.muted),
  };

  function applyVolumes() {
    if (!ctx) return;
    const t = ctx.currentTime;
    const m = vols.muted ? 0 : vols.master;
    masterGain.gain.setTargetAtTime(m, t, 0.05);
    musicGain.gain.setTargetAtTime(vols.music, t, 0.05);
    sfxGain.gain.setTargetAtTime(vols.sfx, t, 0.05);
  }

  function createNoiseBuffer(seconds = 3) {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * seconds;
    const buffer = ctx.createBuffer(1, len, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish smoothing for warm natural forest air
      last = (last + 0.028 * white) / 1.028;
      data[i] = last * 3.1;
    }
    return buffer;
  }

  function unlock() {
    if (initialized) {
      if (ctx && ctx.state === "suspended") ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      masterGain = ctx.createGain();
      musicGain = ctx.createGain();
      sfxGain = ctx.createGain();
      musicGain.connect(masterGain);
      sfxGain.connect(masterGain);
      masterGain.connect(ctx.destination);

      const noiseBuf = createNoiseBuffer(4);

      // Wind bed
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = noiseBuf;
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = "bandpass";
      windFilter.frequency.value = 340;
      windFilter.Q.value = 0.7;
      windGain = ctx.createGain();
      windGain.gain.value = 0.12;
      windSrc.connect(windFilter).connect(windGain).connect(musicGain);
      windSrc.start();

      // Everwild Creek water bed
      const creekSrc = ctx.createBufferSource();
      creekSrc.buffer = noiseBuf;
      creekSrc.loop = true;
      const creekFilter = ctx.createBiquadFilter();
      creekFilter.type = "highpass";
      creekFilter.frequency.value = 920;
      creekGain = ctx.createGain();
      creekGain.gain.value = 0.0;
      creekSrc.connect(creekFilter).connect(creekGain).connect(musicGain);
      creekSrc.start();

      // Wildfire rumble bed
      const fireSrc = ctx.createBufferSource();
      fireSrc.buffer = noiseBuf;
      fireSrc.loop = true;
      const fireFilter = ctx.createBiquadFilter();
      fireFilter.type = "lowpass";
      fireFilter.frequency.value = 190;
      fireGain = ctx.createGain();
      fireGain.gain.value = 0.0;
      fireSrc.connect(fireFilter).connect(fireGain).connect(musicGain);
      fireSrc.start();

      initialized = true;
      applyVolumes();
    } catch {
      // AudioContext unavailable in restricted headless environments
    }
  }

  function playTone(freq, dur = 0.14, type = "sine", gainAmt = 0.12, slideTo = null) {
    if (!initialized || !ctx || vols.muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gainAmt, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  function playUiClick() {
    playTone(520, 0.06, "triangle", 0.06, 610);
  }

  function playAlert(severity = "INFO") {
    if (severity === "CRITICAL") {
      playTone(660, 0.16, "triangle", 0.14, 520);
      setTimeout(() => playTone(660, 0.22, "triangle", 0.14, 440), 180);
    } else if (severity === "WARNING") {
      playTone(520, 0.14, "sine", 0.1);
      setTimeout(() => playTone(620, 0.18, "sine", 0.09), 150);
    } else {
      playTone(440, 0.14, "sine", 0.07, 520);
    }
  }

  function playInteract() {
    playTone(392, 0.12, "triangle", 0.1, 523);
  }

  function playMissionComplete() {
    playTone(523.25, 0.18, "triangle", 0.12);
    setTimeout(() => playTone(659.25, 0.18, "triangle", 0.12), 140);
    setTimeout(() => playTone(783.99, 0.34, "triangle", 0.14), 280);
  }

  function playEndingChord(tone = "mixed") {
    const notes =
      tone === "hopeful" ? [261.63, 329.63, 392.0, 523.25] :
      tone === "somber" ? [220.0, 261.63, 311.13] :
      [261.63, 293.66, 392.0];
    notes.forEach((n, i) => {
      setTimeout(() => playTone(n, 1.35, "sine", 0.08), i * 110);
    });
  }

  function playBirdChirp() {
    const base = 1650 + Math.random() * 550;
    playTone(base, 0.09, "sine", 0.025, base * 1.24);
    setTimeout(() => playTone(base * 1.12, 0.08, "sine", 0.02, base * 0.92), 110);
  }

  function playFootstep(sprinting) {
    playTone(sprinting ? 140 : 115, 0.055, "triangle", sprinting ? 0.055 : 0.038, 72);
  }

  function update(dt, { isPlaying, moving, sprinting, windSpeed = 16, creekDist = 80, fireNear = 0, forestHealth = 90 }) {
    if (!initialized || !ctx) return;
    const t = ctx.currentTime;

    const windVol = Math.min(0.28, 0.06 + (windSpeed / 40) * 0.18);
    windGain.gain.setTargetAtTime(windVol, t, 0.3);

    const creekVol = creekDist < 28 ? (1 - creekDist / 28) * 0.18 : 0;
    creekGain.gain.setTargetAtTime(creekVol, t, 0.25);

    fireGain.gain.setTargetAtTime(fireNear * 0.26, t, 0.25);

    if (isPlaying && fireNear > 0.2) {
      crackleTimer -= dt;
      if (crackleTimer <= 0) {
        crackleTimer = 0.28 + Math.random() * 0.65;
        playTone(900 + Math.random() * 1400, 0.028, "triangle", 0.028 * fireNear);
      }
    }

    if (forestHealth > 45 && fireNear < 0.35) {
      birdTimer -= dt;
      if (birdTimer <= 0) {
        birdTimer = 6.5 + Math.random() * 9.0;
        playBirdChirp();
      }
    }

    if (isPlaying && moving) {
      stepTimer -= dt;
      if (stepTimer <= 0) {
        stepTimer = sprinting ? 0.3 : 0.46;
        playFootstep(sprinting);
      }
    } else {
      stepTimer = 0.12;
    }
  }

  function updateSettings(patch) {
    if (typeof patch.masterVolume === "number") vols.master = Math.max(0, Math.min(1, patch.masterVolume));
    if (typeof patch.musicVolume === "number") vols.music = Math.max(0, Math.min(1, patch.musicVolume));
    if (typeof patch.sfxVolume === "number") vols.sfx = Math.max(0, Math.min(1, patch.sfxVolume));
    if (typeof patch.muted === "boolean") vols.muted = patch.muted;
    applyVolumes();
  }

  return {
    unlock,
    update,
    updateSettings,
    playUiClick,
    playAlert,
    playInteract,
    playMissionComplete,
    playEndingChord,
  };
}
