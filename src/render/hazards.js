// Candy-pastel hazard visuals: oil puddle, zap orb, buzzy bee, rain cloud, plus wake rings.
import * as THREE from 'three';
import { Bake, bakedGroup, tubeGeo } from './toon.js';
import { SPH, SPL, drop } from './chars.js';

const mats = new Map();
const basic = (color, opacity = 1, extra = {}) => {
  const k = color + opacity + JSON.stringify(extra);
  if (!mats.has(k)) mats.set(k, new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, ...extra }));
  return mats.get(k);
};
const disc = new THREE.CircleGeometry(1, 28);
const INK = '#3d2a4d', EYE = '#33203f';

export function oilSlick() {
  const g = new THREE.Group();
  const flat = new THREE.Group();
  flat.rotation.x = -Math.PI / 2;
  g.add(flat);
  const add = (geo, mat, x, y, sx, sy, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, 1); flat.add(m); return m; };
  const dark = basic('#5a3d6e');
  const blobs = [[0, 0, 30, 28], [15, 9, 19, 17], [-17, 6, 17, 18], [6, -18, 18, 16], [-9, -15, 14, 13], [23, -6, 12, 11]];
  blobs.forEach(([x, y, rx, ry], i) => add(disc, dark, x, y, rx, ry, i * 0.03));
  add(disc, basic('#b9a2ff', 0.7), -6, 6, 15, 8, 0.3);
  add(disc, basic('#7fe0c0', 0.65), 4, 0, 10, 5.5, 0.34);
  add(disc, basic('#ff8fc7', 0.65), 10, -7, 7, 4, 0.38);
  add(disc, basic('#ffffff', 0.85), -12, 12, 5, 2.2, 0.42).rotation.z = 0.5;
  for (const [x, y, r] of [[12, 12, 3.4], [-4, -10, 2.6], [20, -1, 2.2]]) {
    add(disc, basic('#8d6aa6'), x, y, r, r, 0.45);
    add(disc, basic('#ffffff', 0.9), x - r * 0.3, y + r * 0.3, r * 0.3, r * 0.3, 0.5);
  }
  g.userData.update = (t) => { flat.scale.set(1 + Math.sin(t * 2) * 0.015, 1 + Math.cos(t * 2.3) * 0.015, 1); };
  return g;
}

export function zapOrb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(8, 20, 14), basic('#fff6b8')));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(14, 20, 14), basic('#8fd3ff', 0.35, { depthWrite: false })));
  const rings = [];
  ['#ffffff', '#ffe36e', '#ff8fc7'].forEach((c, i) => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(14, 1.1, 8, 28), basic(c));
    r.rotation.set(i * 1.05, i * 2, 0);
    g.add(r); rings.push(r);
  });
  const sparks = [];
  for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(SPL, basic(i % 2 ? '#ffe36e' : '#ffffff')); s.scale.setScalar(2.2); g.add(s); sparks.push(s); }
  g.userData.update = (t) => {
    rings.forEach((r, i) => { r.rotation.x += 0.05 * (i + 1); r.rotation.y += 0.04; });
    sparks.forEach((s, i) => { const a = t * 6 + (i * Math.PI) / 2; s.position.set(Math.cos(a) * 17, Math.sin(a * 1.7) * 6, Math.sin(a) * 17); });
    g.scale.setScalar(1 + Math.sin(t * 30) * 0.08);
  };
  return g;
}

let beeBaked;
export function buzzyBee() {
  if (!beeBaked) {
    const b = new Bake();
    const stripe = (x) => (x > -5.2 && x < 3.4 && Math.floor((x + 5.2) / 2.1) % 2 === 1 ? '#4a2d5c' : '#ffe36e');
    b.add(SPH, { s: [7.0, 6.0, 6.0], c: stripe, ink: 0.7 });
    for (const s of [1, -1]) {
      b.add(SPL, { p: [5.4, 1.6, s * 2.7], s: [0.9, 1.8, 1.4], c: EYE, ch: 'unlit' });
      b.add(SPL, { p: [6.0, 2.3, s * 2.4], s: [0.4, 0.6, 0.6], c: '#ffffff', ch: 'unlit' });
      b.add(SPL, { p: [5.2, -1.2, s * 4.0], s: [0.5, 1.2, 1.6], c: '#ff9fbd', ch: 'unlit' });
      b.rod([4.2, 5.2, s * 1.4], [7.4, 9.6, s * 3.0], 0.5, { c: '#4a2d5c' });
      b.add(SPH, { p: [7.7, 10.1, s * 3.1], s: 1.3, c: '#ff8fc7', ink: 0.3 });
    }
    const mo = [-1, 0, 1].map((u) => new THREE.Vector3(6.6 - u * u * 0.3, -1.2 - 0.0 + u * u * 0.5, u * 1.3));
    b.add(tube(mo), { c: EYE, ch: 'unlit' });
    b.add(drop(0.7), { p: [-8.6, -0.4, 0], r: [0, 0, Math.PI / 2], s: [1.2, 2.6, 1.2], c: '#4a2d5c', ink: 0.4 });
    beeBaked = b.finish();
  }
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.add(bakedGroup(beeBaked, null));
  const wings = [];
  for (const s of [1, -1]) {
    const pivot = new THREE.Group();
    pivot.position.set(-1.0, 5.6, s * 2.0);
    const w = new THREE.Mesh(SPL, basic('#ffffff', 0.78, { side: THREE.DoubleSide, depthWrite: false }));
    w.scale.set(3.4, 0.35, 4.6);
    w.position.set(-0.5, 0.4, s * 4.4);
    pivot.add(w);
    body.add(pivot);
    wings.push({ pivot, s });
  }
  g.add(body);
  g.scale.setScalar(1.7);
  g.userData.update = (t) => { for (const w of wings) w.pivot.rotation.x = w.s * (0.25 + Math.sin(t * 50) * 0.55); body.position.y = Math.sin(t * 6) * 1.2; };
  return g;
}
function tube(pts) { return tubeGeo({ pts, rings: 10, segs: 6, radius: () => 0.32 }); }

let cloudBaked, dropGeo;
export function rainCloud() {
  if (!cloudBaked) {
    const b = new Bake();
    const under = (x, y) => (y < -2.2 ? '#cbc5ec' : '#f0eeff');
    for (const [x, y, z, r] of [[0, 0, 0, 9.5], [-10, -2.5, 2, 7.4], [10, -2, -1, 7.8], [-3.5, 5.5, 0.5, 7.5], [5.5, 4.5, 3, 6.4], [-5, -3, -5, 6.5], [4, -3, 5, 6.2]]) {
      b.add(SPH, { p: [x, y, z], s: r, c: under, ink: 0.7 });
    }
    for (const s of [1, -1]) {
      b.add(SPL, { p: [9.2, 1.4, s * 3.4], s: [0.8, 1.7, 1.3], c: EYE, ch: 'unlit' });
      b.add(SPL, { p: [9.8, 2.1, s * 3.1], s: [0.4, 0.55, 0.55], c: '#ffffff', ch: 'unlit' });
      b.add(SPL, { p: [8.8, -1.2, s * 5.4], s: [0.5, 1.2, 1.7], c: '#ff9fbd', ch: 'unlit' });
      // worried brows
      b.add(tubeGeo({ pts: [new THREE.Vector3(9.4, 3.9 - 0.4 * s * 0, s * 2.0), new THREE.Vector3(9.6, 4.4, s * 3.4), new THREE.Vector3(9.4, 4.9, s * 4.8)], rings: 8, segs: 6, radius: () => 0.3 }), { c: EYE, ch: 'unlit' });
    }
    const fr = [-1, -0.5, 0, 0.5, 1].map((u) => new THREE.Vector3(9.5 - u * u * 0.6, -2.2 - u * u * 0.9, u * 2.2));
    b.add(tubeGeo({ pts: fr, rings: 12, segs: 6, radius: () => 0.34 }), { c: EYE, ch: 'unlit' });
    cloudBaked = b.finish();
    dropGeo = drop(0.75).clone().rotateZ(Math.PI); // tip pointing down
  }
  const g = new THREE.Group();
  const puff = new THREE.Group();
  puff.add(bakedGroup(cloudBaked, null));
  g.add(puff);
  const drops = [];
  for (let i = 0; i < 9; i++) {
    const d = new THREE.Mesh(dropGeo, basic(i % 3 ? '#8fd3ff' : '#b9e6ff'));
    d.scale.set(1.5, 2.7, 1.5);
    g.add(d); drops.push(d);
  }
  g.scale.setScalar(1.35);
  g.userData.update = (t) => {
    puff.position.y = Math.sin(t * 2.4) * 1.4;
    drops.forEach((d, i) => {
      const f = ((t * 0.9 + i * 0.37) % 1);
      d.position.set(Math.cos(i * 2.4) * 10, -9 - f * 30, Math.sin(i * 2.4) * 8);
      d.scale.y = 2.7 * (1 - f * 0.4);
      d.visible = f < 0.97;
    });
  };
  return g;
}

// ring that expands and fades on the water
const ringGeo = new THREE.RingGeometry(0.72, 1, 36).rotateX(-Math.PI / 2);
export function makeRipples(scene, n = 24) {
  const rings = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }));
    m.visible = false; m.renderOrder = 2;
    scene.add(m);
    rings.push({ m, life: 0, max: 1 });
  }
  let next = 0;
  return {
    emit(x, y, z, size = 18, life = 0.9) {
      const r = rings[next]; next = (next + 1) % n;
      r.life = r.max = life; r.size = size; r.m.position.set(x, y, z); r.m.visible = true;
    },
    update(dt) {
      for (const r of rings) {
        if (r.life <= 0) { r.m.visible = false; continue; }
        r.life -= dt;
        const t = 1 - Math.max(0, r.life) / r.max;
        r.m.scale.setScalar(4 + r.size * t);
        r.m.material.opacity = 0.7 * (1 - t) * (1 - t);
      }
    },
  };
}

// Boom Bomb: a round candy bomb with a sparkling fuse; it swells and blinks while the fuse burns
export function boomBomb() {
  const g = new THREE.Group();
  const body = new THREE.Group();
  body.add(new THREE.Mesh(new THREE.SphereGeometry(13, 22, 16), basic('#6b4887')));
  const band = new THREE.Mesh(new THREE.TorusGeometry(13.2, 1.8, 8, 30), basic('#ff8fc7'));
  band.rotation.x = Math.PI / 2;
  body.add(band);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 8), basic('#ffffff', 0.85));
  shine.position.set(-5, 6, 6);
  body.add(shine);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 5, 4, 12), basic('#ffe36e'));
  cap.position.y = 13.5;
  body.add(cap);
  const fuse = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 7, 6), basic('#4a2d5c'));
  fuse.position.set(1.5, 18, 0); fuse.rotation.z = -0.4;
  body.add(fuse);
  const spark = new THREE.Mesh(SPL, basic('#ffe36e'));
  spark.position.set(3.2, 22, 0);
  body.add(spark);
  for (const s of [1, -1]) { // a cheeky face
    const eye = new THREE.Mesh(SPL, basic('#ffffff'));
    eye.scale.set(1.6, 2.4, 1); eye.position.set(s * 4, 2, 12.3);
    body.add(eye);
  }
  g.add(body);
  const flash = basic('#ff5d73');
  const base = body.children[0].material;
  g.userData.update = (t) => {
    spark.scale.setScalar(2 + Math.sin(t * 40) * 0.8);
    spark.rotation.y = t * 9;
    const lit = g.userData.landed;
    const blink = lit && Math.sin(t * 28) > 0;
    body.children[0].material = blink ? flash : base;
    body.scale.setScalar(lit ? 1 + Math.abs(Math.sin(t * 14)) * 0.12 : 1);
    if (!lit) body.rotation.x = t * 7;
  };
  return g;
}

// expanding shock ring for explosions
const shockGeo = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
export function makeShocks(scene, n = 6) {
  const list = [];
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: 0xffe36e, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.visible = false; scene.add(m); list.push({ m, life: 0 });
  }
  let next = 0;
  return {
    emit(x, y, z, size = 110, color = 0xffe36e) { const s = list[next]; next = (next + 1) % n; s.life = 0.5; s.size = size; s.m.material.color.set(color); s.m.position.set(x, y, z); s.m.visible = true; },
    update(dt) {
      for (const s of list) {
        if (s.life <= 0) { s.m.visible = false; continue; }
        s.life -= dt;
        const t = 1 - Math.max(0, s.life) / 0.5;
        s.m.scale.setScalar(10 + s.size * Math.sqrt(t));
        s.m.material.opacity = 0.9 * (1 - t);
      }
    },
  };
}
