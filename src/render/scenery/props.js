// Reusable prop builders and birds used by the course themes.
import { PAL, proto, swarm, mulberry } from './kit.js';

const TAU = Math.PI * 2;

/** Leafy tree. cols: [shade, light, ...]. o: puff options, e.g. {cell: LEAF.blossom} */
export const roundTree = (b, trunk, cols, s = 1, o) => {
  const c = [cols[0], cols[1] || cols[0]]; // [shade, light]
  b.lathe(trunk, [[13 * s, -2], [8.5 * s, 7 * s], [6.6 * s, 26 * s], [6 * s, 46 * s], [8 * s, 58 * s]]);
  b.puff(c, 40 * s, 0, 76 * s, 0, 1.05, 0.88, 1.05, o);
  b.puff(c, 26 * s, 27 * s, 62 * s, 9 * s, 1, 0.85, 1, o); b.puff(c, 24 * s, -25 * s, 65 * s, -8 * s, 1, 0.85, 1, o);
  b.puff(c, 24 * s, 3 * s, 104 * s, 3 * s, 1, 0.9, 1, o);
};
/** Two rocks leaning together. */
export const rock = (b, col, s = 1, col2) => { const q = Math.floor(b.rnd() * 5); b.blob([col, col2 || col], 19 * s, 0, 6 * s, 0, 1.2, 0.75, 1, { seed: q, rough: 0.3 }); b.blob([col, col2 || col], 11 * s, 18 * s, 3 * s, 8 * s, 1.1, 0.75, 1, { seed: q + 1, rough: 0.3 }); };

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
