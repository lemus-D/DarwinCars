// The ten racers: chibi drivers built from smooth shapes, baked into a few merged meshes each.
// Driver frame: origin at the hip on the seat, +X forward (the way the kart faces), +Y up, Z sideways.
import * as THREE from 'three';
import { CHARACTERS, SKINS, byId } from '../shared/data.js';
import { Bake, SURF, bakedGroup, tubeGeo, smoothGeo, skinRings, squircle, ringIndices, mixHex, deep, INK_COLOR, LIT, INK_MAT } from './toon.js';

const V3 = THREE.Vector3;
export const SPH = new THREE.SphereGeometry(1, 20, 14);
export const SPL = new THREE.SphereGeometry(1, 9, 6);
const SPM = new THREE.SphereGeometry(1, 12, 9);
const SPT = new THREE.SphereGeometry(1, 7, 5);
// big shapes get the full sphere; small ones are swapped for cheaper spheres automatically
SPH.userData.lods = [[1.7, SPT], [4.2, SPM]];
SPL.userData.lods = [[1.2, SPT]];
/** Half a ball bulging towards +X: eyes, cheeks and other buttons on the face. */
export const DOT = dome([90, 62, 32], 16);
DOT.userData.lods = [[0.75, dome([90, 45], 8)], [1.6, dome([90, 50], 12)]];
function dome(polar, segs) {
  const rings = polar.map((d) => { const a = (d * Math.PI) / 180; return Array.from({ length: segs }, (_, j) => { const b = (j / segs) * Math.PI * 2; return new V3(Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)); }); });
  return skinRings(rings, { poles: [null, new V3(1, 0, 0)] });
}
const dropCache = new Map();
/** Teardrop: round at -Y, soft point at +Y. `k` is how much it narrows toward the tip. */
export function drop(k = 0.8) {
  if (dropCache.has(k)) return dropCache.get(k);
  const make = (src) => {
    const g = src.clone(), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 1) / 2, s = 1 - k * t * t * (0.5 + 0.5 * t);
      p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s);
    }
    return smoothGeo(g);
  };
  const sg = make(SPH);
  sg.userData = { lods: [[5.6, make(SPM)]] }; // a fresh object: clones share userData with their source
  dropCache.set(k, sg);
  return sg;
}

const EYE = '#33203f', INKC = INK_COLOR, BLUSH = '#ff9fbd', WHITE = '#ffffff';
export const HEAD_C = [1, 22.5, 0];
export const SKIN0 = SKINS[0];

const aimQ = (d) => new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(d[0], d[1], d[2]).normalize());

/** Add a shape and its mirror image (z -> -z). `dir` aims the shape's +Y at a direction. */
function both(b, g, o) {
  for (const s of [1, -1]) {
    const q = { ...o, p: [o.p[0], o.p[1], o.p[2] * s] };
    if (o.dir) q.q = aimQ([o.dir[0], o.dir[1], o.dir[2] * s]);
    else if (o.r) q.r = [o.r[0] * s, o.r[1] * s, o.r[2], o.r[3]];
    b.add(g, q);
  }
}

// ---- heads are ellipsoids with chubby cheeks: `cheek` widens the lower half and slims the crown
const HEAD_BALL = new THREE.SphereGeometry(1, 26, 16);
const skull = (x, y, z, cheek = 0.15) => Object.assign([x, y, z], { cheek });
const puffed = (H, v) => { // v: point on the ellipsoid, relative to its centre
  if (!H.cheek) return v;
  const y = v.y / H[1], k = 1 - H.cheek * y * (1 - y * y);
  v.x *= k; v.z *= k;
  return v;
};
function headBall(H) {
  const g = HEAD_BALL.clone().scale(H[0], H[1], H[2]), p = g.attributes.position, v = new V3();
  for (let i = 0; i < p.count; i++) { puffed(H, v.fromBufferAttribute(p, i)); p.setXYZ(i, v.x, v.y, v.z); }
  return smoothGeo(g);
}

// ---- spots on an ellipsoid (the head): position + a frame whose +X is the surface normal
function fr(H, yaw, pitch, tilt = 0, out = 0, c = [0, 0, 0]) {
  const cp = Math.cos(pitch);
  const d = [cp * Math.cos(yaw), Math.sin(pitch), cp * Math.sin(yaw)];
  const v = puffed(H, new V3(d[0] * H[0], d[1] * H[1], d[2] * H[2]));
  const p = [c[0] + v.x + d[0] * out, c[1] + v.y + d[1] * out, c[2] + v.z + d[2] * out];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, -yaw, pitch, 'YZX'));
  return { p, q };
}
function surf(H, yaw, pitch, out = 0, c = [0, 0, 0]) { const f = fr(H, yaw, pitch, 0, out, c); return new V3(...f.p); }
const inFrame = (f, x, y, z) => new V3(x, y, z).applyQuaternion(f.q).add(new V3(...f.p));
function dec(b, g, f, off, s, c, o = {}) {
  b.add(g, { p: inFrame(f, ...off).toArray(), q: f.q, s, c, ch: o.ch || 'unlit', m: o.m, ink: o.ink || 0 });
}

// ---- outlines for markings: angle -> radius (1 = the edge of a w x h oval); angle 0 is sideways, pi/2 is up
const SHAPE = {
  oval: () => 1,
  leaf: (a) => 1 / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) * (1 + 0.28 * Math.abs(Math.sin(2 * a))),
  hex: (a) => Math.cos(Math.PI / 6) / Math.cos(((a + Math.PI / 6 + Math.PI * 4) % (Math.PI / 3)) - Math.PI / 6),
  scale: (a) => (Math.sin(a) > 0 ? 1 - 0.35 * Math.sin(a) : 1), // feather: round below, flat above
};
/** From flat coordinates round a spot (u sideways, v up) to the point p and normal n on the curved surface under them. */
function onto(H, { yaw = 0, pitch = 0, tilt = 0, at = [0, 0, 0] }) {
  const f = fr(H, yaw, pitch, tilt, 0, at), C = new V3(...at);
  return (u, v, out = 0) => {
    const p = inFrame(f, 0, v, u).sub(C);
    p.multiplyScalar(1 / Math.hypot(p.x / H[0], p.y / H[1], p.z / H[2]));
    const n = new V3(p.x / H[0] ** 2, p.y / H[1] ** 2, p.z / H[2] ** 2).normalize();
    return { p: puffed(H, p).add(C).addScaledVector(n, out), n };
  };
}
/**
 * A marking painted onto a head or body: a patch that follows the surface exactly.
 * o: { yaw, pitch, tilt, at (centre of the ellipsoid), u, v (shifted sideways, up), w, h, shape, out (gap above the surface), puff (extra height in the middle), c, m, ch, segs, rings }
 */
function mark(b, H, o) {
  const { w, h, u: u0 = 0, v: v0 = 0, shape = 'oval', out = 0.1, puff = 0, segs = 18, rings = 3 } = o;
  const on = onto(H, o), r = SHAPE[shape], pos = [], nor = [], idx = [];
  const put = (u, v, lift) => { const { p, n } = on(u0 + u, v0 + v, out + lift); pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); };
  put(0, 0, puff);
  for (let i = 1; i <= rings; i++) for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2, t = i / rings, q = r(a) * t;
    put(Math.cos(a) * q * w, Math.sin(a) * q * h, puff * (1 - t * t * t));
  }
  for (let j = 0; j < segs; j++) {
    const n = (j + 1) % segs;
    idx.push(0, 1 + n, 1 + j);
    for (let i = 0; i < rings - 1; i++) { const p = 1 + i * segs, q = p + segs; idx.push(p + j, p + n, q + j, p + n, q + n, q + j); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  if (puff > 0.2) g.computeVertexNormals();
  b.add(g, o.ch === 'unlit' ? { c: o.c, ch: 'unlit' } : { c: o.c, m: o.m || 'fur' });
}
/** The same marking on both sides. */
const marks = (b, H, o) => { for (const s of [1, -1]) mark(b, H, { ...o, yaw: s * o.yaw, tilt: s * (o.tilt || 0) }); };

/** One round feather: a dark scalloped edge under a paler vane. */
function feather(b, H, { w, c, edge, out, ...o }) {
  mark(b, H, { ...o, w, h: w, shape: 'scale', c: edge, out, segs: 12, rings: 2 });
  mark(b, H, { ...o, pitch: o.pitch + 0.05, w: w * 0.86, h: w * 0.86, shape: 'scale', c, out: out + 0.05, segs: 12, rings: 2 });
}

/** An eye painted on in layers that follow the curve of the head, so it holds together from the side. layers: [sideways, up, half width, half height, colour] */
function painted(b, H, spot, layers) {
  layers.forEach(([u, v, w, h, c], i) => mark(b, H, { ...spot, u, v, w, h, c, ch: 'unlit', out: (spot.out || 0) + 0.08 + i * 0.07, segs: w > 1 ? 22 : 12, rings: w > 1 ? 4 : 2 }));
}
/** Closed eyelids, shown for a blink: a skin-coloured cap over the eye with a lash line. */
function lid(b, H, spot, w, h, c) {
  const L = b.lids ||= new Bake(), out = (spot.out || 0) + 0.42, on = onto(H, spot);
  mark(L, H, { ...spot, w: w * 1.12, h: h * 1.08, c, out, puff: 0.35, rings: 4 });
  const pts = [-1, -0.5, 0, 0.5, 1].map((u) => on(u * w, -h * 0.28 * (1 - u * u), out + 0.35 * (1 - Math.abs(u) ** 3)).p);
  L.add(tubeGeo({ pts, rings: 9, segs: 5, radius: () => 0.36 }), { ch: 'unlit', c: INKC });
}
/** Big soft eyes: a coloured glow low in the iris, two highlights and a lash line along the top. */
function eye(b, H, s, o = {}) {
  const { yaw = 0.42, pitch = 0.05, w = 2.4, h = 3.1, glow = '#8a5fb0', tilt = 0, out = 0, skin = WHITE, flick = false } = o;
  const spot = { yaw: s * yaw, pitch, tilt: s * tilt, out }, on = onto(H, spot);
  painted(b, H, spot, [[0, 0, w, h, [mixHex(EYE, glow, 0.62), EYE]], [w * 0.3, h * 0.34, w * 0.36, w * 0.38, WHITE], [-w * 0.32, -h * 0.4, w * 0.19, w * 0.19, WHITE]]);
  const lash = [0.16, 0.36, 0.6, 0.84].map((u) => on(Math.cos(Math.PI * u) * s * w * 1.03, Math.sin(Math.PI * u) * h, out + 0.12).p);
  if (flick) lash.unshift(on(s * w * 1.3, h * 0.36, out + 0.12).p); // little flick at the outer corner
  b.add(tubeGeo({ pts: lash, rings: 11, segs: 5, radius: (u) => 0.2 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.05)) }), { ch: 'unlit', c: INKC });
  lid(b, H, spot, w, h, skin);
}
function browArc(b, H, s, o = {}) {
  const { yaw = 0.45, pitch = 0.5, tilt = 0, len = 3.4, thick = 0.42, arch = 0.5, c = [0, 0, 0], col = INKC } = o;
  const on = onto(H, { yaw: s * yaw, pitch, tilt: -s * tilt, at: c }), pts = [-1, -0.5, 0, 0.5, 1].map((u) => on((u * len) / 2, arch * (1 - u * u), 0.12).p);
  b.add(tubeGeo({ pts, rings: 7, segs: 5, radius: (t) => thick * (0.55 + 0.6 * Math.sin(Math.PI * t)) }), { ch: 'unlit', c: col });
}
function blush(b, H, s, o = {}) {
  const { yaw = 0.95, pitch = -0.16, w = 2.6, h = 1.6 } = o;
  mark(b, H, { yaw: s * yaw, pitch, w, h, out: 0.24, c: BLUSH, m: 'face', rings: 2, segs: 14 });
}
function smile(b, H, o = {}) {
  const { yaw = 0, width = 0.22, pitch = -0.3, lift = 0.08, c = [0, 0, 0], thick = 0.38, col = INKC, skew = 0 } = o;
  const pts = [-1, -0.5, 0, 0.5, 1].map((u) => surf(H, yaw + u * width, pitch + lift * u * u + skew * u, 0.16, c));
  b.add(tubeGeo({ pts, rings: 12, segs: 5, radius: (t) => thick * (0.65 + 0.4 * Math.sin(Math.PI * t)) }), { ch: 'unlit', c: col });
}
function catMouth(b, H, o = {}) {
  const { pitch = -0.26, width = 0.1 } = o;
  for (const s of [-1, 1]) smile(b, H, { yaw: s * width, width: width * 0.95, pitch, lift: 0.06, thick: 0.34 });
}
function nose(b, H, o) {
  const { yaw = 0, pitch = -0.1, s = [1, 0.8, 1.3], col = INKC, out = 0 } = o;
  const f = fr(H, yaw, pitch, 0, out);
  dec(b, SPL, f, [0, 0, 0], s, col, { ch: 'lit', m: 'plastic', ink: 0.22 });
  dec(b, DOT, f, [s[0] * 0.62, s[1] * 0.4, s[2] * 0.3], [0.35, 0.28, 0.42], WHITE);
}
/** Soft tufts of fur: pointed drops fanned out from one spot. list: [dir, length, width] */
function tuft(b, p, list, c, ink = 0.35) {
  for (const [d, len, w] of list) {
    const n = new V3(...d).normalize();
    b.add(drop(0.75), { p: [p[0] + n.x * len * 0.7, p[1] + n.y * len * 0.7, p[2] + n.z * len * 0.7], dir: d, q: aimQ(d), s: [w, len, w], c, m: 'fur', ink });
  }
}

// ------------------------------------------------------------------ heads
// Each returns { H, bake, ears: [{ bake, pos, side }] }. The backs matter most: that is what players look at all race.
const HEADS = {
  ribbit(ch) {
    const H = skull(10.4, 8.8, 12.4, 0.12), b = new Bake(), skin = [deep(ch.body, 0.16), ch.body];
    b.add(headBall(H), { c: skin, m: 'skin', ink: 0.7 });
    both(b, SPH, { p: [2.2, 7.0, 6.3], s: 4.7, c: skin, m: 'skin', ink: 0.62 });
    const E = [4.7, 4.7, 4.7];
    for (const s of [1, -1]) {
      const c = [2.2, 7.0, s * 6.3], spot = { at: c, yaw: s * 0.14, pitch: 0.1, out: 0.1 };
      mark(b, E, { at: c, yaw: s * 0.14, pitch: 0.1, w: 4.1, h: 4.1, c: deep(ch.body, 0.22), m: 'skin', out: 0.08, rings: 4 });
      painted(b, E, spot, [[0, 0, 3.5, 3.5, WHITE], [0, -0.2, 2.25, 2.35, ['#3f8a5a', EYE]], [0.7, 0.9, 0.9, 0.95, WHITE], [-0.7, -1.1, 0.45, 0.45, WHITE]]);
      lid(b, E, spot, 3.5, 3.5, ch.body);
      dec(b, DOT, fr(H, s * 0.1, 0.05, 0, 0.05), [0, 0, 0], [0.45, 0.45, 0.7], INKC);
      blush(b, H, s, { yaw: 0.98, pitch: -0.28, w: 2.8, h: 1.8 });
      // frog spots over the crown and down the back
      mark(b, H, { yaw: s * 2.45, pitch: 0.52, tilt: s * 0.5, w: 2.7, h: 1.9, c: ch.mark, m: 'skin' });
      mark(b, H, { yaw: s * 2.0, pitch: 0.1, w: 1.5, h: 1.2, c: ch.mark, m: 'skin' });
      mark(b, H, { yaw: s * 2.75, pitch: -0.05, w: 1.1, h: 0.9, c: ch.mark, m: 'skin', segs: 12 });
      mark(b, E, { at: c, yaw: Math.PI - s * 0.2, pitch: 0.45, w: 1.7, h: 1.3, c: ch.mark, m: 'skin', segs: 14 });
    }
    mark(b, H, { yaw: Math.PI, pitch: 0.8, w: 1.9, h: 2.3, c: ch.mark, m: 'skin' });
    b.add(SPH, { p: [3.4, -4.3, 0], s: [6.4, 2.1, 7.8], c: ch.belly, m: 'skin' });
    smile(b, H, { width: 0.5, pitch: -0.3, lift: 0.1, thick: 0.42 });
    return { H, bake: b, ears: [] };
  },

  pip(ch) {
    const H = skull(10.8, 10.4, 11.6), b = new Bake(), navy = [deep(ch.body, 0.2), ch.body];
    b.add(headBall(H), { c: navy, ink: 0.7, m: 'fur' });
    // white face: two round eye lobes joined over the cheeks
    marks(b, H, { yaw: 0.36, pitch: -0.02, w: 5.6, h: 6.4, c: ch.belly, out: 0.12, rings: 4 });
    mark(b, H, { pitch: -0.42, w: 7.2, h: 3.7, c: ch.belly, out: 0.14, rings: 4 });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.37, pitch: 0.06, w: 2.1, h: 2.9, t: 1.0, out: 0.2, glow: '#4f74d8' });
      blush(b, H, s, { yaw: 0.78, pitch: -0.2, w: 2.0, h: 1.4 });
      browArc(b, H, s, { yaw: 0.37, pitch: 0.62, tilt: 0.25, len: 3.0, arch: 0.3 });
      mark(b, H, { yaw: s * 1.7, pitch: -0.12, tilt: s * 0.35, w: 1.9, h: 3.4, c: mixHex(ch.mark, '#ffd97a', 0.4), out: 0.1 }); // golden ear patch, seen from behind
    }
    b.add(drop(0.7), { p: [H[0] * 0.98 + 1.0, -1.6, 0], r: [0, 0, -Math.PI / 2], s: [1.6, 3.2, 3.0], c: ch.mark, m: 'plastic', ink: 0.38 });
    b.add(drop(0.7), { p: [H[0] * 0.98 + 0.4, -3.2, 0], r: [0, 0, -Math.PI / 2], s: [1.0, 2.2, 2.3], c: '#f29b4a', m: 'plastic', ink: 0.33 });
    // windswept tuft
    tuft(b, [-1.6, H[1] * 0.9, 0], [[[-0.55, 1, 0], 3.6, 1.2], [[-0.75, 0.75, 0.75], 2.8, 1.0], [[-0.75, 0.75, -0.75], 2.8, 1.0]], ch.body);
    return { H, bake: b, ears: [] };
  },

  clover(ch) {
    const H = skull(10.8, 10, 12.2), b = new Bake(), fur = [mixHex(ch.body, '#f3b9c4', 0.55), ch.body];
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.4, pitch: 0.03, w: 2.2, h: 3.2, glow: '#ff6f9f', skin: ch.body, flick: true });
      blush(b, H, s, { yaw: 0.88, pitch: -0.2 });
      browArc(b, H, s, { yaw: 0.4, pitch: 0.55, tilt: 0.02, len: 2.8, arch: 0.7, thick: 0.32 });
    }
    nose(b, H, { pitch: -0.1, s: [0.9, 0.75, 1.2], col: '#ff8fb5', out: 0.1 });
    catMouth(b, H, { pitch: -0.27, width: 0.08 });
    both(b, SPL, { p: [surf(H, 0, -0.34, 0.2).x, surf(H, 0, -0.34).y - 0.2, 0.55], s: [0.5, 1.15, 0.6], c: WHITE, ch: 'unlit' }); // buck teeth
    // fluff between the ears
    tuft(b, [-0.6, H[1] * 0.86, 0], [[[0.35, 1, 0], 2.8, 1.5], [[-0.7, 0.9, 0.5], 2.8, 1.4], [[-0.7, 0.9, -0.5], 2.8, 1.4]], fur);
    // a four-leaf clover tucked behind one ear
    const f = fr(H, 2.35, 0.62, 0, 0.5);
    for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + (k * Math.PI) / 2; dec(b, SPH, f, [0, Math.sin(a) * 1.75, Math.cos(a) * 1.75], [0.75, 1.75, 1.75], ['#3fae5c', '#7ddc7a'], { ch: 'lit', m: 'plastic', ink: 0.3 }); }
    dec(b, DOT, f, [0.5, 0, 0], [0.5, 0.8, 0.8], '#ffe36e', { ch: 'lit' });
    const ear = new Bake();
    ear.add(drop(0.62), { p: [0, 9.2, 0], s: [2.7, 9.8, 2.3], c: fur, m: 'fur', ink: 0.65 });
    ear.add(drop(0.6), { p: [1.0, 9.0, 0], s: [1.9, 7.6, 1.3], c: [ch.mark, mixHex(ch.mark, '#ffffff', 0.25)], m: 'fur' });
    return { H, bake: b, ears: [{ bake: ear, pos: [-1.4, 7.4, 4.9] }] };
  },

  ziggy(ch) {
    const H = skull(11, 9.8, 12.6), b = new Bake(), fur = [deep(ch.body, 0.16), ch.body], cream = [mixHex(ch.belly, '#ffc79a', 0.45), ch.belly];
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    for (const s of [1, -1]) {
      mark(b, H, { yaw: s * 0.56, pitch: -0.36, tilt: s * 0.35, w: 6.4, h: 3.9, c: cream, out: 0.12, rings: 4 });
      eye(b, H, s, { yaw: 0.42, pitch: 0.1, w: 2.1, h: 3.0, tilt: -0.12, out: 0.1, glow: '#d9792f', skin: ch.body });
      blush(b, H, s, { yaw: 0.92, pitch: -0.16, w: 2.2, h: 1.4 });
      browArc(b, H, s, { yaw: 0.42, pitch: 0.55, tilt: 0.3, len: 3.0, arch: 0.35 });
      tuft(b, [2.6, -3.0, s * 10.2], [[[-0.55, 0.25, s], 3.2, 1.6], [[-0.35, -0.4, s], 3.6, 1.7]], cream, 0.45); // cheek fluff
    }
    // snout
    b.add(drop(0.72), { p: [10.6, -2.8, 0], r: [0, 0, -Math.PI / 2], s: [3.3, 4.8, 4.6], c: cream, m: 'fur', ink: 0.5 });
    b.add(SPL, { p: [15.1, -2.0, 0], s: [1.3, 1.05, 1.5], c: deep(ch.mark, 0.3), m: 'plastic', ink: 0.28 });
    b.add(DOT, { p: [15.95, -1.5, 0.5], s: [0.3, 0.3, 0.45], c: WHITE, ch: 'unlit' });
    const mo = [-1, -0.5, 0.0, 0.5, 1].map((u) => new V3(14.2 - Math.abs(u) * 0.2, -4.6 + u * u * 0.5 - 0.4 + (u > 0 ? 0.3 * u : 0), u * 3.0));
    b.add(tubeGeo({ pts: mo, rings: 12, segs: 5, radius: () => 0.34 }), { ch: 'unlit', c: INKC });
    // ears dipped in dark, cream inside; a darker crest runs down the back of the head
    const tip = (x, y) => (y > 13.6 ? ch.mark : y > 13 ? mixHex(ch.mark, ch.body, 0.4) : ch.body);
    both(b, drop(0.78), { p: [-1.6, 11.2, 6.4], dir: [-0.18, 1, 0.42], s: [2.2, 7.2, 4.6], c: tip, m: 'fur', ink: 0.62 });
    both(b, drop(0.75), { p: [-0.5, 10.6, 6.3], dir: [-0.18, 1, 0.42], s: [1.5, 5.0, 3.0], c: cream, m: 'fur' });
    mark(b, H, { yaw: Math.PI, pitch: 0.62, w: 3.2, h: 8.8, shape: 'leaf', c: deep(ch.body, 0.17), out: 0.1, rings: 5, segs: 20 });
    tuft(b, [-1.0, H[1] * 0.9, 0], [[[-0.2, 1, 0.12], 2.9, 1.2], [[-0.8, 0.9, -0.35], 2.6, 1.1], [[-0.8, 0.9, 0.4], 2.2, 1.0]], fur);
    return { H, bake: b, ears: [] };
  },

  mochi(ch) {
    const H = skull(10.6, 9.8, 12.4), b = new Bake(), fur = [deep(ch.body, 0.13), ch.body];
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    mark(b, H, { pitch: -0.34, w: 4.6, h: 2.7, c: ch.belly, out: 0.1 });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.4, pitch: 0.04, w: 2.1, h: 3.1, glow: '#9a6bff', skin: ch.body, flick: true });
      blush(b, H, s, { yaw: 0.88, pitch: -0.22, w: 2.6 });
      browArc(b, H, s, { yaw: 0.4, pitch: 0.55, tilt: 0.0, len: 2.8, arch: 0.7, thick: 0.32 });
      for (const k of [-0.6, 0.6]) b.add(SPT, { p: [8.0, -2.6 + k * 1.5, s * 10.9], r: [k * 0.3 * s, -0.7 * s, 0], s: [0.22, 0.22, 3.2], c: INKC, ch: 'unlit' }); // whiskers
      for (const k of [0, 1]) mark(b, H, { yaw: s * (1.62 + k * 0.08), pitch: 0.12 - k * 0.32, tilt: s * 0.12, w: 3.4 - k * 0.8, h: 0.78, shape: 'leaf', c: ch.mark, out: 0.1 }); // side stripes
    }
    nose(b, H, { pitch: -0.09, s: [0.9, 0.7, 1.15], col: '#ff7fa6', out: 0.1 });
    catMouth(b, H, { pitch: -0.25, width: 0.1 });
    // tabby stripes from the brow, over the crown and down the back
    for (const z of [-1, 0, 1]) {
      mark(b, H, { yaw: z * 0.24, pitch: 0.98, tilt: -z * 0.1, w: 0.75, h: 2.3 - Math.abs(z) * 0.4, shape: 'leaf', c: ch.mark, segs: 14 });
      mark(b, H, { yaw: Math.PI + z * 0.42, pitch: 0.62 - Math.abs(z) * 0.05, tilt: z * 0.12, w: 1.15, h: 4.4 - Math.abs(z) * 1.1, shape: 'leaf', c: ch.mark });
    }
    const tip = (x, y) => (y > 14.2 ? ch.mark : y > 13.4 ? mixHex(ch.mark, ch.body, 0.45) : ch.body);
    both(b, drop(0.78), { p: [-0.6, 10.2, 7.7], dir: [-0.12, 1, 0.58], s: [1.9, 5.6, 4.6], c: tip, m: 'fur', ink: 0.62 });
    both(b, drop(0.75), { p: [0.8, 9.8, 7.5], dir: [-0.12, 1, 0.58], s: [1.3, 4.2, 3.0], c: '#ff9fc0', m: 'fur' });
    return { H, bake: b, ears: [] };
  },

  hoot(ch) {
    const H = skull(10.6, 10.2, 13.0, 0.1), b = new Bake(), fur = [deep(ch.body, 0.18), ch.body], cream = [mixHex(ch.belly, '#e9b98c', 0.4), ch.belly];
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    marks(b, H, { yaw: 0.43, pitch: 0.02, w: 6.4, h: 6.5, c: cream, out: 0.14, puff: 0.7, rings: 4, segs: 22 });
    for (const s of [1, -1]) {
      const spot = { yaw: s * 0.43, pitch: 0.02, out: 0.8 };
      painted(b, H, spot, [[0, 0, 4.5, 4.5, ['#ffb23e', '#ffdb74']], [0, 0, 2.9, 2.9, ['#7a4a3a', EYE]], [0.9, 1.2, 1.1, 1.1, WHITE], [-0.8, -1.1, 0.5, 0.5, WHITE]]);
      lid(b, H, spot, 4.5, 4.5, ch.belly);
      blush(b, H, s, { yaw: 1.0, pitch: -0.26, w: 2.0, h: 1.3 });
      b.add(drop(0.6), { p: surf(H, s * 0.5, 0.56, 0.3).toArray(), r: [-s * 0.6, 0, 0, 'XYZ'], s: [0.8, 1.05, 4.0], c: ch.mark, m: 'fur', ink: 0.3 }); // heavy brow
    }
    b.add(drop(0.7), { p: [H[0] * 0.98 + 0.9, -1.8, 0], r: [0, 0, -Math.PI / 2 - 0.35], s: [1.7, 2.6, 1.9], c: ['#f08c35', '#ffbe5a'], m: 'plastic', ink: 0.38 });
    both(b, drop(0.7), { p: [-1.0, 9.6, 8.8], dir: [-0.25, 1, 0.85], s: [1.7, 4.6, 1.9], c: [ch.body, ch.mark], m: 'fur', ink: 0.5 });
    // rows of round feathers down the back of the head, each row half a step along from the last
    [[0.84, 3, 0.62], [0.5, 4, 0.47], [0.17, 5, 0.41], [-0.16, 6, 0.4]].forEach(([pitch, n, gap], row) => {
      for (let k = 0; k < n; k++) feather(b, H, { yaw: Math.PI + (k - (n - 1) / 2) * gap, pitch, w: 2.5, out: 0.12 + (3 - row) * 0.09, c: mixHex(ch.body, ch.belly, 0.16 + row * 0.08), edge: ch.mark });
    });
    return { H, bake: b, ears: [] };
  },

  bandit(ch) {
    const H = skull(10.8, 9.8, 12.8), b = new Bake(), fur = [deep(ch.body, 0.18), ch.body], pale = ch.belly;
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    mark(b, H, { pitch: -0.2, w: 5.4, h: 4.2, c: pale, out: 0.1, puff: 0.9, rings: 4 });
    for (const s of [1, -1]) {
      mark(b, H, { yaw: s * 0.44, pitch: 0.5, tilt: -s * 0.2, w: 3.6, h: 1.8, c: pale, out: 0.1 }); // pale brow
      mark(b, H, { yaw: s * 0.56, pitch: 0.02, tilt: s * 0.42, w: 6.2, h: 3.5, c: ch.mark, out: 0.2, rings: 4, segs: 22 }); // the mask
      const spot = { yaw: s * 0.4, pitch: 0.1, out: 0.24 };
      painted(b, H, spot, [[0, 0, 2.3, 2.5, WHITE], [s * 0.15, 0, 1.55, 1.75, ['#5f7ad0', EYE]], [0.5, 0.65, 0.6, 0.6, WHITE], [-0.4, -0.8, 0.3, 0.3, WHITE]]);
      lid(b, H, spot, 2.3, 2.5, ch.mark);
      blush(b, H, s, { yaw: 0.98, pitch: -0.36, w: 2.0, h: 1.2 });
      browArc(b, H, s, { yaw: 0.42, pitch: 0.76, tilt: 0.28, len: 3.2, arch: 0.4 });
      tuft(b, [2.6, -3.0, s * 10.6], [[[-0.5, 0.2, s], 2.7, 1.4], [[-0.4, -0.45, s], 2.9, 1.5]], pale, 0.4);
    }
    b.add(SPL, { p: [12.9, -2.2, 0], s: [1.3, 1.0, 1.7], c: INKC, m: 'plastic', ink: 0.28 });
    b.add(DOT, { p: [13.7, -1.75, 0.5], s: [0.3, 0.28, 0.45], c: WHITE, ch: 'unlit' });
    smile(b, H, { width: 0.2, pitch: -0.36, lift: 0.07, skew: 0.04, thick: 0.4 });
    both(b, SPH, { p: [-1.6, 8.5, 8.6], s: [2.0, 3.6, 3.6], c: [ch.body, ch.mark], m: 'fur', ink: 0.55 });
    both(b, SPH, { p: [-0.2, 8.5, 8.5], s: [1.4, 2.4, 2.4], c: pale, m: 'fur' });
    // soft dark streak from the crown to the nape
    mark(b, H, { yaw: Math.PI, pitch: 0.62, w: 3.8, h: 9.4, shape: 'leaf', c: mixHex(ch.mark, ch.body, 0.66), out: 0.1, rings: 5, segs: 20 });
    return { H, bake: b, ears: [] };
  },

  bao(ch) {
    const H = skull(10.8, 10, 12.8, 0.17), b = new Bake(), fur = ['#dccbe2', '#fffaf6'], dark = [deep(ch.mark, 0.2), mixHex(ch.mark, '#8d7aa8', 0.22)];
    b.add(headBall(H), { c: fur, ink: 0.7, m: 'fur' });
    for (const s of [1, -1]) {
      mark(b, H, { yaw: s * 0.44, pitch: 0.02, tilt: s * 0.5, w: 3.1, h: 4.1, c: ch.mark, out: 0.12, puff: 0.5 });
      const spot = { yaw: s * 0.42, pitch: 0.04, out: 0.6 };
      painted(b, H, spot, [[0, 0, 1.6, 1.75, WHITE], [0, -0.2, 1.1, 1.2, ['#7a5a9a', EYE]], [0.35, 0.2, 0.42, 0.42, WHITE], [0, 1.05, 1.75, 0.9, mixHex(ch.mark, '#8d7aa8', 0.25)]]); // the last one is a sleepy lid
      lid(b, H, spot, 1.6, 1.8, ch.mark);
      blush(b, H, s, { yaw: 0.95, pitch: -0.28, w: 2.4 });
    }
    dec(b, SPH, fr(H, 0, -0.2, 0, -0.7), [0, 0, 0], [2.6, 2.4, 3.8], '#fffaf6', { ch: 'lit', m: 'fur' });
    b.add(SPL, { p: surf(H, 0, -0.1, 0.9).toArray(), s: [1.1, 0.9, 1.6], c: ch.mark, m: 'plastic', ink: 0.28 });
    b.add(DOT, { p: surf(H, 0, -0.06, 1.7).toArray(), s: [0.3, 0.26, 0.5], c: WHITE, ch: 'unlit' });
    smile(b, H, { width: 0.16, pitch: -0.34, lift: 0.07 });
    both(b, SPH, { p: [-1.2, 8.8, 8.8], s: [2.6, 3.8, 3.8], c: dark, m: 'fur', ink: 0.55 });
    both(b, SPH, { p: [0.4, 8.7, 8.7], s: [1.6, 2.3, 2.3], c: '#7d6a94', m: 'fur' });
    // a bamboo sprig balanced on the crown
    b.rod([-1.4, 9.2, -0.4], [-2.2, 13.0, -0.2], 0.5, { c: ['#4fa653', '#86d978'], m: 'plastic', ink: 0.28, segs: 6 });
    for (const [d, len] of [[[-0.5, 0.75, 1], 3.6], [[-0.7, 0.9, -1], 3.2], [[-1, 0.35, 0.1], 3.0]]) {
      const n = new V3(...d).normalize();
      b.add(drop(0.85), { p: [-2.1 + n.x * len * 0.8, 12.4 + n.y * len * 0.8, -0.2 + n.z * len * 0.8], q: aimQ(d), s: [0.55, len, 1.25], c: ['#5dbb5a', '#a5e88a'], m: 'plastic', ink: 0.32 });
    }
    return { H, bake: b, ears: [] };
  },

  rumble(ch) {
    const H = skull(10.4, 9.6, 13.0, 0.13), b = new Bake(), skin = [deep(ch.body, 0.16), ch.body], pink = [deep(ch.mark, 0.12), ch.mark];
    b.add(headBall(H), { c: skin, ink: 0.7, m: 'skin' });
    both(b, SPH, { p: [3.0, 8.0, 6.2], s: 3.6, c: skin, m: 'skin', ink: 0.55 });
    for (const s of [1, -1]) {
      const E = [3.6, 3.6, 3.6], spot = { at: [3.0, 8.0, s * 6.2], yaw: s * 0.12, pitch: 0.12 };
      painted(b, E, spot, [[0, 0, 2.2, 2.5, ['#8a5fd0', EYE]], [0.55, 0.75, 0.8, 0.85, WHITE], [-0.6, -0.85, 0.4, 0.4, WHITE]]);
      lid(b, E, spot, 2.2, 2.5, ch.body);
      blush(b, H, s, { yaw: 1.0, pitch: -0.2, w: 2.8, h: 1.8 });
      browArc(b, H, s, { yaw: 0.3, pitch: 1.05, tilt: -0.3, len: 3.0, arch: 0.4 });
      b.add(DOT, { p: [14.0, 0.4, s * 3.4], s: [0.5, 0.75, 0.95], c: deep(ch.mark, 0.5), ch: 'unlit' });
      b.add(drop(0.6), { p: [14.0, -4.6, s * 3.8], s: [0.8, 1.2, 0.9], c: WHITE, m: 'plastic', ink: 0.22 }); // little tusks
    }
    b.add(SPH, { p: [9.4, -2.4, 0], s: [5.0, 5.6, 9.6], c: pink, m: 'skin', ink: 0.62 }); // big muzzle
    const mo = [-1, -0.5, 0, 0.5, 1].map((u) => new V3(13.8 - u * u * 0.9, -4.5 + u * u * 0.4, u * 5.4));
    b.add(tubeGeo({ pts: mo, rings: 12, segs: 5, radius: () => 0.36 }), { ch: 'unlit', c: INKC });
    both(b, SPH, { p: [-2.4, 8.2, 10.4], s: [1.8, 3.0, 3.0], c: skin, m: 'skin', ink: 0.52 });
    both(b, SPH, { p: [-1.4, 8.2, 10.4], s: [1.2, 2.0, 2.0], c: ch.mark, m: 'skin' });
    // a cluster of dapples to one side (never a pair: two spots on the back of a head look like eyes) and a silly tuft of hair
    for (const [yaw, pitch, w] of [[2.5, 0.5, 2.0], [2.2, 0.16, 1.4], [2.75, 0.1, 1.0], [-2.05, 0.3, 1.5]]) mark(b, H, { yaw, pitch, w, h: w * 0.82, c: deep(ch.body, 0.24), m: 'skin', segs: 14 });
    tuft(b, [-2.2, H[1] * 0.92, 0], [[[-0.5, 1, 0.1], 3.0, 0.85], [[-0.9, 0.8, 0.7], 2.4, 0.75], [[-0.9, 0.8, -0.6], 2.6, 0.75]], deep(ch.body, 0.55), 0.3);
    return { H, bake: b, ears: [] };
  },

  shelby(ch) {
    const H = skull(10.4, 9.4, 11.8), b = new Bake(), skin = [deep(ch.body, 0.16), ch.body];
    b.add(headBall(H), { c: skin, ink: 0.7, m: 'skin' });
    b.add(SPH, { p: [9.0, -2.6, 0], s: [3.4, 3.0, 5.4], c: ch.body, m: 'skin' });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.41, pitch: 0.06, w: 2.0, h: 2.8, out: 0.2, glow: '#5fae4a', skin: ch.body });
      browArc(b, H, s, { yaw: 0.41, pitch: 0.5, tilt: -0.2, len: 3.2, arch: 0.25 });
      blush(b, H, s, { yaw: 0.9, pitch: -0.24, w: 2.2, h: 1.4 });
      b.add(DOT, { p: [12.1, -0.9, s * 1.4], s: [0.5, 0.45, 0.5], c: INKC, ch: 'unlit' });
      mark(b, H, { yaw: s * 0.7, pitch: 0.9, w: 1.5, h: 1.5, shape: 'hex', c: ch.mark, m: 'skin', segs: 12 });
      mark(b, H, { yaw: s * 2.62, pitch: 0.48, w: 1.7, h: 1.7, shape: 'hex', c: ch.mark, m: 'skin', segs: 12 });
      mark(b, H, { yaw: s * 2.15, pitch: 0.16, w: 1.2, h: 1.2, shape: 'hex', c: ch.mark, m: 'skin', segs: 12 });
    }
    mark(b, H, { yaw: Math.PI, pitch: 0.82, w: 2.2, h: 2.2, shape: 'hex', c: ch.mark, m: 'skin', segs: 12 });
    smile(b, H, { width: 0.18, pitch: -0.42, lift: 0.07 });
    return { H, bake: b, ears: [] };
  },
};

// ------------------------------------------------------------------ bodies
const TORSO = {
  ribbit: [6.2, 7.8, 7.2], pip: [6.8, 8.6, 7.6], clover: [6.4, 8.0, 7.2], ziggy: [6.4, 8.0, 7.2], mochi: [6.2, 8.0, 7.0],
  hoot: [6.6, 8.4, 7.4], bandit: [6.6, 8.2, 7.4], bao: [7.0, 8.4, 7.8], rumble: [7.4, 8.6, 8.5], shelby: [6.4, 8.0, 7.2],
};
const FURRY = { ribbit: 'skin', rumble: 'skin', shelby: 'skin' };
const ARM_COLOR = (ch) => (ch.id === 'bao' ? ch.mark : ch.body);
const PAWS = { ziggy: 'mark', bandit: 'mark', clover: 'belly' }; // racers with mittens of another colour

function torsoBake(ch) {
  const T = TORSO[ch.id] || [6.6, 8.2, 7.4], b = new Bake(), m = FURRY[ch.id] || 'fur', at = [0, 7.5, 0];
  // darker low down, where the body sits in the cockpit
  const pale = ch.id === 'bao' ? '#fffaf6' : ch.body;
  b.add(SPH, { p: at, s: T, c: [deep(mixHex(pale, '#c9a6d8', ch.id === 'bao' || ch.id === 'clover' ? 0.4 : 0), 0.26), pale], m, ink: 0.7 });
  if (ch.belly.toLowerCase() !== ch.body.toLowerCase()) mark(b, T, { at, pitch: -0.05, w: T[2] * 0.72, h: T[1] * 0.72, c: ch.belly, m, out: 0.12, puff: 0.4, rings: 4 });
  // knitted scarf: a soft roll with a paler edge and a knot behind the shoulder
  const loop = (y, k) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return new V3(0.6 + Math.cos(a) * 5.8 * k, y, Math.sin(a) * 6.5 * k); });
  b.add(tubeGeo({ pts: loop(13.4, 1), rings: 22, segs: 8, radius: () => 1.75, closed: true }), { c: [deep(ch.accent, 0.22), ch.accent], m: 'cloth', ink: 0.5 });
  b.add(tubeGeo({ pts: loop(12.2, 1.12), rings: 22, segs: 6, radius: () => 1.0, closed: true }), { c: mixHex(ch.accent, '#ffffff', 0.5), m: 'cloth', ink: 0.4 });
  b.add(SPH, { p: [-4.4, 12.9, 4.6], s: [2.0, 2.1, 2.1], c: [deep(ch.accent, 0.2), ch.accent], m: 'cloth', ink: 0.42 });
  if (ch.id === 'mochi') { // bell
    b.add(SPH, { p: [6.9, 11.6, 0], s: 1.75, c: ['#f0a23c', '#ffe36e'], m: 'metal', ink: 0.33 });
    b.add(DOT, { p: [8.3, 11.2, 0], s: [0.4, 0.4, 0.4], c: INKC, ch: 'unlit' });
  }
  if (ch.id === 'bao') { // dark shoulders run right round a panda
    const band = [-1, -0.5, 0, 0.5, 1].map((u) => surf(T, Math.PI + u * 1.5, 0.42, -0.9, at));
    b.add(tubeGeo({ pts: band, rings: 16, segs: 8, radius: () => 1.5 }), { c: ch.mark, m });
  }
  if (ch.id === 'hoot') [[0.3, 4], [-0.1, 5]].forEach(([pitch, n], row) => { for (let k = 0; k < n; k++) feather(b, T, { at, yaw: Math.PI + (k - (n - 1) / 2) * 0.6, pitch, w: 2.2, out: 0.2 - row * 0.09, c: mixHex(ch.body, ch.belly, 0.2), edge: ch.mark }); });
  if (ch.id === 'ribbit') for (const s of [1, -1]) mark(b, T, { at, yaw: Math.PI + s * 0.45, pitch: 0.12, w: 1.5, h: 1.2, c: ch.mark, m, segs: 14 });
  if (ch.id === 'shelby') shell(b, ch);
  return b;
}
/** Shelby's shell: a dome with raised, polished hexagon plates and a cream rim. */
function shell(b, ch) {
  const C = [-4.6, 9.8, 0], S = [7.8, 10.6, 12.6];
  b.add(HEAD_BALL, { p: C, s: S, c: (x, y) => (y < 3.6 ? ch.belly : deep(ch.mark, 0.2)), m: 'skin', ink: 0.72 });
  const rim = Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * Math.PI * 2; return new V3(C[0] + Math.cos(a) * 6.8, 3.6, Math.sin(a) * 10.4); });
  b.add(tubeGeo({ pts: rim, rings: 22, segs: 6, radius: () => 1.3, closed: true }), { c: ch.belly, m: 'skin', ink: 0.38 });
  const plate = (yaw, pitch, w) => mark(b, S, { at: C, yaw, pitch, w, h: w, shape: 'hex', out: 0.1, puff: 0.55, c: '#ffcf93', m: 'plastic', segs: 24, rings: 3 });
  plate(Math.PI, 0.52, 3.9);
  for (const s of [1, -1]) { plate(Math.PI + s * 0.8, 0.3, 3.6); plate(Math.PI + s * 0.44, -0.17, 3.2); plate(Math.PI + s * 1.3, 0.72, 2.8); plate(Math.PI + s * 1.22, -0.2, 2.9); }
  plate(Math.PI, 1.1, 3.0);
}

// ------------------------------------------------------------------ tails (pivot sits on the lower back)
const TAIL_PIVOT = { shelby: [-11, 3.0, 0] };
function tailBake(ch) {
  const b = new Bake(), add = (g, o) => b.add(g, { m: 'fur', ...o });
  // zigzag fur edge between two colours along a tail
  const split = (at, a, c, jag = 0.05) => (t, ang) => (t > at + jag * Math.sin(ang * 4) ? a : c);
  switch (ch.id) {
    case 'pip': add(tubeGeo({ pts: [new V3(0, 0, 0), new V3(-4, 0.4, 0), new V3(-8, 2.4, 0)], rings: 8, segs: 10, radius: (t) => 2.2 - 1.4 * t }), { c: ch.body, ink: 0.48 }); break;
    case 'clover': case 'bao': { // cotton ball
      const r = ch.id === 'bao' ? 3.4 : 4.3, c = ch.id === 'bao' ? ['#d9cde6', '#ffffff'] : ['#f6ccd8', '#ffffff'];
      add(SPH, { p: [-3.4, 1.4, 0], s: r, c, ink: 0.55 });
      for (const [x, y, z] of [[-0.6, 0.75, 0.3], [-0.85, -0.1, -0.55], [-0.8, 0.05, 0.6], [-0.2, 0.75, -0.6]]) add(SPH, { p: [-3.4 + x * r * 0.75, 1.4 + y * r * 0.75, z * r * 0.75], s: r * 0.5, c, ink: 0.45 });
      break;
    }
    case 'ziggy':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-5, 0.6, -2), new V3(-9.6, 3.2, -6), new V3(-11.6, 9.6, -9.4), new V3(-10.6, 14, -9.8)], rings: 20, segs: 14,
        radius: (t) => 1.7 + 4.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.03)), 0.9), color: split(0.68, ch.belly, ch.body, 0.045),
      }), { ink: 0.65 });
      break;
    case 'bandit':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-5, 0.6, -2), new V3(-9.6, 3.0, -6), new V3(-11.6, 9.0, -9.4), new V3(-10.6, 13.4, -9.8)], rings: 26, segs: 14,
        radius: (t) => 2.0 + 3.3 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.8),
        color: (t, a) => (t > 0.9 || Math.floor(t * 7 + 0.12 * Math.sin(a * 4)) % 2 ? ch.mark : ch.body),
      }), { ink: 0.65 });
      break;
    case 'mochi':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-5, 0.5, -1), new V3(-9.5, 2.6, -4), new V3(-11.4, 7.4, -7.6), new V3(-10.4, 12.4, -7), new V3(-9.8, 13.8, -3.6)], rings: 26, segs: 10,
        radius: (t) => 1.7 + 0.5 * t, color: (t) => (t > 0.8 || (t > 0.3 && Math.floor(t * 12) % 3 === 0) ? ch.mark : ch.body),
      }), { ink: 0.52 });
      break;
    case 'hoot':
      for (const k of [-2, -1, 0, 1, 2]) add(drop(0.55), { p: [-3.6 + Math.abs(k) * 0.35, 1.0 - Math.abs(k) * 0.15, k * 1.6], r: [0, k * 0.26, Math.PI / 2], s: [0.8, 4.4, 1.6], c: (x) => (x < -6.4 ? ch.belly : k % 2 ? ch.body : ch.mark), ink: 0.36 });
      break;
    case 'rumble':
      add(tubeGeo({ pts: [new V3(0, 0, 0), new V3(-3, 1.4, 0.4), new V3(-4.6, 4.0, 0)], rings: 7, segs: 8, radius: (t) => 1.3 - 0.5 * t }), { c: ch.body, m: 'skin', ink: 0.42 });
      add(SPH, { p: [-4.8, 5.0, 0], s: [1.5, 1.7, 1.5], c: ch.mark, ink: 0.38 });
      break;
    case 'shelby': add(drop(0.7), { p: [-2.2, 0, 0], r: [0, 0, Math.PI / 2], s: [1.4, 3.4, 2.0], c: ch.body, m: 'skin', ink: 0.45 }); break;
    default: return null;
  }
  return b;
}

/** Two knitted scarf ends blowing back from the knot, with a pale stripe and a fringe. */
function scarfTailBake(ch) {
  const b = new Bake(), pale = mixHex(ch.accent, '#ffffff', 0.62), dark = deep(ch.accent, 0.16);
  const strip = (len, w, z, droop, yaw) => {
    const rings = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10, x = -t * len, y = Math.sin(t * 5.2) * 0.8 - droop * t * t, zc = z + Math.sin(t * 4) * 0.7 + yaw * t, hw = w * (0.62 + 0.38 * Math.min(1, t * 2.4));
      return Array.from({ length: 8 }, (_, j) => { const [c, s] = squircle((j / 8) * Math.PI * 2, 2.6); return new V3(x, y + s * 0.55 + c * 0.35 * Math.sin(t * 6), zc + c * hw); });
    });
    const end = (r) => r.reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / r.length);
    b.add(skinRings(rings, { poles: [end(rings[0]), end(rings[10])], color: (i) => (i === 6 || i === 8 ? pale : i > 9 ? dark : ch.accent) }), { m: 'cloth', ink: 0.4 });
    const e = end(rings[10]);
    for (const k of [-0.75, -0.25, 0.25, 0.75]) b.add(SPT, { p: [e.x - 0.9, e.y, e.z + k * w], s: [1.3, 0.42, 0.42], c: pale, m: 'cloth' });
  };
  strip(12.5, 2.5, 0, 1.2, 0.8);
  strip(8.6, 2.1, -1.4, 3.6, -1.6);
  return b;
}

const cache = new Map();
export function charAssets(id) {
  if (cache.has(id)) return cache.get(id);
  const ch = byId(CHARACTERS, id);
  const head = HEADS[ch.id](ch);
  const a = {
    ch, H: head.H,
    lids: head.bake.lids.finish(),
    head: head.bake.finish(),
    ears: head.ears.map((e) => ({ geo: e.bake.finish(), pos: e.pos })),
    torso: torsoBake(ch).finish(),
    tail: (() => { const t = tailBake(ch); return t && t.finish(); })(),
    scarf: scarfTailBake(ch).finish(),
    hands: {},
  };
  cache.set(id, a);
  return a;
}

// ------------------------------------------------------------------ arms: one continuous bent limb to a mitten
const N_MAIN = 10, SEGS = 10, N_TOT = N_MAIN + 8, UPPER = 6.4;
const pawColor = (ch) => (PAWS[ch.id] ? ch[PAWS[ch.id]] : ARM_COLOR(ch));
function handGeo(color, m, side) {
  const b = new Bake();
  b.add(SPH, { s: [2.9, 2.8, 2.8], c: [deep(color, 0.14), color], m, ink: 0.46 });
  b.add(SPH, { p: [0.6, 1.9, -side * 1.1], s: [1.2, 1.5, 1.05], c: color, m, ink: 0.36 });
  return b.finish();
}

export function makeArm(ch, side) {
  const geo = new THREE.BufferGeometry();
  const n = N_TOT * SEGS;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const m = FURRY[ch.id] || 'fur', arm = new THREE.Color(ARM_COLOR(ch)), paw = new THREE.Color(pawColor(ch)), line = arm.clone().multiplyScalar(0.16).lerp(new THREE.Color(INK_COLOR), 0.55);
  const fill = (size, fn) => { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) fn(i).toArray(a, i * size); return new THREE.BufferAttribute(a, size); };
  geo.setAttribute('color', fill(3, (i) => (i / SEGS > N_TOT - 8 ? paw : arm))); // the sleeve ends where the mitten starts
  geo.setAttribute('surf', new THREE.BufferAttribute(Uint8Array.from({ length: n * 4 }, (_, i) => Math.round(SURF[m][i % 4] * 255)), 4, true)); // same layout as Bake, so the two can be merged
  geo.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n).fill(0.5), 1));
  geo.setIndex(ringIndices(N_TOT, SEGS, false));
  const outline = new THREE.BufferGeometry(); // shares the moving points, with its own line colour
  for (const k of ['position', 'normal', 'ink']) outline.setAttribute(k, geo.attributes[k]);
  outline.setAttribute('color', fill(3, () => line)); outline.setIndex(geo.index);
  const grp = new THREE.Group();
  const m1 = new THREE.Mesh(geo, LIT), m2 = new THREE.Mesh(outline, INK_MAT);
  m1.frustumCulled = m2.frustumCulled = false;
  m1.receiveShadow = true;
  m2.userData.isInk = true;
  grp.add(m1, m2);
  const a = charAssets(ch.id);
  const key = side;
  const hg = a.hands[key] || (a.hands[key] = handGeo(pawColor(ch), m, side));
  const hand = bakedGroup(hg, SKIN0);
  grp.add(hand);
  return { group: grp, geo, hand, side, last: null, S: new V3(1.0, 11.8, side * 5.2), H: new V3(), E: new V3() };
}

const _d = new V3(), _mid = new V3(), _pole = new V3(), _C = new V3();
const CEN = new Float64Array(N_TOT * 3), RAD = new Float64Array(N_TOT);
const COS = Float64Array.from({ length: SEGS }, (_, j) => Math.cos((j / SEGS) * Math.PI * 2)), SIN = Float64Array.from({ length: SEGS }, (_, j) => Math.sin((j / SEGS) * Math.PI * 2));
const CAPS = [[1, 0], [Math.sqrt(1 - 0.93 ** 2), 0.93], [Math.sqrt(1 - 0.72 ** 2), 0.72], [Math.sqrt(1 - 0.38 ** 2), 0.38]]; // tip first: how far out, how wide
for (let i = 0; i < N_MAIN; i++) { const t = i / (N_MAIN - 1); RAD[i + 4] = 2.95 - 0.95 * t + 0.25 * Math.sin(Math.PI * t); }
CAPS.forEach(([, w], n) => { RAD[n] = RAD[4] * w; RAD[N_TOT - 1 - n] = RAD[N_TOT - 5] * w; });
/** Round off the end at offset `e` (its neighbour is at `q`) into the four rings of `at`, tip first. */
function endCap(e, q, at) {
  const x = CEN[e] - CEN[q], y = CEN[e + 1] - CEN[q + 1], z = CEN[e + 2] - CEN[q + 2];
  const l = RAD[e / 3] / (Math.sqrt(x * x + y * y + z * z) || 1);
  for (let n = 0; n < 4; n++) { const k = CAPS[n][0] * l, o = at[n]; CEN[o] = CEN[e] + x * k; CEN[o + 1] = CEN[e + 1] + y * k; CEN[o + 2] = CEN[e + 2] + z * k; }
}
/** computeVertexNormals on plain arrays: the same sums, without a Vector3 per corner. */
function smoothNormals(p, n, idx) {
  n.fill(0);
  for (let i = 0; i < idx.length; i += 3) {
    const a = idx[i] * 3, b = idx[i + 1] * 3, c = idx[i + 2] * 3;
    const ux = p[c] - p[b], uy = p[c + 1] - p[b + 1], uz = p[c + 2] - p[b + 2], vx = p[a] - p[b], vy = p[a + 1] - p[b + 1], vz = p[a + 2] - p[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    n[a] += x; n[a + 1] += y; n[a + 2] += z; n[b] += x; n[b + 1] += y; n[b + 2] += z; n[c] += x; n[c + 1] += y; n[c + 2] += z;
  }
  for (let i = 0; i < n.length; i += 3) { const l = 1 / (Math.sqrt(n[i] * n[i] + n[i + 1] * n[i + 1] + n[i + 2] * n[i + 2]) || 1); n[i] *= l; n[i + 1] *= l; n[i + 2] *= l; }
}
/** Pose the arm so the shoulder reaches the hand target with a natural elbow bend. */
export function poseArm(arm, target) {
  const S = arm.S, H = arm.H.copy(target);
  _d.subVectors(H, S);
  let len = _d.length();
  const max = UPPER * 2 * 0.985;
  if (len > max) { H.copy(S).addScaledVector(_d, max / len); len = max; }
  _d.divideScalar(len || 1);
  _mid.addVectors(S, H).multiplyScalar(0.5);
  const hh = Math.sqrt(Math.max(UPPER * UPPER - (len / 2) ** 2, 0.01));
  _pole.set(-0.3, -1, arm.side * 0.75);
  _pole.addScaledVector(_d, -_pole.dot(_d)).normalize();
  const E = arm.E.copy(_mid).addScaledVector(_pole, hh);
  _C.copy(E).multiplyScalar(2).addScaledVector(S, -0.5).addScaledVector(H, -0.5);
  // the ring centres (three floats each) and radii, with the rounded ends of capRings
  for (let i = 0; i < N_MAIN; i++) {
    const t = i / (N_MAIN - 1), u = 1 - t, a = u * u, b = 2 * u * t, c = t * t, o = (i + 4) * 3;
    CEN[o] = a * S.x + b * _C.x + c * H.x; CEN[o + 1] = a * S.y + b * _C.y + c * H.y; CEN[o + 2] = a * S.z + b * _C.z + c * H.z;
  }
  endCap(12, 15, [0, 3, 6, 9]); endCap((N_MAIN + 3) * 3, (N_MAIN + 2) * 3, [(N_TOT - 1) * 3, (N_TOT - 2) * 3, (N_TOT - 3) * 3, (N_TOT - 4) * 3]);
  const g = arm.geo, P = g.attributes.position, p = P.array;
  for (let i = 0, k = 0; i < N_TOT; i++) {
    const a = Math.max(0, i - 1) * 3, b = Math.min(N_TOT - 1, i + 1) * 3, o = i * 3, r = RAD[i];
    let x = CEN[b] - CEN[a], y = CEN[b + 1] - CEN[a + 1], z = CEN[b + 2] - CEN[a + 2];
    let l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l;
    l = 1 / (Math.sqrt(x * x + y * y) || 1); // across the arm: (nx, ny, 0), and square to both
    const nx = y * l, ny = -x * l, bx = -z * ny, by = z * nx, bz = x * ny - y * nx;
    for (let j = 0; j < SEGS; j++) {
      const c = COS[j] * r, s = SIN[j] * r;
      p[k++] = CEN[o] + nx * c + bx * s; p[k++] = CEN[o + 1] + ny * c + by * s; p[k++] = CEN[o + 2] + bz * s;
    }
  }
  P.needsUpdate = true;
  smoothNormals(p, g.attributes.normal.array, g.index.array);
  g.attributes.normal.needsUpdate = true;
  arm.hand.position.copy(H);
}

// ------------------------------------------------------------------ the driver
export function makeDriver(characterId) {
  const a = charAssets(characterId), ch = a.ch;
  const group = new THREE.Group();
  const torso = bakedGroup(a.torso, SKIN0);
  group.add(torso);
  const head = new THREE.Group();
  head.position.set(...HEAD_C);
  head.add(bakedGroup(a.head, SKIN0));
  const lids = bakedGroup(a.lids, SKIN0);
  lids.visible = false;
  head.add(lids);
  const ears = [];
  for (const e of a.ears) {
    const pivot = new THREE.Group();
    pivot.position.set(e.pos[0], e.pos[1], e.pos[2]);
    pivot.add(bakedGroup(e.geo, SKIN0));
    head.add(pivot);
    ears.push({ pivot, side: 1 });
    // mirrored second ear
    const p2 = new THREE.Group();
    p2.position.set(e.pos[0], e.pos[1], -e.pos[2]);
    const m = bakedGroup(e.geo, SKIN0);
    p2.add(m);
    head.add(p2);
    ears.push({ pivot: p2, side: -1 });
  }
  group.add(head);
  let tail = null;
  if (a.tail) {
    tail = new THREE.Group();
    const tp = TAIL_PIVOT[ch.id] || [-6.3, 6.0, 0];
    tail.position.set(...tp);
    tail.add(bakedGroup(a.tail, SKIN0));
    group.add(tail);
  }
  const scarfTail = new THREE.Group();
  scarfTail.position.set(-5.4, 12.9, 4.6);
  scarfTail.add(bakedGroup(a.scarf, SKIN0));
  group.add(scarfTail);
  const arms = [makeArm(ch, 1), makeArm(ch, -1)];
  for (const arm of arms) group.add(arm.group);
  return { group, head, lids, torso, tail, scarfTail, ears, arms, ch };
}
