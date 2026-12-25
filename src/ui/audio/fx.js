// One-shot sound effects, computed as sample arrays (see docs/AUDIO-GUIDE.md).
// Most are built the same way: a sharp start you can place, a body that says what it is, and a tail that moves in pitch.
// Tuned effects mostly use the C major pentatonic, so they also fit a minor song when tuned to its relative major.
import { SR, mtof, rng, buf, modal, decay, drive, fadeOut, peak, scale, table, makeSample } from './synth.js';

const { sin, cos, exp, min, max, PI } = Math, TAU = PI * 2;

// ---------------------------------------------------------------- layers
// Every layer helper adds to `ch` (1 or 2 channels) at time t, and stops working when the layer is over.
const mono = (sec) => [buf(sec)], wide = (sec) => [buf(sec), buf(sec)];
const cut = (c, t, dur) => c.subarray(Math.round(t * SR), Math.round((t + dur) * SR));
const side = (ch, i, pan) => (ch.length < 2 ? 1 : min(1, i ? 1 + pan : 1 - pan));

/** Swells to `a` at `at` (0..1 of the way) and is back to exactly 0 after `dur`. */
const hump = (a, dur, at = 0.3) => (t) => (t >= dur ? 0 : a * (t < at * dur ? sin((PI / 2) * (t / (at * dur))) : cos((PI / 2) * ((t - at * dur) / (dur - at * dur)))) ** 2);
/** Slides from a to b in `dur`, then stays. curve < 1 starts fast, > 1 starts slow. */
const slide = (a, b, dur, curve = 1) => (t) => a * (b / a) ** (min(1, t / dur) ** curve);
/** Slides through [time, value] points. */
const path = (...pts) => (t) => { let k = 1; while (k < pts.length - 1 && t > pts[k][0]) k++; const [t0, a] = pts[k - 1], [t1, b] = pts[k]; return a * (b / a) ** max(0, min(1, (t - t0) / (t1 - t0))); };

const SINE = (h) => (h === 1 ? 1 : 0), SAW = (h) => 1 / h, SQUARE = (h) => (h % 2 ? 1.2 / h : 0), SOFT = (h) => h ** -2, WHISTLE = (h) => [0, 1, 0.12, 0.06][h] || 0;
const REED = (h) => (1.4 * sin(PI * h * 0.22)) / h, VOX = (h) => h ** -1.1, SQUEAK = (h) => h ** -1.35, RUBBER = (h) => [0, 1, 0.5, 0.35, 0.12][h] || 0, TWANG = (h) => h ** -0.7;
const tables = new Map();
/** A band-limited waveform for notes up to fTop Hz, starting at phase ph (0..1). */
function wave(level, fTop, ph = 0) {
  if (!tables.has(level)) tables.set(level, new Map());
  const m = tables.get(level), n = min(160, Math.floor(15000 / fTop));
  if (!m.has(n)) m.set(n, table(level, fTop));
  return { tb: m.get(n), ph };
}
const SIN = wave(SINE, 7000);
// Pitch, loudness and filters are worked out every STEP samples and drawn as straight lines between, which is what
// makes 60 layered sounds cheap enough for a phone.
const STEP = 16;
/** Adds an oscillator to `out`. freq (Hz) and env are functions of time. */
function osc(out, freq, env, { tb, ph } = SIN, g = 1) {
  const n = out.length, k = 2048 / SR;
  let p = ph * 2048, f = freq(0) * k, e = env(0) * g;
  for (let i = 0; i < n; i += STEP) {
    const t = (i + STEP) / SR, f1 = freq(t) * k, e1 = env(t) * g, df = (f1 - f) / STEP, de = (e1 - e) / STEP, to = min(n, i + STEP);
    for (let j = i; j < to; j++) { const q = p | 0, a = tb[q]; out[j] += (a + (tb[q + 1] - a) * (p - q)) * e; p += f; if (p >= 2048) p -= 2048; f += df; e += de; }
    f = f1; e = e1;
  }
}
/** Filters `x` in place. fc: Hz, or a function of time. */
function pass(x, type, fc, q = 0.707) {
  const fn = typeof fc === 'function' ? fc : null, k = 1 / q, lp = type === 'lp' ? 1 : 0, bp = type === 'bp' ? k : 0, hp = type === 'hp' ? 1 : 0, n = x.length;
  let s1 = 0, s2 = 0, a1 = 0, a2 = 0, a3 = 0;
  for (let i = 0; i < n; i += STEP) {
    if (fn || !i) { const g = Math.tan((PI * min(fn ? fn(i / SR) : fc, SR * 0.45)) / SR); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }
    for (let j = i, to = min(n, i + STEP); j < to; j++) {
      const v = x[j], v3 = v - s2, v1 = a1 * s1 + a2 * v3, v2 = s2 + a2 * s1 + a3 * v3;
      s1 = 2 * v1 - s1; s2 = 2 * v2 - s2; x[j] = lp * v2 + bp * v1 + hp * (v - k * v1 - v2);
    }
  }
  return x;
}
/** Filters side by side: replaces x by its own level `dry` plus each [type, hz, q, gain]. Peaks like these make vowels. */
function peaks(x, dry, list) {
  const src = x.slice(); for (let i = 0; i < x.length; i++) x[i] *= dry;
  for (const [type, f, q, g] of list) { const y = pass(src.slice(), type, f, q); for (let i = 0; i < x.length; i++) x[i] += y[i] * g; }
  return x;
}
/** freq: Hz or a function of t. */
function tone(ch, t, dur, freq, env, w, pan = 0) {
  const f = typeof freq === 'function' ? freq : () => freq;
  ch.forEach((c, i) => osc(cut(c, t, dur), f, env, w, side(ch, i, pan)));
}
let white = null; // three seconds of noise, read from a different place by every layer
function grit(out, env, chain, seed, g = 1) {
  if (!white) { const r = rng(7); white = new Float32Array(1 << 17); for (let i = 0; i < white.length; i++) white[i] = r() * 2 - 1; }
  const n = out.length, y = new Float32Array(n), s = Math.imul(seed | 0, 7919) & 131071;
  for (let i = 0; i < n; i++) y[i] = white[(i + s) & 131071];
  for (const [type, f, q] of chain) pass(y, type, f, q);
  let e = env(0) * g;
  for (let i = 0; i < n; i += STEP) { const e1 = env((i + STEP) / SR) * g, de = (e1 - e) / STEP, to = min(n, i + STEP); for (let j = i; j < to; j++) { out[j] += y[j] * e; e += de; } e = e1; }
}
/** Filtered noise, different in each ear so it sounds wide. */
const hiss = (ch, t, dur, env, chain, seed, pan = 0) => ch.forEach((c, i) => grit(cut(c, t, dur), env, chain, seed + i * 501, side(ch, i, pan)));
/** A quick burst of noise that dies away. */
const puff = (ch, t, a, tau, chain, seed, pan = 0, atk = 0.0008) => hiss(ch, t, tau * 7, decay(a, tau, atk), chain, seed, pan);
const ring = (ch, t, parts, pan = 0) => ch.forEach((c, i) => { const g = side(ch, i, pan); modal(c, parts.map(([f, a, tau]) => [f * (i ? 1.0012 : 1), a * g, tau]), t); });
/** The game's own bell: half music box, half marimba, with a second bar slightly out of tune so it shimmers. m: midi note. */
const ding = (ch, t, m, a, tau = 0.2, pan = 0) => {
  const f = mtof(m);
  ring(ch, t, [[f, a * 0.8, tau], [f * 1.0045, a * 0.32, tau * 1.2], [f * 2.003, a * 0.24, tau * 0.7], [f * 3.01, a * 0.13, tau * 0.45], [f * 3.98, a * 0.22, tau * 0.25], [f * 6.7, a * 0.1, 0.03], [f * 9.1, a * 0.06, 0.02]], pan);
  puff(ch, t, a * 0.22, 0.0025, [['bp', 3200, 0.8]], m, pan); // the mallet
};
/** A drop or bubble: a short sine that jumps up in pitch. */
const blip = (ch, t, f0, f1, dur, a, pan = 0) => tone(ch, t, dur, slide(f0, f1, dur), hump(a, dur, 0.15), undefined, pan);
/** A kick-like thump from f0 down to f1. */
const thump = (ch, t, a, f0, f1, tau, bend = 0.025) => tone(ch, t, tau * 7, (u) => f1 + (f0 - f1) * exp(-u / bend), decay(a, tau, 0.0015));
const drums = {};
function drum(ch, t, name, g, pan = 0, rate = 1) {
  const x = (drums[name] ||= makeSample('drum:' + name).ch[0]), s = Math.round(t * SR);
  ch.forEach((c, i) => { const k = g * side(ch, i, pan), n = min(c.length - s, Math.floor((x.length - 1) / rate)); for (let j = 0; j < n; j++) { const p = j * rate, q = p | 0; c[s + j] += k * (x[q] + (x[q + 1] - x[q]) * (p - q)); } });
}
const add = (ch, t, ys, g = 1) => { const s = Math.round(t * SR); ch.forEach((c, i) => { const y = ys[i % ys.length], n = min(y.length, c.length - s); for (let j = 0; j < n; j++) c[s + j] += y[j] * g; }); };

/** A brass section stab: bright at the start, mellow after. notes: midi. */
function horn(ch, t, dur, notes, a, { open = 3400, rel = 0.08, scoop = 0.03, vib = 0, grow = 0 } = {}) {
  const n = dur + rel, ys = ch.map(() => buf(n));
  const env = (u) => min(1, u / 0.012) * (0.7 + 0.3 * exp(-u / 0.07) + grow * (u / dur)) * (u > dur ? max(0, 1 - (u - dur) / rel) ** 2 : 1);
  notes.forEach((m, k) => {
    const f = mtof(m), lo = f < 135 ? 0.7 : 1;
    ys.forEach((y, i) => { for (const c of ch.length < 2 ? [-6, 6] : i ? [8, -3] : [-8, 2]) { const fc = f * 2 ** (c / 1200); osc(y, (u) => fc * (1 - scoop * exp(-u / 0.028) + vib * sin(TAU * 5.4 * u) * min(1, u / 0.35)), env, wave(SAW, f * 1.02, ((k * 7 + c * 3 + 60) % 17) / 17), lo); } });
  });
  const top = mtof(max(...notes));
  for (const y of ys) {
    pass(pass(y, 'lp', (u) => top * 0.9 + 300 + open * (1 - exp(-u / 0.018)) * (0.5 + 0.5 * exp(-u / 0.16) + grow * (u / dur)), 0.8), 'hp', 110);
    peaks(y, 1, [['bp', 2300, 0.8, 1.1]]); // the bell of the horn, what makes brass cut through
    drive(scale(y, 0.55 / Math.sqrt(notes.length)), 1.3);
  }
  add(ch, t, ys, a);
}
/** Someone in the crowd, or a grunt: a buzzy voice through moving vowels. vowels: two sets of [f1, f2, f3]. */
function voice(ch, t, dur, freq, env, [va, vb], pan = 0, breath = 0.06, seed = 1) {
  const x = buf(dur); let fTop = 0; for (let u = 0; u < dur; u += 0.03) fTop = max(fTop, freq(u));
  osc(x, freq, env, wave(VOX, fTop)); grit(x, env, [], seed, breath);
  peaks(x, 0, va.map((f, i) => ['bp', slide(f, vb[i], dur), [5, 6, 7][i], [0.9, 1.1, 0.8][i]]));
  ch.forEach((c, i) => add([c], t, [x], side(ch, i, pan)));
}
/** Random little hits: hit(time, random, k) for k in 0..n-1, spread from `from` to `to`, denser at the start. */
const scatter = (n, from, to, seed, hit, bunch = 1.8) => { const r = rng(seed); for (let k = 0; k < n; k++) hit(from + (to - from) * ((k + r()) / n) ** bunch, r, k); };
/** Rubber on tarmac: a wavering squeal inside a rush of noise. */
function skid(ch, t, dur, env, hz, seed) {
  const r = rng(seed), w = [r() * 6, r() * 6, r() * 6];
  tone(ch, t, dur, (u) => hz(u) * (1 + 0.035 * sin(u * 61 + w[0]) + 0.03 * sin(u * 113 + w[1]) + 0.02 * sin(u * 239 + w[2])), (u) => 0.4 * env(u), wave(RUBBER, 2000));
  hiss(ch, t, dur, (u) => 1.1 * env(u), [['bp', (u) => hz(u) * 1.1, 3]], seed); hiss(ch, t, dur, (u) => 0.35 * env(u), [['bp', (u) => hz(u) * 2.4, 2]], seed + 1);
}

/** Last step for every effect: no rumble or offset, same peak, no silent end, no clicks. */
function done(ch, fade = 0.03) {
  for (const c of ch) pass(c, 'hp', 32);
  scale(ch, 0.9 / (peak(ch) || 1));
  let end = ch[0].length - 1;
  while (end > 400 && ch.every((c) => Math.abs(c[end]) < 0.014)) end--;
  return { ch: ch.map((c) => { const y = c.slice(0, end + 1); for (let i = 0; i < 10; i++) y[i] *= i / 10; return fadeOut(y, min(fade, y.length / SR / 4)); }) };
}
const fx = (vol, make, { n = 1, vary = 0, tuned = false, rev = 0.1, fade, ...more } = {}) => ({ vol, n, vary, tuned, rev, ...more, make: (v = 0) => done(make(v), fade) });
const softClip = (ch, k = 1.5) => { scale(ch, 1 / (peak(ch) || 1)); ch.forEach((c) => drive(c, k)); return ch; };

// ---------------------------------------------------------------- the effects
// midi notes used below: C4 60, G4 67, C5 72, D5 74, E5 76, G5 79, A5 81, C6 84, D6 86, E6 88, G6 91, C7 96
export const FX = {
  // ---- menus: small, round and wooden
  move: fx(0.18, () => { const ch = mono(0.09); ring(ch, 0, [[990, 1, 0.011], [1980, 0.18, 0.006], [3900, 0.1, 0.003]]); tone(ch, 0, 0.03, slide(560, 900, 0.02), hump(0.35, 0.03, 0.2)); return ch; }, { vary: 0.5, rev: 0.02 }),
  ok: fx(0.35, () => { const ch = mono(0.42);
    blip(ch, 0, 420, 900, 0.045, 0.5); ding(ch, 0.004, 79, 0.6, 0.06); ding(ch, 0.062, 84, 0.8, 0.09); ding(ch, 0.062, 91, 0.2, 0.07);
    return ch; }, { tuned: true, rev: 0.12 }),
  back: fx(0.35, () => { const ch = mono(0.34);
    ding(ch, 0, 79, 0.55, 0.05); ding(ch, 0.06, 74, 0.6, 0.07); tone(ch, 0.055, 0.12, slide(620, 300, 0.1), hump(0.4, 0.12, 0.12));
    return ch; }, { tuned: true, rev: 0.08 }),
  pick: fx(0.29, () => { const ch = mono(0.4); // a cork pop with a sparkle on top
    tone(ch, 0, 0.05, slide(330, 1250, 0.035, 1.4), hump(1, 0.05, 0.35)); puff(ch, 0.028, 0.3, 0.004, [['bp', 2600, 1]], 11);
    ding(ch, 0.035, 88, 0.45, 0.07); ding(ch, 0.075, 91, 0.35, 0.08);
    return ch; }, { tuned: true, rev: 0.12 }),
  join: fx(0.45, () => { const ch = mono(0.8); // "bloop-bleep, hello!"
    [[0, 72, 260], [0.09, 79, 390], [0.18, 76, 330], [0.27, 84, 520]].forEach(([t, m, f], i) => { blip(ch, t, f, f * 2, 0.06, 0.4); ding(ch, t + 0.01, m, 0.5 + i * 0.08, 0.07 + i * 0.02); });
    ding(ch, 0.29, 91, 0.18, 0.12); return ch; }, { tuned: true, rev: 0.2 }),
  step: fx(0.43, () => { const ch = mono(0.95); // a pencil tick, then a proud little run
    puff(ch, 0, 0.5, 0.012, [['bp', 2200, 1]], 14); puff(ch, 0.045, 0.7, 0.018, [['bp', 3300, 1]], 15);
    [79, 84, 86, 91].forEach((m, i) => ding(ch, 0.07 + i * 0.065, m, 0.6, i === 3 ? 0.16 : 0.08));
    [96, 100, 103].forEach((m, i) => ding(ch, 0.34 + i * 0.05, m, 0.16, 0.09));
    return ch; }, { tuned: true, rev: 0.25 }),

  // ---- the start: 3, 2, 1 climb the dominant, so GO lands home
  count: fx(0.61, (v) => { const ch = mono(0.62), m = [67, 69, 71][v];
    thump(ch, 0, 0.9, 190, 62, 0.075); drum(ch, 0, 'clap', 0.18 + v * 0.12);
    horn(ch, 0, 0.13 + v * 0.02, [55, m, 74, ...(v > 1 ? [77] : [])], 0.75 + v * 0.1, { open: 2600 + v * 1100, rel: 0.12 });
    ding(ch, 0, m + 12, 0.42, 0.11); ding(ch, 0, m + 24, 0.1 + v * 0.05, 0.08);
    return softClip(ch, 1.4); }, { n: 3, tuned: true, rev: 0.25 }),
  go: fx(0.79, () => { const ch = wide(1.4);
    thump(ch, 0, 1.1, 210, 48, 0.16, 0.035); drum(ch, 0, 'snareFat', 0.35);
    // engines leaping off the line
    const y = wide(0.75); tone(y, 0, 0.75, path([0, 62], [0.16, 150], [0.75, 235]), hump(0.9, 0.75, 0.12), wave(REED, 240)); tone(y, 0, 0.75, path([0, 94], [0.16, 226], [0.75, 350]), hump(0.4, 0.75, 0.15), wave(SAW, 360));
    y.forEach((c) => drive(pass(c, 'bp', 700, 0.6), 2.2)); add(ch, 0, y, 0.34);
    horn(ch, 0, 0.1, [60, 67, 72, 76], 0.8, { open: 4200 }); horn(ch, 0.15, 0.62, [48, 60, 67, 72, 76, 79], 1.15, { open: 4800, rel: 0.3, vib: 0.004 });
    drum(ch, 0.15, 'crash', 0.95, 0, 1.05); thump(ch, 0.15, 0.7, 170, 52, 0.12); hiss(ch, 0, 0.8, hump(0.22, 0.8, 0.2), [['bp', slide(700, 4200, 0.5), 0.8]], 21);
    [84, 86, 88, 91, 93, 96, 98, 100, 103, 105, 108].forEach((m, i) => ding(ch, 0.24 + i * 0.075, m, 0.34, 0.14, i % 2 ? 0.7 : -0.7));
    return softClip(ch, 1.5); }, { tuned: true, rev: 0.25, fade: 0.25 }),
  riser: fx(0.84, () => { const ch = mono(1.0), up = (t) => min(1, t / 0.02) * (0.07 + 0.93 * t ** 2); // stops dead at 1.0 s, where GO hits
    hiss(ch, 0, 1, (t) => 0.8 * up(t), [['bp', slide(420, 6500, 1), 1.3]], 31);
    tone(ch, 0, 1, slide(98, 392, 1, 1.5), (t) => 0.28 * up(t) * (0.55 + 0.45 * sin(TAU * (6 * t + 7 * t * t))), wave(SAW, 392));
    tone(ch, 0, 1, slide(147, 588, 1, 1.5), (t) => 0.16 * up(t), wave(SQUARE, 590));
    for (let k = 0, t = 0.3; t < 0.98; k++) { drum(ch, t, 'snarePop', 0.05 + 0.3 * up(t), 0, 1.1 + t * 0.3); t += 0.085 - 0.045 * t; }
    return ch; }, { rev: 0.15, fade: 0.012 }),

  // ---- items
  box: fx(0.81, () => { const ch = mono(0.85); // a candy-glass cube bursts
    thump(ch, 0, 0.6, 420, 150, 0.03, 0.012); puff(ch, 0, 0.9, 0.007, [['hp', 2500]], 41); puff(ch, 0.004, 0.45, 0.06, [['hp', 4200]], 42);
    scatter(30, 0, 0.34, 43, (t, r) => { const f = 2100 * 4.2 ** r(), a = 0.42 * exp(-t / 0.16) * (0.4 + r()); ring(ch, t, [[f, a, 0.018 + 0.05 * r()], [f * 1.51, a * 0.5, 0.02]]); }, 2.4);
    [84, 88, 91, 96].forEach((m, i) => ding(ch, 0.045 + i * 0.05, m, 0.42, 0.11));
    return ch; }, { tuned: true, rev: 0.22, vary: 0.2 }),
  rollTick: fx(0.25, () => { const ch = mono(0.07); ring(ch, 0, [[1320, 0.8, 0.007], [2710, 0.35, 0.004]]); puff(ch, 0, 0.25, 0.002, [['bp', 3400, 1]], 51); return ch; }, { vary: 0.4, rev: 0.03 }),
  rollStop: fx(0.48, () => { const ch = mono(0.95); // clunk, DING
    ring(ch, 0, [[430, 0.6, 0.018], [980, 0.4, 0.012]]); puff(ch, 0, 0.4, 0.004, [['bp', 1800, 1]], 55);
    ding(ch, 0.035, 84, 0.65, 0.17); ding(ch, 0.035, 91, 0.45, 0.15); ding(ch, 0.075, 96, 0.35, 0.13); ding(ch, 0.12, 100, 0.12, 0.1);
    return ch; }, { tuned: true, rev: 0.22 }),
  boost: fx(0.92, () => { const ch = wide(0.95);
    thump(ch, 0, 0.9, 230, 55, 0.09, 0.03); puff(ch, 0, 0.8, 0.045, [['lp', 2400]], 61);
    hiss(ch, 0, 0.85, hump(1.5, 0.85, 0.13), [['bp', path([0, 600], [0.14, 3400], [0.85, 1000]), 0.9]], 62); hiss(ch, 0, 0.5, hump(0.42, 0.5, 0.2), [['hp', 5200]], 63);
    // the roar: a rough note that leaps up and hangs on, chopped by the exhaust
    const y = wide(0.85), f = path([0, 82], [0.17, 236], [0.45, 212], [0.85, 138]);
    tone(y, 0, 0.85, f, hump(0.8, 0.85, 0.16), wave(SAW, 240)); tone(y, 0, 0.85, (t) => f(t) * 1.507, hump(0.45, 0.85, 0.16), wave(REED, 360));
    y.forEach((c) => drive(pass(c, 'bp', 800, 0.6), 2.8)); add(ch, 0, y, 0.38);
    tone(ch, 0, 0.3, slide(330, 1320, 0.17, 0.8), hump(0.2, 0.3, 0.3), wave(REED, 1330), -0.4); // the kick in your back
    // turbo spooling up, then letting go: "psh-sh-sh"
    tone(ch, 0.02, 0.6, path([0, 1300], [0.24, 3300], [0.6, 2300]), hump(0.17, 0.6, 0.4), wave(WHISTLE, 3300), 0.3);
    hiss(ch, 0.58, 0.36, (t) => 0.5 * exp(-t / 0.1) * min(1, t / 0.004) * (0.5 + 0.5 * cos(TAU * 23 * t)), [['bp', 4000, 0.8]], 64, -0.3);
    return softClip(ch, 1.5); }, { rev: 0.12, vary: 0.4, fade: 0.08 }),
  pad: fx(0.59, () => { const ch = mono(0.6); // "zwip!"
    thump(ch, 0, 0.7, 260, 80, 0.05, 0.02);
    tone(ch, 0, 0.26, slide(240, 1750, 0.2, 0.8), hump(0.42, 0.26, 0.25), wave(REED, 1800)); tone(ch, 0.035, 0.26, slide(360, 2600, 0.2, 0.8), hump(0.2, 0.26, 0.25), wave(SQUARE, 2600), 0.6);
    hiss(ch, 0, 0.55, hump(0.8, 0.55, 0.2), [['bp', path([0, 800], [0.2, 4600], [0.55, 1800]), 1]], 71);
    [0.12, 0.16, 0.2].forEach((t, i) => ring(ch, t, [[2349 * 1.335 ** i, 0.13, 0.05]], [-0.6, 0.6, 0][i]));
    return softClip(ch, 1.3); }, { rev: 0.1, vary: 0.5, fade: 0.06 }),
  miniBlue: fx(0.47, () => { const ch = mono(0.5); // blue sparks let go: a snappy puff
    puff(ch, 0, 0.8, 0.012, [['hp', 1800]], 81); thump(ch, 0, 0.7, 240, 85, 0.045, 0.02);
    hiss(ch, 0, 0.45, hump(0.7, 0.45, 0.16), [['bp', path([0, 900], [0.12, 3200], [0.45, 1300]), 1]], 82);
    tone(ch, 0, 0.2, slide(523, 1046, 0.1, 0.7), hump(0.4, 0.2, 0.2), wave(SQUARE, 1050));
    return softClip(ch, 1.3); }, { rev: 0.1, vary: 0.4, fade: 0.06 }),
  miniOrange: fx(0.76, () => { const ch = mono(0.75); // the bigger one: double kick-out and more fire
    puff(ch, 0, 0.9, 0.018, [['hp', 1500]], 85); thump(ch, 0, 1, 240, 60, 0.08, 0.03); puff(ch, 0.07, 0.5, 0.03, [['bp', 1400, 0.8]], 86);
    hiss(ch, 0, 0.72, hump(0.85, 0.72, 0.15), [['bp', path([0, 700], [0.15, 3900], [0.72, 1000]), 0.9]], 87);
    tone(ch, 0, 0.22, slide(523, 1046, 0.09, 0.7), hump(0.34, 0.22, 0.2), wave(SQUARE, 1050), -0.4); tone(ch, 0.075, 0.3, slide(784, 1568, 0.1, 0.7), hump(0.34, 0.3, 0.2), wave(SQUARE, 1570), 0.4);
    tone(ch, 0, 0.6, path([0, 90], [0.15, 200], [0.6, 130]), hump(0.4, 0.6, 0.15), wave(REED, 200));
    scatter(10, 0.05, 0.45, 88, (t, r) => puff(ch, t, 0.35 * r(), 0.003, [['hp', 3500]], 89 + t * 999, r() * 2 - 1));
    return softClip(ch, 1.5); }, { rev: 0.12, vary: 0.4, fade: 0.08 }),
  driftBlue: fx(0.42, () => { const ch = mono(0.3);
    scatter(7, 0, 0.09, 91, (t, r) => puff(ch, t, 0.3 + 0.3 * r(), 0.0025, [['bp', 3000 + 3000 * r(), 1.5]], 92 + t * 999));
    blip(ch, 0, 700, 1500, 0.05, 0.25); ding(ch, 0.02, 84, 0.6, 0.055); ding(ch, 0.02, 91, 0.3, 0.045);
    return ch; }, { tuned: true, rev: 0.08 }),
  driftOrange: fx(0.47, () => { const ch = mono(0.4);
    scatter(12, 0, 0.15, 95, (t, r) => puff(ch, t, 0.3 + 0.4 * r(), 0.003, [['bp', 2600 + 3800 * r(), 1.5]], 96 + t * 999));
    blip(ch, 0, 800, 2100, 0.06, 0.3); ding(ch, 0.015, 84, 0.45, 0.05); ding(ch, 0.06, 88, 0.6, 0.07); ding(ch, 0.06, 96, 0.35, 0.065);
    return ch; }, { tuned: true, rev: 0.1 }),
  zapFire: fx(0.38, () => { const ch = mono(0.55); // "pyeww"
    thump(ch, 0, 0.35, 300, 90, 0.04, 0.02); puff(ch, 0, 0.3, 0.01, [['hp', 2500]], 101);
    const f = (t) => 190 + 2500 * exp(-t / 0.075) + 160 * sin(TAU * 34 * t) * exp(-t / 0.2);
    tone(ch, 0, 0.45, f, (t) => 0.62 * min(1, t / 0.002) * exp(-t / 0.13), wave(REED, 2700)); tone(ch, 0.02, 0.45, (t) => f(t) * 1.5, (t) => 0.22 * min(1, t / 0.004) * exp(-t / 0.1), wave(SQUARE, 3900));
    scatter(12, 0.02, 0.35, 102, (t, r) => puff(ch, t, 0.4 * r() * exp(-t / 0.2), 0.003, [['bp', 4200, 1.2]], 103 + t * 999));
    return softClip(ch, 1.6); }, { rev: 0.18, vary: 0.7, fade: 0.08 }),
  zapHit: fx(1, () => { const ch = mono(0.8), r = rng(111), st = Array.from({ length: 40 }, () => 0.7 + 1.1 * r()); // "bzzZAP-zap-zp"
    puff(ch, 0, 1, 0.014, [['hp', 900]], 112); thump(ch, 0, 0.8, 260, 75, 0.07);
    const gate = (t) => (0.35 + 0.65 * (sin(TAU * (31 * t - 14 * t * t)) > -0.2 ? 1 : 0)) * exp(-t / 0.22) * min(1, t / 0.002);
    const y = mono(0.75); tone(y, 0, 0.75, (t) => 260 * exp(-t / 0.7) * st[min(39, (t * 52) | 0)], (t) => 0.8 * gate(t), wave(REED, 500)); hiss(y, 0, 0.75, (t) => 0.5 * gate(t), [['bp', 3300, 0.9]], 113);
    pass(y[0], 'lp', 6500); add(ch, 0, y, 0.8);
    tone(ch, 0.03, 0.6, (t) => 150 + 1150 * exp(-t / 0.16) + 60 * sin(TAU * 19 * t), hump(0.32, 0.6, 0.06), wave(SQUARE, 1300));
    return softClip(ch, 1.4); }, { rev: 0.15, vary: 0.5, fade: 0.12 }),
  spin: fx(0.4, () => { const ch = mono(1.15); // bonk, then a dizzy slide whistle over squealing tyres
    ring(ch, 0, [[330, 0.45, 0.03], [745, 0.3, 0.02], [1420, 0.14, 0.012]]); thump(ch, 0, 0.3, 180, 80, 0.05);
    const f = (t) => slide(1500, 470, 1, 0.85)(t) * (1 + (0.1 + 0.12 * t) * sin(TAU * (7.5 * t - 1.6 * t * t)));
    tone(ch, 0.03, 1.05, f, hump(0.34, 1.05, 0.08), wave(WHISTLE, 1700)); hiss(ch, 0.03, 1.0, hump(0.35, 1.0, 0.1), [['bp', f, 5]], 121);
    skid(ch, 0.02, 0.75, (t) => 0.5 * hump(1, 0.75, 0.1)(t) * (0.6 + 0.4 * sin(TAU * 5 * t + 1)), slide(1250, 780, 0.75), 122);
    return softClip(ch, 1.3); }, { rev: 0.12, vary: 0.4, fade: 0.08 }),
  lob: fx(0.62, () => { const ch = mono(0.62); // "thoonk" and away it whistles
    thump(ch, 0, 0.6, 330, 95, 0.055, 0.02); ring(ch, 0, [[262, 0.3, 0.05], [540, 0.2, 0.03]]); puff(ch, 0, 0.45, 0.02, [['bp', 700, 0.8]], 131);
    tone(ch, 0.05, 0.52, path([0, 480], [0.3, 1050], [0.52, 960]), (t) => 0.4 * hump(1, 0.52, 0.25)(t) * (0.85 + 0.15 * sin(TAU * 13 * t)), wave(WHISTLE, 1100));
    hiss(ch, 0.05, 0.5, (t) => 0.12 * hump(1, 0.5, 0.3)(t) * (0.6 + 0.4 * sin(TAU * 41 * t)), [['hp', 5500]], 132);
    return ch; }, { rev: 0.12, vary: 0.5, fade: 0.06 }),
  boom: fx(0.99, () => { const ch = wide(1.4);
    puff(ch, 0, 1, 0.006, [['hp', 1200]], 141); puff(ch, 0, 1.6, 0.05, [['lp', 6000], ['hp', 250]], 142);
    thump(ch, 0, 1, 230, 46, 0.17, 0.05); thump(ch, 0.01, 0.8, 460, 110, 0.13, 0.05);
    hiss(ch, 0, 1.5, (t) => 3 * min(1, t / 0.004) * exp(-t / 0.2), [['lp', (t) => 420 + 3600 * exp(-t / 0.16), 0.8], ['hp', 160]], 143);
    hiss(ch, 0.05, 1.5, (t) => 1.7 * min(1, t / 0.05) * exp(-t / 0.36) * (0.65 + 0.35 * sin(TAU * (7 * t + 1.5 * sin(9 * t)))), [['bp', 330, 0.7]], 144);
    softClip(ch, 2.4);
    // bits and pieces raining down
    scatter(26, 0.14, 1.15, 145, (t, r) => { const a = 0.5 * exp(-t / 0.55) * (0.3 + r()), p = r() * 1.8 - 0.9; puff(ch, t, a, 0.006 + 0.012 * r(), [['bp', 700 + 2800 * r(), 1.6]], 146 + t * 999, p); if (r() < 0.45) ring(ch, t, [[500 + 1500 * r(), a * 0.6, 0.02]], p); }, 1.4);
    return ch; }, { rev: 0.3, vary: 0.6, fade: 0.35 }),
  shieldUp: fx(0.62, () => { const ch = mono(0.95); // a bubble is blown up around you
    const f = slide(210, 880, 0.42, 1.3); blip(ch, 0, 330, 760, 0.05, 0.55);
    tone(ch, 0, 0.52, (t) => f(t) * (1 + 0.07 * sin(TAU * (9 + 12 * t) * t)), hump(0.7, 0.52, 0.3), wave(SOFT, 900)); blip(ch, 0.4, 700, 1500, 0.06, 0.45);
    hiss(ch, 0, 0.6, hump(0.22, 0.6, 0.6), [['bp', slide(900, 5000, 0.5), 1.4]], 151);
    [84, 91, 86, 96, 98].forEach((m, i) => ding(ch, 0.36 + i * 0.05, m, 0.3 - i * 0.03, 0.17));
    return ch; }, { tuned: true, rev: 0.28, fade: 0.1 }),
  shieldPop: fx(0.81, () => { const ch = mono(0.75); // boink off the bubble, and it pops
    ring(ch, 0, [[620, 0.7, 0.06], [1510, 0.4, 0.07], [2890, 0.3, 0.05], [4470, 0.14, 0.04]]); thump(ch, 0, 0.6, 240, 110, 0.04);
    tone(ch, 0.05, 0.045, slide(420, 1900, 0.04, 1.5), hump(1, 0.045, 0.5)); puff(ch, 0.085, 0.8, 0.009, [['bp', 2400, 0.7]], 161);
    scatter(11, 0.11, 0.5, 162, (t, r) => { const f = 900 + 1500 * r(); blip(ch, t, f, f * 1.7, 0.03 + 0.02 * r(), 0.35 * exp(-t / 0.3)); }, 1.3);
    ding(ch, 0.1, 86, 0.3, 0.12); ding(ch, 0.16, 81, 0.24, 0.12);
    return ch; }, { rev: 0.25, vary: 0.3, fade: 0.06 }),
  bee: fx(0.82, () => { const ch = mono(0.98), y = mono(0.95); // winds up, buzzes at you, and is off into the distance
    const f = path([0, 150], [0.1, 235], [0.2, 205], [0.34, 300], [0.55, 285], [0.95, 205]), wob = (t) => 1 + 0.05 * sin(TAU * 11 * t) + 0.03 * sin(TAU * 27 * t);
    const e = (t) => min(1, t / 0.03) * (1 - 0.55 * exp(-(((t - 0.2) / 0.035) ** 2))) * (t < 0.4 ? 1 : exp(-(t - 0.4) / 0.19));
    tone(y, 0, 0.95, (t) => f(t) * wob(t), (t) => 0.7 * e(t), wave(SAW, 320)); tone(y, 0, 0.95, (t) => f(t) * wob(t + 0.03) * 1.012, (t) => 0.5 * e(t), wave(REED, 320));
    peaks(y[0], 0.18, [['bp', 850, 1.6, 1], ['bp', 2500, 2, 0.9]]); pass(y[0], 'lp', (t) => max(1100, 6000 - 5200 * max(0, t - 0.4))); // farther away = duller
    add(ch, 0.02, y); blip(ch, 0, 380, 900, 0.05, 0.5);
    return ch; }, { rev: 0.12, vary: 0.4, fade: 0.1 }),
  magnet: fx(0.72, () => { const ch = mono(1.0); // wom-wom-womwomwom... CLANK
    const f = slide(95, 270, 0.68, 1.3), wom = (t) => min(1, t / 0.006) * (0.5 - 0.5 * cos(TAU * (5 * t + 9 * t * t) + 1.6));
    const y = mono(0.7); tone(y, 0, 0.7, f, (t) => 0.9 * wom(t) * min(1, (0.7 - t) / 0.02) * (0.7 + 0.7 * t), wave(SAW, 275)); tone(y, 0, 0.7, (t) => f(t) * 2.01, (t) => 0.4 * wom(t) * min(1, (0.7 - t) / 0.02), wave(SQUARE, 550));
    peaks(y[0], 0.12, [['bp', (t) => 320 + 1500 * wom(t) * (0.4 + t), 1.8, 1]]); add(ch, 0, y);
    ring(ch, 0.68, [[587, 0.55, 0.06], [881, 0.5, 0.08], [1630, 0.35, 0.07], [2740, 0.25, 0.05], [4310, 0.12, 0.03]]); thump(ch, 0.68, 0.6, 220, 90, 0.04); puff(ch, 0.68, 0.4, 0.005, [['bp', 3000, 1]], 171);
    return ch; }, { rev: 0.2, vary: 0.3, fade: 0.06 }),
  cloud: fx(0.83, () => { const ch = mono(1.35);
    puff(ch, 0, 0.8, 0.02, [['bp', 1500, 0.5]], 181); puff(ch, 0.035, 0.7, 0.03, [['bp', 1000, 0.5]], 182);
    const roll = (t) => min(1, t / 0.02) * (exp(-t / 0.13) + 0.75 * exp(-(((t - 0.3) / 0.09) ** 2)) + 0.5 * exp(-(((t - 0.56) / 0.11) ** 2)) + 0.25 * exp(-(((t - 0.85) / 0.13) ** 2)));
    hiss(ch, 0, 1.15, (t) => 2.6 * roll(t), [['lp', (t) => 380 + 1100 * exp(-t / 0.22), 0.9], ['hp', 130]], 183); thump(ch, 0, 0.6, 130, 48, 0.2, 0.06);
    softClip(ch, 1.9);
    hiss(ch, 0.2, 1.14, hump(0.3, 1.14, 0.25), [['hp', 3000], ['lp', 9000]], 184); // rain, with fat drops on your roof
    scatter(42, 0.22, 1.25, 185, (t, r) => { const f = 700 + 1900 * r(), a = 0.4 * hump(1, 1.14, 0.25)(t - 0.2) * (0.3 + r()), p = r() * 2 - 1; r() < 0.5 ? blip(ch, t, f, f * 1.5, 0.022, a, p) : puff(ch, t, a, 0.003, [['bp', f * 2, 1.4]], 186 + t * 999, p); }, 1);
    return ch; }, { rev: 0.25, fade: 0.2 }),
  rush: fx(0.78, () => { const ch = wide(1.2); // two octaves up in a blink, then everything glitters
    const run = [72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96];
    run.forEach((m, i) => { const t = i * 0.042, p = i % 2 ? 0.5 : -0.5; tone(ch, t, 0.12, mtof(m), decay(0.3, 0.028, 0.002), wave(REED, mtof(m)), p); ding(ch, t, m, 0.34, 0.08, p); });
    hiss(ch, 0, 1.2, hump(0.4, 1.2, 0.4), [['bp', path([0, 900], [0.48, 7000], [1.2, 3500]), 1]], 191);
    thump(ch, 0, 0.5, 240, 90, 0.05); thump(ch, 0.46, 0.9, 220, 60, 0.1); drum(ch, 0.46, 'splash', 0.4);
    horn(ch, 0.46, 0.4, [60, 67, 72, 76, 79], 0.75, { open: 5200, rel: 0.3 });
    [84, 88, 91, 96].forEach((m, i) => tone(ch, 0.46, 0.9, mtof(m), (t) => 0.1 * exp(-t / 0.28) * min(1, t / 0.004) * (0.55 + 0.45 * sin(TAU * 15 * t + i * 1.6)), undefined, [-0.7, 0.7, -0.3, 0.3][i]));
    scatter(14, 0.5, 1.1, 192, (t, r) => ding(ch, t, [96, 98, 100, 103, 105][(r() * 5) | 0], 0.13 * exp(-(t - 0.5) / 0.4), 0.07, r() * 2 - 1), 1.1);
    return softClip(ch, 1.4); }, { tuned: true, rev: 0.28, fade: 0.15 }),
  rushWarn: fx(0.69, () => { const ch = mono(0.95); // two urgent glittering trills, getting closer
    for (const [t0, g, dur] of [[0, 0.72, 0.36], [0.4, 1, 0.5]]) {
      for (let k = 0, t = 0; t < dur - 0.05; k++, t += 0.052) { const m = k % 2 ? 86 : 81, a = g * hump(1, dur + 0.08, 0.35)(t + 0.08); tone(ch, t0 + t, 0.07, mtof(m), hump(0.3 * a, 0.07, 0.1), wave(REED, mtof(m))); ding(ch, t0 + t, m + 12, 0.22 * a, 0.05); }
      hiss(ch, t0, dur, hump(0.2 * g, dur, 0.4), [['bp', slide(2200, 6500, dur), 1.6]], 201);
    }
    return ch; }, { tuned: true, rev: 0.15, fade: 0.05 }),
  spring: fx(0.89, () => { const ch = mono(0.95), y = mono(0.9); // "b'doyoyoyoing"
    const wob = (t) => sin(TAU * (8.5 * t + 6 * t * t)) * exp(-t / 0.36), f = (t) => slide(135, 245, 0.35)(t) * (1 + 0.3 * wob(t));
    tone(y, 0, 0.9, f, (t) => 0.8 * min(1, t / 0.003) * exp(-t / 0.27), wave(TWANG, 330));
    peaks(y[0], 0.35, [['bp', (t) => 640 + 380 * wob(t), 4, 1], ['bp', (t) => 1850 + 900 * wob(t), 4, 0.7]]); // the wobble also opens and closes its "mouth"
    add(ch, 0.02, y); thump(ch, 0, 0.45, 260, 100, 0.04); ring(ch, 0, [[1240, 0.12, 0.09], [2380, 0.1, 0.07], [3710, 0.05, 0.05]]);
    hiss(ch, 0.02, 0.5, hump(0.25, 0.5, 0.35), [['bp', slide(600, 3800, 0.4), 1.2]], 211);
    return softClip(ch, 1.8); }, { rev: 0.14, vary: 0.5, fade: 0.1 }),
  oil: fx(0.7, () => { const ch = mono(0.62); // "blorp-splat"
    tone(ch, 0, 0.1, slide(170, 480, 0.09, 1.6), hump(0.9, 0.1, 0.4), wave(RUBBER, 480)); tone(ch, 0.09, 0.4, slide(330, 90, 0.12), decay(0.9, 0.05, 0.002), wave(SOFT, 330));
    puff(ch, 0.1, 1.5, 0.035, [['bp', 1300, 0.6]], 221, 0, 0.002);
    hiss(ch, 0.11, 0.3, (t) => 0.9 * exp(-t / 0.08) * (0.5 + 0.5 * sin(TAU * (38 * t + 3 * sin(50 * t)))), [['bp', slide(2000, 700, 0.25), 1.5]], 222);
    scatter(8, 0.16, 0.5, 223, (t, r) => { const f = 420 + 700 * r(); blip(ch, t, f, f * 1.9, 0.035 + 0.02 * r(), 0.6 * exp(-(t - 0.1) / 0.2)); }, 1.2);
    return ch; }, { rev: 0.08, vary: 0.6, fade: 0.05 }),

  // ---- moves
  hop: fx(0.3, () => { const ch = mono(0.17); tone(ch, 0, 0.13, slide(310, 900, 0.1, 0.8), hump(0.9, 0.13, 0.14), wave(RUBBER, 900)); hiss(ch, 0, 0.12, hump(0.4, 0.12, 0.25), [['bp', slide(1100, 3000, 0.1), 1.2]], 231); puff(ch, 0, 0.5, 0.005, [['bp', 1300, 1]], 232); return ch; }, { vary: 0.7, rev: 0.05 }),
  hopLand: fx(0.5, () => { const ch = mono(0.2); thump(ch, 0, 0.8, 260, 115, 0.026, 0.012); ring(ch, 0, [[455, 0.4, 0.02], [910, 0.16, 0.01]]); puff(ch, 0, 0.9, 0.012, [['bp', 1500, 0.8]], 241); skid(ch, 0.012, 0.1, hump(0.55, 0.1, 0.25), slide(1600, 1150, 0.1), 242); return ch; }, { vary: 0.8, rev: 0.05 }),
  trick: fx(0.51, () => { const ch = mono(0.78); // a twirl through the air: fwip, fwip, TING
    for (const [t, g] of [[0, 0.8], [0.12, 1]]) hiss(ch, t, 0.2, hump(1.0 * g, 0.2, 0.25), [['bp', path([0, 900], [0.08, 4200 * g], [0.2, 1300]), 1.5]], 251 + t * 100);
    tone(ch, 0, 0.32, path([0, 500], [0.06, 880], [0.12, 620], [0.2, 1180], [0.32, 1568]), hump(0.42, 0.32, 0.15), wave(SOFT, 1600));
    ding(ch, 0.12, 88, 0.3, 0.05); ding(ch, 0.25, 91, 0.5, 0.15); ding(ch, 0.25, 96, 0.6, 0.17); ding(ch, 0.3, 103, 0.2, 0.12);
    return ch; }, { tuned: true, rev: 0.22, fade: 0.08 }),
  ring: fx(0.47, () => { const ch = mono(0.95); // flying through a hoop: a rush of air, and the hoop sings
    [84, 91, 96].forEach((m, i) => ding(ch, i * 0.011, m, 0.6 - i * 0.08, 0.2)); blip(ch, 0, 600, 1500, 0.06, 0.35);
    [91, 96, 100].forEach((m, i) => tone(ch, 0.02, 0.85, mtof(m), (t) => 0.17 * exp(-t / 0.24) * min(1, t / 0.03) * (0.5 + 0.5 * sin(TAU * 13 * t + i * 2.1))));
    hiss(ch, 0, 0.42, hump(0.55, 0.42, 0.16), [['bp', path([0, 1200], [0.1, 6000], [0.42, 2200]), 1.3]], 261);
    return ch; }, { tuned: true, rev: 0.28, fade: 0.08 }),
  draft: fx(0.58, () => { const ch = mono(0.78); // sucked in, then slung forward: "fwip-TWOWsshh"
    puff(ch, 0, 0.4, 0.008, [['bp', 1500, 1]], 270); hiss(ch, 0, 0.18, hump(0.9, 0.18, 0.75), [['bp', slide(600, 3400, 0.16), 1.6]], 271);
    hiss(ch, 0.14, 0.62, hump(1.3, 0.62, 0.1), [['bp', path([0, 3200], [0.07, 4600], [0.62, 900]), 1.2]], 272);
    tone(ch, 0, 0.16, slide(294, 880, 0.15, 1.4), hump(0.3, 0.16, 0.6), wave(SOFT, 880));
    tone(ch, 0.14, 0.45, (t) => (880 - 260 * min(1, t / 0.4)) * (1 + 0.09 * sin(TAU * 19 * t) * exp(-t / 0.12)), decay(0.4, 0.1, 0.003), wave(REED, 960));
    return ch; }, { rev: 0.12, vary: 0.4, fade: 0.06 }),
  glide: fx(0.72, () => { const ch = mono(1.2); // wings flap open, catch the air, and up you go
    [[0, 0.7], [0.06, 0.8], [0.115, 1]].forEach(([t, g], i) => { puff(ch, t, 0.9 * g, 0.018, [['bp', 520 + i * 160, 0.8]], 281 + i, i % 2 ? 0.4 : -0.4, 0.003); thump(ch, t, 0.45 * g, 190 + i * 30, 95, 0.025, 0.01); });
    puff(ch, 0.12, 0.6, 0.008, [['hp', 2200]], 285);
    hiss(ch, 0.1, 1.05, (t) => 0.75 * hump(1, 1.05, 0.35)(t) * (0.8 + 0.2 * sin(TAU * 4.5 * t)), [['bp', path([0, 420], [0.4, 1500], [1.05, 900]), 1.1]], 286);
    [72, 79, 86].forEach((m, i) => tone(ch, 0.14 + i * 0.07, 0.85, (t) => mtof(m) * (0.94 + 0.06 * min(1, t / 0.12)), hump(0.14, 0.85, 0.3), wave(SOFT, mtof(m)), (i - 1) * 0.6));
    return ch; }, { tuned: true, rev: 0.25, fade: 0.1 }),
  land: fx(0.82, () => { const ch = mono(0.42); // thump, squeaky springs, a puff of dust
    thump(ch, 0, 1.1, 210, 62, 0.06, 0.02); ring(ch, 0, [[340, 0.4, 0.03], [690, 0.35, 0.022]]); puff(ch, 0, 0.9, 0.03, [['bp', 1100, 0.6]], 291);
    tone(ch, 0.06, 0.13, path([0, 620], [0.06, 940], [0.13, 700]), hump(0.26, 0.13, 0.35), wave(SQUEAK, 940)); skid(ch, 0.02, 0.18, hump(0.32, 0.18, 0.2), slide(1100, 850, 0.18), 292);
    hiss(ch, 0.02, 0.32, hump(0.16, 0.32, 0.2), [['bp', 2600, 0.7]], 293);
    return softClip(ch, 1.4); }, { rev: 0.1, vary: 0.5, fade: 0.05 }),
  splash: fx(0.9, () => { const ch = mono(1.05);
    thump(ch, 0, 0.7, 260, 85, 0.05); puff(ch, 0, 0.8, 0.02, [['bp', 900, 0.6]], 301);
    hiss(ch, 0, 1.0, (t) => 1.0 * min(1, t / 0.012) * (0.75 * exp(-t / 0.09) + 0.3 * exp(-t / 0.28)), [['bp', path([0, 1000], [0.1, 3400], [1, 1500]), 0.6]], 302);
    hiss(ch, 0.05, 0.9, hump(0.22, 0.9, 0.2), [['hp', 5000]], 303);
    scatter(20, 0.08, 0.92, 304, (t, r) => { const f = 480 + 1300 * r(); blip(ch, t, f, f * (1.5 + 0.5 * r()), 0.03 + 0.03 * r(), 0.36 * exp(-t / 0.5) * (0.4 + r() * 0.8), r() * 1.8 - 0.9); }, 1.3);
    return ch; }, { rev: 0.2, vary: 0.4, fade: 0.12 }),
  splashOut: fx(0.46, () => { const ch = mono(0.72); // water pours off as you climb out
    hiss(ch, 0, 0.5, hump(0.8, 0.5, 0.3), [['bp', slide(700, 3600, 0.35), 0.8]], 311); tone(ch, 0, 0.16, slide(240, 620, 0.14), hump(0.5, 0.16, 0.4));
    scatter(13, 0.12, 0.62, 312, (t, r) => { const f = 700 + 1500 * r(); blip(ch, t, f, f * 1.7, 0.035, 0.4 * exp(-(t - 0.1) / 0.35) * (0.4 + r())); }, 1.1);
    return ch; }, { rev: 0.18, vary: 0.4, fade: 0.05 }),

  // ---- contact: toy cars, not crashes
  bump: fx(0.8, (v) => { const ch = mono(0.24), k = [1, 1.13, 0.9][v];
    thump(ch, 0, 0.8, 240 * k, 120 * k, 0.028, 0.01); ring(ch, 0, [[287 * k, 0.6, 0.026], [512 * k, 0.45, 0.018], [905 * k, 0.28, 0.011], [1630 * k, 0.12, 0.006]]); puff(ch, 0, 0.5, 0.004, [['bp', 1500, 0.8]], 321 + v);
    const s = [760, 980, 690][v]; tone(ch, 0.03, 0.1, path([0, s], [0.04, s * 1.45], [0.1, s * 1.1]), hump(0.2, 0.1, 0.35), wave(SQUEAK, s * 1.5));
    return ch; }, { n: 3, vary: 0.6, rev: 0.06 }),
  barged: fx(1, () => { const ch = mono(0.55);
    thump(ch, 0, 1.2, 230, 58, 0.075, 0.022); ring(ch, 0, [[196, 0.6, 0.05], [355, 0.7, 0.04], [670, 0.6, 0.028], [1240, 0.35, 0.016]]); puff(ch, 0, 0.9, 0.02, [['bp', 1100, 0.6]], 331);
    [0.055, 0.095, 0.15].forEach((t, i) => { ring(ch, t, [[430 + i * 90, 0.3 - i * 0.07, 0.016], [980 + i * 130, 0.18 - i * 0.04, 0.01]]); puff(ch, t, 0.3 - i * 0.07, 0.005, [['bp', 2000, 1]], 332 + i); });
    tone(ch, 0.05, 0.24, path([0, 560], [0.07, 1010], [0.24, 480]), hump(0.24, 0.24, 0.3), wave(SQUEAK, 1010)); skid(ch, 0.05, 0.4, hump(0.22, 0.4, 0.2), slide(1150, 820, 0.4), 336);
    return softClip(ch, 1.6); }, { rev: 0.12, vary: 0.5, fade: 0.06 }),

  // ---- the race
  lap: fx(0.63, () => { const ch = mono(1.0); // over the line: ding-ding-DIING
    [[0, 79], [0.085, 84], [0.17, 88]].forEach(([t, m], i) => { ding(ch, t, m, 0.5, 0.1, [-0.5, 0.5, 0][i]); tone(ch, t, 0.12, mtof(m - 12), decay(0.2, 0.03, 0.003), wave(REED, mtof(m - 12))); });
    ding(ch, 0.255, 91, 0.62, 0.2); ding(ch, 0.255, 84, 0.4, 0.2, -0.5); ding(ch, 0.255, 96, 0.22, 0.17, 0.5); horn(ch, 0.255, 0.2, [72, 76, 79], 0.3, { open: 2800, rel: 0.25 }); drum(ch, 0.255, 'splash', 0.16, 0.2);
    return ch; }, { tuned: true, rev: 0.25, fade: 0.1 }),
  // Four beats at 160 bpm, so the crash at 1.5 s is the first beat of the faster music. The last chord is the
  // dominant of the key a semitone up, which is where the music goes. `v` is the song's key in semitones from C:
  // make(v) keeps the timing, repitching by playback speed would not.
  finalLap: fx(0.68, (v) => { const ch = wide(1.95), b = 0.375, T = (l) => l.map((m) => m + v), H = (t, d, l, a, o) => horn(ch, t * b, d * b, T(l), a, o);
    H(0, 0.36, [48, 60, 67, 72], 0.95); H(0.5, 0.17, [60, 67, 72], 0.75); H(0.75, 0.17, [60, 67, 72], 0.8);
    H(1, 0.8, [48, 60, 67, 74, 79], 1.05); H(2, 0.4, [56, 60, 63, 68, 80], 1); H(2.5, 0.4, [58, 62, 65, 70, 82], 1.05);
    H(3, 0.9, [44, 56, 63, 66, 72, 78, 84], 1.2, { open: 4200, rel: 0.035, grow: 0.5, vib: 0.005 });
    [[0, 84], [0.5, 84], [0.75, 84], [1, 91], [2, 92], [2.5, 94], [3, 96]].forEach(([t, m]) => ding(ch, t * b, m + v, 0.26, 0.12));
    [[0, 1], [1, 0.9], [2, 0.8], [2.5, 0.8], [3, 1.1]].forEach(([t, g]) => thump(ch, t * b, 0.6 * g, 190, 66, 0.09));
    drum(ch, 0, 'crash', 0.3, -0.3); drum(ch, 2 * b, 'tomHi', 0.4, -0.3); drum(ch, 2.5 * b, 'tomMid', 0.45); drum(ch, 3 * b, 'tomLo', 0.55, 0.3);
    for (let k = 0; k < 20; k++) { const t = 1.75 + k * 0.1125; drum(ch, t * b, 'snareFunk', 0.1 + 0.42 * (k / 20) ** 1.6, k % 2 ? 0.2 : -0.2, 1 + 0.04 * (k % 2)); }
    const rc = wide(0.75); hiss(rc, 0, 0.75, (t) => 0.4 * (t / 0.75) ** 3 * min(1, (0.75 - t) / 0.006), [['hp', 3500]], 341); add(ch, 0.75, rc);
    softClip(ch, 1.4);
    drum(ch, 1.5, 'crash', 0.6, 0, 0.95); drum(ch, 1.5, 'snareFat', 0.3); thump(ch, 1.5, 0.85, 230, 46, 0.17, 0.03);
    return softClip(ch, 1.5); }, { tuned: true, rev: 0.25, fade: 0.38, shift: true }),
  finish: fx(0.77, () => { const ch = wide(1.9), big = 0.92; // ta-ta-ta TAA, TAA, TAAAA!
    [0, 0.115, 0.23].forEach((t, i) => { horn(ch, t, 0.07, [60, 67, 72, 79], 0.75 + i * 0.08); drum(ch, t, 'snareFunk', 0.28 + i * 0.05); ding(ch, t, 91, 0.2, 0.07); });
    horn(ch, 0.345, 0.23, [44, 56, 63, 72, 75, 84], 1.0); horn(ch, 0.632, 0.23, [46, 58, 65, 74, 77, 86], 1.05);
    horn(ch, big, 0.62, [36, 48, 60, 67, 72, 76, 79, 88], 1.3, { open: 4600, rel: 0.45, vib: 0.005 });
    [[0.345, 0.7], [0.632, 0.75], [big, 1.1]].forEach(([t, g]) => { thump(ch, t, 0.7 * g, 200, 58, 0.13); drum(ch, t, 'snareFat', 0.35 * g); });
    [84, 86].forEach((m, i) => ding(ch, 0.345 + i * 0.287, m + 12, 0.25, 0.12)); drum(ch, 0.345, 'splash', 0.3, -0.4); drum(ch, 0.75, 'tomHi', 0.4, -0.3); drum(ch, 0.835, 'tomLo', 0.45, 0.3); drum(ch, big, 'crash', 0.6);
    [84, 88, 91, 96, 100, 103, 108].forEach((m, i) => ding(ch, big + 0.03 + i * 0.055, m, 0.24, 0.2, i % 2 ? 0.7 : -0.7));
    scatter(11, big + 0.45, 1.8, 351, (t, r) => ding(ch, t, [96, 100, 103, 105, 108][(r() * 5) | 0], 0.12 * exp(-(t - 1.3) / 0.6), 0.1, r() * 2 - 1), 1);
    return softClip(ch, 1.35); }, { tuned: true, rev: 0.28, fade: 0.5 }),
  win: fx(0.62, () => { const ch = mono(1.6); // a harp sweep up to a sunny chord, with glitter falling after it
    const up = [60, 64, 67, 69, 72, 74, 76, 79, 81, 84, 86, 88, 91, 93, 96]; up.forEach((m, i) => { ding(ch, 0.4 * (i / 15) ** 0.85, m, 0.3 + i * 0.012, 0.14, (i / 15) * 1.4 - 0.7); });
    for (let k = 0; k < 9; k++) drum(ch, 0.02 + k * 0.045, 'snareFunk', 0.05 + 0.02 * k, k % 2 ? 0.2 : -0.2);
    horn(ch, 0.42, 0.13, [60, 67, 72, 76], 0.8); horn(ch, 0.62, 0.62, [48, 60, 67, 72, 76, 84], 1.1, { open: 4400, rel: 0.45, vib: 0.005 });
    thump(ch, 0.42, 0.7, 190, 62, 0.1); thump(ch, 0.62, 0.9, 190, 52, 0.14); drum(ch, 0.62, 'crash', 0.5, 0, 1.08); drum(ch, 0.42, 'clap', 0.3);
    [108, 105, 103, 100, 98, 96, 100, 103, 96].forEach((m, i) => ding(ch, 0.7 + i * 0.085, m, 0.2 * 0.9 ** i, 0.13, i % 2 ? 0.8 : -0.8));
    return softClip(ch, 1.3); }, { tuned: true, rev: 0.3, fade: 0.4 }),
  lose: fx(0.63, () => { const ch = mono(1.6), x = buf(1.2); // a muted trombone shrugs, then a wink
    const notes = [[0, 0.2, 55], [0.24, 0.2, 54], [0.48, 0.55, 53]], o = wave(REED, 200);
    for (const [t, d, m] of notes) osc(cut(x, t, d), (u) => mtof(m) * (1 - 0.05 * exp(-u / 0.03)) * (d > 0.3 ? (1 + 0.018 * sin(TAU * 5.5 * u) * min(1, u / 0.12)) * (1 - 0.09 * max(0, (u - 0.32) / 0.23) ** 2) : 1), (u) => 0.7 * min(1, u / 0.02) * max(0, min(1, (d - u) / 0.05)), o);
    const wah = (t) => { const [s, d] = notes.findLast((n) => t >= n[0]), u = (t - s) / d; return u > 1 ? 0 : sin(PI * min(1, u) ** 0.75) ** 1.3; };
    peaks(x, 0.1, [['bp', (t) => 300 + 620 * wah(t), 2.6, 1], ['bp', (t) => 850 + 1100 * wah(t), 3.5, 0.9]]);
    add(ch, 0, [x], 1.1); drum(ch, 0, 'brush', 0.12); drum(ch, 0.24, 'brush', 0.12); drum(ch, 0.48, 'brush', 0.15);
    ding(ch, 1.14, 67, 0.5, 0.09); ding(ch, 1.26, 72, 0.6, 0.12); ding(ch, 1.26, 76, 0.3, 0.12);
    return ch; }, { tuned: true, rev: 0.22, fade: 0.06 }),
  up: fx(0.3, () => { const ch = mono(0.3); tone(ch, 0, 0.09, slide(784, 1568, 0.07, 0.8), hump(0.6, 0.09, 0.25), wave(SOFT, 1600)); ding(ch, 0.045, 91, 0.5, 0.05); ding(ch, 0.045, 96, 0.22, 0.045); return ch; }, { tuned: true, rev: 0.1 }),
  down: fx(0.2, () => { const ch = mono(0.34); tone(ch, 0, 0.26, slide(587, 330, 0.22, 1.2), hump(0.8, 0.26, 0.15), wave(SOFT, 600)); ding(ch, 0, 74, 0.25, 0.05); ding(ch, 0.1, 69, 0.2, 0.06); return ch; }, { tuned: true, rev: 0.1 }),
  wrong: fx(0.55, () => { const ch = mono(0.62), V = [[640, 1250, 2500], [560, 1050, 2400]]; // "uh-uh!", plus a soft buzzer
    for (const [t, d, f] of [[0, 0.17, 262], [0.25, 0.3, 196]]) { voice(ch, t, d, (u) => f * (1.06 - 0.1 * (u / d)), hump(0.9, d, 0.15), V, 0, 0.04, 361); tone(ch, t, d, f / 2, hump(0.16, d, 0.1), wave(SOFT, f)); ring(ch, t, [[f * 2, 0.16, 0.03]]); }
    pass(ch[0], 'hp', 190); return ch; }, { rev: 0.1, fade: 0.04 }),
  cheer: fx(0.74, (v) => { // a small, happy crowd: voices, claps, and someone who can really whistle
    const dur = [1.75, 1.45, 1.6][v], ch = mono(dur), r = rng(371 + v * 17), swell = hump(1, dur, 0.28);
    const AH = [800, 1250, 2600], EH = [560, 1850, 2600], OO = [350, 850, 2400], OH = [500, 920, 2500], EE = [320, 2250, 2950];
    const calls = [[OO, OO], [EH, AH], [OO, AH], [OH, OH], [EE, EH]]; // woo, yeah, wah, oh, eey
    for (let k = 0; k < 18; k++) {
      const kid = r() < 0.55, f0 = (kid ? 330 : 175) * (0.85 + 0.4 * r()), d = 0.45 + 0.7 * r(), t = r() ** 1.4 * (dur - d - 0.05), rise = 1.25 + 0.5 * r(), top = 0.25 + 0.3 * r(), j = r() * 9;
      const glideUp = path([0, f0], [d * top, f0 * rise], [d, f0 * (0.8 + 0.3 * r())]), e = hump(0.5 + 0.5 * r(), d, 0.22);
      voice(ch, t, d, (u) => glideUp(u) * (1 + 0.012 * sin(u * 37 + j) + 0.008 * sin(u * 83 + j)), (u) => e(u) * (0.45 + 0.55 * swell(t + u)), calls[(r() * 5) | 0], 0, 0.25, 380 + k);
    }
    for (const [hz, q, g] of [[700, 1.4, 0.4], [1350, 1.6, 0.5], [2800, 1.6, 0.35]]) hiss(ch, 0, dur, (t) => g * swell(t) * (0.8 + 0.2 * sin(TAU * 3.1 * t + hz)), [['bp', hz, q]], 401 + v + hz);
    const claps = 34; for (let k = 0; k < claps; k++) { const t = 0.06 + r() * (dur - 0.2); puff(ch, t, 0.55 * r() * swell(t), 0.007 + 0.006 * r(), [['bp', 1000 + 1500 * r(), 1.3]], 410 + k + v * 40); }
    const wt = [0.55, 0.3, 0.75][v], wf = v === 1 ? path([0, 1500], [0.09, 2500], [0.3, 2350]) : path([0, 1700], [0.12, 2600], [0.2, 1750], [0.32, 2750], [0.5, 1500]), wd = v === 1 ? 0.3 : 0.5; tone(ch, wt, wd, wf, hump(0.16, wd, 0.25), wave(WHISTLE, 2800));
    pass(ch[0], 'hp', 330); return ch; }, { n: 3, vary: 0.3, rev: 0.4, fade: 0.2 }),
  pause: fx(0.32, () => { const ch = mono(0.45); ding(ch, 0, 84, 0.45, 0.06); ding(ch, 0.075, 79, 0.5, 0.08); tone(ch, 0.07, 0.24, slide(784, 196, 0.24, 1.3), hump(0.35, 0.24, 0.1), wave(SOFT, 800)); return ch; }, { tuned: true, rev: 0.15 }),
  resume: fx(0.36, () => { const ch = mono(0.45); tone(ch, 0, 0.14, slide(262, 784, 0.12, 1.1), hump(0.4, 0.14, 0.4), wave(SOFT, 800)); ding(ch, 0.05, 79, 0.45, 0.06); ding(ch, 0.125, 84, 0.6, 0.09); return ch; }, { tuned: true, rev: 0.15 }),
};
