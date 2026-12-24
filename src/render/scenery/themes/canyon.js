// Dusty Canyon: late afternoon in layered red-rock country.
// The lap is a string of places: the frontier town of Dry Gulch, saguaro flats, a slot canyon with a natural bridge, the
// copper mine, a gorge, the palm oasis, the hoodoo garden, a second gorge, a dinosaur dig and the windpump ranch.
import * as THREE from 'three';
import { Builder, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry } from '../kit.js';
import { waterMaterial, shoreMaterial } from '../shade.js';
import { birds } from '../props.js';
import { holePoly } from '../zones.js';
import { noiseAt } from '../terrain.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ palette
const C = {
  cream: '#fbe3b8', sand: '#f8d7a2', shadow: '#8a4a4c',
  wood: '#a8734f', woodD: '#7f5441', woodL: '#d3a376', teal: '#3f9f9b', tealL: '#8fd0c4', mustard: '#e8b050', bone: '#fcf6d0', boneD: '#efe7b8',
  sage: '#86a583', sageL: '#c3cf9f', cactusD: '#3f7d6c', cactus: '#8cc29a', straw: '#dfae5e', strawL: '#ffe3a0', iron: '#6d5563',
};

// The layers of the land, bottom to top: [thickness, colour at the foot, colour at the top, soft].
// Every rock reads its colours from here by height, so the same cream line runs through every wall and mesa on the course.
const BEDS = [
  [34, '#cd7355', '#dc8763'], [8, '#f8dbab', '#fce6bd', 1], [50, '#d97f5b', '#eda076'], [6, '#c96e58', '#d07a62', 1],
  [42, '#e79a6c', '#f5bd88'], [11, '#fadfb0', '#fde9c3', 1], [58, '#da8060', '#eda27b'], [9, '#f4c492', '#f9d5a5', 1],
  [54, '#e39068', '#f2b182'], [8, '#c96e58', '#d58068', 1], [70, '#da8262', '#eda67e'], [12, '#fadfb0', '#fde9c3', 1], [260, '#d67c5d', '#e8996f'],
];
const rgbOf = new Map();
const rgb = (hex) => { let c = rgbOf.get(hex); if (!c) { const k = new THREE.Color(hex); rgbOf.set(hex, (c = [k.r, k.g, k.b])); } return c; };
const mix = (a, b, t, k = 1) => [(a[0] + (b[0] - a[0]) * t) * k, (a[1] + (b[1] - a[1]) * t) * k, (a[2] + (b[2] - a[2]) * t) * k];
const LAYERS = []; { let y = 0; for (const [h, a, b, soft] of BEDS) { LAYERS.push({ y0: y, y1: y + h, a: rgb(a), b: rgb(b), soft: !!soft }); y += h; } }
const layerAt = (y) => LAYERS.find((l) => y < l.y1) || LAYERS[LAYERS.length - 1];
const rockColour = (y, k = 1) => { const l = layerAt(Math.max(0, y)); return mix(l.a, l.b, clamp((y - l.y0) / (l.y1 - l.y0), 0, 1), k); };

const OASIS = [3035, 2500]; // pool centre; the land is kept flat round it
const SPRING = 549; // sample beside which the stream drops into the first gorge
/** How far the gorge walls must stand in front of the edge of the ground at (x, z) to hide the soil under it (see pit() in zones.js). */
const standOff = (x, z) => 9 + 0.75 * Math.max(0, (noiseAt(x / 420, z / 420) - 0.5) * 44 + (noiseAt(z / 150 + 0.3, x / 150) - 0.5) * 20);

export const look = {
  theme: { road: '#c4a197', curbA: '#ef8a66', curbB: '#fff6e6' },
  trim: { a: '#d9583b', b: '#fdeccb', c: '#2fa9a4', post: '#9c5f3f', ink: '#5b2f3a' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#fff0c8', tint2: '#ffe3b8', n: 600, size: 3, fall: 8, rise: true, sway: 34 }, // drifting specks in the air
  sky: { top: '#5a9fd8', mid: '#b4dbdc', bot: '#ffe9c4', glow: '#ffe2a6', wisps: 0.5, wisp: '#fff0df' },
  fog: ['#f8d9b8', 1100, 6200], hemi: ['#fff0e2', '#d99a6c', 1.2], sunCol: '#ffe9c4', sunK: 2.1, shade: '#8f6fb4', rim: '#ffd9a0',
  ground: { a: '#f2c78c', b: '#f8d9a6', c: '#eebf88', detail: 'sand', tile: 330, k: 0.4 },
  verge: '#fbe6c0',
  water: { deep: '#2f9fae', light: '#9fe6d8', foam: '#ffffff' },
  pit: { own: true, top: '#e2a066', mid: '#c96f52', low: '#a5566a' },
  bank: '#f2c78c', bankTop: '#fbe6c0',
  clouds: { n: 13, lit: '#fff6e8', under: '#e6b3b4', y: [0.05, 0.34], size: 0.9 },
  horizon: [
    { R: 5600, top: '#e2b0b4', h: (a, n) => 90 + 330 * ease(0.46, 0.6, n(13, 1)) + 50 * n(40, 2) },
    { R: 5200, top: '#e3a08e', h: (a, n) => 60 + 230 * ease(0.52, 0.6, n(17, 3)) + 120 * ease(0.6, 0.66, n(29, 5)) + 26 * n(60, 4) },
  ],
  terrain: {
    start: 400, ramp: 760, step: 84,
    // calm, broad swells: the mesas are the relief here, the land only lifts them towards the horizon
    shape: (n, n2, d, x, z) => (ease(0.25, 0.8, n) * 74 + n2 * 14 + 170 * ease(800, 2600, d)) * ease(330, 620, Math.hypot(x - OASIS[0], z - OASIS[1])),
    tint: (h, slope) => '#' + _tint.set('#ffffff').lerp(_tint2.set('#f0b79c'), ease(0.01, 0.07, slope) * 0.8).getHexString(),
  },
};
const _tint = new THREE.Color(), _tint2 = new THREE.Color();

// ------------------------------------------------------------------ surfaces with a colour at every point
/**
 * Skin over a grid of points. pt(k, j) returns [x, y, z, [r, g, b]] in the current Builder frame; rows k run upwards and
 * columns j run so that "outside" is on the right-hand side of travel. Normals are averaged for a soft, carved look.
 */
function sheet(B, rows, cols, pt, closed = false) {
  const E = B.M.elements, n = rows * cols, P = new Float32Array(n * 3), N = new Float32Array(n * 3), col = [], idx = [];
  let mx = 0, mz = 0;
  for (let k = 0, o = 0; k < rows; k++) for (let j = 0; j < cols; j++, o += 3) {
    const [x, y, z, c] = pt(k, j);
    P[o] = E[0] * x + E[4] * y + E[8] * z + E[12]; P[o + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; P[o + 2] = E[2] * x + E[6] * y + E[10] * z + E[14];
    mx += P[o]; mz += P[o + 2]; col.push(c[0], c[1], c[2]);
  }
  const tri = (a, b, c) => {
    const ax = P[a * 3], ay = P[a * 3 + 1], az = P[a * 3 + 2], ux = P[b * 3] - ax, uy = P[b * 3 + 1] - ay, uz = P[b * 3 + 2] - az, vx = P[c * 3] - ax, vy = P[c * 3 + 1] - ay, vz = P[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    if (nx * nx + ny * ny + nz * nz < 1e-5) return;
    for (const i of [a, b, c]) { N[i * 3] += nx; N[i * 3 + 1] += ny; N[i * 3 + 2] += nz; }
    idx.push(a, b, c);
  };
  for (let k = 0; k < rows - 1; k++) for (let j = 0; j < (closed ? cols : cols - 1); j++) { const a = k * cols + j, b = k * cols + ((j + 1) % cols), c = a + cols, d = b + cols; tri(a, b, c); tri(b, d, c); }
  const b = B.bucket('main', mx / n, mz / n), base = b.pos.length / 3;
  for (let i = 0; i < n * 3; i += 3) { const L = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; b.pos.push(P[i], P[i + 1], P[i + 2]); b.nor.push(N[i] / L, N[i + 1] / L, N[i + 2] / L); }
  for (const v of col) b.col.push(v);
  for (const i of idx) b.idx.push(base + i);
}

/** Closed smooth outline through control points [[x, z], ...]. at(s) -> [x, z, outward nx, nz] at distance s along it. */
function outline(ctrl) {
  let area = 0; ctrl.forEach(([x, z], i) => { const [p, q] = ctrl[(i + 1) % ctrl.length]; area += x * q - p * z; });
  const c = area > 0 ? ctrl.slice().reverse() : ctrl, n = c.length, P = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < 10; k++) {
    const t = k / 10, [a, b, d, e] = [-1, 0, 1, 2].map((o) => c[(i + o + n) % n]);
    P.push([0, 1].map((q) => 0.5 * (2 * b[q] + (d[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * d[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * d[q] + e[q]) * t * t * t)));
  }
  const S = [0]; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; S.push(S[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = S[P.length], pos = (s) => { s = ((s % L) + L) % L; let i = 0; while (S[i + 1] < s) i++; const a = P[i], b = P[(i + 1) % P.length], t = (s - S[i]) / (S[i + 1] - S[i] || 1); return [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; };
  return { L, at(s) { const p = pos(s), a = pos(s - 14), b = pos(s + 14), q = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0], p[1], -(b[1] - a[1]) / q, (b[0] - a[0]) / q]; } };
}

/**
 * Splits a length into upright blocks: flat, slightly turned faces with bevelled edges and a dark crack between neighbours.
 * [{s, out(bed), crack(bed), tone}] - every layer sticks out by its own amount, so no two courses of stone line up.
 * hidden(u): true where the outline (u 0..1) faces away from the road, which gets plainer blocks.
 */
function pillars(L, r, [w0, w1], depth, hidden = () => false) {
  const cols = []; let s = 0;
  while (s < L - 1) {
    let w = lerp(w0, w1, r() * r()); if (L - s - w < w0) w = L - s;
    const q = Math.min(w, 120) * depth * (0.5 + r()), turn = (r() - 0.5) * w * 0.22, tone = 0.95 + r() * 0.1, e = clamp(5 / w, 0.04, 0.14);
    const f = Array.from({ length: 14 }, () => 0.7 + r() * 0.5), J = f.map(() => (r() < 0.3 ? 0 : r() < 0.4 ? 0.6 : 0.92)); // how closed the joint is in each bed
    cols.push({ s, out: (b) => q * J[b % 14] - 2, crack: (b) => 0.66 + 0.34 * J[b % 14], tone });
    for (const u of hidden(s / L) ? [e, 1 - e] : [e, 0.36, 0.7, 1 - e]) cols.push({ s: s + w * u, out: (b) => q * f[b % 14] + turn * (u - 0.5) + (u === 0.36 ? q * 0.12 : 0), crack: () => 1, tone });
    s += w;
  }
  return cols;
}

/** The rows of a cliff between two heights: hard layers bulge, soft ones are eaten back. back = how far it leans in. */
function cliffRows(y0, y1, { ledge = 7, batter = 0.05, soft = 6, round = 4 } = {}) {
  const R = []; let n = 0;
  LAYERS.forEach((l, bed) => {
    const a = Math.max(l.y0, y0), b = Math.min(l.y1, y1); if (b - a < 1) return;
    const e = Math.min(round, (b - a) * 0.25), put = (y, extra, k, lobe) => R.push({ y, back: n * ledge + (y - y0) * batter + extra, c: mix(l.a, l.b, clamp((y - l.y0) / (l.y1 - l.y0), 0, 1), k), lobe, bed });
    if (l.soft) { put(a, soft, 0.98, 0.7); put(b, soft, 0.8, 0.7); }
    else { put(a, e * 0.7, 0.84, 1); put(a + e, 0, 0.98, 1); put(b - e, 0, 1.02, 1); put(b, e * 0.9, 1.12, 1); n++; }
  });
  return R;
}
/** Flat top over a ring of points [x, y, z] (current frame, clockwise like sheet). */
function lid(B, rim, col) {
  const E = B.M.elements, b = B.bucket('main', rim[0][0], rim[0][2]), base = b.pos.length / 3, c = rgb(col), V = rim.map((v) => new THREE.Vector2(v[0], v[2]));
  for (const v of rim) { b.pos.push(E[0] * v[0] + E[8] * v[2] + E[12], v[1] + E[13], E[2] * v[0] + E[10] * v[2] + E[14]); b.nor.push(0, 1, 0); b.col.push(c[0], c[1], c[2]); }
  for (const [i, j, k] of THREE.ShapeUtils.triangulateShape(V, [])) { const up = (V[j].x - V[i].x) * (V[k].y - V[i].y) - (V[j].y - V[i].y) * (V[k].x - V[i].x) < 0; b.idx.push(base + i, base + (up ? j : k), base + (up ? k : j)); }
}
/**
 * A mass of layered rock in world space: a talus skirt, pillared cliffs in strata, a flat sandy top. It stands on the terrain.
 * loop: control points round its middle. H: height above its lowest ground. o: {seed, pillar, depth, ledge, batter, skirt: [h, w], top, hidden}
 */
function mass(B, ctx, loop, H, o = {}) {
  const { seed = 1, pillar = [36, 96], depth = 0.2, skirt = [34, 34], top = C.sand } = o;
  const r = mulberry(seed * 977 + 5), out = outline(loop), cols = pillars(out.L, r, pillar, depth, o.hidden), ground = rgb('#efc188');
  for (const c of cols) { c.p = out.at(c.s); c.g = ctx.heightAt(c.p[0] + c.p[2] * skirt[1], c.p[1] + c.p[3] * skirt[1]) - 1; }
  const g0 = Math.min(...cols.map((c) => c.g)), y0 = g0 + skirt[0], rows = cliffRows(y0, g0 + H, o), T = [0, 0.3, 0.68];
  const at = (c, d, y) => [c.p[0] + c.p[2] * d, y, c.p[1] + c.p[3] * d], K = T.length, rim = [];
  sheet(B, K + rows.length, cols.length, (k, j) => {
    const c = cols[j];
    if (k < K) { const u = T[k], v = at(c, skirt[1] * Math.pow(1 - u, 1.7) + c.out(0) * (0.35 + 0.65 * u), lerp(c.g, y0, u)); v.push(mix(ground, rockColour(y0, 0.95), u * u, (k ? 1 : 0.9) * lerp(1, c.crack(0), 0.5 * u))); return v; }
    const w = rows[k - K], v = at(c, c.out(w.bed) * w.lobe - w.back, w.y + Math.sin(c.p[0] * 0.012 + c.p[1] * 0.015) * 3);
    v.push(mix(w.c, w.c, 0, c.crack(w.bed) * c.tone)); if (k === K + rows.length - 1) rim[j] = v; return v;
  }, true);
  lid(B, rim, top);
  return { top: g0 + H, rim };
}
/** Loop control points of a rough oval; bow bends a long one like a banana. */
const oval = (x, z, rx, rz, seed, rough = 0.22, ry = 0, bow = 0) => { const r = mulberry(seed * 31 + 7), n = bow ? 14 : 9; return Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU, q = 1 + (r() - 0.5) * 2 * rough, u = Math.cos(a) * rx * q, v = Math.sin(a) * rz * q + bow * (u * u / (rx * rx) - 0.4); return [x + u * Math.cos(ry) - v * Math.sin(ry), z + u * Math.sin(ry) + v * Math.cos(ry)]; }); };

/** Mesa: broad talus and one or two cliff steps. */
function mesa(B, ctx, x, z, R, H, seed, { rz = R * 0.7, ry = 0, tower = 0 } = {}) {
  mass(B, ctx, oval(x, z, R, rz, seed, 0.2, ry), H * (tower ? 0.5 : 1), { seed, pillar: [60, 190], depth: 0.2, skirt: [H * 0.24, H * 0.42], ledge: 12, batter: 0.06, round: 6 });
  if (tower) mass(B, { heightAt: () => ctx.heightAt(x, z) }, oval(x + R * 0.12, z - rz * 0.08, R * tower, rz * tower, seed + 3, 0.16, ry), H, { seed: seed + 9, pillar: [40, 120], depth: 0.22, skirt: [H * 0.46, 4], ledge: 6, round: 6 });
}
/**
 * Rock on the skyline, seen through a mile of haze: a long scree slope, a low dark band, one tall pale one and a hard cap.
 * The face is fluted into buttresses and the top is broken by steps, so nothing about it runs straight. scree: its share of the height.
 */
const FAR_ROWS = [ // [height, how far it stands out, colour, fluting], both lengths as a share of the cliff above the scree
  [0, 0, '#c4694f', 1], [0.2, -0.03, '#d98563', 1], [0.22, -0.12, '#f3cfa0', 0.8], [0.3, -0.14, '#fbe0b2', 0.8], [0.33, -0.08, '#d9825f', 1.1], [0.86, -0.17, '#f0ab7c', 1.1], [0.88, -0.11, '#c56c52', 1], [1, -0.14, '#e39a72', 0.9]];
function farRock(B, ctx, loop, H, seed, scree = 0.38) {
  const r = mulberry(seed * 977 + 5), out = outline(loop), n = Math.ceil(out.L / 62), ph = [r() * 6, r() * 6, r() * 6], ground = rgb('#efc188'), slope = rgb('#d68d68'), C0 = (1 - scree) * H;
  const cols = Array.from({ length: n }, (_, j) => {
    const s = (j / n) * out.L, p = out.at(s), wave = 0.5 + 0.3 * Math.sin(s / 118 + ph[0]) + 0.2 * Math.sin(s / 47 + ph[1]), low = Math.sin(s / 330 + ph[2]) + 0.6 * Math.sin(s / 137 + ph[0]);
    return { p, wave, drop: low > 0.75 ? 0.26 : low > 0.1 ? 0.12 : 0, g: ctx.heightAt(p[0] + p[2] * H * 0.6, p[1] + p[3] * H * 0.6) - 2 };
  });
  const g0 = Math.min(...cols.map((c) => c.g)), T = [0, 0.3, 0.65], K = T.length, rim = [];
  sheet(B, K + FAR_ROWS.length, n, (k, j) => {
    const { p, wave, drop, g } = cols[j]; let d, y, c;
    if (k < K) { const u = T[k]; d = 0.66 * H * Math.pow(1 - u, 1.6) + (wave - 0.5) * H * 0.22 * u; y = lerp(g, g0 + scree * H, u); c = mix(ground, slope, u, lerp(1, 0.9 + 0.16 * wave, u)); }
    else { const [u, back, hex, f] = FAR_ROWS[k - K], rock = rgb(hex); d = back * C0 + (wave - 0.5) * H * 0.3 * f; y = g0 + scree * H + C0 * (u > 0.3 ? 0.3 + (u - 0.3) * (1 - drop) : u); c = mix(rock, rock, 0, 0.84 + 0.24 * wave); }
    const v = [p[0] + p[2] * d, y, p[1] + p[3] * d, c]; if (k === K + FAR_ROWS.length - 1) rim[j] = v; return v;
  }, true);
  lid(B, rim, C.sand);
}
/** Skyline group round (x, z): a bowed tableland with a lower shoulder and a butte that has come away from its end, or a single tall tower. */
function farMesa(B, ctx, x, z, R, H, seed, ry, tower) {
  const at = (u, v) => [x + u * Math.cos(ry) - v * Math.sin(ry), z + u * Math.sin(ry) + v * Math.cos(ry)], end = seed % 2 ? 1 : -1;
  if (tower) { farRock(B, ctx, oval(x, z, R, R * 0.75, seed, 0.2, ry), H * 0.42, seed, 0.5); farRock(B, { heightAt: () => ctx.heightAt(x, z) }, oval(...at(R * 0.12, 0), R * tower * 0.8, R * tower * 0.62, seed + 3, 0.16, ry), H, seed + 9, 0.36); return; }
  if (R < 250) { farRock(B, ctx, oval(x, z, R, R * 0.66, seed, 0.24, ry), H, seed); return; }
  const rx = Math.min(R, 560), rz = rx * 0.34;
  farRock(B, ctx, oval(x, z, rx, rz, seed, 0.24, ry, rz * 1.1 * end), H, seed);
  farRock(B, ctx, oval(...at(end * rx * 1.08, rz * 0.9 * end), rx * 0.42, rz * 0.8, seed + 1, 0.24, ry + 0.5), H * 0.62, seed + 1, 0.42);
  farRock(B, ctx, oval(...at(-end * rx * 1.36, rz * 1.5 * end), rx * 0.16 + 24, rx * 0.12 + 24, seed + 2, 0.18, ry), H * (0.8 + (seed % 3) * 0.12), seed + 2, 0.44);
}

/** Natural bridge over the road, in a road frame (x along the road, z across). The opening clears the karts and the camera. */
function naturalBridge(B, half, H, seed) {
  const r = mulberry(seed), W = half + 92, L = half + 240, crown = 160;
  const floor = (z) => (Math.abs(z) >= W ? 0 : crown * Math.pow(1 - Math.pow(Math.abs(z) / W, 2.5), 0.4));
  const top = (z) => H - 84 * ease(0.42, 1, Math.abs(z) / L) - 7 * Math.sin(z * 0.013 + 1), deep = (z) => 46 + 74 * Math.pow(Math.abs(z) / L, 1.4);
  // columns: stone blocks on the legs, an even fan round the opening
  const cols = []; { const legs = pillars(L - W, r, [34, 70], 0.18), beam = pillars(2 * W, r, [44, 90], 0.16), at = (z) => beam.reduce((a, b) => (b.s <= z + W ? b : a)); for (const c of legs) cols.push({ ...c, z: c.s - L }); const Z = []; for (let k = 0; k <= 36; k++) { const u = (k / 36) * 2 - 1; Z.push(W * Math.sign(u) * (1 - Math.pow(1 - Math.abs(u), 2.2))); } for (const l of LAYERS) for (const y of [l.y0 - 0.2, l.y0 + 0.2]) if (y > 1 && y < crown - 4) for (const e of [-1, 1]) Z.push(e * W * Math.pow(1 - Math.pow(y / crown, 2.5), 0.4)); // a column on every bed line keeps the bands crisp round the opening
    for (const z of Z.sort((a, b) => a - b)) cols.push({ ...at(z), crack: () => 1, z }); for (const c of legs) cols.push({ ...c, z: c.s + W }); }
  const rows = cliffRows(0, H, { ledge: 3, batter: 0.02, soft: 5 });
  const skin = (side, c, y) => { let k = 0; while (k < rows.length - 1 && rows[k + 1].y <= y) k++; const a = rows[k], b = rows[Math.min(k + 1, rows.length - 1)], t = b.y > a.y ? clamp((y - a.y) / (b.y - a.y), 0, 1) : 0; return side * (deep(c.z) + lerp(c.out(a.bed) * a.lobe - a.back, c.out(b.bed) * b.lobe - b.back, t)); };
  for (const side of [-1, 1]) sheet(B, rows.length, cols.length, (k, j) => { const c = cols[side < 0 ? j : cols.length - 1 - j], w = rows[k], y = clamp(w.y, floor(c.z), top(c.z)), cut = Math.abs(y - w.y) > 0.1; return [cut ? skin(side, c, y) : side * (deep(c.z) + c.out(w.bed) * w.lobe - w.back), y, c.z, cut ? rockColour(y, 0.98) : mix(w.c, w.c, 0, c.crack(w.bed) * c.tone)]; });
  const cover = (y, order, tone, bulge) => sheet(B, 5, order.length, (i, j) => { const c = order[j], h = y(c.z); return [lerp(skin(-1, c, h), skin(1, c, h), i / 4), h + bulge * Math.sin((i / 4) * Math.PI), c.z, tone(h, i)]; });
  cover(floor, cols.filter((c) => Math.abs(c.z) <= W).reverse(), (y, i) => rockColour(y, i % 4 ? 0.86 : 0.98), 5); cover(top, cols, () => rgb(C.sand), 7);
}

/** Hoodoo: a pinched stone totem with a hard cap, in the current frame. */
function hoodoo(B, H, R, seed) {
  const r = mulberry(seed * 53 + 11), n = 4 + Math.floor(H / 40), rows = [], lean = (r() - 0.5) * R * 0.9, ph = r() * 6, P = hewn(B.lo ? 4 : 5, r, 0.14);
  const thick = [['#d47a5a', '#e2936c'], ['#e79a6c', '#f4b985'], ['#d98763', '#e8a077'], ['#efae7c', '#f8c995']].map((p) => p.map(rgb)), thin = [['#fbe0b2', '#fbe4bc'], ['#c96e58', '#d07a62']].map((p) => p.map(rgb));
  rows.push([0, 1.75, rgb('#efc188')], [H * 0.035, 1.3, rgb('#e6a878')], [H * 0.09, 1.02, rgb('#dc8f66')]);
  let y = H * 0.09; const top = H * 0.84;
  for (let k = 0; k < n; k++) {
    const h = ((top - H * 0.09) / n) * (k % 2 ? 0.5 : 1.5), u = (y + h / 2) / H, w = (1 - 0.52 * Math.pow(u, 0.8)) * (k % 2 ? 0.88 : 0.97 + r() * 0.1), [a, b] = k % 2 ? thin[((k + seed) >> 1) % 2] : thick[((k >> 1) + seed) % 4];
    if (k % 2) rows.push([y + h * 0.12, w, a], [y + h * 0.88, w * 0.97, b]); else rows.push([y + h * 0.05, w * 0.97, mix(a, b, 0, 0.92)], [y + h * 0.2, w, a], [y + h * 0.84, w * 0.97, b], [y + h * 0.99, w * 0.95, mix(a, b, 1, 0.94)]); y += h;
  }
  const cap = 0.64 + r() * 0.2, dark = rgb('#c4694f'), lit = rgb('#dd8a66'); // the hard cap stone
  for (const [u, w, k] of [[0.842, 0.62, 0.8], [0.865, 0.96, 0.9], [0.935, 1, 1], [0.985, 0.8, 1.1], [1, 0.02, 1.12]]) rows.push([H * u, cap * w, mix(dark, lit, (u - 0.84) * 6, k)]);
  // a few-cornered plan that twists a little on the way up keeps it from looking turned on a lathe
  sheet(B, rows.length, P.length, (k, j) => { const [yy, w, c] = rows[k], t = yy / H, a = P[j][0] + t * 0.7 * Math.sin(ph), q = R * w * P[j][1] * (1 + 0.06 * Math.sin(j * 2.1 + k * 1.3)); return [Math.cos(a) * q + lean * t * t, yy + (k > rows.length - 6 ? Math.cos(a + ph) * R * 0.1 : 0), Math.sin(a) * q * 0.92, c]; }, true);
}
/** Plan of a hewn stone: n corners, each cut off by a narrow bevel. Returns [angle, radius] pairs (clockwise, for sheet). */
function hewn(n, r, rough) { const P = [], a0 = r() * TAU; for (let k = 0; k < n; k++) { const a = a0 - ((k + (r() - 0.5) * 0.5) / n) * TAU, q = 1 - rough + r() * rough * 2; P.push([a + 0.13, q], [a - 0.13, q * (0.96 + r() * 0.08)]); } return P; }
/** Weathered sandstone block with one pale seam; w x h x d in the current frame. */
function boulder(B, w, h, d, seed, tone = 0) {
  const r = mulberry(seed * 71 + 3), P = hewn(B.lo ? 5 : 6, r, 0.12), tx = (r() - 0.5) * 0.5, tz = (r() - 0.5) * 0.4;
  const A = rgb(['#d67c5b', '#e5966a', '#efb27e'][tone % 3]), T = rgb(['#eba27a', '#f5bd8b', '#fbd3a0'][tone % 3]), S = rgb('#fce2b4'), seam = 0.34 + r() * 0.3;
  const rows = [[-0.08, 1.06, mix(A, A, 0, 0.76)], [0.06, 1.06, A], [seam, 0.99, mix(A, T, 0.5)], [seam + 0.02, 0.965, S], [seam + 0.09, 0.955, S], [seam + 0.11, 0.975, mix(A, T, 0.7)], [0.9, 0.88, T], [1, 0.76, mix(T, S, 0.6, 1.05)], [1.005, 0, mix(T, S, 0.7, 1.05)]];
  if (w < 13) rows.splice(1, 5); // pebbles are too small to show a seam
  sheet(B, rows.length, P.length, (k, j) => { const [a, q] = P[j], [y, e, c] = rows[k], x = Math.cos(a) * q * e, z = Math.sin(a) * q * e; return [x * w * 0.56, y * h * (1 + Math.max(0, y) * (tx * x + tz * z)), z * d * 0.56, c]; }, true);
}
/** A family of blocks leaning the same way: one big, some middling, some crumbs. */
function boulders(B, r, s = 1) {
  const t = Math.floor(r() * 3), ry = r() * 3;
  B.at(0, 0, 0, ry, s, () => {
    boulder(B, 56, 38, 46, r() * 99 | 0, t);
    B.at(42, 0, 16, 0.3, 1, () => boulder(B, 32, 20, 30, r() * 99 | 0, t));
    if (r() < 0.6) B.at(-12, 0, 38, 0.6, 1, () => boulder(B, 24, 14, 22, r() * 99 | 0, t + 1));
    for (const [x, z] of [[62, 32], [30, 44], [-40, 14]]) B.at(x, 0, z, r() * 3, 1, () => boulder(B, 11, 7, 10, r() * 99 | 0, t));
  });
}

/** Crescent dune, long side along x: a gentle windward slope towards +z, a sharp wavy crest and a steep slip face behind it. */
function dune(B, L, W, H) {
  const lit = rgb('#f9d8a2'), low = rgb('#efc188'), lee = rgb('#dba06f'), rows = [[-0.42, 0], [-0.3, 0.42], [-0.16, 0.86], [-0.1, 1], [0.02, 0.93], [0.25, 0.66], [0.55, 0.28], [0.8, 0.07], [1, 0]];
  sheet(B, rows.length, 25, (k, j) => { const u = j / 12 - 1, h = Math.pow(Math.max(0, 1 - u * u), 0.8), [z, y] = rows[k]; return [u * L * -0.5, y * H * h - (k % 8 ? 1 : 3), (z * (0.35 + 0.65 * h) + u * u * 0.8 + 0.05 * Math.sin(u * 7) * h) * W, k < 3 ? mix(low, lee, h) : mix(low, lit, h)]; });
}
/** Wind-carved arch of layered rock standing across x: one stout leg, one slim one, opening about W wide. */
function rockArch(B, W, H, seed) {
  const r = mulberry(seed), P = hewn(6, r, 0.1).reverse(), n = 20, low = rgb('#cf7656'), high = rgb('#f2b884');
  sheet(B, n + 1, P.length, (k, j) => {
    const u = k / n, a = Math.PI * u, foot = Math.pow(Math.abs(Math.cos(a)), 2.2), R = H * (0.13 + (u < 0.5 ? 0.2 : 0.1) * foot + 0.018 * Math.sin(k * 2.1 + seed)), [t, q] = P[j];
    const nx = -Math.cos(a), ny = Math.sin(a), out = Math.cos(t) * R * q, y = Math.pow(Math.sin(a), 0.6) * H * 0.84 - 8 + ny * out;
    return [-Math.cos(a) * W * 0.62 + nx * out, y, Math.sin(t) * R * q * 1.3, mix(low, high, clamp(y / H, 0, 1))];
  }, true);
}

/** Round tube along points [[x, y, z], ...]; radius(u) for u in 0..1; ribbed when `ribs` is set (cactus). cols: [groove, ridge] or [foot, tip]. */
function tube(B, pts, radius, { seg = 8, ribs = 0, cols, ref = [0, 0, 1], lift = 1 } = {}) {
  const n = pts.length, m = ribs ? ribs * 2 : seg, a = rgb(cols[0]), b = rgb(cols[1]), v = new THREE.Vector3(), t = new THREE.Vector3(), e = new THREE.Vector3(...ref), N = new THREE.Vector3(), Q = new THREE.Vector3();
  const F = pts.map((p, k) => { const q = pts[Math.min(n - 1, k + 1)], o = pts[Math.max(0, k - 1)]; t.set(q[0] - o[0], q[1] - o[1], q[2] - o[2]).normalize(); N.crossVectors(e, t).normalize(); Q.crossVectors(t, N); return [N.clone(), Q.clone(), radius(k / (n - 1))]; });
  sheet(B, n, m, (k, j) => {
    const [nn, qq, R] = F[k], w = (j / m) * TAU, rr = R * (ribs ? (j % 2 ? 1.07 : 0.9) : 1), p = pts[k]; v.copy(nn).multiplyScalar(Math.cos(w) * rr).addScaledVector(qq, Math.sin(w) * rr);
    const c = ribs ? mix(j % 2 ? b : a, b, 0, 0.86 + 0.2 * (k / n)) : mix(a, b, k / (n - 1), lift); return [p[0] + v.x, p[1] + v.y, p[2] + v.z, c];
  }, true);
}
/** Points along a smooth bend through the given points. */
const bend = (list, n) => new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p))).getPoints(n).map((p) => [p.x, p.y, p.z]);

// ------------------------------------------------------------------ plants
const round = (u, r, f = 0.12) => r * (u < 1 - f ? 1 : Math.sqrt(Math.max(0.0004, 1 - Math.pow((u - 1 + f) / f, 2))));
/** Saguaro: ribbed trunk and arms that reach out and turn up. arms: [[height, reach, length, direction], ...] */
function saguaro(B, h, arms, r) {
  const cols = [C.cactusD, C.cactus], ribs = B.lo ? 6 : 8, R = h * 0.082, lean = (r() - 0.5) * h * 0.06;
  const trunk = [0, 0.18, 0.45, 0.72, 0.86, 0.91, 0.95, 0.98, 1].map((u) => [lean * u * u, h * u, 0]), rad = [0.8, 0.94, 1.04, 0.98, 0.9, 0.78, 0.6, 0.38, 0.03];
  tube(B, trunk, (u) => R * rad[Math.round(u * 8)], { ribs, cols });
  for (const [y, out, up, a] of arms) B.at(0, 0, 0, a, 1, () => {
    const q = R * 0.62, P = bend([[R * 0.3, y, 0], [out * 0.7, y + 1, 0], [out, y + out * 0.55, 0], [out * 1.02, y + up * 0.7, 0], [out, y + up, 0]], B.lo ? 6 : 8); P.push([out, y + up + q * 0.5, 0], [out, y + up + q * 0.72, 0]);
    tube(B, P, (u) => q * (u > 0.99 ? 0.03 : u > 0.9 ? 0.55 : u > 0.8 ? 0.86 : 1), { ribs: B.lo ? 5 : 6, cols });
  });
  for (let k = 0; k < 4; k++) B.sph('#fff0e0', R * 0.3, lean + Math.cos(k * 1.6) * R * 0.42, h - R * 0.12, Math.sin(k * 1.6) * R * 0.42, 1, 0.7, 1); // crown of blossom
}
/** An old saguaro lying in the sand, one arm still up. */
const fallenSaguaro = (B, h, r) => { const R = h * 0.082; tube(B, bend([[-h * 0.5, R * 0.9, 0], [-h * 0.2, R * 0.62, 3], [h * 0.2, R * 0.6, 0], [h * 0.48, R * 0.5, -5], [h * 0.53, R * 0.5, -6]], 10), (u) => R * (u > 0.99 ? 0.04 : u > 0.88 ? 0.7 : 1), { ribs: 8, cols: ['#7a7a55', '#b9b27c'], ref: [0, 0, 1] }); tube(B, bend([[-h * 0.02, R, 0], [h * 0.02, h * 0.17, h * 0.05], [h * 0.13, h * 0.24, h * 0.07], [h * 0.2, h * 0.25, h * 0.07]], 8), (u) => R * 0.62 * (u > 0.99 ? 0.04 : u > 0.85 ? 0.7 : 1), { ribs: 6, cols: ['#7a7a55', '#b9b27c'] }); for (let k = 0; k < 5; k++) B.cone('#a98a62', 2.4, 17, -h * 0.49, R, 0, { rz: 1.1 + r(), rx: (k - 2) * 0.5, seg: 5 }); };
const armsFor = (h, r, n) => Array.from({ length: n }, (_, k) => [h * (0.3 + r() * 0.2), h * (0.2 + r() * 0.05), h * (0.3 + r() * 0.2), k * (TAU / n) + (r() - 0.5) * 0.8]);
/** Prickly pear: flat pads budding off each other, fruit on the upper rims. */
function pricklyPear(B, s, r) {
  const pad = (x, y, z, q, tilt, ry, d) => {
    const cx = x + Math.sin(tilt) * q * 0.85 * Math.cos(ry), cy = y + Math.cos(tilt) * q * 0.85, cz = z - Math.sin(tilt) * q * 0.85 * Math.sin(ry);
    B.sph(['#5c9c7c', '#a6cf97'], q, cx, cy, cz, 0.84, 1.05, 0.24, { rz: -tilt, ry });
    if (d > 1 || (d && r() < 0.35)) { for (const e of [-0.5, 0.1, 0.6]) { const t = tilt + e; B.sph('#ea6a63', q * 0.17, cx + Math.sin(t) * q * 1.08 * Math.cos(ry), cy + Math.cos(t) * q * 1.12, cz - Math.sin(t) * q * Math.sin(ry), 1, 1.3, 1); } return; }
    for (const e of [-0.62, 0.5]) pad(cx + Math.sin(tilt + e) * q * 0.7 * Math.cos(ry), cy + Math.cos(tilt + e) * q * 0.8, cz, q * (0.72 + r() * 0.14), tilt + e * (0.8 + r() * 0.5), ry + (r() - 0.5) * 0.9, d + 1);
  };
  pad(0, -2 * s, 0, 15 * s, 0, r() * 3, 0); pad(13 * s, -2 * s, 8 * s, 11 * s, 0.35, r() * 3, 1);
}
/** Agave: a rosette of pointed blue-green leaves; `bloom` adds the tall flower spike. */
function agave(B, s, r, bloom) {
  const col = ['#5f9d93', '#b5dcc0'];
  for (let k = 0; k < 15; k++) { const u = k / 15, a = k * 2.4, t = lerp(1.28, 0.22, u); B.cone(col, 5.4 * s, lerp(34, 27, u) * s, Math.cos(a) * 3 * s, 1 * s, -Math.sin(a) * 3 * s, { seg: 4, sq: 0.5, ry: a, rz: -t }); }
  if (bloom) { B.cyl('#a9b777', 1.9 * s, 1.1 * s, 104 * s, 0, 0, 0, { seg: 6 }); for (let k = 0; k < 7; k++) { const a = k * 2.4, y = (62 + k * 6.6) * s, d = (15 - k * 1.7) * s; B.puff(['#d99a45', '#ffe08a'], 4 * s, Math.cos(a) * d, y + 3 * s, Math.sin(a) * d, 1.3, 0.6, 1.3, { n: 4, core: false, cell: LEAF.blossom, size: 0.62 }); B.cyl('#a9b777', 0.7 * s, 0.6 * s, d, 0, y, 0, { seg: 4, ry: -a, rz: -1.35 }); } }
}
/** Low grey-green bush: three heads of leaves round one shared core. */
const sagebrush = (B, s, r) => { B.sph('#93b08a', 13 * s, 2 * s, 6 * s, 3 * s, 1.5, 0.62, 1.05); for (const [x, z, q] of [[0, 0, 15], [15, 6, 10], [-11, 9, 9]]) B.puff([C.sage, C.sageL], q * s, x * s, q * 0.5 * s, z * s, 1.2, 0.72, 1.1, { n: 11, core: false }); };
const brittlebush = (B, s) => { B.puff(['#8aa884', '#b9c795'], 12 * s, 0, 5 * s, 0, 1.25, 0.7, 1.25, { n: 8 }); B.puff(['#f2bc4c', '#ffe88a'], 12.5 * s, 0, 8 * s, 0, 1.2, 0.72, 1.2, { n: 9, core: false, cell: LEAF.blossom, size: 0.42 }); };
const strawTuft = (B, s, x = 0, z = 0) => B.tuft([C.straw, C.strawL], s, x, 0, z, { n: 2, h: 1.25 });
/** Date palm: ringed, leaning trunk, a full crown and hanging dates. */
function palm(B, h, lean, r) {
  const P = bend([[0, -2, 0], [lean * 0.25, h * 0.36, 0], [lean * 0.68, h * 0.72, 0], [lean, h, 0]], 13), R = h * 0.05;
  tube(B, P, (u) => R * (1.35 - 0.6 * Math.sqrt(u)) * (Math.round(u * 13) % 2 ? 1.1 : 0.94), { seg: 8, cols: ['#b07c58', '#dcb084'] });
  const n = 11, L = h * 0.57, g = ['#3f8f6d', '#a5d68c'];
  for (let k = 0; k < n; k++) B.frond(g, L * (0.88 + r() * 0.2), lean, h, 0, { ry: (k / n) * TAU + r() * 0.3, rise: 0.75 - (k % 3) * 0.32, droop: 1.75, wide: 0.6, segs: 5, sway: 1.2 });
  for (let k = 0; k < 4; k++) B.frond(g, L * 0.6, lean, h + 1, 0, { ry: k * 1.6 + 0.4, rise: 1.25, droop: 1.3, wide: 0.6, segs: 3 });
  for (const a of [0.5, 2.6, 4.6]) B.sph(['#b9713f', '#e2a257'], h * 0.032, lean + Math.cos(a) * R * 1.4, h * 0.95, Math.sin(a) * R * 1.4, 0.9, 1.5, 0.9);
}

// ------------------------------------------------------------------ painted boards (one texture, one mesh)
const BOARDS = ['BEAGLE HOTEL', 'THE THIRSTY NEWT', 'FINCH & CO.', 'TORTOISE EXPRESS', 'FOSSIL BANK', 'SHERIFF', 'COPPER NUGGET MINE', 'DIG SITE', 'DRY GULCH', 'OASIS', 'BARBER', 'LAST CHANCE RANCH'];
const BOARD_COLS = [['#2f8f8b', '#fdeccb'], ['#b7503c', '#ffe6b0'], ['#f6dcae', '#7a3d3a'], ['#fdeccb', '#2b7f7c'], ['#8a4a4c', '#ffe0a0'], ['#e8b050', '#6b3a3c'], ['#a8734f', '#fff0cc'], ['#fdeccb', '#a8503c'], ['#a8734f', '#fff0cc'], ['#2f8f8b', '#fdeccb'], ['#fdeccb', '#b7503c'], ['#a8734f', '#fff0cc']];
const slab = [];
const boardTexture = () => tex(1024, 768, (g) => BOARDS.forEach((name, i) => {
  const x = (i % 2) * 512, y = (i >> 1) * 128, [bg, ink] = BOARD_COLS[i];
  g.save(); g.translate(x, y); g.fillStyle = ink; g.fillRect(0, 0, 512, 128); g.fillStyle = bg; g.beginPath(); g.roundRect(9, 9, 494, 110, 12); g.fill();
  g.globalAlpha = 0.09; g.fillStyle = '#5b2f3a'; for (let k = 1; k < 4; k++) g.fillRect(9, k * 32 - 2, 494, 4); g.globalAlpha = 1; // plank joints
  g.strokeStyle = ink; g.globalAlpha = 0.55; g.lineWidth = 4; g.beginPath(); g.roundRect(20, 20, 472, 88, 8); g.stroke(); g.globalAlpha = 1;
  let q = 72; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 ${q}px ${SIGN_FONT}`; while (g.measureText(name).width > 420) { q -= 2; g.font = `700 ${q}px ${SIGN_FONT}`; }
  g.fillStyle = ink; g.fillText(name, 256, 69); g.restore();
}), false, { text: true });
/** Lettered board (picture k) facing +z of the current frame, turned by ry. */
function board(B, name, w, h, x, y, z, ry = 0) {
  const k = BOARDS.indexOf(name), E = B.M.elements, c = Math.cos(ry), s = Math.sin(ry), u = (k % 2) / 2, v = 1 - ((k >> 1) + 1) / 6;
  for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { const lx = x + c * i * w * 0.5, ly = y + j * h, lz = z - s * i * w * 0.5; slab.push([E[0] * lx + E[4] * ly + E[8] * lz + E[12], E[1] * lx + E[5] * ly + E[9] * lz + E[13], E[2] * lx + E[6] * ly + E[10] * lz + E[14], E[0] * s + E[8] * c, E[2] * s + E[10] * c, u + (i + 1) / 4, v + j / 6]); }
}
function boardMesh() {
  const g = new THREE.BufferGeometry(), idx = []; for (let i = 0; i < slab.length; i += 4) idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(slab.flatMap((v) => v.slice(0, 3)), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(slab.flatMap((v) => [v[3], 0, v[4]]), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(slab.flatMap((v) => v.slice(5)), 2));
  g.setIndex(idx); slab.length = 0;
  const m = new THREE.Mesh(g, paint({ map: boardTexture() }, { grain: 0.1, rim: 0 })); m.receiveShadow = true; return m;
}

// ------------------------------------------------------------------ timber and buildings
/** Straight beam between two points. */
const beam = (B, col, a, b, t = 5) => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); B.box(col, t, L, t, a[0], a[1], a[2], { rx: 0, ry: Math.atan2(-dz, dx), rz: -Math.acos(clamp(dy / L, -1, 1)), b: 0 }); };
const crate = (B, x, z, s, ry = 0, y = 0) => B.at(x, y, z, ry, s, () => { B.box(C.woodL, 20, 20, 20); for (const y1 of [0, 17]) B.box(C.wood, 21.4, 3.4, 21.4, 0, y1, 0); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.box(C.wood, 3.4, 20, 3.4, a * 9.2, 0, b * 9.2); });
const barrel = (B, x, z, s = 1, y = 0) => { B.lathe([C.wood, '#c48e60'], [[7 * s, 0], [9 * s, 7 * s], [9.4 * s, 12 * s], [9 * s, 17 * s], [7 * s, 24 * s], [0, 23 * s]], x, y, z, { seg: 12 }); for (const h of [5, 18]) B.cyl(C.iron, 9.1 * s, 9.1 * s, 2 * s, x, y + h * s, z, { seg: 12 }); };
function windowAt(B, x, y, z, w, h, trim, shutter) {
  B.box(trim, w + 5, h + 5, 2.4, x, y - 2.5, z, { b: 0.6 }); B.box(['#41767e', '#9fd6d2'], w, h, 1, x, y, z + 1.4, { b: 0 });
  B.box(trim, 1.6, h, 1.4, x, y, z + 1.6, { b: 0 }); B.box(trim, w, 1.6, 1.4, x, y + h * 0.5, z + 1.6, { b: 0 }); B.box(trim, w + 9, 2.4, 5, x, y - 4.5, z + 1.4);
  if (shutter) for (const s of [-1, 1]) B.box(shutter, w * 0.42, h + 3, 1.8, x + s * (w * 0.5 + w * 0.21 + 3), y - 1.5, z + 0.6, { b: 0.5 });
}
/**
 * Frontier shop: false front, porch and boardwalk, facing +z with the porch posts at z = 34.
 * o: {w, h, wall, trim, accent, sign, top: 'step' | 'round' | 'flat', upper: windows upstairs}
 */
function shop(B, { w = 110, h = 104, wall, trim = C.cream, accent, sign, top = 'step', upper = 3 }) {
  const d = 80, p = 46, wd = '#9a6a4c'; // p: porch roof height
  for (let k = 0, m = Math.round((h - 24) / 11); k < m; k++) B.box(mixHex(wall, k % 2 ? '#ffffff' : C.shadow, k % 2 ? 0.1 : 0.06), w - (k % 2) * 1.6, (h - 24) / m + 0.4, d, 0, (k * (h - 24)) / m, -d / 2 - 2, { b: 0 }); // boarded body
  for (const s of [-1, 1]) for (const z of [-26, -56]) B.at(s * w / 2, 0, z, s * Math.PI / 2, 1, () => windowAt(B, 0, 24, 0.6, 14, 18, trim));
  B.cyl(C.iron, 3, 3, 20, w * 0.3, h - 20, -d + 16, { seg: 8 }); B.cone(C.iron, 5, 5, w * 0.3, h, -d + 16, { seg: 8 });
  B.box(C.woodD, w + 10, 5, d + 4, 0, h - 24, -d / 2 - 4); // roof behind the false front
  B.box(wd, w + 4, 6, 40, 0, 0, 18, { b: 1 }); for (let k = 0; k < 9; k++) B.box(k % 2 ? '#b98560' : '#c8966c', (w + 6) / 9 - 0.8, 1.6, 41, ((k + 0.5) / 9 - 0.5) * (w + 6), 6, 18, { b: 0 });
  // clapboards: each board tilts a little, so every joint catches a line of shade
  const n = Math.round(h / 9), side = (y) => (top === 'step' ? (y > h - 12 ? 0.58 : 1) : top === 'round' ? (y > h - 20 ? Math.sqrt(Math.max(0.06, 1 - Math.pow((y - h + 20) / 21, 2))) : 1) : 1), bh = h / n;
  for (let k = 0; k < n; k++) B.box(mixHex(wall, k % 2 ? '#ffffff' : C.shadow, 0.07), (w + 4) * side(k * bh + bh / 2), bh + 0.6, 5 + (k % 2) * 0.9, 0, k * bh, 0, { b: 0 });
  for (const s of [-1, 1]) B.box(trim, 6, top === 'flat' ? h : h - 20, 7.4, s * (w / 2 + 0.6), 0, 0, { b: 0.8 }); // corner boards
  if (top === 'round') { B.box(trim, w + 12, 4, 10, 0, h - 21, 0.5); } else { B.box(trim, (w + 14) * (top === 'step' ? 0.6 : 1), 5, 12, 0, h, 1); B.box(accent, (w + 8) * (top === 'step' ? 0.6 : 1), 3, 9, 0, h - 3, 0.6); if (top === 'step') for (const s of [-1, 1]) B.box(trim, w * 0.24, 5, 12, s * w * 0.41, h - 14, 1); }
  for (let k = 0; k < upper; k++) windowAt(B, ((k + 0.5) / upper - 0.5) * w * 0.86, p + 9, 3.4, w / upper * 0.3, 15, trim, accent);
  if (sign) { const sy = top === 'step' ? h - 26 : h - 24, sw = w * (top === 'step' ? 0.72 : 0.8), sh = sw / 4.4; B.box(C.woodD, sw + 5, sh + 4, 3, 0, sy - 2, 4.4); board(B, sign, sw, sh, 0, sy, 6.3); }
  // shopfront under the porch
  B.box(trim, 22, 34, 3, 0, 7, 2.6); B.box(accent, 17, 30, 3, 0, 7, 3.8); B.box('#9fd6d2', 11, 11, 1, 0, 23, 5.2, { b: 0 }); B.sph(C.mustard, 1.2, 5.6, 19, 6);
  for (const s of [-1, 1]) windowAt(B, s * w * 0.31, 17, 3.2, w * 0.2, 19, trim);
  // porch
  B.box(accent, w + 10, 3, 42, 0, p, 18, { rx: 0.13, b: 0.8 }); B.box(trim, w + 12, 5, 2.4, 0, p - 5.4, 38.4, { b: 0.6 });
  for (const x of [-0.5, -0.18, 0.18, 0.5]) { B.cyl(trim, 2.1, 1.9, p - 9, x * (w - 4), 7, 35, { seg: 7 }); for (const s of [-1, 1]) if (Math.abs(x + s * 0.1) < 0.55) beam(B, trim, [x * (w - 4), p - 14, 35], [x * (w - 4) + s * 8, p - 5, 35], 1.7); }
}
const mixHex = (a, b, t) => '#' + _tint.set(a).lerp(_tint2.set(b), t).getHexString();

/** Water tower on braced legs. */
function waterTower(B, name) {
  const H = 92, L = 30;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { beam(B, C.wood, [a * L, 0, b * L], [a * L * 0.76, H, b * L * 0.76], 6); B.cyl(C.cream, 6, 6, 4, a * L, 0, b * L, { seg: 8 }); }
  for (let f = 0; f < 4; f++) B.at(0, 0, 0, f * Math.PI / 2, 1, () => { beam(B, C.woodL, [-L * 0.97, 12, L * 0.97], [L * 0.86, 50, L * 0.86], 3); beam(B, C.woodL, [L * 0.97, 12, L * 0.97], [-L * 0.86, 50, L * 0.86], 3); B.box(C.wood, L * 1.76, 4, 4, 0, 51, L * 0.86, { b: 0 }); beam(B, C.woodL, [-L * 0.86, 55, L * 0.86], [L * 0.78, H - 3, L * 0.78], 3); beam(B, C.woodL, [L * 0.86, 55, L * 0.86], [-L * 0.78, H - 3, L * 0.78], 3); });
  B.box(C.woodD, 72, 5, 72, 0, H, 0);
  B.lathe(['#a56a4a', '#d29a6c'], [[31, H + 5], [33, H + 26], [32, H + 54], [0, H + 54]], 0, 0, 0, { seg: 20 });
  for (const y of [11, 28, 45]) B.cyl(C.iron, 33.6, 33.6, 3, 0, H + y, 0, { seg: 20 });
  B.lathe([C.teal, C.tealL], [[38, H + 52], [39, H + 54], [20, H + 68], [3, H + 78], [0, H + 79]], 0, 0, 0, { seg: 16 }); B.sph(C.mustard, 3, 0, H + 81, 0);
  tube(B, bend([[26, H + 14, 0], [44, H + 14, 0], [50, H + 2, 0], [50, H - 18, 0]], 8), () => 3, { seg: 7, cols: [C.iron, C.iron] });
  if (name) { B.box(C.woodD, 60, 16, 2, 0, H + 21, 33); board(B, name, 57, 13, 0, H + 22.5, 34.3); }
}
/** Named board on two posts, lettered on both sides; y is the foot of the lettering. */
function placard(B, name, w, h, y) {
  for (const s of [-1, 1]) { B.cyl(C.wood, 3, 3, y + h + 6, s * (w / 2 - 7), 0, 0); board(B, name, w, h, 0, y, s * 5, s > 0 ? 0 : Math.PI); }
  B.box(C.woodD, w + 6, h + 4, 9, 0, y - 2, 0);
}
/** Canvas ridge tent, open towards -x: cloth with an edge you can see, a sagging ridge, poles, guy ropes and pegs. */
function ridgeTent(B) {
  const L = 46, W = 40, H = 62, cloth = ['#f0cf98', '#fff0d0'].map(rgb), inside = rgb('#b98862');
  const side = (t, y) => { const u = y / H; return W * (1 - u) * (1 - 0.34 * u) - t; }, ridge = (x) => H - 6 * (1 - (x / L) ** 2);
  // section: up the outside of one slope, down the other, then back along the inside
  const S = [[1, 0], [1, 0.33], [1, 0.66], [0, 1], [-1, 0.66], [-1, 0.33], [-1, 0]], ring = [...S.map((q) => [...q, 1]), ...S.slice().reverse().map((q) => [...q, 0])], X = [-L, -L, -L / 2, 0, L / 2, L, L];
  sheet(B, X.length, ring.length, (k, j) => { const x = X[k], [s, u, inner] = ring[j], thin = inner || k === 0 || k === X.length - 1 ? 2.6 : 0, top = ridge(x), y = 2 + (top - 2) * u - (u === 1 ? thin * 1.4 : 0); return [x, y, s * side(thin, y * H / top) * (s ? 1 : 0), inner ? inside : mix(cloth[0], cloth[1], u)]; }, true);
  sheet(B, 3, 5, (k, j) => { const u = k / 2, y = 2 + (ridge(L) - 5) * u; return [L - 3, y, lerp(-1, 1, j / 4) * side(2, y), inside]; }); // back wall
  for (const s of [-1, 1]) sheet(B, 3, 3, (k, j) => { const u = k / 2, y = 2 + (ridge(L) - 7) * u, out = [0, 9, 5][j] * (1 - u); return s > 0 ? [-L - out, y, side(0, y) - (1 - u) * [0, 9, 17][j], cloth[1]] : [-L - [5, 9, 0][j] * (1 - u), y, -side(0, y) + (1 - u) * [17, 9, 0][j], cloth[1]]; }); // front flaps tied back
  for (const e of [-1, 1]) {
    B.cyl(C.woodD, 2, 1.7, H + 9, e * (L + 1), 0, 0, { seg: 7 }); B.sph(C.mustard, 2.8, e * (L + 1), H + 10, 0);
    const pegs = [[e * (L + 40), 0], [e * (L + 12), 52], [e * (L + 12), -52]]; for (const [x, z] of pegs) { beam(B, C.cream, [e * (L + 1), H + 4, 0], [x, 1, z], 0.9); B.cone(C.wood, 2, 8, x, 0, z, { seg: 5, rz: -e * 0.3 }); }
  }
  for (const s of [-1, 1]) for (const x of [-24, 24]) { beam(B, C.cream, [x, 24, s * side(0, 24)], [x, 1, s * (W + 20)], 0.9); B.cone(C.wood, 1.8, 7, x, 0, s * (W + 20), { seg: 5 }); }
}
const hitch = (B, x, z) => { for (const s of [-1, 1]) B.cyl(C.wood, 2, 1.8, 15, x + s * 14, 0, z, { seg: 6 }); B.box(C.wood, 36, 2.6, 2.6, x, 12.5, z, { b: 0.5 }); };
const lantern = (B, x, z, h = 44) => { B.cyl(C.woodD, 2.4, 2, h, x, 0, z, { seg: 6 }); B.box(C.woodD, 13, 2.2, 2.2, x + 5, h - 5, z, { b: 0 }); B.box(C.iron, 6.4, 1.6, 6.4, x + 10, h - 8, z); B.box(['#ffd27a', '#fff0b8'], 4.6, 6.4, 4.6, x + 10, h - 14.4, z); B.box(C.iron, 6, 1.4, 6, x + 10, h - 15.8, z); };

// ------------------------------------------------------------------ the lap
export function build(ctx, B, anim, scene) {
  const { half, N } = ctx, wheels = [];
  /** Local frame beside the road: +z faces the road, gap = distance from the road edge, side -1 left / +1 right of travel. Far ones get simpler shapes. */
  const by = (i, side, gap, fn, s = 1, turn = 0) => { const f = ctx.frame(i, side * (half + gap)), lo = B.lo; B.lo = lo || gap > 160; B.at(f.x, 0, f.z, -f.a + (side > 0 ? Math.PI : 0) + turn, s, () => fn(f)); B.lo = lo; return f; };
  /** The outside of a sharp bend, and the last few yards before it, belong to the arrow boards. */
  const cornerSide = (x, z, i) => { const f = ctx.frame(i), side = (x - f.x) * -Math.sin(f.a) + (z - f.z) * Math.cos(f.a) > 0 ? 1 : -1; return [0, 2, 5].some((k) => Math.abs(ctx.curv(i + k, 9)) > 0.4 && ctx.curv(i + k, 9) * side < 0); };
  /** The turn that makes something placed with by(i, side, gap) face sample `eye` of the road. */
  const toward = (i, side, gap, eye) => { const f = ctx.frame(i, side * (half + gap)), e = ctx.frame(eye); return Math.atan2(e.x - f.x, e.z - f.z) + f.a - (side > 0 ? Math.PI : 0); };
  /** Is there open ground here (off the road, out of the gorges, not under the stands)? */
  const free = (x, z, gap) => { const { i, d } = ctx.near(x, z); if (i >= 0 && d < half + gap) return false; if (i >= 0 && d < half + 105 && cornerSide(x, z, i)) return false; if (i >= 0 && ctx.inZone(i, 'glide', 4) && d < half + 150) return false; return !ctx.reserved.some((q) => (q[0] - x) ** 2 + (q[1] - z) ** 2 < q[2] ** 2); };
  /** n things around a point beside the road, spread over radius R, never closer than `gap` to the road. */
  const group = (i, side, off, n, R, seed, fn, gap = 40) => { const r = mulberry(seed), c = ctx.frame(i, side * (half + off)); for (let k = 0; k < n; k++) { const a = k * 2.4 + r() * 0.8, q = R * Math.sqrt((k + 0.35) / n), x = c.x + Math.cos(a) * q, z = c.z + Math.sin(a) * q; if (!free(x, z, gap)) continue; B.lo = ctx.near(x, z).d > half + 130; B.at(x, 0, z, r() * 6, 1, () => fn(r, k)); B.lo = false; } };
  /** Rock wall along the road from sample i0 to i1, standing `gap` back and `deep` thick. */
  const wall = (i0, i1, side, gap, deep, H, seed, o) => { const n = Math.max(2, Math.round((i1 - i0) / 7)), a = [], b = []; for (let k = 0; k <= n; k++) { const i = lerp(i0, i1, k / n), w = Math.sin(k * 1.9 + seed) * 12, u = Math.sin((k / n) * Math.PI), f = ctx.frame(i, side * (half + gap + w + (1 - u) * 16)), e = ctx.frame(i, side * (half + gap + deep * (0.55 + 0.45 * u))); a.push([f.x, f.z]); b.push([e.x, e.z]); } return mass(B, ctx, a.concat(b.reverse()), H, { seed, pillar: [44, 130], skirt: [22, 22], hidden: (u) => u > 0.52, ...o }); };

  /** Sage bushes growing along the brow of a rock mass: a few clumps, two or three plants each. */
  const brow = (m, seed, n = 3) => { const r = mulberry(seed); for (let k = 0; k < n; k++) { const at = Math.floor(((k + 0.2 + r() * 0.6) / n) * m.rim.length); for (let q = 0; q < 2 + (k % 2); q++) { const [x, y, z] = m.rim[(at + q * 4) % m.rim.length]; B.at(x, y - ctx.heightAt(x, z) - 3, z, 0, 1, () => sagebrush(B, 0.9 + r() * 0.5, r)); } } };

  B.chunk = 720; // wide open country: fewer, larger pieces draw faster here
  town(); flats(); slot(); mine(); oasis(); between(); hoodoos(); dig(); ranch(); homeward(); gorges(); waterfall(); backdrop(); kerbside();
  scene.add(boardMesh());

  // ---------------------------------------------------------------- 1. Dry Gulch: the town street after the start (26 - 100)
  function town() {
    B.lo = true; // crisp planks: soft edges on trim this small never show
    const row = (i0, side, list) => { let i = i0; for (const [kind, gap, o] of list) { i += o.w / 28; by(i, side, 112 + gap, () => (kind === 'shop' ? shop(B, o) : kind(o))); i += o.w / 28 + 0.7; } };
    const yard = (o) => { crate(B, -14, -10, 1); crate(B, 10, -14, 1.15, 0.4); crate(B, -8, -11, 0.8, 0.5, 20); barrel(B, 32, -2); barrel(B, 22, 12, 0.9); };
    const tower = () => B.at(0, 0, -46, 0, 1.15, () => waterTower(B, 'DRY GULCH'));
    row(33, -1, [['shop', 0, { w: 112, h: 100, wall: '#e9b98a', accent: '#a8503c', sign: 'FINCH & CO.', top: 'step' }], ['shop', 8, { w: 84, h: 84, wall: '#9cc7bb', accent: C.teal, sign: 'BARBER', top: 'round', upper: 2 }], [yard, 14, { w: 70 }], ['shop', 0, { w: 134, h: 122, wall: '#d98a68', accent: '#7a3d3a', sign: 'THE THIRSTY NEWT', top: 'step', upper: 4 }], [tower, 0, { w: 90 }], ['shop', 4, { w: 88, h: 80, wall: '#f0d3a0', accent: C.woodD, sign: 'SHERIFF', top: 'flat', upper: 0 }]]);
    row(36, 1, [['shop', 6, { w: 100, h: 88, wall: '#f0d3a0', accent: '#a8503c', sign: 'TORTOISE EXPRESS', top: 'round', upper: 3 }], ['shop', 0, { w: 128, h: 124, wall: '#8fbfb4', accent: '#2b7f7c', sign: 'BEAGLE HOTEL', top: 'step', upper: 4 }], [yard, 14, { w: 80 }], ['shop', 4, { w: 104, h: 96, wall: '#dfa27c', accent: C.shadow, sign: 'FOSSIL BANK', top: 'flat', upper: 3 }]]);
    for (const [i, s] of [[37, -1], [57, -1], [42, 1], [69, 1]]) by(i, s, 66, () => hitch(B, 0, 0));
    for (const [i, s] of [[34, -1], [49, -1], [67, -1], [48, 1], [61, 1], [74, 1]]) by(i, s, 60, () => lantern(B, 0, 0), 1.1);
    for (const [i, s] of [[53, -1], [66, 1]]) by(i, s, 70, () => { barrel(B, 0, 0); barrel(B, 19, -5, 0.85); });
    B.lo = false;
    group(84, 1, 150, 3, 70, 41, (r, k) => saguaro(B, [128, 92, 60][k], armsFor([128, 92, 60][k], r, [2, 1, 0][k]), r));
  }

  // ---------------------------------------------------------------- 2. saguaro flats: a grove on each bend (100 - 222)
  function flats() {
    const grove = (i, side, off, sizes, seed, R = 120) => group(i, side, off, sizes.length, R, seed, (r, k) => saguaro(B, sizes[k], armsFor(sizes[k], r, sizes[k] > 100 ? 3 : sizes[k] > 70 ? 2 : 0), r), 50);
    grove(116, -1, 150, [165, 110, 84, 56], 3); group(116, -1, 90, 3, 60, 4, (r, k) => (k ? pricklyPear(B, 1.1, r) : agave(B, 1.2, r, true)));
    grove(146, 1, 170, [140, 96, 60, 112, 48], 5, 130); group(143, 1, 80, 4, 60, 6, (r) => brittlebush(B, 1 + r() * 0.5));
    grove(190, 1, 190, [176, 120, 88, 64], 8, 140); group(186, 1, 90, 2, 40, 9, (r) => boulders(B, r, 1.25)); group(194, 1, 80, 4, 60, 10, (r) => agave(B, 0.9 + r() * 0.5, r, r() < 0.3));
    group(168, -1, 140, 5, 90, 12, (r, k) => (k < 2 ? boulders(B, r, 1.5 - k * 0.5) : sagebrush(B, 1.1 + r() * 0.5, r)));
  }

  // ---------------------------------------------------------------- 3. the slot: walls close in, a natural bridge overhead (222 - 346)
  function slot() {
    [[231, 264, -1, 112, 210, 112], [256, 306, -1, 118, 250, 158], [300, 336, -1, 106, 200, 118], [232, 270, 1, 110, 190, 104], [262, 300, 1, 122, 220, 150], [296, 332, 1, 108, 180, 118]].forEach((w, k) => brow(wall(...w, 11 + k), 200 + k, 4));
    const f = ctx.frame(284, 0); B.at(f.x, 0, f.z, -f.a, 1, () => naturalBridge(B, half, 236, 21));
    for (const [i, s, k] of [[240, -1, 1], [252, 1, 1.2], [270, -1, 1.1], [300, 1, 1.4], [318, -1, 1.3], [330, 1, 0.9]]) by(i, s, 72, () => boulders(B, mulberry(i), k), 0.8);
    // prospectors' ladders and a plank ledge on the inner wall
    by(312, 1, 88, () => { for (const x of [-7, 7]) beam(B, C.wood, [x, 0, 0], [x, 92, -26], 3); for (let k = 0; k < 8; k++) B.box(C.woodL, 16, 2.2, 2.2, 0, 8 + k * 11, -2 - k * 2.75, { b: 0 }); barrel(B, 26, 8); crate(B, -26, 2, 0.9, 0.3); lantern(B, 44, 10); });
    for (const [i, s] of [[246, 1], [274, 1], [294, -1], [324, -1]]) group(i, s, 74, 3, 24, i, (r) => sagebrush(B, 0.7 + r() * 0.4, r));
  }

  // ---------------------------------------------------------------- 4. Copper Nugget mine: head-frame, tunnel, ore railway over the road (350 - 480)
  function mine() {
    const deck = 136, i0 = 424, f = ctx.frame(i0, 0), A = -(half + 330), Z = half + 236;
    // outcrop with the tunnel mouth, on the outside of the bend
    const c = ctx.frame(i0, -(half + 450)), h = ctx.frame(456, -(half + 480));
    mass(B, ctx, oval(c.x, c.z, 230, 150, 31, 0.14, f.a), 236, { seed: 31, pillar: [44, 110], skirt: [30, 40] });
    mesa(B, ctx, h.x, h.z, 210, 168, 33);
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      // railway: x along the road, z across it
      for (let z = A; z <= Z; z += 59) {
        if (Math.abs(z) < half + 34) continue;
        for (const s of [-1, 1]) beam(B, C.wood, [s * 34, -2, z], [s * 13, deck - 8, z], 7);
        for (const y of [38, 82]) B.box(C.woodL, 70 - y * 0.42, 5, 4, 0, y, z, { b: 0 });
        beam(B, C.woodL, [-30, 8, z], [18, 82, z], 3.6); beam(B, C.woodL, [30, 8, z], [-18, 82, z], 3.6); B.box(C.woodD, 44, 7, 9, 0, deck - 12, z);
        for (const s of [-1, 1]) B.box(C.cream, 12, 6, 12, s * 34, 0, z);
      }
      const len = Z - A, mid = (A + Z) / 2;
      for (const s of [-1, 1]) { B.box(C.wood, 7, 11, len, s * 14, deck - 6, mid, { b: 0 }); B.box(C.iron, 2.4, 3, len, s * 8, deck + 7, mid, { b: 0 }); }
      for (let z = A + 6; z < Z; z += 15) B.box(C.woodL, 42, 3, 7.5, 0, deck + 4.4, z, { b: 0 });
      for (const s of [-1, 1]) { // knee braces carry the long span over the road
        const e = s * (half + 60); for (const x of [-13, 13]) { beam(B, C.wood, [x, deck - 58, e], [x, deck - 5, s * (half + 22)], 5); }
        B.box(C.wood, 4, 13, 2 * half + 150, s * 21, deck + 10, 0, { b: 0 }); B.box(C.woodL, 5, 3, 2 * half + 154, s * 21, deck + 22, 0, { b: 0 });
      }
      for (const s of [-1, 1]) board(B, 'COPPER NUGGET MINE', 150, 30, s * 23.6, deck + 1, 0, s * Math.PI / 2), B.box(C.woodD, 2, 34, 156, s * 22, deck - 1, 0);
      // tunnel portal
      const p = A - 4; B.box('#5c3b48', 52, 62, 8, 0, deck - 4, p - 3, { b: 0 }); for (const s of [-1, 1]) B.box(C.woodD, 10, 66, 16, s * 29, deck - 8, p); B.box(C.wood, 82, 11, 20, 0, deck + 56, p); B.box(C.woodL, 60, 5, 16, 0, deck + 67, p);
      // ore house at the other end: chute, hopper, tin roof
      B.at(0, 0, Z + 34, 0, 1, () => {
        for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(B, C.wood, [a * 38, 0, b * 34], [a * 34, deck, b * 30], 8);
        for (const s of [-1, 1]) { beam(B, C.woodL, [-37, 12, s * 34], [35, 100, s * 31], 4); beam(B, C.woodL, [37, 12, s * 34], [-35, 100, s * 31], 4); }
        for (let k = 0; k < 8; k++) B.box(k % 2 ? '#c08a62' : '#b57e58', 82, 8.6, 76, 0, deck + k * 8.4, 0, { b: 0 });
        B.box('#5c3b48', 36, 46, 3, 0, deck + 4, -38, { b: 0 }); for (const s of [-1, 1]) B.box(C.teal, 104, 4, 56, 0, deck + 74, s * 24, { rx: s * 0.42 });
        B.box(C.wood, 34, 5, 96, 0, 58, -56, { rx: 0.78 }); for (const s of [-1, 1]) B.box(C.woodL, 4, 12, 96, s * 17, 58, -56, { rx: 0.78 });
      });
    });
    // carts trundle from the tunnel to the ore house
    const cartG = proto((b) => { b.box('#8a6f7c', 26, 4, 30, 0, 6, 0); b.box(['#4f9d99', '#6dbdb3'], 30, 17, 36, 0, 9, 0); b.box('#e9c06a', 32, 3, 38, 0, 24, 0); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) b.cyl('#6d5563', 5, 5, 3, x * 11, 5, z * 11, { seg: 10, rz: Math.PI / 2 }); for (const [x, z, q] of [[-6, -8, 9], [6, -3, 10], [-3, 7, 9], [7, 10, 7]]) b.sph(q > 9 ? '#6fd0c4' : '#d98a5c', q, x, 26, z, 1, 0.8, 1); });
    const L = Z - A + 40, ca = Math.cos(f.a), sa = Math.sin(f.a);
    const carts = swarm(cartG, [0, 1, 2, 3, 4].map((k) => ({ x: 0, y: deck + 10, z: 0, u: k * 44 + (k > 2 ? L * 0.42 : 0), ry: -f.a })), (it, t, o) => { const z = A - 20 + ((it.u + t * 34) % L); o.x = f.x - sa * z; o.z = f.z + ca * z; o.y = it.y + Math.abs(Math.sin(t * 9 + it.u)) * 0.6; });
    anim.push(carts.update); scene.add(carts.mesh);
    // head-frame over the shaft
    const hf = by(443, -1, 190, () => {
      for (const s of [-1, 1]) { beam(B, C.wood, [s * 34, 0, -30], [s * 13, 168, -8], 9); beam(B, C.wood, [s * 34, 0, 30], [s * 13, 168, 8], 9); beam(B, C.woodD, [s * 16, 0, 118], [s * 10, 156, 8], 8); }
      for (const [y, w, d] of [[44, 58, 50], [92, 46, 34], [138, 36, 22]]) { for (const s of [-1, 1]) { B.box(C.woodL, w, 5, 5, 0, y, s * d * 0.5, { b: 0 }); B.box(C.woodL, 5, 5, d, s * w * 0.5, y, 0, { b: 0 }); } }
      for (const s of [-1, 1]) { beam(B, C.woodL, [-30, 6, s * 29], [24, 90, s * 17], 4); beam(B, C.woodL, [30, 6, s * 29], [-24, 90, s * 17], 4); }
      B.box(C.woodD, 48, 6, 44, 0, 168, 0); for (const s of [-1, 1]) B.box(C.wood, 6, 26, 10, s * 9, 174, 0); B.box(C.teal, 58, 4, 34, 0, 222, -15, { rx: -0.4 }); B.box(C.teal, 58, 4, 34, 0, 222, 15, { rx: 0.4 }); for (const s of [-1, 1]) B.box(C.woodD, 4, 50, 4, s * 24, 174, 0, { b: 0 });
      B.box(['#c08a62', '#d9a678'], 92, 50, 70, 0, 0, 150); B.box(C.teal, 104, 4, 46, 0, 58, 131, { rx: -0.42 }); B.box(C.teal, 104, 4, 46, 0, 58, 169, { rx: 0.42 }); windowAt(B, -22, 20, 185.5, 16, 16, C.cream); windowAt(B, 22, 20, 185.5, 16, 16, C.cream);
      for (const e of [-1, 1]) B.at(e * 46, 0, 150, e * Math.PI / 2, 1, () => { windowAt(B, -17, 20, 0.6, 14, 15, C.cream); B.box(C.cream, 21, 36, 2.4, 15, 0, 0.6); B.box(C.teal, 16, 33, 2.4, 15, 0, 1.6); for (let k = 1; k < 5; k++) B.box('#b57e58', 70, 1.2, 1, 0, k * 10, 0.2, { b: 0 }); });
      for (const s of [-1, 1]) beam(B, C.iron, [s * 1.5, 196, 14], [s * 1.5, 40, 128], 1.6);
    }, 1, 0.5);
    wheels.push({ x: hf.x, y: ctx.heightAt(hf.x, hf.z) + 196, z: hf.z, ry: -hf.a + 0.5 + Math.PI / 2, s: 1, ph: 0, sp: 1.1, kind: 0 });
    // ore heaps and copper-green crystals
    for (const [i, s, g, k] of [[398, -1, 80, 1.3], [404, -1, 118, 1], [436, 1, 84, 1.1], [372, -1, 92, 1]]) by(i, s, g, () => { boulders(B, mulberry(i), 1); for (let q = 0; q < 5; q++) B.cone(['#2f8f8b', '#a8efe0'], 7 - q * 0.6, 34 - q * 4, -34 + Math.cos(q * 2.4) * 11, 0, 26 + Math.sin(q * 2.4) * 11, { seg: 5, rz: -Math.cos(q * 2.4) * 0.4, rx: Math.sin(q * 2.4) * 0.4 }); }, k);
    for (const [i, s] of [[362, -1], [412, 1], [452, -1]]) by(i, s, 62, () => { lantern(B, 0, 0); crate(B, -24, -4, 1); crate(B, -22, -5, 0.75, 0.5, 20); barrel(B, 22, 0); });
    group(352, 1, 110, 4, 70, 77, (r, k) => (k ? agave(B, 1.1, r, k === 1) : boulders(B, r, 1.4)));
  }

  // ---------------------------------------------------------------- 6. the oasis on the inside of the long bend (606 - 742)
  function oasis() {
    const w = OASIS, r = mulberry(61), path = outline(oval(w[0], w[1], 190, 130, 62, 0.2, 0.3)), n = 54, P = Array.from({ length: n }, (_, j) => path.at((j / n) * path.L));
    const ring = [[46, 0.1, '#edb877'], [26, 4.5, '#f0c48c'], [8, 5, '#f8ddb0'], [-4, 1.6, '#e2b98a'], [-14, 0.8, '#b8c9a0']].map(([d, y, c]) => [d, y, rgb(c)]);
    sheet(B, ring.length, n, (k, j) => { const [x, z, a, b] = P[j], [d, y, c] = ring[k]; return [x + a * d, y, z + b * d, c]; }, true);
    const g = new THREE.ShapeGeometry(new THREE.Shape(P.map(([x, z, a, b]) => new THREE.Vector2(x - a * 5, -(z - b * 5))))).rotateX(-Math.PI / 2), pool = new THREE.Mesh(g, waterMaterial(look.water, { scale: 0.8, sparkle: 0.7 }));
    pool.position.y = 1.4; scene.add(pool);
    const shore = (u, d, fn, s = 1) => { const [x, z, a, b] = path.at(u * path.L); B.at(x + a * d, 0, z + b * d, Math.atan2(a, b) + Math.PI, s, fn); };
    B.lo = true; // seen across the bend or over the gorge
    // palms in clumps, each with one tall leader
    for (const [u, list] of [[0.08, [[190, 34], [140, -26], [104, 20]]], [0.36, [[164, -30], [120, 28]]], [0.62, [[204, 30], [150, -36], [116, 22], [84, -10]]], [0.86, [[150, 26], [98, -24]]]]) list.forEach(([h, lean], k) => shore(u + k * 0.028, 26 + (k % 2) * 26, () => palm(B, h, lean, r)));
    for (let k = 0; k < 16; k++) shore([0.02, 0.05, 0.3, 0.33, 0.4, 0.55, 0.58, 0.7, 0.73, 0.9, 0.93, 0.96, 0.2, 0.47, 0.8, 0.13][k], 2 + (k % 3) * 5, () => B.tuft(['#5f9f6c', '#c4dc8c'], 1.7 + r() * 0.6, 0, 0, 0, { cell: LEAF.reed, n: 3, h: 1.6 }));
    for (const [u, k] of [[0.16, 1.1], [0.5, 1.3], [0.78, 0.9]]) shore(u, 18, () => boulders(B, r, k));
    for (const [u, d] of [[0.1, -36], [0.12, -52], [0.6, -34], [0.63, -48], [0.88, -40]]) shore(u, d, () => { for (const [x, z, q] of [[0, 0, 11], [17, 7, 8], [-10, 14, 7]]) B.cyl(['#4f9f74', '#7cc58a'], q, q, 1, x, 1.8, z, { seg: 9 }); B.sph('#ffe9dc', 4, 0, 5, 0, 1, 0.7, 1); });
    B.lo = false;
    // striped travellers' tents
    const tent = (cols, s) => { for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, b = ((k + 1) / 12) * TAU, c = rgb(cols[k % 2]), d = mix(c, c, 0, 0.8), at = (q, y, t) => [Math.cos(t) * q, y, Math.sin(t) * q]; if (k === 2 || k === 3) { sheet(B, 3, 2, (i, j) => [...at([54, 38, 2][i], [46, 58, 92][i], j ? a : b), c]); continue; } sheet(B, 5, 2, (i, j) => [...at([46, 45, 54, 38, 2][i], [0, 44, 46, 58, 92][i], j ? a : b), i < 2 ? d : c]); } B.cyl('#7a4a4c', 30, 30, 40, 0, 0, 0, { seg: 10 }); B.cyl(C.woodD, 2, 1.6, 22, 0, 88, 0); B.cone(C.mustard, 5, 18, 0, 107, 0, { rz: -1.57, seg: 4, sq: 0.4 }); };
    const front = ctx.frame(716, half + 176); B.at(front.x, 0, front.z, 0.6, 1.1, () => tent(['#fdeccb', '#3f9f9b'])); const back = ctx.frame(733, half + 250); B.at(back.x, 0, back.z, -0.4, 0.9, () => tent(['#fdeccb', '#d9694a']));
    by(704, 1, 92, () => { for (const s of [-1, 1]) B.cyl(C.wood, 3.4, 3, 56, s * 34, 0, 0); board(B, 'OASIS', 76, 19, 0, 34, 1.8); B.box(C.woodD, 82, 23, 3, 0, 32, 0); barrel(B, 56, -4); barrel(B, 74, 4, 0.85); });
    group(664, 1, 74, 4, 60, 63, (q) => brittlebush(B, 0.9 + q() * 0.4)); group(640, -1, 120, 4, 80, 64, (q, k) => (k < 1 ? boulders(B, q, 1.5) : sagebrush(B, 1.2, q)));
    group(690, -1, 150, 4, 110, 65, (q, k) => saguaro(B, [150, 108, 78, 54][k], armsFor([150, 108, 78, 54][k], q, [3, 2, 1, 0][k]), q));
  }

  // ---------------------------------------------------------------- open country between the places: one composed group for each long view
  function between() {
    // after the first landing: a dry wash runs out between leaning rocks, with a fallen saguaro across it
    by(631, 1, 176, () => {
      for (const [x, z, s, ry, k] of [[0, 0, 2.7, 0.2, 1], [96, 34, 1.7, 0.5, 2], [-92, 22, 1.3, -0.1, 3]]) B.at(x, 0, z, ry, s, () => boulders(B, mulberry(610 + k), 1));
      B.at(-24, 0, 82, 0.35, 1, () => fallenSaguaro(B, 128, mulberry(4))); const r = mulberry(12);
      for (let k = 0; k < 20; k++) { const u = k / 19, x = lerp(-190, 170, u), z = 96 + 34 * Math.sin(u * 5) + (r() - 0.5) * 30; if (k % 3) B.at(x, 0, z, r() * 6, 1, () => boulder(B, 12 + r() * 9, 4, 10 + r() * 7, k, k)); else strawTuft(B, 0.9 + r() * 0.5, x, z); }
      for (const [x, z] of [[-140, 60], [58, 70], [142, 6]]) B.at(x, 0, z, 0, 1, () => sagebrush(B, 1.3, r));
    });
    // across from the oasis: a long low ledge with sage on its brow, tall cactus at its end
    brow(wall(702, 738, -1, 150, 150, 66, 91, { pillar: [90, 220] }), 210, 5); group(741, -1, 200, 3, 60, 92, (r, k) => saguaro(B, [146, 96, 58][k], armsFor([146, 96, 58][k], r, [3, 2, 0][k]), r), 90);
    group(708, -1, 96, 4, 40, 93, (r, k) => (k ? sagebrush(B, 0.9 + r() * 0.4, r) : boulders(B, r, 1.1)));
    // before the second ramp: dunes, and an arch the wind has left standing in them
    by(958, -1, 400, () => { B.at(0, 0, 0, 0, 1, () => rockArch(B, 104, 176, 5)); B.at(-250, 0, -60, 0, 1, () => dune(B, 560, 210, 58)); B.at(250, 0, -130, 0, 1, () => dune(B, 520, 230, 44)); for (const [x, z, s] of [[-122, 60, 1.5], [128, 48, 1.1]]) B.at(x, 0, z, 1, s, () => boulders(B, mulberry(77 + x), 1)); }, 1, toward(958, -1, 400, 936));
    group(944, -1, 130, 5, 70, 94, (r, k) => (k ? sagebrush(B, 1 + r() * 0.4, r) : agave(B, 1.4, r, true)));
  }

  // ---------------------------------------------------------------- 7. hoodoo garden round the hairpin (746 - 946)
  function hoodoos() {
    const clan = (i, side, off, list, seed, R = 80) => group(i, side, off, list.length, R, seed, (r, k) => hoodoo(B, list[k], 17 + list[k] * 0.13, seed * 10 + k), 48);
    clan(792, -1, 190, [240, 170, 200, 120, 84, 60], 71, 120); // the big family straight ahead at the hairpin
    clan(768, -1, 120, [150, 104, 70], 72, 60); clan(776, 1, 110, [96, 130, 58], 73, 60); clan(812, 1, 130, [176, 118, 84, 52], 74, 80);
    clan(828, -1, 130, [128, 84, 160, 60], 75, 80); clan(866, 1, 120, [140, 92, 66], 76, 60); clan(884, -1, 170, [210, 150, 104, 74, 56], 77, 100); clan(926, 1, 150, [150, 104, 70], 78, 70);
    for (const [i, s, g] of [[760, 1, 70], [800, 1, 66], [846, -1, 90], [874, -1, 74], [908, 1, 80], [936, -1, 90]]) by(i, s, g, () => boulders(B, mulberry(i), 1.1));
    for (const [i, s] of [[784, 1], [838, 1], [856, -1], [900, -1], [918, -1]]) group(i, s, 80, 4, 50, i, (r) => (r() < 0.6 ? sagebrush(B, 0.8 + r() * 0.5, r) : agave(B, 1, r, false)));
  }

  // ---------------------------------------------------------------- 9. the dig: drive through a dinosaur (1062 - 1120)
  function dig() {
    const cols = [C.boneD, C.bone], a0 = half + 62, spot = (i, lat, y) => { const f = ctx.frame(i, lat); return new THREE.Vector3(f.x, y, f.z); };
    // six pairs of ribs stand clear of the corner's arrow boards; each pair meets inside a big vertebra of the backbone
    const ribs = Array.from({ length: 6 }, (_, k) => ({ i: 1062 + k * 3.2, s: 1 - Math.abs(k - 2.4) * 0.035 })), crown = (s) => 214 * s;
    for (const { i, s } of ribs) by(i, 0, -half, () => {
      for (const e of [-1, 1]) {
        const P = []; for (let q = 0; q <= 14; q++) { const u = (q / 14) * Math.PI / 2, c = Math.pow(Math.cos(u), 0.74), h = Math.pow(Math.sin(u), 0.74); P.push([-15 * Math.sin(u * 2), -4 + (crown(s) + 4) * h, e * a0 * s * c]); }
        tube(B, P, (u) => 12.5 - 5 * Math.abs(u - 0.55) + 8 * Math.pow(Math.max(0, 1 - u * 7), 2), { seg: 9, cols, ref: [1, 0, 0], lift: 1.06 });
        B.lathe(['#ffe9c0', '#fbdca8'], [[32, -2], [24, 3], [16, 7], [9, 9]], 0, 0, e * a0 * s, { seg: 14 }); // sand blown up round the foot
      }
      B.lo = true; B.sph(cols, 19, 0, crown(s) + 1, 0, 0.95, 0.9, 1.15); for (const e of [-1, 1]) B.sph(cols, 13, 0, crown(s) - 1, e * 15, 0.9, 0.95, 1.2); B.lo = false;
    });
    // backbone: one curve from the tail tip on the sand, through every rib pair and down to the skull beyond the bend
    const head = [1112, half + 150], line = new THREE.CatmullRomCurve3([spot(1062, -(half + 236), 6), spot(1058, -(half + 160), 14), spot(1056.5, -(half + 84), 74), spot(1057.5, -(half - 10), 158), spot(1059, -62, 202), ...ribs.map(({ i, s }) => spot(i, 0, crown(s) + 5)),
      spot(1083, 24, 204), spot(1089, 112, 200), spot(1097, half + 62, 190), spot(1106, half + 162, 166), spot(head[0] + 1, head[1] + 84, 124), spot(head[0] + 1, head[1] + 80, 72)]), len = line.getLength(), n = Math.round(len / 27), t = new THREE.Vector3();
    B.lo = true; // many small bones, seen from below or far off
    const girth = (u) => lerp(0.42, 1.3, ease(0, 0.3, u)) - 0.42 * ease(0.62, 1, u);
    tube(B, line.getSpacedPoints(48).map((p) => [p.x, p.y, p.z]), (u) => 7.6 * girth(u), { seg: 7, cols: [C.boneD, C.boneD] });
    for (let k = 0; k <= n; k++) { const u = k / n, p = line.getPointAt(u); line.getTangentAt(u, t);
      B.at(p.x, p.y - ctx.heightAt(p.x, p.z), p.z, -Math.atan2(t.z, t.x), girth(u), () => { const rz = Math.asin(t.y); B.sph(cols, 11.5, 0, 0, 0, 0.55, 1, 1, { rz }); B.cone(cols, 6, 24, 0, 6, 0, { seg: 5, sq: 0.6, rz: rz + 0.45 }); for (const e of [-1, 1]) B.cone(cols, 4.6, 19, 0, 0, 0, { seg: 5, rx: e * 1.35 }); }); }
    B.lo = false;
    by(head[0], 1, head[1] - half, () => skull(B), 1.5, 0.6);
    // the scientists' camp, facing the racers as they come out of the ribs
    by(1111, -1, 130, () => { ridgeTent(B); B.at(-70, 0, 34, 0.3, 1, () => { crate(B, 0, 0, 1); crate(B, 1, -1, 0.7, 0.5, 20); }); B.at(-44, 0, -52, 0, 1, () => barrel(B, 0, 0)); }, 1.15, -0.75);
    by(1098, -1, 84, () => { placard(B, 'DIG SITE', 66, 16.5, 28); crate(B, -54, -6, 1, 0.2); crate(B, -80, -14, 1.1, 0.7); crate(B, -58, -8, 0.7, 0.8, 20); }, 1, toward(1098, -1, 84, 1066));
    group(1070, 1, 170, 3, 40, 91, (r) => boulders(B, r, 0.9)); group(1090, 1, 180, 4, 40, 92, (r) => sagebrush(B, 0.9, r));
  }

  // ---------------------------------------------------------------- 10. Last Chance ranch and the run back to town (1120 - 1330)
  function ranch() {
    const pump = (i, side, gap, s) => { const f = by(i, side, gap, () => {
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) beam(B, C.wood, [a * 24, 0, b * 24], [a * 5, 128, b * 5], 4.4);
      for (const [y, w] of [[30, 41], [64, 30], [96, 19]]) for (let q = 0; q < 4; q++) B.at(0, 0, 0, q * Math.PI / 2, 1, () => { B.box(C.woodL, w, 3, 3, 0, y, w / 2, { b: 0 }); beam(B, C.woodL, [-w / 2 - 4, y - 28, w / 2 + 4], [w / 2, y, w / 2], 2); });
      B.box(C.woodD, 20, 4, 20, 0, 126, 0); B.box(C.iron, 5, 8, 26, 0, 132, 2); B.box(C.wood, 2, 3, 40, 0, 135, -22, { b: 0 }); B.box(C.teal, 2, 24, 30, 0, 125, -48);
      B.lathe([C.iron, '#9a8296'], [[46, 0], [46, 20], [43, 20], [42, 15], [0, 15]], 66, 0, 26, { seg: 20 }); B.cyl('#8fe0d6', 42, 42, 1, 66, 15.4, 26, { seg: 20 });
    }, s); wheels.push({ x: f.x + Math.sin(-f.a + (side > 0 ? Math.PI : 0)) * 17 * s, y: ctx.heightAt(f.x, f.z) + 136 * s, z: f.z + Math.cos(-f.a + (side > 0 ? Math.PI : 0)) * 17 * s, ry: -f.a + (side > 0 ? Math.PI : 0), s, ph: 1, sp: 0.9, kind: 1 }); };
    pump(1206, -1, 190, 1.15);
    const rail = (P) => P.forEach(([x, z], k) => { B.cyl(C.wood, 3.4, 3, 30, x, 0, z, { seg: 7 }); const q = P[k + 1]; if (q) for (const y of [10, 21]) beam(B, C.woodL, [x, y, z], [q[0], y + (k % 2) * 1.5, q[1]], 3); });
    by(1186, -1, 170, () => { rail([[-150, 40], [-100, 46], [-50, 48], [0, 48], [50, 46], [96, 34], [110, -10], [104, -60], [60, -96], [6, -104], [-50, -104], [-104, -92], [-146, -50], [-150, 40]]);
      B.at(-20, 0, -40, 0, 1, () => { B.box(['#a8503c', '#c96a4e'], 110, 56, 70); for (let k = 0; k < 7; k++) B.box('#b7583f', 1.6, 56, 71, -47 + k * 15.6, 0, 0, { b: 0 }); B.box(C.cream, 38, 44, 3, 0, 0, 35); B.box('#a8503c', 32, 39, 3, 0, 0, 36.4); for (const s of [-1, 1]) beam(B, C.cream, [-s * 14, 3, 38.4], [s * 14, 36, 38.4], 2.6); for (const s of [-1, 1]) B.box(C.woodD, 124, 5, 50, 0, 62, s * 20, { rx: s * 0.5 }); B.box(['#c96a4e', '#c96a4e'], 108, 14, 40, 0, 54, 0, { b: 0 }); });
      for (const [x, z] of [[58, -10], [74, 14], [62, 6]]) B.cyl([C.straw, '#f2cf7a'], 13, 13, 22, x, 13, z, { rx: Math.PI / 2, seg: 12 }); });
    by(1159, -1, 88, () => { for (const s of [-1, 1]) { B.cyl(C.wood, 4, 3.6, 92, s * 58, 0, 0); } B.box(C.wood, 142, 7, 7, 0, 86, 0); for (const s of [-1, 1]) board(B, 'LAST CHANCE RANCH', 104, 24, 0, 58, s * 2.2, s > 0 ? 0 : Math.PI); B.box(C.woodD, 110, 28, 3, 0, 56, 0); for (const s of [-1, 1]) B.box(C.iron, 1.6, 6, 1.6, s * 40, 82, 0, { b: 0 }); }, 1, toward(1159, -1, 88, 1122));
    group(1140, 1, 206, 5, 100, 101, (r, k) => saguaro(B, [160, 116, 90, 64, 48][k], armsFor([160, 116, 90, 64, 48][k], r, [3, 2, 1, 0, 0][k]), r));
    wall(1232, 1262, 1, 110, 170, 128, 41); wall(1246, 1292, 1, 128, 220, 186, 42); group(1256, 1, 104, 3, 40, 102, (r) => boulders(B, r, 0.85), 82);
    group(1240, -1, 110, 5, 80, 103, (r, k) => (k === 0 ? agave(B, 1.5, r, true) : k < 3 ? pricklyPear(B, 1.2, r) : boulders(B, r, 0.9)));
    group(1312, 1, 90, 5, 70, 105, (r) => brittlebush(B, 0.9 + r() * 0.5));
  }

  // ---------------------------------------------------------------- the run home: a telegraph line and a stranded wagon (1210 - 1340)
  function homeward() {
    const poles = []; for (let i = 1222; i <= 1342; i += 15) { const f = ctx.frame(i, -(half + 186 + Math.sin(i) * 8)); poles.push([f.x, ctx.heightAt(f.x, f.z), f.z, f.a]); }
    poles.forEach(([x, y, z, a], k) => {
      B.at(x, 0, z, -a, 1, () => { const l = Math.sin(k * 2.3) * 0.045; B.cyl([C.woodD, C.wood], 4, 3, 142, 0, -3, 0, { seg: 7, rz: l }); for (const h of [122, 108]) { B.box(C.woodD, 4, 4, h > 110 ? 46 : 34, -l * h, h, 0, { b: 0 }); for (const s of [-1, 1]) B.cyl(C.tealL, 1.8, 1.4, 6, -l * h, h + 4, s * (h > 110 ? 20 : 14), { seg: 6 }); } });
      const q = poles[k + 1]; if (!q) return;
      for (const s of [-1, 1]) { const at = (p, u) => [p[0] - Math.sin(p[3]) * s * 20, p[1] + 129 - 20 * Math.sin(u * Math.PI), p[2] + Math.cos(p[3]) * s * 20]; let o = at([x, y, z, a], 0); for (let n = 1; n <= 5; n++) { const u = n / 5, A = at([x, y, z, a], u), Q = at(q, u), e = A.map((v, c) => lerp(v, Q[c], u)); B.at(0, -ctx.heightAt(0, 0), 0, 0, 1, () => beam(B, '#8a5f5c', o, e, 1.3)); o = e; } }
    });
    by(1284, -1, 104, () => wagon(B), 1.25, 0.5);
    by(1278, -1, 84, () => { barrel(B, 0, 0); B.cyl(C.wood, 8, 8, 20, 26, 8, 8, { rx: Math.PI / 2, seg: 12 }); crate(B, -24, 6, 0.9, 0.5); });
    group(1322, -1, 124, 4, 60, 106, (r, k) => (k ? pricklyPear(B, 1 + r() * 0.3, r) : boulders(B, r, 1.2)));
  }

  // ---------------------------------------------------------------- 5 and 8. the gorges under the glides
  /** Edge of the ground at sample i of a gorge: how far it is from the road edge, and how far the rock stands out in front of it. */
  function brink(z, i, side) { const L = holePoly(ctx, z, half + 130), p = L[side < 0 ? i - z.from : L.length - 1 - (i - z.from)], f = ctx.frame(i); return { gap: Math.hypot(p[0] - f.x, p[1] - f.z) - half, out: standOff(...p) }; }
  function gorges() {
    const F = new Builder({ chunk: 1e9 }), foam = { pos: [], uv: [], idx: [] }; // the walls are lit but cast no shadow: on their own narrow ledges it only shows as stripes
    ctx.glide.forEach((z, q) => {
      const D = 170, S = 190, r = mulberry(300 + q), sand = rgb('#f3c98f'), spring = q ? null : ctx.frame(SPRING, half + 130);
      // walk round the hole in the ground: down the left bank, across the landing, back up the right bank, across the take-off
      const hole = holePoly(ctx, z, half + 130), n = hole.length / 2, bank = (a) => a.filter((_, k) => k % 3 === 0 && k < n - 2).concat([a[n - 1]]), across = (a, b) => [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]);
      const L = bank(hole.slice(0, n)), R = bank(hole.slice(n)), path = outline([...L, ...across(L[L.length - 1], R[0]), ...R, ...across(R[R.length - 1], L[0])]);
      const blocks = pillars(path.L, r, [80, 270], 0.17), rows = cliffRows(S - D, S, { ledge: 8, batter: 0.03, soft: 5 }), T = rows[rows.length - 1].back, cols = [];
      blocks.forEach((c, j) => { // extra columns inside the long blocks, so the wall follows every turn of the edge
        cols.push(c); const e = blocks[j + 1] || { ...blocks[0], s: path.L }, m = Math.ceil((e.s - c.s) / 34);
        for (let k = 1; k < m; k++) cols.push({ s: lerp(c.s, e.s, k / m), tone: c.tone, crack: () => 1, out: (b) => lerp(c.out(b), e.out(b), k / m) });
      });
      for (const c of cols) {
        c.p = path.at(path.L - c.s); const [x, y] = c.p, worn = spring ? 1 - 0.9 * ease(110, 50, Math.hypot(x - spring.x, y - spring.z)) : 1;
        c.off = standOff(x, y); c.jut = (bed) => c.out(bed) * worn;
        c.up = lerp(0.2, 2 + (c.tone - 0.95) * 75, ease(half + 40, half + 90, ctx.near(x, y).d) * worn); // rim stones of different heights, flush with the ground where the road and the stream cross
      }
      const K = rows.length, at = (c, d, y, col) => [c.p[0] - c.p[2] * d, y, c.p[1] - c.p[3] * d, col];
      sheet(F, K + 3, cols.length, (k, j) => {
        const c = cols[j], w = rows[Math.min(k, K - 1)], d = c.off + c.jut(w.bed) * w.lobe + T - w.back, col = mix(w.c, w.c, 0, c.crack(w.bed) * c.tone);
        if (k < K) return at(c, d, w.y - S + (k > K - 3 ? c.up : 0), col);
        const u = [0.45, 0, 0][k - K]; return at(c, [lerp(-10, d, u), -10, -32][k - K], [c.up + 0.6, c.up * 0.5, -5][k - K], mix(col, sand, [0.7, 1, 1][k - K])); // a flat top running back into the sand
      }, true);
      // surf along the foot of the wall
      const base = foam.pos.length / 3; cols.forEach((c, j) => { const d = c.off + c.jut(rows[0].bed) + T; for (const [e, u] of [[-6, 0], [34, 1]]) { const v = at(c, d + e, -D + 1.2); foam.pos.push(v[0], v[1], v[2]); foam.uv.push(u, c.s); } const a = base + j * 2, b = base + ((j + 1) % cols.length) * 2; foam.idx.push(a, a + 1, b, b, a + 1, b + 1); });
      // stacks and boulders standing in the river
      for (let k = 0; k < 9; k++) { const f = ctx.frame(lerp(z.from + 14, z.to - 14, (k + r() * 0.6) / 9), (k % 2 ? 1 : -1) * (half * (0.45 + r() * 0.55))), h = 40 + r() * 62; B.at(f.x, -D - 6, f.z, r() * 6, 1, () => { if (k % 3 === 0) hoodoo(B, h + 20, 24, 400 + k + q * 20); else boulder(B, 70 + r() * 40, h * 0.6, 56 + r() * 30, k + q * 9, k); }); }
    });
    const walls = F.build(); walls.children.forEach((m) => { m.castShadow = false; }); scene.add(walls);
    const g = new THREE.BufferGeometry(), surf = shoreMaterial('#ffffff'); surf.side = THREE.DoubleSide;
    g.setAttribute('position', new THREE.Float32BufferAttribute(foam.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(foam.uv, 2)); g.setIndex(foam.idx); scene.add(new THREE.Mesh(g, surf));
  }

  // a spring on the rim of the first gorge: a short stream, then a long fall into the river
  function waterfall() {
    const { gap, out } = brink(ctx.glide[0], SPRING, 1), a = ctx.frame(SPRING).a, lip = gap - out; // lip: where the rock ends and the water starts to drop
    const line = [[gap + 220, 2], [gap + 120, 1.4], [gap + 20, 1.2], [lip - 5, 2.2], [lip - 12, -3], [lip - 18, -20], [lip - 25, -62], [lip - 33, -118], [lip - 43, -169]], W = [34, 28, 24, 24, 25, 26, 28, 31, 35], pos = [], uv = [], idx = [];
    let v = 0; line.forEach(([g, y], k) => { const f = ctx.frame(SPRING, half + g), e = line[k - 1]; if (e) v += Math.hypot(g - e[0], y - e[1]); for (const s of [-1, 1]) { pos.push(f.x + Math.cos(a) * W[k] * s, y + (k < 3 ? ctx.heightAt(f.x, f.z) : 0), f.z + Math.sin(a) * W[k] * s); uv.push(s * 64, v * 1.6); } if (k) idx.push(k * 2 - 2, k * 2, k * 2 - 1, k * 2 - 1, k * 2, k * 2 + 1); });
    const g = new THREE.BufferGeometry(), mat = waterMaterial({ deep: '#5cc3c6', light: '#c9f3ea', foam: '#ffffff' }, { space: 'uv', half: 64, flow: 260, scale: 1 }); mat.side = THREE.DoubleSide;
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); scene.add(new THREE.Mesh(g, mat));
    by(SPRING, 1, 0, () => {
      for (const [x, d, q, k] of [[0, 8, 40, 0], [-24, 16, 26, 0], [26, 18, 28, 0], [0, 8, 26, 1], [-22, 14, 15, 1], [21, 16, 16, 1], [6, 26, 12, 1]]) B.sph(k ? '#ffffff' : '#d9f6f0', q, x, -170 + k * 3, 43 + d - lip, 1, k ? 0.55 : 0.22, 0.75, { glow: true }); // churned foam
      B.at(0, 0, -gap, 0, 1, () => {
        for (const [x, d, k] of [[-46, -3, 0.8], [44, 5, 0.9], [-42, 119, 0.7], [40, 169, 0.9]]) B.at(x, 0, -d, x, k, () => boulders(B, mulberry(d + 131), 1));
        const r = mulberry(5); for (let k = 0; k < 16; k++) { const s = k % 2 ? 1 : -1; B.tuft(['#5f9f6c', '#c4dc8c'], 1.4 + r() * 0.6, s * (28 + r() * 16), 0, -(3 + k * 13), { cell: k % 3 ? LEAF.grass : LEAF.reed, n: 2, h: 1.5 }); }
        for (const [x, d, q] of [[-62, 37, 1], [60, 79, 1.2], [-58, 161, 1.1]]) B.puff(['#5f9f74', '#b8d890'], 20 * q, x, 10, -d, 1.3, 0.8, 1.2, { n: 12 });
        B.at(74, 0, -131, 2, 1, () => palm(B, 150, 30, r)); B.at(94, 0, -105, 0.6, 1, () => palm(B, 104, 22, r)); B.at(-78, 0, -101, 4, 1, () => palm(B, 122, -26, r));
      });
    });
  }

  // ---------------------------------------------------------------- mesas and buttes, near to far
  function backdrop() {
    mesa(B, ctx, 1240, 980, 330, 330, 51, { rz: 250, ry: 0.4, tower: 0.62 }); // the Mitten: seen from town, the glides and the ranch
    mesa(B, ctx, 560, 1240, 120, 250, 52, { rz: 90, tower: 0.6 }); mesa(B, ctx, 1900, 640, 150, 190, 53);
    mesa(B, ctx, 3420, 560, 230, 200, 54, { rz: 170, ry: 0.9 });
    mass(B, { heightAt: () => ctx.heightAt(1240, 980) }, oval(985, 1050, 58, 74, 55, 0.14), 268, { seed: 55, pillar: [40, 90], skirt: [120, 6], ledge: 5 }); // its thumb
    // tablelands on the skyline, each with a few buttes broken off in front of it: [x, z, radius, height, tower, turn]
    const far = [[2300, -1950, 900, 230, 0, 0.1], [1240, -1250, 150, 320, 0.62, 0], [1640, -1420, 260, 230, 0.5, 1], [4350, -1450, 340, 350, 0.5, 0.6], [4900, -1050, 180, 220, 0, 2],
      [6200, 500, 760, 260, 0, 1.4], [5450, 1350, 170, 320, 0.62, 0], [5150, 3150, 430, 240, 0, 2.2], [4800, 3850, 170, 340, 0.62, 1], [3150, 4950, 380, 310, 0.5, 0.3], [2550, 4850, 200, 200, 0, 1],
      [900, 5250, 860, 230, 0, 3.1], [-560, 4000, 190, 330, 0.62, 0], [-1050, 3450, 360, 230, 0, 0.9], [-2550, 1900, 780, 250, 0, 1.6], [-1950, 850, 190, 330, 0.62, 0], [-1900, 2500, 150, 210, 0, 1], [-1450, -620, 340, 320, 0.5, 0.8], [-950, -980, 180, 200, 0, 0]];
    const F = new Builder({ chunk: 1e9 }); // far away: one big mesh is cheaper than many small ones
    far.forEach(([x, z, R, H, tower, ry], k) => farMesa(F, ctx, x, z, R, H, 60 + k, ry, tower));
    const back = F.build(); back.children.forEach((m) => { m.castShadow = false; }); scene.add(back);
    // friendly vultures over the gorge and the flats
    birds(anim, scene, [{ x: 3420, z: 480, R: 190, y: 250, n: 3 }, { x: 1300, z: 1300, R: 260, y: 370, n: 3 }], { body: '#fff0e6', tip: '#8a4a4c' });
    // turning wheels: the mine's cable wheel and the windpump rotor
    const cable = proto((b) => { b.tor('#6d5563', 22, 2.6, 0, 0, 0, { seg: 24 }); b.cyl('#6d5563', 4, 4, 8, 0, 0, -4, { rx: Math.PI / 2 }); for (let k = 0; k < 6; k++) b.box(C.mustard, 2.4, 21, 2.4, 0, 0, 0, { rz: (k * TAU) / 6, b: 0 }); });
    const rotor = proto((b) => { for (let k = 0; k < 14; k++) b.box(k % 7 ? '#fdeccb' : '#3f9f9b', 9.4, 32, 1.4, -Math.sin((k * TAU) / 14) * 12, Math.cos((k * TAU) / 14) * 12, 0, { rz: (k * TAU) / 14, b: 0 }); b.tor('#6d5563', 34, 1.2, 0, 0, 0.8, { seg: 28 }); b.sph('#d9694a', 6, 0, 0, 2, 1, 1, 0.7); });
    [cable, rotor].forEach((g, kind) => { const w = swarm(g, wheels.filter((q) => q.kind === kind), (it, t, o) => { o.rz = t * it.sp + it.ph; }); anim.push(w.update); scene.add(w.mesh); });
    // tumbleweeds bowling along the verge in the open stretches
    const weed = proto((b) => { const r = mulberry(8); for (let k = 0; k < 9; k++) b.tor(k % 2 ? '#c99a5c' : '#e6c184', 15 - (k % 3) * 2.6, 0.9, 0, 0, 0, { rx: r() * 3, ry: r() * 3, rz: r() * 3, seg: 12 }); });
    const runs = [[100, 200, 1], [600, 740, -1], [830, 940, 1], [1120, 1320, 1]], tw = [0, 1, 2, 3, 4, 5].map((k) => ({ x: 0, y: 0, z: 0, run: runs[k % 4], u: k * 0.37, lat: half + 124 + k * 3, s: 1 + (k % 3) * 0.25, ph: k * 1.7 }));
    const ws = swarm(weed, tw, (it, t, o) => { const [a, b, side] = it.run, u = (it.u + (t * 7) / (b - a)) % 1, f = ctx.frame(lerp(a, b, u), side * it.lat), s = it.s * Math.min(1, u * 14, (1 - u) * 14); o.x = f.x; o.z = f.z; o.s = Math.max(0.001, s); o.y = 14 * s + Math.abs(Math.sin(t * 2.3 + it.ph)) * 10 * s; o.ry = -f.a; o.rz = -t * 3.2 + it.ph; });
    anim.push(ws.update); scene.add(ws.mesh);
  }

  // ---------------------------------------------------------------- grasses and pebbles in loose clumps by the kerb, with bare sand between
  function kerbside() {
    const r = mulberry(17);
    for (let i = 24; i < N - 30; i += 12 + r() * 26) for (const side of [-1, 1]) {
      if (r() < 0.4 || ctx.inZone(i, 'glide', 12)) continue;
      const n = 3 + Math.floor(r() * 4), off = 30 + r() * 46;
      for (let k = 0; k < n; k++) { const f = ctx.frame(i + (r() - 0.5) * 6, side * (half + off + (r() - 0.5) * 34)); if (free(f.x, f.z, 24)) B.at(f.x, 0, f.z, r() * 6, 1, () => (k < n - 1 || r() < 0.5 ? strawTuft(B, 0.8 + r() * 0.5) : boulder(B, 14 + r() * 8, 8, 12, k, k))); }
    }
  }
}

/** Covered wagon with one wheel off, facing +x. */
function wagon(B) {
  const wheel = (x, y, z, rx = 0, rz = 0) => B.at(x, y, z, 0, 1, () => { B.tor(C.wood, 15, 1.8, 0, 0, 0, { seg: 18, rx, rz }); B.cyl(C.iron, 3, 3, 6, 0, 0, -3, { seg: 8, rx: Math.PI / 2 + rx }); for (let k = 0; k < 4; k++) B.box(C.woodL, 28, 2, 2, 0, -1, 0, { rz: (k * Math.PI) / 4, b: 0 }); });
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) B.box(k % 2 ? '#3f8f8c' : C.teal, 92, 6.6, 3, 0, 17 + k * 6.8, s * 21 + s * k * 1.2, { b: 0.6 });
  B.box(C.woodD, 88, 4, 40, 0, 15, 0); for (const s of [-1, 1]) B.box(C.teal, 3, 20, 44, s * 45, 17, 0);
  sheet(B, 9, 13, (k, j) => { const a = (k / 8) * Math.PI, x = lerp(50, -50, j / 12), hoop = 1 - 0.07 * Math.abs(Math.sin((j / 12) * Math.PI * 4 + Math.PI / 2)), h = 1 + 0.12 * Math.pow(Math.abs(x) / 50, 2); return [x, 34 + Math.sin(a) * 38 * hoop * h, -Math.cos(a) * 25 * hoop, rgb(k === 0 || k === 8 ? '#e9c79a' : '#fff0d2')]; });
  B.cyl('#7a4a4c', 21, 21, 84, -42, 36, 0, { rz: -Math.PI / 2, seg: 14 }); // dark inside
  wheel(-28, 15, 27); wheel(-28, 15, -27); wheel(30, 14, -27); beam(B, C.wood, [30, 0, 24], [30, 16, 24], 6); B.box(C.wood, 4, 4, 58, 30, 13, 0, { b: 0 }); B.at(52, 0, 44, 0.4, 1, () => wheel(0, 14, 0, 0.35)); beam(B, C.wood, [46, 14, 0], [104, 3, 0], 4);
}
/** Triceratops skull resting on the sand, facing +z. */
function skull(B) {
  const c = [C.boneD, C.bone], dark = '#7a4a52';
  B.at(0, 26, 0, 0, 1, () => {
    B.sph(c, 24, 0, 6, 6, 1, 0.95, 1.25); B.sph(c, 17, 0, 0, 34, 0.86, 0.86, 1.2); B.cone(c, 11, 26, 0, 2, 44, { rx: 1.95, seg: 10 }); // brow, muzzle, beak
    B.lo = true;
    for (const s of [-1, 1]) {
      B.sph(dark, 7.6, s * 18.6, 9, 20, 0.5, 1, 1); B.tor(c, 8.4, 2.4, s * 20, 9, 20, { ry: Math.PI / 2 - s * 0.25, seg: 14 }); B.sph(dark, 3, s * 9, 6, 50, 0.6, 1, 1.3); // eye socket and nostril
      B.sph(c, 10, s * 19, -7, 14, 0.7, 0.9, 1.2); // cheek
      tube(B, bend([[s * 11, 20, 14], [s * 17, 34, 24], [s * 24, 46, 42], [s * 27, 62, 62]], 7), (u) => 6.4 * (1 - u * 0.96), { seg: 8, cols: ['#e6cba2', '#fffaf0'], ref: [s, 0, 0.4] });
    }
    B.lo = false;
    B.cone(['#e6cba2', '#fffaf0'], 6, 20, 0, 12, 44, { rx: 0.5, seg: 9 }); // nose horn
    B.box(c, 24, 8, 50, 0, -26, 20, { b: 4 }); // jaw
    // frill: a scalloped shield standing up behind the brow
    const shield = (R, z, c0, c1, flip) => sheet(B, R.length, 31, (k, j) => { const u = j / 30, a = Math.PI * lerp(-0.16, 1.16, flip ? 1 - u : u), w = k > 1 ? 1 + 0.08 * Math.abs(Math.sin(u * 15 * Math.PI / 1.5)) : 1; return [Math.cos(a) * R[k] * w * 1.1, 6 + Math.sin(a) * R[k] * w, z[k], mix(rgb(c0), rgb(c1), k / (R.length - 1), 1.1)]; });
    shield([14, 34, 52, 60, 57], [10, -4, -14, -21, -27], '#e6c9a2', C.bone, true); shield([57, 0], [-27, -8], C.boneD, C.boneD, true);
    for (const s of [-1, 1]) B.sph('#d3a988', 11, s * 27, 32, -5.5, 0.8, 1.3, 0.42, { rx: -0.4, rz: -s * 0.6 }); // the two hollows in the frill
  });
}
