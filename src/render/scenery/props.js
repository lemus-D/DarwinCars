// Reusable pastel prop builders and animated swarms used by the course themes.
import * as THREE from 'three';
import { PAL, PASTELS, proto, swarm, mulberry } from './kit.js';

const TAU = Math.PI * 2;
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];

export const bush = (b, cols, s = 1) => { b.sph(cols[0], 17 * s, 0, 11 * s, 0, 1.2, 0.8, 1); b.sph(cols[1], 12 * s, 14 * s, 9 * s, 6 * s); b.sph(cols[2] || cols[0], 11 * s, -13 * s, 8 * s, -4 * s); };
export const roundTree = (b, trunk, cols, s = 1) => {
  b.cyl(trunk, 9 * s, 6.5 * s, 46 * s, 0, 0, 0);
  b.sph(cols[0], 44 * s, 0, 68 * s, 0, 1, 0.9, 1);
  b.sph(cols[1], 30 * s, 24 * s, 58 * s, 8 * s); b.sph(cols[2] || cols[1], 28 * s, -22 * s, 62 * s, -6 * s);
  b.sph(cols[3] || cols[0], 24 * s, 2 * s, 96 * s, 4 * s);
};
export const pine = (b, cols, snow, s = 1) => {
  b.cyl('#b88e72', 8 * s, 6 * s, 26 * s, 0, 0, 0);
  const layers = [[58, 70, 22], [46, 62, 62], [34, 54, 100], [22, 46, 134]];
  layers.forEach(([r, h, y], k) => {
    b.cone(cols[k % cols.length], r * s, h * s, 0, y * s, 0, { seg: 9 });
    if (snow) b.cone(snow, r * 0.72 * s, h * 0.5 * s, 0, (y + h * 0.5) * s, 0, { seg: 9 });
  });
  b.sph(PAL.lemon, 7 * s, 0, 184 * s, 0);
};
export const flower = (b, petal, centre, s = 1, stem = '#7fd08a') => {
  b.cyl(stem, 1.8 * s, 1.5 * s, 22 * s, 0, 0, 0, { seg: 5 });
  b.sph(petal, 8.5 * s, 0, 25 * s, 0, 1, 0.55, 1);
  b.sph(centre, 4.4 * s, 0, 28 * s, 0);
};
export const mushroom = (b, cap, s = 1) => {
  b.cyl(PAL.cream, 8 * s, 6.5 * s, 26 * s, 0, 0, 0);
  b.hemi(cap, 26 * s, 0, 22 * s, 0, 1, 0.8, 1);
  b.cyl('#e9d8ee', 26 * s, 24 * s, 3 * s, 0, 20 * s, 0, { seg: 12 });
  for (const [x, z, r] of [[0, 0, 5.5], [12, 8, 4], [-11, 9, 4.5]]) b.sph(PAL.white, r * s, x * s, (r > 5 ? 39.5 : 36 + Math.max(0, 4 - Math.hypot(x, z) / 8)) * s, z * s, 1, 0.5, 1);
};
export const rock = (b, col, s = 1, col2) => { b.sph(col, 20 * s, 0, 8 * s, 0, 1.15, 0.7, 1); b.sph(col2 || col, 13 * s, 16 * s, 5 * s, 6 * s, 1, 0.7, 1); };
export const haybale = (b, col, s = 1) => { b.cyl(col, 17 * s, 17 * s, 24 * s, 0, 0, -12 * s, { rx: Math.PI / 2 }); b.tor('#e8b45a', 17 * s, 1.6 * s, 0, 17 * s, -3 * s); b.tor('#e8b45a', 17 * s, 1.6 * s, 0, 17 * s, 3 * s); };

/** Pastel hot-air balloons that bob and drift (instanced). */
export function hotAirBalloons(anim, scene, spots) {
  const g = proto((b) => {
    b.sph('#ffffff', 56, 0, 0, 0, 1, 1.18, 1);
    b.tor(PAL.cream, 56, 3, 0, -4, 0, { sy: 1.18 * 0.5, ry: 0 });
    b.cyl(PAL.plumL, 14, 12, 14, 0, -108, 0, { seg: 8 });
    for (const [x, z] of [[8, 8], [-8, 8], [8, -8], [-8, -8]]) b.cyl(PAL.plum, 0.9, 0.9, 40, x * 0.9, -96, z * 0.9, { seg: 4 });
    b.cone('#ffffff', 22, 30, 0, -78, 0, { rx: Math.PI, seg: 8 });
  });
  const rnd = mulberry(321);
  const items = spots.map((p, i) => ({ ...p, color: PASTELS[i % 6], ph: rnd() * 6, ry: rnd() * 6, s: p.s || 1 }));
  const s = swarm(g, items, (it, t, o) => { o.y = it.y + Math.sin(t * 0.5 + it.ph) * 12; o.x = it.x + Math.sin(t * 0.07 + it.ph) * 40; o.ry = it.ry + t * 0.05; });
  anim.push(s.update); scene.add(s.mesh);
}

/** Flapping birds circling over points. */
export function birds(anim, scene, flocks, { body = PAL.white, tip = PAL.plum } = {}) {
  const bodyG = proto((b) => { b.sph(body, 6, 0, 0, 0, 1.6, 0.8, 0.8); b.sph(body, 4, 9, 2, 0); b.cone(PAL.peachD, 1.6, 4, 13, 2, 0, { rz: -Math.PI / 2, seg: 5 }); b.cone(body, 3, 9, -9, 0, 0, { rz: Math.PI / 2, seg: 4 }); });
  const wingL = proto((b) => { b.sph(body, 6, 0, 0, -9, 1, 0.18, 1.7); b.sph(tip, 3, 0, 0, -18, 1, 0.18, 1.3); });
  const wingR = proto((b) => { b.sph(body, 6, 0, 0, 9, 1, 0.18, 1.7); b.sph(tip, 3, 0, 0, 18, 1, 0.18, 1.3); });
  const items = [];
  const rnd = mulberry(77);
  for (const f of flocks) for (let k = 0; k < f.n; k++) items.push({ cx: f.x, cz: f.z, R: f.R * (0.7 + rnd() * 0.6), y: f.y + rnd() * 40, ph: rnd() * TAU, sp: (0.12 + rnd() * 0.08) * (rnd() < 0.5 ? 1 : -1), s: 1.6 + rnd() * 0.8, fl: 5 + rnd() * 2 });
  const place = (it, t, o) => {
    const a = it.ph + t * it.sp;
    o.x = it.cx + Math.cos(a) * it.R; o.z = it.cz + Math.sin(a) * it.R; o.y = it.y + Math.sin(t * 0.8 + it.ph) * 8;
    o.ry = -a + (it.sp > 0 ? Math.PI : 0) + Math.PI / 2 * (it.sp > 0 ? -1 : 1) + Math.PI;
    o.s = it.s;
  };
  const mk = (geom, sign) => swarm(geom, items.map((i) => ({ ...i, x: 0, y: 0, z: 0 })), (it, t, o) => { place(it, t, o); o.rx = sign * Math.sin(t * it.fl + it.ph) * 0.7; });
  for (const [g, sg] of [[bodyG, 0], [wingL, 1], [wingR, -1]]) { const s = mk(g, sg); anim.push(s.update); scene.add(s.mesh); }
}

/** Spinning rotor (windmill sails, windpumps): hub at the swarm item's position, turning around its facing axis. */
export function rotors(anim, scene, items, { blade = PAL.cream, tip = PAL.gum, n = 4, len = 96, wide = 15, speed = 0.7 } = {}) {
  const g = proto((b) => {
    b.sph(PAL.plum, 8, 0, 0, 0);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * TAU;
      b.box(blade, wide, len, 2.6, 0, 0, 0, { rz: a });
      b.box(tip, wide * 0.8, len * 0.22, 3.2, -Math.sin(a) * len * 0.78, Math.cos(a) * len * 0.78, 0.2, { rz: a });
    }
  });
  // box() with rz rotates around its base; the hub sits at the box base so n blades radiate out
  const s = swarm(g, items.map((i) => ({ ...i, rz: 0 })), (it, t, o) => { o.rz = t * speed * (it.dir || 1) + it.ph; o.s = it.s || 1; });
  anim.push(s.update); scene.add(s.mesh);
}

export function rainbow(b, x, z, ry, R = 900, s = 1) {
  const cols = ['#ff9ec4', '#ffbe96', '#ffe98a', '#a8f0c6', '#9bd8ff', '#b9a2ff'];
  b.at(x, 0, z, ry, s, () => {
    cols.forEach((c, k) => b.tor(c, R - k * 30, 18, 0, -20, 0, { arc: Math.PI, seg: 40 }));
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) b.sph('#ffffff', 90 - k * 8, sx * (R - 100) + (k - 1.5) * 50 * sx * 0.6, 20, (k - 1.5) * 30, 1.3, 0.8, 1);
  });
}

export function hill(b, x, z, r, h, cols) { b.sph(cols[0], r, x, 0, z, 1, h / r, 1); if (cols[1]) b.sph(cols[1], r * 0.5, x + r * 0.35, h * 0.35, z + r * 0.2, 1, h / r * 0.9, 1); }
export function cloudPuff(b, x, y, z, s = 1, col = '#ffffff') { for (let k = 0; k < 4; k++) b.sph(col, (36 + (k % 2) * 12) * s, x + (k - 1.5) * 44 * s, y + (k % 2) * 12 * s, z, 1.2, 0.85, 1); }
export { pick };
