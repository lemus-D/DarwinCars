// Coral Lagoon: one lap of a holiday island. Places, in driving order (i = lap sample, d = distance beyond the road edge):
//   1085-102  promenade: beach huts, boardwalk, ice-cream kiosk, parasols, lifeguard tower
//   102-272   coral garden: tide pools and reef along the first swim, rock arch over the water
//   272-400   harbour: jetty, fishing boats, net sheds, lighthouse on its headland
//   400-522   surf camp: camper van, thatched shack, board racks, camp fire
//   522-681   wreck cove: a galleon on the sandbar inside the second swim
//   681-908   tiki jungle: waterfall mountain in the bend, stone heads, big-leaf plants, then the lookout
//   908-982   the glide: whale and dolphins, the volcano ahead
//   982-1085  castle beach: a prize-winning sandcastle, buckets and spades, palm grove
import * as THREE from 'three';
import { LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry } from '../kit.js';
import { leafCell } from '../foliage.js';
import { ENV, noiseTexture, waterMaterial, shoreMaterial } from '../shade.js';
import { groundDef } from '../base.js';

const TAU = Math.PI * 2, { sin, cos, PI, max, min, abs, hypot, sqrt } = Math;
const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export const look = {
  trim: { a: '#ff7a59', b: '#fffaf0', c: '#16a8b8', post: '#c79a68', ink: '#35506b' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffffff', tint2: '#fff3cf', n: 300, size: 3, fall: 9, rise: true, sway: 26 }, // drifting specks in the air
  sky: { top: '#1f86dc', mid: '#5cb9f0', bot: '#c9eef8', glow: '#fff3c0', wisps: 0.5 },
  fog: ['#bfe8f4', 1500, 7600], hemi: ['#eefaff', '#f3dcae', 1.45], sunCol: '#ffeec4', sunK: 2.0, shade: '#8497d6', rim: '#fff3cc',
  ground: { a: '#f7dda6', b: '#fcebc2', c: '#eecb8e', detail: 'sand', tile: 300, k: 0.26 },
  verge: '#fff0cc',
  water: { deep: '#18a4cc', light: '#86ecdf', foam: '#ffffff' },
  pit: { top: '#f6dca4', mid: '#e0aa72', low: '#6f7ec0' },
  bank: '#f9e4b6', bankTop: '#fdf0d0',
  clouds: { n: 22, lit: '#ffffff', under: '#a9c8ee', y: [0.004, 0.24], size: 1, hazeK: 0.1 },
  horizon: [
    { R: 5600, top: '#a9d6e6', y0: 0, h: (a, n) => 420 * max(0, n(11, 1) - 0.58) * 2.2 },
    { R: 5400, top: '#8cc9d2', y0: 0, h: (a, n) => 230 * max(0, n(17, 6) - 0.66) * 2.6 },
  ],
  terrain: null,
  theme: { road: '#c6bab8', curbA: '#86e2d8', curbB: '#fffaf0' },
};

// ------------------------------------------------------------------ colours
const CREAM = '#fff4e0', CORAL = '#ff7f63', ROSE = '#ff9d8f', AQUA = '#58c7c9', MINT = '#a6e3cf', BUTTER = '#ffd583', NAVY = '#33587a';
const WOOD = ['#8a5f43', '#c08e62'], PALE = ['#c4a07a', '#ecd2a8'], ROPE = '#ead7ae', THATCH = ['#b98a4c', '#efcf86'], STONE = ['#a0937f', '#ded2b4'];
const SANDSTONE = ['#9c7a62', '#c79f76', '#e6c795', '#fff0cb'];
const PALM = [['#1f8f5a', '#7fd368'], ['#2a9c55', '#a2dc6c'], ['#208a66', '#69cc84']], JUNGLE = ['#1d7f52', '#3fae5a', '#8fd968'];
const REEF = [['#d6455c', '#ff7f7a', '#ffd3c0'], ['#e4602f', '#ff9a5c', '#ffe0b0'], ['#d9568c', '#ff9dbb', '#ffe0ea'], ['#dc9a30', '#ffce66', '#fff2c0'], ['#2f9fa8', '#6fd6cf', '#dcfff2']]; // pinks and oranges first, then butter and sea green as the quiet partners

// ------------------------------------------------------------------ little modelling kit
// A shape is {p, i, t, n}: points, triangles, and t = where each point sits (0..1) on the colour ramp given when it is stamped.
const shape = () => ({ p: [], i: [], t: [], n: null });
function normals(g) {
  const { p, i } = g, n = new Float32Array(p.length);
  for (let k = 0; k < i.length; k += 3) {
    const a = i[k] * 3, b = i[k + 1] * 3, c = i[k + 2] * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const q of [a, b, c]) { n[q] += x; n[q + 1] += y; n[q + 2] += z; }
  }
  for (let k = 0; k < n.length; k += 3) { const L = hypot(n[k], n[k + 1], n[k + 2]) || 1; n[k] /= L; n[k + 1] /= L; n[k + 2] /= L; }
  g.n = n; return g;
}
/** Stamp a shape at the builder's current frame. cols = colour ramp from t 0 to t 1. */
function stamp(B, g, cols) {
  if (!g.n) normals(g);
  const E = B.M.elements, S = hypot(E[0], E[1], E[2]), b = B.bucket('main', E[12], E[14]), base = b.pos.length / 3, R = cols.map((c) => new THREE.Color(c)), last = R.length - 1;
  for (let k = 0, v = 0; k < g.p.length; k += 3, v++) {
    const x = g.p[k], y = g.p[k + 1], z = g.p[k + 2], nx = g.n[k], ny = g.n[k + 1], nz = g.n[k + 2], wy = E[1] * x + E[5] * y + E[9] * z + E[13];
    b.pos.push(E[0] * x + E[4] * y + E[8] * z + E[12], wy, E[2] * x + E[6] * y + E[10] * z + E[14]);
    b.nor.push((E[0] * nx + E[4] * ny + E[8] * nz) / S, (E[1] * nx + E[5] * ny + E[9] * nz) / S, (E[2] * nx + E[6] * ny + E[10] * nz) / S);
    const f = min(0.9999, max(0, g.t[v])) * last, c0 = R[f | 0], c1 = R[min(last, (f | 0) + 1)], q = f % 1, h = wy - B.baseY, ao = B.ao && h > -5 ? 0.74 + 0.26 * ss(-2, 14, h) : 1;
    b.col.push((c0.r + (c1.r - c0.r) * q) * ao, (c0.g + (c1.g - c0.g) * q) * ao, (c0.b + (c1.b - c0.b) * q) * ao);
  }
  for (const k of g.i) b.idx.push(base + k);
}
/** Grid of (rows+1) x (cols+1) points; at(u, v) -> [x, y, z, t]. wrap joins the last column to the first; both adds a back side. */
function sheet(g, rows, cols, at, { wrap = false, both = false } = {}) {
  const W = wrap ? cols : cols + 1;
  for (let side = 0; side < (both ? 2 : 1); side++) {
    const base = g.t.length;
    for (let r = 0; r <= rows; r++) for (let c = 0; c < W; c++) { const [x, y, z, t] = at(r / rows, c / cols); g.p.push(x, y, z); g.t.push(t); }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const a = base + r * W + c, b = base + r * W + (c + 1) % W, d = a + W, e = b + W;
      if (side) g.i.push(a, b, d, b, e, d); else g.i.push(a, d, b, b, d, e);
    }
  }
  return g;
}
/** Tube along path [[x, y, z, r, t], ...] with a rounded tip. */
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
function tube(g, path, seg = 6, { tip = true, round = false } = {}) {
  const base = g.t.length; let rows = 0;
  const ring = (c, r, t) => { for (let k = 0; k < seg; k++) { const a = (k / seg) * TAU, x = cos(a) * r, y = sin(a) * r; g.p.push(c.x + _u.x * x + _w.x * y, c.y + _u.y * x + _w.y * y, c.z + _u.z * x + _w.z * y); g.t.push(t); } rows++; };
  _u.set(1, 0, 0.01);
  path.forEach((q, k) => {
    const p0 = path[max(0, k - 1)], p1 = path[min(path.length - 1, k + 1)];
    _t.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize(); if (abs(_t.dot(_u)) > 0.95) _u.set(0, 0.01, 1);
    _u.addScaledVector(_t, -_u.dot(_t)).normalize(); _w.crossVectors(_u, _t);
    _a.set(q[0], q[1], q[2]); ring(_a, q[3], q[4]);
    if (tip && k === path.length - 1) for (const [d, r] of round ? [[0.45, 0.88], [0.8, 0.58], [0.98, 0.08]] : [[0.85, 0.12]]) { _b.copy(_a).addScaledVector(_t, q[3] * d); ring(_b, q[3] * r, q[4]); }
  });
  for (let r = 0; r < rows - 1; r++) for (let k = 0; k < seg; k++) { const a = base + r * seg + k, b = base + r * seg + (k + 1) % seg; g.i.push(a, a + seg, b, b, a + seg, b + seg); }
  return g;
}
/** Thick two-sided leaf blade growing from the origin towards yaw ry. notch cuts teeth into the edge. */
function blade(g, { L, W, ry = 0, rise = 0.9, droop = 1.4, fold = 0.35, segs = 6, peak = 0.4, x = 0, y = 0, z = 0, stalk = 0 }) {
  const D = [0], H = [0], ca = cos(ry), sa = -sin(ry);
  for (let k = 1; k <= segs; k++) { const a = rise - droop * ((k - 0.5) / segs); D.push(D[k - 1] + cos(a) * L / segs); H.push(H[k - 1] + sin(a) * L / segs); }
  return sheet(g, segs, 2, (u, v) => {
    const k = Math.round(u * segs), s = v * 2 - 1, q = u < stalk ? 0 : (u - stalk) / (1 - stalk), w = max(0.05, q < peak ? sin((q / peak) * PI / 2) : max(0, cos(((q - peak) / (1 - peak)) * PI / 2)) ** 0.8) * W, off = s * w;
    return [x + ca * D[k] - sa * off, y + H[k] - abs(off) * fold, z + sa * D[k] + ca * off, 0.15 + u * 0.55 + (s === 0 ? 0.3 : 0)];
  }, { both: true });
}
/** Fin, fluke or flipper with real thickness, reaching out on side s. at(u) -> [x, y, distance out, chord, thickness] from root to tip. t: t0 above, t1 below. */
const foil = (g, s, rows, at, t0 = 0.2, t1 = 0.9) => sheet(g, rows, 8, (u, v) => { const [x, y, z, c, th] = at(u), a = -v * TAU, up = sin(a) * s; return [x + cos(a) * c / 2, y + up * th / 2, z * s, up > -0.2 ? t0 : t1]; }, { wrap: true });
/** Boat hull, bow towards +x, keel at y 0. t: 0 below the waterline, 0.5 topsides, 1 rail and inside. */
function hull(g, L, W, H, { sheer = 0.35, st = 10, bow = 1.6, stern = 0.72 } = {}) {
  const wide = (u) => (u < 0.55 ? stern + (1 - stern) * ss(0, 0.55, u) : (1 - ((u - 0.55) / 0.45) ** bow)) * W / 2, top = (u) => H * (1 + sheer * (u * 1.1 - 0.3) ** 2 * 1.6);
  const sec = (u, v, k, dy) => { const a = v * PI, c = cos(a), s = sin(a), w = wide(u) * k; return [(u - 0.5) * L * (0.4 + 0.6 * k) + (u > 0.9 ? (1 - s) * L * 0.05 : 0), max(dy, top(u) * (1 - s ** 0.7) + (u > 0.8 ? (u - 0.8) * H * s : 0) + dy), -Math.sign(c) * abs(c) ** 0.55 * w]; };
  sheet(g, st, 8, (u, v) => { const [x, y, z] = sec(u, v, 1, 0); return [x, y, z, y < H * 0.42 ? 0.1 : 0.55]; });
  sheet(g, st, 8, (u, v) => { const [x, y, z] = sec(u, 1 - v, 0.86, H * 0.12); return [x, min(y, top(u)), z, 0.96]; });
  for (const s of [0, 1]) tube(g, Array.from({ length: st + 1 }, (_, k) => { const [x, y, z] = sec(k / st, s, 0.95, 0); return [x, y, z, H * 0.07, 0.85]; }), 5);
  sheet(g, 1, 6, (u, v) => { const [x, y, z] = sec(0, v, 1, 0); return [x, u ? y : top(0) * 0.98, z, 0.55]; }, { both: true }); // transom
  return g;
}
/** Flat-faced extrusion of a convex outline [[x, y], ...] (anticlockwise) from z0 to z1. */
function extrude(g, pts, z0, z1, t = 0.5) {
  const n = pts.length, face = (P) => { const b = g.t.length; for (const q of P) { g.p.push(...q); g.t.push(t); } for (let k = 1; k < P.length - 1; k++) g.i.push(b, b + k, b + k + 1); };
  face(pts.map(([x, y]) => [x, y, z1])); face(pts.map(([x, y]) => [x, y, z0]).reverse());
  for (let k = 0; k < n; k++) { const [a, b] = pts[k], [c, d] = pts[(k + 1) % n]; face([[a, b, z1], [a, b, z0], [c, d, z0], [c, d, z1]]); }
  return g;
}
/** Small round lump and a thin ring (upright, facing +z) that cost few triangles. */
const lump = (g, R, x = 0, y = 0, z = 0) => sheet(g, 3, 6, (u, v) => { const a = -v * TAU, e = u * PI; return [x + cos(a) * sin(e) * R, y + cos(e) * R, z + sin(a) * sin(e) * R, 1 - u]; }, { wrap: true });
const hoop = (B, cols, R, t, x, y, z, o = {}) => {
  const g = once(`hoop${(t / R).toFixed(2)}|${o.arc || 1}`, (q) => sheet(q, o.arc ? 4 : 16, 5, (u, v) => { const a = u * TAU * (o.arc || 1), b = -v * TAU, k = 1 + cos(b) * t / R; return [cos(a) * k, sin(a) * k, sin(b) * t / R, 0.5 + 0.5 * sin(a) * cos(b)]; }, { wrap: true })), M = B.M.clone();
  B.M.multiply(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.ry || 0, o.rz || 0)), new THREE.Vector3(R, R, R))); stamp(B, g, cols); B.M.copy(M);
};
const G = new Map();
/** Build a shape once and keep it. */
const once = (key, fn) => { let g = G.get(key); if (!g) { g = shape(); fn(g); normals(g); G.set(key, g); } return g; };

// ------------------------------------------------------------------ palms and jungle plants
/** One folded palm leaf in the foliage bucket (lit on one half, shaded on the other). */
function palmLeaf(B, [c0, c1], L, x, y, z, ry, rise, droop, wide) {
  const E = B.M.elements, S = hypot(E[0], E[1], E[2]), [u0, v0, du, dv] = leafCell(LEAF.frond), ca = cos(ry), sa = -sin(ry), segs = 3, b = B.bucket('leaf', E[12], E[14]), base = b.pos.length / 3, lo = new THREE.Color(c0), hi = new THREE.Color(c1), c = new THREE.Color();
  let d = 0, h = 0;
  for (let k = 0; k <= segs; k++) {
    const u = k / segs; if (k) { const a = rise - droop * (u - 0.5 / segs); d += cos(a) * L / segs; h += sin(a) * L / segs; }
    const W = L * wide * (0.6 + 0.4 * sin(PI * min(1, u + 0.25)));
    for (const s of [-1, 0, 1]) {
      const lx = x + ca * d - sa * s * W, ly = y + h - abs(s) * W * (0.42 + u * 0.4), lz = z + sa * d + ca * s * W, nx = -sa * s * 0.62, nz = ca * s * 0.62;
      c.copy(lo).lerp(hi, 0.16 + u * 0.5 + (s ? 0 : 0.34));
      B._leafVert(b, E[0] * lx + E[4] * ly + E[8] * lz + E[12], E[1] * lx + E[5] * ly + E[9] * lz + E[13], E[2] * lx + E[6] * ly + E[10] * lz + E[14], (E[0] * nx + E[8] * nz) / S, 0.78, (E[2] * nx + E[10] * nz) / S, c, u0 + u * du, v0 + (s + 1) * 0.5 * dv, 0, 0, u * u * 2.4);
    }
  }
  for (let k = 0; k < segs; k++) for (const s of [0, 1]) { const a = base + k * 3 + s; b.idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); }
}
const palmPlan = [];
/** Five palm designs: bend, height and the set of leaves. */
function palmDesign(v) {
  return palmPlan[v] ||= (() => {
    const r = mulberry(70 + v), H = [104, 128, 86, 116, 142][v], bend = [26, 44, 16, -30, 34][v], n = 7, path = [];
    for (let k = 0; k <= n; k++) {
      const u = k / n, x = bend * u * u, y = H * u, R = 8.4 - 4.2 * u + 5 * (1 - u) ** 6;
      if (k) path.push([x, y, 0, R * 1.1, 1]);
      if (k < n) path.push([x, y + 0.6, 0, R * 0.95, 0]);
    }
    const leaves = [], q0 = r() * TAU;
    for (const [m, L, rise, droop, w, dark] of [[5, 62, -0.1, 1.15, 0.3, 1], [6, 74, 0.5, 1.75, 0.31, 0], [4, 54, 1.05, 1.7, 0.3, 0]])
      for (let k = 0; k < m; k++) leaves.push([L * (0.9 + r() * 0.22), q0 + ((k + m * 0.13) / m) * TAU + (r() - 0.5) * 0.3, rise + (r() - 0.5) * 0.22, droop, w, dark]);
    const trunk = tube(shape(), path, 6), far = tube(shape(), [0, 0.35, 0.7, 1].map((u) => [bend * u * u, H * u, 0, 8.4 - 4.2 * u, 0.5]), 4), under = shape(), nuts = shape();
    for (const a of [0.4, 2.3, 4.3]) lump(nuts, 6, bend + cos(a) * 6.5, H - 5, sin(a) * 6.5);
    // slim undersides: give the crown its shadow and its thickness from below
    for (const [L, ry, rise, droop, w] of leaves) { let d = 0, h = 0; const ca = cos(ry), sa = -sin(ry), S = [[0, 0]]; for (let k = 1; k <= 3; k++) { const a = rise - droop * ((k - 0.5) / 3); d += cos(a) * L / 3; h += sin(a) * L / 3; S.push([d, h]); } sheet(under, 3, 1, (u, c) => { const [dd, hh] = S[Math.round(u * 3)], o = (c - 0.5) * L * w * 0.95 * (0.2 + 0.8 * sin(PI * min(1, u + 0.12))); return [bend + ca * dd - sa * o, H + hh - 2.5, sa * dd + ca * o, u]; }); }
    return { H, bend, trunk, far, under, nuts, leaves };
  })();
}
function palm(B, v = 0, tint = 0, nuts = true) {
  const D = palmDesign(v), [lo, hi] = PALM[tint];
  for (const [L, ry, rise, droop, w, old] of D.leaves) palmLeaf(B, old ? [lo, '#8fbf5c'] : [lo, hi], L, D.bend, D.H, 0, ry, rise, droop, w);
  const bark = ['#97704f', '#d9b283'], trunk = () => stamp(B, D.far, bark);
  if (B.lo) trunk(); else B.near(() => { stamp(B, D.trunk, bark); stamp(B, D.under, ['#2a8f55', '#63c062']); if (nuts) stamp(B, D.nuts, ['#7a4f34', '#b98254']); }, trunk);
}
/** Banana-like plant: broad paddle leaves in a rosette. */
const banana = (B, v = 0, cols = JUNGLE) => stamp(B, once('banana' + v, (g) => { const r = mulberry(5 + v); for (let k = 0; k < 7; k++) blade(g, { L: 58 + r() * 22, W: 11 + r() * 3, ry: (k / 7) * TAU + r() * 0.5, rise: 1.15 + r() * 0.25, droop: 1.5 + r() * 0.6, fold: 0.4, stalk: 0.16, segs: 5 }); }), cols);
/** Elephant ear: heart-shaped leaves held out on stalks. */
const taro = (B, v = 0, cols = JUNGLE) => stamp(B, once('taro' + v, (g) => {
  const r = mulberry(25 + v);
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + r() * 0.6, h = 18 + r() * 20, d = 9 + r() * 9, x = cos(a) * d, z = sin(a) * d; tube(g, [[0, 0, 0, 1.6, 0], [x * 0.5, h * 0.7, z * 0.5, 1.3, 0.1], [x, h, z, 1, 0.2]], 3); blade(g, { L: 30 + r() * 8, W: 14 + r() * 4, ry: -a, rise: 0.35, droop: 1.3, fold: 0.22, peak: 0.28, segs: 4, x: x * 0.8, y: h, z: z * 0.8 }); }
}), cols);

/** Bougainvillea or hibiscus bush: leaves below, a mass of blossom on the sunny side. */
function blossomBush(B, s = 1, col = ['#e8557a', '#ff97a4']) { B.puff(['#23805a', '#5fbf5e'], 17 * s, 0, 9 * s, 0, 1.25, 0.8, 1.1); B.puff(col, 13 * s, -4 * s, 17 * s, 3 * s, 1.2, 0.75, 1, { cell: LEAF.blossom, core: false }); }
/** Spreading shade tree for the jungle and the quieter beaches: buttressed trunk, flat layered crown. */
function shadeTree(B, v = 0, cols = ['#23805a', '#74c763']) { const model = () => treeOf(B, v, cols); B.near(model, model); }
function treeOf(B, v, cols) {
  stamp(B, once(`trunk${v}${B.lo}`, (g) => { const b = [10, -14, 6][v]; tube(g, [[0, -3, 0, 17, 0], [1, 8, 0, 10.5, 0.2], [b * 0.4, 44, 2, 7.6, 0.6], [b, 84, 0, 6, 0.9]], 7, { tip: false }); for (const [a, d] of [[0.3, 30], [2.6, 27], [4.4, 24]]) tube(g, [[b * 0.5, 48, 2, 5, 0.6], [b + cos(a) * d * 0.6, 74, sin(a) * d * 0.6, 3.6, 0.8], [b + cos(a) * d, 90, sin(a) * d, 2.4, 1]], 5); }), ['#7d5b45', '#a98664', '#c9a67e']);
  for (const [x, y, z, r] of [[[10, -14, 6][v], 112, 0, 36], [34, 96, 12, 26], [-34, 99, -6, 27], [4, 97, 34, 24], [8, 98, -32, 23]]) B.puff(cols, r, x, y, z, 1.3, 0.55, 1.25, { n: 15 });
}
function dune(B, s = 1, n = 3) { for (let k = 0; k < n; k++) B.tuft(['#9fae62', '#dfe39a'], (0.9 + B.rnd() * 0.5) * s, (B.rnd() - 0.5) * 34 * s, 0, (B.rnd() - 0.5) * 22 * s, { cell: LEAF.reed, h: 1.5, n: 3 }); }

// ------------------------------------------------------------------ rock and land forms
/** Limestone sea-stack with ledges, wearing a green mantle whose scalloped hem hangs over the rock. green = how high the hem sits (0..1, above 1: bare). */
function seaStack(B, R, H, seed, o) { const stack = () => stackOf(B, R, H, seed, o); B.near(stack, stack); }
function stackOf(B, R, H, seed, { green = 0.55, x = 0, z = 0 } = {}) {
  const q = seed * 1.7, big = R > 90, cols = B.lo ? 14 : big ? 26 : 16, turn = 0.8;
  const height = (u) => (u < turn ? (u / turn) * 0.82 : 0.82 + 0.18 * sin(((u - turn) / (1 - turn)) * PI / 2)), width = (u) => (u < turn ? 1.08 - 0.26 * u : 0.87 * cos(((u - turn) / (1 - turn)) * PI / 2));
  const at = (u, a, out, t) => { const y = height(u), r = R * (width(u) * (1 + 0.09 * sin(a * 3 + q) + 0.07 * sin(a * 5 - q * 2 + y * 3)) + (u < 0.1 ? 0.1 : 0) + out); return [x + cos(a) * r, -14 + (H + 14) * y * (1 + 0.05 * sin(a * 2 + q)), z + sin(a) * r, t]; };
  stamp(B, sheet(shape(), B.lo ? 7 : big ? 15 : 9, cols, (u, v) => { const a = v * TAU, k = u * min(1, green + 0.3), ledge = sin(height(k) * 17 + sin(a * 2 + q) * 1.2 + q), flute = sin(a * 7 + q * 5); return at(k, a, 0.05 * ledge * (1 - k * 0.4) + 0.02 * flute, u < 0.09 ? 0 : 0.48 + 0.4 * ledge + 0.12 * flute + 0.2 * (u - 0.5)); }, { wrap: true }), SANDSTONE);
  if (green > 1) return;
  stamp(B, sheet(shape(), 6, cols + 4, (u, v) => {
    const a = v * TAU, hem = green + 0.10 * sin(a * 3 + q) + 0.05 * abs(sin(a * (big ? 11 : 6) + q)) - 0.02, k = u < 0.17 ? hem + 0.012 : hem + (1 - hem) * max(0, (u - 0.166) / 0.834) ** 0.9;
    return at(min(1, k), a, u < 0.1 ? 0.0 : 0.085 * (1 - 0.6 * u) + 0.02 * sin(a * 9 + u * 9), u < 0.1 ? 0 : 0.35 + 0.65 * u);
  }, { wrap: true }), ['#2c8250', '#4fae5c', '#8bd267', '#b2e47a']);
}
/** Low island: height(u, a) from the middle (u 0) to the rim (u 1); t follows the height. */
function isle(g, R, H, seed, { rings = 9, seg = 26, sx = 1, green = 0.5, power = 1.6 } = {}) {
  return sheet(g, rings, seg, (u, v) => {
    const a = -v * TAU, k = 1 + 0.10 * sin(a * 2 + seed) + 0.07 * sin(a * 3 - seed * 2) + 0.03 * sin(a * 7 + seed), h = (1 - u ** power), n = 0.12 * sin(a * 3 + u * 7 + seed) * u;
    return [cos(a) * R * u * k * sx, -12 + (H + 12) * max(0, h + n * h), sin(a) * R * u * k, h < 0.34 ? 0.08 : h < green ? 0.3 : 0.7 + 0.3 * h];
  }, { wrap: true });
}
const ISLE = ['#dcb981', '#f8e0ab', '#fbe9bf', '#6fbf62', '#a4dc72'];
const pebble = once('pebble', (g) => sheet(g, 4, 9, (u, v) => { const a = -v * TAU, e = u * PI * 0.62, k = 1 + 0.12 * sin(a * 2 + 1) + 0.08 * sin(a * 3 + e * 2); return [cos(a) * sin(e) * 25 * k, cos(e) * 17 * k + 5, sin(a) * sin(e) * 20 * k, 1 - u]; }, { wrap: true }));
/**
 * Weathered sandstone block: a few broad faces, two ledges along its bedding, a crack, and sand drifted against its foot.
 * About 56 wide and 34 high at scale 1; stones smaller than that use a plain pebble.
 */
const boulder = (B, s, v = 0, cols) => { const block = () => rockOf(B, s, v, cols); B.near(block, block); };
function rockOf(B, s, v, cols = SANDSTONE) {
  const S = B._scale() * s, fine = S > 1.15 && !B.lo;
  if (S < 0.7) return stamp(B, pebble, [cols[0], cols[cols.length - 1]]);
  B.at(0, 0, 0, 0, s, () => {
    stamp(B, once(`rock${v}${fine}`, (g) => {
      const r = mulberry(800 + v), faces = [[0.12 - r() * 0.24, 1, r() * 0.24 - 0.12, 0.74 + r() * 0.12]], h1 = r() * 0.12, h2 = r() * 0.1, crack = (r() * 24) | 0;
      for (let k = 0; k < 6; k++) { const a = k * 1.047 + r() * 0.7; faces.push([cos(a), 0.12 + r() * 0.4, sin(a), 0.8 + r() * 0.24]); }
      for (const f of faces) { const L = hypot(f[0], f[1], f[2]); f[0] /= L; f[1] /= L; f[2] /= L; }
      // from the top down: [angle, how far it stands out, colour]; each bed ends in a dark groove and the next starts with a sunlit lip
      const rows = fine ? [[0, 1, 0.92], [0.4, 1, 0.9], [0.72, 1.01, 0.8], [0.9 + h1, 1, 0.58], [0.95 + h1, 0.95, 0.12], [0.985 + h1, 1.06, 1], [1.07 + h1, 1.07, 0.76], [1.21 + h2, 1.03, 0.5], [1.255 + h2, 0.97, 0.08], [1.29 + h2, 1.07, 0.88], [1.4 + h2, 1.08, 0.58], [1.58, 1.04, 0.24], [1.75, 1.02, 0]]
        : [[0, 1, 0.92], [0.6, 1, 0.85], [0.95 + h1, 0.99, 0.5], [1 + h1, 0.95, 0.12], [1.05 + h1, 1.07, 0.95], [1.3, 1.06, 0.55], [1.6, 1.02, 0.1]];
      sheet(g, rows.length - 1, fine ? 24 : 14, (u, q) => {
        const a = -q * TAU, [e0, out, t] = rows[Math.round(u * (rows.length - 1))], e = e0 + (e0 > 0.5 && e0 < 1.5 ? 0.07 * sin(a + v) + 0.03 * sin(a * 3 + v) : 0), x = cos(a) * sin(e), y = cos(e), z = sin(a) * sin(e);
        let sum = 0; for (const [nx, ny, nz, h] of faces) sum += (max(0, x * nx + y * ny + z * nz) / h) ** 14; // rounded meeting of the faces
        const R = max(sum, 0.002) ** (-1 / 14), split = fine && e0 > 0.6 && e0 < 1.2 && Math.round(q * 24) === crack, k = R * (split ? out * 0.93 : out);
        return [x * k * 29, max(-5, y * R * 36), z * k * 24, max(0, t - (split ? 0.45 : 0))];
      }, { wrap: true });
    }), cols);
    if (B.lo || B.M.elements[13] < -3) return; // standing in water: no sand round it
    stamp(B, once('drift' + v, (g) => sheet(g, 3, 18, (u, q) => { const a = -q * TAU, k = 1 + 0.12 * sin(a * 2 + v) + 0.07 * sin(a * 5 + v * 3), R = (0.86 + u * (0.42 + 0.3 * max(0, sin(a + v)))) * k; return [cos(a) * R * 30, [7, 4, 1.2, 0.1][Math.round(u * 3)], sin(a) * R * 25, u]; }, { wrap: true })), ['#e3c58d', '#f3d9a2', '#f8e2ae']);
    if (S < 1.4) return;
    for (const [a, d, k] of [[0.5, 38, 0.24], [0.9, 45, 0.15], [2.9, 40, 0.19]]) B.at(cos(a + v) * d, 0, sin(a + v) * d * 0.86, a * 3, k, () => stamp(B, pebble, [cols[0], cols[2]]));
    for (const a of [1.7, 2.1]) B.tuft(['#9fae62', '#dfe39a'], 0.75, cos(a + v) * 34, 0, sin(a + v) * 29, { cell: LEAF.reed, h: 1.4, n: 2 });
  });
}

// ------------------------------------------------------------------ reef life
/** The coral of the big reef heads: curved round branches that swell where they fork, pale rounded tips, polyp dots and a foot that spreads over the rock. */
const staghornBig = (B, v, cols) => stamp(B, once('stagBig' + v, (g) => {
  const r = mulberry(440 + v);
  const grow = (x, y, z, a, e, L, R, n) => {
    const path = [], K = n > 1 ? 5 : 3;
    for (let k = 0, f = e; k <= K; k++) {
      const u = k / K; path.push([x, y, z, R * (1 - 0.3 * u + (n ? 0.16 : 0.05) * u ** 4), (3 - n + u) / 4 * 0.8 + (n ? 0 : 0.2 * u)]);
      if (k < K) { f += (1.42 - f) * 0.2; x += cos(a) * cos(f) * L / K; y += sin(f) * L / K; z += sin(a) * cos(f) * L / K; } // every branch curls up towards the light
    }
    tube(g, path, n > 1 ? 11 : n ? 8 : 6, { round: true });
    if (n === 1) for (let k = 1; k < 3; k++) { const [px, py, pz, q] = path[k], b = k * 2.4 + a; lump(g, q * 0.24, px + cos(b) * q * 0.94, py, pz + sin(b) * q * 0.94); }
    if (n) for (let k = 0, m = n === 3 ? 3 : 2; k < m; k++) grow(x, y - R * 0.2, z, a + (k / m) * TAU + 0.5 + r() * 0.7, 0.62 + r() * 0.32, L * (0.8 + r() * 0.14), R * 0.72, n - 1);
  };
  grow(0, 0, 0, 0.4, 1.3, 15, 7, 3); grow(9, 0, 6, 0.9, 0.9, 15, 4.6, 1); grow(-10, 0, 3, 3.1, 0.95, 13, 4.2, 1);
  sheet(g, 5, 20, (u, q) => { const a = -q * TAU, lobe = 1 + 0.2 * sin(a * 3 + v) + 0.1 * sin(a * 5), R = 6 + 15 * u ** 1.7 * lobe; return [cos(a) * R, 9 * (1 - u) ** 2 - 1.5 - 7 * u * u, sin(a) * R, 0.3 * (1 - u) + 0.05]; }, { wrap: true });
}), cols);
/** Staghorn coral: forks three times, each branch a little thinner and paler. Large ones use the detailed version. */
const staghorn = (B, v, cols) => B._scale() > 2 && !B.lo ? staghornBig(B, v, cols) : stamp(B, once(`stag${v}${B.lo}`, (g) => {
  const r = mulberry(300 + v), seg = B.lo ? 3 : 5;
  const grow = (x, y, z, a, e, L, R, n) => {
    const x1 = x + cos(a) * cos(e) * L, y1 = y + sin(e) * L, z1 = z + sin(a) * cos(e) * L, t = 1 - n / 3;
    tube(g, [[x, y, z, R, t * 0.8], [x1, y1, z1, R * 0.74, t * 0.8 + 0.2]], n > 1 ? seg + 1 : seg);
    if (n) for (let k = 0, m = n === 3 ? 3 : 2; k < m; k++) grow(x1, y1, z1, a + (k / m) * TAU + 0.5 + r() * 0.8, min(1.45, 0.72 + r() * 0.5), L * (0.72 + r() * 0.16), R * 0.74, n - 1);
  };
  for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + r(); grow(cos(a) * 5, -4, sin(a) * 5, a, 1.05 + r() * 0.25, 17 + r() * 5, 5.2, 3 - (k > 0) - (k > 1)); }
}), cols);
/** Sea fan: a flat lattice of branches in one plane. */
const seaFan = (B, v, cols) => stamp(B, once('fan' + v, (g) => {
  const r = mulberry(330 + v);
  const grow = (x, y, a, L, R, n) => { const x1 = x + sin(a) * L, y1 = y + cos(a) * L; tube(g, [[x, y, 0, R, 1 - n / 3], [x1, y1, sin(x1 * 0.09) * 3, R * 0.78, 1.2 - n / 3]], 4); if (n) for (const s of n > 1 ? [-1, 0, 1] : [-1, 1]) grow(x1, y1, a * 0.8 + s * (0.46 + r() * 0.16), L * (0.76 + r() * 0.1), R * 0.7, n - 1); };
  grow(0, -4, (r() - 0.5) * 0.2, 21, 3.2, 3);
}), cols);
/** Tube sponges: open-topped pipes of different heights. */
const sponge = (B, v, cols) => stamp(B, once(`sponge${v}${B.lo}`, (g) => {
  const r = mulberry(360 + v);
  for (let k = 0; k < 6; k++) {
    const a = k * 2.4, d = k ? 9 + r() * 5 : 0, x = cos(a) * d, z = sin(a) * d, H = (k ? 14 + r() * 20 : 40), R = 4.6 + r() * 2, P = [[0.8, -3, 0], [0.86, 0.35, 0.3], [1, 0.8, 0.7], [1.16, 0.96, 1], [1.1, 1, 1], [0.8, 0.95, 0.5], [0.7, 0.6, 0]];
    sheet(g, P.length - 1, B.lo ? 5 : 9, (u, w) => { const q = P[Math.round(u * (P.length - 1))], h = q[1] < 0 ? q[1] : q[1] * H, s = w * TAU; return [x * (1 + h * 0.012) + cos(s) * R * q[0], h, z * (1 + h * 0.012) + sin(s) * R * q[0], q[2]]; }, { wrap: true });
  }
}), cols);
/** Brain coral: a dome with winding grooves. */
const brain = (B, cols) => stamp(B, once('brain' + B.lo, (g) => sheet(g, B.lo ? 4 : 10, B.lo ? 10 : 26, (u, v) => { const a = -v * TAU, e = u * 1.62, q = sin(a * 5 + sin(e * 7) * 2.2) * sin(e * 9 + sin(a * 3) * 1.6), k = 1 + 0.055 * q * min(1, u * 3); return [cos(a) * sin(e) * 20 * k, cos(e) * 15 * k + 1, sin(a) * sin(e) * 20 * k, 0.45 + q * 0.5 - u * 0.12]; }, { wrap: true })), cols);
/** Table coral: one flared trunk branching into three broad plates that overlap off-centre; pale knobbly rims, ribbed dark undersides. */
const plates = (B, v, cols) => { const big = B._scale() > 2.4 && !B.lo; stamp(B, once(`plate${v}${big}`, (g) => {
  const r = mulberry(390 + v), seg = big ? 40 : 18, f = v ? -1 : 1;
  tube(g, [[0, -4, 0, 12, 0.05], [0, 2, 0, 8, 0.1], [1, 10, 0, 6.6, 0.16], [2, 17, 0, 6.4, 0.2]], big ? 12 : 7, { tip: false });
  for (const [x, y, z, R] of [[13 * f, 21, 5, 25], [-14 * f, 29, -5, 20], [3 * f, 39, 3, 14]]) {
    const q = r() * 6, edge = (a) => 1 + 0.07 * sin(a * 3 + q) + 0.05 * sin(a * 5 - q * 2) + 0.022 * abs(sin(a * seg / 4)), rise = (a, u) => u * u * (3 + 1.6 * sin(a * 2 + q));
    tube(g, [[1, y * 0.42, 0, 5.6, 0.16], [x * 0.55, y - 9, z * 0.55, 5, 0.16], [x * 0.9, y - 2.5, z * 0.9, 8, 0.2]], big ? 10 : 6, { tip: false });
    // from the middle of the top, over the rim, back to the middle underneath: [share of R, height, colour]
    const P = big ? [[0.02, 1.6, 0.5], [0.4, 1.8, 0.52], [0.76, 1.7, 0.64], [0.93, 1.5, 0.86], [1, 0.4, 1], [0.985, -1.4, 0.96], [0.9, -2.7, 0.4], [0.55, -4, 0.22], [0.2, -5.6, 0.12]] : [[0.02, 1.6, 0.5], [0.8, 1.6, 0.66], [1, 0, 1], [0.88, -2.4, 0.34], [0.25, -5, 0.14]];
    sheet(g, P.length - 1, seg, (u, w) => { const a = -w * TAU, j = Math.round(u * (P.length - 1)), [k, h, t] = P[j], under = h < -2, rib = under && Math.round(w * seg) % 2 ? 0.16 : 0; return [x + cos(a) * R * k * edge(a), y + h + rise(a, k) + (rib ? 0.9 : 0), z + sin(a) * R * k * edge(a), t + rib]; }, { wrap: true });
    if (big) for (let k = 1; k < 15; k++) { const a = k * 2.4 + q, d = 0.23 * sqrt(k) * R; lump(g, 1.5 + (k % 3) * 0.5, x + cos(a) * d, y + 1.6 + rise(a, d / R), z + sin(a) * d); }
  }
}), cols); };
/** Sea anemone: plump foot and a crown of soft tentacles. */
const anemone = (B, cols) => stamp(B, once('anemone', (g) => { tube(g, [[0, -2, 0, 9, 0], [0, 5, 0, 8, 0.15], [0, 10, 0, 9, 0.3]], 10); for (let k = 0; k < 13; k++) { const a = k * 2.4, d = 2 + (k % 6) * 1.1, L = 9 + (k % 3) * 2; tube(g, [[cos(a) * d, 9, sin(a) * d, 2, 0.4], [cos(a) * (d + 5 + k % 3), 9 + L, sin(a) * (d + 5 + k % 3), 1.8, 1]], 4); } }), cols);
/** Five-armed sea star, slightly domed. */
const seaStar = (B, cols = ['#d9542f', '#ff8a5c', '#ffc79a']) => stamp(B, once('star', (g) => sheet(g, 3, 20, (u, v) => { const a = -v * TAU, k = (v * 20) % 4 / 4, R = 4.2 + 7.6 * (0.5 + 0.5 * cos(k * TAU)) ** 1.5; return [cos(a) * R * u, 0.3 + 3.2 * (1 - u * u), sin(a) * R * u, 0.2 + 0.8 * (1 - u) * (0.5 + 0.5 * cos(k * TAU))]; }, { wrap: true })), cols);
/** Ribbed scallop shell lying on the sand. */
const scallop = (g, lift, flip) => sheet(g, 3, 14, (u, v) => { const a = (v - 0.5) * 2.7, rib = abs(sin(v * 14 * PI / 2)), R = (10 + 0.7 * rib) * u * (1 - 0.13 * abs(a / 1.35) ** 3), y = sin(u * PI * 0.92) * 3.2 + 0.5 * rib * u; return [sin(a) * R, lift * u * 9 + flip * y, cos(a) * R, 0.2 + 0.5 * u + 0.3 * rib]; }, { both: true });
const shell = (B, cols) => stamp(B, once('shell', (g) => scallop(g, 0.05, 1)), cols);
/** Giant clam, open just enough to show off its pearl. Front +z. */
function clam(B) {
  const cols = ['#eebfa8', '#ffdcc8', '#fff8ec'];
  stamp(B, once('clamLow', (g) => sheet(g, 6, 28, (u, v) => { const a = -v * TAU, w = u > 0.6 ? 0.07 * sin(a * 9) * (u - 0.6) / 0.4 : 0; return [cos(a) * 46 * u * (1 + w), -3 + 20 * u ** 2.2 * (1 + w * 2), sin(a) * 34 * u * (1 + w), 0.1 + u * 0.8]; }, { wrap: true, both: true })), cols);
  stamp(B, once('clamTop', (g) => sheet(g, 6, 28, (u, v) => { const a = -v * TAU, w = u > 0.6 ? 0.07 * sin(a * 9) * (u - 0.6) / 0.4 : 0, x = cos(a) * 46 * u * (1 + w), y = 19 - 19 * u ** 2.2 * (1 + w * 2), z = sin(a) * 34 * u * (1 + w) + 34, k = 0.95; return [x, 18 + y * cos(k) + z * sin(k), y * -sin(k) + z * cos(k) - 34, 0.1 + u * 0.8]; }, { wrap: true, both: true })), cols);
  B.sph(['#f39ab4', '#ffc4d2'], 30, 0, 8, 0, 1.15, 0.3, 0.8); B.sph(['#dfe6ff', '#ffffff'], 12, 2, 23, 4);
}
/** One corner of the reef: a few species that belong together, big one first. */
function reefPatch(B, r, big = 1) { const seed = r() * 1e9, model = () => patchOf(B, mulberry(seed), big); B.near(model, model); }
function patchOf(B, r, big) {
  const [a, b, c] = [REEF[(r() * 3) | 0], REEF[(r() * 5) | 0], REEF[3 + ((r() * 2) | 0)]], q = r() * TAU, on = (k, d, s, fn) => B.at(cos(q + k) * d, 0, sin(q + k) * d, r() * TAU, s, fn), kind = (r() * 3) | 0;
  boulder(B, 1.1 * big, (r() * 5) | 0);
  if (kind === 0) { on(0, 8, 1.7 * big, () => staghorn(B, (r() * 3) | 0, a)); on(1.8, 40, 1, () => brain(B, c)); }
  else if (kind === 1) { on(0, 6, 1.6 * big, () => plates(B, (r() * 2) | 0, a)); on(2.2, 36, 1.1, () => sponge(B, (r() * 2) | 0, b)); }
  else { on(0, 8, 1.35 * big, () => seaFan(B, (r() * 2) | 0, a)); on(2.4, 34, 1.2, () => staghorn(B, (r() * 3) | 0, c)); }
  if (B.lo) return;
  on(3.5, 38, 0.9, () => anemone(B, b)); on(4.6, 44, 1.1, () => seaStar(B)); on(5.4, 34, 0.8, () => boulder(B, 0.8, 2));
}
/** Big coral head standing in the shallows: a family of rocks, the hero coral seated on the tallest, fans and sponges at its foot. kind 0 staghorn, 1 table coral */
function reefHead(B, r, kind) {
  const v = (r() * 5) | 0, a = REEF[(r() * 3) | 0], b = REEF[3 + ((r() * 2) | 0)], c = REEF[(r() * 3) | 0];
  const turn = r() * TAU, head = () => {
    boulder(B, 1.7, v); B.at(56, 0, 26, 0.7, 1, () => boulder(B, 1.15, v + 1)); B.at(-50, 0, 34, 2.2, 1, () => boulder(B, 0.85, v + 2)); B.at(-34, 0, -40, 4, 1, () => boulder(B, 1.3, v + 3));
    B.at(0, kind ? 42 : 40, 0, turn, kind ? 1.6 : 1.45, () => (kind ? plates(B, v % 2, a) : staghorn(B, v % 3, a)));
    B.at(58, 36, 24, 0.5, 0.95, () => seaFan(B, v % 2, b)); B.at(-54, 2, 58, 0, 1.15, () => sponge(B, v % 2, c)); B.at(22, 2, 58, 1, 0.9, () => staghorn(B, v % 3, b)); B.at(-40, 34, -40, 0, 1.1, () => brain(B, b));
  };
  B.near(head, head);
}
function turtle(B, cols = ['#2f7d5c', '#5fb36d', '#c6e08a']) {
  stamp(B, once('turtle', (g) => sheet(g, 7, 18, (u, v) => { const a = -v * TAU, e = u * 1.75, q = sin(a * 6) * sin(e * 6); return [cos(a) * sin(e) * 17, cos(e) * 11 + 3, sin(a) * sin(e) * 13.5, 0.4 + 0.35 * q - 0.2 * u]; }, { wrap: true })), cols);
  const skin = ['#7fb56a', '#b7dc8e'];
  B.sph(skin, 6, 20, 7, 0, 1.15, 0.95, 0.95); for (const s of [-1, 1]) { B.sph('#2b3a4a', 1.2, 24, 9, s * 3.6); B.sph(skin, 9, 9, 2.5, s * 16, 0.6, 0.25, 1.15, { ry: s * 0.6 }); B.sph(skin, 6, -13, 2, s * 12, 0.7, 0.25, 1, { ry: -s * 0.7 }); }
}

// ------------------------------------------------------------------ beach props (fronts face +z)
/** Canopy cut into gores of two alternating colours. */
const canopy = (n, R, h) => [0, 1].map((odd) => once(`canopy${n}|${R}|${odd}`, (g) => { for (let k = odd; k < n; k += 2) sheet(g, 3, 2, (u, v) => { const a = -((k + v) / n) * TAU, d = sin(u * 1.35) * R * (u === 1 ? 1 - 0.03 * sin(v * PI) : 1); return [cos(a) * d, h * cos(u * 1.35) - (u === 1 ? 2.5 * sin(v * PI) : 0), sin(a) * d, 0.35 + 0.65 * (1 - u)]; }, { both: true }); }));
const tone = (c, k = -0.1) => `#${new THREE.Color(c).offsetHSL(0.01, 0, k).getHexString()}`;
function parasol(B, col, s = 1, tilt = 0.16) {
  B.at(0, 0, 0, 0, s, () => {
    B.cyl(PALE, 1.7, 1.5, 62, 0, -2, 0, { seg: 6, rz: tilt }); const x = -sin(tilt) * 58, y = 44, [A, C] = canopy(8, 36, 19);
    B.at(x + 1, y, 0, 0, 1, () => { stamp(B, A, [tone(col), col]); stamp(B, C, ['#efdfc8', '#fffaf0']); B.sph(col, 2.6, 0, 20, 0); });
  });
}
function towel(B, col, stripe = '#fffaf0') { B.box(col, 24, 1.6, 50, 0, 0, 0, { b: 0.6 }); for (const z of [-16, 0, 16]) B.box(stripe, 24.4, 1.9, 4.5, 0, 0, z, { b: 0 }); B.box(tone(stripe, -0.03), 17, 4, 9, 0, 1, -19, { b: 1.9 }); }
function lounger(B, col) { for (const x of [-9, 9]) { B.box(PALE, 2, 2, 46, x, 7, 2, { b: 0 }); for (const z of [-14, 18]) B.box(PALE, 2, 8, 2, x, 0, z, { b: 0 }); } B.box(col, 19, 3, 30, 0, 8.6, 9, { b: 1.4 }); B.box(col, 19, 3, 24, 0, 8.6, -13, { rx: 0.62, b: 1.4 }); }
function ball(B, R, cols) { cols.forEach((c, k) => stamp(B, once(`ball${k}|${cols.length}|${R}`, (g) => sheet(g, 8, 3, (u, v) => { const a = -((k + v) / cols.length) * TAU, e = u * PI; return [cos(a) * sin(e) * R, R + cos(e) * R, sin(a) * sin(e) * R, 1 - u * 0.8]; })), [tone(c, -0.08), c])); }
const surfboard = (B, c, line) => { for (const [k, col] of [[0, [tone(c, -0.05), c]], [1, [line, line]]]) stamp(B, once('board' + k, (g) => sheet(g, 9, 8, (u, v) => { const a = v * TAU, w = 9.5 * sin(PI * min(1, u * 0.93 + 0.07)) ** 0.62 * (k ? 0.16 : 1), th = (k ? 1.75 : 1.5) * (u > 0.97 || u < 0.03 ? 0.3 : 1); return [cos(a) * w, u * 78, sin(a) * th + (u - 0.6) ** 2 * 7, u]; }, { wrap: true })), col); };
function buoyRing(B, x, y, z, R = 9) { hoop(B, ['#e9dcc4', '#fffaf0'], R, R * 0.31, x, y, z); for (let k = 0; k < 4; k++) hoop(B, [tone(CORAL, -0.05), CORAL], R, R * 0.35, x, y, z, { arc: 0.1, rz: k * PI / 2 + 0.4 }); }
function crate(B, s = 1, col = PALE) { B.box(col, 22 * s, 16 * s, 16 * s, 0, 0, 0, { b: 0.8 }); for (const y of [2, 10]) B.box(tone(col[1], -0.12), 23 * s, 2.6 * s, 17 * s, 0, y * s, 0, { b: 0 }); }
function barrel(B, s = 1) { B.lathe(WOOD, [[8 * s, 0], [10.5 * s, 10 * s], [10.5 * s, 15 * s], [8 * s, 25 * s], [0, 25 * s]], 0, 0, 0, { seg: 12 }); for (const y of [5, 19]) hoop(B, ['#5f6f7a', '#93a2aa'], 9.8 * s, 0.9 * s, 0, y * s, 0, { rx: PI / 2 }); }

/** Beach hut on low stilts: striped gable front, pitched roof, steps, round window. */
function hut(B, wall, roof, v = 0) {
  const W = 58, D = 54, H = [48, 56, 44][v % 3], y0 = 10, rise = [22, 26, 20][v % 3], ang = Math.atan2(rise, W / 2), body = [tone(wall, -0.07), wall];
  for (const x of [-25, 25]) for (const z of [-26, 22, 40]) B.cyl(WOOD, 2.8, 2.6, 14, x, -3, z, { seg: 6 });
  B.box(PALE, W + 10, 3.4, D + 30, 0, y0 - 2, 8, { b: 0.8 });
  for (let k = 0; k < 2; k++) B.box(PALE, 24, 2.6, 8, 0, 1 + k * 3.6, 58 - k * 7, { b: 0.6 });
  stamp(B, once('hut' + v % 3, (g) => extrude(g, [[-W / 2, 0], [W / 2, 0], [W / 2, H], [0, H + rise], [-W / 2, H]], -D / 2 - 3, D / 2 - 5, 0.8)), body);
  for (let k = -3; k <= 3; k += 2) { const x = k * 8.3; B.box(CREAM, 8.3, H - 3 + (W / 2 - abs(x)) * rise / (W / 2) - 3, 2, x, y0, D / 2 - 4, { b: 0 }); }
  const Ls = hypot(W / 2, rise) + 9;
  for (const s of [-1, 1]) { const cx = s * (W / 4 + 2.6), cy = H + rise / 2 - 0.6; B.box([tone(roof, -0.08), roof], Ls, 4.4, D + 18, cx, cy, -1, { rz: -s * ang, b: 1.2 }); B.box(CREAM, Ls, 6, 2.6, cx, cy - 1.8, D / 2 + 8, { rz: -s * ang, b: 0.8 }); }
  B.sph(CREAM, 3, 0, H + rise + 6, D / 2 + 8);
  B.box(CREAM, 25, 41, 3, 0, y0, D / 2 - 3.4, { b: 1 }); B.box([tone(roof, -0.12), tone(roof, -0.02)], 19, 37, 3, 0, y0, D / 2 - 2, { b: 1 }); B.sph(BUTTER, 1.7, 6, y0 + 17, D / 2);
  B.cyl(CREAM, 6.4, 6.4, 3, 0, H + 6, D / 2 - 5, { rx: PI / 2, seg: 14 }); B.cyl('#4f86a3', 4.6, 4.6, 4, 0, H + 6, D / 2 - 5, { rx: PI / 2, seg: 14 });
  if (v % 3 === 0) buoyRing(B, -21, 38, D / 2 - 0.6, 7);
  if (v % 3 === 1) B.at(26, 2, D / 2 + 10, 0, 0.86, () => B.at(0, 0, 0, -0.3, 1, () => surfboard(B, BUTTER, CORAL)));
  if (v % 3 === 2) for (const x of [-21, 21]) { B.box(WOOD, 11, 6, 7, x, y0 + 1, D / 2 + 4, { b: 0.8 }); B.puff(['#2a8c58', '#7fd069'], 6.5, x, y0 + 12, D / 2 + 4, 1.1, 0.8, 0.9); }
}
/** Ice-cream kiosk with a cone on the roof you can see from the start line. */
function kiosk(B, boards) {
  B.box(PALE, 128, 4, 96, 0, -1, 0, { b: 1 }); B.box([tone(MINT, -0.06), MINT], 104, 30, 60, 0, 3, -8); B.box(CREAM, 104, 40, 24, 0, 30, -25); for (const x of [-50, 50]) B.box(CREAM, 6, 46, 6, x, 30, 19, { b: 1 });
  B.box('#7a5a66', 96, 34, 2, 0, 33, -12); B.box(PALE, 114, 4, 16, 0, 32, 25, { b: 1 }); B.box([tone(CORAL, -0.05), CORAL], 118, 8, 72, 0, 76, -6);
  for (let k = 0; k < 9; k++) { const x = (k - 4) * 13; B.box(k % 2 ? CREAM : CORAL, 13, 2.4, 32, x, 66, 38, { rx: 0.5, b: 0.6 }); B.cyl(k % 2 ? CREAM : CORAL, 6.5, 6.5, 2.4, x, 58, 50.5, { rx: PI / 2 + 0.5, seg: 10 }); }
  for (let k = 0; k < 5; k++) { const x = (k - 2) * 16; B.cyl('#e9c391', 2.2, 3.4, 8, x, 36, 25, { seg: 7 }); B.sph([ROSE, '#fff0da', '#a8d9b0', '#c98f6a', '#ffd98a'][k], 4.2, x, 46, 25); }
  boards.push({ M: B.M.clone(), cell: 0, w: 66, h: 16.5, x: 0, y: 86, z: 33 });
  B.at(0, 84, -10, 0.3, 1, () => { // the cone itself, tipped back a little
    stamp(B, once('waffle', (g) => sheet(g, 18, 36, (u, v) => { const a = v * TAU, i = Math.round(u * 18), j = Math.round(v * 36), line = (i + j) % 6 === 0 || (j - i + 36) % 6 === 0, R = (3 + 21 * u) * (line ? 1.05 : 1); return [cos(a) * R, u * 50, sin(a) * R, line ? 0 : 0.7 + 0.3 * u]; }, { wrap: true })), ['#c07f3e', '#eab46a', '#f6cf8e']); B.cyl(['#c98a4a', '#f0c27c'], 25, 25, 5, 0, 47, 0);
    B.sph(['#f0808e', '#ffb3b5'], 27, 0, 62, 0, 1, 0.9, 1); for (let k = 0; k < 7; k++) B.sph('#f58f99', 6, cos(k * 0.9) * 22, 50 - (k % 3) * 3, sin(k * 0.9) * 22, 1, 1.4, 1);
    B.sph(['#f1dcb8', '#fffaf0'], 21, 1, 88, 0, 1, 0.92, 1); B.sph(['#b3283c', '#ee5a5a'], 6.5, 3, 110, 0); B.cyl('#7a9a4a', 0.8, 0.6, 12, 4, 114, 0, { rz: -0.4, seg: 5 }); B.box('#a8653a', 5, 30, 5, -12, 90, 2, { rz: 0.4 });
  });
}
function lifeguard(B) {
  for (const x of [-1, 1]) for (const z of [-1, 1]) { B.cyl(WOOD, 3.2, 2.8, 48, x * 28, -2, z * 25, { rz: x * 0.13, rx: -z * 0.11, seg: 7 }); }
  for (const z of [-1, 1]) for (const s of [-1, 1]) B.box(PALE, 3, 58, 2.4, s * 24, 4, z * 23, { rz: s * 0.86, b: 0 });
  B.box(PALE, 76, 4, 70, 0, 42, 6, { b: 1 }); B.box([tone(CREAM, -0.06), CREAM], 50, 40, 40, 0, 46, -6); B.box([tone(CORAL, -0.05), CORAL], 51, 9, 41, 0, 56, -6);
  B.box('#4f86a3', 32, 17, 3, 0, 66, 14); B.box(CREAM, 2.4, 17, 4, 0, 66, 14); B.box([tone(CORAL, -0.08), CORAL], 62, 5, 58, 0, 86, -2, { rx: 0.1 });
  for (const x of [-36, 36]) for (const z of [-24, 6, 38]) B.box(CREAM, 2.6, 18, 2.6, x, 45, z, { b: 0 }); for (const y of [53, 61]) { for (const x of [-36, 36]) B.box(CREAM, 2, 2.4, 66, x, y, 6, { b: 0 }); B.box(CREAM, 40, 2.4, 2, 17, y, 39, { b: 0 }); }
  B.box(PALE, 24, 3, 78, -20, 21, 70, { rx: 0.56, b: 0.6 }); for (let k = 0; k < 7; k++) B.box(WOOD, 24, 1.6, 2.4, -20, 5 + k * 6.1, 103 - k * 9.7, { b: 0 });
  buoyRing(B, 30, 56, 41, 8); B.cyl(CREAM, 1.4, 1.2, 48, 26, 88, -20, { seg: 6 }); stamp(B, once('flag', (g) => sheet(g, 3, 6, (u, v) => [v * 28, 20 * (1 - u) + sin(v * 5) * 2, sin(v * 6) * 3, 0.5 + u * 0.4 + 0.1 * cos(v * 6)], { both: true })), [CORAL, BUTTER]);
}
/** Split-screen camper van, side on (nose towards +x). */
function camper(B) {
  const A = [tone(AQUA, -0.08), AQUA];
  for (const x of [-34, 32]) for (const z of [-21, 21]) { B.cyl('#48505e', 11.5, 11.5, 9, x, 11.5, z - 4.5, { rx: PI / 2 }); B.cyl(CREAM, 6, 6, 10.4, x, 11.5, z - 5.2, { rx: PI / 2, seg: 12 }); }
  B.box(A, 116, 30, 50, 0, 9, 0, { b: 11 }); B.box([CREAM, '#fffaf0'], 108, 40, 47, -2, 34, 0, { b: 12 }); B.box(CREAM, 117, 2.6, 51, 0, 34, 0, { b: 1 });
  for (const s of [-1, 1]) { for (const x of [-36, -13, 10]) { B.box(CREAM, 21, 18, 2, x, 46, s * 23.2, { b: 1 }); B.box('#5c9db5', 17, 14, 2.6, x, 48, s * 23.4, { b: 1 }); } B.box('#5c9db5', 15, 14, 2.6, 33, 48, s * 23.4, { b: 1 }); B.cyl('#fff6cf', 5.4, 5.4, 4, 55, 24, s * 15, { rz: -PI / 2, seg: 14 }); B.sph(BUTTER, 2.2, 57, 15, s * 18); B.box('#5c9db5', 3, 15, 18, 50.6, 49, s * 10.5, { rz: 0.14, b: 1 }); }
  B.cyl(CREAM, 7.5, 7.5, 3, 57, 28, 0, { rz: -PI / 2 }); B.box(CREAM, 5, 5, 54, 59, 8, 0, { b: 2 }); B.box(CREAM, 5, 5, 54, -59, 8, 0, { b: 2 }); B.box('#e9d6b3', 92, 3, 40, -2, 74, 0);
  B.at(-40, 78.5, -9, 0, 1, () => { for (const [z, c, l] of [[0, BUTTER, CORAL], [19, CORAL, CREAM]]) { B.at(0, 0, z, 0, 1, () => { const M = B.M.clone(); B.M.multiply(new THREE.Matrix4().makeRotationZ(-PI / 2).multiply(new THREE.Matrix4().makeRotationY(PI / 2))); surfboard(B, c, l); B.M.copy(M); }); } });
  for (let k = 0; k < 7; k++) B.box(k % 2 ? CREAM : CORAL, 11, 1.8, 46, -36 + k * 11, 60, 44, { rx: 0.2, b: 0.4 }); for (const x of [-40, 34]) B.cyl(PALE, 1.4, 1.4, 58, x, 0, 65, { seg: 5 });
}
/** Straw roof: ragged skirts, each darker at the hem. */
function thatch(B, R, H, y, tiers = 3) {
  for (let k = 0; k < tiers; k++) { const r1 = R * (1 - k / tiers * 0.72), r0 = R * (0.9 - (k + 1) / tiers * 0.72), h0 = y + (k / tiers) * H * 0.94, h1 = y + ((k + 1) / tiers) * H; B.lathe(THATCH, [[r1 * 0.86, h0 + 2], [r1, h0 - 2], [max(r0, 3), h1], [0, h1 + 3]], 0, 0, 0, { seg: 16 }); const n = Math.round(r1 / 3); for (let j = 0; j < n; j++) { const a = (j / n) * TAU; B.card([THATCH[1], '#a87a3e'], 24, -15, cos(a) * r1 * 0.96, h0 + 3, sin(a) * r1 * 0.96, { ry: PI / 2 - a, sway: 0.1 }); } }
}
/** Surf shack: bamboo bar under a straw roof. */
function shack(B, boards) {
  B.box(PALE, 132, 5, 108, 0, -1, 0, { b: 1 });
  for (const x of [-54, 54]) for (const z of [-42, 42]) { B.cyl(['#b98d4f', '#e3c27d'], 4, 3.6, 78, x, 2, z, { seg: 8 }); for (const y of [22, 42, 62]) B.cyl('#a67a40', 4.5, 4.5, 1.6, x, y, z, { seg: 8 }); }
  B.box(WOOD, 116, 50, 4, 0, 4, -40); for (let k = 0; k < 15; k++) B.cyl(k % 2 ? ['#c79a58', '#e6c583'] : ['#b98d4f', '#d9b56e'], 3.9, 3.9, 30, (k - 7) * 7.6, 4, 38, { seg: 7 }); B.box(PALE, 126, 4, 18, 0, 34, 38, { b: 1 });
  for (const [x, c] of [[-42, CORAL], [-32, BUTTER], [30, AQUA]]) { B.cyl([c, tone(c, 0.06)], 3.4, 4.2, 9, x, 38, 38, { seg: 9 }); B.cyl(CREAM, 0.5, 0.5, 12, x + 2, 42, 38, { rz: -0.3, seg: 4 }); } B.sph(['#7a4f34', '#b07a4c'], 5, 8, 42, 38); B.sph(['#e89a3c', '#ffd070'], 5, 44, 42, 36, 1, 1.3, 1); B.tuft(['#3d9a55', '#8fd968'], 0.6, 44, 48, 36);
  B.at(0, 0, 0, 0, 1, () => thatch(B, 88, 44, 74)); boards.push({ M: B.M.clone(), cell: 1, w: 84, h: 21, x: 0, y: 66, z: 47 });
  for (const x of [-26, 0, 26]) { B.cyl(WOOD, 2, 2, 18, x, 3, 60, { seg: 6 }); B.cyl(CORAL, 7, 7, 4, x, 21, 60, { seg: 12 }); }
}
function boardRack(B, cols) { for (const x of [-34, 34]) B.cyl(WOOD, 2.6, 2.4, 44, x, -2, 0, { seg: 7 }); for (const y of [14, 36]) B.box(PALE, 78, 3, 3, 0, y, 0, { b: 0.8 }); cols.forEach(([c, l], k) => B.at((k - (cols.length - 1) / 2) * 20, -1, 4.5, 0, 0.92, () => surfboard(B, c, l))); }
function campFire(B) {
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; B.sph(['#8a8080', '#cbbca8'], 4.8, cos(a) * 15, 2, sin(a) * 15, 1.15, 0.8, 1, { ry: k }); }
  for (let k = 0; k < 5; k++) B.cyl(WOOD, 2.4, 1.8, 24, cos(k * 1.257) * 9, 0, sin(k * 1.257) * 9, { seg: 6, rz: cos(k * 1.257) * 0.75, rx: -sin(k * 1.257) * 0.75 });
  for (const [r, h, c] of [[6.5, 26, '#ff8a3c'], [4.4, 19, '#ffc04a'], [2.4, 11, '#fff0b0']]) B.lathe(c, [[r * 0.6, 3], [r, 7], [r * 0.55, h * 0.6], [0, h]], (7 - r) * 0.3, 0, (7 - r) * 0.9, { seg: 9, glow: true });
  for (const a of [0.5, 2.5, 4.4]) B.at(cos(a) * 42, 0, sin(a) * 42, -a + PI / 2, 1, () => { B.cyl(WOOD, 6.5, 6, 46, 23, 6, 0, { rz: PI / 2, seg: 9 }); B.cyl('#ecd2a8', 5.4, 5.4, 0.8, 23.6, 6, 0, { rz: PI / 2, seg: 9 }); });
}
function torch(B, h = 58) { B.cyl(['#a9803f', '#dcb970'], 2.6, 2.2, h, 0, -1, 0, { seg: 6 }); B.lathe(WOOD, [[2.4, h - 4], [5.6, h + 6], [5, h + 8], [0, h + 8]], 0, 0, 0, { seg: 8 }); B.lathe('#ffb545', [[3, h + 7], [4.6, h + 11], [2, h + 18], [0, h + 24]], 0, 0, 0, { seg: 7, glow: true }); }

/** Sandcastle that won first prize: bucket towers, keep, gate, moat and flags. */
function castle(B) {
  const S = ['#d9ae6c', '#f7dda0'], tower = (x, z, R, H, flag) => B.at(x, 0, z, 0, 1, () => {
    B.lathe(S, [[R * 1.16, -2], [R, 6], [R * 0.86, H], [R * 0.98, H + 2], [R * 0.98, H + 9], [R * 0.78, H + 9], [R * 0.78, H + 4], [0, H + 4]], 0, 0, 0, { seg: 16 });
    const n = max(5, Math.round(R / 3)); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; B.box('#f3d592', R * 0.32, 7, R * 0.24, cos(a) * R * 0.88, H + 8, sin(a) * R * 0.88, { ry: PI / 2 - a, b: 0 }); }
    if (flag) { B.lathe([tone(CORAL, -0.06), ROSE], [[R * 0.84, H + 5], [R * 0.3, H + R * 1.1], [0, H + R * 1.5]], 0, 0, 0, { seg: 14 }); B.cyl(CREAM, 0.9, 0.8, 26, 0, H + R * 1.4, 0, { seg: 5 }); stamp(B, once('pennant', (g) => sheet(g, 2, 4, (u, v) => [v * 17, (u - 0.5) * 11 * (1 - v), sin(v * 5) * 1.4, 0.5], { both: true })), [flag, flag]); }
    B.sph('#8a6238', R * 0.16, 0, H * 0.62, R * 0.86, 1, 1.5, 0.5);
  });
  B.lathe(['#d2a564', '#f0d193'], [[142, -3], [128, 5], [112, 9], [0, 9]], 0, 0, 0, { seg: 26 });
  B.at(0, 7, 0, 0, 1, () => {
    const c4 = [[-72, -52], [72, -52], [-72, 52], [72, 52]];
    for (const [a, b] of [[0, 1], [0, 2], [1, 3]]) { const [x0, z0] = c4[a], [x1, z1] = c4[b], L = hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0); B.at((x0 + x1) / 2, 0, (z0 + z1) / 2, ry, 1, () => { B.box(S, L, 40, 17, 0, -2, 0, { b: 3 }); for (let k = 0; k < L / 17; k++) B.box('#f3d592', 9, 8, 15, -L / 2 + 10 + k * 17, 37, 0, { b: 0 }); }); }
    for (const s of [-1, 1]) { B.box(S, 48, 40, 17, s * 47, -2, 52, { b: 3 }); for (let k = 0; k < 3; k++) B.box('#f3d592', 9, 8, 15, s * (32 + k * 14), 37, 52, { b: 0 }); }
    B.box(S, 52, 52, 20, 0, -2, 54, { b: 3 }); B.cyl('#8a6238', 13, 13, 3, 0, 20, 62, { rx: PI / 2, seg: 16 }); B.box('#8a6238', 26, 20, 3, 0, -2, 63.4, { b: 0.4 }); B.at(0, 44, 65, 0, 1.2, () => { const M = B.M.clone(); B.M.multiply(new THREE.Matrix4().makeRotationX(PI / 2 - 0.1)); shell(B, ['#ef8f86', '#ffd7c2', '#fff4e6']); B.M.copy(M); });
    c4.forEach(([x, z], k) => tower(x, z, 23, 54 + (k % 2) * 8)); tower(0, -8, 38, 84); tower(0, -8, 24, 112, CORAL); tower(-38, -14, 16, 92, BUTTER); tower(36, 4, 14, 80, AQUA);
    B.box(WOOD, 24, 2.4, 44, 0, -1, 86, { rx: 0.12, b: 0.6 });
  });
  for (const [a, d] of [[0.9, 120], [1.25, 116], [2.1, 118], [2.5, 122], [4, 120]]) B.at(cos(a) * d, 6, sin(a) * d, a, 1, () => (a > 2 && a < 2.4 ? seaStar(B) : shell(B, ['#ef8f86', '#ffd7c2', '#fff4e6'])));
}
function pail(B, col, s = 1) { B.at(0, 0, 0, 0, s, () => { B.lathe([tone(col, -0.07), col], [[20, 0], [22, 2], [29, 46], [32, 47], [32, 51], [28, 51], [26, 44], [0, 40]], 0, 0, 0, { seg: 20 }); hoop(B, [CREAM, CREAM], 30, 1.4, 0, 48, 0, { arc: 0.5, rx: 0.9 }); B.lathe(['#eacb8c', '#fbe7b6'], [[27, 42], [22, 52], [10, 58], [0, 59]], 0, 0, 0, { seg: 14 }); }); }
function spade(B, col, s = 1) { B.at(0, 0, 0, 0, s, () => { B.cyl(PALE, 2.6, 2.6, 62, 0, 18, 0, { seg: 8, rz: 0.2 }); hoop(B, [col, col], 7, 2.3, -15.6, 85, 0, { rz: 0.2 }); B.box([tone(col, -0.07), col], 24, 32, 4, 3, -6, 0, { rz: 0.2, b: 2 }); }); }

// ------------------------------------------------------------------ harbour
const HULLS = { row: [62, 26, 15], fish: [132, 48, 32], sail: [96, 34, 20] };
const boatHull = (B, k, cols) => stamp(B, once('hull' + k, (g) => hull(g, ...HULLS[k])), cols);
function rowBoat(B, c) { boatHull(B, 'row', [tone(c, -0.12), c, PALE[1]]); for (const x of [-14, 6]) B.box(PALE, 6, 2, 21, x, 9, 0, { b: 0.5 }); for (const s of [-1, 1]) B.cyl(PALE, 1, 1, 52, 24, 14, s * 7, { rz: PI / 2 + 0.05, ry: s * 0.12, seg: 5 }); }
function fishBoat(B, c) {
  boatHull(B, 'fish', [tone(CORAL, -0.1), c, PALE[1]]); B.box(PALE, 104, 2, 34, -8, 16, 0, { b: 0.4 });
  B.box([tone(CREAM, -0.05), CREAM], 34, 36, 27, -20, 17, 0, { b: 3 }); B.box([tone(c, -0.05), c], 42, 5, 34, -18, 52, 0); for (const s of [-1, 1]) for (const x of [-28, -13]) B.box('#4f86a3', 10, 11, 2, x, 35, s * 13.4, { b: 0.8 }); B.box('#4f86a3', 2, 12, 20, -2.6, 34, 0, { b: 0.8 });
  B.cyl(WOOD, 2, 1.4, 74, 18, 16, 0, { seg: 7 }); B.cyl(WOOD, 1.4, 1, 52, 20, 24, 0, { rz: -0.95, seg: 6 }); B.cyl('#5a6672', 0.4, 0.4, 62, 17, 88, 0, { rz: -2.2, seg: 4 });
  for (let k = 0; k < 5; k++) B.sph([CORAL, '#fff6e6', BUTTER][k % 3], 4.2, 26 + (k % 3) * 7, 21, (k - 2) * 5); buoyRing(B, -20, 33, 14.6, 5.5); B.at(-46, 18, 4, 0.2, 0.8, () => crate(B));
}
function lobsterPot(B) { stamp(B, once('pot', (g) => sheet(g, 10, 12, (u, v) => { const a = v * TAU, c = Math.round(v * 12) % 2 === Math.round(u * 10) % 2; return [(u - 0.5) * 30, 5 + cos(a) * 10.5, -sin(a) * 10.5, c ? 1 : 0]; }, { wrap: true })), ['#2f6f7a', '#7fc0ba']); for (const x of [-14, 0, 14]) hoop(B, PALE, 11.4, 1.1, x, 5, 0, { ry: PI / 2 }); B.box(WOOD, 32, 2, 22, 0, 0, 0, { b: 0.5 }); }
/** Fishermen's shed: boarded walls, tiled roof, a loft hoist and nets hung out to dry. */
function shed(B, wall, roof, W = 86) {
  const H = 50, D = 64, rise = 30, ang = Math.atan2(rise, W / 2), Ls = hypot(W / 2, rise) + 10;
  B.box(STONE, W + 8, 6, D + 8, 0, -1, -4); stamp(B, once('shed' + W, (g) => extrude(g, [[-W / 2, 0], [W / 2, 0], [W / 2, H], [0, H + rise], [-W / 2, H]], -D / 2 - 4, D / 2 - 4)), [tone(wall, -0.06), wall]);
  for (let k = -3; k <= 3; k++) { const x = k * W / 7.4; B.box(tone(wall, -0.06), 1.8, H + (W / 2 - abs(x)) * rise / (W / 2) - 5, 1.6, x, 3, D / 2 - 3.6, { b: 0 }); }
  for (const s of [-1, 1]) { B.box([tone(roof, -0.07), roof], Ls, 5, D + 16, s * (W / 4 + 3), H + rise / 2 - 0.4, -4, { rz: -s * ang, b: 1.4 }); B.box(CREAM, Ls, 6, 2.6, s * (W / 4 + 3), H + rise / 2 - 2, D / 2 + 4.6, { rz: -s * ang, b: 0.8 }); }
  for (const s of [-1, 1]) { B.box([tone(CORAL, -0.1), CORAL], 19, 40, 3, s * 10, 3, D / 2 - 2.6, { b: 0.8 }); B.box(CREAM, 19, 3, 4, s * 10, 21, D / 2 - 2.6, { b: 0 }); }
  B.box(CREAM, 18, 18, 3, 0, H + 2, D / 2 - 3); B.box('#4f86a3', 13, 13, 4, 0, H + 4.5, D / 2 - 3); B.box(WOOD, 4, 4, 26, 0, H + 24, D / 2 + 8, { b: 1 }); B.cyl(ROPE, 0.7, 0.7, 22, 0, H + 4, D / 2 + 18, { seg: 4 }); B.sph('#6f7f8a', 2.4, 0, H + 3, D / 2 + 18);
}
function netRack(B) {
  for (const x of [-46, 0, 46]) B.cyl(WOOD, 2.8, 2.4, 50, x, -2, 0, { seg: 7 }); B.cyl(WOOD, 2, 2, 100, 50, 46, 0, { rz: PI / 2, seg: 6 });
  for (const s of [-1, 1]) for (let k = 0; k <= 8; k++) { const x = s * 23 + (k - 4) * 5; B.cyl('#4aa3a0', 0.55, 0.55, 40 - 5 * sin(k / 8 * PI), x, 6 + 5 * sin(k / 8 * PI), 2.4, { seg: 3 }); if (k < 5) B.box('#4aa3a0', 41, 0.9, 0.9, s * 23, 10 + k * 8, 2.4, { b: 0 }); if (k % 2 === 0) B.sph(k % 4 ? '#fff6e6' : CORAL, 3, x, 45, 3); }
}
/** Jetty running out to sea (away from the road, towards -z). */
function jetty(B, L) {
  for (let k = 0; k < L / 13; k++) B.box(PALE, 46, 3, 11.6, 0, 9, -k * 13, { j: 0.05, b: 0 }); for (const x of [-21, 21]) B.box(WOOD, 4, 5, L, x, 4.4, -L / 2 + 6, { b: 0.8 });
  for (let k = 0; k <= L / 72; k++) for (const s of [-1, 1]) { const z = -k * 72, tall = k % 2 === 0; B.cyl(WOOD, 4, 3.6, tall ? 62 : 44, s * 25, -20, z, { seg: 8 }); if (tall && s > 0) { B.box(WOOD, 3, 3, 14, s * 25, 42, z, { b: 0.6 }); } B.sph(CREAM, 4.2, s * 25, tall ? 42 : 24, z, 1, 0.6, 1); }
  B.box(PALE, 130, 3, 60, 0, 9, -L - 20, { b: 1 }); for (const x of [-60, -20, 20, 60]) for (const z of [-L + 6, -L - 46]) B.cyl(WOOD, 4, 3.6, 40, x, -22, z, { seg: 8 });
}
function lighthouse(B) {
  const y = (k) => 22 + k * 32, R = (k) => 34 - k * 3;
  B.lathe(STONE, [[46, -4], [44, 14], [39, 22], [0, 22]], 0, 0, 0, { seg: 22 }); for (let k = 0; k < 5; k++) B.lathe(k % 2 ? [tone(CORAL, -0.06), CORAL] : ['#efe2cc', '#fffaf0'], [[R(k), y(k)], [R(k + 1), y(k + 1)]], 0, 0, 0, { seg: 22 });
  B.lathe([tone(CORAL, -0.1), CORAL], [[19, 180], [28, 184], [28, 189], [0, 189]], 0, 0, 0, { seg: 22 }); for (let k = 0; k < 11; k++) B.cyl(CREAM, 0.9, 0.9, 12, cos(k * TAU / 11) * 26, 188, sin(k * TAU / 11) * 26, { seg: 4 }); hoop(B, [CREAM, CREAM], 26, 1.1, 0, 200, 0, { rx: PI / 2 });
  B.cyl('#fff1b0', 13, 13, 24, 0, 189, 0, { seg: 14, glow: true }); for (let k = 0; k < 7; k++) B.box(NAVY, 2, 25, 2, cos(k * TAU / 7) * 14, 189, sin(k * TAU / 7) * 14, { b: 0 }); B.lathe([tone(CORAL, -0.08), ROSE], [[19, 212], [18, 216], [11, 226], [3, 231], [0, 232]], 0, 0, 0, { seg: 18 }); B.sph(BUTTER, 3.6, 0, 235, 0);
  B.box(CREAM, 20, 34, 6, 0, 18, 33, { b: 2 }); B.box(NAVY, 14, 28, 6, 0, 18, 34.4, { b: 2 }); for (const [h, z] of [[88, 28], [140, 23]]) { B.box(CREAM, 12, 16, 5, 0, h, z, { b: 2 }); B.box('#4f86a3', 8, 12, 6, 0, h + 2, z, { b: 1.4 }); }
}

// ------------------------------------------------------------------ jungle ruins
const MOSS = ['#4f9a52', '#93cf66'];
/** Friendly stone head, older than anyone remembers. mood 0 smiling, 1 surprised */
function tiki(B, mood) { const model = () => headOf(B, mood); B.near(model, model); }
function headOf(B, mood) {
  const S = STONE, dark = '#6a5a50';
  B.box(S, 72, 16, 62, 0, -4, 0, { b: 4 }); B.box(S, 58, 92, 46, 0, 10, 0, { b: 9 }); B.box(S, 66, 16, 54, 0, 70, 2, { b: 6 });
  for (const s of [-1, 1]) {
    B.box(S, 11, 34, 20, s * 33, 38, -2, { b: 4 }); B.cyl(S, 6, 6, 5, s * 34, 38, 9, { rx: PI / 2, seg: 12 });
    B.sph('#4a4640', 6.4, s * 15, 56, 22, 1, 1.25, 0.5); B.sph('#fffaf0', 2.2, s * 15 + 2, 59.5, 25, 1, 1, 0.5); B.sph(ROSE, 5.4, s * 21.5, 41, 22.4, 1.25, 0.8, 0.35);
  }
  B.box(S, 13, 13, 12, 0, 42, 25, { b: 5 });
  if (mood) { B.sph(dark, 8.5, 0, 26, 22, 1, 1.1, 0.5); B.sph(CORAL, 4.6, 0, 21.4, 24.4, 1.1, 0.8, 0.5); }
  else { B.sph(dark, 15, 0, 31, 21, 1.15, 0.9, 0.35); B.box(S, 40, 14, 9, 0, 31, 22.5, { b: 4 }); B.box('#fff1d4', 20, 4.4, 4, 0, 27, 24.6, { b: 1.4 }); }
  stamp(B, once('crest', (g) => { for (let k = 0; k < 9; k++) blade(g, { L: 34 + 10 * sin(k / 8 * PI), W: 7, ry: PI / 2 + (k - 4) * 0.36, rise: 1.45, droop: 0.7, segs: 4, x: (k - 4) * 5.4, y: 98, z: -4 }); }), JUNGLE);
  for (const [x, y, z, r] of [[-20, 87, 12, 11], [24, 86, -6, 13], [-34, 13, 18, 12], [30, 11, 20, 10], [-29, 74, 4, 6]]) B.sph(MOSS, r, x, y, z, 1.3, 0.35, 1.1);
}
function column(B, h, broken = false) {
  B.box(STONE, 30, 10, 30, 0, -3, 0, { b: 2.4 }); for (let y = 6, k = 0; y < h; y += 17, k++) B.cyl(STONE, 10.6, 10.2, 16.4, (k % 2) * 0.8, y, 0, { ry: k, j: 0.05, seg: 12 });
  if (broken) B.blob(STONE, 9.4, 1, h + 2, 0, 1, 0.55, 1, { seed: 3, rough: 0.4 }); else B.box(STONE, 28, 8, 28, 0, h + 1, 0, { b: 2.4 });
  B.sph(MOSS, 9, 7, 3, 11, 1.4, 0.5, 1); for (let k = 0; k < 3; k++) B.frond(['#2a8c55', '#7fcf68'], 22, 0, h * 0.75, 0, { ry: k * 2.1 + h, rise: 0.3, droop: 2.6, wide: 0.4, segs: 3, sway: 0.4 });
}
function ruin(B) {
  B.box(STONE, 220, 7, 96, 0, -2, 0, { b: 2 }); B.box(STONE, 190, 7, 76, 0, 5, -6, { b: 2 });
  for (const x of [-72, -24, 24, 72]) B.at(x, 12, -14, 0, 1, () => column(B, x === 24 ? 46 : 74, x === 24)); B.box(STONE, 76, 13, 26, -48, 96, -14, { b: 3 }); B.sph(MOSS, 15, -60, 109, -12, 2, 0.35, 0.8);
  B.at(30, 9, 34, 0.5, 1, () => B.cyl(STONE, 10, 9.6, 40, 0, 9, 0, { rz: PI / 2, seg: 12 })); B.at(96, 0, 40, 0.2, 1, () => { B.box(STONE, 24, 14, 20, 0, -2, 0, { ry: 0.4, b: 3 }); B.sph(MOSS, 9, 3, 11, 0, 1.3, 0.35, 1); });
}

// ------------------------------------------------------------------ the wreck
/** Galleon aground on the bar: planked sides with holes, ribs showing, broken mast. Bow towards +x. */
function wreck(B) {
  const L = 300, W = 96, H = 78, st = 15, rows = 7, wide = (u) => W / 2 * (u < 0.5 ? 0.72 + 0.28 * ss(0, 0.5, u) : 1 - ((u - 0.5) / 0.5) ** 2.2), top = (u) => H * (1 + 0.9 * (u - 0.42) ** 2 * 2.2);
  const at = (u, e, s) => [(u - 0.5) * L + (u > 0.85 ? (u - 0.85) * 60 * e : 0), top(u) * e ** 1.35, s * wide(u) * min(1, 0.16 + e ** 0.5 * 0.92)];
  const gone = (r, k, s) => (s > 0 ? [[2, 8], [3, 8], [3, 9], [4, 8], [4, 9], [5, 9], [6, 4], [6, 5], [5, 5], [6, 10], [6, 11]] : [[6, 7], [6, 8], [5, 8], [4, 3], [6, 12]]).some(([a, b]) => a === r && b === k);
  const wood = [['#6d4a3a', '#a8774f'], ['#7a5340', '#b98a5c'], ['#64443a', '#9a6c4a']];
  for (let r = 0; r < rows; r++) stamp(B, once('strake' + r, (g) => {
    for (const s of [-1, 1]) for (let k = 0; k < st; k++) { if (gone(r, k, s)) continue; sheet(g, 1, 1, (u, v) => { const [x, y, z] = at((k + u) / st, (r + v * 0.95) / rows, s); return [x, y, z * (1 + 0.025 * (r % 2)), 0.2 + v * 0.8]; }, { both: true }); }
  }), r === 5 ? ['#c4524a', '#e47a62'] : wood[r % 3]);
  stamp(B, once('ribs', (g) => { for (let k = 1; k < 14; k++) for (const s of [-1, 1]) tube(g, Array.from({ length: 6 }, (_, j) => { const [x, y, z] = at(k / 14, 0.04 + j / 5 * (k % 3 === 0 && k > 6 ? 1.16 : 0.97), s); return [x, y, z * 0.93, 3, j / 5]; }), 5); for (const s of [-1, 1]) tube(g, Array.from({ length: 10 }, (_, k) => { const u = k < 5 ? k * 0.075 : 0.1 + k * 0.1; const [x, y, z] = at(min(1, u), 1, s); return [x, y + 2, z, 3.4, 0.8]; }).slice(0, 5), 6); }), ['#7d5a44', '#c79a68']);
  sheetDeck(B, at);
  // stern castle with windows and lantern
  B.box(wood[1], 62, 40, 70, -122, 76, 0, { b: 3 }); B.box(['#c4524a', '#e47a62'], 68, 7, 78, -122, 114, 0, { b: 2 }); B.box(wood[0], 4, 34, 66, -154, 78, 0); for (const z of [-20, 0, 20]) { B.box(BUTTER, 3, 20, 14, -156, 84, z, { b: 1 }); B.box('#6d4a3a', 4, 20, 1.6, -156.6, 84, z, { b: 0 }); }
  for (const z of [-24, 0, 24]) B.box(BUTTER, 14, 14, 3, -122 + z, 90, 35, { b: 1 }); for (const s of [-1, 1]) for (let k = 0; k < 6; k++) B.cyl(PALE, 1.6, 1.6, 14, -150 + k * 11, 121, s * 35, { seg: 5 }); for (const s of [-1, 1]) B.box(PALE, 62, 3, 3, -122, 134, s * 35, { b: 0.8 });
  B.cyl(WOOD, 2, 2, 20, -156, 120, 0, { seg: 6 }); B.sph(['#ffd070', '#fff3c0'], 7, -156, 146, 0, 1, 1.2, 1, { glow: true });
  B.cyl(WOOD, 7, 5, 150, 6, 20, 0, { rz: 0.1, seg: 10 }); B.cyl(WOOD, 3.4, 3, 116, 56, 128, 0, { rz: PI / 2 + 0.1, seg: 7 }); B.cyl(WOOD, 6.4, 5, 62, 74, 44, 6, { rz: -0.5, seg: 9 }); B.cyl(WOOD, 5, 2.6, 92, 140, 92, 0, { rz: -1.1, seg: 8 });
  B.lathe(WOOD, [[8, 146], [16, 150], [18, 164], [0, 164]], -9, 0, 0, { seg: 12 });
  stamp(B, once('rag', (g) => sheet(g, 8, 12, (u, v) => { const tear = u > 0.6 ? max(0, sin(v * 17) * 0.5 + sin(v * 7 + 1) * 0.5) * 0.4 : 0, y = 126 - 78 * u * (1 - tear); return [-46 + v * 96 + u * 5, y, 5 + 15 * sin(u * PI * 0.8) * sin(v * PI) + 2 * sin(v * 14), 0.9 - 0.5 * u + 0.12 * sin(v * 14)]; }, { both: true })), ['#e3c9a2', '#fff4dd']);
  for (const [x, y, z, r] of [[120, 8, 22, 15], [-60, 5, 44, 17], [20, 4, 46, 12]]) B.sph(MOSS, r, x, y, z, 1.4, 0.6, 0.6);
}
const sheetDeck = (B, at) => stamp(B, once('wreckDeck', (g) => sheet(g, 10, 4, (u, v) => { const [x, y, z] = at(0.02 + u * 0.92, 0.8, 1); return [x, y, z * (v * 2 - 1) * 0.94, (Math.round(v * 4) % 2) * 0.6 + 0.2]; }, { both: false })), ['#8f6a4c', '#c79a68']);
function chest(B) {
  B.box(WOOD, 40, 20, 26, 0, 0, 0, { b: 2 }); for (const x of [-14, 14]) B.box(BUTTER, 5, 21, 27.4, x, 0, 0, { b: 1 }); B.at(0, 20, -12, 0, 1, () => { B.cyl(WOOD, 13, 13, 40, -20, 12, -6, { rz: -PI / 2, seg: 16 }); for (const x of [-14, 14]) B.cyl(BUTTER, 13.6, 13.6, 5, x - 2.5, 12, -6, { rz: -PI / 2, seg: 16 }); });
  for (let k = 0; k < 16; k++) B.cyl(['#e8a93a', '#ffe08a'], 4, 4, 1.4, cos(k * 2.4) * (3 + k), 19 + (16 - k) * 0.5, sin(k * 2.4) * (2 + k * 0.5), { rx: 0.3 * sin(k), rz: 0.4 * cos(k * 1.7), seg: 10 }); B.sph(CORAL, 3.4, 8, 26, 4); B.sph(AQUA, 3, -7, 27, 3);
}

// ------------------------------------------------------------------ sea
/**
 * The lagoon itself. A small height map (distance to the nearest beach) paints pale shallows, turquoise shelves and the deep;
 * islets added with isleAt() get their own sandbar and lapping foam.
 */
function seaMesh(ctx, look, isles) {
  const b = ctx.track.bounds, M = 3700, x0 = b.minX - M, z0 = b.minY - M, w = b.maxX - b.minX + 2 * M, d = b.maxY - b.minY + 2 * M, nx = 260, nz = Math.round(nx * d / w), D = new Uint16Array(nx * nz * 4), F = THREE.DataUtils.toHalfFloat, P = [];
  const shore = ctx.half + 14 + 260 + 61, step = ctx.track.length / ctx.N; // shore: where the beach slope meets the water
  for (let i = 0; i < ctx.N; i += 4) if (!ctx.inZone(i, 'glide')) { const f = ctx.frame(i, 0), end = min(...ctx.glide.map((z) => min(abs(i - z.from), abs(i - z.to)))) * step + 90; P.push(f.x, f.z, min(shore, end)); }
  for (let j = 0, o = 0; j < nz; j++) for (let i = 0; i < nx; i++, o += 4) {
    const x = x0 + (i + 0.5) / nx * w, z = z0 + (j + 0.5) / nz * d; const edge = i === 0 || j === 0 || i === nx - 1 || j === nz - 1; let m = 1500, k = 1500;
    for (let q = 0; q < P.length && !edge; q += 3) { const dx = P[q] - x, dz = P[q + 1] - z, R = m + P[q + 2], e = dx * dx + dz * dz; if (e < R * R) m = sqrt(e) - P[q + 2]; }
    for (const s of isles) { const dx = x - s.x, dz = z - s.z, e = dx * dx + dz * dz; if (!edge && e < (s.far + k) ** 2) k = min(k, sqrt(e) - s.rad(Math.atan2(dz, dx))); }
    D[o] = F(min(m, k)); D[o + 1] = F(k); D[o + 3] = F(1);
  }
  const map = new THREE.DataTexture(D, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true;
  const C = (c) => ({ value: new THREE.Color(c) });
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { sand: C('#d9f5df'), light: C('#86eadb'), mid: C('#35c7d3'), deep: C('#1290c8'), foam: C('#ffffff'), haze: C(look.fog[0]), box: { value: new THREE.Vector4(x0, z0, w, d) } }]);
  Object.assign(uniforms, { map: { value: map }, uTime: ENV.uTime, uNoise: { value: noiseTexture() } });
  const mat = new THREE.ShaderMaterial({ uniforms, fog: true,
    vertexShader: `varying vec3 vW;
      #include <fog_pars_vertex>
      void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 sand, light, mid, deep, foam, haze; uniform vec4 box; uniform sampler2D map, uNoise; uniform float uTime; varying vec3 vW;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = vW.xz; float t = uTime;
        vec2 q = texture2D( map, ( p - box.xy ) / box.zw ).rg;
        vec4 n = texture2D( uNoise, p / 2600.0 + 0.23 ), rip = texture2D( uNoise, p / 610.0 + vec2( t * 0.004, -t * 0.003 ) );
        vec2 warp = rip.rb - 0.5;
        float near = smoothstep( 30.0, 300.0, q.x ), d = q.x + ( n.r - 0.5 ) * 460.0 * near + ( rip.r - 0.5 ) * 90.0 * near;
        vec3 c = mix( sand, light, smoothstep( -10.0, 70.0, d ) );
        c = mix( c, mid, smoothstep( 50.0, 330.0, d ) );
        c = mix( c, deep, smoothstep( 330.0, 1150.0, d ) );
        float grass = smoothstep( 0.60, 0.74, texture2D( uNoise, p.yx / 940.0 + 0.6 ).r ) * smoothstep( 70.0, 190.0, d ) * ( 1.0 - smoothstep( 420.0, 800.0, d ) ); // weed beds under the shelf
        c = mix( c, vec3( 0.03, 0.42, 0.48 ), grass * 0.34 );
        float dist = length( vV() ), fade = 1.0 - smoothstep( 900.0, 3600.0, dist );
        float web = texture2D( uNoise, p / 350.0 + warp * 0.20 + vec2( t * 0.010, t * 0.006 ) ).g, web2 = texture2D( uNoise, p.yx / 560.0 - warp * 0.24 - vec2( t * 0.007, t * 0.011 ) ).g;
        c = mix( c, mix( light, foam, 0.35 ), smoothstep( 0.30, 0.66, web * 0.62 + web2 * 0.5 ) * mix( 0.50, 0.24, smoothstep( 0.0, 700.0, d ) ) * fade );
        float sp = texture2D( uNoise, p / 700.0 + vec2( t * 0.02, -t * 0.013 ) ).b * texture2D( uNoise, p / 330.0 - vec2( t * 0.02, t * 0.025 ) ).r;
        c = mix( c, foam, smoothstep( 0.60, 0.67, sp ) * 0.6 * ( 0.3 + 0.7 * fade ) );
        float up = 1.0 - abs( normalize( vV() ).y ); c = mix( c, haze, pow( up, 7.0 ) * 0.42 );
        float lap = 7.0 + 10.0 * rip.r + 3.0 * sin( t * 1.2 + p.x * 0.02 + p.y * 0.017 ), ring = abs( q.y - lap - 15.0 - 5.0 * sin( t * 0.9 + p.x * 0.013 ) );
        c = mix( c, foam, ( 1.0 - smoothstep( lap - 3.0, lap, q.y ) ) * 0.95 );
        c = mix( c, foam, ( 1.0 - smoothstep( 1.4, 3.4, ring ) ) * smoothstep( 0.40, 0.55, rip.r ) * 0.75 );
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`.replace(/vV\(\)/g, '( vW - cameraPosition )') });
  const S = max(b.maxX - b.minX, b.maxY - b.minY) + 11000, m = new THREE.Mesh(new THREE.PlaneGeometry(S, S).rotateX(-PI / 2), mat);
  m.position.set((b.minX + b.maxX) / 2, -6.5, (b.minY + b.maxY) / 2);
  return m;
}

// ------------------------------------------------------------------ sea creatures and boats (moving, instanced)
function sailBoat(B) {
  boatHull(B, 'sail', [tone(CORAL, -0.08), '#fffaf0', PALE[1]]); B.box(PALE, 74, 2, 25, -6, 12, 0, { b: 0.5 }); B.cyl(WOOD, 1.8, 1.2, 124, 6, 12, 0, { seg: 6 }); B.cyl(WOOD, 1.3, 1.1, 52, 5, 25, 0, { rz: PI / 2, seg: 5 });
  const sail = (key, pts, cols) => stamp(B, once(key, (g) => sheet(g, 7, 5, (u, v) => { const [a, b, c] = pts, x = (a[0] + (b[0] - a[0]) * v) * (1 - u) + c[0] * u, y = (a[1] + (b[1] - a[1]) * v) * (1 - u) + c[1] * u; return [x, y, 9 * sin(v * PI) * (1 - u) * (0.5 + 0.5 * sin(u * PI)), Math.round(u * 7) % 2 ? 0.75 : 0.95]; }, { both: true })), cols);
  sail('mainsail', [[3, 28], [-46, 27], [4, 132]], ['#e9d9bd', '#fffaf0']); sail('jib', [[44, 22], [9, 28], [7, 118]], [ROSE, CORAL]);
}
const fin = (g, pts, th = 1.2) => extrude(g, pts, -th, th, 0.2);
function dolphin(B) {
  stamp(B, once('dolphin', (g) => {
    const P = [[-42, 3, 2.2], [-30, 1, 4.4], [-16, 0, 8.4], [0, 0, 11.4], [14, 0, 11], [24, 0, 8.6], [30, -1, 5], [35, -2.4, 3.6], [41, -2.8, 2.6], [43, -2.8, 0.4]];
    sheet(g, 9, 12, (u, v) => { const q = P[Math.round(u * 9)], a = -v * TAU; return [q[0], q[1] + cos(a) * q[2], sin(a) * q[2] * 0.92, cos(a) < -0.2 ? 0.95 : 0.25 + 0.2 * cos(a)]; }, { wrap: true });
    sheet(g, 4, 6, (u, v) => { const a = v * TAU, c = 17 * (1 - u) ** 0.8 + 1.5; return [-3 - 11 * u ** 1.3 + cos(a) * c / 2, 8 + 15 * u, sin(a) * (2.2 - 1.6 * u), 0.2]; }, { wrap: true }); // back fin
    for (const s of [-1, 1]) {
      foil(g, s, 4, (u) => [-42 - 9 * u ** 1.4, 3 + 2 * sin(u * 2.6), u * 19, 12 * (1 - u * u * 0.85), 3.4 * (1 - u * 0.8)], 0.2, 0.45);
      foil(g, s, 3, (u) => [12 - 11 * u ** 1.3, -5 - 9 * u, 6 + u * 17, 11 * (1 - u * u * 0.8), 3 * (1 - u * 0.7)], 0.2, 0.6);
    }
  }), ['#4a7fc0', '#7fb0e2', '#f4faff']);
  for (const s of [-1, 1]) B.sph('#24384f', 1.5, 27, 1.5, s * 6.2);
}
/** Whale cruising at the surface, nose towards +x, y 0 = waterline: long back with a ridge, pale grooved jaw, flippers spread on the water, flukes lifted clear behind. */
function whale(B) {
  const P = [[134, 5, 0.5, 0.5], [131, 5, 9, 13], [122, 6, 18, 25], [106, 7, 26, 36], [84, 8, 32, 43], [56, 9, 36, 47], [26, 9, 36, 46], [-6, 8, 32, 41], [-38, 6, 26, 32], [-68, 5, 20, 23], [-96, 6, 15, 15], [-120, 11, 11.5, 10], [-142, 19, 9, 8], [-160, 27, 7, 7]]; // spine: x, height, girth up, girth sideways
  const jaw = (x) => 14 * ss(134, 118, x) * ss(-10, 60, x) - 16 * ss(30, -30, x) + 2; // height of the line between blue back and pale jaw
  stamp(B, once('whale', (g) => {
    const seg = 34;
    sheet(g, 13, seg, (u, v) => {
      const [x, y, R, Z] = P[13 - Math.round(u * 13)], a = -v * TAU, h = y + cos(a) * R, ridge = max(0, cos(a)) ** 14 * 4 * ss(60, -20, x), low = h < jaw(x);
      return [x, h + ridge, sin(a) * Z, low ? (Math.round(v * seg) % 2 && x > 20 && x < 130 ? 0.7 : 0.98) : 0.06 + 0.3 * max(0, cos(a))];
    }, { wrap: true });
    sheet(g, 5, 8, (u, v) => { const a = v * TAU, c = 34 * (1 - u) ** 0.9 + 3; return [-46 - 20 * u ** 1.4 + cos(a) * c / 2, 28 + 21 * u, sin(a) * (5 - 3.6 * u), 0.05 + 0.2 * u]; }, { wrap: true }); // back fin
    for (const s of [-1, 1]) {
      foil(g, s, 8, (u) => [-160 - 6 * sin(u * PI) - 34 * u ** 1.7, 29 + 13 * sin(u * 2.1) - 6 * u, u * 74 - 1.5, 38 * (1 - u ** 2.4) + 8 * sin(u * PI) + 2, 10 * (1 - u * 0.8)], 0.16, 0.86);
      foil(g, s, 7, (u) => [58 - 44 * u ** 1.3, 5 + 9 * sin(u * 2.4) - 9 * u, 36 + u * 66, 34 * (1 - u ** 2.6 * 0.86), 9 * (1 - u * 0.75)], 0.2, 0.9);
    }
  }), ['#3568ae', '#6aa6e0', '#a9cdec', '#f3f8fb']);
  for (const s of [-1, 1]) {
    B.sph('#22364d', 5.2, 92, 25, s * 36.6, 1, 1.15, 0.4); B.sph('#ffffff', 1.9, 94.5, 28, s * 37.4); B.sph(ROSE, 6, 78, 17, s * 41.6, 1.2, 0.7, 0.35); // eye and cheek
    B.sph('#2c5a9a', 2.4, 78, 40, s * 5, 1.6, 0.6, 1); // blowholes
  }
  for (const [x, z, k] of [[112, 10, 2.6], [104, -9, 2.2], [119, -2, 2], [96, 15, 1.8]]) B.sph('#d9ecf6', k, x, 8 + 26 * sqrt(max(0, 1 - ((x - 70) / 64) ** 2 * 0.72)), z, 1.3, 0.6, 1.3); // barnacle dots on the head
}
/** Froth along the whale's waterline: a wavy collar and a wake of patches behind. */
function whaleFoam(B) {
  const side = [[-104, 5], [-84, 15], [-60, 23], [-30, 34], [0, 41], [30, 45], [60, 45], [88, 40], [110, 30], [124, 15], [128, 0]], at = (q) => { const k = min(9.999, abs(q)), i = k | 0, f = k - i, s = Math.sign(q); return [side[i][0] + (side[i + 1][0] - side[i][0]) * f, s * (side[i][1] + (side[i + 1][1] - side[i][1]) * f)]; };
  stamp(B, sheet(shape(), 1, 72, (u, v) => { const [x, z] = at(v * 20 - 10 || 0.001), w = 7 + 3 * sin(v * 60) + 2 * sin(v * 101); return [x * (1 + u * w / 130), 0.3 * (1 - u), z * (u ? 1 : 0.8) + Math.sign(z) * u * w, 1 - u * 0.3]; }, { both: true }), ['#c8f3ee', '#ffffff']);
}
/** Fountain from the blowhole: a soft column that opens into falling arcs. */
function spout(B) {
  const W = ['#c4ecf4', '#ffffff'];
  B.lathe(W, [[7, 0], [4.4, 10], [3.8, 36], [6, 50], [9, 57], [7, 63], [0, 66]], 0, 0, 0, { seg: 10 });
  for (let k = 0; k < 7; k++) { const a = k * 2.4, d = 7 + (k % 3) * 2; B.sph(W, 8 - (k % 3) * 1.4, cos(a) * d, 60 + (k % 2) * 5, sin(a) * d, 1, 0.85, 1); }
  for (let k = 0; k < 9; k++) { // each jet breaks up into drops that shrink as they fall
    const a = k / 9 * TAU, far = [30, 42, 24][k % 3], up = [70, 52, 82][k % 3], q = (u) => [cos(a) * (6 + far * u), 58 + up * u - (up + 34) * u * u, sin(a) * (6 + far * u)];
    stamp(B, once('jet' + k, (g) => tube(g, [0, 0.16, 0.32, 0.46].map((u) => [...q(u), 4.4 - u * 5, 1 - u * 0.4]), 6)), W);
    for (const [u, R] of [[0.62, 2.7], [0.78, 2], [0.93, 1.3]]) { const [x, y, z] = q(u); B.sph(W, R, x, y, z, 1, 1.25, 1); }
  }
}
/** Ring of water thrown up where a dolphin leaves or meets the sea. */
const splash = (B) => { for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, h = 17 + (k * 5) % 3 * 4; stamp(B, once('spray' + k, (g) => tube(g, [[cos(a) * 9, -4, sin(a) * 9, 4.4, 0], [cos(a) * 13, h * 0.6, sin(a) * 13, 3, 0.6], [cos(a) * 21, h, sin(a) * 21, 1.4, 1]], 5)), ['#a8e6e8', '#ffffff']); } };
function crab(B) {
  const c = ['#d9482f', '#ff8159']; B.sph(c, 7, 0, 6, 0, 1.35, 0.72, 1);
  for (const s of [-1, 1]) { B.cyl(c, 0.9, 0.9, 5, s * 3, 9, 4, { seg: 5 }); B.sph('#fffaf0', 2.1, s * 3, 14.6, 4); B.sph('#2b3a4a', 1.1, s * 3, 14.8, 5.8); B.sph(c, 3.9, s * 13, 9, 6, 1, 0.85, 1.1); B.cone(c, 2, 5, s * 14.5, 11, 8, { seg: 5, rx: 0.5 }); for (let k = 0; k < 3; k++) B.cyl(c, 0.8, 1.1, 8, s * 14, 0, -5 + k * 4, { rz: s * 0.9, seg: 4 }); }
}

/** Two builders filled with the same places: the full models are drawn up close, the plain ones once their map tile is `far` units away. */
export function byDistance(full, plain, far) {
  const tiles = new Map(), out = new THREE.Group();
  for (const [b, level] of [[full, 0], [plain, 1]]) {
    const keys = [...b.buckets].filter(([, q]) => q.idx.length).map(([k]) => k);
    b.build().children.forEach((m, n) => {
      const [, i, j] = keys[n].split('|'), lod = tiles.get(keys[n]) || new THREE.LOD(); tiles.set(keys[n], lod);
      lod.position.set((+i + 0.5) * b.chunk, 0, (+j + 0.5) * b.chunk); m.position.copy(lod.position).negate(); (lod.userData.m ||= [])[level] = m;
    });
  }
  for (const lod of tiles.values()) { for (const level of [0, 1]) lod.addLevel(lod.userData.m[level] || new THREE.Object3D(), level * far); out.add(lod); }
  return out;
}

export function build(ctx, B, anim, scene, look) {
  const r = mulberry(1962064047), { half, N } = ctx, isles = [], boards = [], pools = [], still = (m) => { scene.add(m); return m; };
  // leaf cards and lamps are light, so they share map tiles twice as wide: half the draw calls
  const bucket = B.bucket, wide = (q) => Math.floor(q / B.chunk / 2) * B.chunk * 2 + 1, full = new B.constructor({ chunk: 700 }), plain = new B.constructor({ chunk: 700 }); let to = null;
  const unused = new B.constructor({ chunk: 1e9 }); // the leaves of a plain model: the full one's are drawn at every distance
  B.bucket = (type, x, z) => (type !== 'main' && to === plain ? unused.bucket(type, x, z) : type !== 'main' ? bucket.call(B, type, wide(x), wide(z)) : to ? to.bucket(type, x, z) : bucket.call(B, type, x, z));
  /** What fn builds is only drawn from nearby. Across the bay you see what `low` builds instead (often fn again, with B.lo on), or nothing if it is small. */
  B.near = (fn, low) => { if (to || B.lo) return fn(); to = full; fn(); if (low) { const lo = B.lo; to = plain; B.lo = true; low(); B.lo = lo; } to = null; };
  /** Run fn at lap sample i, d units beyond the road edge (d < 0: left). Local +z looks back at the road, +x runs along it. */
  const put = (i, d, fn, { turn = 0, s = 1, y = 0, clear = 30 } = {}) => {
    const lat = Math.sign(d) * (half + abs(d)), f = ctx.frame(i, lat); if (ctx.near(f.x, f.z).d < half + clear) return; // too close to another stretch of road
    B.at(f.x, y, f.z, -f.a + (d > 0 ? PI : 0) + turn, s, () => fn(f));
  };
  const from = (a, b) => a + r() * (b - a);
  /** Copse of palms with a little ground dressing: tallest in the middle, all leaning seaward. */
  const grove = (i, d, n, spread = 5, tint = 0) => {
    for (let k = 0; k < n; k++) put(i + (k - (n - 1) / 2) * spread + from(-0.8, 0.8), d + Math.sign(d) * ((k % 2) * 46 - 18 + from(-8, 8)), () => palm(B, k === (n >> 1) ? 4 : (k * 2 + i | 0) % 4, (tint + (k === 1)) % 3), { turn: from(0.5, 2.6), s: from(0.86, 1.08), clear: 130 });
    put(i + from(-2, 2), d * 0.9, () => { dune(B, 1, 3); B.near(() => B.at(20, 0, 6, 1, 0.6, () => boulder(B, 1, n % 5))); });
  };
  const isle0 = (x, z, R, H, seed, { sx = 1, ry = 0, cols = ISLE, ...o } = {}, fn) => {
    const u0 = (1 - 5.5 / (H + 12)) ** (1 / (o.power || 1.6)); isles.push({ x, z, far: R * 1.4 * max(1, sx), rad: (w) => { const a = w + ry; return R * u0 * (1 + 0.10 * sin(a * 2 + seed) + 0.07 * sin(a * 3 - seed * 2) + 0.03 * sin(a * 7 + seed)) * hypot(cos(a) * sx, sin(a)); } });
    B.at(x, 0, z, ry, 1, () => { stamp(B, isle(shape(), R, H, seed, { sx, ...o }), cols); if (fn) fn(); });
  };
  const rock = (R, H, seed, x = 0, z = 0, o = {}) => seaStack(B, R, H, seed, { x, z, ...o });
  const crown = (x, y, z, R, col = ['#23875a', '#86d267']) => { B.puff(col, R, x, y, z, 1.25, 0.6, 1.15); B.puff(col, R * 0.62, x + R * 0.9, y - R * 0.15, z + R * 0.3, 1.15, 0.65, 1); };
  /** Rock pool in the sand: water, damp rim, stones, reef life round it. */
  const pool = (i, d, R, big) => put(i, d, (f) => {
    const seed = i * 0.7, edge = (a) => 1 + 0.12 * sin(a * 2 + seed) + 0.08 * sin(a * 3 + seed * 2);
    stamp(B, sheet(shape(), 3, 26, (u, v) => { const a = -v * TAU, k = R * edge(a) * (0.86 + u * 0.42); return [cos(a) * k * 1.25, [0.9, 2.6, 1.6, 0.1][Math.round(u * 3)], sin(a) * k * 0.86, u]; }, { wrap: true }), ['#c7a56e', '#d9bb84', '#f3d79c']);
    pools.push(B.M.clone(), Array.from({ length: 26 }, (_, k) => { const a = k / 26 * TAU, q = R * edge(a) * 0.95; return [cos(a) * q * 1.25, sin(a) * q * 0.86]; }));
    B.near(() => { for (let k = 0; k < 6; k++) { const a = k * 1.05 + seed, q = R * edge(a) * 1.04; B.at(cos(a) * q * 1.25, 0, sin(a) * q * 0.86, a, from(0.35, 0.7), () => boulder(B, 1, k % 5)); } });
    B.at(-R * 0.62, 0, -R * 0.5, 0, 1, () => reefPatch(B, r, big)); B.at(R * 0.9, 0, -R * 0.42, 0, 0.8, () => reefPatch(B, r, big * 0.8));
  });

  // ---- promenade: striped huts behind a boardwalk on the sea side, open beach on the lagoon side
  const walk = [27, 99];
  for (let i = walk[0]; i < walk[1]; i++) put(i, -128, () => { const plank = () => B.box(PALE, 13.3, 3, 54, 0, 5, 0, { j: 0.05, b: 0.6 }); B.near(plank, plank); });
  for (let i = walk[0]; i < walk[1]; i += 6) {
    put(i, -128, () => { for (const z of [-22, 22]) B.box(WOOD, 88, 5, 4, 40, 1, z, { b: 0.6 }); });
    put(i, -158, () => { B.cyl(CREAM, 2.8, 2.4, 62, 0, 0, 0, { seg: 8 }); B.sph('#ffe9a8', 4.6, 0, 65, 0, 1, 1, 1, { glow: true }); B.cyl(ROPE, 1, 1, 84, 0, 26, 0, { rz: PI / 2, seg: 4 }); for (let k = 1; k < 8; k++) B.sph([CORAL, '#fff3c4', AQUA][k % 3], 2.2, k * 10.5, 62 - 11 * sin(k / 8 * PI), 0, 1, 1, 1, { glow: k % 3 === 1 }); });
  }
  [[31, CORAL, NAVY, 0], [36, MINT, '#2f8f93', 1], [41, BUTTER, '#d9694e', 2], [70, AQUA, '#d9694e', 1], [75, ROSE, '#2f8f93', 0], [80, '#fff0d0', '#d9694e', 2], [85, MINT, NAVY, 0], [95, CORAL, '#2f8f93', 1]].forEach(([i, wall, roof, v]) => put(i, -212, () => { const model = () => hut(B, wall, roof, v); B.near(model, model); }, { s: 1.04 }));
  put(56, -216, () => B.near(() => kiosk(B, boards), () => kiosk(B, [])), { s: 1.02 }); for (const [i, c] of [[49, CORAL], [51.4, AQUA]]) put(i, -186, () => { B.cyl(PALE, 1.6, 1.6, 18, 0, 0, 0); B.cyl(CREAM, 11, 11, 2, 0, 18, 0); parasol(B, c, 0.9, 0.04); });
  grove(46, -238, 3, 3); grove(63.5, -240, 2, 4, 1); grove(90, -236, 3, 3, 0); grove(24, -238, 3, 5, 1);
  // the beach
  const shade = (i, d, v, s = 0.82) => put(i, d, () => { shadeTree(B, v, ['#3b9560', '#a5dc74']); dune(B, 1, 2); }, { s, turn: from(0, 6) });
  const sunbathe = (i, d, c1, c2, kind) => put(i, d, () => B.near(() => { parasol(B, c1); B.at(-26, 0, 10, 0.25, 1, () => (kind ? lounger(B, c2) : towel(B, c2))); B.at(24, 0, 14, -0.12, 1, () => (kind ? lounger(B, c2) : towel(B, c1))); if (kind) B.at(48, 0, 26, 0, 1, () => ball(B, 9, [CORAL, CREAM, AQUA, CREAM, BUTTER, CREAM])); }), { turn: from(-0.4, 0.4) });
  sunbathe(31, 120, CORAL, AQUA, 1); sunbathe(36.5, 172, BUTTER, ROSE, 0); sunbathe(41, 128, AQUA, BUTTER, 0); put(53, 196, () => lifeguard(B), { turn: 0.25 }); put(47, 178, () => rowBoat(B, CORAL), { turn: 0.7, y: -2 });
  sunbathe(64, 138, CORAL, CREAM, 1); sunbathe(69, 186, AQUA, CORAL, 0); sunbathe(83, 126, BUTTER, AQUA, 0); put(76, 132, () => boardRack(B, [[CORAL, CREAM], [MINT, NAVY], [BUTTER, CORAL]]));
  put(90, 152, () => { pail(B, CORAL, 0.5); B.at(26, 0, 8, 0, 0.55, () => spade(B, AQUA)); B.at(-34, 0, -6, 0, 0.4, () => pail(B, BUTTER)); });
  grove(28, 232, 3, 4); grove(60, 236, 3, 4, 1); grove(92, 226, 3, 4, 2); shade(76, 214, 1);

  // ---- coral garden: pools on the banks, reef heads offshore, a rock arch across the swim
  put(122, -186, () => { B.at(0, 0, 0, 0, 1.25, () => clam(B)); B.at(76, 0, -14, 0, 1.2, () => reefPatch(B, r, 1.1)); B.at(-78, 0, -8, 0, 1, () => reefPatch(B, r, 0.8)); seaStar(B); }, { turn: -0.5 });
  pool(140, 196, 40, 1); pool(158, -198, 46, 1.15); pool(212, 196, 44, 1.1); pool(236, -194, 40, 0.95); pool(256, 188, 34, 0.8);
  grove(174, 226, 3, 4, 1); grove(146, -232, 2, 4); grove(222, -226, 3, 4); shade(244, 214, 0, 0.9);
  put(170, -170, () => B.near(() => turtle(B)), { turn: 1.2, s: 1.15 }); put(173, -196, () => B.near(() => turtle(B)), { turn: 1.5, s: 0.8 }); put(228, 168, () => B.near(() => turtle(B)), { turn: -1.9 });
  rockArch(B, ctx, 192);
  /** Coral head in the shallows off the beach. kind 0 staghorn, 1 table coral */
  const reef = (i, d, s, kind) => { const lat = Math.sign(d) * (half + abs(d)), f = ctx.frame(i, lat); if (ctx.near(f.x, f.z).d < half + 330) return; isles.push({ x: f.x, z: f.z, far: 90 * s, rad: () => 58 * s }); B.at(f.x, -13, f.z, -f.a + (d > 0 ? PI : 0) + from(-0.4, 0.4), s, () => reefHead(B, r, kind)); };
  for (const [i, d, s, kind] of [[112, 400, 1.35, 0], [134, -420, 1.6, 1], [150, 430, 1.5, 1], [178, -440, 1.5, 0], [204, 410, 1.3, 0], [214, -410, 1.4, 1], [250, -430, 1.6, 0], [566, -410, 1.55, 1], [606, -430, 1.6, 0], [650, -410, 1.4, 1]]) reef(i, d, s, kind);

  // ---- harbour
  put(283, -206, () => shed(B, '#fff0d6', '#d9694e'), { turn: 0.1 }); put(291, -214, () => shed(B, AQUA, NAVY, 76)); put(301, -208, () => shed(B, ROSE, '#2f8f93', 82), { turn: -0.08 });
  put(296, -132, () => { netRack(B); B.near(() => B.at(64, 0, 0, 0.3, 1, () => { crate(B); B.at(2, 16, 0, 0.3, 0.9, () => crate(B)); B.at(25, 0, 4, 0.1, 1, () => crate(B, 1, ['#c9785a', '#f2ab80'])); })); });
  put(286, -138, () => B.near(() => { lobsterPot(B); B.at(3, 11, 0, 0.1, 1, () => lobsterPot(B)); B.at(40, 0, 6, 0.6, 1, () => lobsterPot(B)); B.at(-34, 0, 4, 0, 1, () => barrel(B)); B.at(-54, 0, -8, 0, 1, () => barrel(B)); }));
  put(317, -240, () => { jetty(B, 330); B.at(-74, -9, -120, 1.45, 1, () => fishBoat(B, AQUA)); B.at(72, -9, -210, -1.7, 1, () => fishBoat(B, '#fff0d0')); B.at(56, -8, -70, 1.7, 1, () => rowBoat(B, CORAL)); B.at(0, 12, -340, 0.3, 1, () => { crate(B); B.at(30, 0, 6, 1, 1, () => barrel(B)); B.at(-34, 0, 4, 0.4, 1, () => lobsterPot(B)); }); });
  put(312, -150, () => rowBoat(B, NAVY), { turn: 1.1 }); put(327, -160, () => rowBoat(B, BUTTER), { turn: -0.8 });
  { const f = ctx.frame(346, -(half + 640)); isle0(f.x, f.z, 250, 62, 2, { ry: -f.a, sx: 1.2, green: 0.42, power: 2.6 }, () => {
    rock(60, 84, 3, -196, -40); rock(48, 112, 5, 196, -60); rock(34, 58, 8, 232, 30, { green: 0.7 }); B.at(0, 48, 0, PI, 1.12, () => lighthouse(B)); B.at(84, 46, 24, PI + 0.3, 1, () => shed(B, '#fffaf0', CORAL, 70));
    for (const [x, z, v] of [[-86, -20, 1], [-104, 34, 4], [120, 70, 0]]) B.at(x, 40, z, v, 1, () => palm(B, v, v % 3)); crown(150, 48, -20, 24); crown(-196, 90, -40, 24); crown(196, 118, -60, 20);
  }); ctx.mark('lighthouse', f.x, f.z);
    const piv = new THREE.Group(); piv.position.set(f.x, 276, f.z); // two soft beams sweeping the bay
    const beam = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    for (const s of [0, PI]) { const g = new THREE.ConeGeometry(50, 520, 14, 1, true).translate(0, -260, 0).rotateZ(PI / 2).rotateY(s), P = g.attributes.position; g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: P.count }, (_, k) => { const q = max(0, 1 - abs(P.getX(k)) / 500) * 0.035; return [q, q * 0.9, q * 0.6]; }).flat(), 3)); piv.add(new THREE.Mesh(g, beam)); } scene.add(piv); anim.push((t) => { piv.rotation.y = t * 0.5; }); }
  put(290, 168, () => { rowBoat(B, AQUA); B.at(66, 0, 10, 0.4, 1, () => lobsterPot(B)); }, { turn: 0.5 }); put(322, 176, () => netRack(B), { turn: 0.2 });
  grove(274, 226, 3, 4); shade(306, 212, 2, 0.95); grove(340, 230, 2, 5); grove(356, -226, 3, 5, 2); grove(374, 226, 3, 5); put(364, -170, () => { boulder(B, 1.8, 1); B.at(40, 0, 10, 1, 1, () => boulder(B, 1, 2)); dune(B, 1.3, 4); }); put(386, -176, () => blossomBush(B, 1.5));

  // ---- surf camp, straight ahead out of the bend
  put(424, 200, () => shack(B, boards), { turn: 0.5 }); put(436, 172, () => camper(B), { turn: 0.35 }); put(415, 160, () => boardRack(B, [[BUTTER, CORAL], [CORAL, CREAM], [MINT, NAVY], ['#fff0d0', AQUA]]), { turn: 0.55 });
  put(447, 178, () => campFire(B)); put(430, 118, () => torch(B)); put(441, 122, () => torch(B)); put(410, 214, () => torch(B)); put(453, 132, () => torch(B));
  put(404, -170, () => { parasol(B, AQUA); B.at(-24, 0, 8, 0.3, 1, () => towel(B, CORAL)); B.at(26, 0, 10, 0, 1, () => towel(B, BUTTER)); }); put(462, 170, () => { for (const [x, c, l] of [[-34, CORAL, CREAM], [0, AQUA, CREAM], [34, BUTTER, CORAL]]) B.at(x, -7, 0, x * 0.01, 1, () => surfboard(B, c, l)); });
  grove(398, 230, 3, 4); grove(418, 246, 2, 4, 1); grove(458, 232, 3, 4, 2); grove(412, -222, 3, 4, 1); grove(478, -214, 3, 4); shade(486, 210, 2, 0.95); grove(508, -216, 2, 5, 2);
  put(470, 150, () => blossomBush(B, 1.4, ['#f08a3c', '#ffc27a'])); put(494, -168, () => blossomBush(B, 1.5)); put(500, 160, () => { ball(B, 13, [CORAL, CREAM, BUTTER, CREAM, AQUA, CREAM]); dune(B, 1.2, 3); });

  // ---- wreck cove
  { const f = ctx.frame(601, half + 590); isle0(f.x, f.z, 260, 14, 4, { ry: -f.a, sx: 1.15, green: 2, power: 2 }, () => {
    const M = B.M.clone(); B.at(-10, -10, -6, 0.42, 1, () => { B.M.multiply(new THREE.Matrix4().makeRotationX(0.2)).multiply(new THREE.Matrix4().makeRotationZ(0.05)); B.near(() => wreck(B), () => wreck(B)); }); B.M.copy(M);
    B.at(-40, 8, 130, 0.4, 1.1, () => chest(B)); B.at(60, 8, 140, 0, 1, () => { barrel(B); B.at(34, 9, 10, 0.7, 1, () => { B.M.multiply(new THREE.Matrix4().makeRotationX(PI / 2)); barrel(B); }); }); B.at(-190, 4, 60, 2, 1, () => palm(B, 1, 1)); B.at(-205, 2, 20, 1, 0.9, () => palm(B, 0)); B.at(190, 0, 80, 5, 1, () => palm(B, 2, 2)); B.at(150, 5, 130, 0, 1.2, () => boulder(B, 1.6, 3));
  }); ctx.mark('wreck', f.x, f.z); }
  put(548, -186, () => B.near(() => turtle(B)), { turn: 0.6, s: 1.2 }); put(551, -214, () => B.near(() => turtle(B)), { turn: 0.9, s: 0.8 }); put(610, -190, () => { chest(B); B.at(50, 0, 4, 0.3, 1, () => barrel(B)); }, { turn: 0.2, s: 0.95 });
  pool(536, 192, 38, 0.95); pool(580, -196, 46, 1.15); pool(640, 190, 38, 0.95); pool(662, -196, 42, 1.05);
  grove(530, -224, 3); grove(545, -226, 3, 4, 1); shade(625, -206, 0, 0.9); grove(638, -224, 3, 4, 2); shade(668, 210, 1);

  // ---- tiki jungle, ending at the lookout
  jungleFloor(ctx, still, 686, 872);
  const bed = (i, d, s = 1, warm = 0) => put(i, d, () => { banana(B, (i | 0) % 2, JUNGLE); B.near(() => { B.at(30, 0, 14, i, 0.95, () => taro(B, (i | 0) % 3)); if (s > 1) B.at(-32, 0, 10, i * 2, 0.8, () => taro(B, (i + 1 | 0) % 3, ['#237a5c', '#4fb768', '#b4e07e'])); }); if (s <= 1) B.tuft(['#1f7f52', '#8fd66a'], 1.7, -28, 0, 8, { cell: LEAF.fern, n: 3 }); B.tuft(['#1f7f52', '#7fcf62'], 1.9, 10, 0, 26, { cell: LEAF.fern, n: 3 }); if (warm) B.at(-8, 0, 34, 0, 0.9, () => blossomBush(B, 1, warm > 1 ? ['#f08a3c', '#ffc27a'] : ['#e8557a', '#ff97a4'])); }, { s, turn: from(-0.5, 0.5) });
  for (const [i, d, s, w] of [[692, 120, 1, 1], [698, 196, 1.2, 0], [712, -126, 1, 0], [716, 170, 1.2, 2], [727, 128, 1, 0], [732, -190, 1.3, 1], [742, 190, 1.3, 0], [750, -132, 1, 0], [762, 134, 1.1, 1], [772, -128, 1, 2], [778, 196, 1.3, 0], [790, 140, 1, 0], [796, -196, 1.2, 0], [806, 178, 1.2, 1], [818, -134, 1, 0], [826, 132, 1.05, 0], [840, 188, 1.2, 2], [852, -176, 1.1, 1], [862, 140, 0.9, 0]]) bed(i, d, s, w);
  for (const s of [-1, 1]) put(706, s * 104, () => tiki(B, s > 0 ? 1 : 0), { turn: s * 0.75, s: 0.98 }); put(757, 206, () => ruin(B), { turn: -0.15 }); put(784, -134, () => tiki(B, 1), { turn: 0.5, s: 0.7 }); put(812, 150, () => { B.at(-26, 0, 0, 0.3, 1, () => column(B, 40, true)); B.at(30, 0, -20, 0, 1, () => column(B, 62)); });
  grove(690, 216, 3, 4, 2); grove(722, 226, 2, 4, 2); grove(768, 238, 3, 5, 2); grove(812, -216, 3, 4, 0); grove(842, 226, 3, 5, 2); grove(868, -214, 2, 5); grove(880, 220, 3, 4, 1);
  for (const [i, d, v, s] of [[714, -176, 0, 1.05], [723, -214, 1, 0.9], [738, -168, 2, 1.1], [747, -212, 0, 0.95], [730, 176, 1, 1], [748, 238, 2, 0.95], [780, -186, 1, 1.05], [790, -226, 2, 0.9], [796, 186, 0, 1.05], [806, 232, 1, 0.9], [826, 214, 2, 1], [836, -190, 0, 1.05], [846, -226, 1, 0.85]]) put(i, d, () => { shadeTree(B, v, [['#1f7a55', '#5fb95d'], ['#23805a', '#7ccb62'], ['#1d7d63', '#66c07a']][v]); if (v === 1) taro(B, v); B.tuft(['#1f7f52', '#7fcf62'], 1.6, 24, 0, 14, { cell: LEAF.fern, n: 3 }); }, { s, turn: from(0, 6) });
  waterfallHill(ctx, B, anim, scene, { isle0, rock, crown, palm });
  put(890, -170, () => { boulder(B, 1.8, 0); B.at(34, 0, 14, 0, 1, () => boulder(B, 1, 2)); dune(B, 1.3, 4); }); put(888, 164, () => blossomBush(B, 1.5));

  // ---- the gap: rocky landfalls, sea stacks to thread between, and the residents
  const foam = []; for (const [i, dir] of [[907, 1], [983, -1]]) landEnd(ctx, B, i, dir, foam); gapFoam(foam, look, still);
  { const s1 = ctx.frame(934, -(half + 260)), s2 = ctx.frame(952, half + 300), s3 = ctx.frame(926, half + 420); for (const [f, R, H, q] of [[s1, 74, 150, 2], [s2, 84, 190, 5], [s3, 60, 104, 7]]) isle0(f.x, f.z, R * 1.7, 6, q, { green: 2 }, () => { rock(R, H, q); rock(R * 0.55, H * 0.55, q + 3, R * 1.1, R * 0.4); crown(0, H + 4, 0, R * 0.5); B.at(-R * 0.2, H - 4, 0, q, 0.8, () => palm(B, 1, 1, false)); }); }

  // ---- castle beach
  put(1024, 178, () => castle(B), { turn: 0.32, s: 1.02 }); put(1012, 150, () => pail(B, CORAL, 1.05), { turn: 0.4 }); put(1008, 176, () => spade(B, AQUA, 1.1), { turn: 0.5 }); put(1039, 146, () => { pail(B, BUTTER, 0.7); B.at(54, 0, 0, 0, 1.2, () => ball(B, 13, [CORAL, CREAM, AQUA, CREAM, BUTTER, CREAM])); });
  put(1000, -160, () => { parasol(B, CORAL); B.at(26, 0, 12, 0.2, 1, () => towel(B, AQUA)); B.at(-26, 0, 8, -0.2, 1, () => towel(B, BUTTER)); }); put(1034, -166, () => { parasol(B, AQUA); B.at(26, 0, 12, 0.2, 1, () => lounger(B, CORAL)); B.at(-20, 0, 12, -0.2, 1, () => lounger(B, CORAL)); });
  put(1018, -190, () => boardRack(B, [[MINT, NAVY], [CORAL, CREAM], [BUTTER, CORAL]])); put(1054, 160, () => reefPatch(B, r, 0.9)); put(1076, -156, () => blossomBush(B, 1.5)); put(1074, 170, () => rowBoat(B, BUTTER), { turn: 0.8 });
  grove(992, 222, 3, 4); grove(1004, -224, 3, 4, 1); shade(1048, -206, 1, 0.95); grove(1048, 232, 3, 4, 1); shade(1064, 212, 2, 0.9); grove(1084, -218, 4, 4, 1); grove(1092, 224, 2, 5, 2);

  // ---- small things on the sand: shells, stars, beach grass, in loose clusters
  for (let i = 6; i < N; i += 9 + r() * 8) for (const s of [-1, 1]) {
    if (ctx.inZone(i, 'glide', 12) || (i > 680 && i < 880) || r() < 0.3) continue;
    const wet = ctx.inZone(i, 'water', 6);
    put(i, s * from(wet ? 140 : 66, wet ? 170 : 104), () => B.near(() => { const q = r(); if (q < 0.4) dune(B, from(0.8, 1.2), 3); else if (q < 0.7) { shell(B, [['#ef8f86', '#ffd7c2', '#fff4e6'], ['#c79be0', '#f0dcf8', '#ffffff']][(r() * 2) | 0]); B.at(16, 0, 9, 2, 0.6, () => shell(B, ['#e8b46a', '#ffe6b0', '#fffaf0'])); } else { seaStar(B); B.at(-20, 0, 8, 1, 0.55, () => boulder(B, 0.7, 1)); } }), { turn: r() * TAU });
  }

  // ---- out at sea
  B.lo = true;
  const islets = [[2100, 1080, 120, 20, 1, 3], [700, 900, 96, 16, 5, 2], [2900, 1120, 84, 14, 8, 1], [4700, 300, 170, 30, 2, 3], [5200, 3300, 200, 40, 6, 3], [3900, 4700, 180, 34, 3, 3], [500, 5100, 190, 40, 7, 3], [-900, 3600, 130, 22, 4, 2], [-2300, 1300, 150, 28, 9, 3], [300, -1500, 180, 34, 2, 3], [2600, -1300, 150, 26, 5, 2], [-1600, -500, 140, 24, 8, 2]];
  for (const [x, z, R, H, seed, n] of islets) { if (ctx.near(x, z).d < half + 330 + R) continue; isle0(x, z, R, H, seed, { rings: 6, seg: 20 }, () => { for (let k = 0; k < n; k++) B.at(R * 0.4 * cos(k * 2.3 + seed), H * 0.62, R * 0.4 * sin(k * 2.3 + seed), k * 2 + seed, from(1, 1.35), () => palm(B, (k + seed) % 5, k % 3, false)); if (R > 145) { rock(R * 0.3, R * 0.62, seed, -R * 0.35, -R * 0.2); crown(-R * 0.35, R * 0.64, -R * 0.2, R * 0.2); } boulder(B, 2.2, seed % 5); }); }
  for (const [x, z, H, q] of [[5600, 1500, 620, 1], [5950, 1900, 460, 4], [1500, 6300, 560, 6], [-700, -3000, 480, 3], [3900, -2600, 560, 5]]) isle0(x, z, H * 0.75, 20, q, { green: 2 }, () => { rock(H * 0.34, H * 0.8, q); rock(H * 0.24, H * 0.5, q + 2, H * 0.36, H * 0.12); });
  volcano(B, anim, scene, isles, -3300, 3000);
  // where the whale rests, left of the flight line; foam where the sea laps round it
  const wf = ctx.frame(957, -(half + 130)), whaleAt = { x: wf.x, y: -8, z: wf.z, ry: -wf.a + 0.22, s: 1.05 };
  B.at(wf.x, -5.4, wf.z, whaleAt.ry, whaleAt.s, () => whaleFoam(B));
  B.lo = false;

  signs(boards, still); poolWater(pools, still); scene.add(seaMesh(ctx, look, isles)); wetSand(ctx, still);
  life(ctx, anim, scene, r, whaleAt);
  scene.add(byDistance(full, plain, 1100));
  delete B.bucket; delete B.near; // back to the normal tiles for whoever builds next
}

/** Natural rock arch over the swim: layered sandstone, feet buried in fallen blocks, underside well above the racers. */
function rockArch(B, ctx, i) {
  const f = ctx.frame(i, 0), W = ctx.half + 92, H = 206, beds = [-30, 15, 46, 82, 108, 142, 170, 196, 260];
  B.at(f.x, 0, f.z, -f.a, 1, () => {
    const spine = (u) => { const a = PI * u; return [6 * sin(a * 3), H * sin(a) ** 0.8 - 14, -cos(a) * W * (1 + 0.05 * sin(a * 2 + 1))]; };
    /** Rock layer at height y: how far it steps out (-1..1) and its colour. */
    const bed = (y) => { const k = beds.findIndex((b) => b > y), q = (y - beds[k - 1]) / (beds[k] - beds[k - 1]); const mid = [0.7, 0.5, 0.82][k % 3]; return [ss(0, 0.2, q) * (1 - 0.6 * ss(0.62, 1, q)) * 2 - 1, y < 20 ? 0.12 : 0.08 + (mid - 0.08) * ss(0.02, 0.3, q) + (1 - mid) * ss(0.7, 0.95, q)]; };
    const skin = (u, a, k) => { // point on the arch surface: a = 0 on top, going round the tube
      const [x, y, z] = spine(u), [, y1, z1] = spine(min(1, u + 0.01)), [, y0, z0] = spine(max(0, u - 0.01)), foot = abs(u - 0.5) * 2, rise = (z1 - z0) * (1 - ss(0.25, 0.7, foot)), L = hypot(y1 - y0, rise) || 1, ny = rise / L, nz = -(y1 - y0) / L; // the legs are sliced level, so the beds run round them cleanly
      const R = (29 + 27 * foot ** 4) * k * (1 + 0.1 * sin(a * 3 + u * 9) + 0.05 * sin(a * 5 - u * 17) + 0.04 * sin(a * 2 + u * 31)), n = cos(a) * R * (cos(a) < 0 && foot < 0.6 ? 0.75 : 1);
      const [out] = bed(y + ny * n + 5 * sin(a * 2 + u * 5)), e = 1 + 0.12 * out;
      return [x + sin(a) * R * 1.4 * e, y + ny * n * e, z + nz * n * e];
    };
    stamp(B, sheet(shape(), 124, 22, (w, v) => { // more rows in the legs, where the beds cross them
      const u = w - 0.085 * sin(w * TAU), a = v * TAU, p = skin(u, a, 1); return [...p, bed(p[1] + 5 * sin(a * 2 + u * 5))[1]];
    }, { wrap: true }), SANDSTONE);
    // moss: a thick mat with a scalloped hem, thinning out to a point at both ends
    stamp(B, sheet(shape(), 76, 10, (u, v) => {
      const w = 0.13 + u * 0.74, e = abs(v - 0.5) * 2, half = (1.2 + 0.42 * abs(sin(u * 31)) ** 0.7 + 0.3 * sin(u * 11 + 1)) * sqrt(sin(PI * min(0.995, max(0.005, u))));
      return [...skin(w, (v - 0.5) * 2 * half, e === 1 ? 0.96 : e > 0.75 ? 1.12 : 1.15 + 0.03 * sin(u * 60 + v * 9)), e === 1 ? 0 : 1 - e * 0.72];
    }), ['#2c8250', '#4fae5c', '#8bd267', '#b2e47a']);
    for (const [u, s] of [[0.3, 20], [0.42, 26], [0.55, 24], [0.68, 21]]) { const [x, y, z] = spine(u); B.puff(['#23875a', '#86d267'], s, x + 6, y + 30, z, 1.2, 0.6, 1.3); }
    for (const [u, k] of [[0.36, 0], [0.5, 1], [0.62, 0]]) { const [x, y, z] = spine(u); B.at(x - 26, y + 24, z, k, 0.9, () => blossomBush(B, 0.9)); }
    // vines of all lengths hanging from the hem, on both faces
    for (let k = 0; k < 26; k++) {
      const face = k % 2 ? 1 : -1, u = 0.2 + (k >> 1) * 0.05 + (k % 3) * 0.012, [x, y, z] = skin(u, face * 1.3, 1.12), L = min(30 + (k * 37) % 44, abs(z) < ctx.half + 40 ? y - 125 : 99); // clear of the racers' heads
      if (L < 16) continue;
      for (const [d, m] of [[0, 1], [5, 0.7]]) palmLeaf(B, ['#2f9150', '#a5de74'], L * m, x + face * 3, y + 5, z + d, face * 0.4 + (face > 0 ? 0 : PI), -1.15, 0.5, 0.36);
    }
    for (const s of [-1, 1]) {
      for (const [x, z, k, v] of [[-84, 4, 1.7, 1], [-50, 58, 1.25, 3], [30, 66, 1.55, 0], [86, 14, 1.35, 4], [58, -36, 0.8, 2]]) B.at(x, 0, s * (W + z), v * 1.3 + s, 1, () => boulder(B, k, v));
      B.near(() => { for (let k = 0; k < 16; k++) { const [x, y, z] = skin(s > 0 ? 0.985 - (k % 4) * 0.012 : 0.015 + (k % 4) * 0.012, k * 0.41 - 3.1, 1); B.sph(['#e2cdb8', '#fff8ea'], 3 + k % 3, x, y + 2, z, 1, 0.8, 1); } }); // barnacles
      B.at(-112, 0, s * (W + 40), 1, 1, () => staghorn(B, 1, REEF[1]));
    }
    B.at(-20, 0, W + 92, 0, 1.1, () => palm(B, 1, 1));
  });
}
/** Green ground for the jungle, laid over the sand and fading out at its edges. */
function jungleFloor(ctx, still, i0, i1) {
  const grass = groundDef({ a: '#62b457', b: '#7dc661', c: '#4fa254', detail: 'grass', tile: 260, k: 0.5 }), pos = [], col = [], idx = [], K = 6;
  for (const s of [-1, 1]) {
    const base = pos.length / 3;
    for (let i = i0; i <= i1; i += 2) {
      const end = min(1, (i - i0) / 14, (i1 - i) / 22), w = 10 * sin(i * 0.31 + s) + 8 * sin(i * 0.73);
      for (let k = 0; k < K; k++) { const lat = ctx.half + [24, 58 + w, 90 + w, 200, 228 + w, 262 + w][k], f = ctx.frame(i, s * lat); pos.push(f.x, 0.5, f.z); col.push(1, 1, 1, [0, 0.75, 1, 1, 1, 0][k] * max(0, end)); }
    }
    const rows = (i1 - i0) / 2; for (let j = 0; j < rows; j++) for (let k = 0; k < K - 1; k++) { const a = base + j * K + k, b = a + 1, c = a + K, d = c + 1; s > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  const m = still(new THREE.Mesh(g, paint({ vertexColors: true, transparent: true, depthWrite: false }, { ground: grass, rim: 0 }))); m.receiveShadow = true; m.renderOrder = -1;
}
/** Damp sand where the waves reach, darkening towards the water. */
function wetSand(ctx, still) {
  const pos = [], col = [], idx = [], L = ctx.half + 14 + 260, prof = [[6, -0.1, 0], [26, -2.2, 0.55], [48, -4.8, 0.9], [72, -7.5, 1]], c = new THREE.Color('#d2aa70');
  for (const [a, b] of ctx.ranges(['glide'])) for (const s of [-1, 1]) {
    const base = pos.length / 3, n = Math.ceil((b - a) / 3);
    for (let j = 0; j <= n; j++) for (const [d, y, k] of prof) { const i = min(b, a + j * 3); const f = ctx.frame(i, s * (L + d + 5 * sin(i * 0.4) * k)); pos.push(f.x, y + 0.5, f.z); col.push(c.r, c.g, c.b, k * 0.6); }
    for (let j = 0; j < n; j++) for (let k = 0; k < 3; k++) { const p = base + j * 4 + k, q = p + 4; s > 0 ? idx.push(p, p + 1, q, p + 1, q + 1, q) : idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx); g.computeVertexNormals();
  still(new THREE.Mesh(g, paint({ vertexColors: true, transparent: true, depthWrite: false }, { rim: 0 }))).renderOrder = -1;
}
/** Beach where an island stops at the gap: a row of driven logs holds the road, then the sand slopes into the shallows between rocky corners. dir: +1 the sea lies ahead, -1 behind */
function landEnd(ctx, B, i, dir, foam) {
  const f = ctx.frame(i + dir, 0), L = ctx.half + 14 + 260, W = ctx.half + 30;
  B.at(f.x, 0, f.z, -f.a + (dir < 0 ? PI : 0), 1, () => {
    const at = (u, z0) => { const v = z0 / L, k = 1 - 0.22 * v * v, wave = 10 * sin(v * 9) + 6 * sin(v * 23 + 1); return [-14 + (u * 140 + wave * u) * k, 0.12 - 14 * u ** 1.25 + 0.5 * sin(u * 40 + v * 6) * u, z0 * (1 + 0.14 * u)]; };
    stamp(B, sheet(shape(), 14, 44, (u, v) => { const z = (1 - 2 * v) * L, wet = 0.42 + 0.05 * sin(z * 0.06) + 0.03 * sin(z * 0.17); return [...at(u, z), u < wet ? 0.35 * u / wet : 0.62 + 0.38 * min(1, (u - wet) * 3)]; }), ['#fae5b6', '#f3d8a0', '#d9b680', '#cba670']); // dry sand, then a damp band
    foam.push({ M: B.M.clone(), rows: Array.from({ length: 45 }, (_, k) => { const z = (1 - k / 22) * L, [x, , w] = at(0.5, z); return [x, w, x + 78, w * 1.03]; }) });
    B.near(() => { for (let k = 0, n = Math.round(W * 2 / 12.6); k <= n; k++) B.cyl(k % 3 ? WOOD : ['#96694b', '#cb9a6c'], 6.8, 6.2, 17 + (k * 7) % 3, 5 + sin(k * 3) * 0.8, -14.6, (k / n * 2 - 1) * W, { seg: 9 }); }, () => B.box(WOOD, 12, 16, W * 2, 5, -14.6, 0));
    for (const s of [-1, 1]) {
      for (const [z, h] of [[W + 12, 34], [W + 52, 28], [W + 90, 24]]) { B.cyl(WOOD, 5, 4.4, h + 10, 8, -10, s * z, { seg: 8 }); B.sph(CREAM, 4.6, 8, h, s * z, 1, 0.6, 1); }
      for (const [a, h0, b, h1] of [[W + 12, 30, W + 52, 24], [W + 52, 24, W + 90, 20]]) for (let k = 0; k < 4; k++) { const y = (u) => h0 + (h1 - h0) * u - 26 * u * (1 - u), u0 = k / 4, u1 = u0 + 0.25, dz = (b - a) / 4, dy = y(u1) - y(u0); B.cyl(ROPE, 1.1, 1.1, hypot(dz, dy), 8, y(u0), s * (a + (b - a) * u0), { rx: s * Math.atan2(dz, dy), seg: 5 }); }
      for (const [x, z, k, v] of [[14, W + 34, 0.9, 1], [34, W + 72, 1.3, 3], [44, W + 6, 0.6, 2], [62, W - 44, 0.45, 0]]) B.at(x, -1, s * z, v + s, 1, () => boulder(B, k, v));
      B.near(() => { for (const [x, z, k] of [[40, 96, 0], [30, 40, 1], [52, 18, 2]]) B.at(x, -2.4, s * z + 8, z, 1, () => (k === 1 ? seaStar(B) : k ? shell(B, ['#ef8f86', '#ffd7c2', '#fff4e6']) : B.at(0, 0, 0, 0, 0.35, () => boulder(B, 1, 1)))); });
      for (const z of [W + 24, W + 62, W + 112]) B.at(2, 0, s * z, z, 1, () => dune(B, 1.1, 3));
      for (const [z, R, H, q] of [[250, 40, 46, 1], [330, 52, 74, 4], [404, 38, 40, 6]]) { seaStack(B, R, H, q + s, { x: 14 + (z % 40), z: s * z, green: 0.62 }); if (z === 330) B.puff(['#23875a', '#86d267'], 26, 14 + z % 40, H + 2, s * z, 1.3, 0.6, 1.2); }
    }
  });
}
/** Wavelets rolling up the beaches at the gap. foam: [{M frame, rows: [[x, z on the sand, x, z out at sea], ...]}] */
function gapFoam(foam, look, still) {
  const pos = [], uv = [], idx = [], v = new THREE.Vector3();
  for (const { M, rows } of foam) rows.forEach(([x0, z0, x1, z1], k) => {
    const b = pos.length / 3; for (const [x, y, z, u] of [[x0, -5.6, z0, 0], [x1, -6.2, z1, 1]]) { v.set(x, y, z).applyMatrix4(M); pos.push(v.x, v.y, v.z); uv.push(u, z0); }
    if (k) idx.push(b - 2, b - 1, b, b - 1, b + 1, b);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = still(new THREE.Mesh(g, shoreMaterial(look.water.foam))); m.material.side = THREE.DoubleSide;
}
/** The jungle's landmark: green stacks with a waterfall dropping into a pool, held in the crook of the road. */
function waterfallHill(ctx, B, anim, scene, { isle0, rock, crown, palm }) {
  const f = ctx.frame(748, -(ctx.half + 560)), t = ctx.frame(668, 0), ry = Math.atan2(t.x - f.x, t.z - f.z); // looks at drivers leaving the swim
  isle0(f.x, f.z, 350, 34, 3, { ry, green: 0.2, power: 3 }, () => {
    rock(130, 250, 2, -120, -60, { green: 0.62 }); rock(118, 222, 7, 112, -70, { green: 0.6 }); rock(120, 285, 4, 0, -150, { green: 0.66 }); rock(66, 118, 9, -218, 40, { green: 0.7 }); rock(60, 96, 11, 208, 36, { green: 0.7 }); rock(50, 176, 5, 0, -34, { green: 1.2 });
    for (const [x, y, z, R] of [[-120, 256, -50, 62], [112, 228, -60, 56], [0, 290, -140, 58], [-218, 122, 44, 34], [208, 100, 40, 32], [-46, 180, -10, 22], [52, 176, -12, 20], [-150, 170, 40, 26], [150, 150, 30, 24]]) crown(x, y, z, R);
    for (const [x, z, y, v] of [[-168, 118, 26, 1], [-120, 162, 22, 4], [150, 132, 24, 3], [204, 110, 22, 0], [96, 196, 18, 1], [-240, 120, 18, 2]]) B.at(x, y, z, v * 1.7, 1.05, () => palm(B, v, v % 3));
    for (const [x, z, v] of [[-92, 104, 0], [98, 100, 1], [-128, 176, 1], [134, 180, 0]]) B.at(x, 28, z, v, 1.2, () => banana(B, v)); B.at(-104, 26, 146, 0, 1.4, () => blossomBush(B, 1)); B.at(116, 26, 150, 0, 1.3, () => blossomBush(B, 1, ['#f08a3c', '#ffc27a']));
    for (let k = 0; k < 11; k++) { const a = -0.2 + k / 10 * 3.5; B.at(cos(a) * 74, 26, 70 + sin(a) * 50, k, 0.95, () => boulder(B, 1, k % 5)); }
  });
  // falling sheet over the lip, then the pool, both with the shared flowing water
  const path = [[172, -40], [180, 0], [174, 18], [150, 25], [90, 30], [36, 34], [31, 40]], W = 27, pos = [], uv = [], idx = []; let run = 0;
  path.forEach(([y, z], k) => { if (k) run += hypot(y - path[k - 1][0], z - path[k - 1][1]); const w = W * [0.8, 0.86, 0.9, 1.06, 0.98, 1.22, 1.5][k]; for (const s of [-1, 0, 1]) { pos.push(s * w, y, z + (s ? 0 : 5)); uv.push(s * W, run); } if (k) for (const j of [0, 1]) { const a = (k - 1) * 3 + j; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); } });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const water = { deep: '#5fcfe0', light: '#d6fbf6', foam: '#ffffff' }, grp = new THREE.Group(); grp.position.set(f.x, 0, f.z); grp.rotation.y = ry;
  const fall = new THREE.Mesh(g, waterMaterial(water, { space: 'uv', half: W, flow: -190, scale: 1.6 })); fall.material.side = THREE.DoubleSide;
  const pool = new THREE.Mesh(new THREE.CircleGeometry(1, 30).rotateX(-PI / 2).scale(74, 1, 50).translate(0, 33, 72), waterMaterial(water, { scale: 1.6 })); grp.add(fall, pool); scene.add(grp);
  const mist = swarm(proto((b) => b.sph('#ffffff', 10)), Array.from({ length: 12 }, (_, k) => ({ x: (k % 6 - 2.5) * 11, y: 34, z: 42 + (k % 3) * 6, ph: k * 0.37 })), (it, tt, o) => { const u = (tt * 0.55 + it.ph) % 1; o.x = it.x * (1 + u * 0.8); o.y = it.y + u * 30 - u * u * 14; o.z = it.z + u * 20; o.s = 0.4 + 1.3 * sin(u * PI); });
  grp.add(mist.mesh); anim.push(mist.update);
}
/** Volcano on the horizon, straight ahead of the glide ramp, puffing politely. */
function volcano(B, anim, scene, isles, x, z) {
  const R = 1150, H = 760; isles.push({ x, z, far: R, rad: () => R * 0.97 });
  B.at(x, 0, z, 0, 1, () => {
    stamp(B, sheet(shape(), 26, 72, (u, v) => {
      const a = -v * TAU, q = 1 - u, gully = abs(sin(a * 6 + sin(a * 3) * 1.4 + u * 1.2)) ** 0.7, h = u < 0.1 ? 0.84 + 0.1 * (u / 0.1) : 0.94 * (0.92 * (q / 0.9) ** 1.75 + 0.08 * q / 0.9), hh = h - (1 - gully) * 0.07 * sin(q * PI), rr = R * (0.09 + 0.91 * u) * (1 + 0.05 * sin(a * 3) + 0.02 * gully * u);
      const line = 0.42 + 0.1 * sin(a * 7 + 1) + 0.06 * sin(a * 17), glow = 0.80 + 0.05 * sin(a * 9);
      return [cos(a) * rr, u === 1 ? -10 : -10 + (H + 10) * hh, sin(a) * rr, u < 0.09 || (hh > glow && gully < 0.45) ? 1 : hh < 0.025 ? 0 : hh < line ? 0.2 + 0.2 * gully : 0.6 + 0.2 * gully];
    }, { wrap: true }), ['#f6e2b4', '#2f8f62', '#7fcb72', '#8a7282', '#c0a49c', '#ff9350']);
    for (let k = 0; k < 26; k++) { const a = k * 0.37 - 2.2, d = R * (0.86 - (k % 3) * 0.09), e = 0.94 * (0.92 * ((1 - (d / R - 0.09) / 0.91) / 0.9) ** 1.75 + 0.07) * H; B.puff(['#23805a', '#6fc268'], 46 + (k % 4) * 9, cos(a) * d, max(8, e), sin(a) * d, 1.3, 0.7, 1.2, { n: 9 }); }
  });
  const s = swarm(proto((b) => b.sph(['#e9dfe8', '#ffffff'], 60, 0, 0, 0, 1.15, 0.9, 1)), Array.from({ length: 6 }, (_, k) => ({ x, y: H, z, ph: k / 6 })), (it, t, o) => { const u = (t * 0.03 + it.ph) % 1; o.x = it.x + u * u * 330 + 24 * sin(it.ph * 20); o.y = it.y - 40 + u * 420; o.z = it.z + 60 * u * sin(it.ph * 9); o.s = (0.5 + u * 1.7) * min(1, (1 - u) * 5); });
  scene.add(s.mesh); anim.push(s.update);
}
/** Hand-painted shop signs, one picture for all of them. boards: [{M frame, cell, w, h, x, y, z}] */
function signs(boards, still) {
  const names = [['GELATO', CORAL, CREAM], ['SURF SHACK', '#2f8f93', '#fff0d0']], t = tex(512, 256, (c, w, h) => names.forEach(([word, bg, ink], k) => {
    const y = k * h / 2; c.fillStyle = tone(bg, -0.12); c.beginPath(); c.roundRect(4, y + 4, w - 8, h / 2 - 8, 34); c.fill(); c.fillStyle = bg; c.beginPath(); c.roundRect(12, y + 10, w - 24, h / 2 - 24, 28); c.fill();
    c.font = `700 74px ${SIGN_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = ink; c.fillText(word, w / 2, y + h / 4 + 3, w - 70);
  }), false, { text: true }), pos = [], uv = [], v = new THREE.Vector3();
  for (const q of boards) { const v1 = 1 - q.cell * 0.5; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { v.set(q.x + i * q.w / 2, q.y + j * q.h / 2, q.z).applyMatrix4(q.M); pos.push(v.x, v.y, v.z); uv.push((i + 1) / 2, v1 - 0.5 + (j + 1) / 4); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  still(new THREE.Mesh(g, paint({ map: t, alphaTest: 0.5, side: THREE.DoubleSide }, { grain: 0 })));
}
/** Water of all the rock pools in one mesh. */
function poolWater(pools, still) {
  const pos = [], idx = [], v = new THREE.Vector3();
  for (let k = 0; k < pools.length; k += 2) { const M = pools[k], P = pools[k + 1], b = pos.length / 3; for (const [x, z] of [[0, 0], ...P]) { v.set(x, 1.7, z).applyMatrix4(M); pos.push(v.x, v.y, v.z); } for (let j = 0; j < P.length; j++) idx.push(b, b + 1 + (j + 1) % P.length, b + 1 + j); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  still(new THREE.Mesh(g, waterMaterial({ deep: '#3cc4cf', light: '#a9f3e3', foam: '#ffffff' }, { scale: 2.4 })));
}
const gullBody = (B) => { B.sph(['#e8edf4', '#ffffff'], 6, 0, 0, 0, 1.7, 0.85, 0.85); B.sph('#ffffff', 4.2, 9, 2.6, 0); B.cone('#f0a03c', 1.6, 5, 12.6, 2.2, 0, { rz: -PI / 2, seg: 6 }); for (const s of [-1, 1]) B.sph('#2b3a4a', 0.8, 11, 4, s * 2.8); stamp(B, once('gullTail', (g) => fin(g, [[-9, -1], [-8, 2], [-18, 1.4]], 3)), ['#ffffff', '#ffffff']); };
/** Wing hinged at the shoulder, reaching out along +z; pale grey above, dark at the tip. */
const gullWing = (B) => stamp(B, once('gullWing', (g) => sheet(g, 5, 2, (u, v) => { const c = (v - 0.5) * 11 * (1 - u * 0.72); return [1 - c - 7 * u * u, 1.5 + 3 * sin(u * PI) - 0.4 * abs(c), 2 + u * 27, u > 0.78 ? 1 : u * 0.4]; }, { both: true })), ['#ffffff', '#c9d5e2', '#5a6c80']);
/** Everything that moves by itself. */
function life(ctx, anim, scene, r, w) {
  /** far: how close the camera has to be before these are drawn at all */
  const add = (shapeFn, items, motion, far = 0) => {
    const s = swarm(proto((b) => { b.lo = true; shapeFn(b); }), items, motion); anim.push(s.update); if (!far) { scene.add(s.mesh); return; }
    for (const m of s.mesh.isInstancedMesh ? [s.mesh] : [...s.mesh.children]) { const lod = new THREE.LOD(); lod.position.copy(m.boundingSphere.center); m.position.copy(lod.position).negate(); lod.addLevel(m, 0); lod.addLevel(new THREE.Object3D(), far); scene.add(lod); }
  };
  const at = (i, lat) => ctx.frame(i, lat), W = ctx.half;
  const boats = [[60, -900], [118, -1150], [165, 760], [205, -1000], [300, 900], [560, -1000], [625, -1250], [850, 900], [1060, -900]].map(([i, l], k) => { const f = at(i, l); return { x: f.x, y: -10, z: f.z, ry: r() * TAU, ph: k * 1.3, s: 1.25 + r() * 0.5 }; });
  add(sailBoat, boats, (it, t, o) => { o.y = -11 + sin(t * 1.2 + it.ph) * 1.8; o.rz = sin(t * 0.9 + it.ph) * 0.035; o.rx = 0.07 + sin(t * 1.1 + it.ph) * 0.04; o.x = it.x + cos(it.ry) * 60 * sin(t * 0.06 + it.ph); o.z = it.z - sin(it.ry) * 60 * sin(t * 0.06 + it.ph); });
  // Dolphins: each pod swims one way, one after the other. The glide has a pod of its own on the left, well clear of the rings.
  const P = 4.4, UP = 0.36, pods = [[90, -760, 3], [205, -760, 3], [350, 700, 3], [590, -760, 3], [956, -(W + 290), 4]];
  const leap = (it, t) => (((t + it.ph) % P) / P) / UP; // 0..1 in the air, more: under water
  for (const [i, l, n] of pods) {
    const f = at(i, l), pod = Array.from({ length: n }, (_, k) => { const d = -k * 34, z = (k % 2) * 46; return { x: f.x + cos(f.a) * d - sin(f.a) * z, y: 0, z: f.z + sin(f.a) * d + cos(f.a) * z, dir: f.a, ph: i * 0.7 - k * 0.62, s: 1.15 + (k === 1) * 0.25 }; });
    add(dolphin, pod, (it, t, o) => { const u = leap(it, t); if (u > 1) { o.y = -90; return; } const h = 84 * it.s, run = 200 * it.s; o.x = it.x + cos(it.dir) * (u - 0.5) * run; o.z = it.z + sin(it.dir) * (u - 0.5) * run; o.y = 4 * h * u * (1 - u) - 22; o.ry = -it.dir; o.rz = Math.atan2(4 * h * (1 - 2 * u), run); }, 2300);
    add(splash, pod.flatMap((it) => [{ ...it, end: 0.07 }, { ...it, end: 0.93 }]), (it, t, o) => { const e = (leap(it, t) - it.end) / 0.4 + 0.12, d = (it.end - 0.5) * 200 * it.s; o.x = it.x + cos(it.dir) * d; o.z = it.z + sin(it.dir) * d; o.y = -8; o.s = e > 0 && e < 1 ? it.s : 0.001; o.sx = o.sz = 0.6 + e * 0.9; o.sy = sin(e * PI); }, 1800);
  }
  add(whale, [w], (it, t, o) => { o.y = -8 + sin(t * 0.7) * 2.5; o.rz = sin(t * 0.7 + 0.6) * 0.02; }, 2600);
  add(spout, [w], (it, t, o) => { const c = t % 5.2, k = ss(0, 0.5, c) * (1 - ss(2.6, 3.3, c)); o.x = it.x + cos(it.ry) * 78 * it.s; o.z = it.z - sin(it.ry) * 78 * it.s; o.y = 34 * it.s - 8; o.s = k > 0.01 ? it.s : 0.001; o.sy = k * (1 + 0.04 * sin(t * 9)); o.sx = o.sz = 0.55 + 0.45 * k; }, 2000);
  const crabs = [[34, 88], [66, 94], [150, -168], [208, 172], [309, -96], [342, 112], [470, 92], [572, 176], [618, -172], [1016, 96], [1042, -96], [1070, 100]].map(([i, d], k) => { const q = at(i, Math.sign(d) * (W + abs(d))); return { x: q.x, y: 0, z: q.z, a: q.a, ry: -q.a + (d > 0 ? PI : 0), ph: k * 1.9, s: 0.9 }; });
  add(crab, crabs, (it, t, o) => { const m = sin(t * 0.6 + it.ph), walk = Math.sign(m) * ss(0.2, 0.8, abs(m)) * 26; o.x = it.x + cos(it.a) * walk; o.z = it.z + sin(it.a) * walk; o.y = abs(sin(t * 9 + it.ph)) * 1.2 * (abs(m) > 0.2 && abs(m) < 0.8 ? 1 : 0); o.rz = sin(t * 9 + it.ph) * 0.05; }, 1100);
  // gulls: wide slow circles, a few wing beats and then a glide
  const flock = [];
  for (const [i, l, R, y, n] of [[322, -(W + 380), 230, 175, 4], [601, W + 560, 270, 190, 4], [40, -(W + 330), 240, 180, 3], [946, -(W + 480), 260, 230, 3], [190, 700, 260, 180, 3]]) { const q = at(i, l); for (let k = 0; k < n; k++) flock.push({ x: q.x, y: y + k * 9, z: q.z, R: R * (0.75 + r() * 0.5), ph: k * 1.7 + r(), w: 0.13 + r() * 0.05, s: 1.15 + r() * 0.3 }); }
  const fly = (it, t, o) => { const a = it.ph + t * it.w; o.x = it.x + cos(a) * it.R; o.z = it.z + sin(a) * it.R; o.y = it.y + 8 * sin(t * 0.7 + it.ph); o.ry = -a - PI / 2; return (0.5 + 0.5 * sin(t * 0.8 + it.ph * 3)) * sin(t * 8 + it.ph) * 0.5 + 0.12; };
  add(gullBody, flock, (it, t, o) => { fly(it, t, o); });
  add(gullWing, flock.flatMap((f) => [{ ...f, side: 0 }, { ...f, side: 1 }]), (it, t, o) => { const flap = fly(it, t, o); if (it.side) o.ry += PI; o.rx = -flap; o.sx = it.side ? -1 : 1; });
}
