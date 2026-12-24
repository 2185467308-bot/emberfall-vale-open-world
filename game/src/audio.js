// audio.js — every sound in the Vale is synthesised live with
// WebAudio oscillators. No audio files, no network, just a small
// music box: chimes for pickups, a warm pad for the evening air,
// hooves and footsteps and a harbor bell.

let ctx = null;
let master = null;
let muted = false;
let padTimer = 0;

export function initAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, { type = 'sine', dur = 0.3, vol = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.12, vol = 0.12, freq = 900, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

// A pentatonic music-box phrase; each shard found adds a higher note.
const SCALE = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];

export const sfx = {
  pickup(step = 0) {
    const base = SCALE[Math.min(step, SCALE.length - 1)];
    tone(base, { type: 'triangle', dur: 0.5, vol: 0.22 });
    tone(base * 2, { dur: 0.35, vol: 0.07, delay: 0.05 });
  },
  questDone() {
    [0, 2, 4, 5].forEach((n, i) =>
      tone(SCALE[n], { type: 'triangle', dur: 0.7, vol: 0.2, delay: i * 0.11 }));
  },
  talk() {
    tone(392, { type: 'triangle', dur: 0.16, vol: 0.12 });
    tone(494, { type: 'triangle', dur: 0.2, vol: 0.12, delay: 0.09 });
  },
  ignite() {
    noiseBurst({ dur: 0.5, vol: 0.16, freq: 500 });
    tone(196, { type: 'sawtooth', dur: 0.6, vol: 0.05, slide: 220 });
    tone(784, { type: 'triangle', dur: 0.8, vol: 0.14, delay: 0.12 });
  },
  bell() {
    tone(659.25, { dur: 1.6, vol: 0.18 });
    tone(1318.5, { dur: 1.1, vol: 0.06 });
    tone(1975.5, { dur: 0.6, vol: 0.03 });
  },
  hoof() {
    noiseBurst({ dur: 0.07, vol: 0.1, freq: 320 });
  },
  step(onRoad) {
    noiseBurst({ dur: 0.06, vol: 0.045, freq: onRoad ? 700 : 420 });
  },
  mount() {
    tone(330, { type: 'triangle', dur: 0.18, vol: 0.14 });
    tone(440, { type: 'triangle', dur: 0.24, vol: 0.14, delay: 0.1 });
    noiseBurst({ dur: 0.2, vol: 0.06, freq: 600, delay: 0.05 });
  },
  discover() {
    tone(659.25, { type: 'triangle', dur: 0.5, vol: 0.16 });
    tone(987.77, { type: 'triangle', dur: 0.7, vol: 0.14, delay: 0.14 });
  },
  win() {
    [0, 1, 2, 4, 5, 4, 5].forEach((n, i) =>
      tone(SCALE[n], { type: 'triangle', dur: 0.9, vol: 0.2, delay: i * 0.16 }));
    noiseBurst({ dur: 0.8, vol: 0.05, freq: 2400, delay: 0.3 });
  },
  uiClick() {
    tone(740, { type: 'triangle', dur: 0.09, vol: 0.08 });
  },
};

// The ambient pad: slow chords (C major drifting to A minor) under
// everything, plus the odd bird when the sun is up. Called every
// frame from the main loop; it schedules sparsely.
export function updateAmbience(dt, daylight) {
  if (!ctx || muted) return;
  padTimer -= dt;
  if (padTimer > 0) return;
  padTimer = 7;
  const chords = [
    [130.81, 196.0, 261.63, 329.63],
    [110.0, 164.81, 220.0, 261.63],
    [87.31, 130.81, 174.61, 220.0],
    [98.0, 146.83, 196.0, 246.94],
  ];
  const chord = chords[Math.floor(Math.random() * chords.length)];
  for (const f of chord) {
    tone(f, { type: 'sine', dur: 8.5, vol: 0.028 });
    tone(f * 2, { type: 'triangle', dur: 8.5, vol: 0.008 });
  }
  if (daylight > 0.45 && Math.random() < 0.7) {
    const base = 2100 + Math.random() * 900;
    tone(base, { dur: 0.14, vol: 0.025, slide: 500, delay: 1 + Math.random() * 3 });
    tone(base * 1.12, { dur: 0.12, vol: 0.02, slide: -350, delay: 1.25 + Math.random() * 3 });
  }
}
