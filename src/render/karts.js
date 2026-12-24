// Four kart bodies, wheels, the water-boat ring, the glider wing and the shield bubble.
// Kart frame: +X forward, +Y up, Z sideways, ground at y = 0, centre near the origin.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bake, tubeGeo, skinRings, squircle, loft, band, decal, deep, mixHex } from './toon.js';
import { SPH, SPL, DOT, drop } from './chars.js';

const V3 = THREE.Vector3, Z = new V3(0, 0, 1);
const TAU = Math.PI * 2;
const rbCache = new Map();
const rb = (w, h, d, r, seg = 2) => {
  const k = [w, h, d, r, seg].join();
  if (!rbCache.has(k)) rbCache.set(k, mergeVertices(new RoundedBoxGeometry(w, h, d, seg, r)));
  return rbCache.get(k);
};
const PLUM = '#4a3a5c', RUBBER = '#584868', TREAD = '#3b2d4b', CHROME = '#e4dcf2', STEEL = '#9a8bb4', WELL = '#3f3150', LEMON = '#ffe36e', WHITE = '#ffffff', TAILRED = '#ff4d66';
const RZ = [0, 0, -Math.PI / 2]; // rotate a +Y teardrop to point along +X
const SEAM = '#a391c4'; // panel lines multiply the paint with this

export const WAXIS = new V3(-0.78, 0.62, 0).normalize(); // steering wheel faces back and up toward the driver
export const WRIM = 4.6;

const loopAt = (cx, cy, rx, rz, e = 2, n = 18) => Array.from({ length: n }, (_, i) => { const [c, s] = squircle((i / n) * TAU, e); return new V3(cx + c * rx, cy, s * rz); });
/** A padded ring lying flat (cockpit rims, tub lip). */
const rim = (b, cx, cy, rx, rz, rad, e, o) => b.add(tubeGeo({ pts: loopAt(cx, cy, rx, rz, e), rings: 28, segs: 7, radius: () => rad, closed: true }), o);

// ------------------------------------------------------------------ specs
// hip: where the driver's hip sits; wheelOff: steering wheel centre relative to the hip; dashY: hood height under the column;
// exhaust: flame nozzles [x, y, z] (z != 0 means a pair); mount: where the glider struts hold on.
export const KART_SPEC = {
  buggy: {
    L: 44, W: 26, hip: [-7, 11], wheelOff: [11.5, 11], dashY: 13.6,
    wheels: [{ x: 15, z: 15.2, r: 6.5, w: 6.5, front: true }, { x: -14, z: 15.6, r: 8, w: 8, front: false }],
    exhaust: [[-28.4, 6.6, 6.2]], mount: [-20, 14], ring: [26, 18], shield: 33,
  },
  zipper: {
    L: 38, W: 22, hip: [-5, 9.5], wheelOff: [11, 10.5], dashY: 11.4,
    wheels: [{ x: 13.5, z: 12.0, r: 5.6, w: 5, front: true }, { x: -12, z: 12.6, r: 7, w: 7, front: false }],
    exhaust: [[-26.6, 9.0, 0]], mount: [-16, 12], ring: [23, 16], shield: 30,
  },
  comet: {
    L: 62, W: 28, hip: [-9, 8.5], wheelOff: [11.5, 10.5], dashY: 10.0,
    wheels: [{ x: 24, z: 11, r: 5.5, w: 5, front: true }, { x: -18, z: 19.4, r: 9, w: 9, front: false }],
    exhaust: [[-30.4, 7.4, 5.4]], mount: [-22, 10], ring: [37, 21], shield: 38,
  },
  tubby: {
    L: 42, W: 36, hip: [-3, 12.5], wheelOff: [11.5, 11], dashY: 19.2,
    wheels: [{ x: 11, z: 19.4, r: 7.5, w: 8, front: true }, { x: -13, z: 19.6, r: 8.5, w: 9, front: false }],
    exhaust: [[-26.4, 6.6, 9.2]], mount: [-19, 19], ring: [25, 22], shield: 36,
  },
};

// ------------------------------------------------------------------ parts shared by the bodies
function steeringColumn(b, s) {
  const cx = s.hip[0] + s.wheelOff[0], cy = s.hip[1] + s.wheelOff[1];
  const L = (cy - s.dashY + 0.6) / 0.62;
  const end = [cx + 0.78 * L, cy - 0.62 * L, 0];
  b.rod([cx - WAXIS.x * 0.5, cy - WAXIS.y * 0.5, 0], end, 1.0, { c: PLUM, m: 'plastic', ink: 0.35 });
  b.add(SPH, { p: [end[0], end[1] + 0.2, 0], s: [2.8, 1.3, 2.8], c: CHROME, m: 'metal', ink: 0.35 });
}
/** Bucket seat: a padded back with stitched channels, and a cushion. */
function seat(b, s, w, h, back, cushion) {
  const [hx, hy] = s.hip, x = hx - 7.8 - back, y = hy + h / 2 - 5.0;
  b.add(rb(3.6, h, w, 1.7, 3), { ch: 'trim', m: 'soft', c: ['#d8c9e6', WHITE], p: [x, y, 0], ink: 0.55 });
  for (const z of [-0.25, 0, 0.25]) {
    const line = [[-1.84, -0.4 * h, -1, 0], [-1.86, h / 2 - 1.7, -1, 0], [-1.35, h / 2 - 0.45, -0.7, 0.7], [0, h / 2 + 0.06, 0, 1], [1.35, h / 2 - 0.45, 0.7, 0.7]].map(([dx, dy, nx, ny]) => ({ p: new V3(x + dx, y + dy, z * w), n: new V3(nx, ny, 0) }));
    b.add(band(line, 0.45), { ch: 'trim', m: 'soft', c: '#a996c6' });
  }
  b.add(rb(cushion, 3.2, w - 1, 1.4), { ch: 'trim', m: 'soft', c: '#efe6f6', p: [hx + 0.3, hy + 0.7, 0] });
}
function headlights(b, x, y, z, rad = 2.4) {
  for (const s of [1, -1]) {
    b.add(SPH, { p: [x - 0.5, y, s * z], s: [rad * 0.9, rad * 1.12, rad * 1.12], c: CHROME, m: 'metal', ink: 0.4 });
    b.add(DOT, { p: [x + 0.35, y, s * z], s: [rad * 0.62, rad * 0.9, rad * 0.9], c: ['#ffc94d', '#fff6c2'], m: 'glow' });
    b.add(DOT, { p: [x + rad * 0.82, y + rad * 0.32, s * z + rad * 0.25], s: [0.2, 0.42, 0.42], c: WHITE, m: 'glow' });
  }
}
/** Round tail light in a bright bezel, facing back. */
function tailLight(b, x, y, z, rad = 1.9) {
  for (const s of z ? [1, -1] : [1]) {
    b.add(DOT, { p: [x + 0.5, y, s * z], r: [0, Math.PI, 0], s: [1.0, rad * 1.3, rad * 1.3], ch: 'trim', ink: 0.36 });
    b.add(DOT, { p: [x - 0.1, y, s * z], r: [0, Math.PI, 0], s: [1.1, rad, rad], c: ['#e8355c', '#ff8a8f'], m: 'glow' });
    b.add(DOT, { p: [x - 0.95, y + rad * 0.4, s * z - rad * 0.3], r: [0, Math.PI, 0], s: [0.3, rad * 0.26, rad * 0.26], c: '#fff0ee', m: 'glow' });
  }
}
/** Number plate on a little bracket, tipped up towards the chase camera. */
function plate(b, x, y, w = 9.4, tilt = 0.34) {
  const h = w * 0.5;
  b.add(rb(1.0, h + 0.9, w + 0.9, 0.45, 1), { p: [x, y, 0], r: [0, 0, -tilt], c: PLUM, m: 'plastic', ink: 0.34 });
  b.add(decal('plate'), { p: [x - Math.cos(tilt) * 0.56, y + Math.sin(tilt) * 0.56, 0], r: [0, 0, -tilt], s: [1, h, w], ch: 'paint', m: 'decal' });
}
/** Exhaust pipe with a flared tip and a dark mouth, pointing back from p. */
const pipeCache = new Map();
function pipe(b, p, rad, len) {
  const key = [rad, len].join();
  if (!pipeCache.has(key)) {
    const prof = [[0, rad], [-len * 0.66, rad], [-len * 0.72, rad * 1.32], [-len, rad * 1.42], [-len * 1.02, rad * 1.12], [-len * 0.86, rad * 0.95]];
    const ring = prof.map(([x, r]) => Array.from({ length: 14 }, (_, j) => new V3(x, Math.sin((j / 14) * TAU) * r, Math.cos((j / 14) * TAU) * r)));
    pipeCache.set(key, skinRings(ring, { poles: [null, new V3(-len * 0.82, 0, 0)], color: (i) => (i > 3 ? '#35263f' : i > 1 ? '#ffffff' : '#d9cfe8') }));
    pipeCache.get(key).userData.hull = skinRings(ring.slice(0, 4));
  }
  for (const s of p[2] ? [1, -1] : [1]) b.add(pipeCache.get(key), { p: [p[0], p[1], p[2] * s], m: 'metal', ink: 0.36, hull: pipeCache.get(key).userData.hull });
}
/** Mudguard: a curved panel over a wheel, from angle a0 (front) to a1 (back), measured from straight ahead. */
function fender(b, w, a0, a1, o = {}) {
  const { gap = 1.7, wide = 1.12, thick = 0.75, n = 9 } = o, R = w.r + gap, rings = [];
  for (let i = 0; i < n; i++) {
    const a = a0 + ((a1 - a0) * i) / (n - 1), end = i === 0 || i === n - 1 ? 0.72 : 1;
    rings.push(Array.from({ length: 12 }, (_, j) => {
      const [c, s] = squircle((j / 12) * TAU, 2.4), z = c * (w.w / 2) * wide * end, r = R + s * thick * end - 0.075 * z * z / (w.w / 6.5);
      return new V3(Math.cos(a) * r, Math.sin(a) * r, z);
    }));
  }
  const mid = (a) => new V3(Math.cos(a) * R, Math.sin(a) * R, 0), step = (a1 - a0) * 0.04;
  const g = skinRings(rings, { poles: [mid(a0 - step), mid(a1 + step)] });
  for (const s of [1, -1]) b.add(g, { ch: 'paint', p: [w.x, w.r, s * w.z], ink: 0.55, ...o.add });
}
const axles = (b, s, off = 0) => { for (const w of s.wheels) b.rod([w.x, w.r + off, -w.z], [w.x, w.r + off, w.z], 1.0, { c: STEEL, m: 'metal', open: true }); };
/** Thin line across a lofted body at x, from angle a0 to a1. */
const across = (body, x, a0, a1, n = 10, out = 0.07) => Array.from({ length: n }, (_, i) => body.at(x, a0 + ((a1 - a0) * i) / (n - 1), out));
const along = (body, a, x0, x1, n = 10, out = 0.07) => Array.from({ length: n }, (_, i) => body.at(x0 + ((x1 - x0) * i) / (n - 1), typeof a === 'function' ? a(i / (n - 1)) : a, out));
const seam = (b, path, w = 0.42) => b.add(band(path, w), { ch: 'paint', c: SEAM });
/** Dark hollow the driver sits in, with a padded edge. */
function cockpit(b, cx, y, rx, rz, rad) {
  b.add(SPH, { p: [cx, y - 0.4, 0], s: [rx, 1.1, rz], c: WELL, m: 'soft' });
  rim(b, cx, y, rx, rz, rad, 2.3, { ch: 'trim', m: 'soft', c: ['#dccfe8', WHITE], ink: 0.45 });
}

// ------------------------------------------------------------------ bodies
const BODIES = {
  // Bumble Buggy: a round little bee with striped tail, antennae and big mudguards
  buggy(b, s) {
    const body = loft([[-19, 6.2, 13.4, 8.8, 2.7], [-12, 5, 14.8, 10.7, 2.9], [-3, 4.8, 14.2, 11.4, 3], [6, 4.8, 13.8, 11, 3], [14, 5, 13.6, 9.6, 2.8], [20.5, 5.8, 12.2, 7.4, 2.5]], { cap: [3.6, 4.4] });
    b.add(body.geo, { ch: 'paint', c: ['#c3b0dc', WHITE], ink: 0.72 });
    for (const x of [-20.2, -16.6]) b.add(band(across(body, Math.max(x, -18.9), 0.15, Math.PI - 0.15, 14, x < -19 ? 0.12 : 0.1), 1.5), { c: PLUM, m: 'plastic' }); // bee stripes
    seam(b, across(body, 7.5, 0.1, Math.PI - 0.1)); // hood edge
    for (const sg of [0, 1]) seam(b, along(body, (t) => (sg ? Math.PI - 1 : 1) * 1, 8, 20));
    fender(b, s.wheels[1], 0.4, 2.5, { n: 12 });
    fender(b, s.wheels[0], 0.75, 2.4, { gap: 2.4, wide: 1.0 });
    seat(b, s, 17, 11.6, 0, 14);
    cockpit(b, -4.5, 14.1, 11.6, 9.4, 1.45);
    headlights(b, 24.0, 10.4, 5.4, 2.5);
    // smiling grille and bumpers
    const grin = [-1, -0.5, 0, 0.5, 1].map((u) => new V3(25.0 - u * u * 1.3, 7.3 + u * u * 0.9, u * 4.4));
    b.add(tubeGeo({ pts: grin, rings: 10, segs: 6, radius: () => 0.55 }), { c: PLUM });
    const bumper = (x, y, hz, bend) => tubeGeo({ pts: [-1, -0.6, 0, 0.6, 1].map((u) => new V3(x + bend * u * u, y, u * hz)), rings: 12, segs: 8, radius: () => 1.35 });
    b.add(bumper(26.6, 4.9, 9.8, -3.0), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.5 });
    b.add(bumper(-24.8, 4.7, 9.2, 2.0), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.5 });
    pipe(b, [-21.5, 6.6, 6.2], 1.45, 6.6);
    tailLight(b, -21.6, 11.2, 6.3, 1.75);
    plate(b, -23.4, 9.4, 8.6, 0.42);
    for (const sg of [1, -1]) { // antennae
      b.add(tubeGeo({ pts: [new V3(19, 12.6, sg * 3), new V3(21.5, 17.2, sg * 4), new V3(25.2, 19.8, sg * 5.6)], rings: 7, segs: 6, radius: () => 0.5 }), { c: PLUM, ink: 0.2 });
      b.add(SPH, { p: [25.6, 20.2, sg * 5.8], s: 1.7, c: ['#ffb93f', LEMON], m: 'plastic', ink: 0.33 });
    }
    axles(b, s);
  },
  // Zipper: a paper-dart racer with twin tail fins and one fat jet
  zipper(b, s) {
    const body = loft([[-15.5, 5.8, 11.4, 5.6, 2.4], [-9, 4.6, 12.0, 7.4, 2.7], [-1, 4.4, 11.8, 8.0, 2.8], [8, 4.6, 11.4, 6.8, 2.6], [16, 5.2, 10.6, 4.6, 2.4], [22, 6.0, 9.6, 2.8, 2.2]], { cap: [2.6, 4.2] });
    b.add(body.geo, { ch: 'paint', c: ['#c3b0dc', WHITE], ink: 0.68 });
    seam(b, across(body, 8.5, 0.1, Math.PI - 0.1));
    seam(b, across(body, 17.5, 0.1, Math.PI - 0.1), 1.0);
    // front wing with turned-up tips
    const wing = [-1, -0.94, -0.6, 0, 0.6, 0.94, 1].map((u) => { const lift = Math.pow(Math.abs(u), 6) * 3.0, w = Math.abs(u) === 1 ? 0.5 : 1; return Array.from({ length: 10 }, (_, j) => { const [c, sn] = squircle((j / 10) * TAU, 2.2); return new V3(20.8 - Math.abs(u) * 2.2 + c * 2.9 * w, 4.6 + lift + sn * 0.62 * w, u * 11.4); }); });
    b.add(skinRings(wing, { poles: [new V3(18.6, 7.8, -11.7), new V3(18.6, 7.8, 11.7)] }), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.48 });
    for (const sg of [1, -1]) {
      // sweeping tail fins, each with a light on its trailing edge
      const fin = [[-8.5, 10.6, 2.4, 0.5], [-12, 12.4, 3.6, 0.72], [-16, 15.6, 3.6, 0.66], [-19.8, 18.4, 2.6, 0.5]].map(([x, y, hy, t]) => Array.from({ length: 10 }, (_, j) => { const a = (j / 10) * TAU; return new V3(x + Math.sin(a) * hy * 0.55, y + Math.sin(a) * hy * 0.8, sg * (7.2 + (y - 10) * 0.16) + Math.cos(a) * t); }));
      b.add(skinRings(fin, { poles: [new V3(-7.6, 10.2, sg * 7.2), new V3(-21.0, 19.4, sg * 8.7)] }), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.46 });
      b.add(SPL, { p: [-20.6, 17.6, sg * 8.5], r: [0, 0, 0.5], s: [0.9, 1.5, 0.95], c: TAILRED, m: 'glow', ink: 0.28 });
      // side pontoon with a lightning bolt
      const pod = loft([[-6, 4.8, 9.4, 1.6, 2.6], [1, 4.6, 9.8, 2.0, 2.8], [7, 5, 9.0, 1.4, 2.6]], { rings: 7, segs: 12, cap: [1.4, 1.8] });
      b.add(pod.geo, { ch: 'paint', c: ['#c3b0dc', WHITE], p: [0, 0, sg * 8.6], ink: 0.5 });
      b.add(decal('bolt'), { ch: 'paint', m: 'decal', p: [0.6, 7.2, sg * 10.72], r: [0, sg > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [1, 3.8, 3.8] });
    }
    // jet: fat can, trim collar, glowing throat
    pipe(b, [-16, 9.0, 0], 3.3, 9.6);
    b.add(tubeGeo({ pts: Array.from({ length: 12 }, (_, i) => new V3(-20.2, 9 + Math.sin((i / 12) * TAU) * 3.55, Math.cos((i / 12) * TAU) * 3.55)), rings: 18, segs: 6, radius: () => 0.8, closed: true, ref: new V3(1, 0, 0) }), { ch: 'trim', ink: 0.34 });
    b.add(DOT, { p: [-24.4, 9, 0], r: [0, Math.PI, 0], s: [0.7, 3.0, 3.0], c: ['#ff7a4d', '#ffc56e'], m: 'glow' });
    seat(b, s, 13.4, 9.6, 0.4, 12);
    cockpit(b, -3.5, 11.6, 8.6, 7.4, 1.25);
    b.add(DOT, { p: [25.4, 7.9, 0], s: [1.1, 1.5, 1.5], c: ['#ffc94d', '#fff6c2'], m: 'glow', ink: 0.3 });
    axles(b, s);
  },
  // Comet: a long low racer with side pods and a proper rear wing
  comet(b, s) {
    const body = loft([[-21, 4.4, 9.4, 7.4, 2.8], [-13, 3.8, 10.2, 9.0, 3], [-3, 3.8, 10.0, 9.0, 3], [8, 4.2, 10.0, 7.4, 2.8], [20, 4.8, 9.4, 4.9, 2.5], [30, 5.4, 8.7, 3.0, 2.2]], { rings: 18, cap: [2.6, 5] });
    b.add(body.geo, { ch: 'paint', c: ['#c3b0dc', WHITE], ink: 0.72 });
    seam(b, across(body, 9, 0.1, Math.PI - 0.1));
    seam(b, across(body, 21.5, 0.05, Math.PI - 0.05), 1.3);
    for (const sg of [1, -1]) {
      const pod = loft([[-15, 4.4, 8.2, 2.6, 2.6], [-7, 4, 10.0, 3.7, 3], [1, 4, 10.4, 3.7, 3.2], [5, 4.3, 10.0, 3.3, 3.2]], { rings: 9, segs: 14, cap: [2.4, 0.6] });
      b.add(pod.geo, { ch: 'paint', c: ['#c3b0dc', WHITE], p: [0, 0, sg * 11.6], ink: 0.6 });
      b.add(decal('vent'), { ch: 'paint', m: 'decal', p: [5.75, 7.2, sg * 11.6], r: [0, Math.PI, 0], s: [1, 4.0, 5.0] }); // air intake
      b.add(decal('star'), { ch: 'paint', m: 'decal', p: [-3, 7.2, sg * 15.42], r: [0, sg > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [1, 4.4, 4.4] });
      // canards on the nose
      const can = [0, 0.75, 1].map((u) => Array.from({ length: 10 }, (_, j) => { const [c, sn] = squircle((j / 10) * TAU, 2.2), w = u === 1 ? 0.55 : 1; return new V3(29 - u * 1.8 + c * 2.7 * w, 4.6 + u * 0.5 + sn * 0.55 * w, sg * (2 + u * 8.4)); }));
      b.add(skinRings(can, { poles: [new V3(29, 4.6, sg * 2), new V3(27.2, 5.1, sg * 11.0)] }), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.42 });
      b.add(tubeGeo({ pts: [new V3(-20, 8.4, sg * 5), new V3(-24.4, 11, sg * 6.2), new V3(-28, 15.2, sg * 7)], rings: 6, segs: 6, radius: () => 0.95 }), { c: STEEL, m: 'metal', ink: 0.28 }); // wing struts
      b.add(rb(9.4, 6.4, 1.3, 0.62), { ch: 'trim', c: ['#c9b9dd', WHITE], p: [-28.6, 15.6, sg * 14.6], ink: 0.46 });
      b.add(decal('star'), { ch: 'paint', m: 'decal', p: [-28.6, 15.6, sg * 15.29], r: [0, sg > 0 ? Math.PI / 2 : -Math.PI / 2, 0], s: [1, 4.2, 4.2] });
    }
    // rear wing: a real wing section with a kicked-up trailing edge
    const foil = [[4.2, 0.2], [3.0, 1.0], [0.4, 1.2], [-2.6, 1.2], [-4.6, 2.2], [-4.9, 1.5], [-2.4, 0.1], [0.6, -0.4], [3.2, -0.5]];
    b.add(skinRings([-14.4, -5, 5, 14.4].map((z) => foil.map(([x, y]) => new V3(-28.4 + x, 15.6 + y + 0.0016 * (207 - z * z), z)))), { ch: 'trim', c: ['#c9b9dd', WHITE], ink: 0.5 });
    b.add(band([-12.6, -6, 0, 6, 12.6].map((z) => ({ p: new V3(-33.3, 17.5 + 0.0016 * (207 - z * z), z), n: new V3(-0.75, 0.66, 0).normalize() })), 0.9), { ch: 'base' });
    // diffuser, light and exhausts under the wing
    b.add(rb(4, 4.2, 14.5, 1.1), { p: [-22.8, 5.6, 0], c: PLUM, m: 'plastic', ink: 0.42 });
    for (const z of [-2.4, 2.4]) b.add(rb(3.4, 2.6, 0.7, 0.3, 1), { p: [-24.6, 4.0, z], c: STEEL, m: 'metal' });
    pipe(b, [-22, 7.4, 5.4], 1.55, 8.2);
    plate(b, -25.6, 9.6, 7.2, 0.5);
    tailLight(b, -24.6, 10.0, 7.6, 1.35);
    seat(b, s, 14.4, 8.4, 0, 13);
    cockpit(b, -7, 10.0, 9.2, 7.6, 1.25);
    b.add(DOT, { p: [34.4, 7.0, 0], s: [1.2, 1.6, 1.6], c: ['#ffc94d', '#fff6c2'], m: 'glow', ink: 0.3 });
    const visor = [-1, -0.5, 0, 0.5, 1].map((u) => new V3(8.6 - u * u * 3.2, 10.6 - u * u * 0.6, u * 6.2)); // little wind deflector
    b.add(tubeGeo({ pts: visor, rings: 12, segs: 7, radius: (t) => 0.5 + 0.9 * Math.sin(Math.PI * t) }), { c: ['#8fd3ff', '#e4f7ff'], m: 'plastic', ink: 0.35 });
    axles(b, s, -0.6);
  },
  // Tubby Tub: a bathtub on wheels, bubbles, duck, towel and all
  tubby(b, s) {
    const lv = [[3.6, 13.5, 10.6], [4.6, 15.6, 12.4], [8, 17.0, 13.6], [12.5, 17.6, 14.2], [16.4, 18.0, 14.6], [18.2, 18.0, 14.6]];
    const ring = ([y, hx, hz]) => Array.from({ length: 26 }, (_, j) => { const [c, sn] = squircle((j / 26) * TAU, 2.8); return new V3(c * hx - 1, y, sn * hz); });
    b.add(skinRings(lv.map(ring), { poles: [new V3(-1, 3.4, 0), new V3(-1, 17.6, 0)] }), { ch: 'paint', c: ['#bfabd9', WHITE], ink: 0.78 });
    rim(b, -1, 18.7, 17.6, 14.2, 2.1, 2.7, { ch: 'trim', c: ['#cdbde0', WHITE], ink: 0.55 });
    b.add(band(loopAt(-1, 5.9, 16.35, 13.05, 2.8, 26).map((p) => ({ p, n: new V3(p.x + 1, -1, p.z * 1.2).normalize() })), 0.9, { closed: true }), { ch: 'trim' }); // trim line round the foot
    // foam heaped against the rim, with a few big shiny bubbles
    b.add(SPH, { p: [-1, 18.4, 0], s: [15.6, 2.4, 12.4], c: ['#e3d3f2', '#fffafd'], m: 'soft' });
    const foam = [[-12.6, 20.4, 7.6, 3.4], [-13.6, 20.6, 1.5, 2.7], [-12.4, 20.2, -7.4, 3.3], [-7.2, 20.4, -11.2, 3.0], [-6.8, 20.6, 11.0, 3.1], [1.0, 20.2, 11.4, 2.5], [0.6, 20.3, -11.4, 2.8], [8.4, 20.2, 10.0, 3.2], [9.0, 20.2, -9.6, 3.1], [13.0, 20.0, 5.4, 2.4], [13.2, 20.0, -5.2, 2.5]];
    for (const [x, y, z, r] of foam) b.add(SPH, { p: [x, y, z], s: r, c: ['#d9c8f0', '#ffffff'], m: 'soft', ink: 0.36 });
    for (const [x, y, z, r, c] of [[-10.4, 24.0, 9.4, 1.9, '#bfe8ff'], [-13.4, 23.4, -4.6, 1.6, '#ffd0e8'], [7.0, 23.6, -9.8, 1.7, '#bfe8ff'], [3.8, 23.0, 11.4, 1.4, '#ffd0e8'], [11.4, 22.8, 7.6, 1.3, '#d9c8ff']]) {
      b.add(SPH, { p: [x, y, z], s: r, c: [c, '#ffffff'], m: 'plastic', ink: 0.3 });
    }
    // rubber duck riding the front rim
    b.add(SPH, { p: [16.4, 22.4, 0], s: [3.9, 3.0, 3.1], c: ['#ffc23f', LEMON], m: 'plastic', ink: 0.45 });
    b.add(SPH, { p: [17.6, 25.7, 0], s: 2.6, c: ['#ffcf4d', LEMON], m: 'plastic', ink: 0.42 });
    b.add(drop(0.6), { p: [20.2, 25.3, 0], r: RZ, s: [0.9, 1.7, 1.6], c: '#ff9a3f', m: 'plastic', ink: 0.28 });
    b.add(drop(0.7), { p: [13.0, 23.9, 0], r: [0, 0, Math.PI / 2 - 0.5], s: [0.9, 2.1, 1.6], c: LEMON, m: 'plastic', ink: 0.3 });
    for (const sg of [1, -1]) {
      b.add(DOT, { p: [19.4, 26.5, sg * 1.25], r: [0, -sg * 0.6, 0], s: [0.35, 0.55, 0.5], c: '#33203f', ch: 'unlit' });
      b.add(drop(0.5), { p: [15.6, 22.8, sg * 2.8], r: [0, 0, Math.PI / 2 - 0.25], s: [1.0, 2.2, 0.8], c: '#ffd04f', m: 'plastic', ink: 0.25 });
    }
    // striped towel hung over the back rim
    const fold = [[-14.6, 20.2], [-16.6, 21.4], [-19.0, 21.5], [-20.9, 20.0], [-21.0, 17.6], [-20.2, 14.6], [-19.8, 11.6], [-19.9, 9.2]].map(([x, y], i, all) => {
      const [px, py] = all[Math.max(0, i - 1)], [qx, qy] = all[Math.min(all.length - 1, i + 1)], n = new V3(-(qy - py), qx - px, 0).normalize().multiplyScalar(-1);
      return Array.from({ length: 14 }, (_, j) => { const [c, sn] = squircle((j / 14) * TAU, 4), wave = Math.sin(c * 5 + 1) * 0.35 * (i / 7); return new V3(x + n.x * (sn * 0.42 + wave), y + n.y * (sn * 0.42 + wave), -7.9 + c * 3.5); });
    });
    const cloth = '#ff9ec4', end = (r) => r.reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / r.length);
    b.add(skinRings(fold, { poles: [end(fold[0]), end(fold[7])], color: (i) => (i === 7 || i === 5 || i === 2 ? '#fff6fa' : cloth) }), { m: 'cloth', ink: 0.42 });
    // shower tap at the back corner
    b.add(tubeGeo({ pts: [new V3(-17.0, 18, 10.4), new V3(-17.4, 26, 10.6), new V3(-16.4, 30.2, 9.4), new V3(-12.6, 29.8, 6.8), new V3(-11.6, 27.6, 6.2)], rings: 14, segs: 8, radius: () => 1.05 }), { c: CHROME, m: 'metal', ink: 0.34 });
    b.add(SPH, { p: [-17.2, 21.4, 10.5], s: [1.9, 1.2, 1.9], c: CHROME, m: 'metal', ink: 0.3 });
    for (const [z, c] of [[13.0, '#8fd3ff'], [8.0, '#ff8fc7']]) b.add(SPH, { p: [-17.9, 23.4, z], s: 1.5, c, m: 'plastic', ink: 0.3 });
    b.rod([-17.8, 23.4, 13], [-17.8, 23.4, 8], 0.6, { c: CHROME, m: 'metal', open: true });
    b.add(drop(0.7), { p: [-11.6, 25.0, 6.2], s: [0.9, 1.5, 0.9], c: '#8fd3ff', m: 'plastic' });
    // drain-pipe exhausts, plate and lights
    pipe(b, [-17, 6.6, 9.2], 1.6, 9);
    tailLight(b, -18.9, 13.4, 9.4, 1.8);
    plate(b, -19.6, 9.0, 8.8, 0.24);
    axles(b, s);
  },
};

const bodyCache = new Map();
export function kartBody(id, skin) {
  const key = id + ':' + (skin ? skin.id : '');
  if (bodyCache.has(key)) return bodyCache.get(key);
  const s = KART_SPEC[id] || KART_SPEC.buggy;
  const b = new Bake(s.L, s.W);
  (BODIES[id] || BODIES.buggy)(b, s);
  steeringColumn(b, s);
  const baked = b.finish(skin);
  bodyCache.set(key, baked);
  return baked;
}

// ------------------------------------------------------------------ wheels
// Fat tyre with chunky tread blocks, a coloured sidewall ring and a star hubcap. The hubcap faces +Z.
const wheelCache = new Map();
export function wheelBake(r, w, skin) {
  const key = r + 'x' + w + ':' + (skin ? skin.id : '');
  if (wheelCache.has(key)) return wheelCache.get(key);
  const hw = w / 2, SEG = 32, b = new Bake();
  const circle = (rad, z, n = SEG, bump = null) => Array.from({ length: n }, (_, j) => { const a = (j / n) * TAU, q = rad + (bump ? bump(j) : 0); return new V3(Math.cos(a) * q, Math.sin(a) * q, z); });
  // [radius, z, half that carries tread blocks: 0 none, 1 left, 2 right]
  const prof = [[0.50, -0.80, 0], [0.66, -0.97, 0], [0.82, -1.0, 0], [0.93, -0.88, 0], [0.99, -0.70, 1], [1.0, -0.16, 1], [0.95, 0, 0], [1.0, 0.16, 2], [0.99, 0.70, 2], [0.93, 0.88, 0], [0.82, 1.0, 0], [0.66, 0.97, 0], [0.50, 0.80, 0]];
  const groove = (half, j) => half && (j + (half === 1 ? 0 : 2)) % 4 === 0;
  b.add(skinRings(prof.map(([q, z, half]) => circle(q * r, z * hw, SEG, half ? (j) => (groove(half, j) ? -r * 0.055 : 0) : null)), { color: (i, j) => (i === 6 || groove(prof[i][2], j) ? TREAD : RUBBER) }), {
    m: 'rubber', ink: 0.46, hull: skinRings([[0.6, -0.95], [0.84, -1], [0.98, -0.74], [1.0, 0], [0.98, 0.74], [0.84, 1], [0.6, 0.95]].map(([q, z]) => circle(q * r, z * hw, 20))),
  });
  // hubcap: a dish with a raised star, plus a plain disc on the hidden side
  const dish = [[0.60, 0.90], [0.57, 1.06], [0.50, 1.10], [0.44, 0.98], [0.20, 0.96]].map(([q, z]) => circle(q * r, z * hw, 20));
  b.add(skinRings(dish, { poles: [null, new V3(0, 0, hw * 0.96)], facing: Z }), { ch: 'trim', c: '#ffffff' });
  b.add(starGeo(r * 0.43, hw * 0.98, r * 0.11), { c: skin ? (skin.id === 'checker' ? '#ff5d73' : skin.base) : PLUM, m: 'plastic' });
  b.add(DOT, { p: [0, 0, hw * 0.98 + r * 0.09], r: [0, -Math.PI / 2, 0], s: [r * 0.09, r * 0.13, r * 0.13], c: CHROME, m: 'metal' });
  b.add(skinRings([circle(r * 0.60, -hw * 0.9, 14), circle(r * 0.3, -hw * 0.98, 14)], { poles: [null, new V3(0, 0, -hw * 0.98)], facing: Z.clone().negate() }), { c: STEEL, m: 'metal' });
  const baked = b.finish(skin);
  wheelCache.set(key, baked);
  return baked;
}

// ------------------------------------------------------------------ steering wheel
const wheelAsm = new Map();
export function steeringBake(skin) {
  const key = skin ? skin.id : '';
  if (wheelAsm.has(key)) return wheelAsm.get(key);
  const b = new Bake();
  const pts = [];
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU; pts.push(new V3(Math.cos(a) * WRIM, Math.sin(a) * WRIM, 0)); }
  b.add(tubeGeo({ pts, rings: 20, segs: 6, radius: () => 0.95, closed: true, ref: new V3(0, 0, 1) }), { c: '#6b587f', m: 'rubber', ink: 0.36 });
  b.add(SPH, { s: [1.8, 1.8, 1.2], ch: 'trim', ink: 0.28 });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * TAU) / 3;
    b.rod([0, 0, 0], [Math.cos(a) * WRIM, Math.sin(a) * WRIM, 0], 0.62, { c: CHROME, m: 'metal', open: true });
  }
  const baked = b.finish(skin);
  wheelAsm.set(key, baked);
  return baked;
}

// ------------------------------------------------------------------ boost flame
/** One flame per nozzle, 1 unit long towards -X; attribute `burn` is how far along (0 nozzle, 1 tip) and which layer. */
export function flameGeo(exhaust) {
  const pos = [], burn = [], idx = [];
  const [, , ez] = exhaust;
  for (const s of ez ? [1, -1] : [1]) for (const layer of [0, 1]) {
    const base = pos.length / 3, SEG = 10, N = 9;
    for (let i = 0; i < N; i++) for (let j = 0; j < SEG; j++) {
      const t = i / (N - 1), a = (j / SEG) * TAU, r = (0.62 + 1.5 * t) * Math.pow(1 - t, 0.75) * 1.25; // swells, then draws to a point
      pos.push(-t, Math.sin(a) * r, Math.cos(a) * r); burn.push(t, layer, s * ez, j / SEG);
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < SEG; j++) { const a = base + i * SEG + j, c = base + i * SEG + ((j + 1) % SEG); idx.push(a, a + SEG, c, c, a + SEG, c + SEG); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('burn', new THREE.Float32BufferAttribute(burn, 4));
  g.setIndex(idx);
  return g;
}

// ------------------------------------------------------------------ water: swim ring + pontoon + propeller + fins
const waterCache = new Map();
export function waterBake(id) {
  if (waterCache.has(id)) return waterCache.get(id);
  const s = KART_SPEC[id] || KART_SPEC.buggy, [rx, rz] = s.ring;
  const b = new Bake();
  // beach ring: broad candy segments with a seam between them, a rope and a valve
  b.add(tubeGeo({ pts: loopAt(0, 4.6, rx, rz), rings: 48, segs: 8, radius: () => 3.9, closed: true, color: (t) => (Math.floor(t * 12 + 0.01) % 2 ? '#ff7fb4' : '#fffaf4') }), { m: 'plastic', ink: 0.52 });
  for (let i = 0; i < 6; i++) { const a = ((i + 0.5) / 6) * TAU; b.add(SPH, { p: [Math.cos(a) * rx, 8.3, Math.sin(a) * rz], s: [1.7, 0.9, 1.7], c: LEMON, m: 'plastic', ink: 0.3 }); }
  b.add(SPH, { p: [0, 3.2, 0], s: [rx - 1, 3.2, rz - 1], c: ['#58aee6', '#9adcff'], m: 'plastic', ink: 0.46 });
  b.rod([-(rx - 9), 7.6, 0], [-(rx + 3.2), 7.6, 0], 1.1, { c: CHROME, m: 'metal', ink: 0.33 });
  const baked = b.finish();
  waterCache.set(id, baked);
  return baked;
}
let propB, finB;
export function propBake() {
  if (propB) return propB;
  const b = new Bake();
  b.add(SPH, { s: [1.9, 1.9, 1.9], c: '#ff8fc7', m: 'plastic', ink: 0.33 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU + 0.4;
    b.add(drop(0.35), { p: [0, Math.cos(a) * 3.6, Math.sin(a) * 3.6], r: [a, 0.45, 0], s: [0.6, 3.1, 1.9], c: ['#ffb93f', LEMON], m: 'plastic', ink: 0.36 });
  }
  propB = b.finish();
  return propB;
}
export function finBake() {
  if (finB) return finB;
  const b = new Bake();
  b.add(drop(0.5), { p: [-1.8, 0, 3.8], r: [Math.PI / 2, 0, 0.4], s: [2.6, 4.8, 0.8], c: ['#4fc4a0', '#8ff0cf'], m: 'plastic', ink: 0.42 });
  finB = b.finish();
  return finB;
}

// ------------------------------------------------------------------ glider wing (5 candy panels)
export const WING_COLORS = ['#8fd3ff', '#7fe0c0', '#ffe36e', '#ff8fc7', '#b9a2ff'];
let wingB;
export function wingBake() {
  if (wingB) return wingB;
  wingB = WING_COLORS.map((c, i) => {
    const b = new Bake(), chord = 27 - Math.abs(i - 2) * 3.2, x0 = (27 - chord) * 0.25;
    // puffed canopy cell: round nose, thin tail, and a scalloped trailing edge
    const cell = [-7.4, -6.6, -3.4, 0, 3.4, 6.6, 7.4].map((z) => {
      const q = Math.sqrt(Math.max(0, 1 - (z / 7.5) ** 2)), puff = 0.25 + 0.75 * q, tail = chord * 0.5 + 2.2 * q;
      return [[0.5, 0], [0.46, 0.75], [0.3, 1.35], [0.0, 1.45], [-0.3, 0.85], [-1, 0], [-0.3, -0.5], [0.1, -0.75], [0.42, -0.6]].map(([x, y]) => new V3(x0 + (x === -1 ? -tail : x * chord), y * 1.7 * puff, z));
    });
    const mid = (r) => r.reduce((a, p) => a.add(p), new V3()).multiplyScalar(1 / r.length);
    b.add(skinRings(cell, { poles: [mid(cell[0]), mid(cell[6])] }), { c: [deep(c, 0.18), mixHex(c, '#ffffff', 0.12)], m: 'plastic', ink: 0.5 });
    const top = (x, z) => ({ p: new V3(x0 + x * chord, 1.7 * (x > 0 ? 1.45 - x * x * 1.1 : 1.45 - Math.abs(x) * 2.0) * (0.25 + 0.75 * Math.sqrt(1 - (z / 7.5) ** 2)) + 0.25, z), n: new V3(-Math.min(0, x) * -0.2, 1, 0).normalize() });
    b.add(band([-5.6, -3.4, 0, 3.4, 5.6].map((z) => top(0.12, z)), 2.0), { c: '#fffdf8', m: 'soft' }); // white racing band across the wing
    b.add(band([-0.02, -0.08, -0.14, -0.2, -0.26, -0.32, -0.38].map((x) => top(x, 0)), 0.5, { dash: true }), { c: '#ffffff', m: 'soft' }); // stitching
    return b.finish();
  });
  return wingB;
}

// ------------------------------------------------------------------ shared small pieces
/** Chunky five-pointed star facing +Z: outline, bevel, face. */
function starGeo(r, z, puff) {
  const ringOf = (k, dz) => Array.from({ length: 20 }, (_, j) => { const a = (j / 20) * TAU + Math.PI / 2, q = r * k * (0.72 + 0.28 * Math.cos(5 * (a - Math.PI / 2))); return new V3(Math.cos(a) * q, Math.sin(a) * q, z + dz); });
  return skinRings([ringOf(1, 0), ringOf(0.94, puff * 0.64), ringOf(0.5, puff * 0.9)], { poles: [null, new V3(0, 0, z + puff)], facing: Z });
}
let starsB;
/** Three stars that circle over a dizzy driver's head. */
export function dizzyBake() {
  if (starsB) return starsB;
  const b = new Bake();
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * TAU, p = [Math.sin(a) * 10, Math.sin(a * 2 + 1) * 1.4, Math.cos(a) * 10];
    for (const flip of [0, Math.PI]) b.add(starGeo(3.4, 0, 1.0), { p, r: [0, a + flip, 0], c: ['#ffc23f', '#fff0a0'], m: 'glow', ink: 0.45 });
  }
  starsB = b.finish();
  return starsB;
}
export const strutGeo = new THREE.CylinderGeometry(0.42, 0.42, 1, 5, 1, true).translate(0, 0.5, 0);
export const bubbleGeo = new THREE.SphereGeometry(1, 28, 18);
