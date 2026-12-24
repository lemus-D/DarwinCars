// Sunny Meadow: a lap through early-summer farm country. The lap is a string of places, each with one landmark that sits
// where the road points before it bends away:
//   village (30-185) church and cottages    orchard (186-262) blossom rows      gorge (263-374) waterfalls under the glide
//   farm (375-490) red barn, wheat          poppies (490-650) windmill hill     creek (650-850) stone bridge, willows
//   hay meadow (850-945) the old oak        sunflowers (945-1045) scarecrow     wood (1046-1140), balloon green (1141-1262)
import * as THREE from 'three';
import { Builder, LEAF, tex, paint, proto, swarm, mulberry } from '../kit.js';
import { waterMaterial } from '../shade.js';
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
/** Leaf mass like B.puff, but round a much lighter core: a wood is mostly crowns, and nobody sees their insides. */
function crown(B, col, r, x, y, z, sx, sy, sz, o = LEAFY) {
  const k = 0.8 * r, c = o.coreCol ? [o.coreCol, o.coreCol] : col; B.lathe(c, [[0, -k * sy], [k * 0.78, -k * 0.62 * sy], [k, 0], [k * 0.72, k * 0.68 * sy], [0, k * sy]], x, y, z, { sx, sz, seg: B.lo ? 5 : 7 });
  B.puff(col, r, x, y, z, sx, sy, sz, { ...o, core: false });
}
function trunk(B, col, s, h = 58, r = 1) { B.lathe(col, B.lo ? [[10 * r * s, -3], [5.6 * r * s, h * 0.45 * s], [7 * r * s, h * s]] : [[13 * r * s, -3], [7.6 * r * s, 7 * s], [5.6 * r * s, h * 0.45 * s], [5.2 * r * s, h * 0.8 * s], [7.5 * r * s, h * s]], 0, 0, 0, { seg: B.lo ? 5 : 9 }); }
/** Broad garden tree: one big crown, two shoulders, one tuft on top, never quite symmetrical. */
function tree(B, col, s = 1, o = LEAFY) {
  trunk(B, C.bark, s);
  crown(B, col, 40 * s, 0, 80 * s, 0, 1.12, 0.84, 1.08, o); crown(B, col, 27 * s, 30 * s, 66 * s, 8 * s, 1.08, 0.8, 1, o);
  if (!B.lo) crown(B, col, 24 * s, -29 * s, 71 * s, -6 * s, 1.05, 0.82, 1, o);
  crown(B, col, 25 * s, 6 * s, 108 * s, 2 * s, 1.1, 0.8, 1.05, o);
}
function poplar(B, col, s = 1) { trunk(B, C.bark, s * 0.7, 40); [[24, 46, 0.8, 1.25], [23, 78, 0.78, 1.35], [18, 112, 0.74, 1.4], [11, 142, 0.7, 1.7]].forEach(([q, y, w, h], k) => crown(B, col, q * s, (k % 2 ? 2 : -2) * s, y * s, 0, w, h, w, { size: 0.44, n: 26 - k * 4 })); }
function birch(B, col, s = 1, lean = 0) {
  B.lathe(C.birch, [[8 * s, -3], [5 * s, 8 * s], [4 * s, 60 * s], [2.4 * s, 112 * s]], 0, 0, 0, { seg: 8, rz: lean });
  for (const y of [18, 33, 41, 58, 72]) B.lathe('#7d6b66', [[(5 - y * 0.012) * s, y * s], [(5 - y * 0.012) * s, (y + 2.4) * s]], 0, 0, 0, { seg: 8, rz: lean });
  const L = (y) => -Math.sin(lean) * y * s;
  crown(B, col, 27 * s, L(84) + 6 * s, 84 * s, 0, 1.1, 0.8, 1, LEAFY); crown(B, col, 23 * s, L(108) - 9 * s, 106 * s, 5 * s, 1, 0.85, 1, LEAFY); crown(B, col, 17 * s, L(130), 128 * s, 0, 0.95, 0.95, 0.95, LEAFY);
}
function willow(B, r, s = 1) {
  B.lathe(C.bark, [[19 * s, -3], [12 * s, 8 * s], [9 * s, 34 * s], [11 * s, 60 * s], [16 * s, 74 * s]], 0, 0, 0, { rz: 0.06 });
  crown(B, C.willow, 46 * s, 0, 96 * s, 0, 1.25, 0.72, 1.2, LEAFY); crown(B, C.willow, 28 * s, 12 * s, 122 * s, 4 * s, 1.2, 0.7, 1.1, LEAFY);
  for (let k = 0; k < 30; k++) { const a = (k / 30) * TAU * 3 + r() * 0.2, q = [58, 47, 30][k % 3] * s, y = (106 - (k % 3 === 0 ? 14 : 2)) * s; B.card([C.willow[1], '#8fbe52'], (38 + r() * 12) * s, -(58 + r() * 34) * s, Math.cos(a) * q, y, Math.sin(a) * q, { cell: LEAF.grass, ry: Math.PI / 2 - a, sway: 0.4 }); } // curtains of hanging twigs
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
  crown(B, ['#e3d6d2', '#fffdf6'], 12 * s, 0, 16 * s, 0, 1.25, 0.95, 1, { cell: LEAF.cotton, n: 14, size: 0.62, sway: 0, coreCol: '#f3ebe2' });
  const hx = graze ? 19 : 17, hy = graze ? 8 : 21; B.sph('#6a5560', 5.6 * s, hx * s, hy * s, 0, 1.15, 1, 0.86); B.sph(['#e3d6d2', '#fffdf6'], 4.6 * s, (hx - 2) * s, (hy + 4.6) * s, 0, 1, 0.7, 1);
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
  const st = ['#b9a990', '#ece0c6'], W = half + 34, deck = (x) => 172 * Math.pow(Math.cos(Math.min(1, Math.abs(x) / 560) * Math.PI / 2), 1.15), arch = [], top = [];
  for (let k = 0; k <= 18; k++) { const t = (k / 18) * Math.PI; arch.push([Math.cos(t) * W, 88 + Math.sin(t) * 58]); }
  for (let k = 0; k <= 20; k++) top.push([540 - k * 54, deck(540 - k * 54)]);
  slab(B, st, [[540, -8], ...top, [-540, -8], [-W, -8], ...arch.slice().reverse(), [W, -8]], 58);
  for (const s of [-1, 1]) { // parapets, coping, the ring of arch stones and a string course
    for (let k = 0; k < 20; k++) { const x = -513 + k * 54, y0 = deck(x - 27), y1 = deck(x + 27), a = Math.atan2(y1 - y0, 54); if (deck(x) < 12) continue; B.box(st, 57, 13, 8, x, (y0 + y1) / 2 - 2, s * 27, { rz: a }); B.box(C.stoneD, 57, 4, 11, x - Math.sin(a) * 11, (y0 + y1) / 2 + 9, s * 27, { rz: a }); }
    const rim = (k, out) => { const t = (k / 23) * Math.PI, nx = Math.cos(t) * 58, ny = Math.sin(t) * W, L = Math.hypot(nx, ny); return [Math.cos(t) * W + (nx / L) * out, 88 + Math.sin(t) * 58 + (ny / L) * out]; };
    for (let k = 0; k < 23; k++) slab(B, k === 11 ? C.stone : k % 2 ? ['#c9b89c', '#fbf0d8'] : ['#b7a78e', '#e2d6bc'], [rim(k, 0), rim(k, k === 11 ? 24 : 18), rim(k + 1, k === 11 ? 24 : 18), rim(k + 1, 0)], 5, 0, 0, s * 29.6);
    for (const x of [-1, 1]) { for (let y = 2; y < 84; y += 17) B.box((y / 17 | 0) % 2 ? ['#c9b89c', '#fbf0d8'] : ['#a99982', '#d8ccb4'], (y / 17 | 0) % 2 ? 19 : 25, 15, 5, x * (W + 10), y, s * 29.4); B.box(C.stoneD, 46, 30, 16, x * (W + 26), -6, s * 34, { b: 4 }); }
    for (let k = 0; k < 16; k++) { const x = (r() < 0.5 ? -1 : 1) * (W + 40 + r() * 190), y = r() * Math.max(0, deck(x) - 30); B.box(r() < 0.5 ? '#c2b298' : '#dccfb4', 15 + r() * 10, 8, 2, x, y, s * 28.8, { b: 0 }); }
  }
  for (const [x, y, q] of [[-W - 60, 96, 24], [-W - 92, 78, 20], [-W - 42, 72, 17], [W + 74, 100, 22], [W + 50, 84, 16]]) crown(B, C.deep, q, x, y, 30, 1.1, 1.1, 0.4, LEAFY);
}
function oak(B) { // the old oak, with a swing
  B.lathe(C.bark, [[52, -4], [31, 10], [23, 34], [22, 58], [30, 84], [38, 98]], 0, 0, 0, { seg: 14 }); for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.3; B.cone(C.bark, 11, 44, Math.cos(a) * 46, 2, Math.sin(a) * 46, { rz: Math.cos(a) * 1.25, rx: -Math.sin(a) * 1.25, seg: 8 }); }
  for (const [a, L, y, t] of [[0.1, 92, 74, 1.1], [2.2, 80, 80, 0.95], [3.6, 88, 72, 1.1], [5.1, 70, 82, 0.8]]) B.cyl(C.bark, 14, 7, L, Math.cos(a) * 10, y, Math.sin(a) * 10, { ry: -a, rz: -t, seg: 9 });
  for (const [x, y, z, q] of [[0, 168, 0, 74], [84, 138, 14, 52], [-82, 142, -10, 54], [10, 140, 74, 52], [-6, 146, -72, 50], [44, 206, 6, 44], [-42, 200, 18, 42], [112, 118, -8, 30], [-114, 120, 22, 32], [4, 228, -8, 34]]) crown(B, C.oak, q, x, y, z, 1.12, 0.8, 1.08, { size: 0.36, n: q > 60 ? 54 : 38 });
  for (const s of [-1, 1]) B.cyl('#e7d3a4', 0.9, 0.9, 88, 74 + s * 9, 16, 34); B.box(C.wood, 26, 3, 9, 74, 14, 34);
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
  rows: (c, w, h, r) => { c.fillStyle = '#c9c9c9'; c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { const x = (k + 0.5) * w / 4; for (let i = 0; i < 34; i++) { const y = r() * h, v = 214 + r() * 41 | 0; c.fillStyle = `rgb(${v},${v},${v})`; for (const o of [-h, 0, h]) { c.beginPath(); c.ellipse(x + (r() - 0.5) * 3, y + o, 17 + r() * 5, 12, 0, 0, 7); c.fill(); } } } },
  mown: (c, w, h, r) => { for (let k = 0; k < 2; k++) { c.fillStyle = k ? '#dcdcdc' : '#ffffff'; c.fillRect(k * w / 2, 0, w / 2, h); } c.lineWidth = 2.4; for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, u = x < w / 2 ? -1 : 1; c.strokeStyle = `rgba(${r() < 0.5 ? '255,255,255' : '180,180,180'},0.4)`; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 2, y + u * 13); c.stroke(); } },
};
function fieldMesh(ctx, list, kind, tile) {
  const pos = [], nor = [], uv = [], col = [], idx = [], c = new THREE.Color(), U = [0, 0.05, 0.28, 0.5, 0.72, 0.95, 1], K = U.length, H = ctx.heightAt;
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
/** Layered rock faces. walls: [{pts: [{x, z, nx, nz}] once round, n pointing out of the rock, top: height of the rim, bulge}] */
function cliffMesh(walls) {
  const pos = [], col = [], idx = [], c = new THREE.Color(), BED = -172, BAND = ['#dba088', '#ffdcb8', '#eab296', '#ffe9cc', '#f2be9e', '#ffe0c0'];
  for (const { pts, top, bulge } of walls) {
    const n = pts.length, rows = [], layers = Math.max(3, Math.round((top - BED) / 30)); let u = 0;
    for (let k = 0; k < layers; k++) for (const v of [0, 0.22, 0.86, 1]) rows.push([k, v]);
    for (let j = 0; j <= n; j++) {
      const p = pts[j % n], q = pts[(j + 1) % n], w = Math.pow(0.5 + 0.5 * Math.sin(u / 47 + 1.7 * Math.sin(u / 131)), 0.7); if (j % n === 0) u = 0; else u += Math.hypot(q.x - p.x, q.z - p.z);
      rows.forEach(([k, v]) => {
        const out = bulge * (0.25 + w * (1.05 - 0.6 * (k / layers))) + 5 * Math.sin(k * 2.4 + u / 60) + [-3, 1.5, 2.5, -2][Math.round(v * 3)] + (k === 0 ? 5 : 0), y = BED + ((k + v) / layers) * (top - BED) + (k + v > 0 && k + v < layers ? 3 * Math.sin(u / 70 + k) : 0);
        pos.push(p.x + p.nx * out, y, p.z + p.nz * out); c.set(BAND[k % 6]).multiplyScalar((v === 0 ? 0.74 : v === 1 ? 1.04 : 0.94) * (k ? 1 : 0.86)); col.push(c.r, c.g, c.b);
      });
    }
    const K = rows.length, b = pos.length / 3 - (n + 1) * K; for (let j = 0; j < n; j++) for (let k = 0; k < K - 1; k++) { const A = b + j * K + k; idx.push(A, A + 1, A + K, A + 1, A + K + 1, A + K); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, paint({ vertexColors: true, side: THREE.DoubleSide }, { grain: 0.2, rim: 0.6 })); m.castShadow = m.receiveShadow = true; return m;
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
  const flock = (x, z, R, n, fn) => small(() => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + r(), q = R * (0.35 + 0.65 * r()); const px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q; if (free(px, pz, 60)) spot(px, pz, r() * 6, rr(0.92, 1.1), () => fn(k)); } });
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
    const Z = ctx.glide[0], R = half + 130;
    // Cliffs in worn layers: walls all the way round, then stacks standing clear in the water. The bed is 170 down.
    const poly = [], stacks = [];
    for (let i = Z.from; i < Z.to; i += 2) poly.push(ctx.frame(i, -R)); for (let k = 0; k < 14; k++) poly.push(ctx.frame(Z.to, -R + (k / 14) * 2 * R));
    for (let i = Z.to; i > Z.from; i -= 2) poly.push(ctx.frame(i, R)); for (let k = 0; k < 14; k++) poly.push(ctx.frame(Z.from, R - (k / 14) * 2 * R));
    const pt = poly.map(({ x, z }, k) => { const a = poly[(k + poly.length - 1) % poly.length], b = poly[(k + 1) % poly.length], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1; return { x, z, nx: -dz / L, nz: dx / L }; });
    const walls = [{ pts: pt, top: 1, bulge: 24 }];
    for (const [i, lat, top, q] of [[293, -192, -34, 44], [319, 200, -22, 50], [345, -196, -44, 38], [303, 212, -74, 32], [338, 214, -80, 30]]) {
      const f = ctx.frame(i, lat), n = 14; stacks.push([f.x, f.z, top, q]);
      walls.push({ top, bulge: q * 0.3, pts: Array.from({ length: n }, (_, k) => { const a = -(k / n) * TAU, w = q * (0.92 + 0.12 * Math.sin(k * 2.1 + i)); return { x: f.x + Math.cos(a) * w, z: f.z + Math.sin(a) * w * 0.86, nx: Math.cos(a), nz: Math.sin(a) }; }) });
    }
    scene.add(cliffMesh(walls));
    for (const [x, z, top, q] of stacks) spot(x, z, q, 1, () => {
      B.blob(C.grass, q * 1.02, 0, top - 2, 0, 1.04, 0.24, 0.94, { seed: 1, rough: 0.14 }); for (let k = 0; k < 5; k++) B.frond(C.oak, q * 0.9, Math.cos(k * 1.26) * q * 0.72, top + 2, -Math.sin(k * 1.26) * q * 0.72, { ry: k * 1.26, rise: 0.1, droop: 1.8, wide: 0.7, cell: LEAF.broad, segs: 2 });
      if (q > 35) B.at(0, top + 3, 0, 0, q / 74, () => tree(B, C.oak, 1)); else crown(B, C.hedge, 15, 4, top + 9, 0, 1.2, 0.85, 1, LEAFY); for (let k = 0; k < 3; k++) B.blob(C.rock, 13, Math.cos(k * 2) * q * 1.4, -168, Math.sin(k * 2) * q * 1.3, 1.3, 0.7, 1, { seed: k, rough: 0.3 });
    });
    for (let i = Z.from + 5; i < Z.to; i += 11) for (const side of [-1, 1]) { const f = ctx.frame(i + r() * 4, side * (R - 6)); spot(f.x, f.z, -f.a, 1, () => { for (let k = 0; k < 3; k++) B.frond(C.oak, rr(40, 62), k * 15 - 15, 0, -side * 6, { ry: side * Math.PI / 2 + rr(-0.4, 0.4), rise: 0.1, droop: 1.8, wide: 0.62, cell: LEAF.broad, segs: 3 }); }); } // green spilling over the edge
    for (let i = Z.from + 3; i < Z.to; i += 9) for (const side of [-1, 1]) if (r() < 0.6) { const f = ctx.frame(i, side * (R + 12)); spot(f.x, f.z, r() * 6, 1, () => shrub(B, C.hedge, rr(0.8, 1.2))); }
    // waterfalls off the outer rim
    const wm = waterMaterial(look.water, { space: 'uv', flow: 260, scale: 0.6 }), pos = [], uv = [], idx = [];
    for (const [i, w] of [[322, 84], [338, 46]]) { const side = -1, b = pos.length / 3, f0 = ctx.frame(i, side * (R - 7)), tx = Math.cos(f0.a) * w / 2, tz = Math.sin(f0.a) * w / 2; for (const [y, out] of [[3, 26], [2, -30], [-24, -38], [-172, -42]]) for (const s of [-1, 1]) { const g = ctx.frame(i, side * (R - 7 + out)); pos.push(g.x + tx * s, y, g.z + tz * s); uv.push(s * w / 2, -y); } for (let k = 0; k < 3; k++) { const A = b + k * 2; idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); } spot(f0.x, f0.z, -f0.a, 1, () => { for (let k = 0; k < 7; k++) B.sph(['#dff4f4', '#ffffff'], rr(12, 20), (k / 6 - 0.5) * w * 1.1, -168, rr(44, 58), 1.2, 0.7, 1); for (const s of [-1, 1]) B.blob(C.rock, 19, s * (w / 2 + 14), -2, 22, 1.1, 0.9, 1.1, { seed: 3, rough: 0.3 }); }); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); wm.side = THREE.DoubleSide; scene.add(new THREE.Mesh(g, wm));
    for (const [i, s, n] of [[282, -1, 3], [312, -1, 4], [352, -1, 4], [290, 1, 3], [330, 1, 4], [362, 1, 3]]) { const f = ctx.frame(i, s * (R + 130)); copse(f.x, f.z, n, 1.15, [C.oak, C.deep, C.lime]); }
  }
  // ---------------------------------------------------------------- 4. the farm
  {
    spot(4150, 2720, Math.PI + 0.12, 1.12, () => barn(B)); spot(4310, 2700, Math.PI, 1.05, () => silo(B)); ctx.mark('barn', 4150, 2720);
    spot(3800, 2920, Math.PI * 0.86, 1.1, () => { cottage(B, 1, smoke); garden(B, 80, 37, 100, r, [['#df5b4a', '#ff9a7a'], ['#f0c24a', '#fff0a8']]); });
    put(462, -1, 96, 0.35, 1.1, () => haycart(B)); spot(4265, 2520, 2.2, 1.15, () => tractor(B)); flock(4120, 2540, 60, 6, (k) => hen(B, 1.25, k % 3 ? undefined : ['#e9d8c6', '#fffaf0']));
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
    small(() => { for (let i = 692; i < 819; i += 1.6) for (const side of [-1, 1]) { const c = Math.sin(i * 0.33 + side) + Math.sin(i * 0.13 + side * 3); if (c < 0.1) continue; const f = ctx.frame(i, side * (half + rr(9, 26))); spot(f.x, f.z, r() * 6, 1, () => B.tuft(C.reed, rr(1.5, 2.3), 0, 3, 0, { cell: LEAF.reed, n: 2, h: 1.25 })); } });
    for (const [i, s, q] of [[704, 1, 1.15], [729, -1, 1.25], [741, 1, 1], [782, 1, 1.2], [796, -1, 1.1], [812, 1, 0.95]]) put(i, s, 146, 0, 1, () => willow(B, r, q));
    small(() => { for (let i = 696; i < 818; i += 9) for (const s of [-1, 1]) if (r() < 0.62) put(i, s, rr(34, 58), r() * 6, 1, () => rock(B, C.rock[0], rr(0.6, 1), C.rock[1])); });
    { const f = ctx.frame(752, -(half + 330)); flock(f.x, f.z, 70, 5, (k) => sheep(B, 1.2, k % 2 === 0)); }
    // jetty with a red rowing boat drawn up beside it
    put(716, 1, 30, 0, 1, () => { for (const x of [-11, 11]) for (const z of [-20, 2, 24]) B.cyl(C.wood, 2.8, 2.8, 24, x, -9, z, { seg: 7 }); for (let z = -26; z < 14; z += 7) B.box(C.pale, 30, 2.4, 6.2, 0, 11, z, { b: 0 }); });
    put(711, 1, 48, 0.5, 1.1, () => { slab(B, C.red, [[-34, 14], [-24, 1], [24, 1], [34, 14]], 21, 0, 6, 0); slab(B, '#fff6e4', [[-36, 12], [36, 12], [36, 15], [-36, 15]], 24, 0, 6, 0); B.box('#8a4a40', 58, 1, 17, 0, 20.4, 0, { b: 0 }); for (const x of [-12, 12]) B.box(C.pale, 7, 2, 22, x, 21, 0); B.box(C.pale, 60, 1.8, 2, 4, 23, 7, { ry: 0.2, b: 0 }); });
    for (const i of [668, 680, 726, 786, 826, 838]) for (const s of [-1, 1]) if (r() < 0.8) drift(i, s, i > 688 && i < 822 ? 150 : 72, 34, ['#6f8be0', '#aebfff'], null, { n: 5 });
    for (const [i, s, d] of [[676, -1, 230], [690, -1, 330], [745, -1, 330], [770, 1, 330], [800, 1, 300], [815, -1, 300], [836, 1, 230]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime, C.deep]); }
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
    for (const [i, s, d] of [[862, -1, 260], [908, -1, 270], [930, -1, 220], [936, 1, 150], [852, 1, 320]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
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
    for (const [i, s, d] of [[1150, 1, 200], [1172, 1, 230], [1196, 1, 190], [1220, 1, 260], [1206, -1, 200], [1226, -1, 230], [1244, -1, 200]]) { const f = ctx.frame(i, s * (half + d)); copse(f.x, f.z, 4, 1.15, [C.oak, C.lime]); }
    { const f = ctx.frame(1186, half + 150); flock(f.x, f.z, 70, 5, (k) => sheep(B, 1.2, k % 2 === 0)); }
    for (const [i, s] of [[1146, -1], [1160, 1], [1178, 1], [1198, -1], [1212, 1], [1230, -1], [1246, 1]]) drift(i, s, 72, 38, i % 4 ? ['#e8b52e', '#ffe873'] : ['#dfeec4', '#ffffff'], i % 4 ? buttercup : daisy, { big: 7, n: 6 });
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
    [[edge(637, 1, 44), [1930, 1180], [1920, 1050], [1790, 900]], 40], // up to the mill
  ]));
  if (puffs.length) { const sm = swarm(proto((b) => { b.sph('#ffffff', 8, 0, 0, 0); b.sph('#ffffff', 6, 7, 3, 2); b.sph('#ffffff', 5.4, -6, 2, -3); }), puffs, (it, t, o) => { const u = (t * 0.12 + it.k) % 1; o.y = it.y + u * 62; o.x = it.x + u * u * 26; o.s = Math.sin(Math.min(1, u * 1.15) * Math.PI) * (0.4 + u * 0.75) + 0.001; }, { material: paint({ color: '#ffffff' }, { grain: 0 }) }); anim.push(sm.update); scene.add(sm.mesh); }
  // swallows wheeling over the roofs: one V-shaped body each, flapped by squashing it up and down
  const flocks = []; for (const [x, z, y] of [[1950, -330, 190], [1650, 2950, 170], [3950, 2650, 200], [-1250, 1200, 190]]) for (let k = 0; k < 3; k++) flocks.push({ cx: x, cz: z, x: 0, y: y + k * 9, z: 0, R: 150 + k * 55, ph: k * 1.4 + x, s: 1 });
  const wing = proto((b) => { b.sph('#6d74a6', 3.4, 0, 0, 0, 2.2, 0.8, 0.8); b.sph('#fff6ea', 2.6, 1, -1, 0, 2, 0.7, 0.8); for (const s of [-1, 1]) { b.cone('#6d74a6', 3.6, 15, 0, 0, s * 2, { rx: s * 1.15, sq: 1, seg: 5 }); b.cone('#6d74a6', 1.2, 7, -6, 0, 0, { rz: Math.PI / 2, ry: s * 0.35, seg: 4 }); } });
  const sw = swarm(wing, flocks, (it, t, o) => { const a = it.ph + t * 0.35; o.x = it.cx + Math.cos(a) * it.R; o.z = it.cz + Math.sin(a) * it.R; o.y = it.y + Math.sin(t * 0.9 + it.ph) * 14; o.ry = -a - Math.PI / 2; o.rx = 0.35; o.sy = Math.sin(t * 9 + it.ph * 5); }); anim.push(sw.update); scene.add(sw.mesh);
}
