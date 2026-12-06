// Four kart bodies, wheels, the water-boat ring, the glider wing and the shield bubble.
// Kart frame: +X forward, +Y up, Z sideways, ground at y = 0, centre near the origin.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Bake, tubeGeo } from './toon.js';
import { SPH, SPL, SPM, SPT, drop } from './chars.js';

const V3 = THREE.Vector3;
const rbCache = new Map();
const rb = (w, h, d, r) => {
  const k = [w, h, d, r].join();
  if (!rbCache.has(k)) rbCache.set(k, mergeVertices(new RoundedBoxGeometry(w, h, d, 3, r)));
  return rbCache.get(k);
};
const PLUM = '#4a3a5c', METAL = '#d8d2ec', SOFT = '#6a5880', LEMON = '#ffe36e', WHITE = '#ffffff';
const RZ = [0, 0, -Math.PI / 2]; // rotate a +Y teardrop to point along +X

export const WAXIS = new V3(-0.78, 0.62, 0).normalize(); // steering wheel faces back and up toward the driver
export const WRIM = 4.6;

function ellipse(cx, cy, rx, rz, n = 16) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pts.push(new V3(cx + Math.cos(a) * rx, cy, Math.sin(a) * rz)); }
  return pts;
}
const ring = (b, cx, cy, rx, rz, rad, o) => b.add(tubeGeo({ pts: ellipse(cx, cy, rx, rz), rings: 40, segs: 8, radius: () => rad }), o);

// ------------------------------------------------------------------ specs
// hip: where the driver's hip sits; wheelOff: steering wheel centre relative to the hip; dashY: hood height under the column.
export const KART_SPEC = {
  buggy: {
    L: 44, W: 26, hip: [-7, 11], wheelOff: [11.5, 11], dashY: 13.4,
    wheels: [{ x: 15, z: 15.2, r: 6.5, w: 6.5, front: true }, { x: -14, z: 15.6, r: 8, w: 8, front: false }],
    exhaust: [[-27, 10.5, 4.5]], mount: [-20, 14], ring: [26, 18], shield: 33,
  },
  zipper: {
    L: 38, W: 22, hip: [-5, 9.5], wheelOff: [11, 10.5], dashY: 11.2,
    wheels: [{ x: 13.5, z: 12.0, r: 5.6, w: 5, front: true }, { x: -12, z: 12.6, r: 7, w: 7, front: false }],
    exhaust: [[-24, 9.5, 3.5]], mount: [-16, 12], ring: [23, 16], shield: 30,
  },
  comet: {
    L: 62, W: 28, hip: [-9, 8.5], wheelOff: [11.5, 10.5], dashY: 10.4,
    wheels: [{ x: 24, z: 11, r: 5.5, w: 5, front: true }, { x: -18, z: 19.4, r: 9, w: 9, front: false }],
    exhaust: [[-26, 8, 4]], mount: [-22, 10], ring: [37, 21], shield: 38,
  },
  tubby: {
    L: 42, W: 36, hip: [-3, 12.5], wheelOff: [11.5, 11], dashY: 19.2,
    wheels: [{ x: 11, z: 19.4, r: 7.5, w: 8, front: true }, { x: -13, z: 19.6, r: 8.5, w: 9, front: false }],
    exhaust: [[-24, 8, 5.5]], mount: [-19, 19], ring: [25, 22], shield: 36,
  },
};

// ------------------------------------------------------------------ bodies
function steeringColumn(b, s) {
  const cx = s.hip[0] + s.wheelOff[0], cy = s.hip[1] + s.wheelOff[1];
  const L = (cy - s.dashY + 0.6) / 0.62;
  const end = [cx + 0.78 * L, cy - 0.62 * L, 0];
  b.rod([cx - WAXIS.x * 0.5, cy - WAXIS.y * 0.5, 0], end, 1.0, { c: SOFT, ink: 0.4 });
  b.add(SPH, { p: [end[0], end[1] + 0.3, 0], s: [2.6, 1.3, 2.6], c: METAL, ink: 0.4 });
}
function seat(b, s, w, h, back, cushion) {
  const [hx, hy] = s.hip;
  b.add(rb(3.8, h, w, 2), { ch: 'trim', p: [hx - 7.8 - back, hy + h / 2 - 5.4, 0], ink: 0.6 });
  b.add(rb(cushion, 3.2, w - 1, 1.4), { ch: 'trim', p: [hx + 0.3, hy + 0.7, 0], ink: 0.55 });
}
function headlights(b, x, y, z, rad = 2.3) {
  for (const s of [1, -1]) {
    b.add(SPH, { p: [x, y, s * z], s: rad, c: LEMON, ink: 0.4 });
    b.add(SPL, { p: [x + rad * 0.55, y + rad * 0.4, s * z + rad * 0.3], s: [0.35, 0.55, 0.55], c: WHITE, ch: 'unlit' });
  }
}

const BODIES = {
  buggy(b, s) {
    b.add(rb(36, 8, 24, 3.5), { ch: 'paint', p: [-2, 9, 0], ink: 0.8 });
    b.add(rb(17, 7.5, 20, 3.2), { ch: 'paint', p: [16.5, 9.5, 0], ink: 0.8 });
    for (const sg of [1, -1]) {
      // side pods hug the wheels so they read as part of the body
      b.add(SPH, { ch: 'paint', p: [14, 9.4, sg * 12.6], s: [9.5, 3.8, 2.4], ink: 0.55 });
      b.add(SPH, { ch: 'paint', p: [-13, 11.0, sg * 12.6], s: [10.5, 4.6, 2.5], ink: 0.55 });
    }
    b.add(rb(8, 7, 15, 2.8), { c: METAL, p: [-20, 10.5, 0], ink: 0.6 });
    for (const sg of [1, -1]) b.rod([-23, 10.2, sg * 4.5], [-27.5, 10.2, sg * 4.5], 1.4, { c: SOFT, ink: 0.4 });
    seat(b, s, 18, 11, 0, 14);
    ring(b, -4.5, 13.0, 12, 10.2, 1.5, { ch: 'trim', ink: 0.5 });
    headlights(b, 24.8, 10.6, 6.5);
    b.rod([25.8, 7.5, -10.5], [25.8, 7.5, 10.5], 1.5, { ch: 'trim', ink: 0.5 });
    // bumble-bee antennae on the hood
    for (const sg of [1, -1]) {
      b.rod([20, 13.2, sg * 3], [24.5, 19.5, sg * 5.5], 0.5, { c: PLUM });
      b.add(SPH, { p: [24.8, 20.2, sg * 5.7], s: 1.5, c: LEMON, ink: 0.35 });
    }
    b.rod([15, 6.5, -15], [15, 6.5, 15], 0.9, { c: SOFT });
    b.rod([-14, 8, -15.6], [-14, 8, 15.6], 0.9, { c: SOFT });
  },
  zipper(b, s) {
    b.add(rb(26, 6, 16, 3), { ch: 'paint', p: [-4, 8, 0], ink: 0.75 });
    b.add(drop(0.85), { ch: 'paint', p: [15.5, 8.4, 0], r: RZ, s: [3.8, 10.5, 6.6], ink: 0.75 });
    for (const sg of [1, -1]) {
      b.add(SPH, { ch: 'trim', p: [19.5, 7.4, sg * 6.9], s: [3.4, 0.8, 4.6], ink: 0.5 });
      b.add(SPH, { ch: 'trim', p: [-15.5, 14, sg * 8.4], r: [0, 0, 0.45], s: [4.6, 5.2, 0.85], ink: 0.5 });
      b.add(SPH, { ch: 'paint', p: [12, 8.4, sg * 9.2], s: [7.5, 3.0, 2.0], ink: 0.5 });
      b.add(SPH, { ch: 'paint', p: [-11, 9.6, sg * 9.6], s: [8.6, 3.8, 2.2], ink: 0.5 });
      b.rod([-19, 9.4, sg * 3.6], [-23.5, 9.4, sg * 3.6], 1.2, { c: SOFT, ink: 0.35 });
    }
    b.add(rb(7, 6, 12, 2.5), { c: METAL, p: [-15, 9, 0], ink: 0.55 });
    seat(b, s, 14, 9, 0.6, 12);
    ring(b, -3.5, 11.4, 9, 8.6, 1.3, { ch: 'trim', ink: 0.45 });
    b.add(SPH, { p: [26.2, 8.4, 0], s: 1.6, c: LEMON, ink: 0.35 });
    b.rod([13.5, 5.6, -12], [13.5, 5.6, 12], 0.9, { c: SOFT });
    b.rod([-12, 7, -12.6], [-12, 7, 12.6], 0.9, { c: SOFT });
  },
  comet(b, s) {
    b.add(rb(34, 5.5, 20, 2.8), { ch: 'paint', p: [-6, 6.8, 0], ink: 0.75 });
    b.add(drop(0.86), { ch: 'paint', p: [19.5, 7.4, 0], r: RZ, s: [4.2, 14.5, 8.4], ink: 0.8 });
    for (const sg of [1, -1]) {
      b.add(SPH, { ch: 'paint', p: [-4, 7.2, sg * 12.2], s: [15, 3.4, 3.4], ink: 0.65 });
      b.add(rb(8.4, 5, 1.2, 0.5), { ch: 'trim', p: [-29, 15.2, sg * 14], ink: 0.5 });
      b.rod([-22, 7.4, sg * 8], [-28.5, 13.4, sg * 8], 0.9, { c: SOFT, ink: 0.3 });
      b.rod([-19, 7.6, sg * 4], [-26.4, 7.6, sg * 4], 1.3, { c: SOFT, ink: 0.35 });
    }
    b.add(rb(7.5, 1.7, 30, 0.8), { ch: 'trim', p: [-29, 15.8, 0], ink: 0.55 });
    seat(b, s, 15, 8, 0, 13);
    ring(b, -7, 10.0, 9.4, 8.4, 1.3, { ch: 'trim', ink: 0.45 });
    b.add(SPH, { p: [34.5, 7.4, 0], s: 1.8, c: LEMON, ink: 0.35 });
    b.add(SPH, { p: [14, 11.6, 0], s: [4.8, 0.8, 1.4], c: LEMON, ink: 0 });
    b.rod([24, 5.5, -11], [24, 5.5, 11], 0.9, { c: SOFT });
    b.rod([-18, 9, -19.4], [-18, 9, 19.4], 0.9, { c: SOFT });
  },
  tubby(b, s) {
    b.add(rb(36, 15, 30, 7), { ch: 'paint', p: [-1, 11, 0], ink: 0.85 });
    ring(b, -1, 18.3, 17.2, 14.2, 2.3, { ch: 'trim', ink: 0.55 });
    // bubble bath
    b.add(SPH, { p: [-1, 18.4, 0], s: [15.5, 2.2, 12.6], c: '#fff3fb', ink: 0 });
    const bubbles = [[-12, 21, 9, 3.2], [-9, 20.6, -11, 3.6], [6, 21.2, 10.5, 3.0], [9, 20.4, -9, 3.4], [-14, 20.5, -3, 2.8], [2, 21, -12, 2.6], [12, 19.8, 3, 2.4], [-5, 21.6, 12, 2.2]];
    for (const [x, y, z, r] of bubbles) {
      b.add(SPH, { p: [x, y, z], s: r, c: '#ffffff', ink: 0.35 });
      b.add(SPL, { p: [x + r * 0.45, y + r * 0.45, z + r * 0.3], s: [r * 0.2, r * 0.28, r * 0.28], c: '#d9f2ff', ch: 'unlit' });
    }
    // rubber duck sitting on the front rim
    b.add(SPH, { p: [20.6, 22.2, 0], s: [3.7, 3.0, 3.0], c: LEMON, ink: 0.5 });
    b.add(SPH, { p: [21.6, 25.4, 0], s: 2.5, c: LEMON, ink: 0.45 });
    b.add(drop(0.6), { p: [24.2, 25.0, 0], r: RZ, s: [0.9, 1.6, 1.6], c: '#ffb347', ink: 0.3 });
    for (const sg of [1, -1]) b.add(SPL, { p: [23.0, 26.1, sg * 1.3], s: [0.35, 0.5, 0.45], c: EYE_C, ch: 'unlit' });
    b.add(drop(0.7), { p: [18.2, 23.4, 0], r: [0, 0, Math.PI / 2 + 0.3], s: [0.9, 2.2, 1.6], c: LEMON, ink: 0.3 });
    // faucet in the back corner
    b.rod([-17.5, 18, 11.5], [-17.5, 29, 11.5], 1.1, { c: METAL, ink: 0.35 });
    b.rod([-17.5, 29, 11.5], [-14, 29.6, 7.6], 1.1, { c: METAL, ink: 0.35 });
    b.add(SPH, { p: [-17.5, 31, 11.5], s: 1.5, c: '#ff8fc7', ink: 0.3 });
    b.add(drop(0.7), { p: [-14, 27.6, 7.6], r: [0, 0, 0], s: [0.9, 1.5, 0.9], c: '#8fd3ff', ink: 0 });
    // little feet and exhaust
    for (const sg of [1, -1]) b.rod([-20, 8, sg * 5.5], [-24, 8, sg * 5.5], 1.4, { c: SOFT, ink: 0.35 });
    b.rod([11, 7.5, -19], [11, 7.5, 19], 1.0, { c: SOFT });
    b.rod([-13, 8.5, -19.6], [-13, 8.5, 19.6], 1.0, { c: SOFT });
  },
};
const EYE_C = '#33203f';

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
const wheelCache = new Map();
export function wheelBake(r, w, skin) {
  const key = r + 'x' + w + ':' + (skin ? skin.id : '');
  if (wheelCache.has(key)) return wheelCache.get(key);
  const hw = w / 2, cr = Math.min(hw * 0.85, r * 0.42), pts = [new THREE.Vector2(0, -hw), new THREE.Vector2(r - cr, -hw)];
  for (let i = 1; i <= 3; i++) { const a = -Math.PI / 2 + (i / 3) * (Math.PI / 2); pts.push(new THREE.Vector2(r - cr + cr * Math.cos(a), -hw + cr + cr * Math.sin(a))); }
  for (let i = 0; i <= 5; i++) { const a = (i / 5) * (Math.PI / 2); pts.push(new THREE.Vector2(r - cr + cr * Math.cos(a), hw - cr + cr * Math.sin(a))); }
  pts.push(new THREE.Vector2(0, hw));
  const tire = new THREE.LatheGeometry(pts, 20).rotateX(Math.PI / 2);
  const b = new Bake();
  b.add(tire, { c: PLUM, ink: 0.5 });
  for (const sg of [1, -1]) {
    b.add(SPM, { ch: 'trim', p: [0, 0, sg * (hw - 0.3)], s: [r * 0.58, r * 0.58, 1.3], ink: 0 });
    b.add(SPL, { p: [0, 0, sg * (hw + 0.9)], s: [r * 0.17, r * 0.17, 0.6], c: PLUM });
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      b.add(SPT, { p: [Math.cos(a) * r * 0.38, Math.sin(a) * r * 0.38, sg * (hw + 0.55)], s: [r * 0.13, r * 0.13, 0.7], c: sg > 0 ? WHITE : PLUM });
    }
  }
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
  for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push(new V3(Math.cos(a) * WRIM, Math.sin(a) * WRIM, 0)); }
  b.add(tubeGeo({ pts, rings: 28, segs: 8, radius: () => 0.95, closed: true, ref: new V3(0, 0, 1) }), { ch: 'trim', ink: 0.4 });
  b.add(SPH, { s: [1.7, 1.7, 1.2], c: PLUM, ink: 0.3 });
  for (let i = 0; i < 3; i++) {
    const a = Math.PI / 2 + (i * Math.PI * 2) / 3;
    b.rod([0, 0, 0], [Math.cos(a) * WRIM, Math.sin(a) * WRIM, 0], 0.6, { c: PLUM });
  }
  const baked = b.finish(skin);
  wheelAsm.set(key, baked);
  return baked;
}

// ------------------------------------------------------------------ water: swim ring + pontoon + propeller + fins
const waterCache = new Map();
export function waterBake(id) {
  if (waterCache.has(id)) return waterCache.get(id);
  const s = KART_SPEC[id] || KART_SPEC.buggy, [rx, rz] = s.ring;
  const b = new Bake();
  const pts = ellipse(0, 4.6, rx, rz, 18);
  b.add(tubeGeo({ pts, rings: 48, segs: 10, radius: () => 3.7, closed: true, color: (t) => (Math.floor(t * 18) % 2 ? '#ff8fc7' : '#ffffff') }), { ink: 0.55 });
  b.add(SPH, { p: [0, 3.2, 0], s: [rx - 1, 3.2, rz - 1], c: '#8fd3ff', ink: 0.5 });
  b.rod([-(rx - 9), 7.6, 0], [-(rx + 3.2), 7.6, 0], 1.1, { c: SOFT, ink: 0.35 });
  const baked = b.finish();
  waterCache.set(id, baked);
  return baked;
}
let propB, finB;
export function propBake() {
  if (propB) return propB;
  const b = new Bake();
  b.add(SPH, { s: [1.8, 1.8, 1.8], c: '#ff8fc7', ink: 0.35 });
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    b.add(drop(0.55), { p: [0, Math.cos(a) * 3.4, Math.sin(a) * 3.4], dir: [0, Math.cos(a), Math.sin(a)], s: [0.6, 3.2, 1.7], c: LEMON, ink: 0.4 });
  }
  propB = b.finish();
  return propB;
}
export function finBake() {
  if (finB) return finB;
  const b = new Bake();
  b.add(drop(0.7), { p: [-1.5, 0, 3.8], dir: [-0.35, 0, 1], s: [0.8, 4.6, 2.5], c: '#7fe0c0', ink: 0.45 });
  finB = b.finish();
  return finB;
}

// ------------------------------------------------------------------ glider wing (5 candy panels)
export const WING_COLORS = ['#8fd3ff', '#7fe0c0', '#ffe36e', '#ff8fc7', '#b9a2ff'];
let wingB;
export function wingBake() {
  if (wingB) return wingB;
  wingB = WING_COLORS.map((c, i) => {
    const b = new Bake(), chord = 27 - Math.abs(i - 2) * 3.2;
    b.add(rb(chord, 3.0, 14.6, 1.4), { p: [(27 - chord) * 0.25, 0, 0], c, ink: 0.55 });
    b.add(rb(chord * 0.55, 1.0, 9, 0.5), { p: [(27 - chord) * 0.25 - 2, 1.5, 0], c: '#ffffff', ch: 'lit' });
    return b.finish();
  });
  return wingB;
}

// ------------------------------------------------------------------ shared small pieces
export const strutGeo = new THREE.CylinderGeometry(0.42, 0.42, 1, 5, 1, true).translate(0, 0.5, 0);
export const bubbleGeo = new THREE.SphereGeometry(1, 28, 18);
