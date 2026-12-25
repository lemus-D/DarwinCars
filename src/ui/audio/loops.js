// Running sounds that repeat without a seam: engines, tyres, wind, water, and the air of each course.
// Everything is written around a circle: whatever runs past the end lands at the start again, noise filters
// are run in before recording, and every wobble makes whole turns. drive.js mixes them while you race.
import { SR, filter, modal, noise, decay, rng, scale, peak, sweep } from './synth.js';

const TAU = Math.PI * 2;
const ring = (sec) => new Float32Array(Math.round(sec * SR));
/** Adds a short sound to the circle at a time in seconds. */
const put = (o, x, at, g = 1) => { const n = o.length, s = Math.round(((at * SR) % n + n) % n); for (let i = 0, j = s; i < x.length; i++) { o[j] += x[i] * g; if (++j === n) j = 0; } };
/** A smooth random curve over the circle, u = 0..1, through `n` random levels between lo and hi. */
const wob = (seed, n, lo, hi) => {
  const r = rng(seed), p = Array.from({ length: n }, () => lo + (hi - lo) * r());
  return (u) => { const x = (((u % 1) + 1) % 1) * n, i = Math.floor(x), k = x - i, s = k * k * (3 - 2 * k); return p[i % n] + (p[(i + 1) % n] - p[i % n]) * s; };
};
/** Noise through filters [[type, hz, q], ...] around the circle; level and hz may be curves over u. */
const air = (o, seed, chain, level = 1) => {
  const n = o.length, r = rng(seed), src = Float32Array.from(o, () => r() * 2 - 1);
  const fs = chain.map(([t, f, q]) => { const x = filter(t, typeof f === 'function' ? f(0) : f, q); x.f = typeof f === 'function' ? f : null; x.q = q; return x; });
  let g = typeof level === 'function' ? level(0) : level;
  for (let i = -Math.min(n, SR * 0.6 | 0); i < n; i++) {
    const j = (i + n) % n;
    if (j % 16 === 0) { for (const f of fs) if (f.f) f.set(f.f(j / n), f.q); if (typeof level === 'function') g = level(j / n); }
    let x = src[j];
    for (const f of fs) x = f(x);
    if (i >= 0) o[i] += x * g;
  }
  return o;
};
/** A steady tone that fits the circle exactly. */
const hum = (o, hz, a, level = null) => { const n = o.length, c = Math.round((hz * n) / SR); for (let i = 0; i < n; i++) o[i] += a * Math.sin((TAU * c * i) / n) * (level ? level(i / n) : 1); return o; };
/** All loops leave here equally loud (RMS), so drive.js can mix them by feel. */
const done = (o, rms = 0.12) => {
  let dc = 0, e = 0;
  for (const v of o) dc += v / o.length;
  for (let i = 0; i < o.length; i++) { o[i] -= dc; e += o[i] * o[i]; }
  const k = Math.min(rms / Math.sqrt(e / o.length || 1), 0.98 / (peak(o) || 1));
  return { ch: [scale(o, k)], loop: [0, o.length / SR] };
};

// ---------------------------------------------------------------- engines
// Not a drone but a row of little puffs, like a toy boat or a lawnmower: each cylinder has its own strength, and
// no two puffs are quite the same. `lo` is recorded slow (putt-putt), `hi` fast (brrrr); drive.js speeds them up and
// crossfades. ENGINE_HZ: puffs per second in the recordings.
export const ENGINE_HZ = { lo: 26, hi: 78 };
const ENGINES = {
  // bubbly little four-stroke
  buggy: { cyl: [1, 0.62, 0.84, 0.7], pipe: [[118, 1, 0.02], [236, 0.7, 0.011], [470, 0.55, 0.009], [1080, 0.42, 0.005], [2600, 0.4, 0.003]], puff: [0.35, 0.007, 1700, 0.7], loose: 0.035 },
  // moped: light, quick and nasal
  zipper: { cyl: [1, 0.86], pipe: [[190, 0.8, 0.013], [410, 0.8, 0.01], [960, 0.55, 0.007], [2150, 0.42, 0.004], [3900, 0.24, 0.0025]], puff: [0.5, 0.004, 3200, 0.8], loose: 0.03 },
  // sleek: soft even puffs under a singing turbine
  comet: { cyl: [1, 0.9, 0.96], pipe: [[135, 1, 0.024], [270, 0.6, 0.012], [560, 0.4, 0.008], [1500, 0.24, 0.005], [3200, 0.12, 0.003]], puff: [0.2, 0.009, 2400, 0.6], loose: 0.015, whine: [[14, 0.05], [21, 0.034], [35, 0.018]] },
  // bath tub with a tugboat engine: chug-a chug-a, with a loose lid
  tubby: { cyl: [1, 0.42, 0.75, 0.38], pipe: [[84, 1.1, 0.032], [165, 0.9, 0.017], [330, 0.65, 0.012], [720, 0.42, 0.007], [2100, 0.2, 0.004]], puff: [0.42, 0.012, 1000, 0.6], loose: 0.045, lid: [[1870, 0.2, 0.012], [2930, 0.16, 0.009], [4350, 0.09, 0.006]] },
};
function engine(kind, high) {
  const E = ENGINES[kind], hz = ENGINE_HZ[high ? 'hi' : 'lo'], beat = E.cyl.length * 4, n = Math.round((hz * (high ? 1 : 1.4)) / beat) * beat;
  const o = ring(n / hz), r = rng(high ? 7 : 3), short = high ? 0.75 : 1;
  const puffs = E.cyl.map((_, c) => {
    const x = new Float32Array(SR * 0.16 | 0), up = 1 + (c % 2 ? 0.05 : 0) + (c === 2 ? -0.03 : 0); // each cylinder's pipe is a little different
    modal(x, E.pipe.map(([f, a, t]) => [f * up, a, t * short]));
    noise(x, decay(E.puff[0], E.puff[1] * short, 0.0015), [['bp', E.puff[2], E.puff[3]]], 11 + c);
    return x;
  });
  const lid = E.lid && modal(new Float32Array(SR * 0.1 | 0), E.lid);
  const drift = high ? wob(5, 6, -0.12, 0.12) : wob(5, 7, -0.08, 0.08); // the whole engine wavers a little, so it never settles into a note
  for (let k = 0; k < n; k++) {
    const c = k % E.cyl.length, at = (k + (r() - 0.5) * 2 * E.loose * (high ? 1.3 : 1) + drift(k / n)) / hz;
    put(o, puffs[c], at, E.cyl[c] * (0.86 + 0.28 * r()));
    if (lid && c === 1) put(o, lid, at + 0.4 / hz, 0.5 + 0.7 * r());
  }
  for (const [m, a] of E.whine || []) hum(o, m * hz, a * (high ? 1 : 0.6), wob(m, 5, 0.6, 1));
  for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 0.8);
  return done(o, 0.14);
}

// ---------------------------------------------------------------- ambience pieces
const tail = (x, wet = 0.35, gap = 0.11, n = 3) => { // a few soft echoes push a bird into the distance
  const o = new Float32Array(x.length + Math.round(gap * n * SR)); o.set(x);
  for (let e = 1; e <= n; e++) { const lp = filter('lp', 5000 / e), d = Math.round(gap * e * (1 + 0.07 * e) * SR); for (let i = 0; i < x.length && i + d < o.length; i++) o[i + d] += lp(x[i]) * wet ** e; }
  return o;
};
const arc = (t, d) => Math.sin(Math.PI * Math.min(1, Math.max(0, t / d))); // up and down over d seconds
/** Bird phrase: notes [start, length, from Hz, to Hz, level, trill Hz]. */
const bird = (notes) => {
  const x = new Float32Array((Math.max(...notes.map((n) => n[0] + n[1])) + 0.05) * SR | 0);
  for (const [at, d, a, b, g = 1, tr = 0] of notes) for (const [h, l] of [[1, 1], [2, 0.12]]) sweep(x, (t) => h * (a + (b - a) * Math.min(1, t / d)) * (tr ? 1 + 0.07 * Math.sin(TAU * tr * t) : 1), (t) => (t < d ? g * l * arc(t, d) : 0), at);
  return tail(x);
};
/** A call with a harsh, reedy throat: gulls and hawks. pitch(t), length, brightness as band Hz. */
const call = (pitch, d, band, seed) => {
  const x = new Float32Array((d + 0.05) * SR | 0), r = rng(seed), bp = filter('bp', band, 1.1); let ph = 0, j = 0;
  for (let i = 0; i < x.length; i++) {
    const t = i / SR; if (t > d) break;
    j = j * 0.995 + (r() - 0.5) * 0.004; ph += (pitch(t) * (1 + j)) / SR;
    const s = Math.sin(TAU * ph) + 0.6 * Math.sin(2 * TAU * ph) + 0.4 * Math.sin(3 * TAU * ph) + 0.2 * Math.sin(4 * TAU * ph) + (r() - 0.5) * 0.3;
    x[i] = bp(s) * Math.min(1, t / 0.03) * Math.min(1, (d - t) / 0.12) * (0.75 + 0.25 * Math.sin(TAU * 27 * t));
  }
  return x;
};
const chime = (f, a, tau = 0.9) => modal(new Float32Array(tau * 4 * SR | 0), [[f, a, tau], [f * 2.76, a * 0.35, tau * 0.45], [f * 5.4, a * 0.12, tau * 0.2], [f * 1.003, a * 0.5, tau * 0.8, 1]]);

const AMB = 6; // seconds; drive.js plays each bed twice at different speeds, left and right, so it is wide and hardly ever repeats

export const LOOPS = {
  ...Object.fromEntries(Object.keys(ENGINES).flatMap((k) => [[`engine_${k}`, () => engine(k)], [`engine_${k}_hi`, () => engine(k, true)]])),

  // ---- what the kart does
  skid: () => { // two tyres singing slightly apart, over rubber scrubbing
    const o = ring(1.5), n = o.length;
    for (const [hz, a, s] of [[1160, 0.26, 1], [1530, 0.18, 2]]) {
      const c = Math.round((hz * n) / SR), w = wob(s, 14, -7, 7), w2 = wob(s + 9, 100, -0.5, 0.5), lv = wob(s + 4, 19, 0, 1.2);
      for (let i = 0; i < n; i++) { const u = i / n, p = c * u + w(u) + w2(u); o[i] += a * lv(u) * Math.tanh(1.6 * Math.sin(TAU * p) + 0.7 * Math.sin(2 * TAU * p + 1)); }
    }
    air(o, 3, [['bp', wob(6, 9, 2400, 3600), 0.7]], wob(7, 40, 0.3, 1));
    return done(o);
  },
  sparks: () => { // fizz and tiny glittering pings
    const o = ring(1.5), r = rng(12);
    const dot = Array.from({ length: 6 }, (_, k) => noise(new Float32Array(SR * 0.012 | 0), decay(1, 0.0012 + 0.0006 * k, 0.0002), [['bp', 4200 + 900 * k, 1.4]], 20 + k));
    for (let k = 0; k < 420; k++) put(o, dot[k % 6], r() * 1.5, 0.15 + 0.85 * r() ** 3);
    for (let k = 0; k < 42; k++) put(o, modal(new Float32Array(SR * 0.08 | 0), [[2100 * 2.2 ** r(), 0.22, 0.014], [6100 + 1500 * r(), 0.1, 0.008]]), (k + 0.5 * r()) * (1.5 / 42), 0.5 + 0.5 * r());
    air(o, 5, [['hp', 5200], ['lp', 11000]], wob(3, 60, 0.03, 0.12));
    return done(o, 0.09);
  },
  wind: () => { // rushing past your ears
    const o = ring(3);
    air(o, 1, [['bp', wob(1, 5, 1300, 2300), 0.5]], wob(2, 9, 0.6, 1));
    air(o, 2, [['hp', 3500], ['lp', 9000]], wob(3, 13, 0.12, 0.35));
    air(o, 3, [['lp', 170]], wob(4, 11, 0.6, 1.4));
    return done(o);
  },
  glide: () => { // air over a wing, with the cloth fluttering
    const o = ring(2.5), fl = wob(5, 7, 0.5, 1);
    air(o, 6, [['bp', wob(6, 4, 850, 1500), 1.5]], (u) => fl(u) * (0.85 + 0.15 * Math.sin(TAU * 27 * u)));
    air(o, 7, [['bp', wob(7, 5, 2600, 3800), 0.8]], (u) => 0.45 * (1 - 0.35 * Math.max(0, Math.sin(TAU * 27 * u)) ** 3));
    air(o, 8, [['hp', 6000]], wob(8, 6, 0.05, 0.14));
    return done(o);
  },
  dirt: () => { // rumble, thuds and gravel under the floor
    const o = ring(1.5), r = rng(31);
    air(o, 1, [['lp', 150]], wob(1, 36, 0.4, 2.6));
    for (let k = 0; k < 17; k++) put(o, sweep(new Float32Array(SR * 0.12 | 0), (t) => 60 + 90 * Math.exp(-t / 0.015), decay(0.35, 0.03, 0.002)), (k + 0.7 * r()) * (1.5 / 17), 0.4 + 0.8 * r());
    const stone = [0, 1, 2, 3].map((k) => noise(new Float32Array(SR * 0.03 | 0), decay(1, 0.0035, 0.0004), [['bp', 1500 + 800 * k, 1.6]], 40 + k));
    for (let k = 0; k < 150; k++) put(o, stone[k % 4], r() * 1.5, 0.35 + 1.7 * r() ** 3);
    air(o, 2, [['bp', 2400, 0.6]], wob(2, 50, 0.04, 0.3));
    return done(o);
  },
  water: () => { // an outboard's burble, bubbles and spray
    const o = ring(2), r = rng(8);
    const glug = [0, 1, 2, 3, 4].map((k) => sweep(new Float32Array(SR * 0.13 | 0), (t) => (190 + 70 * k) * (1 + 5.5 * t), decay(1, 0.017 + 0.004 * k, 0.004)));
    for (let k = 0; k < 44; k++) put(o, glug[(k * 3) % 5], (k + 0.45 * r()) / 22, (k % 2 ? 0.4 : 0.65) * (0.6 + 0.6 * r()));
    for (let k = 0; k < 40; k++) put(o, sweep(new Float32Array(SR * 0.06 | 0), (t) => (600 + 90 * (k % 9)) * (1 + 9 * t), decay(0.24, 0.011, 0.002)), 2 * r(), r());
    air(o, 2, [['bp', wob(4, 6, 2200, 3600), 0.8]], wob(5, 19, 0.07, 0.26));
    air(o, 3, [['lp', 300]], wob(6, 15, 0.3, 0.9));
    return done(o);
  },
  jet: () => { // boost flame: a soft roar with a flutter and a hiss on top
    const o = ring(1.5), fl = wob(1, 48, 0.45, 1.2);
    air(o, 1, [['bp', wob(3, 5, 260, 380), 0.7]], (u) => 1.6 * fl(u));
    air(o, 2, [['bp', wob(2, 6, 1500, 2300), 0.9]], (u) => 0.55 * fl(u + 0.01));
    air(o, 3, [['hp', 3800], ['lp', 10000]], wob(4, 30, 0.18, 0.36));
    for (let i = 0; i < o.length; i++) o[i] = Math.tanh(o[i] * 1.6);
    return done(o);
  },

  // ---- the air of each course
  amb_meadow: () => { // breeze in the leaves, small birds
    const o = ring(AMB);
    air(o, 1, [['bp', wob(1, 4, 380, 620), 0.6]], wob(2, 5, 0.12, 0.3));
    air(o, 2, [['bp', 3600, 0.6]], wob(3, 7, 0.02, 0.09));
    put(o, bird([[0, 0.09, 3300, 4100], [0.14, 0.09, 3300, 4100], [0.28, 0.24, 4300, 3100, 0.9]]), 0.5, 0.3);
    put(o, bird([0, 1, 2, 3, 4, 5].map((k) => [k * 0.075, 0.055, 5200 - 120 * k, 4300, 0.8 - 0.08 * k])), 2.35, 0.17);
    put(o, bird([[0, 0.3, 2500, 2700, 0.8, 22], [0.38, 0.13, 3500, 2900]]), 3.9, 0.22);
    put(o, bird([[0, 0.07, 4700, 5600], [0.12, 0.07, 4700, 5600]]), 5.2, 0.12);
    return done(o, 0.06);
  },
  amb_canyon: () => { // dry whistling wind, crickets, a hawk far off
    const o = ring(AMB), r = rng(4), lv = wob(3, 6, 0.1, 0.42);
    air(o, 1, [['bp', wob(2, 5, 380, 760), 2.6]], lv);
    air(o, 2, [['bp', 1900, 0.5]], (u) => 0.16 * lv(u));
    const tick = sweep(new Float32Array(SR * 0.02 | 0), () => 4350, (t) => arc(t, 0.018));
    for (let g = 0; g < 9; g++) { const at = (g + 0.3 * r()) * (AMB / 9), l = 0.05 + 0.04 * r(); for (let k = 0; k < 4; k++) put(o, tick, at + k * 0.031, l * (0.6 + 0.13 * k)); }
    put(o, tail(call((t) => (t < 0.12 ? 2300 + 4500 * t : 2850 - 950 * (t - 0.12)), 0.95, 2500, 3), 0.45, 0.23, 4), 1.7, 0.2);
    return done(o, 0.06);
  },
  amb_frosty: () => { // thin cold wind, sleigh bells somewhere below
    const o = ring(AMB), r = rng(6), lv = wob(5, 5, 0.15, 0.5);
    air(o, 1, [['bp', wob(4, 6, 620, 1150), 5]], lv);
    air(o, 2, [['bp', wob(6, 6, 1500, 2300), 4]], (u) => 0.3 * lv(u + 0.1));
    air(o, 3, [['hp', 4500]], wob(7, 8, 0.012, 0.05));
    const jing = [0, 1, 2].map((k) => modal(new Float32Array(SR * 0.5 | 0), [[5230 + 310 * k, 0.5, 0.05], [6880 + 190 * k, 0.4, 0.07], [8420 - 240 * k, 0.3, 0.05], [3890 + 90 * k, 0.14, 0.06]]));
    for (let k = 0; k < 14; k++) if (k !== 5 && k !== 6 && k !== 12) put(o, jing[k % 3], 0.8 + k * 0.36 + 0.012 * r(), (k % 2 ? 0.05 : 0.1) * Math.sin((Math.PI * (k + 1)) / 15));
    return done(o, 0.06);
  },
  amb_neon: () => { // city hum, cars passing far away, a sign that buzzes
    const o = ring(AMB), buzz = wob(9, 60, -0.9, 1);
    [[100, 0.028], [150, 0.02], [200, 0.034], [300, 0.018], [400, 0.012]].forEach(([f, a], i) => hum(o, f, a, wob(i, 4, 0.7, 1)));
    air(o, 1, [['lp', 240]], 0.2);
    for (const [at, w, a, s] of [[0.24, 0.13, 0.5, 1], [0.7, 0.1, 0.35, 2]]) { const b = (u) => { const d = Math.abs(((u - at + 1.5) % 1) - 0.5) / w; return d < 1 ? (1 - d) ** 2 : 0; }; air(o, 10 + s, [['bp', (u) => 420 + 900 * b(u), 0.8]], (u) => a * b(u)); }
    const n = o.length; // mains buzz: a 100 Hz crackle heard through a tube
    const tube = filter('bp', 3100, 1.8), c = Math.round((100 * n) / SR);
    for (let i = -4000; i < n; i++) { const j = (i + n) % n, u = j / n, p = (c * u) % 1, on = u > 0.42 && u < 0.62 ? Math.max(0, buzz(u)) : 0, y = tube((p < 0.5 ? 1 : -1) * Math.exp(-(p % 0.5) * 9) * on); if (i >= 0) o[i] += y * 0.1; }
    return done(o, 0.06);
  },
  amb_lagoon: () => { // waves rolling up the beach, gulls
    const o = ring(AMB);
    const wave = (u) => { const x = (u + 0.9) % 1; return x < 0.35 ? (x / 0.35) ** 2 : Math.exp(-(x - 0.35) * 4.2) * (1 - Math.max(0, x - 0.85) / 0.15); };
    air(o, 1, [['bp', (u) => 380 + 700 * wave(u), 0.6]], (u) => 0.12 + 0.5 * wave(u));
    air(o, 2, [['hp', (u) => 3800 - 1200 * wave(u)], ['lp', 9000]], (u) => 0.012 + 0.16 * wave(u - 0.06) ** 1.5);
    const kyow = (hz, d) => call((t) => hz * (0.78 + 0.34 * arc(t + 0.02, d * 0.7) - 0.12 * (t / d)), d, 1900, hz | 0);
    [[0.6, 1350, 0.34, 0.2], [1.02, 1300, 0.28, 0.16], [1.38, 1240, 0.26, 0.11], [4.2, 1480, 0.42, 0.09]].forEach(([at, hz, d, g]) => put(o, tail(kyow(hz, d), 0.3, 0.16, 2), at, g));
    return done(o, 0.06);
  },
  amb_sky: () => { // thin high air, wind chimes (in C, like the course's song)
    const o = ring(AMB), r = rng(14);
    air(o, 1, [['bp', wob(1, 5, 1500, 2600), 1]], wob(2, 6, 0.05, 0.2));
    air(o, 2, [['bp', wob(3, 4, 480, 800), 0.8]], wob(4, 5, 0.06, 0.2));
    air(o, 3, [['hp', 6000]], wob(5, 7, 0.005, 0.03));
    [[0.4, 0], [0.62, 3], [1.05, 1], [2.9, 4], [3.02, 2], [3.5, 0], [4.7, 3]].forEach(([at, k]) => put(o, chime([1568, 1760, 2093, 2349, 2637][k], 0.09), at + 0.05 * r(), 0.5 + 0.5 * r()));
    return done(o, 0.06);
  },
};
