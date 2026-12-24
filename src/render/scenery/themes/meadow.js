// Sunny Meadow: a lap through early-summer farm country. The lap is a string of places, each with one landmark that sits
// where the road points before it bends away:
//   village (30-185) church and cottages    orchard (186-262) blossom rows      gorge (263-374) waterfalls under the glide
//   farm (375-490) red barn, wheat          poppies (490-650) windmill hill     creek (650-850) stone bridge, willows
//   hay meadow (850-945) the old oak        sunflowers (945-1045) scarecrow     wood (1046-1140), balloon green (1141-1262)
import * as THREE from 'three';
import { Builder, LEAF, tex, paint, proto, swarm, mulberry } from '../kit.js';
import { shoreMaterial, waterMaterial } from '../shade.js';
import { noiseAt } from '../terrain.js';
import { holePoly } from '../zones.js';
import { rock } from '../props.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ palette ([shade, light] pairs)
const C = {
  oak: ['#3f8f50', '#a2d65a'], lime: ['#5aa045', '#c4e46a'], deep: ['#347f55', '#7fc560'], hedge: ['#3c8a4c', '#93cb58'],
  blossom: ['#f68fb2', '#ffeaf0'], white: ['#f3bccb', '#fff8f6'], willow: ['#5f9f45', '#cfe57c'],
  grass: ['#5fa648', '#b9e06c'], tall: ['#7fae48', '#dfe48a'], wheat: ['#cf9b46', '#ffe08a'], reed: ['#5c9a52', '#c9d67e'], fern: ['#3f8d50', '#9fd568'],
  bark: ['#8a6350', '#b58a66'], birch: ['#d9cfc6', '#fffaf0'], wood: ['#a0714e', '#c99566'], pale: ['#c7a274', '#e9cda0'],
  plaster: ['#ecd9bd', '#fff8e6'], stone: ['#b3a596', '#e0d6c4'], stoneD: ['#94887f', '#c0b4a4'], rock: ['#a58c78', '#e6d3b2'],
  thatch: ['#cc9f58', '#f6dd9f'], tile: ['#c25a41', '#ec8a64'], slate: ['#7d86a0', '#aab4c8'], red: ['#c23f36', '#ec6350'], cream: ['#f0dfc2', '#fffaec'],
  poppy: ['#e8402f', '#ff6b50'], yolk: '#ffcf4a', dark: '#5a3f3e', glass: ['#6fa9c4', '#c9ecf2'],
};

// ------------------------------------------------------------------ land: soft round hills, drawn with a compass rather than with noise
const HILLS = [[1750, 800, 430, 175], [-1750, 3000, 700, 90], [900, 1500, 620, 60], [5200, 1500, 700, 110], [3300, -1100, 800, 90], [600, -1250, 700, 80], [2700, 3700, 700, 70]]; // x, z, radius, extra height; the first carries the windmill
const shape = (n, n2, d, x, z) => {
  let h = 62 + 34 * Math.sin(x / 430 + 0.6) * Math.sin(z / 510 + 1.9) + 20 * Math.sin((x - z) / 610 + 0.4) + 12 * Math.sin((x * 0.6 + z) / 290);
  for (const [hx, hz, r, up] of HILLS) h += up * ss(r, r * 0.16, Math.hypot(x - hx, z - hz));
  return h + ss(1000, 2700, d) * (150 + 70 * Math.sin(x / 700 + z / 900) + 40 * Math.sin(x / 390 - z / 520 + 1));
};

export const look = {
  theme: { road: '#a8a0ac', roadLine: '#fff9ec', curbA: '#e9604b', curbB: '#fff6e4' },
  trim: { a: '#e8604c', b: '#fff6e4', c: '#f7c948', post: '#fff6e4', ink: '#5a3a3c' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#fffbe0', tint2: '#ffffff', n: 500, size: 4, fall: 7, sway: 34 }, // dandelion fluff
  sky: { top: '#3f97ec', mid: '#8ccdf6', bot: '#e4f4ee', glow: '#fff3c4', wisps: 0.5 },
  fog: ['#d3ebe6', 1200, 5000], hemi: ['#eaf4ff', '#b0cc84', 1.2], sunCol: '#fff0cc', sunK: 2.1, shade: '#938fc0', rim: '#fff3c8',
  ground: { a: '#86c25a', b: '#9ccf63', c: '#72b257', detail: 'grass', tile: 250, k: 0.42 },
  verge: '#d9c58c', // trodden edge along the kerb
  water: { deep: '#3fb0cf', light: '#a5ecec', foam: '#ffffff' },
  pit: { own: true, top: '#7dbb58', mid: '#dfb898', low: '#c39c8c' },
  bank: '#86c25a', bankTop: '#e4d3a0',
  clouds: { n: 22, lit: '#ffffff', under: '#bccbec', y: [0.012, 0.3], size: 0.85, hazeK: 0.12 },
  horizon: [
    { R: 5600, top: '#b4d6ea', h: (a, n) => 190 + 330 * n(17, 1) ** 1.5 + 90 * n(41, 2) },
    { R: 5200, top: '#a4d3cf', h: (a, n) => 170 + 250 * n(23, 3) ** 1.4 + 30 * n(61, 4) },
    { R: 4800, top: '#98cfa0', h: (a, n) => 130 + 170 * n(29, 5) ** 1.3 + 16 * n(90, 6) },
  ],
  terrain: { start: 430, ramp: 560, step: 70, shape, tint: (h, slope) => (slope > 0.05 ? '#f1f6e2' : '#ffffff') },
};

// ------------------------------------------------------------------ shapes the kit does not have
/** Profile [[x, y], ...] (anticlockwise) pushed out to `depth` along z: gables, roofs, arches. Bends under ~37 degrees are shaded round. */
function slab(B, col, pts, depth, x = 0, y = 0, z = 0, o) {
  const p = [], n = [], i = [], D = depth / 2, N = pts.length;
  const E = pts.map((a, k) => { const b = pts[(k + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dy / L, -dx / L]; });
  const soft = (a, b) => (a[0] * b[0] + a[1] * b[1] > 0.8 ? [a[0] + b[0], a[1] + b[1]] : a);
  pts.forEach((a, k) => {
    const b = pts[(k + 1) % N], n0 = soft(E[k], E[(k + N - 1) % N]), n1 = soft(E[k], E[(k + 1) % N]), s = p.length / 3;
    p.push(a[0], a[1], D, b[0], b[1], D, a[0], a[1], -D, b[0], b[1], -D); n.push(n0[0], n0[1], 0, n1[0], n1[1], 0, n0[0], n0[1], 0, n1[0], n1[1], 0);
    i.push(s, s + 2, s + 1, s + 2, s + 3, s + 1);
  });
  const T = THREE.ShapeUtils.triangulateShape(pts.map(([a, b]) => new THREE.Vector2(a, b)), []);
  for (const q of [1, -1]) { const s = p.length / 3; for (const a of pts) { p.push(a[0], a[1], D * q); n.push(0, 0, q); } for (const t of T) q > 0 ? i.push(s + t[0], s + t[1], s + t[2]) : i.push(s + t[0], s + t[2], s + t[1]); }
  const Y = pts.map((a) => a[1]);
  B._prim({ p, n, i, y0: Math.min(...Y), y1: Math.max(...Y) }, col, x, y, z, 1, 1, 1, o);
}
/**
 * House body plus roof, ridge along local x, front towards +z. prof(u) gives the roof height above the eaves for u 0 (eave) .. 1 (ridge).
 * over = eaves, th = roof thickness, lines = tile courses.
 */
function house(B, { w, d, h, rise, wall, roof, prof = (u) => u, over = 9, th = 5, seg = 5, lines = 0, end = 8 }) {
  const q = d / 2, y = (z) => h + rise * prof(1 - Math.abs(z) / q), zs = []; for (let k = -seg; k <= seg; k++) zs.push((k / seg) * q);
  slab(B, wall, [[-q, 0], [q, 0], ...zs.slice().reverse().map((z) => [z, y(z) - 1])], w, 0, 0, 0, { ry: Math.PI / 2 });
  const drop = (rise * (prof(0.04) - prof(0)) / 0.04) * (over / q), top = zs.map((z) => [z, y(z)]);
  const line = [[-q - over, h - drop], ...top, [q + over, h - drop]];
  slab(B, roof, [...line, ...line.slice().reverse().map(([a, b]) => [a, b + th])], w + end * 2, 0, 0, 0, { ry: Math.PI / 2 });
  const [c0] = Array.isArray(roof) ? roof : [roof];
  for (let k = 0; k < lines; k++) for (const s of [-1, 1]) { // courses of tiles
    const u = (k + 0.6) / lines, a = u * q, sl = (y(a + 1) - y(a - 1)) / 2;
    B.box(c0, w + end * 2 - 1, 1.5, 2.2, 0, y(a) + th - 0.6, s * a, { rx: -s * Math.atan(sl), b: 0 });
  }
}
/** Flower head seen from above: n rounded petals round the +y axis, dished by `dish`, both faces drawn. */
const HEADS = {};
function petals(B, col, n, R, x, y, z, dish = 0.2, o) {
  const g = (HEADS[`${n}|${dish}`] ||= (() => {
    const p = [0, 0, 0], q = [0, 1, 0], i = [], K = n * 4;
    for (let k = 0; k < K; k++) { const a = (k / K) * TAU, e = [0.42, 0.93, 1, 0.93][k % 4]; p.push(Math.cos(a) * e, e * dish, Math.sin(a) * e); q.push(Math.cos(a) * -dish, 1, Math.sin(a) * -dish); }
    for (let k = 0; k < K; k++) { const a = 1 + k, b = 1 + ((k + 1) % K); i.push(0, b, a, 0, a, b); }
    return { p, n: q, i, y0: 0, y1: dish };
  })());
  B._prim(g, col, x, y, z, R, R, R, o);
}
/** Window with frame, bars and sill on a wall facing +z. */
function win(B, x, y, z, w = 15, h = 18, { frame = '#fffaf0', shut, box } = {}) {
  B.box(frame, w + 4, h + 4, 2.4, x, y - 2, z); B.box(C.glass, w, h, 1.4, x, y, z + 1);
  B.box(frame, 1.5, h, 1.2, x, y, z + 1.6, { b: 0 }); B.box(frame, w, 1.5, 1.2, x, y + h * 0.55, z + 1.6, { b: 0 });
  B.box(frame, w + 8, 2.4, 5, x, y - 3.4, z + 1.4);
  if (shut) for (const s of [-1, 1]) B.box(shut, w * 0.46, h + 3, 1.8, x + s * (w * 0.74 + 3), y - 1.5, z + 0.6);
  if (box) { B.box(C.wood, w + 6, 5, 6, x, y - 8, z + 4); B.puff(box, 5, x - w * 0.25, y - 1.5, z + 5, 1.5, 0.8, 0.8, { cell: LEAF.blossom, n: 7, size: 0.8 }); B.puff(box, 5, x + w * 0.28, y - 1.5, z + 5, 1.4, 0.8, 0.8, { cell: LEAF.blossom, n: 7, size: 0.8 }); }
}
function door(B, x, z, col, w = 19, h = 36, y = 0) {
  B.box('#fffaf0', w + 6, h + 4, 2.6, x, y, z); slab(B, col, [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.72], [w * 0.34, h * 0.92], [0, h], [-w * 0.34, h * 0.92], [-w / 2, h * 0.72]], 3, x, y, z + 1.2);
  B.sph(C.yolk, 1.5, x + w * 0.3, y + h * 0.42, z + 3.4); B.box(C.stone, w + 12, 3.4, 10, x, y - 0.6, z + 5);
}
function chimney(B, x, y, z, h = 34, col = C.stone) { B.box(col, 15, h, 13, x, y, z); B.box(C.stoneD, 19, 4, 17, x, y + h - 3, z); for (const s of [-1, 1]) B.cyl(C.tile, 2.6, 2, 7, x + s * 3.6, y + h, z, { seg: 8 }); }

// ------------------------------------------------------------------ plants
const LEAFY = { size: 0.46 };
/** Leaf mass like B.puff, but round a much lighter core: a wood is mostly crowns, and nobody sees their insides. o.heart: size of the core. */
function crown(B, col, r, x, y, z, sx, sy, sz, o = LEAFY) {
  const k = (o.heart ?? 0.8) * r, c = o.coreCol ? [o.coreCol, o.coreCol] : col; B.lathe(c, [[0, -k * sy], [k * 0.78, -k * 0.62 * sy], [k, 0], [k * 0.72, k * 0.68 * sy], [0, k * sy]], x, y, z, { sx, sz, seg: B.lo ? 5 : 7 });
  B.puff(col, r, x, y, z, sx, sy, sz, { ...o, core: false });
}
/** Trunk that narrows to a thin point well above h, inside the leaves. */
function trunk(B, col, s, h = 58, r = 1) { B.lathe(col, B.lo ? [[10 * r * s, -3], [5.6 * r * s, h * 0.45 * s], [2 * r * s, h * 1.35 * s]] : [[13 * r * s, -3], [7.6 * r * s, 7 * s], [5.8 * r * s, h * 0.45 * s], [4.6 * r * s, h * 0.9 * s], [1.6 * r * s, h * 1.4 * s]], 0, 0, 0, { seg: B.lo ? 5 : 9 }); }
/** Loose leaves round the place where a trunk goes up into the crown, so it never ends in a hard line. */
const collar = (B, col, r, x, y) => B.puff(col, r, x, y, 0, 1.1, 0.7, 1.1, { size: 0.62, n: 9, core: false });
/** Broad garden tree: one big crown, two shoulders, one tuft on top, never quite symmetrical. */
function tree(B, col, s = 1, o = LEAFY) {
  trunk(B, C.bark, s);
  crown(B, col, 40 * s, 0, 80 * s, 0, 1.12, 0.84, 1.08, o); crown(B, col, 27 * s, 30 * s, 66 * s, 8 * s, 1.08, 0.8, 1, o);
  if (!B.lo) { crown(B, col, 24 * s, -29 * s, 71 * s, -6 * s, 1.05, 0.82, 1, o); collar(B, col, 17 * s, 0, 56 * s); }
  crown(B, col, 25 * s, 6 * s, 108 * s, 2 * s, 1.1, 0.8, 1.05, o);
}
function poplar(B, col, s = 1) { trunk(B, C.bark, s * 0.7, 40); [[24, 46, 0.8, 1.25], [23, 78, 0.78, 1.35], [18, 112, 0.74, 1.4], [11, 142, 0.7, 1.7]].forEach(([q, y, w, h], k) => crown(B, col, q * s, (k % 2 ? 2 : -2) * s, y * s, 0, w, h, w, { size: 0.44, n: 26 - k * 4 })); }
function birch(B, col, s = 1, lean = 0) {
  const at = (y, x = 0) => (x - Math.sin(lean) * y) * s, wide = (y) => (y < 8 ? 8 - y * 0.35 : 5.2 - y * 0.036) * s; // trunk and crown lean together
  B.lathe(C.birch, [-3, 8, 48, 88, 126].map((y) => [wide(y), y * s]), 0, 0, 0, { seg: 8, rz: lean });
  for (const y of [17, 31, 38, 52]) B.lathe('#7d6b66', [[wide(y) * 1.05, y * s], [wide(y) * 1.05, (y + 2.2) * s]], 0, 0, 0, { seg: 8, rz: lean });
  crown(B, col, 30 * s, at(80, 4), 80 * s, 0, 1.08, 0.84, 1.05, LEAFY); crown(B, col, 24 * s, at(106, -8), 105 * s, 5 * s, 1, 0.9, 1, LEAFY); crown(B, col, 17 * s, at(130), 128 * s, 0, 0.95, 1.05, 0.95, LEAFY);
  collar(B, col, 17 * s, at(60, 1), 60 * s);
}
function willow(B, r, s = 1) {
  B.lathe(C.bark, [[19 * s, -3], [12 * s, 8 * s], [9 * s, 34 * s], [11 * s, 60 * s], [16 * s, 74 * s]], 0, 0, 0, { rz: 0.06 });
  crown(B, C.willow, 46 * s, 0, 96 * s, 0, 1.25, 0.72, 1.2, LEAFY); crown(B, C.willow, 28 * s, 12 * s, 122 * s, 4 * s, 1.2, 0.7, 1.1, LEAFY);
  for (let k = 0; k < 11; k++) { const a = k * 0.571; B.puff(C.willow, (15 + r() * 6) * s, Math.cos(a) * 50 * s, (92 + r() * 14) * s, Math.sin(a) * 48 * s, 1.1, 0.9, 1.1, { size: 0.6, n: 8, core: false }); } // leafy shoulders over the tops of the twigs
  for (let k = 0; k < 42; k++) { // hanging twigs: each starts under the curved skin of the crown, those near the middle higher up, and ends where it likes
    const a = k * 2.4 + r() * 0.3, u = 0.4 + 0.5 * Math.sqrt((k + 0.5) / 42), y = 92 + 18 * Math.sqrt(1 - u * u) - r() * 12, L = y - 18 - r() * r() * 50;
    B.card([C.willow[1], '#8fbe52'], (24 + r() * 14) * s, -L * s, Math.cos(a) * 58 * u * s, y * s, Math.sin(a) * 56 * u * s, { cell: LEAF.grass, ry: Math.PI / 2 - a + (r() - 0.5) * 0.7, sway: 0.4 });
  }
}
/** Low rounded shrub. */
function shrub(B, col, s = 1, o = LEAFY) { crown(B, col, 17 * s, 0, 9 * s, 0, 1.25, 0.82, 1.1, o); crown(B, col, 11 * s, 17 * s, 6 * s, 5 * s, 1.1, 0.85, 1, o); }
/** Little flowers standing in the grass: small upright clusters, lit like the ground, with green between them. */
function carpet(B, col, R, n = 7) {
  for (let k = 0; k < n; k++) { const a = k * 2.4 + B.rnd(), q = R * Math.sqrt((k + 0.4) / n), w = 11 + B.rnd() * 9; B.card(col, w, w * 0.92, Math.cos(a) * q, 1 + B.rnd() * 5, Math.sin(a) * q, { cell: LEAF.blossom, ry: B.rnd() * 3 - 1.5, sway: 0.5 }); if (k % 2) B.tuft(C.grass, 0.6, Math.cos(a) * q * 0.8, 0, Math.sin(a) * q * 0.8); }
}
function bloom(B, col, eye, n, R, h, lean, dish) { // one flower on a stem
  const x = -Math.sin(lean) * h; B.cyl('#6faa4c', 0.9, 0.7, h, 0, 0, 0, { seg: 4, rz: lean }); petals(B, col, n, R, x, h, 0, dish, { rz: lean * 1.6, rx: 0.3 }); B.sph(eye, R * 0.24, x, h + R * 0.1, 0, 1, 0.6, 1);
}
const poppy = (B, lean = 0) => bloom(B, C.poppy, '#8f3b38', 5, 8.4, 18, lean, 0.34);
const daisy = (B, lean = 0) => bloom(B, '#fffdf4', C.yolk, 8, 5.6, 15, lean, 0.12);
const buttercup = (B, lean = 0) => bloom(B, ['#f5b32e', '#ffe05a'], '#f0a92c', 5, 4.8, 14, lean, 0.4);
function sunflower(B, r, s = 1, near = true) {
  const h = 40 * s; B.cyl(['#5b9a46', '#7db955'], 1.7 * s, 1.4 * s, h, 0, 0, 0, { seg: 5 });
  if (near) for (const y of [0.36, 0.6]) B.frond(C.lime, 18 * s, 0, h * y, 0, { ry: r() * 6, rise: 0.6, droop: 1.1, wide: 0.9, cell: LEAF.broad, segs: 1 });
  B.at(0, h, 1.5 * s, (r() - 0.5) * 0.4, 1, () => { petals(B, ['#f7a92a', '#ffd23e'], 11, 13 * s, 0, 0, 0, 0.14, { rx: 1.2 }); if (near) petals(B, '#ffde58', 11, 10.5 * s, 0, 0.3 * s, 1 * s, 0.14, { rx: 1.2, ry: 0.28 }); B.cyl(['#74482f', '#9a6843'], 5.6 * s, 4.6 * s, 2.4 * s, 0, 0.5 * s, 1.4 * s, { seg: 9, rx: 1.2 }); }); // the head looks along +z, tipped a little to the sky
}
function foxglove(B, r, s = 1, col = ['#c86fc0', '#f3b9e4']) { B.cyl('#6faa4c', 1.1 * s, 0.6 * s, 40 * s, 0, 0, 0, { seg: 4 }); B.tuft(C.fern, 0.8 * s, 0, 0, 0, { n: 2, cell: LEAF.fern }); for (let k = 0; k < 9; k++) { const a = r() * TAU, y = (17 + k * 2.7) * s, q = (3.8 - k * 0.27) * s; B.cone(col, q, q * 1.7, Math.cos(a) * 1.5 * s + Math.cos(a) * q, y - q, Math.sin(a) * 1.5 * s + Math.sin(a) * q, { seg: 6 }); } }
function toadstool(B, s = 1) { B.lathe(['#e8d8c4', '#fff6ea'], [[7 * s, -1], [5 * s, 8 * s], [4.4 * s, 18 * s]], 0, 0, 0, { seg: 9 }); B.lathe(C.red, [[5 * s, 17 * s], [18 * s, 14.5 * s], [19.5 * s, 17 * s], [16 * s, 25 * s], [9 * s, 31 * s], [0, 33 * s]], 0, 0, 0, { seg: 14 }); for (const [a, d, q] of [[0.4, 6, 3], [2.3, 11, 2.7], [4.1, 9.5, 3], [5.4, 14, 2.3], [1.4, 14.5, 2.2]]) B.sph('#fff8ec', q * s, Math.cos(a) * d * s, (32.4 - d * d * 0.047) * s, Math.sin(a) * d * s, 1, 0.45, 1); }

// ------------------------------------------------------------------ animals (all face +x)
function sheep(B, s = 1, graze = false) {
  crown(B, ['#ffe7c4', '#fffaf0'], 12 * s, 0, 16 * s, 0, 1.25, 0.95, 1, { cell: LEAF.cotton, n: 14, size: 0.62, sway: 0, coreCol: '#fbeedb' });
  const hx = graze ? 19 : 17, hy = graze ? 8 : 21; B.sph('#6a5560', 5.6 * s, hx * s, hy * s, 0, 1.15, 1, 0.86); B.sph(['#f3dfc6', '#fffaf0'], 4.6 * s, (hx - 2) * s, (hy + 4.6) * s, 0, 1, 0.7, 1);
  for (const z of [-1, 1]) { B.sph('#6a5560', 2.5 * s, (hx - 2) * s, (hy + 2) * s, z * 6 * s, 0.7, 0.55, 1.4); B.sph('#fffaf0', 1.3 * s, (hx + 3.6) * s, (hy + 1.6) * s, z * 3.2 * s); B.sph('#2f2430', 0.8 * s, (hx + 4.5) * s, (hy + 1.6) * s, z * 3.4 * s); for (const x of [-6, 6]) B.cyl('#6a5560', 1.8 * s, 1.7 * s, 9 * s, x * s, 0, z * 4.4 * s, { seg: 6 }); }
}
function cow(B, s = 1, graze = false, spot = '#8d5a47') {
  const w = ['#e9d8c6', '#fffaf0'], hx = graze ? 31 : 27, hy = graze ? 15 : 37;
  B.sph(w, 16 * s, 0, 26 * s, 0, 1.4, 0.95, 1); for (const [x, y, z, q] of [[-9, 33, 10, 8], [7, 34, -10, 9], [9, 23, 14, 6.5], [-14, 24, -11, 7]]) B.sph(spot, q * s, x * s, y * s, z * s, 1.1, 0.95, 0.72);
  B.cyl(w, 7 * s, 5.5 * s, 17 * s, 15 * s, (graze ? 28 : 27) * s, 0, { rz: graze ? -2.1 : -0.95, seg: 10 }); B.sph(w, 9 * s, hx * s, hy * s, 0, 1.05, 0.98, 0.95); B.sph(spot, 6 * s, (hx - 2) * s, (hy + 4) * s, 4 * s, 1, 0.8, 0.8);
  B.sph(['#e79a94', '#ffc7bb'], 6.4 * s, (hx + 7) * s, (hy - 3.4) * s, 0, 0.85, 0.78, 1.12);
  for (const z of [-1, 1]) {
    B.sph('#b0615c', 1 * s, (hx + 12) * s, (hy - 2.6) * s, z * 2.8 * s); B.sph(spot, 3.6 * s, (hx - 3) * s, (hy + 4.5) * s, z * 10 * s, 0.7, 0.5, 1.4); B.cone('#fff2d2', 1.9 * s, 6 * s, (hx - 2) * s, (hy + 7) * s, z * 5 * s, { rx: z * 0.45, seg: 7 }); B.sph('#33262e', 1.6 * s, (hx + 5.6) * s, (hy + 2.2) * s, z * 5.4 * s, 0.8, 1.25, 0.8);
    for (const x of [-13, 12]) { B.cyl(w, 3.9 * s, 3.4 * s, 17 * s, x * s, 0, z * 7 * s, { seg: 8 }); B.cyl('#6d5150', 3.9 * s, 3.7 * s, 4 * s, x * s, 0, z * 7 * s, { seg: 8 }); }
  }
  B.sph('#f0a79f', 5 * s, -7 * s, 12 * s, 0, 1.1, 0.7, 1); B.cyl(w, 1 * s, 1 * s, 19 * s, -21 * s, 11 * s, 0, { rz: -0.12 }); B.sph(spot, 2.7 * s, -21 * s, 11 * s, 0, 1, 1.5, 1);
}
function hen(B, s = 1, col = ['#c9743f', '#eda55c']) { B.sph(col, 6 * s, 0, 8 * s, 0, 1.2, 0.95, 0.9); B.sph(col, 3.8 * s, 5.5 * s, 14.5 * s, 0); B.cone(col, 4 * s, 8 * s, -5 * s, 9 * s, 0, { rz: 0.9, seg: 8 }); B.sph(C.poppy, 1.7 * s, 5.5 * s, 18.6 * s, 0, 1.4, 1, 0.5); B.cone(C.yolk, 1.4 * s, 3.4 * s, 8.6 * s, 14 * s, 0, { rz: -Math.PI / 2, seg: 6 }); for (const z of [-1, 1]) { B.cyl(C.yolk, 0.7 * s, 0.7 * s, 4 * s, 0, 0, z * 2 * s); B.sph('#33262e', 0.7 * s, 7.6 * s, 15.6 * s, z * 2.7 * s); } }

// ------------------------------------------------------------------ farm and garden bits
function haybale(B, s = 1) { // round bale lying on its side, spiral drawn on the ends
  B.cyl(['#d9a950', '#f8dc8c'], 19 * s, 19 * s, 27 * s, 0, 18 * s, -13.5 * s, { rx: Math.PI / 2, seg: 18 });
  for (const z of [-1, 1]) { B.tor('#d6a145', 13 * s, 0.9 * s, 0, 18 * s, z * 13.4 * s, { seg: 16 }); B.tor('#d6a145', 6.5 * s, 0.9 * s, 0, 18 * s, z * 13.4 * s, { seg: 12 }); }
  for (const z of [-6, 6]) B.tor('#fff0c0', 19 * s, 0.7 * s, 0, 18 * s, z * s, { seg: 18 });
}
const crate = (B, x, y, z, ry, fill) => B.at(x, y, z, ry, 1, () => { for (const s of [-1, 1]) for (const h of [1, 7]) { B.box(C.pale, 24, 5, 1.6, 0, h, s * 8, { b: 0 }); B.box(C.pale, 1.6, 5, 16, s * 12, h, 0, { b: 0 }); } B.box(C.wood, 23, 2, 15, 0, 0, 0, { b: 0 }); if (fill) for (let k = 0; k < 8; k++) B.sph(fill, 3.6, -8 + (k % 4) * 5.4, 11, k < 4 ? -3.4 : 3.6); });
function ladder(B, h, tilt) { for (const s of [-1, 1]) B.box(C.pale, 2.6, h, 2.6, s * 8, 0, 0, { rx: tilt }); for (let k = 1; k < h / 11; k++) B.box(C.pale, 17, 2, 2, 0, Math.cos(tilt) * k * 11, Math.sin(tilt) * k * 11, { b: 0 }); }
function beehive(B) { for (const [x, z] of [[-8, -7], [8, -7], [-8, 7], [8, 7]]) B.box(C.wood, 3, 7, 3, x, 0, z, { b: 0 }); [[24, 10], [23, 9], [22, 9]].forEach(([w, h], k) => { B.box(k % 2 ? '#fff6e4' : '#f7ecd2', w, h, w - 2, 0, 7 + k * 10, 0); B.box('#dcc59a', w + 1, 1, w - 1, 0, 6.4 + k * 10, 0, { b: 0 }); }); slab(B, C.slate, [[-15, 0], [15, 0], [15, 2], [0, 8], [-15, 2]], 27, 0, 36, 0); B.box(C.dark, 10, 2, 1, 0, 9, 11.2, { b: 0 }); }
const wheel = (B, r, x, y, z) => { B.tor(C.wood, r, 1.8, x, y, z, { seg: 18 }); B.cyl(C.bark, 3, 3, 5, x, y, z - 2.5, { rx: Math.PI / 2, seg: 8 }); for (let k = 0; k < 4; k++) B.box(C.pale, 1.8, r * 2, 1.6, x - Math.sin(k * Math.PI / 4) * -r, y - Math.cos(k * Math.PI / 4) * r, z, { rz: k * Math.PI / 4, b: 0 }); };
/** Loose hay: a soft heap with straw standing out of it. */
function hay(B, q, x, y, z, sx, sy, sz) { B.blob(['#d9a44c', '#fbe08e'], q, x, y, z, sx, sy, sz, { seed: 2, rough: 0.12 }); for (let k = 0; k < 11; k++) { const a = k * 2.4, e = 0.25 + 0.62 * ((k + 0.5) / 11), h = Math.sqrt(1 - e * e); B.card(['#e3b459', '#fff0b4'], q * 0.75, q * 0.52, x + Math.cos(a) * e * q * sx, y + h * q * sy * 0.86 - q * 0.1, z + Math.sin(a) * e * q * sz, { ry: k * 1.3, lean: 0.2, sway: 0.2 }); } }
/** Four-wheeled hay wagon, heaped. */
function haycart(B) {
  for (const x of [-27, 27]) for (const s of [-1, 1]) wheel(B, 13, x, 13, s * 21);
  B.box(C.wood, 84, 5, 36, 0, 18, 0); for (const s of [-1, 1]) { for (let x = -36; x <= 36; x += 18) B.box(C.pale, 2.6, 18, 2.6, x, 20, s * 18, { b: 0, rx: s * 0.18 }); B.box(C.pale, 80, 3, 2, 0, 34, s * 20.5); }
  hay(B, 27, 0, 36, 0, 1.5, 0.85, 0.78);
  B.box(C.wood, 34, 3, 3, 58, 12, 0, { rz: -0.22 }); B.box(C.pale, 2.2, 52, 2.2, -30, 26, 12, { rz: 0.42 });
}
function tractor(B) {
  B.box(C.red, 42, 17, 18, 12, 17, 0, { b: 5 }); B.box('#f4e3c4', 3, 13, 15, 33.4, 18, 0); B.box(C.red, 26, 12, 26, -17, 17, 0, { b: 4 });
  for (const s of [-1, 1]) { B.cyl('#4d434a', 19, 19, 9, -20, 19, s * 20 - 4.5, { rx: Math.PI / 2, seg: 18 }); B.cyl(C.yolk, 10, 10, 10, -20, 19, s * 20 - 5, { rx: Math.PI / 2, seg: 14 }); B.cyl('#4d434a', 10, 10, 7, 26, 10, s * 13 - 3.5, { rx: Math.PI / 2, seg: 14 }); B.cyl(C.yolk, 5, 5, 8, 26, 10, s * 13 - 4, { rx: Math.PI / 2, seg: 12 }); B.tor(C.red, 22, 3, -20, 19, s * 20, { arc: Math.PI * 0.9, seg: 14 }); B.sph('#fff3c9', 3.4, 34, 27, s * 6, 0.6, 1, 1); }
  B.cyl('#6b5f66', 1.8, 1.8, 24, 20, 33, 5); B.box(C.bark, 13, 4, 15, -18, 30, 0); B.box(C.bark, 4, 14, 15, -25, 31, 0); B.tor(C.dark, 6, 1.1, -5, 38, 0, { ry: Math.PI / 2, rz: 0.3, seg: 12 }); B.cyl(C.dark, 1.2, 1.2, 12, -3, 28, 0, { rz: 0.2 });
}
function bench(B) { for (const x of [-15, 15]) { B.box(C.stoneD, 3, 11, 13, x, 0, 0); B.box(C.wood, 3, 15, 2.6, x, 11, -6, { rx: -0.15 }); } for (const z of [-4, 0, 4]) B.box(C.pale, 40, 2.2, 3.4, 0, 11, z); for (const y of [16, 22]) B.box(C.pale, 40, 4, 2, 0, y, -7.6, { rx: -0.15 }); }
function scarecrow(B) {
  B.box(C.wood, 4, 64, 4, 0, -2, 0); B.box(C.wood, 62, 3.6, 3.6, 0, 42, 0); B.box(['#5f7fb4', '#89a9d6'], 24, 26, 13, 0, 24, 0, { b: 4 }); B.box(C.poppy, 25, 4, 14, 0, 46, 0);
  for (const s of [-1, 1]) { B.cyl(['#d2553f', '#f07a5c'], 5.6, 4.6, 22, s * 9, 43, 0, { rz: -s * Math.PI / 2, seg: 10 }); B.tuft(C.wheat, 0.55, s * 34, 40, 0, { n: 3 }); B.box('#89a9d6', 3.6, 20, 1.6, s * 7, 30, 6.4, { b: 0 }); B.sph('#33262e', 1.5, s * 4, 61, 9.4); }
  B.box(C.yolk, 6, 6, 1, -3, 31, 7, { b: 0 }); B.tuft(C.wheat, 0.6, 0, 47, 3, { n: 3 }); B.sph(['#e6c48c', '#fbe6b8'], 11, 0, 58, 0, 1, 0.98, 0.94); B.cone('#e98a4a', 2, 8, 0, 57, 9.6, { rx: Math.PI / 2, seg: 7 }); B.tor('#b0615c', 5, 0.7, 0, 56.5, 8.8, { arc: Math.PI, rz: Math.PI, seg: 12 });
  B.lathe(C.thatch, [[20, 64], [21, 65.5], [10, 68], [9.4, 78], [5, 82], [0, 82.4]], 0, 0, 0, { rz: 0.1, seg: 14 }); B.lathe(C.poppy, [[10.6, 67.5], [10.2, 71.5]], 0, 0, 0, { rz: 0.1, seg: 14 });
}

// ------------------------------------------------------------------ buildings (front towards +z)
const COTTAGES = [
  { wall: ['#f3e2c0', '#fff8e6'], roof: C.thatch, door: '#6fa38a', shut: '#7fb296', box: ['#e0705a', '#ffb39a'], thatch: true },
  { wall: ['#f2d3bb', '#ffeedd'], roof: C.tile, door: '#5f86a8', shut: '#7f9fc0', box: ['#f0c24a', '#fff0a8'] },
  { wall: ['#e6dfc4', '#fdfbe9'], roof: C.slate, door: '#d9604a', shut: null, box: ['#e0705a', '#ffb39a'] },
];
/** Plump thatched roof. */
const straw = (u) => Math.pow(u, 0.93) * (1.04 - 0.1 * u * u * u);
function cottage(B, k, smoke) {
  const c = COTTAGES[k % 3], w = 112, d = 74, h = 48, rise = c.thatch ? 46 : 50;
  B.box(C.stone, w + 5, 13, d + 5, 0, -6, 0);
  house(B, c.thatch ? { w, d, h, rise, wall: c.wall, roof: c.roof, prof: straw, over: 9, th: 10, end: 9, seg: 7 } : { w, d, h, rise, wall: c.wall, roof: c.roof, over: 10, th: 5, lines: 5, end: 7 });
  if (c.thatch) {
    house(B, { w: w + 14, d: d * 0.36, h: h + rise * 0.66 + 4, rise: rise * 0.33, wall: C.thatch, roof: ['#a97a3c', '#d9b062'], prof: straw, over: 2, th: 9, end: 3, seg: 4 }); // ridge cap
    const lay = (x, a, fn) => { const y = (q) => h + rise * straw(Math.max(0, 1 - q / (d / 2))); B.at(x, y(Math.abs(a)) + 10, a, 0, 1, () => fn(-Math.sign(a) * Math.atan((y(Math.abs(a) - 1) - y(Math.abs(a) + 1)) / 2))); }; // something lying on the roof slope
    for (const side of [-1, 1]) {
      for (let x = -56; x <= 56; x += 14) lay(x, side * 16, (t) => B.sph('#c1924a', 7.4, 0, 0, 0, 1, 0.4, 1, { rx: -t, seg: 8 })); // scalloped edge of the cap
      for (let j = 0; j < 30; j++) lay(-58 + ((j * 37) % 117), side * (22 + ((j * 7) % 12)), (t) => B.box(j % 3 ? '#c4964e' : '#fbe9b8', 1.3, 1, 8, 0, -0.6, 0, { rx: -t, b: 0 })); // loose straws
    }
  }
  else B.box(c.roof[0], w + 17, 4, 7, 0, h + rise + 3, 0);
  const z = d / 2; door(B, -12, z, c.door); for (const x of [-40, 32]) win(B, x, 18, z, 16, 18, { shut: c.shut, box: c.box });
  for (const x of c.thatch ? [-32, 30] : [-28]) { // dormers
    B.at(x, h + 6, z - 14, -Math.PI / 2, 1, () => house(B, { w: 28, d: 28, h: 15, rise: 15, wall: c.wall, roof: c.thatch ? C.thatch : c.roof, over: 5, th: 5, end: 4 }));
    win(B, x, h + 7, z + 1, 12, 13);
  }
  // porch
  for (const s of [-1, 1]) B.box(C.wood, 2.6, 38, 2.6, -12 + s * 15, 0, z + 17); B.at(-12, 38, z + 9, -Math.PI / 2, 1, () => house(B, { w: 20, d: 32, h: 1, rise: 13, wall: C.wood, roof: c.roof, over: 4, th: 3.4, end: 2 }));
  for (const s of [-1, 1]) B.at(s * w / 2, 0, 0, s * Math.PI / 2, 1, () => { win(B, 0, 56, 0.4, 13, 15); win(B, 10, 17, 0.4, 14, 17, { shut: c.shut }); });
  chimney(B, 36, h + rise * 0.3, -12, 46); if (smoke) smoke(B, 36, h + rise * 0.3 + 54, -12);
  crown(B, C.deep, 13, w / 2 - 3, 16, z - 8, 0.8, 1.4, 1, LEAFY); crown(B, C.blossom, 9, -w / 2 + 6, 20, z + 2, 1, 1.6, 0.6, { cell: LEAF.blossom, n: 14, size: 0.6 }); // climbers
}
/** Front garden: picket fence with a gap, path, flower beds. half width W, from z0 (house) to z1 (fence). */
function garden(B, W, z0, z1, r, cols) {
  for (let x = -W; x <= W; x += 11) if (Math.abs(x + 12) > 14) { B.box('#fffaf0', 4.4, 19, 2, x, -1, z1, { b: 0 }); B.cone('#fffaf0', 3.1, 4, x, 18, z1, { seg: 4, ry: Math.PI / 4 }); }
  for (const [a, b] of [[-W, -26], [2, W]]) for (const y of [5, 12]) B.box('#fffaf0', b - a, 2.4, 1.6, (a + b) / 2, y, z1 - 1.6, { b: 0 });
  for (const s of [-1, 1]) for (let z = z0 - 20; z < z1; z += 24) crown(B, C.hedge, 13, s * (W + 4), 9, z, 0.9, 0.95, 1.2, LEAFY);
  for (let k = 0; k < 5; k++) B.blob(C.stone, 9, -12 + (r() - 0.5) * 5, -0.2, z0 + 10 + k * ((z1 - z0) / 5), 1.2, 0.16, 0.8, { seed: k }); // stepping stones
  for (let k = 0; k < 7; k++) { const s = k % 2 ? 1 : -1, x = s > 0 ? 8 + r() * (W - 14) : -30 - r() * (W - 36), z = z0 + 8 + r() * (z1 - z0 - 18); crown(B, cols[k % cols.length], 8 + r() * 3, x, 6, z, 1.2, 0.8, 1, { cell: LEAF.blossom, n: 13, size: 0.68 }); }
}
function church(B) {
  const st = ['#dccab0', '#fdf3e0'];
  B.box(C.stoneD, 118, 14, 74, 24, -8, 0); B.at(24, 0, 0, 0, 1, () => house(B, { w: 112, d: 68, h: 52, rise: 46, wall: st, roof: C.slate, over: 7, th: 5, lines: 6, end: 5 }));
  const arch = (x, z, w, h, y, col, o) => slab(B, col, [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.6], [w * 0.3, h * 0.86], [0, h], [-w * 0.3, h * 0.86], [-w / 2, h * 0.6]], 2.4, x, y, z, o);
  for (const x of [2, 32, 62]) { arch(x, 34, 17, 36, 13, C.stoneD); arch(x, 35.4, 11, 29, 16, C.glass); B.box(st, 7, 44, 10, x + 15, 0, 37); }
  // tower and spire
  B.box(C.stoneD, 60, 16, 60, -58, -8, 0); B.box(st, 52, 118, 52, -58, 0, 0, { b: 2 }); for (const y of [52, 94, 117]) B.box(C.stoneD, 57, 4, 57, -58, y, 0);
  for (const ry of [0, -Math.PI / 2, Math.PI / 2]) B.at(-58, 0, 0, ry, 1, () => { arch(0, 26.4, 20, 34, 62, C.stoneD); arch(0, 27.4, 14, 28, 64, '#6b6474'); });
  for (const ry of [0, -Math.PI / 2, Math.PI / 2]) B.at(-58, 0, 0, ry, 1, () => { B.cyl(C.yolk, 9.4, 9.4, 2, 0, 106, 25.6, { rx: Math.PI / 2, seg: 18 }); B.cyl('#fffaf0', 7.8, 7.8, 2, 0, 106, 26.4, { rx: Math.PI / 2, seg: 18 }); B.box(C.dark, 1.2, 6, 0.8, 0, 106, 28.6, { rz: -0.9, b: 0 }); B.box(C.dark, 1.4, 4.4, 0.8, 0, 106, 28.6, { rz: 1, b: 0 }); });
  for (const x of [-1, 1]) for (const z of [-1, 1]) B.cone(st, 5, 17, -58 + x * 24, 120, z * 24, { seg: 4, ry: Math.PI / 4 });
  B.cone(C.slate, 33, 96, -58, 120, 0, { seg: 4, ry: Math.PI / 4 }); B.sph(C.yolk, 4, -58, 217, 0); B.box(C.yolk, 2, 18, 2, -58, 218, 0, { b: 0 }); B.box(C.yolk, 12, 2.4, 2, -58, 228, 0, { b: 0 });
  door(B, -58, 26, '#a5543f', 24, 42);
}
/** Red gambrel barn, gable towards +z, doors open on hay. */
function barn(B) {
  const w = 128, L = 150, wall = C.red, tr = '#fff6e4', P = [[64, 62], [50, 100], [0, 132]], trimZ = L / 2 + 1;
  B.box(C.stoneD, w + 5, 13, L + 5, 0, -7, 0);
  slab(B, wall, [[-64, 0], [64, 0], ...P, [-50, 100], [-64, 62]], L);
  for (let x = -56; x <= 56; x += 14) for (const s of [-1, 1]) B.box('#b23a33', 1.2, x * x > 2500 ? 74 : 104 - Math.abs(x) * 0.2, 1, x, 2, s * (L / 2 + 0.2), { b: 0 }); // boards
  const R = [[-74, 54], [-64, 66], [-52, 104], [0, 137], [52, 104], [64, 66], [74, 54]]; slab(B, C.slate, [...R, ...R.slice().reverse().map(([x, y]) => [x * 1.02, y + 6])], L + 20);
  for (const s of [-1, 1]) for (const [a, b] of [[R[3], R[4]], [R[4], R[5]]]) { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); B.box(tr, l, 6, 3, s * (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 3, L / 2 + 9.6, { rz: s * Math.atan2(dy, dx) }); }
  // great door, standing open, and the hayloft
  B.box(tr, 66, 70, 2.4, 0, 0, trimZ); B.box('#6e4038', 58, 65, 2, 0, 0, trimZ + 1); hay(B, 22, -8, 5, trimZ + 2, 1.15, 0.9, 0.5);
  for (const s of [-1, 1]) B.at(s * 31, 0, trimZ + 2, s * -0.62, 1, () => { B.box(C.red, 30, 64, 3, s * 15, 1, 0); B.box(tr, 30, 4, 4, s * 15, 1, 0); B.box(tr, 30, 4, 4, s * 15, 60, 0); for (const x of [2, 28]) B.box(tr, 4, 64, 4, s * x, 1, 0); B.box(tr, 4, 62, 3.6, s * 15 + 13.5, 2, 0, { rz: 0.44 }); });
  B.box(tr, 32, 29, 2.6, 0, 82, trimZ); B.box('#6e4038', 26, 23, 2, 0, 85, trimZ + 1); hay(B, 12, 0, 88, trimZ + 1.5, 1.05, 0.7, 0.45); B.box(C.wood, 5, 5, 24, 0, 117, trimZ + 6); B.tor(C.dark, 3.6, 0.8, 0, 111, trimZ + 14, { seg: 12 });
  for (const s of [-1, 1]) for (const z of [-40, 0, 40]) B.at(s * 64, 0, z, s * Math.PI / 2, 1, () => win(B, 0, 26, 0.6, 14, 16, { frame: tr }));
  // cupola
  B.box(tr, 24, 20, 24, 0, 136, 6); B.box('#8a4a40', 16, 12, 25, 0, 140, 6, { b: 0 }); B.cone(C.slate, 22, 17, 0, 156, 6, { seg: 4, ry: Math.PI / 4 }); B.cyl(C.dark, 0.9, 0.9, 16, 0, 171, 6); B.box(C.yolk, 15, 3, 1.6, 0, 180, 6, { b: 0 }); B.sph(C.yolk, 4, -4, 186, 6, 1.4, 1, 0.5); B.cone(C.yolk, 2.6, 7, 6, 181, 6, { rz: -Math.PI / 2, seg: 5 });
}
function silo(B) { B.cyl(C.stoneD, 31, 31, 8, 0, -4, 0); B.cyl(['#e2d2b4', '#fff6e2'], 28, 28, 122, 0, 0, 0); for (let y = 22; y < 122; y += 24) B.cyl('#cdb896', 28.8, 28.8, 2.4, 0, y, 0, { seg: 28 }); B.lathe(C.red, [[31, 120], [31, 124], [25, 138], [13, 148], [0, 151]], 0, 0, 0, { seg: 24 }); B.sph('#fff6e4', 4, 0, 152, 0); for (const s of [-1, 1]) B.box(C.stoneD, 1.6, 116, 1.6, s * 5, 2, 30, { b: 0 }); for (let y = 10; y < 116; y += 9) B.box(C.stoneD, 10, 1.4, 1.4, 0, y, 30, { b: 0 }); }
/** Smock mill: brick foot, boarded white tower, gallery, boat-shaped cap. The sails are animated separately. */
function windmill(B) {
  B.cyl(C.stoneD, 50, 50, 8, 0, -5, 0); B.lathe(['#c98062', '#e8a582'], [[46, 0], [42, 34]], 0, 0, 0, { seg: 8 });
  B.lathe(C.cream, [[41, 34], [26, 124]], 0, 0, 0, { seg: 8 }); for (let y = 46; y < 122; y += 11) B.lathe('#e6d6b8', [[41.8 - (y - 34) * 0.167, y], [41.6 - (y - 34) * 0.167, y + 1.3]], 0, 0, 0, { seg: 8 });
  B.cyl(C.wood, 60, 60, 3.4, 0, 33, 0, { seg: 24 }); for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU; B.box(C.pale, 2, 13, 2, Math.cos(a) * 57, 36, Math.sin(a) * 57, { b: 0 }); if (k % 2) B.box(C.wood, 2.6, 26, 2.6, Math.cos(a) * 45, 11, Math.sin(a) * 45, { ry: -a, rz: -0.5, b: 0 }); } B.tor(C.pale, 57, 1.3, 0, 49, 0, { rx: Math.PI / 2, seg: 24 });
  B.lathe(C.red, [[31, 122], [31, 127], [27, 142], [16, 154], [0, 158]], 0, 0, 0, { seg: 20, sz: 1.15 }); B.sph(C.yolk, 4, 0, 159, 0); B.cyl(C.wood, 5, 5, 20, 0, 134, 27, { rx: Math.PI / 2 });
  door(B, 0, 41, '#5f86a8', 20, 30); win(B, 0, 56, 37, 12, 15); win(B, 0, 92, 31, 11, 13);
}
const sailGeo = () => proto((b) => {
  b.sph(C.dark, 7, 0, 0, 0); b.cone(C.yolk, 5, 8, 0, 0, 3, { rx: Math.PI / 2 });
  for (let k = 0; k < 4; k++) b.at(0, 0, 0, 0, 1, () => { const a = (k * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a), P = (x, y) => [x * c - y * s, x * s + y * c]; const bx = (col, w, h, x, y, z, d = 2) => { const [px, py] = P(x, y); b.box(col, w, h, d, px, py, z, { rz: a, b: 0 }); };
    bx(C.wood, 4, 98, 0, 0, 0, 3.4); bx(C.cream, 20, 74, 12, 22, -0.8, 1); bx(C.red, 20, 11, 12, 85, -0.6, 1.2); for (let y = 22; y <= 96; y += 12.3) bx(C.wood, 23, 1.6, 11.5, y, 0.6, 1.4); bx(C.wood, 1.8, 76, 22.6, 21, 0.6, 1.4); bx(C.wood, 1.8, 76, 11.5, 21, 0.6, 1.4); });
});
/** Hump-backed stone bridge right over the river, with room for the whole race (and its camera) underneath. */
function bridge(B, half, r) {
  const st = '#b8aa91', W = half + 34, deck = (x) => 172 * Math.pow(Math.cos(Math.min(1, Math.abs(x) / 560) * Math.PI / 2), 1.15), X = Array.from({ length: 21 }, (_, k) => 540 - k * 54);
  // body in upright slices from the ground, or the underside of the arch, up to the deck
  const vault = (x) => (Math.abs(x) >= W - 0.01 ? -8 : 88 + 58 * Math.sqrt(1 - (x / W) ** 2)), cuts = [...Array.from({ length: 19 }, (_, k) => Math.cos((k / 18) * Math.PI) * W), ...X.filter((x) => Math.abs(x) > W)].sort((a, c) => a - c);
  cuts.slice(1).forEach((x1, k) => { const x0 = cuts[k], solid = x1 <= -W + 0.01 || x0 >= W - 0.01, foot = (x) => (solid ? -8 : Math.abs(x) >= W - 0.01 ? 88 : vault(x)); slab(B, st, [[x0, foot(x0)], [x1, foot(x1)], [x1, deck(x1)], [x0, deck(x0)]], 58); });
  const strip = (x0, x1, a, b) => [[x1, deck(x1) + a], [x1, deck(x1) + b], [x0, deck(x0) + b], [x0, deck(x0) + a]], tones = [['#b9ab92', '#d6c8ac'], ['#c4b69c', '#e2d5ba'], ['#cdbfa4', '#eaddc2']];
  for (const s of [-1, 1]) {
    // parapet and coping follow the deck without a gap, so they drop one clean shadow
    slab(B, ['#b9ab92', '#ddd0b5'], [...X.map((x) => [x, deck(x) + 10]), ...X.slice().reverse().map((x) => [x, deck(x) - 7])], 8, 0, 0, s * 27);
    for (let k = 0; k < 20; k++) slab(B, k % 2 ? C.stoneD : ['#9d9187', '#c9bdac'], strip(X[k + 1], X[k], 9, 14), 12, 0, 0, s * 27);
    // coursed stone: staggered rows, close-set round the arch and thinning out towards the banks, mossy at the foot
    for (let row = 0; row < 11; row++) for (let x = W + (row % 2 ? 26 : 38), n = row; x < 520; n++) {
      const w = 26 + r() * 20, y = -6 + row * 14, mid = x + w / 2;
      for (const e of [-1, 1]) if (y + 13 < deck(x + w) + 8 && r() > ss(W + 150, 520, mid) * 0.5) B.box(row < 2 && r() < 0.55 ? ['#8f9a68', '#b7bd84'] : tones[(n * 7 + row * 3) % 3], w - 1.6, 12.4, 2.6, e * mid, y, s * 29, { b: 0 });
      x += w;
    }
    for (let row = 0; row < 4; row++) for (let x = -W + (row % 2) * 16, n = 0; x < W; x += 33, n++) { const y = 112 + row * 14, mid = x + 16, over = 88 + 80 * Math.sqrt(Math.max(0, 1 - (Math.max(Math.abs(x), Math.abs(x + 32)) / (W + 20)) ** 2)); if (y > over && y + 14 < deck(Math.max(Math.abs(x), Math.abs(x + 32))) + 7) B.box(tones[(n + row) % 3], 31, 12.4, 2.6, mid, y, s * 29, { b: 0 }); }
    const rim = (k, out) => { const t = (k / 23) * Math.PI, nx = Math.cos(t) * 58, ny = Math.sin(t) * W, L = Math.hypot(nx, ny); return [Math.cos(t) * W + (nx / L) * out, 88 + Math.sin(t) * 58 + (ny / L) * out]; };
    for (let k = 0; k < 23; k++) slab(B, k === 11 ? C.stone : k % 2 ? ['#c9b89c', '#fbf0d8'] : ['#b7a78e', '#e2d6bc'], [rim(k, 0), rim(k, k === 11 ? 24 : 18), rim(k + 1, k === 11 ? 24 : 18), rim(k + 1, 0)], 5, 0, 0, s * 29.6);
    for (const x of [-1, 1]) { for (let y = 2; y < 84; y += 17) B.box((y / 17 | 0) % 2 ? ['#c9b89c', '#fbf0d8'] : ['#a99982', '#d8ccb4'], (y / 17 | 0) % 2 ? 19 : 25, 15, 5, x * (W + 10), y, s * 29.4); B.box(C.stoneD, 46, 30, 16, x * (W + 26), -6, s * 34, { b: 4 }); }
  }
  for (const [x, y, q] of [[-W - 60, 96, 24], [-W - 92, 78, 20], [-W - 42, 72, 17], [W + 74, 100, 22], [W + 50, 84, 16]]) crown(B, C.deep, q, x, y, 30, 1.1, 1.1, 0.4, LEAFY);
}
/** Bough through points [x, y, z], thinning from r0 to r1. */
function bough(B, P, r0, r1) {
  P.slice(1).forEach((q, k) => { const p = P[k], [dx, dy, dz] = q.map((v, e) => v - p[e]), L = Math.hypot(dx, dy, dz), n = P.length - 1, w = (u) => r0 + (r1 - r0) * u / n; B.cyl(C.bark, w(k), w(k + 1), L, ...p, { ry: -Math.atan2(dz, dx), rz: -Math.acos(dy / L), seg: 9 }); B.sph(C.bark, w(k + 1), ...q); });
}
function oak(B) { // the old oak, with a swing
  B.lathe(C.bark, [[44, -4], [30, 8], [22, 28], [19, 50], [19, 74], [14, 100], [8, 140]], 0, 0, 0, { seg: 14 }); for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; B.cone(C.bark, 13, 56, Math.cos(a) * 20, 9, Math.sin(a) * 20, { ry: -a, rz: -1.72, seg: 8 }); } // roots running out into the grass
  bough(B, [[-8, 62, -2], [-34, 90, -8], [-70, 122, -12], [-92, 148, -14]], 13, 5); bough(B, [[-2, 72, 8], [-6, 104, 38], [0, 142, 66]], 12, 5); bough(B, [[4, 70, -6], [18, 108, -34], [22, 150, -58]], 12, 5); bough(B, [[6, 78, 0], [40, 116, -8], [66, 156, -12]], 12, 5);
  // one long level bough for the swing
  const along = [0.909, 0.417], out = (d, y) => [along[0] * d, y, along[1] * d]; bough(B, [out(8, 62), out(34, 82), out(66, 90), out(108, 92), out(132, 102)], 12, 5);
  const leaves = { size: 0.5, heart: 0.6 };
  for (const [x, y, z, q] of [[0, 170, 0, 74], [88, 140, 20, 52], [-82, 144, -10, 54], [10, 142, 74, 52], [-6, 148, -72, 50], [44, 206, 6, 44], [-42, 200, 18, 42], [122, 124, 40, 32], [-116, 126, 22, 32], [4, 228, -8, 34]]) { crown(B, C.oak, q, x, y, z, 1.12, 0.8, 1.08, { ...leaves, n: q > 60 ? 84 : 56 }); B.puff(C.oak, q * 0.8, x, y - q * 0.42, z, 1.15, 0.45, 1.1, { size: 0.62, n: 16, core: false }); } // the second lot hangs below and hides the heart from the road
  for (const d of [76, 94]) B.cyl('#e7d3a4', 0.9, 0.9, 76, along[0] * d, 16, along[1] * d); B.box(C.wood, 26, 3, 9, along[0] * 85, 14, along[1] * 85, { ry: -Math.atan2(along[1], along[0]) });
}
/** Roadside stall: honesty box, buckets of cut sunflowers, crates of fruit under a striped awning. */
function stall(B, r) {
  for (const x of [-32, 32]) { B.box(C.wood, 3.6, 58, 3.6, x, 0, -14); B.box(C.wood, 3.6, 46, 3.6, x, 0, 16); }
  B.box(C.pale, 72, 5, 28, 0, 22, 2); for (let k = 0; k < 6; k++) B.box(k % 2 ? C.pale : C.wood, 11.4, 21, 2.4, -30 + k * 12, 1, 15);
  for (let k = 0; k < 7; k++) { const x = -36 + k * 12; B.box(k % 2 ? C.cream : C.red, 12.1, 2.2, 42, x, 53, 3, { rx: 0.32, b: 0 }); B.lathe(k % 2 ? C.cream : C.red, [[0.1, 34], [6, 40], [6, 46]], x, 0, 23.4, { sz: 0.16, seg: 8 }); }
  crate(B, -20, 0, 30, 0.1, '#e8553f'); crate(B, 10, 0, 31, -0.12, '#f2b63c'); B.box(C.red, 10, 10, 8, 27, 27, 4);
  for (const [x, z] of [[-50, 14], [-47, 30], [48, 20]]) { B.lathe(C.slate, [[6, 0], [8, 15], [7, 15], [6, 12]], x, 0, z, { seg: 12 }); for (let k = 0; k < 4; k++) B.at(x + Math.cos(k * 1.6) * 4, 0, z + Math.sin(k * 1.6) * 4, (k - 1.5) * 0.4, 0.6, () => sunflower(B, r, 1.25)); }
}
function marquee(B, w = 110, d = 80) {
  for (const x of [-1, 0, 1]) for (const z of [-1, 1]) B.cyl('#fffaf0', 2, 2, 46, x * w / 2, 0, z * d / 2);
  const n = 10, q = w / n, R = [[-d / 2 - 6, 42], [-d / 4, 54], [0, 78], [d / 4, 54], [d / 2 + 6, 42]];
  for (let k = 0; k < n; k++) { const col = k % 2 ? C.cream : C.red, x = -w / 2 + (k + 0.5) * q; slab(B, col, [...R, ...R.slice().reverse().map(([a, b]) => [a, b + 2.4])], q + 0.1, x, 0, 0, { ry: Math.PI / 2 }); for (const s of [-1, 1]) B.lathe(col, [[0.1, 32], [q * 0.5, 38], [q * 0.5, 44]], x, 0, s * (d / 2 + 6), { sz: 0.16, seg: 8 }); }
  for (const x of [-1, 1]) { B.cyl(C.wood, 1.4, 1.4, 22, x * w / 2, 78, 0); B.box(C.yolk, 13, 7, 1, x * w / 2 + 7, 92, 0, { b: 0 }); }
  B.box(C.cream, w - 20, 22, 18, 0, 0, d / 2 - 14); B.box(C.red, w - 16, 3, 22, 0, 22, d / 2 - 14); for (let k = 0; k < 7; k++) B.sph(k % 2 ? C.poppy : C.yolk, 4, -w * 0.34 + k * w * 0.11, 28, d / 2 - 12);
}
function balloonGeo() {
  return proto((b) => {
    const seg = 16, R = [[9, -70], [22, -48], [46, -10], [57, 24], [50, 56], [28, 78], [0, 86]];
    for (let k = 0; k < seg; k++) { // gores, alternately red and cream
      const a0 = (k / seg) * TAU, col = new THREE.Color(k % 4 < 2 ? '#ee5f4b' : k % 4 === 2 ? '#fff6e4' : '#ffd563'), B0 = b.bucket('main', 0, 0), base = B0.pos.length / 3;
      R.forEach(([q, y], j) => { const p = R[Math.max(0, j - 1)], n = R[Math.min(R.length - 1, j + 1)], L = Math.hypot(n[1] - p[1], n[0] - p[0]), nr = (n[1] - p[1]) / L, ny = -(n[0] - p[0]) / L; for (const e of [0, 1]) { const a = a0 + (e * TAU) / seg; B0.pos.push(Math.cos(a) * q, y, Math.sin(a) * q); B0.nor.push(Math.cos(a) * nr, ny, Math.sin(a) * nr); B0.col.push(col.r, col.g, col.b); } });
      for (let j = 0; j < R.length - 1; j++) { const A = base + j * 2; B0.idx.push(A, A + 2, A + 1, A + 1, A + 2, A + 3); }
    }
    b.tor('#c24a3c', 9, 1.6, 0, -70, 0, { rx: Math.PI / 2, seg: 16 }); b.box(C.wood, 19, 15, 19, 0, -108, 0, { b: 3 }); b.box(C.pale, 22, 3.4, 22, 0, -95, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) b.cyl(C.dark, 0.7, 0.7, 26, x * 8.5, -94, z * 8.5, { seg: 4 }); b.cyl('#fff1b0', 3, 0.5, 10, 0, -84, 0, { seg: 7 });
  });
}

// ------------------------------------------------------------------ things that run along a line
const along = (x0, z0, x1, z1, step, fn) => { const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / step)), ry = -Math.atan2(z1 - z0, x1 - x0); for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; fn(x0 + (x1 - x0) * u, z0 + (z1 - z0) * u, ry, L / n, k); } };

// ------------------------------------------------------------------ painted land: crop fields and cart tracks draped over the ground
const FIELD_TEX = {
  rows: (c, w, h, r) => { const g = c.createLinearGradient(0, 0, w, 0); for (let k = 0; k <= 32; k++) { const v = Math.round(232 - 22 * Math.cos((k / 32) * TAU * 4)); g.addColorStop(k / 32, `rgb(${v},${v},${v})`); } c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, L = 40 + r() * 50; c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.16)' : 'rgba(150,150,150,0.10)'; for (const o of [-h, 0, h]) { c.beginPath(); c.ellipse(x, y + o, 2.4, L, 0, 0, 7); c.fill(); } } }, // long soft furrows, four to a tile
  mown: (c, w, h, r) => { for (let k = 0; k < 2; k++) { c.fillStyle = k ? '#dcdcdc' : '#ffffff'; c.fillRect(k * w / 2, 0, w / 2, h); } c.lineWidth = 2.4; for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, u = x < w / 2 ? -1 : 1; c.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '180,180,180'},0.4)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + u * 13); c.stroke(); } },
};
function fieldMesh(ctx, list, kind, tile) {
  const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Color(), U = [0, 0.08, 0.28, 0.5, 0.72, 0.92, 1], K = U.length, H = ctx.heightAt;
  for (const f of list) { // f.q: four corners in order, or f.at(u, v) giving points; f.a: direction of the rows
    const base = pos.length / 3, [p, q, s, t] = f.q || [], ca = Math.cos(f.a), sa = Math.sin(f.a); c.set(f.col);
    U.forEach((v, j) => U.forEach((u, i) => {
      const [x, z] = f.at ? f.at(u, v) : [0, 1].map((e) => (p[e] * (1 - u) + q[e] * u) * (1 - v) + (t[e] * (1 - u) + s[e] * u) * v), h = H(x, z);
      const nx = H(x - 20, z) - H(x + 20, z), nz = H(x, z - 20) - H(x, z + 20), L = Math.hypot(nx, 40, nz);
      pos.push(x, h + 1.5, z); nor.push(nx / L, 40 / L, nz / L); uv.push((x * ca + z * sa) / tile, (z * ca - x * sa) / tile); col.push(c.r, c.g, c.b, i && j && i < K - 1 && j < K - 1 ? 1 : 0);
      if (i < K - 1 && j < K - 1) { const A = base + j * K + i; f.flip ? idx.push(A, A + 1, A + K, A + 1, A + K + 1, A + K) : idx.push(A, A + K, A + 1, A + 1, A + K, A + K + 1); }
    }));
  }
  return drape(pos, nor, uv, col, idx, tex(256, 256, (g, w, h) => FIELD_TEX[kind](g, w, h, mulberry(7)), true));
}
function drape(pos, nor, uv, col, idx, map) {
  const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
  g.setAttribute('position', F(pos, 3)); g.setAttribute('normal', F(nor, 3)); g.setAttribute('uv', F(uv, 2)); if (col) g.setAttribute('color', F(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, paint({ map, vertexColors: !!col, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }, { grain: 0.12, rim: 0 }));
  m.receiveShadow = true; m.renderOrder = -2; return m;
}
const BED = -172; // river bed of the gorge
/** How far the gorge walls must stand in front of the edge of the ground at (x, z) to hide the soil under it (see pit() in zones.js). */
const standOff = (x, z) => 9 + 0.75 * Math.max(0, (noiseAt(x / 420, z / 420) - 0.5) * 44 + (noiseAt(z / 150 + 0.3, x / 150) - 0.5) * 20);
/**
 * Layered rock faces. walls: [{pts: [{x, z, nx, nz, calm}] once round, n pointing out of the rock, top: height of the rim, bulge, turf}]
 * turf adds a thick lip of grass hanging over the rim: p.back is how far behind the face it dives into the lawn, p.rise (0-1) how proud it stands.
 * Notes how far each point sticks out: p.foot at the water, p.brow at the edge of the grass.
 */
function cliffMesh(walls) {
  const pos = [], col = [], idx = [], c = new THREE.Color(), BAND = ['#dba088', '#ffdcb8', '#eab296', '#ffe9cc', '#f2be9e', '#ffe0c0'];
  for (const { pts, top, bulge, turf } of walls) {
    const n = pts.length, rows = [], layers = Math.max(3, Math.round((top - BED) / 30)), K0 = layers * 4, K = K0 + (turf ? 8 : 0); let u = 0;
    for (let k = 0; k < layers; k++) for (const v of [0, 0.22, 0.86, 1]) rows.push([k, v]);
    for (let j = 0; j <= n; j++) {
      const p = pts[j % n], q = pts[(j + 1) % n], calm = p.calm ?? 1, w = Math.pow(0.5 + 0.5 * Math.sin(u / 47 + 1.7 * Math.sin(u / 131)), 0.7) * calm; if (j % n === 0) u = 0; else u += Math.hypot(q.x - p.x, q.z - p.z);
      const put = (out, y, hex, k) => { pos.push(p.x + p.nx * out, y, p.z + p.nz * out); c.set(hex).multiplyScalar(k); col.push(c.r, c.g, c.b); };
      let out = 0;
      rows.forEach(([k, v], e) => {
        out = bulge * (0.25 + w * (1.05 - 0.6 * (k / layers))) + 5 * calm * Math.sin(k * 2.4 + u / 60) + [-3, 1.5, 2.5, -2][Math.round(v * 3)] + (k === 0 ? 5 : 0); if (!e) p.foot = out;
        put(out, BED + ((k + v) / layers) * (top - BED) + (k + v > 0 && k + v < layers ? 3 * Math.sin(u / 70 + k) : 0), BAND[k % 6], (v === 0 ? 0.74 : v === 1 ? 1.04 : 0.94) * (k ? 1 : 0.86));
      });
      if (!turf) continue;
      const hang = 8 + (5 * Math.sin(u / 23 + 2 * Math.sin(u / 61)) + 3 * Math.sin(u / 11)) * calm, h = p.rise; p.brow = out + 8;
      for (const [o, y, hex, k] of [[out - 3, top - 1, '#6da34a', 0.8], [out + 6, -hang, '#5f9a45', 0.95], [out + 6, -hang, '#69a84a', 1], [out + 9, -hang * 0.45, '#7fbd55', 1], [out + 5, 1.2 * h, '#93cd62', 1.02], [out - 4, 2.6 * h, '#8fca60', 1], [(out - p.back) * 0.5, 1.9 * h, '#8ac65d', 1], [-p.back, -3, '#86c25a', 1]]) put(o, y, hex, k);
    }
    const b = pos.length / 3 - (n + 1) * K; for (let j = 0; j < n; j++) for (let k = 0; k < K - 1; k++) { if (turf && (k === K0 - 1 || k === K0 + 1)) continue; const A = b + j * K + k; idx.push(A, A + 1, A + K, A + 1, A + K + 1, A + K); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint({ vertexColors: true, side: THREE.DoubleSide }, { grain: 0.2, rim: 0.6 })); m.receiveShadow = true; return m; // casts none: on its own narrow ledges a shadow only shows as stripes
}
/** Painted patches lying on the grass: 0 fallen petals, 1 daisies in the lawn, 2 buttercups and clover, 3 straw. list: [x, z, radius, picture] */
function patchMesh(ctx, list) {
  const pos = [], nor = [], uv = [], idx = [], n = 4;
  list.forEach(([x, z, R, k], e) => { const b = pos.length / 3, ca = Math.cos(e * 1.9) * R, sa = Math.sin(e * 1.9) * R; for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const u = i / n, v = j / n, p = u * 2 - 1, q = v * 2 - 1, X = x + p * ca - q * sa, Z = z + p * sa + q * ca; pos.push(X, ctx.heightAt(X, Z) + 1.2, Z); nor.push(0, 1, 0); uv.push(((k % 2) + u) / 2, 1 - ((k >> 1) + v) / 2); if (i < n && j < n) { const A = b + j * (n + 1) + i; idx.push(A, A + n + 1, A + 1, A + 1, A + n + 1, A + n + 2); } } });
  return drape(pos, nor, uv, null, idx, tex(1024, 1024, (c) => {
    const r = mulberry(21), dot = (x, y, q, col) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); };
    const each = (k, n, pw, fn) => { for (let i = 0; i < n; i++) { const a = r() * TAU, q = Math.pow(r(), pw) * 236; fn((k % 2) * 512 + 256 + Math.cos(a) * q, (k >> 1) * 512 + 256 + Math.sin(a) * q); } };
    each(0, 620, 0.7, (x, y) => { c.fillStyle = ['#ffd3de', '#ffe6ea', '#fbb7c9'][r() * 3 | 0]; c.beginPath(); c.ellipse(x, y, 4 + r() * 3, 2.6 + r() * 1.6, r() * 3, 0, 7); c.fill(); });
    each(1, 74, 0.6, (x, y) => { const q = 3.2 + r() * 1.6; for (let p = 0; p < 6; p++) dot(x + Math.cos(p * 1.047) * q, y + Math.sin(p * 1.047) * q, q * 0.72, '#fffdf2'); dot(x, y, q * 0.7, '#ffcf4a'); });
    each(2, 70, 0.6, (x, y) => { const q = 2.6 + r() * 1.4; if (r() < 0.6) { for (let p = 0; p < 5; p++) dot(x + Math.cos(p * 1.257) * q, y + Math.sin(p * 1.257) * q, q * 0.75, '#ffdc4e'); dot(x, y, q * 0.5, '#f2a52c'); } else for (let p = 0; p < 3; p++) dot(x + Math.cos(p * 2.09) * q * 1.4, y + Math.sin(p * 2.09) * q * 1.4, q * 1.3, 'rgba(66,140,70,0.55)'); });
    c.lineCap = 'round'; each(3, 420, 0.75, (x, y) => { const a = r() * 3; c.strokeStyle = ['#f3d98c', '#e2be66', '#fbe9ae'][r() * 3 | 0]; c.lineWidth = 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); c.stroke(); });
  }));
}
/** Cart tracks: two worn ruts with grass between them. paths: [[[x, z], ...], width] */
function laneMesh(ctx, paths) {
  const pos = [], nor = [], uv = [], col = [], idx = [];
  for (const [P, w] of paths) {
    const curve = new THREE.CatmullRomCurve3(P.map(([x, z]) => new THREE.Vector3(x, 0, z))), L = curve.getLength(), n = Math.ceil(L / 34); let base = pos.length / 3;
    for (let k = 0; k <= n; k++) { const p = curve.getPointAt(k / n), t = curve.getTangentAt(k / n); for (const s of [-1, 0, 1]) { const x = p.x - t.z * s * w / 2, z = p.z + t.x * s * w / 2; pos.push(x, ctx.heightAt(x, z) + 1.9, z); nor.push(0, 1, 0); uv.push((s + 1) / 2, (k / n) * L / 220); col.push(1, 1, 1, k && k < n ? 1 : 0); } if (k) for (const e of [0, 1]) { const A = base + (k - 1) * 3 + e; idx.push(A, A + 1, A + 3, A + 1, A + 4, A + 3); } }
  }
  return drape(pos, nor, uv, col, idx, tex(128, 256, (c, w, h) => {
    const r = mulberry(3); for (let i = 0; i < 420; i++) { const rut = i % 2 ? 0.3 : 0.7, x = (rut + (r() + r() - 1) * 0.2) * w, y = r() * h, q = 4 + r() * 8; c.fillStyle = `rgba(${r() < 0.7 ? '226,202,150' : '205,176,124'},0.5)`; for (const o of [-h, 0, h]) { c.beginPath(); c.ellipse(x, y + o, q * 0.8, q * 1.6, 0, 0, 7); c.fill(); } }
  }, true));
}

/** Adds what the builder holds, piece by piece, each left out of the picture once it is more than `dist` away in the haze. */
function shedFar(scene, b, dist) {
  for (const m of [...b.build().children]) {
    m.geometry.computeBoundingSphere(); const c = m.geometry.boundingSphere.center.clone(), lod = new THREE.LOD();
    m.geometry.translate(-c.x, -c.y, -c.z); lod.position.copy(c); lod.addLevel(m, 0); lod.addLevel(new THREE.Object3D(), dist); scene.add(lod);
  }
}

// ================================================================== the course
export function build(ctx, trackside, anim, scene, look) {
  // three sets of merged pieces: landmarks and trees, far hedgerows, and small things that are not drawn from far away
  const kit = (chunk) => { const b = new Builder({ chunk }); b.heightAt = ctx.heightAt; return b; };
  const big = kit(1050), far = kit(2000), fine = kit(800); let B = big;
  const small = (fn) => { const was = B; B = fine; fn(); B = was; };
  const r = mulberry(90210), half = ctx.half, N = ctx.N; // own dice, so scenery never moves when other modules draw more numbers
  const pick = (a) => a[Math.floor(r() * a.length)], rr = (a, b) => a + (b - a) * r();
  /** Place something `d` units beyond the road edge. side -1 left, 1 right. Its +z side faces the road; turn rotates it. */
  const put = (i, side, d, turn, s, fn) => { const f = ctx.frame(i, side * (half + d)); B.at(f.x, 0, f.z, -f.a + (side > 0 ? Math.PI : 0) + turn, s, fn); return f; };
  const spot = (x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
  const free = (x, z, m) => ctx.near(x, z).d > half + m; // far enough from every stretch of road
  // chevron boards stand on the outside of tight bends: keep the kerb clear there
  const board = (i, side, d) => d < 130 && Math.abs(ctx.curv(i, 6)) > 0.34 && (ctx.curv(i, 6) > 0 ? -1 : 1) === side;

  // ---------------------------------------------------------------- helpers that dress a stretch of verge
  /** Grass tufts along the verge, thickest in clumps. */
  const tufts = (i0, i1, col, { d0 = 24, d1 = 95, n = 2.2, s = 1, cell = LEAF.grass } = {}) => small(() => { for (let i = i0; i < i1; i++) for (const side of [-1, 1]) { if (ctx.inZone(i, null, 2)) continue; const clump = 0.35 + 0.9 * Math.max(0, Math.sin(i * 0.31 + side * 2)); for (let k = 0; k < n * clump; k++) { const d = d0 + (d1 - d0) * r() * r(), q = rr(0.7, 1.25) * s; const f = ctx.frame(i + r(), side * (half + d)); if (free(f.x, f.z, 18)) spot(f.x, f.z, r() * 6, 1, () => B.tuft(col, q, 0, 0, 0, { n: 2, cell })); } } });
  /** A drift of one kind of flower: carpets of little ones with a few big blooms standing in it. */
  const drift = (i, side, d, R, col, flower, { n = 5, big = 6 } = {}) => small(() => {
    const f = ctx.frame(i, side * (half + d)), at = (q, m, fn) => { const a = r() * TAU, x = Math.cos(a) * q * 1.6, z = Math.sin(a) * q * 0.8, cs = Math.cos(f.a), sn = Math.sin(f.a), X = f.x + x * cs - z * sn, Z = f.z + x * sn + z * cs; if (free(X, Z, m)) spot(X, Z, r() * 6, 1, fn); }; // stretched along the road
    for (let k = 0; k < n; k++) at(R * Math.sqrt(r()), 34, () => carpet(B, col, rr(16, 24)));
    if (flower) for (let k = 0; k < big; k++) at(R * Math.sqrt(r()) * 1.1, 24, () => B.at(0, 0, 0, 0, rr(0.85, 1.25), () => flower(B, (r() - 0.5) * 0.4)));
  });
  const hedge = (x0, z0, x1, z1, s = 1, gap = 0) => along(x0, z0, x1, z1, 40 * s, (x, z, ry, L) => { if (r() < gap) return; const q = 19 * s * rr(0.9, 1.12); spot(x, z, ry, 1, () => { B.cyl(C.hedge, q * 0.62, q * 0.62, L + 8, L / 2 + 4, q * 0.42, 0, { rz: Math.PI / 2, seg: 5 }); B.puff(C.hedge, q, 0, q * 0.58, 0, 1.35, 0.85, 0.75, { size: 0.7, core: false, n: 10 }); }); });
  const wall = (i0, i1, side, d) => small(() => { for (let i = i0; i < i1; i += 2) put(i + 1, side, d, 0, 1, () => { B.box(C.stone, 30, 17, 10, 0, -2, 0, { b: 2 }); B.box(C.stoneD, 13, 7, 3, -6 + r() * 12, 3, 4.6); for (let k = 0; k < 3; k++) B.box(k % 2 ? ['#bdb1a0', '#e9dfcc'] : C.stone, 9.4, 6.5, 12, -10 + k * 10, 14 + r() * 1.6, 0, { rz: (r() - 0.5) * 0.25, b: 2.2 }); }); });
  const railFence = (P) => small(() => { for (let k = 0; k + 1 < P.length; k++) along(...P[k], ...P[k + 1], 46, (x, z, ry, L) => spot(x, z, ry, 1, () => { B.cyl(C.wood, 3.2, 2.8, 27, -L / 2, -2, 0, { seg: 7 }); for (const y of [9, 19]) B.box(C.pale, L + 2, 3.4, 2.4, 0, y + (r() - 0.5) * 1.4, 1.6, { rz: (r() - 0.5) * 0.03, b: 0 }); })); });
  /** Animals spread over a paddock, never closer together than `gap`. */
  const flock = (x, z, R, n, fn, gap = 62) => small(() => {
    const placed = []; for (let k = 0, tries = 0; k < n && tries < 200; tries++) { const a = r() * TAU, q = R * (0.2 + tries * 0.006 + 0.8 * r()), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (!free(px, pz, 60) || placed.some((p) => Math.hypot(p[0] - px, p[1] - pz) < gap)) continue; placed.push([px, pz]); const i = k++; spot(px, pz, r() * 6, rr(0.92, 1.1), () => fn(i)); }
  });
  /** A copse: one tall tree, a few shorter ones round it, bushes at the edge. */
  const copse = (x, z, n, s, cols, kind = tree) => { for (let k = 0; k < n; k++) { const a = k * 2.4 + r() * 0.6, q = k ? (52 + 26 * Math.sqrt(k)) * s : 0, px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q * 0.8; if (free(px, pz, 70 + 25 * s)) spot(px, pz, r() * 6, 1, () => kind(B, pick(cols), s * (k ? rr(0.66, 0.92) : 1.18))); } for (let k = 0; k < 2; k++) { const a = r() * 6, px = x + Math.cos(a) * 95 * s, pz = z + Math.sin(a) * 80 * s; if (free(px, pz, 60)) spot(px, pz, r() * 6, 1, () => shrub(B, C.hedge, rr(0.9, 1.3))); } };
  const decals = []; // flat painted patches: [x, z, radius, picture]
  const puffs = [], smoke = (b, x, y, z) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(b.M); for (let k = 0; k < 3; k++) puffs.push({ x: v.x, y: v.y, z: v.z, k: k / 3 }); };

  // ---------------------------------------------------------------- hills: patchwork fields with hedgerows and copses
  const rows = [], mown = [];
  {
    const W = 430, D = 330, X0 = -4000, Z0 = -3400, G = (i, j) => { const x = X0 + i * W, z = Z0 + j * D; return [x + 90 * Math.sin(j * 1.7 + i * 0.6), z + 90 * Math.sin(i * 1.3 + j * 0.4)]; }; // a lattice bent out of true
    const skip = [[1750, 800, 300], [1960, -430, 330], [4170, 2700, 360], [-1400, 1010, 220], [1740, 3850, 230]], ok = ([x, z]) => ctx.dist(x, z) > 500 && !skip.some((q) => Math.hypot(q[0] - x, q[1] - z) < q[2]);
    const crop = [['rows', '#e9cf72'], ['mown', '#b4d96c'], ['rows', '#8cc05a'], ['mown', '#f0dc92'], ['mown', '#a2cf66'], ['rows', '#b9cf63']]; // wheat, hay meadow, young greens, stubble, pasture, barley
    B = far; B.lo = true;
    for (let j = 0; j < 31; j++) for (let i = 0; i < 26; i++) {
      const q = [G(i, j), G(i + 1, j), G(i + 1, j + 1), G(i, j + 1)], mx = (q[0][0] + q[2][0]) / 2, mz = (q[0][1] + q[2][1]) / 2, d = ctx.dist(mx, mz);
      if (d > 2300 || !q.every(ok)) continue;
      const t = r(), hedges = d < 1350;
      if (t < 0.74) { const [k, col] = crop[Math.floor(t / 0.74 * crop.length)], cx = (q[0][0] + q[2][0]) / 2, cz = (q[0][1] + q[2][1]) / 2; (k === 'rows' ? rows : mown).push({ q: q.map(([x, z]) => [x + (cx - x) * 0.07, z + (cz - z) * 0.07]), a: Math.floor(r() * 4) * 0.7 + 0.2, col }); }
      else if (d < 1500) copse(mx, mz, 4, 1.15, [C.oak, C.deep, C.lime]);
      if (hedges) for (const [a, b] of [[q[0], q[1]], [q[0], q[3]]]) { if (r() < 0.27) continue; hedge(a[0], a[1], b[0], b[1], 1.5, 0.08); if (r() < 0.3) { const u = rr(0.2, 0.8), x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; spot(x, z, r() * 6, 1, () => tree(B, pick([C.oak, C.lime]), rr(0.9, 1.25))); } }
    }
    B = big;
  }
  // plots right beside the road, squared up to it
  for (const [i0, i1, side, d0, d1, k, col] of [[470, 516, -1, 135, 400, mown, '#c9da7c'], [652, 682, 1, 125, 330, rows, '#a3cf62'], [854, 932, 1, 96, 330, mown, '#dfe08c'], [1186, 1218, -1, 130, 350, rows, '#c9d36c'], [764, 808, -1, 190, 430, rows, '#a5cc60'], [1010, 1040, 1, 110, 300, mown, '#b4d96c']]) {
    const a = ctx.frame((i0 + i1) / 2).a; k.push({ at: (u, v) => { const f = ctx.frame(i0 + (i1 - i0) * u, side * (half + d0 + (d1 - d0) * v)); return [f.x, f.z]; }, a: k === rows ? a + Math.PI / 2 : a, flip: side < 0, col });
  }
  // young crops standing along the furrows of the plots nearest the road (furrows are 37.5 apart, see FIELD_TEX.rows)
  small(() => { for (const [i0, i1, side, d0, d1, col] of [[652, 682, 1, 125, 250, ['#6aa844', '#c3e077']], [764, 808, -1, 190, 330, ['#6aa844', '#c3e077']], [1186, 1218, -1, 130, 270, ['#7fae48', '#dfe48a']]]) {
    const a = ctx.frame((i0 + i1) / 2).a + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let d = d0 + 24; d < d1; d += 37.5) for (let i = i0 + 2.5; i < i1 - 2.5; i += 1.5) { const f = ctx.frame(i + r() * 0.5, side * (half + d)), u = f.x * ca + f.z * sa, on = (Math.round(u / 37.5 - 0.5) + 0.5) * 37.5 - u; spot(f.x + ca * on, f.z + sa * on, 0, 1, () => B.tuft(col, rr(0.8, 1.15), 0, 0, 0, { n: 2, h: 0.9 })); }
  } });
  scene.add(fieldMesh(ctx, rows, 'rows', 150), fieldMesh(ctx, mown, 'mown', 120));

  // ---------------------------------------------------------------- 1. the village
  {
    spot(1985, -430, 0.3, 1.3, () => church(B)); ctx.mark('church', 1985, -430);
    [[66, 185, 0.12, 0], [80, 215, -0.05, 1], [95, 190, 0.05, 2], [115, 205, -0.05, 1]].forEach(([i, d, t, k]) => { put(i, -1, d, t, 1, () => cottage(B, k, smoke)); small(() => put(i, -1, d, t, 1, () => garden(B, 78, 37, 104, r, k === 1 ? [['#f0c24a', '#fff0a8'], ['#ef7f98', '#ffc9d2']] : [['#df5b4a', '#ff9a7a'], ['#ef7f98', '#ffc9d2']])));  });
    B.lo = true; for (const [x, z, t, k] of [[1500, -560, 0.2, 2], [1700, -620, -0.3, 1], [2240, -470, -0.5, 0], [2380, -560, -0.2, 2]]) spot(x, z, t, 1, () => cottage(B, k, smoke)); B.lo = false;
    copse(1540, -640, 4, 1.2, [C.oak, C.lime]); copse(2200, -620, 4, 1.2, [C.oak, C.deep]); for (const x of [1800, 1845, 2150, 2195]) spot(x, -540, 0, 1, () => poplar(B, C.deep, x % 2 ? 0.9 : 1.05));
    // the green: chestnut, bench, letter box, duck-egg calm grass
    put(104, 1, 190, 0, 1, () => tree(B, C.oak, 1.7)); put(104, 1, 118, 0.1, 1, () => bench(B)); drift(104, 1, 175, 60, ['#dfeec4', '#ffffff'], null, { n: 7 });
    put(111, 1, 82, 0, 1, () => { B.cyl(C.dark, 9, 9, 4); B.cyl(C.red, 8, 8, 33, 0, 4, 0); B.lathe(C.red, [[9.6, 36], [9.6, 39], [6, 43], [0, 44.5]]); B.box('#4a2f33', 9, 1.8, 1, 0, 30, 7.8, { b: 0 }); B.box('#fff6e4', 7, 8, 1, 0, 19, 7.8, { b: 0 }); });
    wall(132, 176, 1, 92); for (const [i, d] of [[140, 210], [158, 250], [170, 180]]) { const f = ctx.frame(i, half + d); copse(f.x, f.z, 3, 1.1, [C.oak, C.lime]); }
    { const f = ctx.frame(152, half + 165); flock(f.x, f.z, 70, 5, (k) => sheep(B, 1.15, k % 2 === 0)); }
    tufts(36, 186, C.grass); for (const [i, s] of [[58, -1], [88, 1], [120, -1], [134, 1], [160, -1], [176, 1]]) drift(i, s, 70, 34, ['#dfeec4', '#ffffff'], daisy, { big: 7 });
  }
  // ---------------------------------------------------------------- 2. the orchard
  {
    const gapL = (i, side) => side > 0 && i > 232; // the ramp gantry and gorge rim want room
    for (const side of [-1, 1]) for (let row = 0; row < 4; row++) for (let i = 190; i <= 254; i += 9) { if (gapL(i, side) && row > 2) continue; const f = ctx.frame(i + (row % 2) * 2, side * (half + 112 + row * 112)); if (!free(f.x, f.z, 95) || ctx.inZone(ctx.near(f.x, f.z).i, 'glide', 4)) continue; spot(f.x, f.z, r() * 6, 1, () => { tree(B, row === 1 ? C.white : C.blossom, rr(0.84, 0.98), { cell: LEAF.blossom, size: 0.6, n: 34, coreCol: '#f9b0c4' }); decals.push([f.x, f.z, 80, 0]); }); }
    for (const [i, s, d] of [[199, -1, 88], [217, 1, 86], [242, -1, 90]]) put(i, s, d, 0.3, 1, () => { crate(B, 0, 0, 0, 0.1, '#e8553f'); crate(B, 27, 0, 3, -0.2, '#f2b63c'); crate(B, 12, 14, 1, 0.3, '#e8553f'); });
    for (const [i, s] of [[208, -1], [226, 1]]) put(i, s, 118, s > 0 ? 0.4 : -0.3, 1, () => B.at(0, 0, 12, 0, 1, () => ladder(B, 78, -0.32)));
    for (let k = 0; k < 4; k++) put(228 + k * 2.4, -1, 84 + (k % 2) * 7, 0.1, 1, () => beehive(B));
    tufts(186, 262, C.grass); for (const [i, s] of [[193, 1], [204, -1], [212, 1], [236, 1], [250, -1]]) drift(i, s, 66, 30, ['#e8b52e', '#ffe873'], buttercup, { big: 5 });
  }
  // ---------------------------------------------------------------- 3. the gorge
  gorge();
  function gorge() {
    // Cliffs in worn layers: walls that follow the edge of the ground all the way round, then stacks standing clear in the water.
    const Z = ctx.glide[0], hole = holePoly(ctx, Z, half + 130), m = hole.length / 2, bank = (a) => a.filter((_, k) => k % 3 === 0 && k < m - 2).concat([a[m - 1]]), across = (a, b) => [0.1, 0.3, 0.5, 0.7, 0.9].map((t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    const LB = bank(hole.slice(0, m)), RB = bank(hole.slice(m)), rim = new THREE.CatmullRomCurve3([...LB, ...across(LB[LB.length - 1], RB[0]), ...RB, ...across(RB[RB.length - 1], LB[0])].map(([x, z]) => new THREE.Vector3(x, 0, z)), true); rim.arcLengthDivisions = 1500;
    const falls = [[322, 40], [338, 24]].map(([i, w]) => { const f = ctx.frame(i, -(half + 130)); return { x: f.x, z: f.z, w }; }), poly = rim.getSpacedPoints(Math.round(rim.getLength() / 18)).slice(0, -1), stacks = [];
    const pts = poly.map(({ x, z }, k) => {
      const a = poly[(k + poly.length - 2) % poly.length], b = poly[(k + 2) % poly.length], L = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, off = standOff(x, z);
      const wet = Math.min(...falls.map((f) => Math.hypot(f.x - x, f.z - z) - f.w)); // the rock is worn smooth and the grass low where a stream goes over
      return { x: x + nx * off, z: z + nz * off, nx, nz, back: off + 26, calm: 0.1 + 0.9 * ss(14, 130, wet), rise: Math.min(ss(half + 36, half + 80, ctx.near(x, z).d), ss(0, 30, wet)) };
    });
    const walls = [{ pts, top: -3, bulge: 24, turf: true }];
    for (const [i, lat, top, q] of [[293, -192, -34, 44], [319, 200, -22, 50], [350, -186, -44, 38], [303, 212, -74, 32], [338, 214, -80, 30]]) {
      const f = ctx.frame(i, lat), n = 14; stacks.push([f.x, f.z, top, q]);
      walls.push({ top, bulge: q * 0.3, pts: Array.from({ length: n }, (_, k) => { const a = -(k / n) * TAU, w = q * (0.92 + 0.12 * Math.sin(k * 2.1 + i)); return { x: f.x + Math.cos(a) * w, z: f.z + Math.sin(a) * w * 0.86, nx: Math.cos(a), nz: Math.sin(a) }; }) });
    }
    scene.add(cliffMesh(walls));
    for (const [x, z, top, q] of stacks) spot(x, z, q, 1, () => {
      B.blob(C.grass, q * 1.26, 0, top - 3, 0, 1.04, 0.22, 0.94, { seed: 1, rough: 0.14 }); for (let k = 0; k < 5; k++) B.frond(C.oak, q * 0.9, Math.cos(k * 1.26) * q * 0.72, top + 2, -Math.sin(k * 1.26) * q * 0.72, { ry: k * 1.26, rise: 0.1, droop: 1.8, wide: 0.7, cell: LEAF.broad, segs: 2 });
      if (q > 35) B.at(0, top + 3, 0, 0, q / 74, () => tree(B, C.oak, 1)); else crown(B, C.hedge, 15, 4, top + 9, 0, 1.2, 0.85, 1, LEAFY); for (let k = 0; k < 3; k++) B.blob(C.rock, 13, Math.cos(k * 2) * q * 1.4, -168, Math.sin(k * 2) * q * 1.3, 1.3, 0.7, 1, { seed: k, rough: 0.3 });
    });
    // ferns spilling over the grass edge and bushes just behind it
    pts.forEach((p, k) => {
      if (p.calm < 0.7 || p.rise < 0.9) return;
      if (k % 9 === 4) for (const e of [-13, 0, 13]) spot(p.x + p.nx * (p.brow - 7) - p.nz * e, p.z + p.nz * (p.brow - 7) + p.nx * e, 0, 1, () => B.frond(C.oak, rr(34, 52), 0, 1, 0, { ry: -Math.atan2(p.nz, p.nx) + rr(-0.4, 0.4), rise: 0.15, droop: 1.8, wide: 0.62, cell: LEAF.broad, segs: 3 }));
      if (k % 8 === 0 && r() < 0.7) spot(p.x - p.nx * (p.back + 16), p.z - p.nz * (p.back + 16), r() * 6, 1, () => shrub(B, C.hedge, rr(0.8, 1.2)));
    });
    // surf along the foot of the walls: ribbon of [near edge, far edge] pairs, u running 0-1 away from the rock
    const surf = { pos: [], uv: [], idx: [] }, ribbon = (n, at) => { const b = surf.pos.length / 3; for (let k = 0; k <= n; k++) { const [x0, z0, x1, z1, v] = at(k); surf.pos.push(x0, BED + 3.4, z0, x1, BED + 3.4, z1); surf.uv.push(0, v, 1, v); if (k) { const A = b + k * 2 - 2; surf.idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); } } };
    ribbon(pts.length, (k) => { const p = pts[k % pts.length], e = [p.foot - 6, p.foot + 34]; return [p.x + p.nx * e[0], p.z + p.nz * e[0], p.x + p.nx * e[1], p.z + p.nz * e[1], k * 18]; });
    // two brooks: each wells up in a stony pool in the lawn, winds to the edge, rounds the lip and falls
    const wet = { pos: [], uv: [], idx: [] };
    for (const f of falls) {
      const p = pts.reduce((a, q) => (Math.hypot(q.x - f.x, q.z - f.z) < Math.hypot(a.x - f.x, a.z - f.z) ? q : a)), w = f.w, lip = p.brow, src = -150 - w, tx = -p.nz, tz = p.nx, b = wet.pos.length / 3; let v = 0, last;
      const wind = (d) => 26 * Math.sin((d - lip) / 58) * ss(lip, lip - 90, d), course = []; // [distance out from the wall, height, half width]
      for (let k = 0; k <= 5; k++) { const a = (k / 5) * Math.PI * 0.72; course.push([src + w * 1.3 * (1 - Math.cos(a)), 1.7, Math.max(1, w * 1.25 * Math.sin(a))]); }
      for (let d = src + w * 2.5; d < lip - 16; d += 18) course.push([d, 1.7, w * (0.62 + 0.38 * ss(-90, lip, d))]);
      course.push([lip - 7, 2, w], [lip, 0.2, w], [lip + 5, -7, w * 1.01], [lip + 10, -28, w * 1.03], [lip + 15, -70, w * 1.08], [lip + 20, -122, w * 1.16], [lip + 25, BED, w * 1.26]);
      course.forEach(([d, y, q], k) => {
        if (k) v += Math.hypot(d - last[0], y - last[1]); last = [d, y]; const x = p.x + p.nx * d + tx * wind(d), z = p.z + p.nz * d + tz * wind(d), g = d < lip - 10 ? ctx.heightAt(x, z) : 0;
        for (const e of [-1, -0.5, 0, 0.5, 1]) { const bow = d > lip ? (1 - e * e) * 5 : 0; wet.pos.push(x + tx * q * e + p.nx * bow, y + g, z + tz * q * e + p.nz * bow); wet.uv.push(e * 40, v * 1.4); }
        if (k) for (let e = 0; e < 4; e++) { const A = b + (k - 1) * 5 + e; wet.idx.push(A, A + 1, A + 5, A + 1, A + 6, A + 5); }
        if (d < lip - 6) small(() => { for (const e of [-1, 1]) { const X = x + tx * (q + 4) * e, Z = z + tz * (q + 4) * e; spot(X, Z, r() * 6, 1, () => { if (r() < 0.62) rock(B, C.rock[0], rr(0.42, 0.72), C.rock[1]); if (r() < 0.6) B.tuft(r() < 0.4 ? C.reed : C.grass, rr(1.2, 1.7), rr(-6, 6), 0, rr(-6, 6), { cell: r() < 0.4 ? LEAF.reed : LEAF.grass, n: 2, h: 1.2 }); }); } });
      });
      const ry = -Math.atan2(tz, tx), foot = lip + 27;
      spot(p.x, p.z, ry, 1, () => { // local x runs along the wall, -z out over the water
        for (const e of [-1, 1]) B.blob(C.rock, 17, e * (w + 13), -1, -(lip - 10), 1.1, 0.8, 1.2, { seed: 3, rough: 0.3 });
        for (let k = 0; k < 9; k++) { const e = (k / 8 - 0.5) * 2; B.sph('#ffffff', rr(9, 15), e * w * 1.2, BED + 4 + rr(0, 5), -(foot + (1 - e * e) * 9 + rr(-3, 3)), 1.25, 0.62, 1.05, { glow: true }); }
        for (let k = 0; k < 7; k++) B.sph('#ffffff', rr(3, 4.6), (k / 6 - 0.5) * 2 * w * 0.94, 0.4, -(lip + 1), 1.5, 0.55, 0.8, { glow: true }); // the crest breaking white
      });
      ribbon(16, (k) => { const a = (k / 16) * Math.PI, c = Math.cos(a), h = Math.sin(a), at = (q) => [p.x + p.nx * (foot + h * q * 0.8) + tx * c * q, p.z + p.nz * (foot + h * q * 0.8) + tz * c * q]; return [...at(w * 1.9 + 34), ...at(w * 1.2), k * 20]; }); // rings spreading from the splash
    }
    const mesh = (q, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(q.uv, 2)); g.setIndex(q.idx); mat.side = THREE.DoubleSide; scene.add(new THREE.Mesh(g, mat)); };
    mesh(wet, waterMaterial({ deep: '#58bfdc', light: '#c4f2f2', foam: '#ffffff' }, { space: 'uv', half: 40, flow: 230, scale: 0.8 })); mesh(surf, shoreMaterial('#ffffff'));
    for (const [i, s, n] of [[282, -1, 3], [312, -1, 4], [352, -1, 4], [290, 1, 3], [330, 1, 4], [362, 1, 3]]) { const f = ctx.frame(i, s * (half + 280)); copse(f.x, f.z, n, 1.15, [C.oak, C.deep, C.lime]); }
  }
  // ---------------------------------------------------------------- 4. the farm
  {
    spot(4150, 2720, Math.PI + 0.12, 1.12, () => barn(B)); spot(4310, 2700, Math.PI, 1.05, () => silo(B)); ctx.mark('barn', 4150, 2720);
    spot(3800, 2920, Math.PI * 0.86, 1.1, () => { cottage(B, 1, smoke); garden(B, 80, 37, 100, r, [['#df5b4a', '#ff9a7a'], ['#f0c24a', '#fff0a8']]); });
    put(462, -1, 96, 0.35, 1.1, () => haycart(B)); spot(4265, 2520, 2.2, 1.15, () => tractor(B)); flock(4120, 2540, 60, 6, (k) => hen(B, 1.25, k % 3 ? undefined : ['#e9d8c6', '#fffaf0']), 26);
    copse(4440, 2860, 4, 1.25, [C.oak, C.deep]); copse(3980, 2900, 3, 1.1, [C.lime, C.oak]);
    // wheat on the outside, thick at the edge, poppies where the plough missed
    small(() => { for (let i = 378; i < 436; i += 1) for (let row = 0; row < 11; row++) { const f = ctx.frame(i + (row % 2) * 0.5, -(half + 76 + row * 26 + r() * 6)); if (free(f.x, f.z, 70)) spot(f.x, f.z, -f.a + (r() - 0.5) * 0.5, 1, () => { B.card(C.wheat, 40, rr(30, 37), 0, -2, 0, { sway: 0.8 }); B.card(C.wheat, 34, rr(26, 34), 3, -2, 8, { ry: 1.4, sway: 0.8 }); }); } });
    for (const i of [384, 398, 413, 428]) drift(i, -1, 62, 20, ['#d8452e', '#ff6148'], poppy, { n: 2, big: 5 });
    // cows behind a rail fence on the inside
    railFence([382, 394, 406, 418, 430, 442, 454, 466].map((i) => { const f = ctx.frame(i, half + 92); return [f.x, f.z]; }));
    { const f = ctx.frame(402, half + 240); flock(f.x, f.z, 100, 4, (k) => cow(B, 1.1, k % 2 === 1, k % 3 ? '#8d5a47' : '#5d4a52')); const g = ctx.frame(446, half + 220); flock(g.x, g.z, 70, 2, (k) => cow(B, 1.1, k % 2 === 0)); }
    for (const [i, d] of [[416, 300], [388, 330], [462, 320]]) { const f = ctx.frame(i, half + d); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
    put(424, 1, 200, 0.4, 1, () => { haybale(B, 1.2); B.at(46, 0, 8, 0.2, 1, () => haybale(B, 1.2)); B.at(22, 37, 4, 0.1, 1, () => haybale(B, 1.15)); });
    tufts(375, 492, C.grass);
  }
  // ---------------------------------------------------------------- 5. poppies under the windmill
  const mill = { x: 1750, z: 800, ry: 0.55 };
  {
    const s = 1.25, y = ctx.heightAt(mill.x, mill.z); spot(mill.x, mill.z, mill.ry, s, () => windmill(B)); ctx.mark('windmill', mill.x, mill.z);
    const sails = swarm(sailGeo(), [{ x: mill.x + Math.sin(mill.ry) * 48 * s, y: y + 134 * s, z: mill.z + Math.cos(mill.ry) * 48 * s, ry: mill.ry, s }], (it, t, o) => { o.rz = -t * 0.55; }); anim.push(sails.update); scene.add(sails.mesh);
    spot(1880, 905, 0.4, 0.95, () => cottage(B, 1, smoke)); for (const [x, z] of [[1640, 900], [1610, 860], [1930, 830]]) spot(x, z, r() * 6, 1, () => tree(B, C.oak, 0.9)); flock(1800, 985, 90, 6, (k) => sheep(B, 1.2, k % 2 === 0));
    small(() => { for (let i = 500; i < 596; i += 2.3) for (let k = 0; k < 5; k++) { // drifts, not an even spread
      const d = 60 + 320 * Math.pow(r(), 1.25), f = ctx.frame(i, half + d); if (!free(f.x, f.z, 50) || board(i, 1, d)) continue;
      const thick = Math.sin(f.x / 88) + Math.sin(f.z / 71 + 1.4) + Math.sin((f.x + f.z) / 190);
      spot(f.x, f.z, r() * 6, 1, () => { if (thick > -0.5) carpet(B, ['#d8452e', '#ff6148'], rr(20, 30), 8); B.tuft(C.tall, rr(1, 1.5), 12, 0, 6); });
      if (d < 135 && thick > -0.2) for (let e = 0; e < 2; e++) { const x = f.x + rr(-26, 26), z = f.z + rr(-26, 26); if (free(x, z, 50)) spot(x, z, r() * 6, rr(0.95, 1.4), () => poppy(B, (r() - 0.5) * 0.4)); }
    } });
    for (const [i, d, t] of [[474, 190, 0.4], [482, 300, 1.7], [491, 215, 2.7], [500, 330, 0.9]]) put(i, -1, d, t, 1, () => haybale(B, 1.25));
    wall(494, 540, -1, 88); for (const [i, d] of [[512, 430], [545, 240], [566, 200], [590, 260]]) { const f = ctx.frame(i, -(half + d)); copse(f.x, f.z, 3, 1.15, [C.oak, C.lime, C.deep]); }
    for (const i of [548, 572, 598, 616, 634]) drift(i, -1, 72, 36, ['#dfeec4', '#ffffff'], daisy, { big: 8 });
    for (const [i, d] of [[612, 200], [640, 260], [664, 220]]) { const f = ctx.frame(i, half + d); copse(f.x, f.z, 3, 1.05, [C.lime, C.oak]); }
    tufts(490, 650, C.tall, { n: 2, s: 1.15 });
  }
  // ---------------------------------------------------------------- 6. the creek
  {
    { const f = ctx.frame(758, 0); spot(f.x, f.z, -f.a + Math.PI / 2, 1, () => bridge(B, half, r)); ctx.mark('bridge', f.x, f.z); }
    small(() => { for (let i = 692; i < 819; i += 1.6) for (const side of [-1, 1]) { const c = Math.sin(i * 0.33 + side) + Math.sin(i * 0.13 + side * 3); if (c < 0.1) continue; const f = ctx.frame(i, side * (half + rr(24, 36))); spot(f.x, f.z, r() * 6, 1, () => B.tuft(C.reed, rr(1.5, 2.3), 0, 3, 0, { cell: LEAF.reed, n: 2, h: 1.25 })); } });
    for (const [i, s, q] of [[704, 1, 1.15], [729, -1, 1.25], [741, 1, 1], [782, 1, 1.2], [796, -1, 1.1], [812, 1, 0.95]]) put(i, s, 146, 0, 1, () => willow(B, r, q));
    small(() => { for (let i = 696; i < 818; i += 9) for (const s of [-1, 1]) if (r() < 0.62) put(i, s, rr(34, 58), r() * 6, 1, () => rock(B, C.rock[0], rr(0.6, 1), C.rock[1])); });
    { const f = ctx.frame(742, -(half + 270)); flock(f.x, f.z, 70, 5, (k) => sheep(B, 1.2, k % 2 === 0)); }
    // jetty with a red rowing boat drawn up beside it
    put(716, 1, 30, 0, 1, () => { for (const x of [-11, 11]) for (const z of [-20, 2, 24]) B.cyl(C.wood, 2.8, 2.8, 24, x, -9, z, { seg: 7 }); for (let z = -26; z < 14; z += 7) B.box(C.pale, 30, 2.4, 6.2, 0, 11, z, { b: 0 }); });
    put(711, 1, 48, 0.5, 1.1, () => { slab(B, C.red, [[-34, 14], [-24, 1], [24, 1], [34, 14]], 21, 0, 6, 0); slab(B, '#fff6e4', [[-36, 12], [36, 12], [36, 15], [-36, 15]], 24, 0, 6, 0); B.box('#8a4a40', 58, 1, 17, 0, 20.4, 0, { b: 0 }); for (const x of [-12, 12]) B.box(C.pale, 7, 2, 22, x, 21, 0); B.box(C.pale, 60, 1.8, 2, 4, 23, 7, { ry: 0.2, b: 0 }); });
    for (const i of [668, 680, 726, 786, 826, 838]) for (const s of [-1, 1]) if (r() < 0.8) drift(i, s, i > 688 && i < 822 ? 150 : 72, 34, ['#6f8be0', '#aebfff'], null, { n: 5 });
    for (const [i, s, d] of [[676, -1, 230], [690, -1, 330], [722, -1, 330], [716, 1, 330], [815, -1, 300], [836, 1, 230]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime, C.deep]); }
    spot(1730, 3830, 2.85, 1.15, () => { cottage(B, 0, smoke); garden(B, 80, 37, 104, r, [['#df5b4a', '#ff9a7a'], ['#f0c24a', '#fff0a8']]); }); for (const x of [1560, 1605, 1880, 1925]) spot(x, 3890, 0, 1, () => poplar(B, C.deep, 1.1)); // the ferryman's cottage, straight ahead as you leave the water
    tufts(650, 688, C.grass); tufts(822, 852, C.grass);
  }
  // ---------------------------------------------------------------- 7. hay meadow and the old oak
  {
    spot(70, 3215, 0.4, 1.12, () => oak(B)); ctx.mark('oak', 70, 3215);
    spot(165, 3270, 0.3, 1, () => { B.box(C.red, 58, 1, 44, 0, 0, 0, { b: 0 }); for (const k of [-1, 0, 1]) { B.box(C.cream, 58, 0.5, 5, 0, 0.8, k * 14, { b: 0 }); B.box(C.cream, 5, 0.5, 44, k * 18, 0.9, 0, { b: 0 }); } B.box(C.pale, 17, 10, 12, 12, 1, -8, { b: 2.5 }); B.tor(C.wood, 7, 1, 12, 10, -8, { arc: Math.PI, seg: 12 }); B.sph(C.poppy, 3, -6, 3.6, 6); B.sph(C.yolk, 3, -12, 3.6, 2); B.cyl('#fffaf0', 7, 7, 1.4, -10, 1, 4, { seg: 14 }); });
    for (const [i, d, t] of [[858, 130, 0.5], [866, 210, 1.2], [873, 120, 2.6], [884, 250, 0.2], [893, 150, 1.8], [905, 220, 0.9], [914, 130, 2.2]]) put(i, 1, d, t, 1, () => haybale(B, 1.25));
    put(880, 1, 170, 0.5, 1.15, () => haycart(B)); { const f = ctx.frame(886, -(half + 170)); flock(f.x, f.z, 85, 6, (k) => sheep(B, 1.2, k % 2 === 0)); }
    railFence([852, 864, 876, 888, 900, 912, 924].map((i) => { const f = ctx.frame(i, -(half + 88)); return [f.x, f.z]; }));
    for (const [i, s, d] of [[862, -1, 260], [908, -1, 270], [930, -1, 220], [936, 1, 150]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
    tufts(852, 946, C.tall); for (const [i, s] of [[860, 1], [880, 1], [900, 1], [922, 1], [870, -1], [916, -1]]) drift(i, s, 66, 32, ['#dfeec4', '#ffffff'], daisy, { big: 7 });
  }
  // ---------------------------------------------------------------- 8. sunflowers on the long bend
  {
    small(() => { for (let j = 0; j < 11; j++) for (let k = 0; k < 22; k++) { const x = -800 + k * 37 + (j % 2) * 10 + rr(-4, 4), z = 3775 + j * 36 + (x + 400) * -0.12; if (free(x, z, 78) && Math.hypot(x + 380, z - 3830) > 34) spot(x, z, 1.95, rr(1.15, 1.45), () => sunflower(B, r, 1, j < 5)); } }); // all looking back up the road, towards the sun
    spot(-380, 3830, 1.9, 1.35, () => scarecrow(B)); ctx.mark('scarecrow', -380, 3830);
    for (const [i, d] of [[984, 180], [1004, 230], [1026, 170]]) { const f = ctx.frame(i, half + d); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
    put(1006, -1, 92, -0.35, 1.15, () => stall(B, r)); for (let k = 0; k < 7; k++) put(1000 + k * 4.4, -1, 215, 0, 1, () => poplar(B, C.deep, rr(1, 1.2))); // a row of poplars behind the stall
    { const f = ctx.frame(1026, -(half + 160)); flock(f.x, f.z, 62, 4, (k) => cow(B, 1.1, k % 2 === 0)); }
    tufts(946, 1050, C.grass); for (const [i, s] of [[962, 1], [990, 1], [1012, -1], [1036, 1]]) drift(i, s, 74, 34, ['#e8b52e', '#ffe873'], buttercup, { big: 6 });
  }
  // ---------------------------------------------------------------- 9. the birch wood
  {
    for (let i = 1050; i < 1142; i += 3.4) for (const side of [-1, 1]) for (let k = 0; k < 3; k++) { if (k === 2 && r() < 0.5) continue; const d = 100 + k * 95 + r() * 70, f = ctx.frame(i, side * (half + d)); if (free(f.x, f.z, 92)) { B.lo = k > 0; spot(f.x, f.z, r() * 6, 1, () => ((k + i | 0) % 3 ? birch(B, pick([C.lime, C.oak]), rr(0.95, 1.25), (r() - 0.5) * 0.14) : tree(B, C.deep, rr(1, 1.3)))); B.lo = false; } }
    small(() => { for (let i = 1052; i < 1140; i += 2.1) for (const side of [-1, 1]) { const f = ctx.frame(i, side * (half + rr(48, 130))); if (free(f.x, f.z, 45)) spot(f.x, f.z, r() * 6, 1, () => B.tuft(C.fern, rr(1.3, 1.9), 0, 0, 0, { n: 3, cell: LEAF.fern })); } });
    small(() => { for (const [i, s] of [[1058, 1], [1074, -1], [1092, 1], [1118, 1], [1130, -1]]) { put(i, s, 74, 0, rr(0.95, 1.15), () => { toadstool(B, 1); B.at(24, 0, 10, 1, 0.62, () => toadstool(B, 1)); B.at(-17, 0, 14, 2, 0.45, () => toadstool(B, 1)); }); } });
    small(() => { for (const [i, s] of [[1066, -1], [1084, 1], [1108, -1], [1124, 1]]) for (let k = 0; k < 6; k++) put(i + rr(-2, 2), s, rr(62, 104), 0, rr(0.85, 1.2), () => foxglove(B, r)); });
    put(1100, -1, 80, 0.2, 1, () => { B.cyl(C.bark, 13, 12, 78, -39, 12, 0, { rz: -Math.PI / 2, seg: 12 }); B.cyl(C.pale, 11, 11, 2, 38, 12, 0, { rz: -Math.PI / 2, seg: 12 }); crown(B, C.grass, 12, -14, 22, 2, 1.6, 0.4, 0.9, LEAFY); });
  }
  // ---------------------------------------------------------------- 10. balloon green, then home to the fair
  {
    const sites = [{ x: -1400, z: 1010, y: 132, s: 1.25, tied: true }, { x: -2300, z: 1500, y: 250, s: 1.6 }, { x: 2600, z: -1500, y: 240, s: 1.6 }, { x: 5300, z: 2300, y: 250, s: 1.6 }, { x: 600, z: 1500, y: 230, s: 1.4 }]; ctx.mark('balloon', -1400, 1010);
    const fly = swarm(balloonGeo(), sites.map((p, k) => ({ ...p, y: p.y + ctx.heightAt(p.x, p.z), ry: k, ph: k * 1.7 })), (it, t, o) => { o.y += Math.sin(t * 0.6 + it.ph) * (it.tied ? 4 : 12); if (it.tied) o.rz = Math.sin(t * 0.7) * 0.03; else { o.x += Math.sin(t * 0.06 + it.ph) * 60; o.ry += t * 0.04; } }); anim.push(fly.update); scene.add(fly.mesh);
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; spot(-1400 + Math.cos(a) * 80, 1010 + Math.sin(a) * 80, 0, 1, () => { B.cone(C.wood, 3, 14); B.sph(C.pale, 7, 7, 5, 0, 1, 0.9, 1); }); }
    spot(-1500, 1130, 0.9, 1, () => marquee(B, 90, 64)); spot(-1300, 1150, 0.4, 1, () => { crate(B, 0, 0, 0, 0.2); crate(B, 28, 0, 6, -0.3); });
    for (const [i, s, d] of [[1150, 1, 200], [1168, 1, 330], [1200, 1, 330], [1220, 1, 260], [1206, -1, 200], [1226, -1, 230], [1244, -1, 200]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
    { const f = ctx.frame(1186, half + 165); flock(f.x, f.z, 85, 5, (k) => sheep(B, 1.2, k % 2 === 0)); }
    for (const [i, s] of [[1146, -1], [1154, 1], [1168, 1], [1198, -1], [1212, 1], [1230, -1], [1246, 1]]) drift(i, s, 72, 38, i % 4 ? ['#e8b52e', '#ffe873'] : ['#dfeec4', '#ffffff'], i % 4 ? buttercup : daisy, { big: 7, n: 6 });
    tufts(1141, 1262, C.grass);
    for (const [x, z, t] of [[-560, -330, 0.5], [-400, -400, 0.1], [-690, -210, 0.9]]) spot(x, z, t, 1.05, () => marquee(B)); copse(-820, -420, 4, 1.2, [C.oak, C.deep]); copse(-300, -560, 4, 1.2, [C.oak, C.lime]);
    copse(420, -480, 5, 1.2, [C.oak, C.lime]); copse(760, 330, 4, 1.15, [C.oak, C.deep]); copse(300, 420, 4, 1.2, [C.oak, C.lime]);
  }

  // daisies and buttercups sprinkled in the lawns, a few at a time
  for (let i = 0; i < N; i += 7) for (const side of [-1, 1]) if (r() < 0.75 && !ctx.inZone(i, null, 4)) { const d = rr(110, 300), f = ctx.frame(i, side * (half + d)); if (free(f.x, f.z, 95)) decals.push([f.x, f.z, rr(70, 105), i > 186 && i < 262 ? 2 : r() < 0.6 ? 1 : 2]); }
  for (const [x, z, R] of [[4150, 2590, 90], [4210, 2570, 80]]) decals.push([x, z, R, 3]);
  scene.add(far.build()); shedFar(scene, big, 3200); shedFar(scene, fine, 1600);
  scene.add(patchMesh(ctx, decals));
  const edge = (i, side, d) => { const f = ctx.frame(i, side * (half + d)); return [f.x, f.z]; };
  scene.add(laneMesh(ctx, [
    [[edge(134, -1, 46), [1990, -240], [2060, -330], [2200, -380], [2330, -450], [2600, -640], [2900, -900]], 46], // village street
    [[edge(441, -1, 52), [4130, 2480], [4140, 2660]], 60], [[[4130, 2560], [4260, 2600], [4500, 2560], [4900, 2380]], 46], // farm yard
    [[edge(758, -1, 360), [2400, 2285], [2492, 2221]], 46], [[edge(758, 1, 360), [1380, 2995], [1322, 3090], [1306, 3200], [1335, 3312]], 46], // over the stone bridge, from one stretch of road to the next
    [[edge(637, 1, 44), [1930, 1180], [1920, 1050], [1790, 900]], 40], // up to the mill
  ]));
  if (puffs.length) { const sm = swarm(proto((b) => { b.sph('#ffffff', 8, 0, 0, 0); b.sph('#ffffff', 6, 7, 3, 2); b.sph('#ffffff', 5.4, -6, 2, -3); }), puffs, (it, t, o) => { const u = (t * 0.12 + it.k) % 1; o.y = it.y + u * 62; o.x = it.x + u * u * 26; o.s = Math.sin(Math.min(1, u * 1.15) * Math.PI) * (0.4 + u * 0.75) + 0.001; }, { material: paint({ color: '#ffffff' }, { grain: 0 }) }); anim.push(sm.update); scene.add(sm.mesh); }
  // swallows wheeling over the roofs: one V-shaped body each, flapped by squashing it up and down
  const flocks = []; for (const [x, z, y] of [[1950, -330, 190], [1650, 2950, 170], [3950, 2650, 200], [-1250, 1200, 190]]) for (let k = 0; k < 3; k++) flocks.push({ cx: x, cz: z, x: 0, y: y + k * 9, z: 0, R: 150 + k * 55, ph: k * 1.4 + x, s: 1 });
  const wing = proto((b) => { b.sph('#6d74a6', 3.4, 0, 0, 0, 2.2, 0.8, 0.8); b.sph('#fff6ea', 2.6, 1, -1, 0, 2, 0.7, 0.8); for (const s of [-1, 1]) { b.cone('#6d74a6', 3.6, 15, 0, 0, s * 2, { rx: s * 1.15, sq: 1, seg: 5 }); b.cone('#6d74a6', 1.2, 7, -6, 0, 0, { rz: Math.PI / 2, ry: s * 0.35, seg: 4 }); } });
  const sw = swarm(wing, flocks, (it, t, o) => { const a = it.ph + t * 0.35; o.x = it.cx + Math.cos(a) * it.R; o.z = it.cz + Math.sin(a) * it.R; o.y = it.y + Math.sin(t * 0.9 + it.ph) * 14; o.ry = -a - Math.PI / 2; o.rx = 0.35; o.sy = Math.sin(t * 9 + it.ph * 5); }); anim.push(sw.update); scene.add(sw.mesh);
}
