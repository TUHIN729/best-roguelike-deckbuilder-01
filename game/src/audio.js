// audio.js — tiny WebAudio synth: no audio files, everything is oscillators.
// Sounds are short and quiet; M toggles mute. The context is created lazily
// on the first user gesture, as browsers require.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureCtx() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.06, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureCtx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  playCard() { tone(520, 0.09, 'triangle', 0.05, 760); },
  attack() { tone(180, 0.14, 'sawtooth', 0.05, 70); },
  block() { tone(240, 0.12, 'square', 0.035, 180); },
  hurt() { tone(140, 0.2, 'sawtooth', 0.06, 60); },
  heal() { tone(440, 0.18, 'sine', 0.05, 660); tone(660, 0.22, 'sine', 0.04, 880, 0.08); },
  coin() { tone(990, 0.08, 'square', 0.03); tone(1320, 0.12, 'square', 0.03, null, 0.06); },
  death() { tone(320, 0.35, 'triangle', 0.06, 50); },
  turn() { tone(392, 0.1, 'triangle', 0.04); },
  select() { tone(700, 0.05, 'sine', 0.03); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.28, 'triangle', 0.055, null, i * 0.13)); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.34, 'triangle', 0.055, null, i * 0.16)); },
};
