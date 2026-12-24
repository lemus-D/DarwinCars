// Scenery toolkit: candy palette, a merging geometry builder (one draw call per map chunk),
// instanced "swarms" for animated repeats, track helpers and the sponsor/sign atlas.
import * as THREE from 'three';
import { paint } from './shade.js';
import { leafTexture, leafCell, LEAF } from './foliage.js';

export { paint, LEAF };

export const PAL = {
  white: '#ffffff', cream: '#fff8fc', plum: '#4a2d5c', plumL: '#6b4a80', gum: '#ff8fc7', gumD: '#f06ba9',
  mint: '#7fe0c0', mintD: '#4cc7a0', lilac: '#b9a2ff', lilacD: '#8f78e6', lemon: '#ffe36e', lemonD: '#f5c94a',
  sky: '#8fd3ff', skyD: '#5db6f0', peach: '#ffb38a', peachD: '#f09a6b',
};
export const PASTELS = [PAL.gum, PAL.mint, PAL.lilac, PAL.lemon, PAL.sky, PAL.peach];

/** Old three-band ramp, still accepted by code that builds its own MeshToonMaterial. Prefer paint() from shade.js. */
let _grad;
export function softGrad() {
  if (!_grad) {
    const d = new Uint8Array([160, 160, 160, 255, 212, 212, 212, 255, 255, 255, 255, 255]);
    _grad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    _grad.minFilter = _grad.magFilter = THREE.LinearFilter;
    _grad.needsUpdate = true;
  }
  return _grad;
}
export const mainMat = () => (mainMat.m ||= paint({ vertexColors: true }, { grain: 0.13 }));
// alphaToCoverage smooths the leaf edges; the blend settings keep the canvas itself opaque, or the page would shine through them
export const leafMat = () => (leafMat.m ||= paint({ vertexColors: true, map: leafTexture(), alphaTest: 0.42, side: THREE.DoubleSide, alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor }, { leaf: true, grain: 0, rim: 0.6 }));
export const glowMat = () => (glowMat.m ||= new THREE.MeshBasicMaterial({ vertexColors: true }));

/** Rounded, friendly lettering for signs: the same family the menus use. */
export const SIGN_FONT = '"Fredoka", "Nunito", system-ui, sans-serif';
let fontWait;
/** Canvas texture. Pictures with lettering pass {text: true} so they are redrawn once the web font has loaded. */
export function tex(w, h, draw, repeat = false, { text = false } = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (text && document.fonts && !document.fonts.check('700 40px Fredoka')) {
    fontWait ||= Promise.all(['600', '700'].map((k) => document.fonts.load(`${k} 40px Fredoka`))).catch(() => {});
    fontWait.then(() => { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, w, h); draw(g, w, h); t.needsUpdate = true; });
  }
  return t;
}

export function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------ primitives as plain arrays {p, n, i, uv?, y0, y1}
const raw = (g) => { const y = g.attributes.position; let y0 = Infinity, y1 = -Infinity; for (let i = 0; i < y.count; i++) { y0 = Math.min(y0, y.getY(i)); y1 = Math.max(y1, y.getY(i)); } return { p: y.array, n: g.attributes.normal.array, uv: g.attributes.uv && g.attributes.uv.array, i: g.index ? g.index.array : Array.from({ length: y.count }, (_, k) => k), y0, y1 }; };
const flat = (g) => { const f = g.toNonIndexed(); f.computeVertexNormals(); return f; };
const G = {};
// sphere detail follows size: beads stay cheap, big soft shapes stay round
const sphSeg = (r, lo) => (r < 3 ? [5, 4] : r < 5 ? [7, 5] : r < 9 ? [9, 6] : r > 140 ? [28, 16] : lo ? [10, 7] : r < 17 ? [12, 8] : [18, 12]);
const geoCache = {
  core: () => (G.core ||= raw(new THREE.SphereGeometry(1, 9, 6))), // inside of leaf masses
  sph: (r, lo) => { const [a, b] = sphSeg(r, lo); return (G['s' + a] ||= raw(new THREE.SphereGeometry(1, a, b))); },
  hemi: (r, lo) => { const [a, b] = sphSeg(r, lo); return (G['h' + a] ||= raw(new THREE.SphereGeometry(1, a, Math.ceil(b / 2) + 1, 0, Math.PI * 2, 0, Math.PI / 2))); },
  // few-sided cones are pyramids and crystals: crisp faces. Rounder ones are smooth.
  cone: (seg) => (G['cone' + seg] ||= raw(seg <= 7 ? flat(new THREE.ConeGeometry(1, 1, seg, 1).translate(0, 0.5, 0)) : new THREE.ConeGeometry(1, 1, seg, 2).translate(0, 0.5, 0))),
  tor: (tube, arc, seg) => (G[`tor${tube}_${arc}_${seg}`] ||= raw(new THREE.TorusGeometry(1, tube, 9, seg, arc))),
  quad: () => (G.quad ||= raw(new THREE.PlaneGeometry(1, 1))),
};

// box with softened edges (24 vertices like a plain box, normals bend round the bevel), standing on y = 0
const RB = (() => {
  const v = [], n = [], idx = [];
  const id = {};
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const q = [0, 0, 0], nn = [0, 0, 0]; q[ax] = s; q[(ax + 1) % 3] = a; q[(ax + 2) % 3] = b; nn[ax] = s;
    id[`${ax}|${q}`] = v.length; v.push({ q, ax }); n.push(...nn);
  }
  const tri = (a, b, c) => { // wind so the face points away from the centre
    const P = [a, b, c].map((k) => v[k].q.map((x, j) => x * (v[k].ax === j ? 1 : 0.8)));
    const u = P[1].map((x, j) => x - P[0][j]), w = P[2].map((x, j) => x - P[0][j]);
    const m = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const c0 = P[0].map((x, j) => x + P[1][j] + P[2][j]);
    (m[0] * c0[0] + m[1] * c0[1] + m[2] * c0[2] > 0) ? idx.push(a, b, c) : idx.push(a, c, b);
  };
  const at = (ax, q) => id[`${ax}|${q}`];
  for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
    const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => { const q = [0, 0, 0]; q[ax] = s; q[(ax + 1) % 3] = a; q[(ax + 2) % 3] = b; return at(ax, q); });
    tri(Q[0], Q[1], Q[2]); tri(Q[0], Q[2], Q[3]);
  }
  for (let e = 0; e < 3; e++) for (const a of [-1, 1]) for (const b of [-1, 1]) { // edge along axis e, between the two other faces
    const x = (e + 1) % 3, y = (e + 2) % 3, q0 = [0, 0, 0], q1 = [0, 0, 0];
    q0[e] = -1; q1[e] = 1; q0[x] = q1[x] = a; q0[y] = q1[y] = b;
    tri(at(x, q0), at(x, q1), at(y, q1)); tri(at(x, q0), at(y, q1), at(y, q0));
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) tri(at(0, [a, b, c]), at(1, [a, b, c]), at(2, [a, b, c]));
  return { v, n: new Float32Array(n), idx, faces: idx.slice(0, 36) };
})();
function roundBox(w, h, d, b) {
  const sharp = b < 0.01;
  const p = new Float32Array(72), H = [w / 2, h / 2, d / 2];
  RB.v.forEach(({ q, ax }, k) => { for (let j = 0; j < 3; j++) p[k * 3 + j] = q[j] * (H[j] - (j === ax ? 0 : b)) + (j === 1 ? H[1] : 0); });
  return { p, n: RB.n, i: sharp ? RB.faces : RB.idx, y0: 0, y1: h };
}
// surface of revolution. profile: [[radius, y], ...] from bottom to top; corners sharper than ~50 degrees stay crisp
function lathe(profile, seg) {
  const p = [], n = [], idx = [], S = [];
  for (let k = 0; k < profile.length - 1; k++) { const [r0, y0] = profile[k], [r1, y1] = profile[k + 1], L = Math.hypot(r1 - r0, y1 - y0) || 1; S.push([(y1 - y0) / L, -(r1 - r0) / L]); }
  const ring = (r, y, nr, ny) => { const b = p.length / 3, L = Math.hypot(nr, ny) || 1; for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); p.push(c * r, y, s * r); n.push((c * nr) / L, ny / L, (s * nr) / L); } return b; };
  const soft = (a, b) => a && b && a[0] * b[0] + a[1] * b[1] > 0.62;
  let prev = null;
  for (let k = 0; k < S.length; k++) {
    const s = S[k], a = S[k - 1], c = S[k + 1], P0 = profile[k], P1 = profile[k + 1];
    const lo = prev !== null && soft(a, s) ? prev : ring(P0[0], P0[1], s[0], s[1]);
    const hi = soft(s, c) ? ring(P1[0], P1[1], s[0] + c[0], s[1] + c[1]) : ring(P1[0], P1[1], s[0], s[1]);
    for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; if (P0[0] > 1e-4) idx.push(lo + j, hi + j, lo + j2); if (P1[0] > 1e-4) idx.push(lo + j2, hi + j, hi + j2); }
    prev = hi;
  }
  let y0 = Infinity, y1 = -Infinity; for (const q of profile) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  return { p, n, i: idx, y0, y1 };
}

// ------------------------------------------------------------ less detail far away
/** The middle one of a shape's three extents: a pole counts as thin, a wall as big. */
function girth(g, sx, sy, sz) {
  if (!g.ext) {
    const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
    for (let i = 0; i < g.p.length; i++) { const v = g.p[i], a = i % 3; if (v < lo[a]) lo[a] = v; if (v > hi[a]) hi[a] = v; }
    g.ext = hi.map((v, a) => v - lo[a]);
  }
  return [g.ext[0] * Math.abs(sx), g.ext[1] * Math.abs(sy), g.ext[2] * Math.abs(sz)].sort((a, b) => a - b)[1];
}
/**
 * Puts the pieces of a mesh in order of importance (parts: [{key, from, n}], n indices each, most important first), so that
 * drawing only the front of the list leaves out the least important ones. Returns the new index and cuts = [[key, end], ...].
 */
function rank(idx, parts) {
  const out = new Array(idx.length), cuts = [], loose = []; let e = 0, at = 0;
  for (const q of parts) { if (q.from > at) loose.push({ key: Infinity, from: at, n: q.from - at }); at = q.from + q.n; } // shapes a course wrote in by hand always stay
  if (at < idx.length) loose.push({ key: Infinity, from: at, n: idx.length - at });
  parts = parts.concat(loose).sort((a, b) => b.key - a.key || a.from - b.from);
  for (const q of parts) {
    for (let k = 0; k < q.n; k++) out[e++] = idx[q.from + k];
    if (cuts.length && cuts[cuts.length - 1][0] === q.key) cuts[cuts.length - 1][1] = e; else cuts.push([q.key, e]);
  }
  return { idx: out, cuts };
}
const sizeStep = (size) => Math.pow(1.5, Math.round(Math.log(Math.max(size, 0.05)) / Math.log(1.5)));
// solid shapes go once they are about a pixel and a half thick; leaves thin out gradually, down to half of them
const need = { size: (d) => d * 0.0034, share: (d) => Math.min(0.5, Math.max(0, (d - 600) / 2800)) };
const _far = new THREE.Vector3();
/** Draws only the pieces worth seeing at the mesh's distance. grow: scale of the shapes inside (instances). */
function thinOut(mesh, cuts, kind, grow = () => 1) {
  const g = mesh.geometry, all = cuts[cuts.length - 1][1];
  mesh.onBeforeRender = (r, scene, camera) => {
    const S = mesh.boundingSphere || g.boundingSphere, d = _far.copy(S.center).applyMatrix4(mesh.matrixWorld).distanceTo(camera.position) - S.radius, min = need[kind](d) / grow();
    let k = cuts.length; while (k > 1 && cuts[k - 1][0] < min) k--;
    g.setDrawRange(0, cuts[k - 1][1]);
  };
  mesh.onBeforeShadow = () => g.setDrawRange(0, all);
}

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
  _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color(), _c2 = new THREE.Color(), _p = new THREE.Vector3();
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * Accumulates transformed primitives; build() returns chunked meshes (one draw call per chunk and material).
 * Every colour argument is a hex, or a pair [bottom, top] for a vertical gradient over that shape.
 * Buckets: main (lit, casts shadows), leaf (alpha-tested foliage), glow (unlit), sign (atlas pictures).
 */
export class Builder {
  constructor({ chunk = 560, atlas = null, ao = true, cast = true } = {}) {
    this.chunk = chunk; this.atlas = atlas; this.lo = false; this.ao = ao; this.cast = cast;
    this.buckets = new Map();
    this.M = new THREE.Matrix4();
    this.rnd = mulberry(1234);
    this.depth = 0; this.baseY = 0; this.heightAt = null; this.leaves = 0;
  }

  /** Run fn inside a local frame (position, yaw, uniform scale). Outermost frames sit on the terrain automatically. */
  at(x, y, z, ry, s, fn) {
    const save = this.M.clone(), base = this.baseY;
    if (this.depth++ === 0) { y += this.heightAt ? this.heightAt(x, z) : 0; this.baseY = y; }
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry || 0, 0)), _s.set(s || 1, s || 1, s || 1));
    this.M.multiply(_l);
    fn(this);
    this.M.copy(save); this.depth--; this.baseY = base;
  }

  bucket(type, x, z) {
    const k = `${type}|${Math.floor(x / this.chunk)}|${Math.floor(z / this.chunk)}`;
    let b = this.buckets.get(k);
    if (!b) { b = { type, pos: [], nor: [], col: [], uv: [], cor: [], sw: [], idx: [], parts: [] }; this.buckets.set(k, b); }
    return b;
  }

  _emit(g, type, color, x, y, z, sx, sy, sz, o = {}) {
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(sx, sy, sz));
    _m.multiplyMatrices(this.M, _l);
    const E = _m.elements;
    const b = this.bucket(type, E[12], E[14]);
    const base = b.pos.length / 3;
    const N3 = _n.getNormalMatrix(_m).elements;
    const P = g.p, N = g.n, U = g.uv, cnt = P.length / 3, sign = type === 'sign';
    let grad = false;
    if (!sign) {
      const pair = Array.isArray(color);
      _c.set(pair ? color[0] : color);
      const dj = o.j ? (this.rnd() - 0.5) * o.j : 0;
      if (dj) _c.offsetHSL(0, 0, dj);
      if (pair) { grad = true; _c2.set(color[1]); if (dj) _c2.offsetHSL(0, 0, dj); }
    }
    const span = (g.y1 - g.y0) || 1, ao = this.ao && type === 'main';
    for (let i = 0; i < cnt; i++) {
      const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
      const wy = E[1] * px + E[5] * py + E[9] * pz + E[13];
      b.pos.push(E[0] * px + E[4] * py + E[8] * pz + E[12], wy, E[2] * px + E[6] * py + E[10] * pz + E[14]);
      const a = N3[0] * nx + N3[3] * ny + N3[6] * nz, c = N3[1] * nx + N3[4] * ny + N3[7] * nz, d = N3[2] * nx + N3[5] * ny + N3[8] * nz, L = Math.sqrt(a * a + c * c + d * d) || 1;
      b.nor.push(a / L, c / L, d / L);
      if (sign) { b.uv.push(o.u0 + U[i * 2] * o.du, o.v0 + U[i * 2 + 1] * o.dv); continue; }
      let r = _c.r, gg = _c.g, bb = _c.b;
      if (grad) { const t = (py - g.y0) / span; r += (_c2.r - r) * t; gg += (_c2.g - gg) * t; bb += (_c2.b - bb) * t; }
      if (ao) { const h = wy - this.baseY; if (h < 15 && h > -40) { const k = 0.70 + 0.30 * ss(-2, 15, h); r *= k; gg *= k; bb *= k * 1.03; } } // grounded: darker where it meets the floor
      b.col.push(r, gg, bb);
    }
    const I = g.i;
    if (!sign) b.parts.push({ key: sizeStep(girth(g, sx, sy, sz) * this._scale()), from: b.idx.length, n: I.length });
    for (let i = 0; i < I.length; i++) b.idx.push(base + I[i]);
  }

  _prim(g, col, x, y, z, sx, sy, sz, o) { this._emit(g, o && o.glow ? 'glow' : 'main', col, x, y, z, sx, sy, sz, o); }
  /** sphere centred at x,y,z; radius r; optional per-axis stretch */
  sph(col, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o) { this._prim(geoCache.sph(r * this._scale(), this.lo), col, x, y, z, r * sx, r * sy, r * sz, o); }
  hemi(col, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o) { this._prim(geoCache.hemi(r * this._scale(), this.lo), col, x, y, z, r * sx, r * sy, r * sz, o); }
  _scale() { const E = this.M.elements; return Math.sqrt(E[4] * E[4] + E[5] * E[5] + E[6] * E[6]); }
  /** box sitting on y (base), size w,h,d; edges are softened (o.b sets the bevel, 0 = sharp) */
  box(col, w, h, d, x = 0, y = 0, z = 0, o) {
    const m = Math.min(Math.abs(w), Math.abs(h), Math.abs(d)), b = o && o.b !== undefined ? Math.min(o.b, m * 0.49) : Math.min(m * 0.22, 3.2);
    this._prim(roundBox(w, h, d, b * this._scale() < (this.lo ? 1.2 : 0.55) ? 0 : b), col, x, y, z, 1, 1, 1, o);
  }
  /** cylinder/frustum from base y upward, with softened rims */
  cyl(col, rb, rt, h, x = 0, y = 0, z = 0, o) {
    const R = Math.max(rb, rt), px = R * this._scale(), seg = (o && o.seg) || (px < 2.5 ? 5 : px < 7 ? 8 : this.lo ? 10 : px > 60 ? 28 : 16);
    const b = px < 7 || seg < 6 ? 0 : Math.min(rb * 0.3, rt * 0.3, h * 0.2, 2.6);
    this._prim(lathe(b ? [[0, 0], [rb - b, 0], [rb, b], [rt, h - b], [rt - b, h], [0, h]] : [[0, 0], [rb, 0], [rt, h], [0, h]], seg), col, x, y, z, 1, 1, 1, o);
  }
  /** surface of revolution: profile [[radius, y], ...] from bottom to top (vases, bells, domes, towers, mushroom caps, rock spires) */
  lathe(col, profile, x = 0, y = 0, z = 0, o) { this._prim(lathe(profile, (o && o.seg) || (this.lo ? 10 : 18)), col, x, y, z, (o && o.sx) || 1, 1, (o && o.sz) || 1, o); }
  cone(col, r, h, x = 0, y = 0, z = 0, o) { this._prim(geoCache.cone((o && o.seg) || (r * this._scale() < 4 ? 7 : this.lo ? 10 : 16)), col, x, y, z, r * ((o && o.sq) || 1), h, r, o); }
  /** torus (or arc of one) in the XY plane, radius r, tube thickness t */
  tor(col, r, t, x = 0, y = 0, z = 0, o) { this._prim(geoCache.tor(+(t / r).toFixed(3), (o && o.arc) || Math.PI * 2, (o && o.seg && Math.max(o.seg, 12)) || (this.lo ? 14 : 28)), col, x, y, z, r * ((o && o.sx) || 1), r * ((o && o.sy) || 1), r, o); }
  /** textured quad from the sign atlas; centred at x,y,z; faces +z before rotation (o.ry etc.) */
  sign(cell, w, h, x, y, z, o = {}) {
    const a = this.atlas;
    this._emit(geoCache.quad(), 'sign', null, x, y, z, w, h, 1, { ...o, u0: a.u0(cell), v0: a.v0(cell), du: a.du, dv: a.dv });
  }
  /** Smooth organic lump: a sphere pushed in and out by noise. rough 0..0.5; seed varies it. Good for rocks, snow drifts, dunes, clouds. */
  blob(col, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o = {}) {
    const key = `b${o.seed || 0}|${o.rough ?? 0.22}|${o.facet ? 1 : 0}|${this.lo ? 1 : 0}`;
    G[key] ||= (() => {
      const g = new THREE.IcosahedronGeometry(1, this.lo ? 2 : 3), P = g.attributes.position, k = o.rough ?? 0.22, q = (o.seed || 0) * 7.3;
      for (let i = 0; i < P.count; i++) {
        _v.fromBufferAttribute(P, i);
        const n = Math.sin(_v.x * 2.3 + q) * Math.cos(_v.z * 2.7 + q * 1.7) + 0.55 * Math.sin(_v.y * 4.1 + _v.x * 3.3 + q * 2.3) + 0.3 * Math.sin(_v.z * 7.1 - _v.y * 5.3 + q);
        _v.multiplyScalar(1 + n * k * 0.55); P.setXYZ(i, _v.x, _v.y, _v.z);
      }
      if (o.facet) { g.computeVertexNormals(); return raw(g); }
      // the icosahedron is unindexed: average normals over shared corners for a smooth surface
      const acc = new Map(), K = (i) => `${P.getX(i).toFixed(4)},${P.getY(i).toFixed(4)},${P.getZ(i).toFixed(4)}`; g.computeVertexNormals(); const N = g.attributes.normal;
      const pos = [], nor = [], idx = [];
      for (let i = 0; i < P.count; i++) { const kk = K(i); let e = acc.get(kk); if (e === undefined) { e = pos.length / 3; acc.set(kk, e); pos.push(P.getX(i), P.getY(i), P.getZ(i)); nor.push(0, 0, 0); } nor[e * 3] += N.getX(i); nor[e * 3 + 1] += N.getY(i); nor[e * 3 + 2] += N.getZ(i); idx.push(e); }
      for (let i = 0; i < nor.length; i += 3) { const L = Math.hypot(nor[i], nor[i + 1], nor[i + 2]) || 1; nor[i] /= L; nor[i + 1] /= L; nor[i + 2] /= L; }
      let y0 = 9, y1 = -9; for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
      return { p: pos, n: nor, i: idx, y0, y1 };
    })();
    this._prim(G[key], col, x, y, z, r * sx, r * sy, r * sz, o);
  }

  // ---------------------------------------------------------- foliage (leaf bucket)
  /** Notes the next n indices as one piece of foliage; which pieces go first in the distance is left to chance. */
  _leafPart(b, n) { this.leaves = (this.leaves + 0.6180339887) % 1; b.parts.push({ key: Math.round(this.leaves * 12) / 12, from: b.idx.length, n }); }
  _leafVert(b, x, y, z, nx, ny, nz, c, u, v, cx, cy, sw) { b.pos.push(x, y, z); b.nor.push(nx, ny, nz); b.col.push(c.r, c.g, c.b); b.uv.push(u, v); b.cor.push(cx, cy); b.sw.push(sw); }
  /**
   * Fluffy leaf mass: a solid core plus camera-facing leaf clusters shaded as one round form.
   * cols [shadow side, sunny side]; o: {cell: LEAF.x, n: clusters, size: cluster size vs r, sway, core: false to skip, coreCol}
   */
  puff(cols, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o = {}) {
    const [lo, hi] = Array.isArray(cols) ? cols : [cols, cols];
    if (o.core !== false) this._prim(geoCache.core(), [o.coreCol || lo, o.coreCol || hi], x, y, z, r * 0.82 * sx, r * 0.82 * sy, r * 0.82 * sz, o);
    const S = this._scale(), px = r * S, n = o.n || Math.round((this.lo ? 13 : 24) * Math.min(1.5, Math.max(0.55, px / 38))), E = this.M.elements;
    const b = this.bucket('leaf', E[0] * x + E[4] * y + E[8] * z + E[12], E[2] * x + E[6] * y + E[10] * z + E[14]);
    const [u0, v0, du, dv] = leafCell(o.cell ?? LEAF.broad), half = px * (o.size ?? 0.52) * Math.sqrt(26 / Math.max(10, n)), sway = (o.sway ?? 1) * Math.min(3.2, px * 0.05);
    for (let k = 0; k < n; k++) {
      const yy = 1 - ((k + 0.5) / n) * 1.72, q = Math.sqrt(Math.max(0, 1 - yy * yy)), a = k * 2.39996 + this.rnd() * 0.7;
      const dx = Math.cos(a) * q, dz = Math.sin(a) * q, lx = x + dx * r * sx * 0.86, ly = y + yy * r * sy * 0.86, lz = z + dz * r * sz * 0.86;
      const wx = E[0] * lx + E[4] * ly + E[8] * lz + E[12], wy = E[1] * lx + E[5] * ly + E[9] * lz + E[13], wz = E[2] * lx + E[6] * ly + E[10] * lz + E[14];
      let nx = E[0] * dx + E[8] * dz, ny = (yy + 0.18) * S, nz = E[2] * dx + E[10] * dz; const L = Math.hypot(nx, ny, nz) || 1; nx /= L; ny /= L; nz /= L;
      _c.set(lo).lerp(_c2.set(hi), ss(-0.75, 0.95, yy + (this.rnd() - 0.5) * 0.45)); _c.offsetHSL((this.rnd() - 0.5) * 0.012, 0, (this.rnd() - 0.5) * 0.035);
      const rot = this.rnd() * 6.283, h = half * (0.82 + this.rnd() * 0.36), c = Math.cos(rot) * h, s = Math.sin(rot) * h, base = b.pos.length / 3;
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this._leafVert(b, wx, wy, wz, nx, ny, nz, _c, u0 + (i + 1) * 0.5 * du, v0 + (1 - (j + 1) * 0.5) * dv, i * c - j * s, i * s + j * c, sway);
      this._leafPart(b, 6); b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  /** Upright leaf picture (w x h) with its foot at x,y,z. col hex or [foot, tip]; o: {cell, ry, lean, sway}. Lit like the ground it stands on. */
  card(col, w, h, x = 0, y = 0, z = 0, o = {}) {
    const [c0, c1] = Array.isArray(col) ? col : [col, col], E = this.M.elements, [u0, v0, du, dv] = leafCell(o.cell ?? LEAF.grass), a = o.ry || 0, ca = Math.cos(a), sa = -Math.sin(a), lean = o.lean || 0;
    const b = this.bucket('leaf', E[0] * x + E[4] * y + E[8] * z + E[12], E[2] * x + E[6] * y + E[10] * z + E[14]), base = b.pos.length / 3, sway = (o.sway ?? 1) * Math.min(2.4, h * this._scale() * 0.06);
    for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) {
      const lx = x + ca * i * w / 2 - sa * lean * j * h, ly = y + j * h, lz = z + sa * i * w / 2 + ca * lean * j * h;
      this._leafVert(b, E[0] * lx + E[4] * ly + E[8] * lz + E[12], E[1] * lx + E[5] * ly + E[9] * lz + E[13], E[2] * lx + E[6] * ly + E[10] * lz + E[14], 0, 1, 0, _c.set(j ? c1 : c0), u0 + (i + 1) * 0.5 * du, v0 + (1 - j) * dv, 0, 0, j * sway);
    }
    this._leafPart(b, 6); b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Tuft of grass (or fern, reeds): two or three crossed cards. */
  tuft(col, s = 1, x = 0, y = 0, z = 0, o = {}) { const n = o.n || 2, r0 = this.rnd() * 3; for (let k = 0; k < n; k++) this.card(col, 26 * s * (o.w || 1), 18 * s * (o.h || 1), x, y - 0.8 * s, z, { ...o, ry: r0 + (k * Math.PI) / n }); }
  /** Drooping frond of length L growing from x,y,z towards yaw ry; rise = start angle, droop = how far it curls down. */
  frond(col, L, x = 0, y = 0, z = 0, { ry = 0, rise = 0.5, droop = 1.5, wide = 0.62, cell = LEAF.frond, sway = 1, segs = 4 } = {}) {
    const [c0, c1] = Array.isArray(col) ? col : [col, col], E = this.M.elements, [u0, v0, du, dv] = leafCell(cell), ca = Math.cos(ry), sa = -Math.sin(ry);
    const b = this.bucket('leaf', E[0] * x + E[4] * y + E[8] * z + E[12], E[2] * x + E[6] * y + E[10] * z + E[14]), base = b.pos.length / 3, W = L * wide * 0.5;
    let d = 0, h = 0;
    for (let k = 0; k <= segs; k++) {
      const u = k / segs, a = rise - droop * u; if (k) { const am = rise - droop * (u - 0.5 / segs); d += (Math.cos(am) * L) / segs; h += (Math.sin(am) * L) / segs; }
      for (const s of [-1, 1]) { const lx = x + ca * d - sa * s * W, ly = y + h - W * 0.22, lz = z + sa * d + ca * s * W; const nx = -Math.sin(a) * ca, nz = -Math.sin(a) * sa; this._leafVert(b, E[0] * lx + E[4] * ly + E[8] * lz + E[12], E[1] * lx + E[5] * ly + E[9] * lz + E[13], E[2] * lx + E[6] * ly + E[10] * lz + E[14], E[0] * nx + E[8] * nz, Math.max(0.35, Math.cos(a)), E[2] * nx + E[10] * nz, _c.set(c0).lerp(_c2.set(c1), u), u0 + u * du, v0 + (s + 1) * 0.5 * dv, 0, 0, u * u * 3 * sway); }
    }
    this._leafPart(b, segs * 6);
    for (let k = 0; k < segs; k++) { const A = base + k * 2; b.idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); }
  }

  /** Build all buckets of one type into a single merged BufferGeometry (for prototypes). */
  geometry(type = 'main') {
    const g = new THREE.BufferGeometry();
    const all = { pos: [], nor: [], col: [], idx: [], parts: [] };
    for (const b of this.buckets.values()) {
      if (b.type !== type) continue;
      const off = all.pos.length / 3, from = all.idx.length;
      for (const k of ['pos', 'nor', 'col']) for (const v of b[k]) all[k].push(v);
      for (const i of b.idx) all.idx.push(i + off);
      for (const q of b.parts) all.parts.push({ ...q, from: q.from + from });
    }
    const { idx, cuts } = rank(all.idx, all.parts);
    g.setAttribute('position', new THREE.Float32BufferAttribute(all.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(all.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(all.col, 3));
    g.setIndex(idx); g.userData.cuts = cuts;
    return g;
  }

  build() {
    const grp = new THREE.Group();
    for (const b of this.buckets.values()) {
      if (!b.idx.length) continue;
      const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n);
      g.setAttribute('position', F(b.pos, 3)); g.setAttribute('normal', F(b.nor, 3));
      if (b.type !== 'sign') g.setAttribute('color', F(b.col, 3));
      if (b.type === 'sign' || b.type === 'leaf') g.setAttribute('uv', F(b.uv, 2));
      if (b.type === 'leaf') { g.setAttribute('corner', F(b.cor, 2)); g.setAttribute('sway', F(b.sw, 1)); }
      const { idx, cuts } = b.type === 'sign' ? b : rank(b.idx, b.parts);
      g.setIndex(b.pos.length / 3 > 65000 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
      g.computeBoundingSphere();
      const m = new THREE.Mesh(g, { main: mainMat, glow: glowMat, leaf: leafMat, sign: () => this.atlas.material }[b.type]());
      m.receiveShadow = b.type === 'main'; m.castShadow = m.receiveShadow && this.cast;
      if (cuts) thinOut(m, cuts, b.type === 'leaf' ? 'share' : 'size');
      m.userData.kit = b.type;
      grp.add(m);
    }
    this.buckets.clear();
    return grp;
  }
}

export function proto(fn) { const b = new Builder({ chunk: 1e9, ao: false }); fn(b); return b.geometry(); }

// ------------------------------------------------------------ swarms: instanced, cheaply animated
const _mat = new THREE.Matrix4(), _o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sx: 1, sy: 1, sz: 1 };
const _qq = new THREE.Quaternion(), _ee = new THREE.Euler(0, 0, 0, 'YXZ'), _pp = new THREE.Vector3(), _ss = new THREE.Vector3(), _box = new THREE.Box3();
/**
 * items: [{x,y,z,ry,s,ph,color?}]; motion(item, t, out) may set out.x/y/z/rx/ry/rz/s (starts from the item).
 * Geometry carries vertex colours; item.color tints per instance. rooted: the items only stir on the spot, so nothing needs
 * working out for them while they are off screen.
 */
export function swarm(geom, items, motion, { material = mainMat(), rooted = false } = {}) {
  if (!geom.boundingSphere) geom.computeBoundingSphere();
  const reach = geom.boundingSphere.radius + geom.boundingSphere.center.length();
  const pose = (it, t) => {
    _o.x = it.x; _o.y = it.y; _o.z = it.z; _o.rx = it.rx || 0; _o.ry = it.ry || 0; _o.rz = it.rz || 0; _o.s = it.s || 1; _o.sx = _o.sy = _o.sz = 1;
    if (motion) motion(it, t, _o);
    return _o;
  };
  // big swarms are split by place, so the ones out of sight are not drawn
  const tris = (geom.index ? geom.index.count : geom.attributes.position.count) / 3, cells = new Map();
  for (const it of items) {
    const o = pose(it, 0), k = tris * items.length < 2500 ? '' : `${Math.floor(o.x / 1100)},${Math.floor(o.z / 1100)}`;
    if (cells.has(k)) cells.get(k).push(it); else cells.set(k, [it]);
  }
  const parts = [...cells.values()].map((list) => {
    const mesh = new THREE.InstancedMesh(geom, material, list.length);
    mesh.boundingSphere = new THREE.Sphere();
    list.forEach((it, i) => mesh.setColorAt(i, _c.set(it.color || '#ffffff'))); // always, so tinted and plain swarms share a shader
    const part = { mesh, list, seen: 1, big: 1 };
    if (geom.userData.cuts) thinOut(mesh, geom.userData.cuts, 'size', () => part.big);
    if (rooted) { const thin = mesh.onBeforeRender; mesh.onBeforeRender = (...a) => { part.seen = 2; thin(...a); }; }
    return part;
  });
  const update = (t) => {
    for (const part of parts) {
      if (rooted && part.seen-- <= 0) continue;
      const { mesh, list } = part;
      let big = 0; _box.makeEmpty();
      for (let i = 0; i < list.length; i++) {
        const o = pose(list[i], t), sx = o.s * o.sx, sy = o.s * o.sy, sz = o.s * o.sz;
        _qq.setFromEuler(_ee.set(o.rx, o.ry, o.rz)); _pp.set(o.x, o.y, o.z);
        _box.expandByPoint(_pp); big = Math.max(big, Math.abs(sx), Math.abs(sy), Math.abs(sz));
        mesh.setMatrixAt(i, _mat.compose(_pp, _qq, _ss.set(sx, sy, sz)));
      }
      part.big = big; _box.getBoundingSphere(mesh.boundingSphere); mesh.boundingSphere.radius += reach * big + (rooted ? 30 : 0);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  update(0);
  let mesh = parts[0]?.mesh || new THREE.Group();
  if (parts.length > 1) { mesh = new THREE.Group(); for (const p of parts) mesh.add(p.mesh); }
  return { mesh, update };
}

// ------------------------------------------------------------ track helpers
export function makeCtx(track, seed = 1) {
  const N = track.N, half = track.half, pts = track.pts, tan = track.tangents;
  const rnd = mulberry(seed * 7919 + 13);
  const zones = track.zones || [];
  const CELL = 180, grid = new Map();
  for (let i = 0; i < N; i++) {
    const k = Math.floor(pts[i][0] / CELL) + ',' + Math.floor(pts[i][1] / CELL);
    let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
  }
  const wrap = (i) => ((Math.round(i) % N) + N) % N;
  const ctx = {
    track, N, half, rnd, zones, wrap,
    glide: zones.filter((z) => z.kind === 'glide'),
    water: zones.filter((z) => z.kind === 'water'),
    /** world position of sample i at lateral offset lat (world units, +right of driver) */
    frame(i, lat = 0) {
      const j = wrap(i), a = tan[j];
      return { x: pts[j][0] - Math.sin(a) * lat, z: pts[j][1] + Math.cos(a) * lat, a, i: j };
    },
    /** nearest centreline sample (within a few cells) */
    near(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      let best = -1, bd = Infinity;
      for (let r = 1; r <= 4 && best < 0; r++) {
        for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++) {
          const a = grid.get(gx + ',' + gz); if (!a) continue;
          for (const i of a) { const d = (pts[i][0] - x) ** 2 + (pts[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } }
        }
      }
      return { i: best, d: best < 0 ? Infinity : Math.sqrt(bd) };
    },
    reserved: [], landmarks: [],
    mark(name, x, z) { ctx.landmarks.push({ name, x, z }); },
    reserve(x, z, r) { ctx.reserved.push([x, z, r]); },
    /** is (x,z) free of road, gaps, rivers and reserved set pieces by `margin`? */
    clear(x, z, margin = 40, r = 0) {
      const { i, d } = ctx.near(x, z);
      if (i < 0 || d < half + margin + r) return false;
      if (ctx.maxLat && zones.some((zn) => zn.kind === 'glide' && i >= zn.from - 14 && i <= zn.to + 14) && !ctx.overGap) return false; // islands stop at the gaps: nothing to stand on
      for (const zn of zones) if (i >= zn.from - 12 && i <= zn.to + 12 && d < half + 200 + r) return false;
      for (const q of ctx.reserved) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2) return false;
      return true;
    },
    /** signed heading change (rad, +right) around sample i */
    curv(i, k = 7) {
      let d = tan[wrap(i + k)] - tan[wrap(i - k)];
      return Math.atan2(Math.sin(d), Math.cos(d));
    },
    inZone(i, kind, pad = 0) { return zones.some((z) => (!kind || z.kind === kind) && i >= z.from - pad && i <= z.to + pad); },
    /** sample ranges [i0,i1] covering the lap with zones of the given kinds cut out */
    ranges(kinds) {
      const cuts = zones.filter((z) => kinds.includes(z.kind)).sort((a, b) => a.from - b.from);
      const out = []; let s = 0;
      for (const z of cuts) { if (z.from > s) out.push([s, z.from]); s = z.to; }
      if (s < N) out.push([s, N]);
      return out;
    },
  };
  return ctx;
}

// ------------------------------------------------------------ sponsor / sign atlas (made-up brands)
export const BRANDS = [
  'GUMDROP GAS', 'PIP’S PICKLES', 'NIMBUS NOODLES', 'ZOOMIES CEREAL', 'SQUEAKY TYRES', 'BUBBLY BATH CO.',
  'MOO JUICE', 'TURBO TOAST', 'MOCHI MOTORS', 'CLOUD NINE CONES',
  'ITEM BOXES AHEAD!', 'MIND THE GAP!', '', '', 'SPLASH ZONE!', 'GLIDE ZONE!',
];
export function makeAtlas() {
  const cols = 2, rows = 8, cw = 512, ch = 128;
  const t = tex(cw * cols, ch * rows, (ctx) => {
    const fills = [PAL.gum, PAL.mint, PAL.lilac, PAL.lemon, PAL.sky, PAL.peach];
    const font = SIGN_FONT;
    BRANDS.forEach((name, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      ctx.save(); ctx.translate(x, y);
      if (i === 12 || i === 13) {
        // chevron boards: pink with cream arrows (13 mirrors 12)
        ctx.fillStyle = PAL.plum; ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = PAL.gum; ctx.fillRect(8, 8, cw - 16, ch - 16);
        ctx.fillStyle = PAL.cream;
        for (let k = 0; k < 5; k++) {
          const cx = 70 + k * 92, dir = i === 12 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(cx - 24 * dir, 22); ctx.lineTo(cx + 12 * dir, ch / 2); ctx.lineTo(cx - 24 * dir, ch - 22);
          ctx.lineTo(cx - 44 * dir, ch - 22); ctx.lineTo(cx - 8 * dir, ch / 2); ctx.lineTo(cx - 44 * dir, 22);
          ctx.closePath(); ctx.fill();
        }
      } else {
        const bg = i >= 14 ? (i === 14 ? PAL.sky : PAL.lemon) : i >= 10 ? PAL.lilac : fills[i % fills.length];
        ctx.fillStyle = PAL.plum; rr(ctx, 0, 0, cw, ch, 26); ctx.fill();
        ctx.fillStyle = bg; rr(ctx, 7, 7, cw - 14, ch - 14, 20); ctx.fill();
        // bunting stripes + doodle
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let k = 0; k < 8; k++) ctx.fillRect(k * 70 - 20, 7, 28, ch - 14);
        ctx.save(); ctx.beginPath(); rr(ctx, 7, 7, cw - 14, ch - 14, 20); ctx.clip();
        ctx.fillStyle = bg; ctx.globalAlpha = 0.0; ctx.restore();
        if (i < 10) doodle(ctx, 62, ch / 2, i);
        ctx.font = `700 ${i < 10 ? 54 : 60}px ${font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        let sz = i < 10 ? 54 : 60; const maxW = i < 10 ? 340 : 440;
        while (ctx.measureText(name).width > maxW) { sz -= 2; ctx.font = `700 ${sz}px ${font}`; }
        const tx = i < 10 ? 292 : cw / 2;
        ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = PAL.cream; ctx.strokeText(name, tx, ch / 2 + 4);
        ctx.fillStyle = PAL.plum; ctx.fillText(name, tx, ch / 2 + 4);
      }
      ctx.restore();
    });
  }, false, { text: true });
  t.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
  return {
    texture: t, material, du: 1 / cols, dv: 1 / rows,
    u0: (i) => (i % cols) / cols,
    v0: (i) => 1 - (Math.floor(i / cols) + 1) / rows,
  };
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function doodle(ctx, x, y, i) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = PAL.cream; ctx.strokeStyle = PAL.plum; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = [PAL.gumD, PAL.mintD, PAL.lilacD, PAL.lemonD, PAL.skyD][i % 5];
  ctx.beginPath();
  const k = i % 3;
  if (k === 0) { for (let s = 0; s < 10; s++) { const a = (s / 10) * 6.283 - 1.57, r = s % 2 ? 11 : 24; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
  else if (k === 1) { ctx.moveTo(0, -22); ctx.bezierCurveTo(26, 4, 12, 24, 0, 24); ctx.bezierCurveTo(-12, 24, -26, 4, 0, -22); }
  else { ctx.arc(0, 0, 20, 0, 7); ctx.moveTo(8, 0); ctx.arc(0, 0, 8, 0, 7, true); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
