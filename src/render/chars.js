// The ten racers: chibi drivers built from smooth shapes, baked into a few merged meshes each.
// Driver frame: origin at the hip on the seat, +X forward (the way the kart faces), +Y up, Z sideways.
import * as THREE from 'three';
import { CHARACTERS, SKINS, byId } from '../shared/data.js';
import { Bake, bakedGroup, tubeGeo, smoothGeo, capRings, layoutRings, ringIndices, LIT, INK_MAT } from './toon.js';

const V3 = THREE.Vector3;
export const SPH = new THREE.SphereGeometry(1, 20, 14);
export const SPL = new THREE.SphereGeometry(1, 9, 6);
export const SPM = new THREE.SphereGeometry(1, 12, 9);
export const SPT = new THREE.SphereGeometry(1, 7, 5);
// big shapes get the full sphere; small ones are swapped for cheaper spheres automatically
SPH.userData.lods = [[1.7, SPT], [4.2, SPM]];
SPL.userData.lods = [[1.2, SPT]];
const dropCache = new Map();
/** Teardrop: round at -Y, soft point at +Y. `k` is how much it narrows toward the tip. */
export function drop(k = 0.8) {
  if (dropCache.has(k)) return dropCache.get(k);
  const g = SPH.clone();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) + 1) / 2, s = 1 - k * t * t * (0.5 + 0.5 * t);
    p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s);
  }
  const sg = smoothGeo(g);
  dropCache.set(k, sg);
  return sg;
}

const EYE = '#33203f', INKC = '#3d2a4d', BLUSH = '#ff9fbd', WHITE = '#ffffff';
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

// ---- spots on an ellipsoid (the head): position + a frame whose +X is the surface normal
function fr(H, yaw, pitch, tilt = 0, out = 0, c = [0, 0, 0]) {
  const cp = Math.cos(pitch);
  const d = [cp * Math.cos(yaw), Math.sin(pitch), cp * Math.sin(yaw)];
  const p = [c[0] + d[0] * (H[0] + out), c[1] + d[1] * (H[1] + out), c[2] + d[2] * (H[2] + out)];
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(tilt, -yaw, pitch, 'YZX'));
  return { p, q };
}
function surf(H, yaw, pitch, out = 0, c = [0, 0, 0]) { const f = fr(H, yaw, pitch, 0, out, c); return new V3(...f.p); }
function dec(b, g, f, off, s, c, o = {}) {
  const v = new V3(off[0], off[1], off[2]).applyQuaternion(f.q).add(new V3(...f.p));
  b.add(g, { p: [v.x, v.y, v.z], q: f.q, s, c, ch: o.ch || 'unlit', ink: o.ink || 0 });
}

function eye(b, H, s, o = {}) {
  const { yaw = 0.42, pitch = 0.05, w = 2.4, h = 3.1, col = EYE, c = [0, 0, 0], t = 1.0, tilt = 0, out = 0 } = o;
  const f = fr(H, s * yaw, pitch, s * tilt, out, c);
  dec(b, SPL, f, [0, 0, 0], [t, h, w], col);
  dec(b, SPL, f, [t * 0.75, h * 0.34, w * 0.3], [0.45, w * 0.36, w * 0.36], WHITE);
  dec(b, SPL, f, [t * 0.75, -h * 0.34, -w * 0.34], [0.4, w * 0.17, w * 0.17], WHITE);
}
function browArc(b, H, s, o = {}) {
  const { yaw = 0.45, pitch = 0.5, tilt = 0, len = 3.4, thick = 0.42, arch = 0.5, c = [0, 0, 0], col = INKC } = o;
  const f = fr(H, s * yaw, pitch, -s * tilt, 0.15, c);
  const pts = [[0, 0, -len / 2], [0, arch, 0], [0, 0, len / 2]].map((q) => new V3(...q).applyQuaternion(f.q).add(new V3(...f.p)));
  b.add(tubeGeo({ pts, rings: 10, segs: 6, radius: () => thick }), { ch: 'unlit', c: col });
}
function blush(b, H, s, o = {}) {
  const { yaw = 0.95, pitch = -0.16, w = 2.6, h = 1.6, c = [0, 0, 0] } = o;
  dec(b, SPL, fr(H, s * yaw, pitch, 0, 0, c), [0, 0, 0], [0.45, h, w], BLUSH);
}
function smile(b, H, o = {}) {
  const { yaw = 0, width = 0.22, pitch = -0.3, lift = 0.08, c = [0, 0, 0], thick = 0.38, col = INKC, skew = 0 } = o;
  const pts = [-1, -0.5, 0, 0.5, 1].map((u) => surf(H, yaw + u * width, pitch + lift * u * u + skew * u, 0.1, c));
  b.add(tubeGeo({ pts, rings: 14, segs: 6, radius: () => thick }), { ch: 'unlit', c: col });
}
function catMouth(b, H, o = {}) {
  const { pitch = -0.26, width = 0.1 } = o;
  for (const s of [-1, 1]) smile(b, H, { yaw: s * width, width: width * 0.95, pitch, lift: 0.06, thick: 0.34 });
}
function nose(b, H, o) {
  const { yaw = 0, pitch = -0.1, s = [1, 0.8, 1.3], col = INKC, out = 0 } = o;
  const f = fr(H, yaw, pitch, 0, out);
  dec(b, SPL, f, [0, 0, 0], s, col, { ch: 'lit', ink: 0.25 });
  dec(b, SPL, f, [s[0] * 0.7, s[1] * 0.35, s[2] * 0.3], [0.3, 0.3, 0.45], WHITE);
}

// ------------------------------------------------------------------ heads
// Each returns { H, bake, ears: [{ bake, pos, side }] }.
const HEADS = {
  ribbit(ch) {
    const H = [10.4, 8.8, 12.4], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    both(b, SPH, { p: [2.2, 7.0, 6.3], s: 4.7, c: ch.body, ink: 0.65 });
    for (const s of [1, -1]) {
      const c = [2.2, 7.0, s * 6.3], f = fr([4.7, 4.7, 4.7], s * 0.14, 0.1, 0, 0, c);
      dec(b, SPL, f, [0, 0, 0], [1.1, 3.5, 3.5], WHITE);
      dec(b, SPL, f, [0.7, -0.2, 0], [0.8, 2.3, 2.2], EYE);
      dec(b, SPL, f, [1.3, 0.9, 0.7], [0.4, 0.95, 0.95], WHITE);
      dec(b, SPL, f, [1.2, -0.9, -0.6], [0.35, 0.45, 0.45], WHITE);
      const nf = fr(H, s * 0.1, 0.05, 0, 0.05);
      dec(b, SPL, nf, [0, 0, 0], [0.5, 0.45, 0.7], INKC);
      blush(b, H, s, { yaw: 0.98, pitch: -0.28, w: 2.8, h: 1.8 });
      dec(b, SPL, fr(H, s * 0.62, 0.95), [0, 0, 0], [0.5, 1.4, 1.4], ch.mark, { ch: 'lit' });
    }
    dec(b, SPL, fr(H, Math.PI, 0.7), [0, 0, 0], [0.5, 1.6, 1.8], ch.mark, { ch: 'lit' });
    b.add(SPH, { p: [3.4, -4.3, 0], s: [6.2, 2.1, 7.4], c: ch.belly, ink: 0 });
    smile(b, H, { width: 0.5, pitch: -0.3, lift: 0.1, thick: 0.4 });
    return { H, bake: b, ears: [] };
  },

  pip(ch) {
    const H = [10.8, 10.4, 11.6], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) dec(b, SPH, fr(H, s * 0.36, -0.02, 0, -0.9), [0, 0, 0], [2.0, 6.8, 5.9], ch.belly, { ch: 'lit' });
    dec(b, SPH, fr(H, 0, -0.5, 0, -0.9), [0, 0, 0], [2.0, 3.6, 6.8], ch.belly, { ch: 'lit' });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.37, pitch: 0.06, w: 2.1, h: 2.9, t: 1.0, out: 1.1 });
      blush(b, H, s, { yaw: 0.8, pitch: -0.18, w: 2.0, h: 1.4 });
      browArc(b, H, s, { yaw: 0.37, pitch: 0.62, tilt: 0.25, len: 3.0, arch: 0.3 });
    }
    // beak
    b.add(drop(0.7), { p: [H[0] * 0.98 + 1.0, -1.6, 0], r: [0, 0, -Math.PI / 2], s: [1.6, 3.2, 3.0], c: ch.mark, ink: 0.4 });
    b.add(drop(0.7), { p: [H[0] * 0.98 + 0.4, -3.2, 0], r: [0, 0, -Math.PI / 2], s: [1.0, 2.2, 2.3], c: '#f29b4a', ink: 0.35 });
    // tuft
    for (const [z, rx] of [[-1.5, -0.45], [0, 0], [1.5, 0.45]]) {
      b.add(drop(0.7), { p: [-1.5, H[1] * 0.95 + 1.4, z], dir: [-0.35, 1, rx * 1.2], s: [0.9, 3.0, 0.9], c: ch.body, ink: 0.35 });
    }
    return { H, bake: b, ears: [] };
  },

  clover(ch) {
    const H = [10.8, 10, 12.2], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.4, pitch: 0.03, w: 2.2, h: 3.2 });
      blush(b, H, s, { yaw: 0.88, pitch: -0.2 });
      browArc(b, H, s, { yaw: 0.4, pitch: 0.55, tilt: 0.02, len: 2.8, arch: 0.7, thick: 0.34 });
    }
    nose(b, H, { pitch: -0.1, s: [0.9, 0.75, 1.2], col: '#ff8fb5', out: 0.1 });
    catMouth(b, H, { pitch: -0.27, width: 0.08 });
    // little buck teeth
    both(b, SPL, { p: [surf(H, 0, -0.34, 0.2).x, surf(H, 0, -0.34).y - 0.2, 0.55], s: [0.5, 1.15, 0.6], c: WHITE, ch: 'unlit' });
    // cheek fluff tuft between the ears
    b.add(SPH, { p: [-0.8, H[1] * 0.92, 0], s: [2.6, 1.6, 2.6], c: ch.body, ink: 0.4 });
    const ear = new Bake();
    ear.add(drop(0.62), { p: [0, 9.2, 0], s: [2.7, 9.8, 2.2], c: ch.body, ink: 0.7 });
    ear.add(drop(0.6), { p: [1.0, 9.0, 0], s: [1.5, 7.4, 1.0], c: ch.mark, ink: 0 });
    return { H, bake: b, ears: [{ bake: ear, pos: [-1.4, 7.4, 4.9] }] };
  },

  ziggy(ch) {
    const H = [11, 9.8, 12.6], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) {
      dec(b, SPH, fr(H, s * 0.5, -0.32, 0, -0.5), [0, 0, 0], [2.0, 4.4, 5.2], ch.belly, { ch: 'lit' });
      eye(b, H, s, { yaw: 0.42, pitch: 0.1, w: 2.1, h: 3.0, tilt: -0.12 });
      blush(b, H, s, { yaw: 0.92, pitch: -0.18 });
      browArc(b, H, s, { yaw: 0.42, pitch: 0.55, tilt: 0.3, len: 3.0, arch: 0.35 });
    }
    // cheek fluff
    both(b, drop(0.8), { p: [3.8, -3.2, 10.0], dir: [-0.3, -0.2, 1], s: [2.0, 4.6, 2.6], c: ch.belly, ink: 0.5 });
    // snout
    b.add(drop(0.72), { p: [10.6, -2.8, 0], r: [0, 0, -Math.PI / 2], s: [3.3, 4.8, 4.6], c: ch.belly, ink: 0.55 });
    b.add(SPL, { p: [15.1, -2.0, 0], s: [1.3, 1.05, 1.5], c: ch.mark, ch: 'lit', ink: 0.3 });
    b.add(SPL, { p: [15.5, -1.5, 0.5], s: [0.3, 0.35, 0.5], c: WHITE, ch: 'unlit' });
    const mo = [-1, -0.5, 0.0, 0.5, 1].map((u) => new V3(14.2 - Math.abs(u) * 0.2, -4.6 + u * u * 0.5 - 0.4 + (u > 0 ? 0.3 * u : 0), u * 3.0));
    b.add(tubeGeo({ pts: mo, rings: 12, segs: 6, radius: () => 0.34 }), { ch: 'unlit', c: INKC });
    // ears with dark tips and cream inside
    const tip = (x, y) => (y > 15.4 ? ch.mark : ch.body);
    both(b, drop(0.78), { p: [-1.6, 11.2, 6.4], dir: [-0.18, 1, 0.42], s: [2.2, 7.2, 4.6], c: tip, ink: 0.65 });
    both(b, drop(0.75), { p: [-0.5, 10.6, 6.3], dir: [-0.18, 1, 0.42], s: [1.5, 5.0, 3.0], c: ch.belly, ink: 0 });
    return { H, bake: b, ears: [] };
  },

  mochi(ch) {
    const H = [10.6, 9.8, 12.4], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.4, pitch: 0.04, w: 2.1, h: 3.1 });
      blush(b, H, s, { yaw: 0.88, pitch: -0.22, w: 2.6 });
      browArc(b, H, s, { yaw: 0.4, pitch: 0.55, tilt: 0.0, len: 2.8, arch: 0.7, thick: 0.34 });
      // whiskers
      for (const k of [-1, 0, 1]) {
        b.add(SPT, { p: [8.6, -2.6 + k * 1.1, s * 10.6], r: [k * 0.18 * s, -0.45 * s, k * 0.12], s: [0.2, 0.2, 5.0], c: INKC, ch: 'unlit' });
      }
    }
    nose(b, H, { pitch: -0.09, s: [0.9, 0.7, 1.15], col: '#ff7fa6', out: 0.1 });
    catMouth(b, H, { pitch: -0.25, width: 0.1 });
    for (const z of [-2.2, 0, 2.2]) dec(b, SPL, fr(H, z * 0.07, 0.98), [0, 0, 0], [0.5, 1.9, 0.6], ch.mark, { ch: 'lit' });
    both(b, drop(0.78), { p: [-0.6, 10.2, 7.7], dir: [-0.12, 1, 0.58], s: [1.9, 5.6, 4.6], c: ch.body, ink: 0.65 });
    both(b, drop(0.75), { p: [0.8, 9.8, 7.5], dir: [-0.12, 1, 0.58], s: [1.3, 4.2, 3.0], c: ch.mark, ink: 0 });
    return { H, bake: b, ears: [] };
  },

  hoot(ch) {
    const H = [10.6, 10.2, 13.0], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) dec(b, SPH, fr(H, s * 0.43, 0.02, 0, -0.6), [0, 0, 0], [1.6, 6.8, 6.6], ch.belly, { ch: 'lit' });
    for (const s of [1, -1]) {
      const f = fr(H, s * 0.43, 0.02, 0, 0);
      dec(b, SPL, f, [0.35, 0, 0], [0.9, 4.5, 4.5], '#ffcf5e');
      dec(b, SPL, f, [0.9, 0, 0], [0.8, 2.9, 2.9], EYE);
      dec(b, SPL, f, [1.4, 1.2, 0.9], [0.4, 1.1, 1.1], WHITE);
      dec(b, SPL, f, [1.3, -1.0, -0.8], [0.35, 0.5, 0.5], WHITE);
      blush(b, H, s, { yaw: 0.98, pitch: -0.2, w: 2.2, h: 1.4 });
      // heavy brow
      b.add(drop(0.6), { p: surf(H, s * 0.5, 0.52, 0.2).toArray(), r: [-s * 0.6, 0, 0, 'XYZ'], s: [0.7, 1.0, 4.0], c: ch.mark, ch: 'lit', ink: 0.3 });
    }
    b.add(drop(0.7), { p: [H[0] * 0.98 + 0.4, -1.8, 0], r: [0, 0, -Math.PI / 2 - 0.35], s: [1.7, 2.6, 1.9], c: '#ffb347', ink: 0.4 });
    both(b, drop(0.7), { p: [-1.0, 9.6, 8.8], dir: [-0.25, 1, 0.85], s: [1.7, 4.6, 1.9], c: ch.mark, ink: 0.55 });
    return { H, bake: b, ears: [] };
  },

  bandit(ch) {
    const H = [10.8, 9.8, 12.8], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    dec(b, SPH, fr(H, 0, -0.1, 0, -0.5), [0, 0, 0], [2.4, 3.4, 5.0], ch.belly, { ch: 'lit' });
    for (const s of [1, -1]) {
      // mask patches around the eyes, tilted down toward the cheeks
      dec(b, SPH, fr(H, s * 0.47, 0.06, s * 0.45, -0.3), [0, 0, 0], [1.4, 3.6, 5.2], ch.mark, { ch: 'lit' });
      dec(b, SPH, fr(H, s * 0.82, -0.12, s * 0.2, -0.4), [0, 0, 0], [1.2, 2.2, 2.6], ch.mark, { ch: 'lit' });
      const f = fr(H, s * 0.4, 0.1, 0, 0);
      dec(b, SPL, f, [0.3, 0, 0], [0.8, 2.3, 2.1], WHITE);
      dec(b, SPL, f, [0.8, 0.0, s * 0.15], [0.7, 1.5, 1.35], EYE);
      dec(b, SPL, f, [1.2, 0.6, 0.45], [0.35, 0.55, 0.55], WHITE);
      dec(b, SPL, fr(H, s * 0.4, 0.58, -s * 0.2), [0.2, 0, 0], [0.9, 1.0, 2.3], ch.belly, { ch: 'lit' });
      blush(b, H, s, { yaw: 0.95, pitch: -0.28, w: 2.0, h: 1.3 });
      browArc(b, H, s, { yaw: 0.42, pitch: 0.76, tilt: 0.28, len: 3.2, arch: 0.4 });
    }
    b.add(SPL, { p: [12.9, -2.2, 0], s: [1.3, 1.0, 1.7], c: INKC, ch: 'lit', ink: 0.3 });
    b.add(SPL, { p: [13.4, -1.7, 0.5], s: [0.3, 0.3, 0.5], c: WHITE });
    smile(b, H, { width: 0.2, pitch: -0.32, lift: 0.07, skew: 0.04 });
    both(b, SPH, { p: [-1.6, 8.5, 8.6], s: [2.0, 3.4, 3.4], c: ch.body, ink: 0.6 });
    both(b, SPH, { p: [-0.3, 8.5, 8.5], s: [1.4, 2.3, 2.3], c: ch.mark, ink: 0 });
    both(b, drop(0.8), { p: [3.4, -3.0, 10.6], dir: [-0.5, -0.2, 1], s: [1.6, 3.4, 2.0], c: ch.belly, ink: 0.4 });
    return { H, bake: b, ears: [] };
  },

  bao(ch) {
    const H = [10.8, 10, 12.8], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    for (const s of [1, -1]) {
      dec(b, SPH, fr(H, s * 0.44, 0.02, s * 0.5, -0.2), [0, 0, 0], [1.2, 3.9, 3.0], ch.mark, { ch: 'lit' });
      const f = fr(H, s * 0.42, 0.04, 0, 0);
      dec(b, SPL, f, [0.6, 0, 0], [0.8, 1.6, 1.5], WHITE);
      dec(b, SPL, f, [1.1, -0.2, 0], [0.7, 1.0, 1.0], EYE);
      dec(b, SPL, f, [1.55, 0.3, 0.3], [0.3, 0.4, 0.4], WHITE);
      dec(b, SPL, f, [1.15, 1.0, 0], [0.9, 0.9, 1.7], ch.mark); // sleepy lid
      blush(b, H, s, { yaw: 0.95, pitch: -0.24, w: 2.4 });
    }
    dec(b, SPH, fr(H, 0, -0.17, 0, -0.4), [0, 0, 0], [2.4, 2.4, 3.8], ch.body, { ch: 'lit', ink: 0 });
    b.add(SPL, { p: surf(H, 0, -0.08, 0.7).toArray(), s: [1.1, 0.9, 1.6], c: ch.mark, ch: 'lit', ink: 0.3 });
    smile(b, H, { width: 0.16, pitch: -0.3, lift: 0.07 });
    both(b, SPH, { p: [-1.2, 8.8, 8.8], s: [2.6, 3.6, 3.6], c: ch.mark, ink: 0.6 });
    return { H, bake: b, ears: [] };
  },

  rumble(ch) {
    const H = [10.4, 9.6, 13.0], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    both(b, SPH, { p: [3.0, 8.0, 6.2], s: 3.6, c: ch.body, ink: 0.6 });
    for (const s of [1, -1]) {
      const c = [3.0, 8.0, s * 6.2], f = fr([3.6, 3.6, 3.6], s * 0.12, 0.12, 0, 0, c);
      dec(b, SPL, f, [0, 0, 0], [0.8, 2.3, 2.1], EYE);
      dec(b, SPL, f, [0.5, 0.7, 0.5], [0.4, 0.8, 0.8], WHITE);
      dec(b, SPL, f, [0.5, -0.6, -0.5], [0.3, 0.4, 0.4], WHITE);
      blush(b, H, s, { yaw: 1.0, pitch: -0.2, w: 2.8, h: 1.8 });
      browArc(b, H, s, { yaw: 0.3, pitch: 1.05, tilt: -0.3, len: 3.0, arch: 0.4, c: [0, 0, 0] });
      b.add(SPL, { p: [14.4, 0.2, s * 3.4], s: [0.4, 0.8, 0.9], c: INKC, ch: 'unlit' });
      // little tusks
      b.add(drop(0.6), { p: [14.0, -4.6, s * 3.8], s: [0.8, 1.2, 0.9], c: WHITE, ch: 'lit', ink: 0.25 });
    }
    // big muzzle
    b.add(SPH, { p: [9.4, -2.4, 0], s: [5.0, 5.6, 9.6], c: ch.mark, ink: 0.7 });
    const mo = [-1, -0.5, 0, 0.5, 1].map((u) => new V3(13.8 - u * u * 0.9, -4.5 + u * u * 0.4, u * 5.4));
    b.add(tubeGeo({ pts: mo, rings: 12, segs: 6, radius: () => 0.36 }), { ch: 'unlit', c: INKC });
    both(b, SPH, { p: [-2.4, 8.2, 10.4], s: [1.8, 2.8, 2.8], c: ch.body, ink: 0.55 });
    both(b, SPH, { p: [-1.5, 8.2, 10.4], s: [1.2, 1.9, 1.9], c: ch.mark, ink: 0 });
    return { H, bake: b, ears: [] };
  },

  shelby(ch) {
    const H = [10.4, 9.4, 11.8], b = new Bake();
    b.add(SPH, { s: H, c: ch.body, ink: 0.75 });
    b.add(SPH, { p: [9.2, -2.4, 0], s: [3.4, 3.0, 5.2], c: ch.body, ink: 0.55 });
    for (const s of [1, -1]) {
      eye(b, H, s, { yaw: 0.41, pitch: 0.06, w: 2.0, h: 2.7, out: 0.3 });
      browArc(b, H, s, { yaw: 0.41, pitch: 0.5, tilt: -0.2, len: 3.2, arch: 0.25 });
      b.add(SPL, { p: [12.4, -0.6, s * 1.4], s: [0.4, 0.5, 0.5], c: INKC, ch: 'unlit' });
      b.add(SPL, { p: surf(H, s * 0.7, 0.9).toArray(), q: fr(H, s * 0.7, 0.9).q, s: [0.5, 1.2, 1.2], c: ch.mark, ch: 'lit' });
    }
    smile(b, H, { width: 0.18, pitch: -0.34, lift: 0.07, c: [0, 0, 0] });
    return { H, bake: b, ears: [] };
  },
};

// ------------------------------------------------------------------ bodies
const TORSO = {
  ribbit: [6.2, 7.8, 7.2], pip: [6.8, 8.6, 7.6], clover: [6.4, 8.0, 7.2], ziggy: [6.4, 8.0, 7.2], mochi: [6.2, 8.0, 7.0],
  hoot: [6.6, 8.4, 7.4], bandit: [6.6, 8.2, 7.4], bao: [7.0, 8.4, 7.8], rumble: [7.4, 8.6, 8.5], shelby: [6.4, 8.0, 7.2],
};
const ARM_COLOR = (ch) => (ch.id === 'bao' ? ch.mark : ch.body);

function torsoBake(ch) {
  const T = TORSO[ch.id] || [6.6, 8.2, 7.4], b = new Bake();
  b.add(SPH, { p: [0, 7.5, 0], s: T, c: ch.body, ink: 0.75 });
  if (ch.belly.toLowerCase() !== ch.body.toLowerCase()) {
    b.add(SPH, { p: [T[0] * 0.8, 7.0, 0], s: [2.8, T[1] * 0.72, T[2] * 0.66], c: ch.belly, ink: 0 });
  }
  // scarf ring around the neck
  const pts = [];
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; pts.push(new V3(0.6 + Math.cos(a) * 5.8, 13.3, Math.sin(a) * 6.5)); }
  b.add(tubeGeo({ pts, rings: 36, segs: 10, radius: () => 1.9, closed: true }), { c: ch.accent, ink: 0.55 });
  b.add(SPH, { p: [1.0, 12.9, 6.0], s: [2.4, 2.4, 2.2], c: ch.accent, ink: 0.5 });
  if (ch.id === 'mochi') {
    b.add(SPH, { p: [6.3, 12.2, 0], s: 1.6, c: '#ffe36e', ink: 0.35 });
    b.add(SPL, { p: [7.5, 12.5, 0.5], s: [0.3, 0.5, 0.5], c: WHITE, ch: 'unlit' });
  }
  if (ch.id === 'shelby') {
    // domed shell on the back, with cream underside and ring
    const C = [-4.6, 9.8, 0], S = [7.8, 10.6, 12.6];
    const base = ch.mark;
    b.add(SPH, { p: C, s: S, c: (x, y) => (y < 3.6 ? ch.belly : base), ink: 0.8 });
    const rim = [];
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; rim.push(new V3(C[0] + Math.cos(a) * 6.8, 3.6, Math.sin(a) * 10.4)); }
    b.add(tubeGeo({ pts: rim, rings: 36, segs: 8, radius: () => 1.2, closed: true }), { c: ch.belly, ink: 0.4 });
    const plate = '#f6cf98';
    const plates = [[0, 0]];
    for (let k = 0; k < 5; k++) plates.push([0.78, (k / 5) * Math.PI * 2 + 0.3]);
    for (let k = 0; k < 5; k++) plates.push([1.3, (k / 5) * Math.PI * 2 + 0.3 + Math.PI / 5]);
    for (const [pol, az] of plates) {
      const n = new V3(Math.sin(pol) * Math.cos(az), Math.cos(pol), Math.sin(pol) * Math.sin(az));
      const p = new V3(C[0] + S[0] * n.x, C[1] + S[1] * n.y, C[2] + S[2] * n.z);
      if (p.y < 4.8) continue;
      const nn = new V3(n.x / S[0], n.y / S[1], n.z / S[2]).normalize();
      b.add(SPL, { p: p.addScaledVector(nn, -0.15).toArray(), q: aimQ(nn.toArray()), s: [pol === 0 ? 3.0 : 2.9, 0.7, pol === 0 ? 3.0 : 2.5], c: plate, ch: 'lit' });
    }
  }
  return b;
}

// ------------------------------------------------------------------ tails (pivot sits on the lower back)
const TAIL_PIVOT = { shelby: [-11, 3.0, 0] };
function tailBake(ch) {
  const b = new Bake(), add = (g, o) => b.add(g, o);
  const band = (t, n) => Math.floor(t * n) % 2 === 0;
  switch (ch.id) {
    case 'pip': add(tubeGeo({ pts: [new V3(0, 0, 0), new V3(-4, 0.4, 0), new V3(-8, 2.4, 0)], rings: 10, segs: 10, radius: (t) => 2.0 - 1.3 * t }), { c: ch.body, ink: 0.5 }); break;
    case 'clover': add(SPH, { p: [-3.6, 1.6, 0], s: 4.3, c: '#ffffff', ink: 0.6 }); break;
    case 'bao': add(SPH, { p: [-3.2, 0.8, 0], s: 3.4, c: '#ffffff', ink: 0.6 }); break;
    case 'ziggy':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-6, 1, 0.8), new V3(-11.5, 3.6, 1.6), new V3(-15.5, 8.5, 2.2)], rings: 20, segs: 14,
        radius: (t) => 1.7 + 4.1 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.98 + 0.03)), 0.9), color: (t) => (t > 0.74 ? ch.belly : ch.body),
      }), { ink: 0.7 });
      break;
    case 'bandit':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-6, 0.8, 0), new V3(-11.5, 3, 1.4), new V3(-15.5, 7.5, 2.0)], rings: 28, segs: 14,
        radius: (t) => 2.0 + 3.0 * Math.pow(Math.sin(Math.PI * Math.min(1, t * 0.95 + 0.05)), 0.8), color: (t) => (t > 0.92 || !band(t, 6) ? ch.mark : ch.body),
      }), { ink: 0.7 });
      break;
    case 'mochi':
      add(tubeGeo({
        pts: [new V3(0, 0, 0), new V3(-5, 0.5, 1.6), new V3(-9.5, 3.4, 0.6), new V3(-11.5, 8.6, -1), new V3(-10.5, 13, -1.8)], rings: 20, segs: 10,
        radius: (t) => 1.9 - 0.3 * t, color: (t) => (t > 0.8 ? ch.mark : ch.body),
      }), { ink: 0.55 });
      break;
    case 'hoot':
      for (const k of [-1, 0, 1]) add(drop(0.7), { p: [-3.4, 1.0, k * 1.9], r: [0, k * 0.4, Math.PI / 2], s: [1.0, 3.8, 1.9], c: ch.mark, ink: 0.4 });
      break;
    case 'rumble': add(SPH, { p: [-2.2, 0.8, 0], s: [2.4, 1.8, 1.8], c: ch.mark, ink: 0.5 }); break;
    case 'shelby': add(drop(0.7), { p: [-2.2, 0, 0], r: [0, 0, Math.PI / 2], s: [1.2, 3.0, 1.8], c: ch.body, ink: 0.5 }); break;
    default: return null;
  }
  return b;
}

function scarfTailBake(ch) {
  const b = new Bake();
  b.add(drop(0.6), { p: [-6.0, 0, 0], r: [0, 0, Math.PI / 2], s: [0.95, 6.2, 2.5], c: (x) => (x < -7.6 && x > -9.2 ? '#ffffff' : ch.accent), ink: 0.45 });
  b.add(drop(0.6), { p: [-4.0, -0.4, 2.4], r: [0, 0.25, Math.PI / 2 + 0.2], s: [0.9, 4.2, 2.1], c: ch.accent, ink: 0.4 });
  return b;
}

const cache = new Map();
export function charAssets(id) {
  if (cache.has(id)) return cache.get(id);
  const ch = byId(CHARACTERS, id);
  const head = HEADS[ch.id](ch);
  const a = {
    ch, H: head.H,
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
const REF = new V3(0, 0, 1);
function handGeo(color, side) {
  const b = new Bake();
  b.add(SPH, { s: [2.9, 2.8, 2.8], c: color, ink: 0.5 });
  b.add(SPH, { p: [0.6, 1.9, -side * 1.1], s: [1.2, 1.5, 1.05], c: color, ink: 0.4 });
  return b.finish();
}

export function makeArm(ch, side) {
  const geo = new THREE.BufferGeometry();
  const n = N_TOT * SEGS;
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  const col = new THREE.Color(ARM_COLOR(ch)), ca = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { ca[i * 3] = col.r; ca[i * 3 + 1] = col.g; ca[i * 3 + 2] = col.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(ca, 3));
  geo.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n).fill(0.55), 1));
  geo.setIndex(ringIndices(N_TOT, SEGS, false));
  const grp = new THREE.Group();
  const m1 = new THREE.Mesh(geo, LIT), m2 = new THREE.Mesh(geo, INK_MAT);
  m1.frustumCulled = m2.frustumCulled = false;
  grp.add(m1, m2);
  const a = charAssets(ch.id);
  const key = side;
  const hg = a.hands[key] || (a.hands[key] = handGeo(ARM_COLOR(ch), side));
  const hand = bakedGroup(hg, SKIN0);
  grp.add(hand);
  return { group: grp, geo, hand, side, last: null, S: new V3(1.0, 11.8, side * 5.2), H: new V3(), E: new V3() };
}

const _d = new V3(), _mid = new V3(), _pole = new V3(), _C = new V3();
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
  const centers = [], radii = [];
  for (let i = 0; i < N_MAIN; i++) {
    const t = i / (N_MAIN - 1), u = 1 - t;
    centers.push(new V3(
      u * u * S.x + 2 * u * t * _C.x + t * t * H.x,
      u * u * S.y + 2 * u * t * _C.y + t * t * H.y,
      u * u * S.z + 2 * u * t * _C.z + t * t * H.z,
    ));
    radii.push(2.95 - 0.95 * t + 0.25 * Math.sin(Math.PI * t));
  }
  const c = capRings(centers, radii, false);
  layoutRings(arm.geo.attributes.position.array, c.centers, c.radii, SEGS, REF, false);
  arm.geo.attributes.position.needsUpdate = true;
  arm.geo.computeVertexNormals();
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
  scarfTail.position.set(-1.5, 12.9, 5.0);
  scarfTail.add(bakedGroup(a.scarf, SKIN0));
  group.add(scarfTail);
  const arms = [makeArm(ch, 1), makeArm(ch, -1)];
  for (const arm of arms) group.add(arm.group);
  return { group, head, torso, tail, scarfTail, ears, arms, ch };
}
