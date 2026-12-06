// Karts and drivers: buildKart() assembles a body, four wheels, a driver, and the water / glider / shield extras.
// Kart faces +X, Y is up. One world unit = one physics unit (a kart is roughly 44 long).
import * as THREE from 'three';
import { CHARACTERS, KARTS, SKINS, byId } from '../shared/data.js';
import { bakedGroup, UNLIT } from './toon.js';
import { makeDriver, poseArm, SPL, HEAD_C, SKIN0 } from './chars.js';
import {
  KART_SPEC, WAXIS, WRIM, kartBody, wheelBake, steeringBake, waterBake, propBake, finBake, wingBake, strutGeo, bubbleGeo,
} from './karts.js';

export { makeDriver, poseArm, KART_SPEC };
export { KARTS };

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const approach = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const easeOutBack = (t) => { const c = 1.9; const x = t - 1; return 1 + (c + 1) * x * x * x + c * x * x; };

// shared pieces
const shadowGeo = new THREE.CircleGeometry(1, 24);
const shadowMat = new THREE.MeshBasicMaterial({ color: 0x4a2d5c, transparent: true, opacity: 0.22, depthWrite: false });
const flameGeo = SPL.clone().translate(0, 0, 0);
const flameOuter = new THREE.MeshBasicMaterial({ color: 0xffb38a, transparent: true, opacity: 0.92 });
const flameInner = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
const strutMat = new THREE.MeshBasicMaterial({ color: 0x4a2d5c });
const bubbleFront = new THREE.MeshBasicMaterial({ color: 0xcdeeff, transparent: true, opacity: 0.27, depthWrite: false });
const bubbleBack = new THREE.MeshBasicMaterial({ color: 0xb9a2ff, transparent: true, opacity: 0.16, side: THREE.BackSide, depthWrite: false });
const bubbleShine = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
const starMat = new THREE.MeshBasicMaterial({ color: 0xffe36e });

const WU = new V3(0, 0, 1);
const WV = new V3().crossVectors(WAXIS, WU).normalize();
const _t = new V3();
/** Where a mitten grips the steering wheel rim (driver frame) for wheel angle s (positive = clockwise for the driver). */
export function handTarget(side, s, wheelOff, out = _t) {
  const th = side > 0 ? 0.3 - s : Math.PI - 0.3 - s;
  const c = Math.cos(th) * WRIM, n = Math.sin(th) * WRIM;
  return out.set(
    wheelOff[0] + WU.x * c + WV.x * n,
    wheelOff[1] + WU.y * c + WV.y * n,
    wheelOff[2] + WU.z * c + WV.z * n,
  );
}

/** buildKart(characterId, kartId, skinId) -> Group with userData.head and userData.body. */
export function buildKart(characterId, kartId, skinId) {
  if (!KART_SPEC[kartId] && skinId === undefined) { skinId = kartId; kartId = 'buggy'; } // old (character, skin) form
  const ch = byId(CHARACTERS, characterId);
  const kart = byId(KARTS, kartId);
  const spec = KART_SPEC[kart.id];
  const skin = byId(SKINS, skinId);
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  body.add(bakedGroup(kartBody(kart.id, skin), skin));

  // driver
  const drv = makeDriver(ch.id);
  drv.group.position.set(spec.hip[0], spec.hip[1], 0);
  body.add(drv.group);

  // steering wheel (the mittens follow its rim)
  const wheelOff = [spec.wheelOff[0], spec.wheelOff[1], 0];
  const swOuter = new THREE.Group();
  swOuter.position.set(spec.hip[0] + wheelOff[0], spec.hip[1] + wheelOff[1], 0);
  swOuter.quaternion.setFromUnitVectors(new V3(0, 0, 1), WAXIS);
  const steeringWheel = new THREE.Group();
  steeringWheel.add(bakedGroup(steeringBake(skin), skin));
  swOuter.add(steeringWheel);
  body.add(swOuter);

  // wheels
  const wheels = [];
  for (const w of spec.wheels) {
    for (const side of [1, -1]) {
      const pivot = new THREE.Group();
      pivot.position.set(w.x, w.r, side * w.z);
      const spin = new THREE.Group();
      spin.add(bakedGroup(wheelBake(w.r, w.w, skin), skin));
      pivot.add(spin);
      body.add(pivot);
      wheels.push({ pivot, spin, front: w.front, radius: w.r, x: w.x, z: w.z, side });
    }
  }

  // boost flames
  const flames = new THREE.Group();
  const flameParts = [];
  for (const [ex, ey, ez] of spec.exhaust) {
    for (const side of ez ? [1, -1] : [1]) {
      const o = new THREE.Mesh(flameGeo, flameOuter), i = new THREE.Mesh(flameGeo, flameInner);
      o.position.set(ex, ey, side * ez); i.position.set(ex, ey, side * ez);
      flames.add(o, i);
      flameParts.push({ o, i, x: ex });
    }
  }
  flames.visible = false;
  body.add(flames);

  // water: swim ring, pontoon, propeller and fins
  const water = new THREE.Group();
  water.add(bakedGroup(waterBake(kart.id), SKIN0));
  const [rx, rz] = spec.ring;
  const prop = new THREE.Group();
  prop.position.set(-(rx + 3.2), 7.6, 0);
  prop.add(bakedGroup(propBake(), SKIN0));
  water.add(prop);
  const fins = [];
  for (const side of [1, -1]) {
    const fin = new THREE.Group();
    fin.position.set(-2, 4.6, side * (rz + 1.5));
    if (side < 0) fin.rotation.y = Math.PI;
    fin.add(bakedGroup(finBake(), SKIN0));
    water.add(fin);
    fins.push({ fin, side });
  }
  water.visible = false;
  body.add(water);

  // glider wing: five candy panels on thin lines
  const glider = new THREE.Group();
  const panels = wingBake().map((baked, i) => {
    const g = bakedGroup(baked, SKIN0);
    const pivot = new THREE.Group();
    pivot.add(g);
    glider.add(pivot);
    return { pivot, i };
  });
  const struts = [];
  for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(strutGeo, strutMat); glider.add(m); struts.push(m); }
  glider.visible = false;
  body.add(glider);

  // shield bubble
  const shield = new THREE.Group();
  const R = spec.shield;
  const b1 = new THREE.Mesh(bubbleGeo, bubbleFront), b2 = new THREE.Mesh(bubbleGeo, bubbleBack);
  b1.scale.setScalar(R); b2.scale.setScalar(R * 0.99);
  const shine = new THREE.Mesh(SPL, bubbleShine);
  shine.position.set(R * 0.5, R * 0.55, R * 0.45); shine.scale.set(R * 0.07, R * 0.2, R * 0.06);
  shine.lookAt(0, 0, 0);
  shield.add(b1, b2, shine);
  shield.position.set(0, R * 0.78, 0);
  shield.visible = false;
  body.add(shield);

  // dizzy stars for spin-outs
  const dizzy = new THREE.Group();
  dizzy.position.set(spec.hip[0] + HEAD_C[0], spec.hip[1] + HEAD_C[1] + 14, 0);
  for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(SPL, starMat); s.scale.setScalar(1.6); dizzy.add(s); }
  dizzy.visible = false;
  body.add(dizzy);

  // soft blob shadow on the ground
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.rotation.x = -Math.PI / 2;
  shadow.scale.set(spec.L * 0.62, spec.W * 0.66, 1);
  shadow.position.y = 0.7;
  shadow.renderOrder = 1;
  root.add(shadow);

  const outlines = [];
  root.traverse((o) => { if (o.userData.isInk) outlines.push(o); });
  const phase = (characterId.length * 1.7 + kart.id.length * 0.9) % 6.28;
  root.userData = {
    body, head: drv.head, driver: drv, wheels, steeringWheel, flames, flameParts, water, prop, fins, glider, panels, struts, shield, dizzy,
    shadow, spec, ch, kart, skin, phase, wheelOff, wt: 0, at: 0, st: 0, headY: 0, lastS: 99,
    baseShadow: shadow.scale.clone(), outlines,
  };
  poseKart(root, { speed: 0 }, 0, 0);
  return root;
}

const _a = new V3(), _b = new V3(), _q = new THREE.Quaternion(), _up = new V3(0, 1, 0);
function aimStrut(m, from, to) {
  _a.copy(from); _b.copy(to).sub(_a);
  const len = _b.length();
  m.position.copy(_a);
  m.quaternion.setFromUnitVectors(_up, _b.divideScalar(len || 1));
  m.scale.set(1, len, 1);
}
const _f = new V3(), _g = new V3();

/** Distant karts drop their ink outlines (they would be sub-pixel anyway). */
export function setDetail(model, far) {
  const u = model.userData;
  if (u.far === far) return;
  u.far = far;
  for (const o of u.outlines) o.visible = !far;
  // far karts also drop the steering wheel, arms, tails and scarf (a few pixels at that range)
  u.steeringWheel.parent.visible = !far;
  for (const a of u.driver.arms) a.group.visible = !far;
  if (u.driver.tail) u.driver.tail.visible = !far;
  u.driver.scarfTail.visible = !far;
}

/** Animate a kart model from simulation state (wheels, steering, lean, drift, water boat, glider, shield). */
export function poseKart(model, k, dt, time) {
  const u = model.userData;
  const spec = u.spec;
  const steer = k.steerVis || 0;
  const speed = k.speed || 0, sp = Math.abs(speed);
  const mode = k.mode || 'road';
  u.wt = approach(u.wt, mode === 'water' ? 1 : 0, 6, dt);
  u.at = approach(u.at, mode === 'air' ? 1 : 0, 3.2, dt);
  u.st = approach(u.st, k.shield ? 1 : 0, 9, dt);
  if (dt === 0) { u.wt = mode === 'water' ? 1 : 0; u.at = mode === 'air' ? 1 : 0; u.st = k.shield ? 1 : 0; }
  const wt = u.wt < 0.01 ? 0 : u.wt, at = u.at < 0.01 ? 0 : u.at, ph = u.phase;

  // wheels: roll, steer, fold away in water
  for (const w of u.wheels) {
    w.spin.rotation.z -= speed * dt / w.radius * (1 - 0.5 * at);
    if (w.front) w.pivot.rotation.y = -steer * 0.45;
    w.pivot.position.set(w.x, lerp(w.radius, 3.4, wt), w.side * w.z * lerp(1, 0.5, wt));
    w.pivot.rotation.x = w.side * wt * 1.3;
    w.pivot.scale.setScalar(lerp(1, 0.55, wt));
    w.pivot.visible = wt < 0.96;
  }

  // body bounce, lean, drift tilt, spin-out
  const bounce = sp > 20 ? Math.min(1, sp / 220) * 0.9 : 0;
  let y = Math.abs(Math.sin(time * 22 + ph)) * bounce;
  y += wt * (1.6 + Math.sin(time * 2.6 + ph) * 1.0);
  y += at * Math.sin(time * 1.6 + ph) * 2.4; // slow float on the wind
  u.body.position.y = y;
  const drift = k.drifting ? (k.driftDir || 0) : 0;
  // gliding: bank into turns like a hang glider and pitch with the climb / descent
  if (dt > 0) {
    const vz = (k.z - (u.prevZ ?? k.z)) / dt;
    u.vz = approach(u.vz || 0, mode === 'air' ? vz : 0, 4, dt);
  }
  u.prevZ = k.z || 0;
  u.bank = dt > 0 ? approach(u.bank || 0, at * steer * 0.42, 3, dt) : 0; // +x is forward, +z is right: positive roll dips the right side
  const pitch = at * clamp((u.vz || 0) / 700, -0.16, 0.22);
  u.body.rotation.x = -steer * 0.08 * (1 - at) - drift * 0.12 + wt * Math.sin(time * 1.9 + ph) * 0.05 + u.bank;
  u.body.rotation.z = wt * Math.cos(time * 2.3 + ph) * 0.035 + at * (0.05 + Math.sin(time * 1.4 + ph) * 0.025) + pitch + (k.boost > 0 ? 0.05 : 0);
  let yaw = drift * 0.35;
  if (k.spin > 0) yaw += k.spin * 14;
  u.body.rotation.y = -yaw;

  // driver: head turns into the turn, wheel turns, mittens follow the rim
  const look = clamp(-(steer * 0.55 + drift * 0.3), -0.85, 0.85);
  u.headY = dt > 0 ? approach(u.headY, look, 12, dt) : look;
  const d = u.driver;
  u.head.rotation.y = u.headY;
  u.head.rotation.z = Math.sin(time * 3 + ph) * 0.035 + (k.boost > 0 ? -0.1 : 0) - steer * 0.05;
  u.head.rotation.x = -steer * 0.06 + (sp > 20 ? Math.abs(Math.sin(time * 22 + ph)) * 0.01 : 0);
  const s = steer * 0.9;
  u.steeringWheel.rotation.z = -s;
  if (Math.abs(s - u.lastS) > (u.far ? 0.03 : 0.003)) {
    u.lastS = s;
    for (const arm of d.arms) poseArm(arm, handTarget(arm.side, s, u.wheelOff));
  }
  const gust = clamp(sp / 260, 0, 1);
  if (d.tail) {
    d.tail.rotation.y = Math.sin(time * 6 + ph) * (0.1 + 0.18 * gust) + steer * 0.2;
    d.tail.rotation.z = Math.sin(time * 4.3 + ph) * 0.05 + gust * 0.12;
  }
  d.scarfTail.rotation.z = -0.18 - gust * 0.5 + Math.sin(time * 9 + ph) * (0.05 + 0.1 * gust);
  d.scarfTail.rotation.y = Math.sin(time * 7 + ph) * (0.1 + 0.2 * gust) + steer * 0.2;
  for (const e of d.ears) {
    e.pivot.rotation.x = e.side * (0.2 + Math.sin(time * 5 + ph + e.side) * 0.04);
    e.pivot.rotation.z = -gust * 0.65 - 0.1 + Math.sin(time * 8 + ph) * 0.05 * (0.3 + gust);
  }

  // boost flames
  const fl = u.flames;
  fl.visible = k.boost > 0;
  if (fl.visible) {
    for (const p of u.flameParts) {
      const f = 0.85 + Math.sin(time * 60 + p.x) * 0.15 + Math.random() * 0.15;
      p.o.scale.set(9 * f, 2.6, 2.6); p.o.position.x = p.x - 8 * f;
      p.i.scale.set(5.5 * f, 1.5, 1.5); p.i.position.x = p.x - 5 * f;
    }
  }

  // water boat
  u.water.visible = wt > 0.02;
  if (u.water.visible) {
    u.water.scale.setScalar(Math.max(0.01, easeOutBack(wt)));
    u.prop.rotation.x += dt * (12 + sp * 0.1);
    for (const f of u.fins) f.fin.rotation.x = f.side * Math.sin(time * 4 + ph) * 0.25;
  }

  // glider wing unfolds above the kart
  u.glider.visible = at > 0.02;
  if (u.glider.visible) {
    const e = Math.max(0.001, easeOutBack(at)), H = 56;
    const R = 52;
    for (const p of u.panels) {
      const phi = (p.i - 2) * 0.27 * Math.min(1, e);
      p.pivot.position.set(-6, lerp(14, H, e) + R * (Math.cos(phi) - 1), R * Math.sin(phi));
      p.pivot.rotation.set(phi, 0, 0);
      p.pivot.scale.set(Math.min(1, e), Math.min(1, e), Math.min(1, e));
    }
    const hx = spec.hip[0], hy = spec.hip[1], [mx, my] = spec.mount;
    const top = lerp(14, H - 1.5, e);
    for (let i = 0; i < 4; i++) {
      const side = i % 2 ? -1 : 1;
      if (i < 2) _f.set(mx, my, side * 8); else _f.set(hx - 4, hy + 5, side * 11.5);
      _g.set(-7.5, top, side * (i < 2 ? 5.5 : 9.5));
      aimStrut(u.struts[i], _f, _g);
    }
  }

  // shield bubble
  u.shield.visible = u.st > 0.02;
  if (u.shield.visible) u.shield.scale.setScalar(Math.max(0.01, easeOutBack(Math.min(1, u.st))) * (1 + Math.sin(time * 5 + ph) * 0.025));

  // dizzy stars
  u.dizzy.visible = k.spin > 0;
  if (u.dizzy.visible) u.dizzy.children.forEach((s2, i) => { const a = time * 7 + (i * Math.PI * 2) / 3; s2.position.set(Math.cos(a) * 9, Math.sin(a * 2) * 1.2, Math.sin(a) * 9); });

  // shadow stays on the ground below a jumping kart
  const z = k.z || 0;
  u.shadow.position.y = 0.7 - z;
  u.shadow.visible = wt < 0.5;
  const sh = 1 / (1 + z / 90);
  u.shadow.scale.set(u.baseShadow.x * sh, u.baseShadow.y * sh, 1);
}
