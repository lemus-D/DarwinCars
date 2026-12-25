// Every instrument and drum in the game, computed as plain sample arrays (no audio files, no Web Audio).
// It runs in a worker (see bank.js) and in Node, so sounds can be rendered and measured in tests.
// At race time a note is then just "play this buffer at that speed", which is cheap enough for phones.
export const SR = 44100;
const TAU = Math.PI * 2;
export const mtof = (m) => 440 * 2 ** ((m - 69) / 12);

export function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---------------------------------------------------------------- building blocks
export const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));

/** Ringing sine partials, added to `out`: [frequency, level, time constant in s, phase]. */
export function modal(out, parts, at = 0) {
  const start = Math.round(at * SR);
  for (const [f, a, tau, ph = 0] of parts) {
    if (!(f > 0) || f > SR * 0.44 || !a) continue;
    const w = (TAU * f) / SR, r = Math.exp(-1 / (tau * SR)), c = 2 * r * Math.cos(w), r2 = r * r;
    let y1 = (a * Math.sin(ph - w)) / r, y2 = (a * Math.sin(ph - 2 * w)) / r2;
    const n = Math.min(out.length - start, Math.ceil(tau * SR * 9));
    for (let i = 0; i < n; i++) { const y = c * y1 - r2 * y2; out[start + i] += y; y2 = y1; y1 = y; }
  }
  return out;
}

/** State-variable filter: call it sample by sample. `type`: 'lp' | 'hp' | 'bp'. Set cutoff any time with .set(). */
export function filter(type, fc, q = 0.707) {
  let ic1 = 0, ic2 = 0, g = 0, k = 0, a1 = 0, a2 = 0, a3 = 0;
  const set = (f, qq = q) => { g = Math.tan((Math.PI * Math.min(f, SR * 0.45)) / SR); k = 1 / qq; a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; };
  set(fc);
  const run = (x) => {
    const v3 = x - ic2, v1 = a1 * ic1 + a2 * v3, v2 = ic2 + a2 * ic1 + a3 * v3;
    ic1 = 2 * v1 - ic1; ic2 = 2 * v2 - ic2;
    return type === 'lp' ? v2 : type === 'bp' ? v1 * k : x - k * v1 - v2;
  };
  run.set = set;
  return run;
}
export function filt(x, type, fc, q) { const f = filter(type, fc, q); for (let i = 0; i < x.length; i++) x[i] = f(x[i]); return x; }

/** Noise shaped by env(t in seconds) and run through a chain of filters [[type, hz, q], ...]; hz may be a function of t. */
export function noise(out, env, chain = [], seed = 1, at = 0) {
  const r = rng(seed), fs = chain.map(([t, f, q]) => { const x = filter(t, typeof f === 'function' ? f(0) : f, q); x.f = typeof f === 'function' ? f : null; x.q = q; return x; });
  const start = Math.round(at * SR);
  for (let i = 0; i + start < out.length; i++) {
    const t = i / SR;
    let x = r() * 2 - 1;
    for (const f of fs) { if (f.f && i % 16 === 0) f.set(f.f(t), f.q); x = f(x); }
    out[i + start] += x * env(t);
  }
  return out;
}
/** A sine (or any waveform `wave(phase 0..1)`) whose pitch follows freq(t), shaped by env(t). */
export function sweep(out, freq, env, at = 0, wave = (p) => Math.sin(TAU * p)) {
  const start = Math.round(at * SR);
  let p = 0;
  for (let i = 0; i + start < out.length; i++) { const t = i / SR; out[i + start] += wave(p) * env(t); p += freq(t) / SR; p -= Math.floor(p); }
  return out;
}
export const decay = (a, tau, atk = 0.0008) => (t) => a * Math.min(1, t / atk) * Math.exp(-t / tau);
export function drive(x, amt) { const k = 1 / Math.tanh(amt); for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * amt) * k; return x; }
/** Fade the last `sec` seconds to nothing, so a cut sample never clicks. */
export function fadeOut(x, sec = 0.03) { const n = Math.min(x.length, Math.round(sec * SR)); for (let i = 0; i < n; i++) x[x.length - 1 - i] *= i / n; return x; }
export function peak(x) { let p = 0; for (const ch of [x].flat()) for (let i = 0; i < ch.length; i++) { const a = Math.abs(ch[i]); if (a > p) p = a; } return p; }
export function scale(x, k) { for (const ch of [x].flat()) for (let i = 0; i < ch.length; i++) ch[i] *= k; return x; }

/** One cycle of a waveform from harmonic levels, for band-limited oscillators. */
const TBL = 2048;
export function table(level, f, top = 15000) {
  const t = new Float32Array(TBL + 1), n = Math.max(1, Math.min(160, Math.floor(top / f)));
  for (let h = 1; h <= n; h++) {
    const a = level(h);
    if (!a) continue;
    const w = (TAU * h) / TBL, c = 2 * Math.cos(w);
    let y1 = Math.sin(-w) * a, y2 = Math.sin(-2 * w) * a;
    for (let i = 0; i <= TBL; i++) { const y = c * y1 - y2; t[i] += y; y2 = y1; y1 = y; }
  }
  return t;
}
const SAW = (h) => 1 / h;
const SQUARE = (h) => (h % 2 ? 1.2 / h : 0);
const pulse = (w) => (h) => (1.3 * Math.sin(Math.PI * h * w)) / h;

/**
 * A held note that loops without a seam: every oscillator, vibrato and tremolo speed is rounded so a whole
 * number of cycles fits in the loop, and filters have settled before it starts.
 * voices: [{ wave: level(h), cents, gain, pan (-1..1), oct }]; cutoff(t) in Hz; hiss: breath noise level.
 */
function held(f, { voices, atk = 0.5, loop = 1, cutoff = null, q = 0.707, vib = null, trem = null, hiss = 0, hissBand = [2500, 0.8], formants = null, drv = 0, stereo = false, hp = 0, seed = 5 }) {
  const Q = (x) => Math.max(1, Math.round(x * loop)) / loop;
  const base = Q(f / 2) * 2; // even, so an octave below also fits
  const n0 = Math.round(atk * SR), nL = Math.round(loop * SR), N = n0 + nL, r = rng(seed);
  const chans = stereo ? [new Float32Array(N), new Float32Array(N)] : [new Float32Array(N)];
  const cache = new Map();
  const vr = vib ? Q(vib.rate) : 0, settle = Math.max(0.01, atk * 0.85);
  // vibrato as a phase offset in cycles, shared by all voices (per Hz of pitch)
  let vibPh = null;
  if (vib) {
    vibPh = new Float32Array(N);
    const d = (2 ** (vib.cents / 1200) - 1) / (TAU * vr);
    for (let i = 0; i < N; i++) { const t = i / SR, e = Math.min(1, Math.max(0, (t - (vib.delay || 0)) / Math.max(0.01, settle - (vib.delay || 0)))); vibPh[i] = -d * e * Math.cos(TAU * vr * t); }
  }
  for (const v of voices) {
    const fv = Q(base * (v.oct ? 2 ** v.oct : 1) * 2 ** ((v.cents || 0) / 1200));
    const key = v.wave;
    if (!cache.has(key)) cache.set(key, new Map());
    const oct = Math.round(Math.log2(fv / base)), m = cache.get(key);
    if (!m.has(oct)) m.set(oct, table(v.wave, fv * 1.15));
    const tb = m.get(oct), g = v.gain ?? 1, pan = v.pan || 0;
    const gl = stereo ? g * Math.cos(((pan + 1) * Math.PI) / 4) : g, gr = stereo ? g * Math.sin(((pan + 1) * Math.PI) / 4) : 0;
    // phase counted back from the loop start keeps it exact however long the attack is
    const ph0 = v.ph ?? r();
    for (let i = 0; i < N; i++) {
      let p = ph0 + (fv * i) / SR + (vibPh ? vibPh[i] * fv : 0);
      p = (p - Math.floor(p)) * TBL;
      const j = p | 0, s = tb[j] + (tb[j + 1] - tb[j]) * (p - j);
      chans[0][i] += s * gl;
      if (stereo) chans[1][i] += s * gr;
    }
  }
  if (hiss) { // breath: noise that repeats with the loop
    chans.forEach((c, ci) => {
      const rn = rng(seed + 77 + ci), h = new Float32Array(nL); for (let i = 0; i < nL; i++) h[i] = rn() * 2 - 1;
      const bp = filter('bp', ...hissBand); let i0 = -nL;
      for (let i = i0; i < N; i++) { const s = bp(h[(((i - n0) % nL) + nL) % nL]); if (i >= 0) c[i] += s * hiss * (1 + 2.5 * Math.exp(-i / (0.03 * SR))); }
    });
  }
  for (const c of chans) {
    if (formants) { // vowel: parallel band-passes
      const fs = formants.map(([hz, qq, g]) => [filter('bp', hz, qq), g]);
      for (let i = 0; i < N; i++) { let s = c[i] * 0.06; for (const [fl, g] of fs) s += fl(c[i]) * g; c[i] = s; }
    }
    if (cutoff) {
      const a = filter('lp', cutoff(0), q);
      for (let i = 0; i < N; i++) { if (i % 16 === 0) a.set(cutoff(Math.min(i, n0) / SR), q); c[i] = a(c[i]); }
    }
    if (hp) filt(c, 'hp', hp);
    if (drv) drive(c, drv);
    if (trem) { const tr = Q(trem.rate); for (let i = 0; i < N; i++) c[i] *= 1 - trem.depth * (0.5 + 0.5 * Math.sin((TAU * tr * i) / SR + (trem.ph || 0) + (c === chans[1] ? trem.spread || 0 : 0))); }
  }
  return { ch: chans, loop: [n0 / SR, N / SR], f: base };
}

/** A plucked or struck string: pick position, pickup position, brightness and how fast the top dies away. */
function string(f, { dur = 1.6, pick = 0.18, pickup = 0, slope = 1, tau = 0.8, damp = 0.12, dampPow = 1.1, stiff = 0.00005, top = 9000, max = 90, seed = 3, twin = 0 }) {
  const out = buf(dur), r = rng(seed), parts = [];
  for (let n = 1; n <= max; n++) {
    const fn = f * n * Math.sqrt(1 + stiff * n * n);
    if (fn > top) break;
    let a = Math.sin(Math.PI * n * pick) / n ** slope;
    if (pickup) a *= Math.sin(Math.PI * n * pickup);
    const t = tau / (1 + damp * (n - 1) ** dampPow);
    parts.push([fn, a, t, r() * 0.6]);
    if (twin) parts.push([fn * (1 + twin * (0.6 + 0.8 * r())), a * 0.8, t * 1.25, r() * 3]);
  }
  return modal(out, parts);
}

// ---------------------------------------------------------------- instruments
// make(f, midi) -> { ch: [Float32Array, ...], loop: [from, to] seconds or undefined, f: the pitch it really has }
// lo..hi: the range it may be asked for. rel: release time. ring: struck things that keep sounding after the note ends.
// cut: [darkest, brightest] low-pass in Hz for the softest and hardest notes (undefined = no filter).
const one = (x, f, tail = 0.05) => ({ ch: [fadeOut(x, tail)], f });
const thump = (x, a, f0, f1, tau) => sweep(x, (t) => f1 + (f0 - f1) * Math.exp(-t / 0.012), decay(a, tau, 0.001));

export const INSTRUMENTS = {
  // ---- bass
  slap: { lo: 26, hi: 60, step: 4, rel: 0.05, cut: [900, 7500], make: (f) => { // thumb slap: bright, wiry, with a thump
    const x = string(f, { dur: 1.5, pick: 0.09, pickup: 0.21, slope: 0.72, tau: 0.75, damp: 0.055, dampPow: 1.05, stiff: 0.00008, top: 6500, max: 80 });
    noise(x, decay(0.5, 0.006), [['bp', 2600, 0.9]], 4); thump(x, 0.6, f * 3, f, 0.05);
    return one(drive(scale(x, 0.7), 1.5), f);
  } },
  pop: { lo: 33, hi: 67, step: 4, rel: 0.04, cut: [2500, 11000], make: (f) => { // the finger-pop octave
    const x = string(f, { dur: 1.0, pick: 0.06, pickup: 0.13, slope: 0.5, tau: 0.38, damp: 0.04, stiff: 0.0001, top: 9000, max: 80 });
    noise(x, decay(1.0, 0.004), [['bp', 3800, 0.8]], 9);
    return one(drive(scale(x, 0.5), 1.8), f);
  } },
  finger: { lo: 26, hi: 60, step: 4, rel: 0.06, cut: [500, 2600], make: (f) => { // round electric bass
    const x = string(f, { dur: 1.7, pick: 0.27, slope: 1.15, tau: 0.95, damp: 0.16, top: 4200, max: 50 });
    noise(x, decay(0.12, 0.008), [['bp', 900, 0.9]], 4); thump(x, 0.35, f * 2, f, 0.05);
    return one(drive(scale(x, 0.8), 1.3), f);
  } },
  upright: { lo: 26, hi: 58, step: 4, rel: 0.08, cut: [450, 1900], make: (f) => { // woody double bass
    const x = string(f, { dur: 1.3, pick: 0.4, slope: 1.25, tau: 0.5, damp: 0.22, top: 3000, max: 40, stiff: 0.0002 });
    noise(x, decay(0.3, 0.012), [['bp', 700, 1.2]], 4); thump(x, 0.5, f * 2.4, f, 0.06);
    modal(x, [[98, 0.12, 0.08], [196, 0.08, 0.05]]);
    return one(x, f);
  } },
  moog: { lo: 24, hi: 60, step: 4, rel: 0.05, cut: [600, 5000], make: (f) => held(f, { // fat synth bass with a snappy filter
    atk: 0.6, voices: [{ wave: SAW, ph: 0 }, { wave: SQUARE, oct: -1, gain: 0.55, ph: 0 }, { wave: SAW, cents: 9, gain: 0.7, ph: 0.3 }],
    cutoff: (t) => 380 + f * 2.2 + 3000 * Math.exp(-t / 0.07), q: 1.6, drv: 1.1,
  }) },
  sub: { lo: 24, hi: 55, step: 6, rel: 0.06, make: (f) => { // deep and round, with just enough edge for phone speakers
    const s = held(f, { atk: 0.3, voices: [{ wave: (h) => [0, 1, 0.32, 0.22, 0.08, 0.05][h] || 0, ph: 0 }], drv: 1.4 });
    noise(s.ch[0], decay(0.12, 0.004), [['lp', 2500]], 3);
    return s;
  } },
  reese: { lo: 24, hi: 58, step: 5, rel: 0.08, cut: [500, 3500], make: (f) => held(f, { // growling detuned saws
    atk: 0.3, loop: 2, voices: [{ wave: SAW, cents: -14 }, { wave: SAW, cents: 13 }, { wave: SAW, cents: 0, gain: 0.6 }, { wave: (h) => (h === 1 ? 1 : 0), oct: -1, gain: 0.5 }],
    cutoff: (t) => 900 + f * 4, q: 0.9, drv: 1.3,
  }) },

  // ---- keys
  epiano: { lo: 40, hi: 90, step: 5, rel: 0.18, cut: [1400, 7000], make: (f) => { // warm electric piano with a bell-like tine
    const x = buf(2.6), k = Math.min(1, 260 / f), tau = 0.6 + 0.8 * k;
    let p = 0;
    for (let i = 0; i < x.length; i++) {
      const t = i / SR, e = Math.exp(-t / tau), im = (0.35 + 1.5 * k) * Math.exp(-t / 0.35) + 0.12;
      x[i] = Math.min(1, t / 0.0015) * e * Math.sin(TAU * p + im * Math.sin(TAU * p) + 0.18 * Math.sin(TAU * 2 * p));
      p += f / SR;
    }
    modal(x, [[f * 7.02, 0.16, 0.11], [f * 14.1, 0.05, 0.04], [f * 1.003, 0.25, tau * 0.8, 1]]);
    noise(x, decay(0.06, 0.004), [['bp', 1800, 1]], 6);
    return one(x, f, 0.2);
  } },
  clav: { lo: 40, hi: 84, step: 4, rel: 0.025, cut: [2200, 9000], make: (f) => { // funky clavinet
    const x = string(f, { dur: 1.1, pick: 0.07, pickup: 0.32, slope: 0.45, tau: 0.42, damp: 0.045, stiff: 0.00015, top: 8500, max: 60 });
    noise(x, decay(0.35, 0.003), [['bp', 3000, 1]], 3);
    return one(drive(scale(x, 0.45), 1.6), f);
  } },
  piano: { lo: 36, hi: 96, step: 5, rel: 0.12, cut: [2200, 11000], make: (f) => { // bright house piano
    const x = string(f, { dur: 2.4, pick: 0.13, slope: 1.05, tau: Math.min(1.6, 0.5 + 220 / f), damp: 0.1, stiff: 0.00035, top: 10000, max: 60, twin: 0.0012 });
    noise(x, decay(0.25, 0.007), [['bp', 1500, 0.8]], 8);
    return one(x, f, 0.2);
  } },
  organ: { lo: 40, hi: 90, step: 5, rel: 0.04, cut: [2500, 8000], make: (f) => { // tonewheel organ through a spinning speaker
    const bars = [0, 0, 1, 0, 0.9, 0, 0.75, 0, 0.45, 0, 0, 0, 0.3, 0, 0, 0, 0.3]; // drawbars, counted from an octave below
    bars[1] = 0.55;
    const s = held(f, { atk: 0.4, stereo: true, voices: [{ wave: (h) => bars[h] || 0, oct: -1, pan: -0.5, ph: 0 }, { wave: (h) => bars[h] || 0, oct: -1, pan: 0.5, ph: 0.37 }], vib: { rate: 6, cents: 9 }, trem: { rate: 6, depth: 0.28, spread: 2.2 }, drv: 0.9 });
    for (const c of s.ch) noise(c, decay(0.25, 0.004), [['hp', 2000]], 2);
    return s;
  } },

  // ---- plucked and struck
  guitar: { lo: 40, hi: 88, step: 5, rel: 0.1, cut: [1800, 8000], make: (f) => { // clean nylon
    const x = string(f, { dur: 1.8, pick: 0.2, slope: 1.05, tau: 0.65, damp: 0.13, top: 8000 });
    noise(x, decay(0.12, 0.006), [['bp', 1700, 1]], 5);
    modal(x, [[105, 0.06, 0.07], [210, 0.05, 0.05]]);
    return one(x, f, 0.1);
  } },
  mute: { lo: 40, hi: 84, step: 5, rel: 0.03, cut: [1800, 8000], make: (f) => { // palm-muted chicken-scratch guitar
    const x = string(f, { dur: 0.4, pick: 0.12, pickup: 0.2, slope: 0.6, tau: 0.075, damp: 0.06, top: 7500 });
    noise(x, decay(0.5, 0.007), [['bp', 2400, 0.8]], 5);
    return one(drive(scale(x, 0.6), 1.4), f);
  } },
  twang: { lo: 38, hi: 86, step: 5, rel: 0.12, cut: [1800, 7000], make: (f) => { // western baritone guitar, bridge pickup
    const x = string(f, { dur: 2.4, pick: 0.08, pickup: 0.11, slope: 0.55, tau: 1.0, damp: 0.07, stiff: 0.00006, top: 7500, max: 70 });
    noise(x, decay(0.4, 0.005), [['bp', 2800, 1]], 5);
    return one(drive(scale(x, 0.4), 1.9), f, 0.2);
  } },
  crunch: { lo: 33, hi: 76, step: 4, rel: 0.06, cut: [2200, 5200], make: (f) => { // overdriven guitar
    const x = string(f, { dur: 2.6, pick: 0.13, slope: 0.8, tau: 2.2, damp: 0.05, top: 6000, max: 60 });
    noise(x, decay(0.3, 0.006), [['bp', 2000, 1]], 5);
    drive(scale(x, 0.5), 7);
    filt(filt(x, 'hp', 110), 'lp', 4300, 0.8);
    return one(x, f, 0.3);
  } },
  banjo: { lo: 48, hi: 88, step: 4, rel: 0.08, cut: [2500, 9000], make: (f) => {
    const x = string(f, { dur: 0.9, pick: 0.06, slope: 0.5, tau: 0.2, damp: 0.05, stiff: 0.0001, top: 9500 });
    noise(x, decay(0.5, 0.004), [['bp', 2600, 0.8]], 5); modal(x, [[330, 0.3, 0.05], [610, 0.2, 0.04]]);
    return one(x, f);
  } },
  harp: { lo: 45, hi: 96, step: 5, ring: true, rel: 0.5, cut: [2200, 9000], make: (f) => {
    const x = string(f, { dur: 2.2, pick: 0.35, slope: 1.35, tau: 0.8, damp: 0.16, top: 9000, max: 30 });
    noise(x, decay(0.05, 0.005), [['bp', 1500, 1]], 5);
    return one(x, f, 0.3);
  } },
  kalimba: { lo: 52, hi: 96, step: 5, ring: true, rel: 0.4, make: (f) => {
    const x = modal(buf(1.4), [[f, 1, 0.42], [f * 2.01, 0.16, 0.2], [f * 5.4, 0.22, 0.06], [f * 8.9, 0.07, 0.03]]);
    noise(x, decay(0.25, 0.006), [['bp', 900, 1.5]], 5);
    return one(x, f, 0.2);
  } },
  marimba: { lo: 45, hi: 96, step: 5, ring: true, rel: 0.3, cut: [2500, 9000], make: (f) => {
    const x = modal(buf(1.1), [[f, 1, Math.min(0.4, 90 / f)], [f * 3.93, 0.32, 0.07], [f * 9.6, 0.14, 0.03]]);
    noise(x, decay(0.3, 0.005), [['bp', 1200, 1]], 5);
    return one(x, f, 0.2);
  } },
  vibes: { lo: 50, hi: 93, step: 5, rel: 0.35, make: (f) => { // vibraphone, motor on
    const x = modal(buf(2.6), [[f, 1, 1.1], [f * 4, 0.2, 0.35], [f * 9.9, 0.06, 0.06]]);
    for (let i = 0; i < x.length; i++) x[i] *= 1 - 0.3 * (0.5 - 0.5 * Math.cos((TAU * 5.4 * i) / SR));
    return one(x, f, 0.3);
  } },
  glock: { lo: 65, hi: 108, step: 6, ring: true, rel: 0.6, make: (f) => {
    const x = modal(buf(2.0), [[f, 1, 0.6], [f * 2.76, 0.3, 0.25], [f * 5.4, 0.16, 0.1], [f * 8.93, 0.05, 0.04], [f * 1.002, 0.4, 0.75, 1]]);
    noise(x, decay(0.12, 0.002), [['hp', 5000]], 5);
    return one(x, f, 0.3);
  } },
  musicbox: { lo: 60, hi: 100, step: 5, ring: true, rel: 0.6, make: (f) => {
    const x = modal(buf(1.6), [[f, 1, 0.5], [f * 3.01, 0.14, 0.3], [f * 6.2, 0.2, 0.08], [f * 2, 0.1, 0.35]]);
    noise(x, decay(0.12, 0.003), [['bp', 4000, 1]], 5);
    return one(x, f, 0.2);
  } },
  steelpan: { lo: 52, hi: 93, step: 4, rel: 0.25, ring: true, cut: [2500, 9000], make: (f) => { // the upper partials bloom a moment after the hit
    const x = buf(1.5), L = [[1, 1, 0.42, 0.002], [2.003, 0.75, 0.3, 0.014], [3.01, 0.34, 0.17, 0.01], [4.02, 0.16, 0.12, 0.012], [5.8, 0.08, 0.05, 0.002]];
    for (const [r, a, tau, at] of L) sweep(x, (t) => f * r * (1 + 0.006 * Math.exp(-t / 0.03)), (t) => a * (1 - Math.exp(-t / at)) * Math.exp(-t / tau));
    noise(x, decay(0.2, 0.004), [['bp', 2200, 1]], 5);
    return one(x, f, 0.2);
  } },

  // ---- winds, brass, strings, voices
  brass: { lo: 45, hi: 90, step: 4, rel: 0.09, cut: [1800, 8000], make: (f) => held(f, { // three-piece horn section
    atk: 0.6, loop: 2, stereo: true, voices: [{ wave: SAW, cents: -8, pan: -0.6 }, { wave: SAW, cents: 1 }, { wave: SAW, cents: 9, pan: 0.6 }],
    cutoff: (t) => f * 1.3 + 500 + 3600 * (1 - Math.exp(-t / 0.022)) * (0.45 + 0.55 * Math.exp(-t / 0.13)), q: 0.9, vib: { rate: 5, cents: 7, delay: 0.25 }, hp: 90, drv: 0.8,
  }) },
  trumpet: { lo: 52, hi: 90, step: 4, rel: 0.07, cut: [2200, 9000], make: (f) => held(f, {
    atk: 0.6, voices: [{ wave: (h) => [0, 0.6, 1, 0.95, 0.8, 0.62, 0.45, 0.33, 0.24, 0.17, 0.12][h] || 0.9 / (h * h) * 6 }],
    cutoff: (t) => f * 1.5 + 4800 * (1 - Math.exp(-t / 0.03)) * (0.6 + 0.4 * Math.exp(-t / 0.15)), vib: { rate: 5, cents: 14, delay: 0.2 }, hiss: 0.02,
  }) },
  sax: { lo: 46, hi: 84, step: 4, rel: 0.07, cut: [1800, 7000], make: (f) => held(f, { // reedy, a little growl
    atk: 0.6, voices: [{ wave: (h) => (h === 1 ? 0.8 : 1) * h ** -0.8, ph: 0 }], formants: [[620, 1.6, 0.9], [1250, 2.2, 0.8], [2700, 2.6, 0.35]],
    cutoff: (t) => 1500 + f * 2 + 3500 * (1 - Math.exp(-t / 0.03)), vib: { rate: 5, cents: 18, delay: 0.16 }, hiss: 0.1, hissBand: [2200, 0.8], drv: 1.6,
  }) },
  flute: { lo: 58, hi: 98, step: 5, rel: 0.09, make: (f) => held(f, {
    atk: 0.5, voices: [{ wave: (h) => [0, 1, 0.34, 0.12, 0.04, 0.02][h] || 0, ph: 0 }], vib: { rate: 5, cents: 12, delay: 0.15 }, trem: { rate: 5, depth: 0.12 }, hiss: 0.13, hissBand: [Math.min(6000, f * 3), 0.9],
  }) },
  whistle: { lo: 64, hi: 100, step: 5, rel: 0.07, make: (f) => held(f, {
    atk: 0.5, voices: [{ wave: (h) => [0, 1, 0.05, 0.02][h] || 0, ph: 0 }], vib: { rate: 5, cents: 22, delay: 0.12 }, hiss: 0.09, hissBand: [f, 4],
  }) },
  melodica: { lo: 53, hi: 90, step: 5, rel: 0.05, cut: [2000, 6500], make: (f) => held(f, {
    atk: 0.4, voices: [{ wave: pulse(0.32), cents: -3 }, { wave: pulse(0.4), cents: 4, gain: 0.6 }], loop: 2, cutoff: () => 3400, vib: { rate: 5, cents: 6 }, hiss: 0.05,
  }) },
  strings: { lo: 40, hi: 96, step: 5, rel: 0.25, cut: [2200, 7000], make: (f) => held(f, {
    atk: 0.6, loop: 2, stereo: true, voices: [-14, -8, -3, 4, 9, 15].map((c, i) => ({ wave: SAW, cents: c, pan: (i % 2 ? 1 : -1) * (0.2 + i * 0.13) })),
    cutoff: (t) => Math.min(9000, 1100 + f * 3.2), vib: { rate: 5.5, cents: 6 }, hp: 120,
  }), atk: 0.05 },
  choir: { lo: 45, hi: 86, step: 5, rel: 0.3, make: (f) => held(f, {
    atk: 0.6, loop: 2, stereo: true, voices: [-11, -4, 5, 12].map((c, i) => ({ wave: (h) => h ** -1.25, cents: c, pan: [-0.8, 0.5, -0.4, 0.8][i] })),
    formants: [[720, 5, 1], [1180, 6, 0.7], [2700, 7, 0.28]], vib: { rate: 5, cents: 14 }, hiss: 0.05,
  }), atk: 0.07 },

  ooh: { lo: 55, hi: 86, step: 4, rel: 0.12, atk: 0.03, make: (f) => held(f, { // two soft falsetto singers
    atk: 0.6, loop: 2, stereo: true, voices: [{ wave: (h) => h ** -1.7, cents: -5, pan: -0.5 }, { wave: (h) => h ** -1.7, cents: 6, pan: 0.5 }],
    formants: [[Math.max(430, f), 3, 1], [900, 4, 0.45], [2600, 6, 0.1]], vib: { rate: 5.5, cents: 20, delay: 0.2 }, hiss: 0.07, hissBand: [2800, 0.8],
  }) },

  // ---- synths
  supersaw: { lo: 40, hi: 96, step: 5, rel: 0.1, cut: [2500, 12000], make: (f) => held(f, {
    atk: 0.2, loop: 2, stereo: true, voices: [-19, -12, -6, 0, 6, 12, 19].map((c, i) => ({ wave: SAW, cents: c, gain: i === 3 ? 1 : 0.72, pan: [-0.9, 0.7, -0.45, 0, 0.45, -0.7, 0.9][i] })), hp: f * 0.7,
  }) },
  square: { lo: 45, hi: 98, step: 5, rel: 0.05, cut: [2000, 8000], make: (f) => held(f, {
    atk: 0.3, loop: 2, stereo: true, voices: [{ wave: SQUARE, cents: -5, pan: -0.5 }, { wave: pulse(0.3), cents: 5, pan: 0.5 }], vib: { rate: 5.5, cents: 9, delay: 0.12 },
  }) },
  blip: { lo: 45, hi: 98, step: 5, rel: 0.02, cut: [2000, 8000], make: (f) => { // hollow, clipped synth key for staccato riffs
    const s = held(f, { atk: 0.45, loop: 0.5, voices: [{ wave: pulse(0.18), ph: 0 }, { wave: SQUARE, oct: 1, gain: 0.3, ph: 0.1 }], cutoff: (t) => f * 2 + 700 + 4200 * Math.exp(-t / 0.045), q: 1.5, drv: 1.1 });
    for (let i = 0; i < s.ch[0].length; i++) s.ch[0][i] *= Math.exp(-i / SR / 0.16);
    noise(s.ch[0], decay(0.1, 0.002), [['bp', 3000, 1]], 3);
    return { ch: [fadeOut(s.ch[0].slice(0, Math.round(0.7 * SR)), 0.1)], f: s.f };
  } },
  chip: { lo: 45, hi: 100, step: 5, rel: 0.02, make: (f) => held(f, { atk: 0.05, voices: [{ wave: pulse(0.25), ph: 0 }] }) },
  saw: { lo: 40, hi: 96, step: 5, rel: 0.05, cut: [1800, 9000], make: (f) => held(f, { // singing mono lead
    atk: 0.4, loop: 2, stereo: true, voices: [{ wave: SAW, cents: -6, pan: -0.4 }, { wave: SAW, cents: 6, pan: 0.4 }, { wave: SQUARE, cents: 0, oct: -1, gain: 0.25 }], vib: { rate: 5.5, cents: 10, delay: 0.15 },
  }) },
  pad: { lo: 40, hi: 90, step: 6, rel: 0.5, atk: 0.12, cut: [1200, 4000], make: (f) => held(f, {
    atk: 0.4, loop: 2, stereo: true, voices: [-10, -4, 4, 10].map((c, i) => ({ wave: (h) => h ** -1.6, cents: c, pan: [-0.8, 0.5, -0.5, 0.8][i] })).concat({ wave: (h) => (h === 1 ? 1 : 0), gain: 0.6 }), cutoff: () => 900 + f * 3,
  }) },
  glass: { lo: 48, hi: 96, step: 6, rel: 0.6, atk: 0.06, make: (f) => held(f, { // airy bell pad
    atk: 0.5, loop: 2, stereo: true, voices: [{ wave: (h) => ({ 1: 1, 2: 0.25, 4: 0.18, 7: 0.05 })[h] || 0, cents: -5, pan: -0.7 }, { wave: (h) => ({ 1: 1, 3: 0.2, 5: 0.07 })[h] || 0, cents: 6, pan: 0.7 }], trem: { rate: 4, depth: 0.2, spread: 3 },
  }) },
  pluck: { lo: 45, hi: 98, step: 5, rel: 0.12, ring: true, cut: [2500, 10000], make: (f) => { // short synth pluck
    const s = held(f, { atk: 0.9, loop: 0.5, stereo: true, voices: [{ wave: SAW, cents: -7, pan: -0.6 }, { wave: SAW, cents: 7, pan: 0.6 }, { wave: SQUARE, gain: 0.5 }], cutoff: (t) => f + 6000 * Math.exp(-t / 0.05) + 500 * Math.exp(-t / 0.3), q: 1.3 });
    for (const c of s.ch) { for (let i = 0; i < c.length; i++) c[i] *= Math.exp(-i / SR / 0.22); }
    return { ch: s.ch.map((c) => fadeOut(c.slice(0, SR), 0.1)), f: s.f };
  } },
};

// ---------------------------------------------------------------- drums
const metal = (out, seed, n, lo, hi, tau, a) => { const r = rng(seed); modal(out, Array.from({ length: n }, () => { const u = r(); return [lo * (hi / lo) ** u, a * (0.4 + r()), tau * (0.4 + 0.9 * r()) * (1.25 - 0.6 * u), r() * 6]; })); return out; };
const hat = (dur, tau, seed, hz = 7200) => { const x = buf(dur); metal(x, seed, 26, 5200, 15000, tau * 0.8, 0.09); noise(x, decay(0.5, tau, 0.0006), [['hp', hz], ['hp', hz * 0.8]], seed + 1); return fadeOut(x, dur * 0.2); };
const kick = ({ f0 = 190, f1 = 52, bend = 0.028, tau = 0.13, click = 0.4, drv = 1.8, dur = 0.45, knock = 0.2 }) => {
  const x = buf(dur);
  sweep(x, (t) => f1 + (f0 - f1) * Math.exp(-t / bend) + 500 * Math.exp(-t / 0.0025), (t) => Math.min(1, t / 0.0006) * (t < 0.04 ? 1 : Math.exp(-(t - 0.04) / tau)));
  modal(x, [[f1 * 3.1, knock, 0.025]]);
  noise(x, decay(click, 0.0035), [['bp', 3200, 0.7]], 21);
  return fadeOut(drive(x, drv), 0.1);
};
const snare = ({ f = 190, body = 0.7, tone = 0.09, wires = 0.8, wt = 0.11, snap = 0.6, hz = 1500, dur = 0.42, seed = 31, room = 0.12 }) => {
  const x = buf(dur);
  sweep(x, (t) => f * (1 + 0.5 * Math.exp(-t / 0.008)), decay(body, tone));
  modal(x, [[f * 1.72, body * 0.45, tone * 0.6], [f * 2.4, body * 0.2, tone * 0.4]]);
  noise(x, (t) => wires * Math.min(1, t / 0.001) * Math.exp(-t / wt), [['hp', hz], ['lp', 11000]], seed);
  noise(x, decay(snap, 0.006), [['bp', 4200, 0.8]], seed + 1);
  noise(x, (t) => room * Math.min(1, t / 0.012) * Math.exp(-t / 0.16), [['bp', 1800, 0.5]], seed + 2);
  return fadeOut(drive(x, 1.5), 0.1);
};
const skin = (f, tau, slap, seed, bend = 0.18, dur = 0.5) => { // hand drums and toms
  const x = buf(dur);
  sweep(x, (t) => f * (1 + bend * Math.exp(-t / 0.02)), decay(1, tau));
  modal(x, [[f * 1.59, 0.35, tone2(tau)], [f * 2.3, 0.18, tau * 0.3], [f * 3.1, 0.08, tau * 0.2]]);
  noise(x, decay(slap, 0.007), [['bp', 1500 + f * 3, 0.7]], seed);
  return fadeOut(x, 0.08);
};
const tone2 = (t) => t * 0.45;
const clap = (seed, hz = 1300) => {
  const x = buf(0.4);
  for (const [at, a] of [[0, 0.6], [0.011, 0.7], [0.021, 0.8]]) noise(x, decay(a, 0.005), [['bp', hz, 0.9]], seed + at * 1000, at);
  noise(x, decay(1, 0.05), [['bp', hz * 1.1, 0.7], ['hp', 700]], seed + 9, 0.03);
  noise(x, decay(0.16, 0.13), [['bp', hz * 1.5, 0.5]], seed + 10, 0.03);
  return fadeOut(x, 0.1);
};

/** Drum sounds: name -> samples. */
export const DRUMS = {
  kickTight: () => kick({}),
  kickHouse: () => kick({ f0: 230, f1: 49, bend: 0.034, tau: 0.17, click: 0.5, drv: 2.4, dur: 0.5 }),
  kickDeep: () => kick({ f0: 150, f1: 44, bend: 0.045, tau: 0.3, click: 0.22, drv: 2, dur: 0.85, knock: 0.08 }),
  kickSoft: () => kick({ f0: 130, f1: 55, bend: 0.03, tau: 0.12, click: 0.16, drv: 1.2, dur: 0.4, knock: 0.1 }),
  kickStomp: () => { const x = kick({ f0: 170, f1: 62, tau: 0.12, click: 0.7, drv: 2.2, dur: 0.5 }); noise(x, (t) => 0.35 * Math.exp(-t / 0.05), [['bp', 380, 0.7]], 23); return fadeOut(x, 0.1); },
  snareFunk: () => snare({ f: 205, tone: 0.07, wt: 0.095 }),
  snareFat: () => snare({ f: 172, tone: 0.12, wt: 0.16, hz: 1100, room: 0.25, dur: 0.55, seed: 41 }),
  snarePop: () => snare({ f: 262, tone: 0.045, wt: 0.07, hz: 2200, snap: 0.8, body: 0.6, dur: 0.3, seed: 51 }),
  snareElectro: () => { const x = snare({ f: 185, tone: 0.09, wt: 0.17, hz: 1300, room: 0.3, dur: 0.5, seed: 61 }); const c = clap(66, 1500); for (let i = 0; i < c.length; i++) x[i] += c[i] * 0.55; return x; },
  // bone-dry and up close: no room at all, all crack and knock
  kickDry: () => kick({ f0: 210, f1: 58, bend: 0.018, tau: 0.075, click: 0.75, drv: 2.6, dur: 0.28, knock: 0.35 }),
  snareDry: () => { const x = snare({ f: 225, tone: 0.035, wt: 0.055, wires: 1.3, hz: 1700, snap: 1.6, body: 0.55, room: 0, dur: 0.2, seed: 35 }); return fadeOut(drive(x, 1.6), 0.05); },
  clapDry: () => { const x = buf(0.16); for (const [at, a] of [[0, 0.7], [0.009, 0.8], [0.017, 1]]) noise(x, decay(a, 0.006), [['bp', 1500, 0.8]], 84 + at * 1000, at); noise(x, decay(0.6, 0.022), [['bp', 1700, 0.7], ['hp', 800]], 88, 0.022); return fadeOut(x, 0.04); },
  pop: () => fadeOut(sweep(buf(0.12), (t) => 420 + 900 * (1 - Math.exp(-t / 0.012)), decay(1, 0.018, 0.002)), 0.03), // finger popped out of a cheek
  tongue: () => { const x = modal(buf(0.1), [[1150, 0.9, 0.009], [2350, 0.5, 0.006]]); return fadeOut(noise(x, decay(0.5, 0.003), [['bp', 1900, 1.4]], 175), 0.03); },
  brush: () => fadeOut(noise(buf(0.28), (t) => 0.7 * Math.min(1, t / 0.012) * Math.exp(-t / 0.07), [['bp', 3600, 0.5], ['hp', 1200]], 71), 0.05),
  rim: () => { const x = modal(buf(0.12), [[1720, 0.8, 0.009], [820, 0.6, 0.014], [2650, 0.3, 0.006]]); return fadeOut(noise(x, decay(0.4, 0.002), [['hp', 2000]], 72), 0.03); },
  clap: () => clap(81),
  snap: () => { const x = noise(buf(0.22), decay(0.9, 0.012), [['bp', 2300, 2]], 82); noise(x, decay(0.25, 0.05), [['bp', 2000, 1]], 83); return fadeOut(x, 0.05); },
  hat: () => hat(0.09, 0.018, 91),
  hatSoft: () => hat(0.08, 0.014, 92, 8800),
  hatPedal: () => hat(0.07, 0.01, 93, 6000),
  hatOpen: () => hat(0.55, 0.16, 94, 6800),
  ride: () => { const x = buf(1.6); metal(x, 101, 40, 2600, 13000, 0.55, 0.05); modal(x, [[3120, 0.12, 0.3], [4870, 0.1, 0.25]]); noise(x, decay(0.35, 0.006), [['hp', 6000]], 102); noise(x, decay(0.05, 0.4), [['hp', 7000]], 103); return fadeOut(x, 0.4); },
  bell: () => { const x = buf(1.2); modal(x, [[790, 0.4, 0.3], [1185, 0.3, 0.35], [2140, 0.35, 0.3], [3380, 0.3, 0.2], [5200, 0.2, 0.15]]); metal(x, 105, 20, 4000, 12000, 0.3, 0.04); return fadeOut(x, 0.3); },
  crash: () => { const x = buf(2.6); metal(x, 111, 70, 420, 14500, 0.8, 0.045); noise(x, (t) => 0.6 * Math.min(1, t / 0.002) * (0.5 * Math.exp(-t / 0.09) + 0.5 * Math.exp(-t / 0.6)), [['hp', 3200]], 112); return fadeOut(x, 0.8); },
  splash: () => { const x = buf(1.0); metal(x, 115, 50, 900, 14500, 0.28, 0.05); noise(x, decay(0.5, 0.16), [['hp', 4500]], 116); return fadeOut(x, 0.4); },
  tomHi: () => skin(196, 0.14, 0.4, 121), tomMid: () => skin(146, 0.17, 0.4, 122), tomLo: () => skin(98, 0.22, 0.4, 123, 0.2, 0.7),
  congaHi: () => skin(318, 0.1, 0.25, 131, 0.06), congaLo: () => skin(214, 0.15, 0.25, 132, 0.06), congaSlap: () => { const x = skin(420, 0.03, 1.1, 133, 0.05, 0.2); return x; },
  bongoHi: () => skin(520, 0.05, 0.35, 134, 0.05, 0.25), bongoLo: () => skin(390, 0.07, 0.3, 135, 0.05, 0.3),
  timbale: () => { const x = skin(440, 0.09, 0.8, 136, 0.04, 0.4); modal(x, [[1180, 0.3, 0.12], [1960, 0.2, 0.08], [2890, 0.12, 0.06]]); return x; },
  shaker: () => fadeOut(noise(buf(0.12), (t) => 0.8 * Math.sin(Math.PI * Math.min(1, t / 0.075)) ** 2, [['hp', 5200], ['lp', 12000]], 141), 0.02),
  tamb: () => { const x = buf(0.32); for (const [at, a] of [[0, 1], [0.018, 0.5]]) { const y = metal(buf(0.3), 151 + at * 100, 22, 5200, 14000, 0.06, 0.08 * a); const s = Math.round(at * SR); for (let i = 0; i + s < x.length && i < y.length; i++) x[i + s] += y[i]; } noise(x, decay(0.3, 0.03), [['hp', 7000]], 152); return fadeOut(x, 0.08); },
  sleigh: () => { const x = buf(0.4), r = rng(161); for (let k = 0; k < 7; k++) metal(x, 162 + k, 5, 4200, 11000, 0.07, 0.09 * (0.5 + r())); for (let k = 0; k < 5; k++) modal(x, [[5000 + r() * 5000, 0.15, 0.06]], 0.012 + r() * 0.05); return fadeOut(x, 0.1); },
  cowbell: () => { const x = modal(buf(0.4), [[562, 0.7, 0.09], [845, 0.8, 0.1], [1690, 0.3, 0.04], [2470, 0.2, 0.03]]); noise(x, decay(0.3, 0.003), [['bp', 3000, 1]], 171); return fadeOut(drive(x, 1.6), 0.08); },
  clave: () => fadeOut(modal(buf(0.2), [[2480, 1, 0.022], [4100, 0.12, 0.01]]), 0.04),
  block: () => fadeOut(noise(modal(buf(0.2), [[980, 1, 0.022], [1510, 0.5, 0.016], [2300, 0.2, 0.01]]), decay(0.2, 0.002), [['bp', 2500, 1]], 173), 0.04),
  triangle: () => fadeOut(modal(buf(1.4), [[4180, 0.5, 0.5], [6770, 0.35, 0.4], [9210, 0.2, 0.3], [11800, 0.1, 0.2]]), 0.3),
  guiro: () => { const x = buf(0.32); for (let k = 0; k < 22; k++) noise(x, decay(0.3 + 0.5 * (k / 22), 0.003), [['bp', 2600 + k * 60, 1.6]], 180 + k, 0.24 * (k / 22) ** 1.15); return fadeOut(x, 0.05); },
  scratch: () => fadeOut(noise(buf(0.2), (t) => Math.sin(Math.PI * Math.min(1, t / 0.15)) * 0.8, [['bp', (t) => 700 + 2600 * Math.sin(Math.PI * Math.min(1, t / 0.15)), 3]], 191), 0.03),
  // ---- transitions
  riser: () => { const x = buf(2.0); noise(x, (t) => 0.6 * (t / 2) ** 2, [['bp', (t) => 500 * 2 ** (t * 2), 1.1]], 201); return fadeOut(x, 0.01); },
  reverse: () => { const x = DRUMS.crash().subarray(0, Math.round(1.5 * SR)).slice().reverse(); return fadeOut(x, 0.01); },
  impact: () => { const x = buf(1.6); sweep(x, (t) => 38 + 70 * Math.exp(-t / 0.09), decay(1, 0.42)); noise(x, decay(0.5, 0.18), [['lp', 900]], 211); return fadeOut(drive(x, 1.6), 0.4); },
};

// lane -> [sound, gain, pan]. Kits only change the core lanes; percussion is shared.
const PERC = {
  r: ['rim', 0.6, 0.1], c: ['clap', 0.75, 0], n: ['snap', 0.7, 0.1], R: ['ride', 0.4, 0.3], b: ['bell', 0.45, 0.3], C: ['crash', 0.55, -0.2], S: ['splash', 0.5, 0.3],
  t1: ['tomHi', 0.8, -0.25], t2: ['tomMid', 0.85, 0.05], t3: ['tomLo', 0.95, 0.3],
  ch: ['congaHi', 0.6, 0.3], cl: ['congaLo', 0.65, 0.3], cs: ['congaSlap', 0.5, 0.3], bh: ['bongoHi', 0.5, -0.35], bl: ['bongoLo', 0.55, -0.35], ti: ['timbale', 0.45, -0.3],
  sh: ['shaker', 0.4, -0.3], tb: ['tamb', 0.4, 0.25], sl: ['sleigh', 0.45, 0.2], cb: ['cowbell', 0.4, -0.2], cv: ['clave', 0.4, 0.35], wb: ['block', 0.45, -0.4], tr: ['triangle', 0.22, 0.4], gu: ['guiro', 0.35, -0.4], sc: ['scratch', 0.4, 0.2], mp: ['pop', 0.5, -0.15], tc: ['tongue', 0.5, 0.2],
  ri: ['riser', 0.5, 0], rv: ['reverse', 0.45, 0], im: ['impact', 0.7, 0],
};
const core = (k, s, h = 'hat', o = 'hatOpen') => ({ ...PERC, k: [k, 0.5, 0], s: [s, 0.62, 0], h: [h, 0.4, 0.18], p: ['hatPedal', 0.35, 0.18], o: [o, 0.36, 0.18], B: ['brush', 0.5, 0] });
export const KITS = {
  funk: core('kickTight', 'snareFunk'),
  pop: core('kickTight', 'snareFat'),
  house: core('kickHouse', 'clap', 'hatSoft'),
  electro: core('kickHouse', 'snareElectro', 'hatSoft'),
  dnb: core('kickTight', 'snarePop', 'hatSoft'),
  deep: core('kickDeep', 'snarePop', 'hatSoft'),
  soft: core('kickSoft', 'rim', 'hatSoft'),
  stomp: core('kickStomp', 'snareFat'),
  dry: { ...core('kickDry', 'snareDry', 'hatSoft'), c: ['clapDry', 0.7, 0] },
};

/** Evens out loudness, so a track's gain means the same for every instrument. */
function level(ch) {
  let sum = 0; const n = Math.min(ch[0].length, Math.round(0.4 * SR));
  for (const c of ch) for (let i = 0; i < n; i++) sum += c[i] * c[i];
  const rms = Math.sqrt(sum / (n * ch.length)) || 1;
  return scale(ch, Math.min(0.2 / rms, 1.4 / (peak(ch) || 1)));
}

/** The sampled note nearest to a midi pitch. */
export function rootFor(inst, m) {
  const I = INSTRUMENTS[inst];
  return Math.max(I.lo, Math.min(I.hi, I.lo + Math.round((m - I.lo) / I.step) * I.step));
}
/** key: 'inst:brass:60' or 'drum:kickTight'. Returns { ch, loop?, f? }. */
export function makeSample(key) {
  const [kind, name, root] = key.split(':');
  if (kind === 'drum') { const x = DRUMS[name](); return { ch: [scale(x, 0.9 / (peak(x) || 1))] }; }
  const s = INSTRUMENTS[name].make(mtof(+root), +root);
  level(s.ch);
  return s;
}
/** Stereo reverb impulse: a short room or a longer hall. The top end dies first, as in a real space. */
export function impulse(sec = 1.5, seed = 7, bright = 6500) {
  return [0, 1].map((c) => {
    const x = buf(sec), r = rng(seed + c * 13), lp = filter('lp', bright), hp = filter('hp', 220);
    const pre = Math.round(0.012 * SR);
    for (let i = pre; i < x.length; i++) { const t = (i - pre) / SR; if (i % 32 === 0) lp.set(700 + bright * Math.exp(-t / (sec * 0.25))); x[i] = hp(lp(r() * 2 - 1)) * Math.exp((-6.2 * t) / sec) * Math.min(1, t / 0.004 + 0.2); }
    for (let k = 0; k < 9; k++) x[Math.round((0.008 + r() * 0.05) * SR)] += (r() < 0.5 ? -1 : 1) * 0.5 * (1 - k / 10); // early echoes
    let e = 0; for (let i = 0; i < x.length; i++) e += x[i] * x[i];
    return fadeOut(scale(x, 1 / Math.sqrt(e)), sec * 0.2);
  });
}
