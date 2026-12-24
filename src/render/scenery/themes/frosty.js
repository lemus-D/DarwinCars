// Frosty Peaks: a clear winter afternoon in the mountains.
// The lap: chalet village (1085-42), glacier jump (42-144), spruce forest and frozen falls (150-345), ski hill (380-520),
// skating lake (520-700), gorge under Frosty Peak (719-803), ice arches (803-900), snowman field (905-1080).
import * as THREE from 'three';
import { tex, paint, proto, swarm, mulberry } from '../kit.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ palette ([bottom, top] pairs)
const SNOW = ['#dfe9ff', '#fffdf8'], DRIFT = ['#eef3ff', '#fffdf8'];
const FIR = [['#4f9c86', '#1f5a58'], ['#458f86', '#1c4f5a'], ['#5fa585', '#28665a']]; // bough tips, inside of the tree
const FAR_FIR = [['#5b9a9c', '#2f6478'], ['#548f9c', '#2b5a74']];
const BARK = ['#5d4450', '#8a6252'], WOOD = '#b0714a', WOOD_D = '#85503d', WOOD_L = '#d79a68', STONE = ['#8791bd', '#aeb8dc'];
const RED = '#d9483f', ORANGE = '#f28a3c', GLOW = '#ffc767', NAVY = '#37467c', STEEL = ['#5f76b4', '#8ba2d6'];
const ICE = ['#7cc0ee', '#def6ff'], ICE_L = ['#b4e2f8', '#f8feff'], ICE_V = ['#a3b2f0', '#e6ecff'];
const ROCK = ['#7488c6', '#94a8dc'];

const LAKE = { x: 3330, z: 2200, rx: 560, rz: 430 };
const lakeR = (x, z) => Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz);
const SKI = { x0: 4640, z0: 1960, x1: 6000, z1: 2330 };
/** How far up the ski hill a point is (0 foot .. 1 top) and how far off its middle line. */
function onSki(x, z) {
  const dx = SKI.x1 - SKI.x0, dz = SKI.z1 - SKI.z0, L = Math.hypot(dx, dz), ax = x - SKI.x0, az = z - SKI.z0;
  return { u: (ax * dx + az * dz) / (L * L), v: (az * dx - ax * dz) / L };
}

export const look = {
  theme: { road: '#a3b2da', roadLine: '#ffffff', curbA: '#5f9fe8', curbB: '#ffffff' },
  trim: { a: '#d8434e', b: '#ffffff', c: '#2f6fc4', post: '#8a5a44', ink: '#2d3a66' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffffff', tint2: '#e6f2ff', n: 1500, size: 4.5, fall: 34, sway: 22 }, // drifting specks in the air
  sky: { top: '#3a70d2', mid: '#7fb4ef', bot: '#cfe2fb', glow: '#ffe2bd', wisps: 0.45 },
  fog: ['#c6d8f6', 900, 6200], hemi: ['#dce8ff', '#a8bcec', 1.15], sunCol: '#fff1dc', sunK: 2.12, shade: '#8296e0', rim: '#ffffff',
  ground: { a: '#e3ecfd', b: '#fcfcff', c: '#d3e1f8', detail: 'snow', tile: 420, k: 0.32 },
  verge: '#cfdcf5',
  road: { paint: paintRoad },
  water: { deep: '#2f86cc', light: '#a9e4f8', foam: '#ffffff' },
  pit: { top: '#e8f1ff', mid: '#9cc8f2', low: '#6a93dc' },
  bank: '#eef5ff', bankTop: '#ffffff',
  clouds: { n: 14, lit: '#fffaf2', under: '#a9bcea', y: [0.10, 0.40] },
  horizon: [
    { R: 5600, top: '#a9bfee', h: (a, n) => 260 + 560 * Math.pow(n(17, 1), 1.3) + 130 * n(53, 2) },
    { R: 5200, top: '#b9cdf3', h: (a, n) => 130 + 300 * n(23, 3) + 70 * n(71, 4) },
  ],
  terrain: {
    start: 430, ramp: 520,
    shape(n, n2, d, x, z) {
      const s = onSki(x, z), hill = 400 * ss(0, 1, s.u) * ss(1000, 260, Math.abs(s.v));
      const flat = ss(1.15, 1.6, lakeR(x, z));
      return Math.max(hill, (18 + 110 * ss(0.35, 0.75, n) + 40 * (n2 - 0.5)) * flat + 110 * ss(1100, 2600, d) * (0.4 + 0.6 * n));
    },
  },
};

/** Cold blue asphalt, swept clear of snow: polished lanes, powder blown in from both edges. */
function paintRoad(c, w, h, th, r) {
  c.fillStyle = th.road; c.fillRect(0, 0, w, h);
  const wrap = (y, fn) => { for (const dy of [-h, 0, h]) fn(y + dy); };
  const soft = (x, y0, q, col, a) => wrap(y0, (y) => { const g = c.createRadialGradient(x, y, 0, x, y, q); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - q, y - q, q * 2, q * 2); });
  for (let i = 0; i < 30; i++) soft(r() * w, r() * h, 60 + r() * 90, r() < 0.5 ? '232,242,255' : '70,88,160', 0.10);
  for (const x of [0.29, 0.71]) { const g = c.createLinearGradient((x - 0.13) * w, 0, (x + 0.13) * w, 0); g.addColorStop(0, 'rgba(70,88,160,0)'); g.addColorStop(0.5, 'rgba(70,88,160,0.13)'); g.addColorStop(1, 'rgba(70,88,160,0)'); c.fillStyle = g; c.fillRect((x - 0.13) * w, 0, 0.26 * w, h); }
  c.lineCap = 'round';
  for (let i = 0; i < 8; i++) { // long scuffs from sledges and tyres
    const x = (r() < 0.5 ? 0.29 : 0.71) * w + (r() - 0.5) * 90, y0 = r() * h, l = 80 + r() * 170;
    wrap(y0, (y) => { c.strokeStyle = r() < 0.5 ? 'rgba(236,245,255,0.16)' : 'rgba(70,88,160,0.14)'; c.lineWidth = 2 + r() * 4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 8, y + l); c.stroke(); });
  }
  c.fillStyle = th.roadLine;
  for (const y of [0.09, 0.59]) { c.globalAlpha = 0.9; c.beginPath(); c.roundRect(w / 2 - 7, y * h, 14, h * 0.27, 7); c.fill(); }
  c.fillRect(24, 0, 12, h); c.fillRect(w - 36, 0, 12, h); c.globalAlpha = 1;
  for (let i = 0; i < 420; i++) { // powder along both edges
    const d = Math.pow(r(), 2.2) * 58, q = (3 + r() * 7) * (1 - d / 90), x = r() < 0.5 ? d - 3 : w - d + 3;
    c.fillStyle = `rgba(247,250,255,${0.25 + r() * 0.35})`; wrap(r() * h, (y) => { c.beginPath(); c.ellipse(x, y, q * 0.6, q * 1.3, 0, 0, 7); c.fill(); });
  }
}

// ------------------------------------------------------------------ own shapes, as raw geometry for the builder
/** pos, idx -> {p, n, i, y0, y1}. crisp 0 = smooth, 1 = flat faces; in between gives soft facets. */
function shape(pos, idx, crisp = 0) {
  const n = new Float32Array(pos.length), F = [];
  for (let k = 0; k < idx.length; k += 3) {
    const [a, b, c] = [idx[k] * 3, idx[k + 1] * 3, idx[k + 2] * 3];
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    const f = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const q of [a, b, c]) for (let j = 0; j < 3; j++) n[q + j] += f[j];
    const L = Math.hypot(...f) || 1; F.push(f.map((v) => v / L));
  }
  for (let k = 0; k < n.length; k += 3) { const L = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= L; n[k + 1] /= L; n[k + 2] /= L; }
  let y0 = Infinity, y1 = -Infinity; for (let k = 1; k < pos.length; k += 3) { y0 = Math.min(y0, pos[k]); y1 = Math.max(y1, pos[k]); }
  if (!crisp) return { p: pos, n, i: idx, y0, y1 };
  const P = [], N = [], I = [];
  idx.forEach((v, k) => { const f = F[(k / 3) | 0]; I.push(k); for (let j = 0; j < 3; j++) { P.push(pos[v * 3 + j]); N.push(n[v * 3 + j] * (1 - crisp) + f[j] * crisp); } });
  return { p: P, n: N, i: I, y0, y1 };
}
/** Joins rings of `seg` points (listed top to bottom, counter-clockwise from above) into a closed skin. */
function rings(list, seg, crisp) {
  const pos = [], idx = [];
  for (const ring of list) for (const q of ring) pos.push(...q);
  for (let k = 0; k < list.length - 1; k++) for (let j = 0; j < seg; j++) { const a = k * seg + j, b = k * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  return shape(pos, idx, crisp);
}
const ring = (seg, fn) => Array.from({ length: seg }, (_, j) => { const a = (j / seg) * TAU, [r, y] = fn(j, a); return [Math.cos(a) * r, y, -Math.sin(a) * r]; });
const put = (B, g, col, s = 1, x = 0, y = 0, z = 0, o) => { const [a, b, c] = Array.isArray(s) ? s : [s, s, s]; B._prim(g, col, x, y, z, a, b, c, o); };
const SHAPES = {};

/** One tier of a fir, radius 1 and height 1: drooping boughs with rounded ends, and the snow lying on them. */
function skirt(n, seed) {
  return (SHAPES[`k${n}|${seed}`] ||= (() => {
    const r = mulberry(seed * 31 + 7), S = n * 3, B = Array.from({ length: n }, () => [0.86 + r() * 0.24, (r() - 0.5) * 0.14, r()]);
    const gap = (j) => j % 3 === 0, len = (j) => B[(j / 3) | 0][0] * (j % 3 === 1 ? 1 : 0.96), drop = (j) => B[(j / 3) | 0][1], q = (j) => B[(j / 3) | 0][2];
    return {
      green: rings([
        ring(S, (j) => [gap(j) ? 0.4 : 0.46, 0.5]),
        ring(S, (j) => (gap(j) ? [0.64, 0.24] : [0.84 * len(j), 0.16 + drop(j)])), ring(S, (j) => (gap(j) ? [0.68, 0.12] : [len(j), -0.05 + drop(j)])),
        ring(S, () => [0.3, 0.16]),
      ], S),
      snow: rings([
        ring(S, () => [0.05, 1.05]), ring(S, (j) => [gap(j) ? 0.43 : 0.5, 0.57]),
        ring(S, (j) => (gap(j) ? [0.5 + q(j) * 0.1, 0.45] : [0.85 * len(j), 0.24 + drop(j)])), ring(S, (j) => (gap(j) ? [0.48 + q(j) * 0.1, 0.35] : [0.87 * len(j), 0.13 + drop(j)])),
      ], S),
    };
  })());
}
/** The same tier for trees in the distance: pointed boughs, a third of the triangles. */
function farSkirt(seed) {
  return (SHAPES[`f${seed}`] ||= (() => {
    const r = mulberry(seed * 17 + 3), S = 10, J = Array.from({ length: S }, () => 0.9 + r() * 0.2), tip = (j) => j % 2;
    return {
      green: rings([ring(S, (j) => (tip(j) ? [0.84 * J[j], 0.2] : [0.5, 0.4])), ring(S, (j) => (tip(j) ? [J[j], -0.06] : [0.7, 0.1])), ring(S, () => [0.3, 0.16])], S),
      snow: rings([ring(S, () => [0.03, 1.05]), ring(S, (j) => (tip(j) ? [0.86 * J[j], 0.2] : [0.53, 0.42]))], S),
    };
  })());
}
/** Snowy fir, about 150 tall at s = 1. slim 0.7..1.2 sets the width. */
function fir(B, s, cols, { slim = 1 } = {}) {
  const lo = B.lo, seed = Math.floor(B.rnd() * 4), tiers = lo ? 3 : 4, r0 = B.rnd() * TAU;
  B.lathe(BARK, [[9 * s, -4], [6 * s, 5 * s], [5 * s, 26 * s]], 0, 0, 0, { seg: lo ? 5 : 8 });
  for (let k = 0; k < tiers; k++) {
    const u = k / (tiers - 0.35), R = 47 * (1 - u * 0.68) * slim * s, h = (lo ? 74 : 62) * (1 - u * 0.3) * s, y = (15 + u * 104) * s, g = lo ? farSkirt(seed + k) : skirt(6, seed + k), o = { ry: r0 + k * 0.9 };
    put(B, g.green, cols, [R, h, R], 0, y, 0, o);
    put(B, g.snow, SNOW, [R, h, R], 0, y, 0, o);
  }
}

/** Mountain with soft facets: rock ribs breaking through snow, a clean white cap. Returns {rock, snow}. */
function cragGeo(seed) {
  return (SHAPES[`c${seed}`] ||= (() => {
    const r = mulberry(seed * 977 + 5), S = 22, K = 8, ph = r() * TAU, ribs = 4 + Math.floor(r() * 3), lx = (r() - 0.5) * 0.3, lz = (r() - 0.5) * 0.3, pos = [], rib = [];
    for (let k = 0; k <= K; k++) {
      const t = k / K; // 0 top .. 1 foot, then a skirt that runs into the ground
      for (let j = 0; j < S; j++) {
        const a = (j / S) * TAU + t * 0.25, w = 0.5 + 0.5 * Math.cos(a * ribs + ph + Math.sin(a * 2 + ph) * 0.9), out = Math.pow(t, 0.92) * (0.78 + 0.34 * w * Math.min(1, t * 2)) + (r() - 0.5) * 0.07 * t;
        rib.push(w); pos.push(Math.cos(a) * out + lx * (1 - t), (1 - Math.pow(t, 0.86)) + (k && k < K ? (r() - 0.5) * 0.07 : 0) + 0.05 * w * (k && k < K ? 1 : 0) - (k === K ? 0.06 : 0), -Math.sin(a) * out + lz * (1 - t));
      }
    }
    for (let j = 0; j < S; j++) { const q = (K * S + j) * 3; rib.push(0); pos.push(pos[q] * 1.1, -0.2, pos[q + 2] * 1.1); }
    const rock = [], snow = [];
    for (let k = 0; k <= K; k++) for (let j = 0; j < S; j++) {
      const a = k * S + j, b = k * S + (j + 1) % S, tri = k ? [[a, a + S, b], [b, a + S, b + S]] : [[a, a + S, b + S]];
      for (const q of tri) {
        const h = (pos[q[0] * 3 + 1] + pos[q[1] * 3 + 1] + pos[q[2] * 3 + 1]) / 3, w = (rib[q[0]] + rib[q[1]] + rib[q[2]]) / 3;
        (h < 0.66 - 0.2 * r() && h > 0.10 + 0.1 * r() && w > 0.42 + 0.35 * h ? rock : snow).push(...q);
      }
    }
    return { rock: shape(pos, rock, 0.7), snow: shape(pos, snow, 0.5), top: [lx, lz] };
  })());
}
function crag(B, x, z, R, H, seed, ry = 0) {
  const g = cragGeo(seed); let y = Infinity; // stands on the lowest ground round its foot
  for (let k = 0; k < 10; k++) y = Math.min(y, B.heightAt(x + Math.cos(k * TAU / 10) * R * 1.05, z + Math.sin(k * TAU / 10) * R * 1.05));
  B.at(x, y - 10 - B.heightAt(x, z), z, ry, 1, () => { put(B, g.snow, ['#dbe6fd', '#fffaf2'], [R, H, R]); put(B, g.rock, ROCK, [R, H, R]); });
}

/** Six-sided ice crystal of height 1, radius about 0.2, with a slanted point. */
const crystalGeo = () => (SHAPES.crystal ||= rings([ring(6, () => [0.004, 1]), ring(6, (j) => [0.17, 0.74 + 0.06 * Math.cos(j * 1.05)]), ring(6, () => [0.2, 0.3]), ring(6, () => [0.15, -0.05])], 6, 0.85));
/** A family of crystals leaning away from one tall one. */
function crystals(B, s, n = 6, cols = [ICE, ICE_L, ICE, ICE_V]) {
  const r = B.rnd;
  put(B, crystalGeo(), cols[0], [92 * s, 118 * s, 92 * s], 0, 0, 0, { rz: (r() - 0.5) * 0.2, ry: r() * TAU });
  for (let k = 1; k < n; k++) {
    const a = (k / (n - 1)) * TAU + r() * 0.5, d = (17 + r() * 10) * s, h = (38 + r() * 44) * s, t = 0.25 + r() * 0.3;
    put(B, crystalGeo(), cols[k % cols.length], [h * 0.95, h, h * 0.95], Math.cos(a) * d, 0, Math.sin(a) * d, { rz: -Math.cos(a) * t, rx: Math.sin(a) * t, ry: r() });
  }
  drift(B, 40 * s, 9 * s);
}

// ------------------------------------------------------------------ small things
/** Wind-blown snow that runs out smoothly into the ground. */
function drift(B, r, h, x = 0, z = 0, { sx = 1.2, ry = 0, col = DRIFT } = {}) {
  const ao = B.ao; B.ao = false;
  B.lathe(col, [[r * 1.15, -1], [r, h * 0.12], [r * 0.72, h * 0.5], [r * 0.4, h * 0.88], [r * 0.12, h], [0, h]], x, 0, z, { seg: B.lo ? 9 : 14, sx, ry });
  B.ao = ao;
}
function boulder(B, s) {
  const q = Math.floor(B.rnd() * 5);
  B.blob(ROCK, 20 * s, 0, 5 * s, 0, 1.25, 0.8, 1, { seed: q, rough: 0.34, facet: true }); B.blob(SNOW, 17 * s, -1 * s, 14 * s, 0, 1.2, 0.52, 1, { seed: q, rough: 0.2 });
  B.blob(ROCK, 11 * s, 23 * s, 2 * s, 9 * s, 1.1, 0.8, 1, { seed: q + 1, rough: 0.34, facet: true }); B.blob(SNOW, 9 * s, 23 * s, 7.5 * s, 9 * s, 1.1, 0.5, 1, { seed: q + 1, rough: 0.2 });
}
/** Cut logs stacked in a pyramid under a blanket of snow. */
function logPile(B, s, rows = 3) {
  for (let k = 0; k < rows; k++) for (let j = 0; j < rows - k; j++) {
    const z = (j - (rows - k - 1) / 2) * 19 * s, y = (9 + k * 16) * s, L = (74 + ((j * 7 + k * 5) % 3) * 6) * s;
    B.cyl(WOOD_D, 9 * s, 9 * s, L, L / 2, y, z, { rz: Math.PI / 2, seg: 10 });
    for (const e of [-1, 1]) { B.cyl(WOOD_L, 7.4 * s, 7.4 * s, 1.4 * s, e * L / 2 + 0.7 * s, y, z, { rz: Math.PI / 2, seg: 10 }); B.cyl(WOOD, 4 * s, 4 * s, 2.6 * s, e * L / 2 + 1.3 * s, y, z, { rz: Math.PI / 2, seg: 8 }); }
  }
  for (let k = 0; k < rows; k++) for (const e of k === rows - 1 ? [0] : [-1, 1]) B.blob(SNOW, 11 * s, (k % 2 ? 4 : -3) * s, (16.5 + k * 16) * s, e * ((rows - k - 1) / 2) * 19 * s + e * 2 * s, 3.1, 0.42, 0.78, { seed: k, rough: 0.16 }); // snow on every log that shows
}
function sledge(B, s, col = RED) {
  for (const z of [-9, 9]) { B.box(WOOD_L, 52 * s, 3 * s, 3 * s, 0, 0, z * s); B.tor(WOOD_L, 7 * s, 1.7 * s, 26 * s, 8.4 * s, z * s, { arc: Math.PI * 1.1, rz: -Math.PI / 2, seg: 12 }); for (const x of [-16, 12]) B.box(WOOD_L, 3 * s, 9 * s, 3 * s, x * s, 2 * s, z * s); }
  for (const z of [-7.4, 0, 7.4]) B.box(col, 50 * s, 3 * s, 6.4 * s, -1 * s, 11 * s, z * s);
}
/** Wooden post with a warm lantern. */
function lantern(B, h = 60, s = 1) {
  B.box(BARK, 5 * s, h * s, 5 * s, 0, 0, 0); B.box(WOOD_D, 20 * s, 3.4 * s, 3.4 * s, 7 * s, (h - 5) * s, 0); B.box(SNOW, 23 * s, 3.4 * s, 6 * s, 6 * s, (h - 1.6) * s, 0, { b: 1.4 * s });
  B.cyl(NAVY, 0.6 * s, 0.6 * s, 5 * s, 14 * s, (h - 10) * s, 0, { seg: 5 });
  B.cyl(GLOW, 4.4 * s, 5.4 * s, 10 * s, 14 * s, (h - 21) * s, 0, { seg: 8, glow: true });
  B.cone(NAVY, 7.5 * s, 6 * s, 14 * s, (h - 11.5) * s, 0, { seg: 8 }); B.cyl(NAVY, 5 * s, 5 * s, 2 * s, 14 * s, (h - 22.4) * s, 0, { seg: 8 });
  drift(B, 13 * s, 6 * s);
}
const HATS = {
  top(B, s) { B.cyl(NAVY, 15 * s, 15 * s, 2.6 * s, 0, 9 * s, 0, { rz: 0.14 }); B.cyl(NAVY, 9.4 * s, 10 * s, 15 * s, -0.6 * s, 11 * s, 0, { rz: 0.14 }); B.cyl(RED, 9.9 * s, 9.9 * s, 4 * s, -0.8 * s, 12.6 * s, 0, { rz: 0.14 }); },
  bobble(B, s) { B.hemi(RED, 12.6 * s, 0, 3 * s, 0, 1, 1.05, 1); B.tor('#fff4e6', 11.8 * s, 2.8 * s, 0, 4 * s, 0, { rx: Math.PI / 2 }); B.sph('#fff4e6', 5 * s, 0, 18 * s, 0); },
  bucket(B, s) { B.cyl(STEEL, 11.5 * s, 8 * s, 15 * s, 1 * s, 7 * s, 0, { rz: -0.18 }); B.tor(STEEL, 11 * s, 1.1 * s, 1 * s, 8 * s, 0, { rx: Math.PI / 2, ry: 0.18 }); },
};
/** Snowman facing +z, 96 tall at s = 1. */
function snowman(B, s, hat = 'top', scarf = RED) {
  drift(B, 34 * s, 7 * s);
  B.sph(SNOW, 25 * s, 0, 20 * s, 0, 1.06, 0.92, 1.02); B.sph(SNOW, 18.5 * s, 0, 51 * s, 0, 1.03, 0.94, 1); B.sph(SNOW, 13.5 * s, 0, 75 * s, 0);
  B.cone([ORANGE, '#ffb067'], 2.7 * s, 15 * s, 0, 75 * s, 12 * s, { rx: Math.PI / 2 + 0.08, seg: 8 });
  for (const e of [-1, 1]) { B.sph(NAVY, 1.9 * s, e * 5 * s, 79 * s, 12 * s); B.sph('#ffc4b8', 2.6 * s, e * 8 * s, 73 * s, 9.6 * s, 1, 0.7, 0.5); }
  for (let k = -2; k <= 2; k++) B.sph(NAVY, 1.1 * s, k * 2.3 * s, (69.6 + k * k * 0.55) * s, 12 * s);
  for (const y of [59, 51, 43]) B.sph(NAVY, 2 * s, 0, y * s, (Math.sqrt(Math.max(0, 1 - ((y - 51) / 17.4) ** 2)) * 18.5 + 0.2) * s);
  B.tor(scarf, 12.4 * s, 3.7 * s, 0, 64 * s, 0, { rx: Math.PI / 2 }); B.box(scarf, 7 * s, 21 * s, 3 * s, 7 * s, 43 * s, 16.6 * s, { rx: 0.1, rz: -0.12 }); B.box('#ffe9d0', 7.2 * s, 3 * s, 3.2 * s, 8.8 * s, 45 * s, 16.9 * s, { rx: 0.1, rz: -0.12 });
  for (const e of [-1, 1]) { // twig arms
    B.cyl(WOOD_D, 1.7 * s, 1.1 * s, 31 * s, e * 16 * s, 53 * s, 0, { rz: -e * 1.0, seg: 6 }); for (const t of [0.35, 1.5]) B.cyl(WOOD_D, 0.9 * s, 0.6 * s, 9 * s, e * 38 * s, 67 * s, 0, { rz: -e * t, seg: 5 });
  }
  B.at(0, 77 * s, 0, 0, 1, () => HATS[hat](B, s));
}
/** Penguin facing +x, 34 tall at s = 1. */
function penguin(b, s = 1, scarf = RED) {
  b.lathe(['#3d4f8c', '#566cab'], [[7 * s, 1.5 * s], [11 * s, 6 * s], [11.6 * s, 13 * s], [9 * s, 21 * s], [8.2 * s, 26 * s], [6.4 * s, 31 * s], [2.8 * s, 34 * s], [0, 34.4 * s]], 0, 0, 0, { seg: 12 });
  b.sph('#fff9f0', 9.4 * s, 3.4 * s, 12 * s, 0, 0.92, 1.12, 0.92); for (const e of [-1, 1]) b.sph('#fff9f0', 4.2 * s, 4.6 * s, 26 * s, e * 2.7 * s, 0.9, 1, 0.9);
  b.cone([ORANGE, '#ffb45e'], 2.4 * s, 5.6 * s, 7.6 * s, 24.6 * s, 0, { rz: -Math.PI / 2, seg: 7 });
  for (const e of [-1, 1]) { b.sph('#1f2a52', 1.7 * s, 8 * s, 27 * s, e * 2.7 * s); b.sph('#ffffff', 0.6 * s, 9.5 * s, 27.9 * s, e * 2.4 * s); b.sph('#ffb3a6', 1.8 * s, 7.4 * s, 23.4 * s, e * 4.6 * s, 0.6, 0.6, 1); b.sph('#45589a', 7.5 * s, -0.6 * s, 14.5 * s, e * 11 * s, 0.62, 1.15, 0.26, { rx: -e * 0.35 }); b.sph(ORANGE, 3.8 * s, 5 * s, 1.4 * s, e * 5 * s, 1.5, 0.42, 1); }
  if (scarf) { b.lathe(scarf, [[8.2 * s, 19 * s], [10.4 * s, 20.6 * s], [10.4 * s, 22.4 * s], [8 * s, 24.2 * s]], 0, 0, 0, { seg: 12 }); b.box(scarf, 2.4 * s, 10 * s, 4.4 * s, 10 * s, 11 * s, 4 * s, { rz: 0.1, b: 0 }); }
}
function igloo(B, s) { // rings of snow blocks and an entrance tunnel
  B.hemi('#bccdf0', 50 * s, 0, 0, 0, 1, 0.86, 1);
  for (let k = 0; k < 5; k++) {
    const e0 = (k / 5.8) * Math.PI / 2, e = e0 + 0.1, rr = Math.cos(e0) * 50 * s, y = Math.sin(e0) * 44 * s, n = [15, 14, 12, 9, 5][k];
    for (let j = 0; j < n; j++) { const a = ((j + (k % 2) * 0.5) / n) * TAU; if (k < 2 && Math.cos(a) > 0.92) continue; B.box(SNOW, 7 * s, 13.4 * s, (TAU * rr) / n - 1.6 * s, Math.cos(a) * rr, y, -Math.sin(a) * rr, { ry: a, rz: e, b: 2 * s }); }
  }
  B.sph(SNOW, 16 * s, 0, 44.5 * s, 0, 1, 0.4, 1);
  for (const x of [49, 60]) B.tor(SNOW, 19 * s, 7 * s, x * s, 0, 0, { arc: Math.PI, ry: Math.PI / 2, seg: 14 });
  B.cyl('#5d78c4', 15 * s, 15 * s, 2 * s, 56 * s, 0, 0, { rz: Math.PI / 2, seg: 14 });
  drift(B, 62 * s, 7 * s);
}

// ------------------------------------------------------------------ buildings
const gable = () => (SHAPES.gable ||= shape([-0.5, 0, 0.5, 0.5, 0, 0.5, 0, 1, 0.5, 0.5, 0, -0.5, -0.5, 0, -0.5, 0, 1, -0.5], [0, 1, 2, 3, 4, 5, 1, 3, 5, 1, 5, 2, 4, 0, 2, 4, 2, 5], 1));
/** Icicles of uneven length hanging along x from x0 to x1. */
function icicles(B, x0, x1, y, z, n, size = 1) { for (let k = 0; k < n; k++) { const h = (5 + 10 * B.rnd()) * size; B.cone(['#f4fcff', '#a9dcf8'], 1.7 * size, h, x0 + (x1 - x0) * ((k + 0.5) / n), y, z, { rx: Math.PI, seg: 5 }); } }
/** Lit window on a wall facing +z. */
function pane(B, x, y, z, w, h, shut) {
  B.box('#fff3e0', w + 5, h + 5, 2.4, x, y - 2.5, z); B.box(['#ffb54e', '#ffd98a'], w, h, 2.8, x, y, z + 0.4, { glow: true, b: 0 });
  B.box('#fff3e0', 1.8, h, 3.6, x, y, z + 0.4, { b: 0 }); B.box('#fff3e0', w, 1.8, 3.6, x, y + h * 0.55, z + 0.4, { b: 0 });
  if (shut) for (const e of [-1, 1]) B.box(shut, w * 0.5, h + 4, 2, x + e * (w * 0.78 + 2), y - 2, z);
  B.box(SNOW, w + 8, 3, 6, x, y - 4.6, z + 2, { b: 1.3 });
}
/**
 * Alpine chalet, front gable towards +z. w, d footprint; h wall height; steep = rise of the roof per unit of half width.
 * The chimney pot is added to fx.smoke.
 */
function chalet(B, fx, { w = 118, d = 100, h = 58, steep = 0.52, shut = RED, wood = WOOD, balcony = true, smoke = true, plank = WOOD_D } = {}) {
  const lower = balcony ? h * 0.5 : 0, gh = (w / 2) * steep, over = 20, pitch = Math.atan(steep), L = (w / 2 + over) / Math.cos(pitch), top = h + gh;
  B.box(STONE, w + 8, 10, d + 8, 0, 0, 0);
  if (lower) B.box(['#efe0d3', '#fff4e6'], w, lower, d, 0, 8, 0);
  B.box(wood, w + (lower ? 4 : 0), h - lower - 8, d + (lower ? 4 : 0), 0, lower + 8, 0);
  for (let y = lower + 16; y < h - 3; y += 9) B.box(plank, w + (lower ? 5.4 : 1.4), 1.3, d + (lower ? 5.4 : 1.4), 0, y, 0, { b: 0 });
  put(B, gable(), [wood, WOOD_L], [w + (lower ? 4 : 0), gh, d + (lower ? 4 : 0)], 0, h, 0);
  for (const e of [-1, 1]) { // roof: boards, painted verge, then a thick quilt of snow that overhangs a little
    const at = (l, y) => [e * (l / 2) * Math.cos(pitch), top + y - (l / 2) * Math.sin(pitch)], o = { rz: -e * pitch };
    let [x, y] = at(L, 0); B.box(WOOD_D, L, 5, d + 44, x, y, 0, o);
    [x, y] = at(L, -4); for (const f of [-1, 1]) B.box(shut, L, 8, 3, x, y, f * (d / 2 + 22), o);
    [x, y] = at(L + 5, 5); B.box(SNOW, L + 5, 13, d + 50, x, y, 0, { ...o, b: 5.5 });
    B.at(e * (w / 2 + over + 1), h - over * steep, 0, Math.PI / 2, 1, () => icicles(B, -d / 2 - 16, d / 2 + 16, 2, 0, 9));
  }
  B.cyl(SNOW, 8, 8, d + 49, 0, top + 9, -(d + 49) / 2, { rx: Math.PI / 2, seg: 12 }); for (const f of [-1, 1]) B.box(shut, 12, 12, 3.4, 0, top - 10, f * (d / 2 + 22), { b: 2 });
  const zf = d / 2 + (lower ? 2 : 0);
  B.box(WOOD_D, 24, 36, 3, -w * 0.24, 8, d / 2); B.box(shut, 19, 32, 3, -w * 0.24, 8, d / 2 + 1); B.sph(GLOW, 1.6, -w * 0.24 + 6, 24, d / 2 + 3); // door
  B.box(STONE, 34, 6, 16, -w * 0.24, 0, d / 2 + 10); B.box(STONE, 28, 4, 10, -w * 0.24, 6, d / 2 + 6);
  pane(B, w * 0.12, 18, d / 2, 17, 15, lower ? shut : null); if (w > 100) pane(B, w * 0.35, 18, d / 2, 17, 15, null);
  if (balcony) {
    B.box(WOOD_D, w + 10, 4, 24, 0, lower + 7, zf + 10); for (const x of [-w / 2 + 6, w / 2 - 6]) B.box(WOOD_D, 5, 26, 5, x, lower - 14, zf + 1, { rx: 0.72 });
    B.box(wood, w + 12, 4, 4, 0, lower + 24, zf + 21); for (let x = -w / 2; x <= w / 2; x += w / 10) B.box(WOOD_L, 5, 15, 2, x, lower + 10, zf + 21, { b: 0 });
    B.box(SNOW, w + 14, 4.5, 7, 0, lower + 27.4, zf + 21, { b: 2 });
    for (const x of [-0.28, 0, 0.28]) pane(B, x * w, lower + 13, zf, x ? 15 : 18, 17, x ? shut : null);
  }
  pane(B, 0, h + gh * 0.24, zf, 12, 12, null);
  for (const e of [-1, 1]) B.at(e * w / 2, 0, 0, e * Math.PI / 2, 1, () => { pane(B, -d * 0.24, 20, lower ? 0 : 0, 16, 15, null); pane(B, d * 0.24, 20, 0, 16, 15, null); });
  B.at(0, 0, 0, Math.PI, 1, () => { for (const e of [-0.25, 0.25]) pane(B, e * w, 20, d / 2, 16, 15, shut); });
  const cx = w * 0.26, cy = top - cx * steep; // chimney
  B.box(STONE, 17, 44, 17, cx, cy - 12, -d * 0.22); B.box(STONE, 21, 5, 21, cx, cy + 28, -d * 0.22); B.box(SNOW, 21, 7, 21, cx, cy + 33, -d * 0.22, { b: 3 });
  if (smoke) { const E = B.M.elements, z = -d * 0.22, y = cy + 44; fx.smoke.push({ x: E[0] * cx + E[4] * y + E[8] * z + E[12], y: E[1] * cx + E[5] * y + E[9] * z + E[13], z: E[2] * cx + E[6] * y + E[10] * z + E[14] }); }
  drift(B, 40, 15, w / 2 + 10, 0, { sx: 0.6 }); drift(B, 36, 13, -w / 2 - 8, 10, { sx: 0.6 }); drift(B, 30, 8, w * 0.32, d / 2 + 12);
}
/** Village church: stone tower with a lit clock and a steep snowy spire. */
function church(B, fx) {
  B.at(-74, 0, -14, Math.PI / 2, 1, () => chalet(B, fx, { w: 92, d: 116, h: 54, steep: 0.95, balcony: false, smoke: false, wood: '#fbeee4', plank: '#e6d3d2', shut: NAVY }));
  B.box(STONE, 66, 16, 66, 0, 0, 0); B.box(['#e9dfe2', '#fff6e9'], 56, 128, 56, 0, 10, 0);
  for (const x of [-26, 26]) for (const z of [-26, 26]) B.box(STONE, 10, 124, 10, x, 10, z);
  for (const y of [66, 134]) B.box(STONE, 64, 6, 64, 0, y, 0);
  for (let k = 0; k < 4; k++) B.at(0, 0, 0, (k * Math.PI) / 2, 1, () => {
    B.cyl(WOOD_D, 18, 18, 4, 0, 103, 27, { rx: Math.PI / 2, seg: 20 }); B.cyl(['#ffe1a0', '#fff0c4'], 15, 15, 5, 0, 103, 27, { rx: Math.PI / 2, seg: 20, glow: true });
    B.box(NAVY, 2.6, 12, 1, 0, 102, 32.4, { b: 0 }); B.box(NAVY, 2.6, 9, 1, 0, 103, 32.4, { rz: -1.9, b: 0 });
    pane(B, 0, 34, 28, 13, 22, null); icicles(B, -30, 30, 134, 32, 8);
  });
  B.cone(NAVY, 52, 30, 0, 138, 0, { seg: 4, ry: Math.PI / 4 }); B.cone(SNOW, 49, 34, 0, 143, 0, { seg: 4, ry: Math.PI / 4 }); B.cone(SNOW, 27, 82, 0, 152, 0, { seg: 4, ry: Math.PI / 4 });
  B.sph('#ffcf6b', 5, 0, 238, 0); B.box('#ffcf6b', 2.4, 20, 2.4, 0, 240, 0); drift(B, 46, 12, 20, 34);
}
/** Market stall with a striped awning. */
function stall(B, col) {
  for (const x of [-26, 26]) for (const z of [-12, 14]) B.box(WOOD_D, 4, z > 0 ? 46 : 54, 4, x, 0, z);
  B.box(WOOD, 58, 22, 6, 0, 0, 15); B.box(WOOD_L, 62, 3.4, 15, 0, 22, 15);
  for (let k = 0; k < 6; k++) B.box(k % 2 ? '#fff6ea' : col, 11.4, 3, 42, -28.5 + k * 11.4, 47, 3, { rx: 0.26, b: 0 });
  B.box(SNOW, 71, 7, 26, 0, 53, -7, { rx: 0.26, b: 3 });
  for (let k = 0; k < 6; k++) B.sph([ORANGE, RED, '#ffcf6b'][k % 3], 4.2, -22 + k * 9, 28, 16);
  for (let k = 0; k < 7; k++) B.sph(GLOW, 1.8, -28 + k * 9.4, 43, 25, 1, 1, 1, { glow: true });
}

/** Five-pointed star of radius 1 in the XY plane. */
function starGeo() {
  const pos = [0, 0, 0.35, 0, 0, -0.35], idx = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + Math.PI / 2, q = k % 2 ? 0.45 : 1, b = 2 + k, c = 2 + ((k + 1) % 10); pos.push(Math.cos(a) * q, Math.sin(a) * q, 0); idx.push(0, b, c, 1, c, b); }
  return shape(pos, idx, 1);
}
/** A line hung between two points with small bulbs on it. */
function bulbs(B, p, q, sag, n) {
  let a = p;
  for (let k = 1; k <= n; k++) {
    const u = k / n, b = [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u - sag * 4 * u * (1 - u), p[2] + (q[2] - p[2]) * u], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    B.box(NAVY, L, 0.9, 0.9, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { ry: -Math.atan2(b[2] - a[2], b[0] - a[0]), rz: Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])), b: 0 });
    if (k < n) B.sph(k % 3 ? GLOW : '#ff7a55', 2.6, b[0], b[1] - 2.6, b[2], 1, 1.2, 1, { glow: true });
    a = b;
  }
}

/** Reindeer facing +x, about 62 tall at s = 1. */
function reindeer(B, s) {
  const fur = ['#8d5f4b', '#b98562'];
  B.sph(fur, 13 * s, 0, 32 * s, 0, 1.55, 0.92, 0.9); B.sph('#fff4e6', 6 * s, -19 * s, 36 * s, 0, 0.8, 0.9, 0.8);
  for (const x of [-12, 12]) for (const z of [-6, 6]) { B.cyl(fur, 2.4 * s, 3.4 * s, 25 * s, x * s, 0, z * s, { seg: 7 }); B.cyl('#4c3844', 2.8 * s, 2.6 * s, 4 * s, x * s, 0, z * s, { seg: 7 }); }
  B.cyl('#fff4e6', 7.5 * s, 5.4 * s, 20 * s, 15 * s, 36 * s, 0, { rz: -0.5 }); B.sph(fur, 7.6 * s, 27 * s, 56 * s, 0, 1.25, 0.95, 0.92); B.sph('#f3d9c0', 4.6 * s, 35 * s, 53.5 * s, 0, 1, 0.8, 0.95); B.sph(RED, 2.1 * s, 39.5 * s, 55 * s, 0);
  for (const e of [-1, 1]) {
    B.sph('#33284a', 1.3 * s, 31 * s, 58.5 * s, e * 5.4 * s); B.sph(fur, 4 * s, 22 * s, 60 * s, e * 8 * s, 0.6, 0.6, 1.3);
    B.cyl(WOOD_L, 1.5 * s, 1.1 * s, 19 * s, 24 * s, 61 * s, e * 3 * s, { rx: e * 0.55, rz: 0.2, seg: 6 }); B.cyl(WOOD_L, 1.1 * s, 0.7 * s, 10 * s, 22 * s, 70 * s, e * 8.4 * s, { rx: e * 0.1, rz: -0.8, seg: 5 }); B.cyl(WOOD_L, 1.1 * s, 0.7 * s, 9 * s, 21 * s, 74 * s, e * 11 * s, { rx: e * 1.1, seg: 5 });
  }
  B.tor(RED, 7.4 * s, 1.9 * s, 18 * s, 43 * s, 0, { ry: Math.PI / 2, rx: 0, seg: 14 }); B.sph('#ffcf6b', 2.4 * s, 26 * s, 38 * s, 0);
}

/** Rock face in three steps with snow on every ledge, 2 * w wide, facing +z. */
function cliff(B, w, H, seed) {
  const r = mulberry(seed), C = 20, pos = [], rock = [], snow = [];
  // [z, height, is the band below this row bare rock?]
  const prof = [[-200, 1, 0], [-56, 1.02, 0], [-40, 0.96, 1], [-34, 0.66, 0], [-12, 0.6, 1], [-6, 0.33, 0], [18, 0.27, 1], [24, 0.06, 0], [70, -0.04, 0]];
  const lean = Array.from({ length: C + 1 }, () => (r() - 0.5) * 26), step = Array.from({ length: C + 1 }, () => (r() - 0.5) * 0.12);
  prof.forEach(([z, y], k) => { for (let j = 0; j <= C; j++) { const u = (j / C) * 2 - 1, env = 1 - 0.74 * Math.pow(Math.abs(u), 2.2), mid = k > 1 && k < 7 ? 1 : 0; pos.push(u * w + mid * (r() - 0.5) * 9, (y + mid * step[j]) * H * env, z + mid * (lean[j] + (r() - 0.5) * 6) - 100 * u * u * (k ? 1 : 0)); } });
  for (let k = 0; k < prof.length - 1; k++) for (let j = 0; j < C; j++) { const a = k * (C + 1) + j, b = a + 1, c = a + C + 1; (prof[k][2] ? rock : snow).push(a, c, b, b, c, c + 1); }
  put(B, shape(pos, rock, 0.75), ['#9dadde', '#bcc8ee']); put(B, shape(pos, snow, 0.3), ['#e3ebfe', '#fffdf8']);
}
/** Waterfall frozen in mid-drop, with a skin of ice at its foot. */
function frozenFalls(B) {
  cliff(B, 340, 196, 12);
  const r = B.rnd;
  for (let k = 0; k < 15; k++) { // columns of ice, thick in the middle and frayed at the sides
    const u = k / 7 - 1, x = u * 96 + (r() - 0.5) * 8, q = (17 - Math.abs(u) * 7) * (0.8 + r() * 0.5), top = 190 - Math.abs(u) * 22, z = 24 + (1 - u * u) * 14 + (k % 2) * 9, col = [['#cdeefc', '#ffffff'], ['#a9dcf7', '#eefaff'], ['#bbe5fa', '#ffffff']][k % 3];
    if (k % 4 === 1) B.cone(col, q * 0.9, 90 + r() * 60, x, top - 6, z + 4, { rx: Math.PI, seg: 8 });
    else B.lathe(col, [[q * 2.1, -2], [q * 1.4, 12], [q * 1.05, 40], [q * 1.12, 62], [q * 0.86, 92], [q * 0.95, 120], [q * 0.7, 160], [q * 0.5, top]], x, 0, z, { seg: 8 });
  }
  for (let k = -2; k <= 2; k++) B.blob(SNOW, 34, k * 46, 191 - Math.abs(k) * 9, 30 - Math.abs(k) * 7, 1.15, 0.42, 1.05, { seed: k + 2, rough: 0.22 });
  for (let k = 0; k < 7; k++) drift(B, 26 + r() * 14, 10 + r() * 8, -130 + k * 43, 70 + r() * 22);
}

/** Chairlift hut: open front, big wheel under a snowy roof. */
function liftHut(B) {
  B.box(STONE, 104, 10, 84, 0, 0, 0);
  for (const x of [-44, 44]) for (const z of [-32, 32]) B.box(WOOD_D, 9, 66, 9, x, 8, z);
  B.box(WOOD, 6, 40, 74, -46, 8, 0); for (let k = 0; k < 4; k++) B.box(WOOD_D, 7.4, 1.4, 75, -46, 16 + k * 9, 0, { b: 0 });
  B.cyl(RED, 27, 27, 5, 0, 60, 0); B.cyl('#fff1df', 19, 19, 6, 0, 59.6, 0); B.cyl(NAVY, 6, 6, 14, 0, 56, 0);
  B.box(RED, 122, 7, 100, 0, 74, 0); B.box(SNOW, 128, 14, 106, 0, 80, 0, { b: 6 }); for (const z of [-52, 52]) icicles(B, -58, 58, 75, z, 12);
  drift(B, 40, 12, 20, 52); drift(B, 34, 13, -56, 20, { sx: 0.7 });
}
/** A mug of cocoa big enough to be seen from the road. */
function mug(B, s) {
  B.lathe([RED, '#ea6a58'], [[21 * s, 0], [24 * s, 3 * s], [25 * s, 20 * s], [26 * s, 40 * s], [23.5 * s, 41 * s], [22.5 * s, 36 * s]]); B.tor([RED, '#ea6a58'], 12 * s, 3.8 * s, 28 * s, 21 * s, 0);
  B.cyl('#8a5340', 22.8 * s, 22.8 * s, 2 * s, 0, 35 * s, 0); B.tor('#fff4e6', 25.6 * s, 1.5 * s, 0, 30 * s, 0, { rx: Math.PI / 2 });
  for (const [x, z, a] of [[-8, 4, 0.3], [7, 8, 1.2], [4, -9, 0.8]]) B.box('#fff4ee', 12 * s, 11 * s, 12 * s, x * s, 33 * s, z * s, { ry: a, rz: 0.2, b: 3 * s });
}

/** Ribs of clear ice arching over the road. Feet stand well off the kerb, the underside clears 125. */
function iceArch(B, R, H, seed) {
  const r = mulberry(seed), n = 15, S = 7, list = [];
  for (let k = 0; k <= n; k++) {
    const t = (k / n) * Math.PI, y = Math.sin(t) * H - 8, z = -Math.cos(t) * R, thick = 14 + 13 * Math.pow(Math.abs(Math.cos(t)), 1.5) + (k % 2) * 4, tw = r();
    list.push(Array.from({ length: S }, (_, j) => { const a = (j / S) * TAU + tw * 0.6, o = Math.sin(a) * thick * (0.88 + r() * 0.24); return [Math.cos(a) * thick * 1.15, y + Math.sin(t) * o, z - Math.cos(t) * o]; }));
  }
  put(B, rings(list, S, 0.8), ['#a5d8f6', '#ffffff']);
  for (let k = 5; k < 14; k++) { const t = (k / 18) * Math.PI; B.blob(SNOW, 21, 0, Math.sin(t) * (H + 15) - 8, -Math.cos(t) * (R + 13), 0.95, 0.42, 1.5, { seed: k % 4, rough: 0.2, rx: t - Math.PI / 2 }); }
  for (const e of [-1, 1]) for (let k = 0; k < 5; k++) { const t = 1.02 + k * 0.1, y = Math.sin(t) * (H - 9) - 8; B.cone(['#f4fcff', '#cdeafb'], 3.4, Math.min(12 + r() * 16, y - 127), (r() - 0.5) * 14, y, e * Math.cos(t) * (R - 9), { rx: Math.PI, seg: 6 }); } // a fringe under the crown, above every kart
  for (const e of [-1, 1]) drift(B, 46, 15, 0, e * R);
}

// ------------------------------------------------------------------ the course
export function build(ctx, B, anim, scene) {
  const r = mulberry(578439590), half = ctx.half, fx = { smoke: [] };
  /** Adds a swarm; it is skipped when the sphere (x, y, z, r) it lives in is out of view. */
  const run = (s, x, y, z, rad) => { s.mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), rad); s.mesh.frustumCulled = true; anim.push(s.update); scene.add(s.mesh); };
  /** Local frame at lap sample i, `lat` from the centreline (+ = driver's right), front (+z) towards the road, turned by `turn`. */
  const place = (i, lat, turn, s, fn, keep = 0) => {
    const f = ctx.frame(i, lat); B.at(f.x, 0, f.z, -f.a + (lat > 0 ? Math.PI : 0) + turn, s, fn);
    if (keep) ctx.reserve(f.x, f.z, keep);
  };
  /** Copse of firs: a tall one with smaller ones gathered round it. */
  const copse = (x, z, n, s = 1, cols = FIR) => {
    for (let k = 0, d = 0; k < n; k++) {
      const a = k * 2.4 + r() * 0.7; d = k ? (46 + 27 * Math.sqrt(k)) * s : 0;
      const px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, q = (k ? 0.5 + r() * 0.42 : 1.12) * s;
      if (!ctx.clear(px, pz, 30 + 40 * q)) continue;
      B.at(px, 0, pz, 0, 1, () => { fir(B, q, cols[Math.floor(r() * cols.length)], { slim: 0.86 + r() * 0.3 }); if (!B.lo && k % 2) drift(B, 30 * q, 8 * q, 10 * q, 8 * q); });
    }
  };
  const trees = (list, cols) => { for (const [i, lat, n, s = 1] of list) { const f = ctx.frame(i, lat); B.lo = Math.abs(lat) >= 300; copse(f.x, f.z, n, s, cols); } B.lo = false; };
  const mount = (x, z, R, H, seed, ry) => { crag(B, x, z, R, H, seed, ry); ctx.reserve(x, z, R * 0.92); };
  const tools = { ctx, B, fx, place, run, scene, r, half };

  B.lo = true;
  // Frosty Peak itself, in the middle of the lap
  mount(2290, 830, 560, 460, 1); mount(1900, 640, 400, 270, 2, 1); mount(2650, 1090, 400, 280, 3, 2); mount(2560, 560, 380, 230, 4, 4);
  { const [lx, lz] = cragGeo(1).top; const x = 2290 + lx * 560, z = 830 + lz * 560; B.at(x, 440 - B.heightAt(x, z), z, -0.5, 1, () => { B.cyl(NAVY, 3, 2.4, 70, 0, 0, 0); B.box(RED, 40, 22, 2.5, 21, 46, 0); }); } // a flag on the summit
  // the range all round
  [[500, -1900, 620, 380], [1450, -2150, 760, 480], [2450, -2250, 700, 400], [3450, -2050, 720, 470], [4700, -1700, 720, 420], [5700, -800, 700, 430], [6200, 500, 760, 480], [6700, 3300, 800, 500], [5500, 4200, 760, 440], [4200, 4500, 760, 500], [2900, 4350, 700, 400], [1650, 4500, 780, 500], [500, 4350, 640, 380], [-700, 4300, 760, 470], [-2100, 3700, 740, 430], [-2700, 2500, 760, 500], [-2600, 1100, 720, 420], [-2500, -200, 760, 480], [-1500, -1500, 720, 440]]
    .forEach(([x, z, R, H], k) => { mount(x, z, R, H, k % 6, k * 1.9); mount(x + 520 * Math.cos(k * 2.1), z + 380 * Math.sin(k * 1.3), R * 0.6, H * 0.55, (k + 3) % 6, k); });
  B.lo = false;

  village(tools); glacier(tools); woods(tools); skiHill(tools); lake(tools); gorge(tools); iceArches(tools); snowField(tools);
  trees([
    // village
    [1092, -330, 4], [1104, -470, 5, 1.2], [1128, -560, 5, 1.2], [1165, -560, 6, 1.2], [1104, 470, 5, 1.1], [1150, 520, 5, 1.1], [1190, -470, 4, 1.1], [32, -500, 4],
    // forest
    [152, -250, 4], [158, 260, 5], [166, -300, 6, 1.1], [172, 230, 3, 0.8], [180, -245, 4], [186, 330, 6, 1.1], [198, 250, 4, 0.9], [208, 380, 5, 1.1], [218, 240, 3, 0.8], [232, -320, 6, 1.15], [238, 330, 5], [248, -240, 4, 0.9], [256, 390, 5, 1.1], [262, -340, 6, 1.1], [270, 250, 4], [282, 340, 5, 1.1], [286, -250, 4], [300, 255, 3, 0.8],
    [345, -260, 4], [352, 300, 4], [362, -330, 5, 1.1], [372, 260, 3, 0.8],
    // ski hill and lake shore
    [384, 420, 6, 1.15], [404, 260, 4], [418, -260, 3, 0.8], [430, -360, 5, 1.1], [446, 270, 4, 0.9], [486, 260, 3, 0.8], [534, -260, 4], [548, -350, 6, 1.1], [566, 250, 3, 0.7], [572, -250, 4], [590, -320, 6, 1.15], [612, -260, 4], [630, -350, 5, 1.1], [648, -250, 3, 0.9], [668, -300, 5], [690, 300, 4, 0.9],
    // snowman field
    [906, -300, 5, 1.1], [928, -340, 4], [985, -280, 3, 0.8], [1012, -330, 5, 1.1], [1052, 330, 5, 1.1], [1072, 280, 3, 0.8],
  ]);

  // forest edges far out
  B.lo = true;
  for (let t = 0, n = 0; t < 900 && n < 62; t++) {
    const i = r() * ctx.N, lat = (r() < 0.5 ? -1 : 1) * (half + 420 + r() * 900), f = ctx.frame(i, lat), s = onSki(f.x, f.z);
    if (ctx.dist(f.x, f.z) < 470 || lakeR(f.x, f.z) < 1.3 || (s.u > -0.1 && Math.abs(s.v) < 420) || ctx.reserved.some((q) => (q[0] - f.x) ** 2 + (q[1] - f.z) ** 2 < (q[2] + 90) ** 2)) continue;
    n++; for (let k = 0; k < 4; k++) { const a = k * 2.4 + t, d = k ? 60 + k * 14 : 0, q = k ? 0.8 + r() * 0.5 : 1.5; B.at(f.x + Math.cos(a) * d, 0, f.z + Math.sin(a) * d, 0, 1, () => fir(B, q, FAR_FIR[n % 2])); }
  }
  const puffs = fx.smoke.flatMap((p) => Array.from({ length: 6 }, (_, q) => ({ ...p, ph: q / 6 })));
  run(swarm(proto((b) => { for (const [x, y, q] of [[0, 0, 4.4], [3.2, 2, 3.1], [-3, 2.6, 3]]) b.sph(['#dfe7fb', '#ffffff'], q, x, y, x * 0.5); }), puffs, (it, t, o) => { const u = (t * 0.16 + it.ph) % 1; o.y = it.y + u * 96; o.x = it.x + 8 * Math.sin(u * 5 + it.z) + u * 56; o.ry = it.ph * 9; o.s = (0.8 + u * 2.6) * Math.min(1, (1 - u) * 5); }), ctx.land.x0 + ctx.land.w / 2, 100, ctx.land.z0 + ctx.land.d / 2, 5000);
}

function village({ B, fx, place, half }) {
  const cha = (i, lat, turn, s, o) => { B.lo = Math.abs(lat) > 450; place(i, lat, turn, s, () => chalet(B, fx, o), 125 * s); B.lo = false; };
  place(1150, -350, 0.35, 1, () => church(B, fx), 160);
  cha(1106, -310, 0.1, 1, {}); cha(1128, -330, -0.1, 1.05, { w: 134, wood: '#9c6246', shut: '#3f7f77' }); cha(1178, -500, 0.1, 1.05, { w: 104, h: 62, shut: NAVY });
  cha(1106, 310, 0, 1, { w: 126, shut: '#3f7f77' }); cha(1164, 500, -0.1, 1, { wood: '#9c6246' });
  cha(12, -520, 0, 1.15, { shut: '#3f7f77' }); cha(30, 500, 0, 1.15, {}); cha(10, 520, 0.2, 1.1, { wood: '#9c6246', shut: NAVY });
  // the square: a tall fir hung with lights, stalls round it
  place(1137, 330, 0, 1, () => {
    fir(B, 1.55, FIR[0]); drift(B, 70, 9);
    for (let k = 0; k < 34; k++) { const u = k / 34, a = k * 2.4, y = 30 + u * 180, d = (1 - u) * 62 + 7; B.sph([GLOW, '#ff6f52', '#fff0c4'][k % 3], 3.6, Math.cos(a) * d, y, Math.sin(a) * d, 1, 1, 1, { glow: true }); }
    put(B, starGeo(), ['#ffb93f', '#ffe07a'], 17, 0, 245, 0, { glow: true });
  }, 90);
  place(1125, 262, 0.2, 1, () => { stall(B, RED); }, 40); place(1149, 268, -0.2, 1, () => { stall(B, '#3f7f77'); }, 40);
  [[1131, 236, 1.2], [1134, 232, 2.4], [1143, 240, 0.8]].forEach(([i, lat, a], k) => place(i, lat, a, 1.1, () => penguin(B, 1, [RED, ORANGE, '#3f7f77'][k])));
  place(1117, -238, 0.5, 1, () => snowman(B, 0.75, 'bobble', '#3f7f77'));
  for (let i = 1090; i < 1156; i += 16) for (const e of [-1, 1]) place(i, e * (half + 60), -Math.PI / 2, 1, () => lantern(B));
}

/** First jump: a crevasse in the glacier with floes, icebergs and a penguin colony. */
function glacier({ ctx, B, run, r, half }) {
  crevasse({ ctx, B, r, half }, ctx.glide[0]);
  const floes = [], birds = [], mid = ctx.frame((ctx.glide[0].from + ctx.glide[0].to) / 2, 0);
  for (let i = 52; i < 142; i += 8) for (const e of [-1, 1]) { const lat = e * (60 + r() * 130), f = ctx.frame(i, lat), s = 0.8 + r() * 0.8, ph = r() * 6; floes.push({ x: f.x, y: -170, z: f.z, ry: r() * 6, s, ph }); if (r() < 0.75) for (let k = 0; k < 1 + (r() * 2 | 0); k++) birds.push({ x: f.x + (k ? 24 : -8) * s, y: -160, z: f.z + (k ? 10 : -6), ry: r() * 6, s: 1.1 + r() * 0.3, ph }); }
  run(swarm(proto((b) => { b.lathe(['#8ccdf2', '#d8f4ff'], [[30, -6], [44, -2], [47, 4], [43, 7]], 0, 0, 0, { seg: 9, sz: 0.8 }); b.lathe(SNOW, [[43, 6], [42, 10], [30, 13], [0, 14]], 0, 0, 0, { seg: 9, sz: 0.8 }); }), floes, (it, t, o) => { o.y = it.y + Math.sin(t * 0.9 + it.ph) * 2.4; o.rz = Math.sin(t * 0.7 + it.ph) * 0.03; }), mid.x, -170, mid.z, 900);
  run(swarm(proto((b) => penguin(b, 1)), birds, (it, t, o) => { o.y = it.y + 4 * it.s + Math.sin(t * 0.9 + it.ph) * 2.4 + Math.max(0, Math.sin(t * 3 + it.ph * 9)) * 3; o.rz = Math.sin(t * 2 + it.ph * 5) * 0.06; }), mid.x, -150, mid.z, 900);
}
/** Dresses a glide gap as a crevasse: snow brow on the rim, ice curtains down the walls, icebergs along the sides. */
function crevasse({ ctx, B, r, half }, z) {
  const W = half + 130, brow = (i, lat, along) => {
    const f = ctx.frame(i, lat);
    B.at(f.x, 0, f.z, -f.a + (along ? 0 : Math.PI / 2), 1, () => { drift(B, 42 + r() * 20, 9 + r() * 10, 0, 0, { sx: 1.5 }); });
  };
  const curtain = (i, lat) => {
    const f = ctx.frame(i, lat), n = 3;
    B.at(f.x, -170, f.z, -f.a, 1, () => { for (let k = 0; k < n; k++) { const h = 50 + r() * 100; B.cone(k % 2 ? ICE_L : ['#6fb9ec', '#e6f9ff'], 11 + r() * 9, h, (k - 1) * 22 + r() * 8, 168, (r() - 0.5) * 12, { rx: Math.PI, seg: 7 }); } });
  };
  for (const e of [-1, 1]) for (let i = z.from + 2, last = null; i < z.to; i += 2) {
    const f = ctx.frame(i, e * W); if ((i - z.from) % 4 === 2) curtain(i, e * (W - 4));
    if (!last || Math.hypot(f.x - last.x, f.z - last.z) > 92) { brow(i, e * (W + 16 + r() * 10), true); last = f; }
  }
  for (let lat = -W + 20; lat < W; lat += 44) { curtain(z.to - 0.5, lat); if (Math.abs(lat) > half + 30) brow(z.to + 1, lat, false); }
  const shelf = (i, lat) => { const f = ctx.frame(i, lat); B.at(f.x, -171, f.z, r() * 6, 1, () => drift(B, 40 + r() * 26, 16 + r() * 16, 0, 0, { sx: 1.3, col: ['#a5dcf8', '#fbfeff'] })); }; // ice piled up at the waterline
  for (let i = z.from + 3; i < z.to; i += 6) for (const e of [-1, 1]) shelf(i, e * (W - 6));
  for (let lat = -W + 30; lat < W; lat += 78) shelf(z.to - 0.5, lat);
  for (let i = z.from + 12, k = 0; i < z.to - 6; i += 15, k++) { // icebergs under both walls, clear of the flying line
    const f = ctx.frame(i, (k % 2 ? 1 : -1) * (W - 58 - r() * 14)), g = cragGeo(k % 6), R = 62 + r() * 22, H = 95 + r() * 60;
    B.at(f.x, -176, f.z, r() * 6, 1, () => { put(B, g.snow, ['#a9dcf7', '#ffffff'], [R, H, R]); put(B, g.rock, ICE, [R, H, R]); });
  }
}

/** Woodcutter's clearing on the outside of the first bend, then the frozen falls where the road turns downhill. */
function woods({ B, fx, place, half }) {
  place(212, -345, 0.25, 1.15, () => chalet(B, fx, { w: 112, d: 96, h: 40, steep: 0.72, balcony: false, shut: '#3f7f77', wood: '#a5673f' }), 150);
  place(201, -262, 0.15, 1.1, () => logPile(B, 1, 4), 70); place(224, -262, -0.2, 1, () => logPile(B, 1, 3), 60);
  place(206, -222, 0.6, 1, () => sledge(B, 1), 30); place(218, -226, -0.3, 1, () => snowman(B, 0.72, 'bucket', ORANGE), 40);
  place(212, -238, 0, 1, () => { B.cyl(BARK, 13, 11, 16, 0, 0, 0); B.cyl(WOOD_L, 9.6, 9.6, 1.6, 0, 15, 0); B.cyl(WOOD, 1.5, 1.5, 28, 0, 16, 0, { rz: -0.7, seg: 6 }); B.box(STEEL, 9, 6, 2, 3, 15, 0); drift(B, 20, 7, -8, 6); });
  for (const i of [196, 230]) place(i, -(half + 62), -Math.PI / 2, 1, () => lantern(B));
  place(246, half + 100, 0.6, 1, () => reindeer(B, 0.95), 40); place(250, half + 122, -0.3, 1, () => reindeer(B, 1.1), 45); place(243, half + 150, 2.3, 1, () => reindeer(B, 0.62), 40);
  for (const [i, lat, s] of [[190, -228, 1], [258, -226, 1.2], [277, 226, 1], [292, 240, 1.3], [170, 222, 0.8]]) place(i, lat, i, s, () => boulder(B, 1), 36);
  place(317, -452, 0, 1, () => frozenFalls(B), 330);
  for (const [i, lat, s, n] of [[303, -300, 0.7, 5], [337, -290, 0.8, 6], [331, -262, 0.5, 4]]) place(i, lat, i, s, () => crystals(B, 1, n), 50);
}

/** Lift hut at the foot, chairs climbing the hill, a slalom run beside it. */
function skiHill({ ctx, B, fx, place, run, scene }) {
  const dx = SKI.x1 - SKI.x0, dz = SKI.z1 - SKI.z0, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, ry = -Math.atan2(uz, ux);
  const pt = (u, v) => [SKI.x0 + dx * u - uz * v, SKI.z0 + dz * u + ux * v], V = -110; // V: the lift line, left of the run
  const cable = (u) => { const [x, z] = pt(u, V); return ctx.heightAt(x, z) + 74; };
  const [hx, hz] = pt(0.03, V); B.at(hx, 0, hz, ry, 1.1, () => liftHut(B)); ctx.reserve(hx, hz, 110);
  const [tx, tz] = pt(0.9, V); B.at(tx, 0, tz, ry + Math.PI, 1.1, () => liftHut(B));
  const P = [0.03, 0.17, 0.31, 0.45, 0.6, 0.75, 0.9];
  P.forEach((u, k) => {
    const [x, z] = pt(u, V), y = cable(u);
    if (k && k < P.length - 1) B.at(x, 0, z, ry, 1, () => { B.cyl(STONE, 11, 9, 9, 0, -4, 0); B.cyl(STEEL, 5.4, 3.8, 74, 0, 0, 0); B.box(STEEL, 7, 6, 60, 0, 72, 0); B.box(SNOW, 9, 5, 58, 0, 77, 0, { b: 2 }); for (const e of [-1, 1]) B.box(NAVY, 20, 4, 4, 0, 69, e * 26); drift(B, 22, 9); });
    if (k) for (const e of [-1, 1]) { // cable from the last tower to this one
      const v = P[k - 1], [ax, az] = pt(v, V + e * 26), [bx, bz] = pt(u, V + e * 26), ya = cable(v), D = Math.hypot(bx - ax, bz - az), a = Math.atan2(y - ya, D);
      B._prim(CABLE(), NAVY, (ax + bx) / 2, (ya + y) / 2, (az + bz) / 2, Math.hypot(D, y - ya), 1, 1, { ry, rz: a });
    }
  });
  const hill = [(SKI.x0 + SKI.x1) / 2, 200, (SKI.z0 + SKI.z1) / 2, 820], chairs = []; for (let k = 0; k < 9; k++) for (const e of [-1, 1]) chairs.push({ x: 0, y: 0, z: 0, ph: k / 9 + (e > 0 ? 0.05 : 0), e });
  const line = (u) => { let k = 1; while (k < P.length - 1 && P[k] < u) k++; const q = (u - P[k - 1]) / (P[k] - P[k - 1]); return cable(P[k - 1]) * (1 - q) + cable(P[k]) * q; };
  run(swarm(proto((b) => {
    b.cyl(NAVY, 0.9, 0.9, 30, 0, -30, 0, { seg: 5 }); b.box(RED, 13, 3, 34, 0, -34, 0); b.box(RED, 3, 15, 34, 6, -33, 0); b.box(NAVY, 2, 3, 38, -1, -30, 0, { b: 0 }); b.box(SNOW, 5, 3, 34, 6, -19, 0, { b: 1.2 }); for (const z of [-16, 16]) b.box(NAVY, 13, 2, 2, 0, -25, z, { b: 0 });
  }), chairs, (it, t, o) => { let u = (t * 0.018 + it.ph) % 1; if (it.e < 0) u = 1 - u; u = 0.03 + u * 0.87; const [x, z] = pt(u, V + it.e * 26); o.x = x; o.z = z; o.y = line(u); o.ry = ry + (it.e < 0 ? Math.PI : 0); o.rz = Math.sin(t * 1.2 + it.ph * 20) * 0.04; }), ...hill);
  // slalom gates down the run, racers weaving through them
  const weave = (u) => 120 + 62 * Math.sin(u * 27), G = [0.12, 0.23, 0.35, 0.47, 0.58, 0.7, 0.81];
  G.forEach((u, k) => { const [x, z] = pt(u, 120 - (k % 2 ? 1 : -1) * 40), c = k % 2 ? RED : '#2f6fc4'; B.at(x, 0, z, ry, 1, () => { for (const e of [-1, 1]) B.cyl('#fff1df', 1.8, 1.6, 44, 0, -3, e * 21, { seg: 6 }); B.box(c, 2, 21, 40, 0, 20, 0); B.box('#fff1df', 2.4, 4, 40, 0, 29, 0, { b: 0 }); drift(B, 15, 5, 0, 21); drift(B, 15, 5, 0, -21); }); });
  const ski = Array.from({ length: 4 }, (_, k) => ({ x: 0, y: 0, z: 0, ph: k / 4, s: 1.7 }));
  run(swarm(proto((b) => { penguin(b, 1); for (const z of [-5, 5]) b.box(ORANGE, 38, 1.6, 4, 2, -1, z, { b: 0 }); for (const z of [-14, 14]) b.cyl(NAVY, 0.7, 0.7, 24, 4, 0, z, { rz: 0.5, seg: 5 }); }), ski, (it, t, o) => {
    const u = 0.9 - ((t * 0.05 + it.ph) % 1) * 0.86, du = 0.004, [x, z] = pt(u, weave(u)), [x2, z2] = pt(u - du, weave(u - du)), y = ctx.heightAt(x, z);
    o.x = x; o.z = z; o.y = y + 2; o.ry = -Math.atan2(z2 - z, x2 - x); o.rz = Math.atan2(ctx.heightAt(x2, z2) - y, Math.hypot(x2 - x, z2 - z)); o.rx = 0.22 * Math.cos(u * 27);
  }), ...hill);
  scene.add(piste(ctx, pt, weave));
  // lodge by the road, with skis planted in the snow outside
  place(452, -345, 0.3, 1.2, () => chalet(B, fx, { w: 140, h: 62, wood: '#9c6246' }), 165);
  place(441, -250, 0, 1, () => { [RED, '#2f6fc4', ORANGE, '#3f7f77', RED].forEach((c, k) => { for (const e of [-3, 3]) { B.box(c, 4.4, 50, 1.8, k * 19 + e, -4, 0, { rz: e * 0.012, rx: -0.12 }); B.sph(c, 2.3, k * 19 + e * 1.1, 46, -6, 1, 1.4, 0.5); } }); B.box(WOOD_D, 100, 4, 4, 38, 24, -5); for (const x of [-10, 86]) B.box(WOOD_D, 5, 28, 5, x, 0, -5); drift(B, 34, 8, 14, 2); drift(B, 30, 7, 64, 3); }, 60);
  for (const i of [436, 466]) place(i, -(ctx.half + 62), -Math.PI / 2, 1, () => lantern(B));
  place(478, -238, 0.4, 1, () => snowman(B, 0.9, 'bobble', '#2f6fc4'), 40);
}
const CABLE = () => (SHAPES.cable ||= shape([-0.5, 0.8, 0, 0.5, 0.8, 0, -0.5, -0.6, 0.8, 0.5, -0.6, 0.8, -0.5, -0.6, -0.8, 0.5, -0.6, -0.8], [0, 2, 1, 1, 2, 3, 0, 1, 4, 1, 5, 4, 2, 4, 3, 3, 4, 5], 1));
/** Groomed run draped over the hill, with the skiers' tracks pressed into it. */
function piste(ctx, pt, weave) {
  const map = tex(256, 1024, (c, w, h) => {
    const r = mulberry(4), g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.14, 'rgba(255,255,255,0.95)'); g.addColorStop(0.86, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-atop'; c.lineWidth = 2;
    for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(150,176,232,${0.35 + r() * 0.3})`; const o = (r() - 0.5) * 40; for (const e of [-2.4, 2.4]) { c.beginPath(); for (let y = 0; y <= h; y += 8) { const u = 0.04 + (1 - y / h) * 0.88; c.lineTo(w / 2 + ((weave(u) - 120) / 380) * w + o * Math.sin(y * 0.004 + k) + e, y); } c.stroke(); } }
  });
  const pos = [], uv = [], idx = [], n = 64, m = 10;
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const u = 0.04 + (i / n) * 0.88, [x, z] = pt(u, 120 + (j / m - 0.5) * 380); pos.push(x, ctx.heightAt(x, z) + 3.2, z); uv.push(j / m, i / n); if (i < n && j < m) { const a = i * (m + 1) + j; idx.push(a, a + m + 1, a + 1, a + 1, a + m + 1, a + m + 2); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, paint({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide }, { grain: 0, rim: 0 })); mesh.receiveShadow = true; return mesh;
}

/** Frozen lake with a skating rink by the south shore, a cocoa hut and an ice fisher. */
function lake({ B, fx, place, run, scene, half }) {
  const S = 72, edge = (a) => 1 + 0.05 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7), P = (a, k) => [LAKE.x + Math.cos(a) * LAKE.rx * edge(a) * k, LAKE.z + Math.sin(a) * LAKE.rz * edge(a) * k];
  const sheet = new THREE.Shape(Array.from({ length: S }, (_, j) => { const [x, z] = P((j / S) * TAU, 1); return new THREE.Vector2(x, -z); }));
  const g = new THREE.ShapeGeometry(sheet).rotateX(-Math.PI / 2), U = g.attributes.uv, Q = g.attributes.position; for (let i = 0; i < U.count; i++) U.setXY(i, (Q.getX(i) - LAKE.x) / (LAKE.rx * 2.2) + 0.5, 0.5 - (Q.getZ(i) - LAKE.z) / (LAKE.rz * 2.2));
  const rink = { x: 3260, z: 2440, a: 186, b: 112 };
  const ice = new THREE.Mesh(g, paint({ map: tex(1024, 1024, (c, w, h) => paintIce(c, w, h, rink)) }, { grain: 0.05, rim: 0 })); ice.position.y = 0.7; ice.receiveShadow = true; scene.add(ice);
  const ao = B.ao; B.ao = false;
  const bank = [[0.985, 0.4], [1.0, 6], [1.03, 9], [1.08, 6], [1.16, -0.6]].map(([k, y]) => Array.from({ length: S }, (_, j) => { const a = -(j / S) * TAU, [x, z] = P(a, k); return [x, y * (0.8 + 0.5 * Math.sin(a * 11) * Math.sin(a * 5)), z]; }));
  put(B, rings(bank, S), DRIFT); B.ao = ao;
  // rink: posts, strings of bulbs, skaters
  const n = 12, post = (k) => { const a = (k / n) * TAU; return [rink.x + Math.cos(a) * rink.a, 58, rink.z + Math.sin(a) * rink.b]; };
  for (let k = 0; k < n; k++) { const p = post(k); B.at(p[0], 0, p[2], 0, 1, () => { B.box(WOOD_D, 4.6, 60, 4.6, 0, 0, 0); B.box(SNOW, 7, 4, 7, 0, 60, 0, { b: 1.6 }); drift(B, 17, 7); }); bulbs(B, p, post(k + 1), 9, 9); }
  const skaters = Array.from({ length: 9 }, (_, k) => ({ x: 0, y: 1, z: 0, ph: (k / 9) * TAU + (k % 3) * 0.2, k: 0.45 + (k % 3) * 0.17, s: 1.15 + (k % 2) * 0.2, sp: 0.42 - (k % 3) * 0.06 }));
  for (const [e, col] of [[0, RED], [1, ORANGE], [2, '#3f7f77']]) run(swarm(proto((b) => penguin(b, 1, col)), skaters.filter((_, k) => k % 3 === e), (it, t, o) => {
    const a = it.ph + t * it.sp; o.x = rink.x + Math.cos(a) * rink.a * it.k; o.z = rink.z + Math.sin(a) * rink.b * it.k; o.ry = -Math.atan2(Math.cos(a) * rink.b, -Math.sin(a) * rink.a) + 0.35 * Math.sin(t * 2.6 + it.ph); o.rx = 0.14 + 0.1 * Math.sin(t * 2.6 + it.ph); o.rz = -0.12;
  }), rink.x, 20, rink.z, 240);
  // cocoa hut on the shore
  place(597, 262, 0, 1, () => {
    chalet(B, fx, { w: 96, d: 74, h: 44, steep: 0.62, balcony: false, shut: RED });
    B.at(0, 70, 20, 0, 1, () => mug(B, 1)); B.at(-76, 0, 30, 0.4, 1, () => sledge(B, 1, '#2f6fc4'));
  }, 120);
  for (const i of [584, 610, 624]) place(i, half + 60, -Math.PI / 2, 1, () => lantern(B));
  place(606, half + 82, 0.4, 1, () => snowman(B, 0.8, 'top')); place(589, half + 88, 2, 1, () => penguin(B, 1.3, ORANGE)); place(591, half + 78, 0.4, 1, () => penguin(B, 1.15, RED));
  // the fisher and his little hut
  B.at(3640, 0, 2380, -0.7, 1, () => { B.box(WOOD, 46, 44, 40, 0, 2, 0); B.box(WOOD_D, 16, 30, 2, 0, 2, 20.5); put(B, gable(), WOOD_L, [46, 18, 40], 0, 46, 0); for (const e of [-1, 1]) { B.box(RED, 34, 3, 50, e * 13, 57, 0, { rz: -e * 0.66 }); B.box(SNOW, 36, 8, 54, e * 14, 59, 0, { rz: -e * 0.66, b: 3.4 }); } B.cyl('#2f69b4', 10, 10, 1.2, 50, 0.6, 30); B.tor(SNOW, 11, 3, 50, 1.4, 30, { rx: Math.PI / 2 }); B.at(76, 1, 30, Math.PI, 1.2, () => { penguin(B, 1, '#3f7f77'); B.cyl(WOOD_L, 0.8, 0.5, 30, 6, 14, 7, { rz: -1.0, seg: 5 }); }); });
}
function paintIce(c, w, h, rink) {
  const r = mulberry(31), X = (x) => ((x - LAKE.x) / (LAKE.rx * 2.2) + 0.5) * w, Y = (z) => ((z - LAKE.z) / (LAKE.rz * 2.2) + 0.5) * h;
  const g = c.createRadialGradient(w / 2, h / 2, 40, w / 2, h / 2, w * 0.47); g.addColorStop(0, '#7fbdf0'); g.addColorStop(0.65, '#a3d5f7'); g.addColorStop(1, '#dcf1ff'); c.fillStyle = g; c.fillRect(0, 0, w, h);
  for (let k = 0; k < 46; k++) { const x = r() * w, y = r() * h, q = 20 + r() * 70, s = c.createRadialGradient(x, y, 0, x, y, q); const a = 0.2 + r() * 0.4; s.addColorStop(0, `rgba(255,255,255,${a})`); s.addColorStop(0.7, `rgba(255,255,255,${a * 0.5})`); s.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = s; c.beginPath(); c.ellipse(x, y, q, q * 0.55, 0.3, 0, 7); c.fill(); }
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (let k = 0; k < 16; k++) { let x = r() * w, y = r() * h, a = r() * 6.28; c.strokeStyle = `rgba(255,255,255,${0.45 + r() * 0.35})`; c.lineWidth = 1.5 + r() * 2.5; c.beginPath(); c.moveTo(x, y); for (let j = 0; j < 9; j++) { a += (r() - 0.5) * 1.1; x += Math.cos(a) * 34; y += Math.sin(a) * 34; c.lineTo(x, y); } c.stroke(); }
  const rx = (rink.a / (LAKE.rx * 2.2)) * w, ry = (rink.b / (LAKE.rz * 2.2)) * h; c.save(); c.translate(X(rink.x), Y(rink.z));
  c.fillStyle = 'rgba(226,244,255,0.85)'; c.beginPath(); c.ellipse(0, 0, rx, ry, 0, 0, 7); c.fill();
  for (let k = 0; k < 44; k++) { c.strokeStyle = `rgba(120,170,226,${0.2 + r() * 0.3})`; c.lineWidth = 1 + r(); const q = 0.3 + r() * 0.62, a = r() * 6.28; c.beginPath(); c.ellipse((r() - 0.5) * 12, (r() - 0.5) * 10, rx * q, ry * q, 0, a, a + 1 + r() * 2.6); c.stroke(); }
  c.restore();
}

/** Second jump: the gorge at the foot of Frosty Peak. */
function gorge({ ctx, B, r, half }) { crevasse({ ctx, B, r, half }, ctx.glide[1]); }

/** Ice canyon after the landing: three clear arches with walls of ice between them. */
function iceArches({ ctx, B, r, half }) {
  for (const [k, i] of [826, 846, 884].entries()) { const f = ctx.frame(i, 0); B.at(f.x, 0, f.z, -f.a, 1, () => iceArch(B, half + 72, 206, 5 + k)); }
  for (let i = 834, k = 0; i < 902; i += 9, k++) for (const e of [-1, 1]) {
    if ([846, 884].some((q) => Math.abs(q - i) < 4)) continue;
    const R = 74 + r() * 46, f = ctx.frame(i + e * 2, e * (half + 78 + R)), g = cragGeo((k * 2 + (e > 0 ? 1 : 0)) % 6), H = 95 + r() * 85;
    if (ctx.near(f.x, f.z).d < half + 66 + R) continue;
    B.at(f.x, -4, f.z, r() * 6, 1, () => { put(B, g.snow, ['#b9e2fa', '#ffffff'], [R, H, R]); put(B, g.rock, ['#4c9de2', '#a8e2fb'], [R, H, R]); }); ctx.reserve(f.x, f.z, R);
  }
  for (const [i, lat, s, n] of [[816, 215, 0.9, 6], [818, -225, 1.1, 7], [838, -205, 0.6, 5], [855, 206, 0.8, 6], [869, -212, 0.9, 6], [893, 214, 1, 7], [900, -224, 0.8, 5]]) { const f = ctx.frame(i, lat); B.at(f.x, 0, f.z, i, s, () => crystals(B, 1, n)); }
}

/** Snowman field: a giant one, his family, igloos and a sledging hill. */
function snowField({ ctx, B, place, run }) {
  place(966, -335, -0.5, 2, () => snowman(B, 1), 120);
  place(957, -236, 0.1, 1, () => snowman(B, 0.8, 'bobble', '#3f7f77'), 40); place(950, -250, -0.2, 1, () => snowman(B, 0.6, 'bucket', ORANGE), 30); place(977, -240, 0.4, 1, () => snowman(B, 0.7, 'bobble', RED), 34);
  // one still being built
  place(1003, -250, 0.3, 1, () => { B.sph(SNOW, 26, 0, 22, 0); B.sph(SNOW, 17, 62, 15, 16); drift(B, 40, 9); drift(B, 24, 6, 66, 16); B.at(90, 0, 18, Math.PI, 1, () => penguin(B, 1.2, RED)); B.at(-38, 0, 20, -0.5, 1, () => penguin(B, 1.05, '#3f7f77')); }, 90);
  place(1024, 335, 0.4, 1, () => igloo(B, 1.25), 110); place(1008, 350, -2.4, 1, () => igloo(B, 0.95), 90);
  place(1020, 236, -1.3, 1, () => penguin(B, 1.3, ORANGE)); place(1017, 250, -0.2, 1, () => penguin(B, 1.1, RED)); place(1012, 240, -2.2, 1, () => penguin(B, 1.15, '#3f7f77'));
  // sledging hill
  const f = ctx.frame(1046, -470), R = 270, H = 120, y = (d) => H * 0.5 * (1 + Math.cos(Math.PI * Math.min(1, d / R)));
  const base = ctx.heightAt(f.x, f.z), a0 = f.a + Math.PI / 2; ctx.reserve(f.x, f.z, R - 40);
  B.at(f.x, 0, f.z, 0, 1, () => { const ao = B.ao; B.ao = false; B.lathe(['#e9f0ff', '#fffdf8'], Array.from({ length: 13 }, (_, k) => { const d = R * (1 - k / 12); return [d, y(d) - (k ? 0 : 5)]; }), 0, 0, 0, { seg: 36 }); B.ao = ao; });
  const riders = [[0, -0.75], [0.31, 0.15], [0.55, 0.8], [0.78, -0.3]].map(([ph, a]) => ({ x: 0, y: 0, z: 0, ph, a: a0 + a, s: 1.3 }));
  run(swarm(proto((b) => { sledge(b, 1); b.at(-4, 13, 0, 0, 0.9, () => penguin(b, 1, '#ffcf6b')); }), riders, (it, t, o) => { const u = (t * 0.13 + it.ph) % 1, d = 14 + (R - 20) * u * u, d2 = d + 4; o.x = f.x + Math.cos(it.a) * d; o.z = f.z + Math.sin(it.a) * d; o.y = base + y(d) + 1; o.ry = -it.a; o.rz = Math.atan2(y(d2) - y(d), 4); o.s = it.s * Math.min(1, (1 - u) * 8, u * 12); }), f.x, base + 60, f.z, 340);
}
