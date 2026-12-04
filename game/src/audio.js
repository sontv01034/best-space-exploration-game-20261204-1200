// Sound for Starward Survey, synthesized with WebAudio — no audio files,
// no network. Everything is a short oscillator blip, so the game stays
// silent until the player first presses a key or clicks (browsers demand
// a gesture before audio starts).

let audioCtx = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function context() {
  if (audioCtx === null) {
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (Ctor === undefined) return null;
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

function tone(freq, seconds, type, gain, slideTo) {
  if (muted) return;
  const ctx = context();
  if (ctx === null) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  } catch {
    // Audio is decoration; a failure never breaks the game.
  }
}

export function playThrustTick() {
  tone(70, 0.08, 'sawtooth', 0.03);
}

export function playScanTick() {
  tone(880, 0.06, 'sine', 0.05);
}

export function playDiscovery() {
  tone(523, 0.14, 'sine', 0.08);
  setTimeout(() => tone(784, 0.2, 'sine', 0.08), 110);
  setTimeout(() => tone(1046, 0.28, 'sine', 0.07), 240);
}

export function playDamage() {
  tone(160, 0.25, 'square', 0.08, 60);
}

export function playDock() {
  tone(392, 0.12, 'sine', 0.06);
  setTimeout(() => tone(587, 0.18, 'sine', 0.06), 100);
}

export function playCoin() {
  tone(988, 0.09, 'sine', 0.06);
  setTimeout(() => tone(1319, 0.14, 'sine', 0.05), 80);
}

export function playWin() {
  const notes = [523, 659, 784, 1046, 1319];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.3, 'sine', 0.07), i * 130));
}

export function playLose() {
  const notes = [392, 330, 262, 196];
  notes.forEach((freq, i) => setTimeout(() => tone(freq, 0.35, 'triangle', 0.07), i * 160));
}
