// Chunky cartoon karts and drivers, built from simple shapes (no model files).
// Kart faces +X, Y is up. One world unit = one physics unit (kart is ~46 long).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CHARACTERS, SKINS, byId } from '../shared/data.js';
import { toon, inked, skinTexture } from './toon.js';

const geo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  sphereLo: new THREE.SphereGeometry(1, 12, 8),
  cone: new THREE.ConeGeometry(1, 1, 16),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 16),
  wheel: new THREE.CylinderGeometry(1, 1, 1, 18).rotateX(Math.PI / 2),
  torus: new THREE.TorusGeometry(1, 0.22, 8, 20),
};
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 3, r);

function part(geom, mat, pos, scale = [1, 1, 1], ink = 0, rot = null) {
  const g = ink ? inked(geom, mat, ink) : new THREE.Mesh(geom, mat);
  g.position.set(...pos);
  g.scale.set(...scale);
  if (rot) g.rotation.set(...rot);
  return g;
}
// inked() outline thickness is relative to geometry radius; for unit geometry scaled up,
// pass a small thickness so the ink scales with the part.
const INK = 0.06;

// ------------------------------------------------------------------ driver head
export function buildHead(ch) {
  const head = new THREE.Group();
  const r = 11;
  const face = toon(ch.face), accent = toon(ch.accent), dark = toon(ch.dark);
  const white = toon('#ffffff'), black = toon('#141414'), orange = toon('#ffa31a');

  if (ch.square) head.add(inked(rbox(2 * r, 2 * r * 0.92, 2 * r, 5), face, 0.9));
  else head.add(part(geo.sphere, face, [0, 0, 0], [r, r * 0.95, r], INK));

  // ears and top features
  if (ch.ears === 'pointy') {
    for (const s of [-1, 1]) {
      head.add(part(geo.cone, face, [-1, r * 0.95, s * r * 0.55], [4.6, 9, 3.2], INK, [s * 0.35, 0, 0]));
      head.add(part(geo.cone, toon(ch.earInner), [0.6, r * 0.92, s * r * 0.55], [2.6, 6, 1.6], 0, [s * 0.35, 0, 0]));
    }
  } else if (ch.ears === 'round') {
    for (const s of [-1, 1]) head.add(part(geo.sphere, toon(ch.earColor), [-1, r * 0.78, s * r * 0.72], [4.2, 4.2, 3], INK));
  } else if (ch.ears === 'antenna') {
    head.add(part(geo.cyl, dark, [0, r + 5, 0], [0.8, 10, 0.8]));
    head.add(part(geo.sphere, toon(ch.accent, { emissive: ch.accent, emissiveIntensity: 0.4 }), [0, r + 11, 0], [2.6, 2.6, 2.6], INK));
  } else if (ch.ears === 'spikes') {
    for (let i = 0; i < 4; i++) head.add(part(geo.cone, toon(ch.spikeColor), [3 - i * 5, r * 0.95 - i * 1.6, 0], [2.6, 6, 2.6], INK, [0, 0, 0.35 + i * 0.25]));
  } else if (ch.ears === 'tufts') {
    for (const s of [-1, 1]) head.add(part(geo.cone, dark, [-1, r * 0.95, s * r * 0.6], [2.6, 7, 2.6], INK, [s * 0.5, 0, -0.2]));
  }

  const eyeX = ch.square ? r * 1.0 : r * 0.82;
  if (ch.ears === 'frog') {
    // frog eyes sit on top
    for (const s of [-1, 1]) {
      head.add(part(geo.sphere, face, [3, r * 0.75, s * 5], [4.8, 4.8, 4.8], INK));
      head.add(part(geo.sphere, white, [5.6, r * 0.82, s * 5], [2.8, 3.2, 3.2]));
      head.add(part(geo.sphere, black, [7.6, r * 0.82, s * 5], [1.3, 1.9, 1.7]));
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(6, 0.7, 6, 16, Math.PI), black);
    smile.position.set(r * 0.92, -1, 0); smile.rotation.set(Math.PI, Math.PI / 2, 0);
    head.add(smile);
  } else {
    if (ch.whiteFace) head.add(part(geo.sphere, accent, [3.2, -1, 0], [8.2, 8.4, 8.6]));
    for (const s of [-1, 1]) {
      if (ch.patches) head.add(part(geo.sphere, dark, [eyeX - 1.2, 1.2, s * 4.4], [1.8, 3.8, 3], 0, [s * 0.4, 0, 0]));
      if (ch.bigEyes) head.add(part(geo.sphere, accent, [eyeX - 1.5, 1.5, s * 4.6], [2, 5, 5]));
      if (ch.square) {
        head.add(part(rbox(1, 2.6, 4.4, 0.4), toon(ch.accent, { emissive: ch.accent, emissiveIntensity: 0.6 }), [r + 0.2, 2, s * 4.6]));
        continue;
      }
      const ey = ch.bigEyes ? 3.6 : 2.9;
      head.add(part(geo.sphere, white, [eyeX, 1.8, s * 4.2], [1.8, ey * 1.15, ey]));
      head.add(part(geo.sphere, black, [eyeX + 1.3, 1.5, s * 4.0], [1, ey * 0.62, ey * 0.55]));
      head.add(part(geo.sphere, white, [eyeX + 2.1, 2.6, s * 3.6], [0.4, 0.7, 0.7]));
    }
    if (ch.muzzle) {
      head.add(part(geo.sphere, accent, [r * 0.82, -3.2, 0], [4, 3.2, 4.6]));
      head.add(part(geo.sphere, black, [r * 0.82 + 3.8, -2, 0], [1.2, 1, 1.4]));
    }
    if (ch.snout) {
      head.add(part(geo.sphere, accent, [r * 0.85, -2.8, 0], [5, 3.6, 6.2]));
      for (const s of [-1, 1]) head.add(part(geo.sphere, black, [r * 0.85 + 4.6, -1.8, s * 1.8], [0.5, 0.6, 0.6]));
    }
    if (ch.beak) head.add(part(geo.cone, orange, [r * 1.05, -2.4, 0], [2.4, 5.5, 2.4], INK, [0, 0, -Math.PI / 2]));
    if (ch.square) head.add(part(rbox(1, 1.6, 8, 0.3), dark, [r + 0.2, -4, 0]));
    if (!ch.muzzle && !ch.snout && !ch.beak && !ch.square) {
      head.add(part(geo.sphere, toon(ch.dark), [r * 0.98, -2.6, 0], [0.6, 0.7, 1.1]));
    }
    if (ch.whiskers) {
      for (const s of [-1, 1]) for (const dy of [-0.8, 0.8]) {
        head.add(part(geo.cyl, black, [r * 0.85, -2.6 + dy, s * 6.5], [0.2, 6, 0.2], 0, [Math.PI / 2 + s * dy * 0.12, 0, 0]));
      }
    }
  }
  // rosy cheeks
  const cheek = toon('#ff7a9a');
  for (const s of [-1, 1]) head.add(part(geo.sphereLo, cheek, [r * 0.62, -2.6, s * 7.4], [1.2, 1.4, 1.8]));
  return head;
}

// ------------------------------------------------------------------ full kart
export function buildKart(characterId, skinId) {
  const ch = byId(CHARACTERS, characterId);
  const skin = byId(SKINS, skinId);
  const root = new THREE.Group(); // positioned/rotated by the game
  const body = new THREE.Group(); // bounces, leans, spins
  root.add(body);

  const paint = toon('#ffffff', { map: skinTexture(skin) });
  const trim = toon(skin.trim);
  const dark = toon('#2b2b33');
  const metal = toon('#b9c2cc');

  // chassis + nose + side pods
  body.add(part(rbox(42, 9, 26, 3.5), paint, [0, 9, 0], [1, 1, 1], 0.9));
  body.add(part(rbox(12, 7, 20, 3), paint, [22, 8, 0], [1, 1, 1], 0.9));
  body.add(part(rbox(5, 6, 24, 2.4), dark, [29, 6, 0]));
  for (const s of [-1, 1]) body.add(part(rbox(24, 6, 6, 2.5), trim, [-2, 9, s * 14], [1, 1, 1], 0.6));
  // seat + engine + exhausts
  body.add(part(rbox(10, 15, 18, 3), dark, [-9, 18, 0]));
  body.add(part(rbox(10, 9, 16, 2.5), metal, [-18, 16, 0], [1, 1, 1], 0.6));
  const exhausts = [];
  for (const s of [-1, 1]) {
    const e = part(geo.cyl, metal, [-24, 17, s * 5], [2, 7, 2], 0, [0, 0, Math.PI / 2]);
    body.add(e);
    exhausts.push(e);
  }
  // spoiler
  body.add(part(rbox(6, 2.2, 30, 1), trim, [-23, 27, 0], [1, 1, 1], 0.6));
  for (const s of [-1, 1]) body.add(part(geo.cyl, dark, [-22, 22, s * 9], [0.9, 9, 0.9]));
  // steering wheel + column
  body.add(part(geo.cyl, dark, [7, 18, 0], [0.8, 10, 0.8], 0, [0, 0, 1.0]));
  const steeringWheel = part(geo.torus, dark, [3, 22, 0], [4.2, 4.2, 4.2], 0, [0, Math.PI / 2, 0]);
  steeringWheel.rotation.order = 'YXZ';
  body.add(steeringWheel);

  // wheels
  const tire = toon('#222226'), hub = toon(skin.trim);
  const wheels = [];
  for (const [x, rad, w] of [[15, 7, 7], [-14, 8.5, 9]]) {
    for (const s of [-1, 1]) {
      const pivot = new THREE.Group();
      pivot.position.set(x, rad, s * 16.5);
      const spin = new THREE.Group();
      spin.add(inked(geo.wheel, tire, 0.06));
      spin.add(part(geo.wheel, hub, [0, 0, s * 0.52], [0.5, 0.5, 0.1]));
      spin.add(part(rbox(0.3, 1.4, 0.2, 0.05), dark, [0, 0, s * 0.58], [1, 1, 1]));
      spin.scale.set(rad, rad, w);
      pivot.add(spin);
      root.add(pivot);
      wheels.push({ pivot, spin, front: x > 0, radius: rad });
    }
  }

  // driver: torso, arms, head
  const shirt = toon(ch.dark === '#111111' || ch.dark === '#222222' ? '#3d6bff' : ch.accent === '#ffffff' ? '#ff5470' : ch.accent);
  const driver = new THREE.Group();
  driver.position.set(-6, 17, 0);
  driver.add(part(geo.sphere, shirt, [0, 8, 0], [6.5, 8, 8], INK));
  for (const s of [-1, 1]) {
    const arm = part(geo.cyl, shirt, [5, 10, s * 5.5], [1.8, 9, 1.8], 0, [s * 0.25, 0, -1.25]);
    driver.add(arm);
    driver.add(part(geo.sphere, toon(ch.face), [9.5, 6.5, s * 4.5], [2.1, 2.1, 2.1], INK));
  }
  const head = buildHead(ch);
  head.position.set(1, 25, 0);
  driver.add(head);
  body.add(driver);

  // boost flames
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa020, transparent: true, opacity: 0.9 });
  const flameCore = new THREE.MeshBasicMaterial({ color: 0xfff6a0 });
  const flames = new THREE.Group();
  for (const s of [-1, 1]) {
    flames.add(part(geo.cone, flameMat, [-33, 17, s * 5], [3.2, 14, 3.2], 0, [0, 0, Math.PI / 2]));
    flames.add(part(geo.cone, flameCore, [-30, 17, s * 5], [1.8, 8, 1.8], 0, [0, 0, Math.PI / 2]));
  }
  flames.visible = false;
  body.add(flames);

  // blob shadow
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 20), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(30, 20, 1);
  shadow.position.y = 1.2;
  root.add(shadow);

  root.userData = { body, wheels, steeringWheel, head, driver, flames, exhausts, ch, skin };
  return root;
}

/** Animate a kart model from simulation state. */
export function poseKart(model, k, dt, time) {
  const u = model.userData;
  const steer = k.steerVis || 0;
  for (const w of u.wheels) {
    w.spin.rotation.z -= (k.speed || 0) * dt / w.radius;
    if (w.front) w.pivot.rotation.y = steer * 0.45;
  }
  u.steeringWheel.rotation.x = -steer * 0.9;
  u.head.rotation.y = steer * 0.35;
  u.head.rotation.z = Math.sin(time * 3 + (k.x || 0) * 0.01) * 0.05;
  // body lean / bounce / drift yaw / spin-out
  const moving = Math.abs(k.speed || 0) > 20;
  u.body.position.y = moving ? Math.abs(Math.sin(time * 22)) * 0.8 : 0;
  u.body.rotation.x = -steer * 0.08 - (k.drifting ? k.driftDir * 0.1 : 0);
  let yaw = k.drifting ? k.driftDir * 0.35 : 0;
  if (k.spin > 0) yaw += k.spin * 14;
  u.body.rotation.y = -yaw;
  u.flames.visible = k.boost > 0;
  if (u.flames.visible) u.flames.scale.set(0.8 + Math.random() * 0.5, 1, 1);
}
