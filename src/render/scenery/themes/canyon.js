// Dusty Canyon
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#d9583b', b: '#fdeccb', c: '#2fa9a4', post: '#9c5f3f', ink: '#5b2f3a' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#fff0c8', tint2: '#ffd2a0', n: 700, size: 4, fall: 10, rise: true, sway: 34 }, // drifting specks in the air
  sky: { top: '#5a8fdc', mid: '#f6b98c', bot: '#ffe3b8', glow: '#ffe2a6', wisps: 0.5, wisp: '#ffe9d6' },
  fog: ['#f9cfa4', 1000, 5000], hemi: ['#ffeedd', '#d99a6c', 1.2], sunCol: '#ffe9c4', sunK: 2.1, shade: '#8f6fb4', rim: '#ffd9a0',
  ground: { a: '#edb877', b: '#f4cb8e', c: '#de9f66', detail: 'sand', tile: 330, k: 0.5 },
  verge: '#f8ddb0',
  water: { deep: '#3fa9b8', light: '#a8ecdf', foam: '#ffffff' },
  pit: { top: '#e2a066', mid: '#c96f52', low: '#7c4d7e' },
  bank: '#edb877', bankTop: '#f8ddb0',
  clouds: { n: 12, lit: '#fff3e2', under: '#e0a6b4', y: [0.10, 0.36] },
  horizon: [
    { R: 5600, top: '#d9a3b4', h: (a, n) => 120 + 700 * Math.min(1, Math.max(0, (n(15, 1) - 0.45) * 5)) + 60 * n(40, 2) },
    { R: 5100, top: '#e09a86', h: (a, n) => 60 + 480 * Math.min(1, Math.max(0, (n(19, 3) - 0.55) * 7)) + 40 * n(50, 4) },
  ],
  terrain: { start: 430, amp: 150, rim: 220 },
};

function mesa(B, x, z, s, cols, r) {
  at(B, x, z, r() * 6, s, () => {
    const tiers = 4 + Math.floor(r() * 3);
    let y = 0, rad = 150 + r() * 70;
    for (let k = 0; k < tiers; k++) {
      const h = 60 + r() * 60, top = rad * (k === tiers - 1 ? 0.97 : 0.82);
      B.cyl(cols[k % cols.length], rad, top, h, 0, y, 0, { seg: 12, j: 0.02 });
      y += h; rad = top * 0.9;
    }
    B.cyl(cols[0], rad * 1.05, rad * 1.02, 8, 0, y, 0, { seg: 12 }); // cap
    B.cyl('#bfeab6', rad * 0.9, rad * 0.9, 5, 0, y + 7, 0, { seg: 12 }); // grassy hat
  });
}
function saguaro(B, s, r) {
  const g = '#86dcae', g2 = '#9ae8bd';
  B.cyl(g, 10 * s, 9 * s, 90 * s, 0, 0, 0); B.sph(g2, 9 * s, 0, 90 * s, 0);
  for (const [dir, h] of [[1, 34], [-1, 52]]) {
    B.cyl(g, 6 * s, 6 * s, 24 * s, dir * 16 * s, h * s, 0, { rz: -dir * Math.PI / 2 * 0 }); // stub (vertical)
    B.cyl(g, 5.5 * s, 5.5 * s, 22 * s, dir * 22 * s, (h + 5) * s, 0, {});
    B.sph(g2, 5.5 * s, dir * 22 * s, (h + 27) * s, 0);
    B.cyl(g, 5 * s, 5 * s, 24 * s, dir * 11 * s, h * s, 0, { rz: -dir * Math.PI / 2 });
    B.sph(PAL.gum, 4 * s, dir * 22 * s, (h + 30) * s, 0, 1, 0.6, 1);
  }
  B.sph(PAL.gum, 5 * s, 0, 96 * s, 0, 1, 0.7, 1); B.sph(PAL.lemon, 2.4 * s, 0, 98 * s, 0);
}
function barrel(B, s) { B.sph('#8fe0b0', 20 * s, 0, 16 * s, 0, 1, 0.9, 1); for (let k = 0; k < 6; k++) B.sph(PAL.gum, 4 * s, Math.cos(k) * 7 * s, 33 * s, Math.sin(k) * 7 * s, 1, 0.6, 1); }
function trestle(B, ctxRef, f, s, side, len) {
  // straight bridge along the local x axis, 4 pillars high
  at(B, f.x, f.z, -f.a, 1, () => {
    const H = 120;
    for (let x = 0; x <= len; x += 50) {
      for (const z of [-14, 14]) B.cyl('#c9976f', 5, 4, H, x, 0, z, { seg: 6 });
      B.box('#c9976f', 2.6, 80, 2.6, x + 25, 12, 0, { rz: 0 });
      for (const sg of [-1, 1]) { B.box('#d9a782', 50, 3, 3, x + 25, 60, sg * 14, { rz: 0.7 }); B.box('#d9a782', 50, 3, 3, x + 25, 60, sg * 14, { rz: -0.7 }); }
    }
    B.box('#bfeff0', len + 200, 0.5, 80, len / 2, 0.6, 0, { glow: true }); B.box('#f9e0b8', len + 200, 0.4, 150, len / 2, 0.3, 0);
    B.box('#e8c29a', len + 50, 6, 44, len / 2, H, 0);
    B.box('#b9a2d8', len + 50, 2.4, 3, len / 2, H + 6, -14); B.box('#b9a2d8', len + 50, 2.4, 3, len / 2, H + 6, 14);
    for (let x = 0; x < len; x += 8) B.box('#9c7a68', 2, 1.6, 40, x, H + 5, 0);
  });
}

export function build(ctx, B, anim, scene, look) {
  const r = ctx.rnd;
  const strata = [['#ffb59a', '#f7c9a4', '#f09c86', '#ffd9b4'], ['#f7c9a4', '#ffb08f', '#ffd9b4', '#e99a8a'], ['#ffc7b5', '#f3a98f', '#ffdcc0', '#e8a0a0']];
  // near: boulders, barrel cacti, desert flowers
  ctx.beside(4.4, 58, 130, (x, z, a, i) => {
    const q = r(), s = 0.8 + r() * 0.8;
    if (q < 0.34) at(B, x, z, r() * 6, s, () => rock(B, pick(r, ['#e8b89a', '#f0c6a4', '#d9a58f']), s * 1.2, '#f6d3b8'));
    else if (q < 0.55) at(B, x, z, r() * 6, 1, () => barrel(B, s));
    else if (q < 0.8) for (let k = 0; k < 3; k++) at(B, x + (r() - 0.5) * 36, z + (r() - 0.5) * 36, 0, 1, () => flower(B, pick(r, [PAL.gum, PAL.lilac, PAL.peach]), PAL.lemon, s * 1.5, '#86d49a'));
    else at(B, x, z, r() * 6, s, () => { B.sph('#e8c8a0', 11 * s, 0, 8, 0, 1.4, 0.6, 1); });
  });
  B.lo = true;
  ctx.beside(8, 140, 520, (x, z) => {
    const q = r(), s = 0.9 + r() * 0.8;
    if (q < 0.5) at(B, x, z, r() * 6, 1, () => saguaro(B, s, r));
    else if (q < 0.8) at(B, x, z, r() * 6, s, () => { for (let k = 0; k < 3; k++) B.at((k - 1) * 36, 0, (r() - 0.5) * 30, 0, 1, () => rock(B, pick(r, ['#e8b89a', '#f0c6a4']), 1.8 + r(), '#f6d3b8')); });
    else B.at(x, 0, z, r() * 6, s, () => { B.sph('#f7d6aa', 70 * s, 0, 0, 0, 1.6, 0.34, 1.2); B.sph('#f7d6aa', 50 * s, 90 * s, 0, 30 * s, 1.4, 0.3, 1); });
  });
  // train trestle with a train on it
  const sp = findSpot(ctx, { lat: 700, len: 52, avoid: [], maxCurv: 0.2, clearance: 360 });
  if (sp) {
    const len = 52 * 14, f = ctx.frame(sp.i, sp.side * sp.lat);
    trestle(B, null, f, 1, sp.side, len); ctx.mark('trestle', f.x + Math.cos(f.a) * len / 2, f.z + Math.sin(f.a) * len / 2);
    for (let x = 0; x <= len; x += 60) ctx.reserve(f.x + Math.cos(f.a) * x, f.z + Math.sin(f.a) * x, 140);
    const t0 = ctx.frame(sp.i + 26, sp.side * sp.lat), ca = Math.cos(f.a), sa = Math.sin(f.a);
    const trainG = proto((b) => {
      const cols = [PAL.gum, PAL.mint, PAL.lemon, PAL.lilac];
      b.box(PAL.plumL, 40, 16, 26, 0, 0, 0); b.cyl(PAL.sky, 15, 15, 40, -2, 10, 0, { rz: Math.PI / 2 }); b.cyl(PAL.plum, 5, 6, 18, 14, 22, 0); b.sph(PAL.white, 8, 14, 44, 0, 1, 0.7, 1);
      b.box(PAL.gum, 24, 26, 28, -28, 0, 0); b.cone(PAL.lilacD, 18, 12, -28, 26, 0, { seg: 4, ry: Math.PI / 4 });
      for (let k = 0; k < 3; k++) { b.box(cols[k + 1], 36, 22, 26, -68 - k * 44, 0, 0); b.box(PAL.cream, 36, 3, 28, -68 - k * 44, 20, 0); }
    });
    const dir = -1;
    const items = [{ x: f.x, y: 130, z: f.z, ry: -f.a, ph: 0, s: 1.3 }];
    const tr = swarm(trainG, items, (it, t, o) => { const u = (((t * 28) % (len + 700)) - 350); o.x = f.x + ca * u; o.z = f.z + sa * u; o.ry = -f.a; });
    anim.push(tr.update); scene.add(tr.mesh); void dir; void t0;
  }
  // mesas, buttes and arches
  ctx.far(22, 700, 2600, (x, z) => mesa(B, x, z, 1 + r() * 1.1, pick(r, strata), r), 380, 300);
  ctx.far(10, 800, 2600, (x, z) => { const h = 260 + r() * 200; B.cyl('#f4b8a2', 60, 40, h, x, 0, z, { seg: 9 }); B.sph('#f4b8a2', 44, x, h, z, 1, 0.5, 1); B.cyl('#ffd9c0', 62, 62, 14, x, h * 0.4, z, { seg: 9 }); }, 520, 120);
  ctx.far(3, 600, 1100, (x, z, a) => { // rock arch
    at(B, x, z, -a + (r() - 0.5), 1.6, () => {
      for (const s of [-1, 1]) { B.cyl('#ffbea0', 52, 40, 120, 0, 0, s * 95, { seg: 10 }); B.sph('#ffbea0', 42, 0, 120, s * 80, 1, 0.9, 1); }
      B.tor('#ffbea0', 95, 36, 0, 120, 0, { arc: Math.PI, sy: 0.9, ry: Math.PI / 2, seg: 20 });
      B.sph('#bfeab6', 30, 0, 215, 0, 1, 0.3, 1);
    });
    ctx.reserve(x, z, 220);
  }, 900, 240);
  // tumbleweeds rolling along the road side
  const twG = proto((b) => { for (let k = 0; k < 3; k++) b.tor('#e8c49a', 16, 2.4, 0, 0, 0, { ry: (k * Math.PI) / 3, rx: k * 0.7, seg: 12 }); });
  const tw = [];
  for (let k = 0; k < 10; k++) tw.push({ x: 0, y: 17, z: 0, i0: r() * ctx.N, sp: 9 + r() * 6, lat: (r() < 0.5 ? -1 : 1) * (ctx.half + 100 + r() * 120), ph: r() * 6, s: 1 + r() * 0.8 });
  const tws = swarm(twG, tw, (it, t, o) => {
    const i = (it.i0 + t * it.sp) % ctx.N, f = ctx.frame(i, it.lat);
    o.x = f.x; o.z = f.z; o.y = 17 * it.s + Math.abs(Math.sin(t * 2 + it.ph)) * 5; o.rz = t * 3 + it.ph; o.ry = -f.a;
  });
  anim.push(tws.update); scene.add(tws.mesh);
  // windpumps
  const ws = [];
  ctx.far(4, 260, 600, (x, z, a) => {
    at(B, x, z, a, 1.4, () => { for (const [sx, sz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B.cyl('#b79a8d', 2.4, 1.8, 96, sx * 11, 0, sz * 11, { seg: 5 }); B.box('#d9bda8', 32, 4, 32, 0, 62, 0); B.box(PAL.lilac, 8, 14, 3, 0, 94, 12); B.cyl('#a0867a', 6, 6, 12, 0, 96, 0); });
    ws.push({ x: x + Math.sin(a) * 18 * 1.4, y: 114 * 1.4, z: z + Math.cos(a) * 18 * 1.4, ry: a, ph: x, s: 1.4 });
    ctx.reserve(x, z, 50);
  }, 800);
  rotors(anim, scene, ws, { blade: PAL.cream, tip: PAL.peachD, n: 8, len: 40, wide: 9, speed: 1.4 });
  // vultures circling (friendly)
  const fl = []; ctx.far(4, 400, 1000, (x, z) => fl.push({ x, z, R: 220, y: 320, n: 3 }), 900);
  birds(anim, scene, fl, { body: '#fff0e6', tip: PAL.plumL });
}

