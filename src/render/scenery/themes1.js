// Course themes, part 1: Sunny Meadow, Dusty Canyon, Frosty Peaks.
import * as THREE from 'three';
import { PAL, PASTELS, proto, swarm, mulberry, findSpot } from './kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from './props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);

// ============================================================ MEADOW
function windmill(B, anim, rotorItems, x, z, ry, s) {
  at(B, x, z, ry, s, () => {
    B.cyl('#ffffff', 40, 40, 6, 0, 0, 0); // plinth
    B.cyl(PAL.cream, 38, 25, 150, 0, 6, 0, { seg: 14 });
    for (const y of [38, 78, 118]) B.cyl(PAL.gum, 38 - (y / 150) * 13 + 1.2, 38 - (y / 150) * 13 + 1.2, 7, 0, y, 0, { seg: 14 });
    B.cone(PAL.lilac, 34, 46, 0, 150, 0, { seg: 14 }); B.sph(PAL.lemon, 6, 0, 200, 0);
    B.box(PAL.lilacD, 20, 34, 3, 0, 6, 35.5 * 0.96 - 2); B.sph(PAL.lemon, 6, 0, 100, 29, 1, 1.2, 0.5);
    B.cyl(PAL.plumL, 5, 5, 14, 0, 126, 28, { rx: Math.PI / 2 });
  });
  const hx = x + Math.sin(ry) * 40 * s, hz = z + Math.cos(ry) * 40 * s;
  rotorItems.push({ x: hx, y: 127 * s, z: hz, ry, ph: x * 0.01, s, dir: 1 });
}
function farm(B, x, z, ry, s, ctx) {
  at(B, x, z, ry, s, () => {
    // farmhouse
    B.box(PAL.cream, 96, 54, 80, 0, 0, 0); B.box(PAL.peachD, 100, 4, 84, 0, 0, 0);
    B.cone(PAL.gum, 72, 48, 0, 54, 0, { seg: 4, ry: Math.PI / 4 }); B.box(PAL.lilac, 14, 22, 12, 28, 62, 12);
    B.box(PAL.lilacD, 20, 32, 3, -14, 0, 40.5); B.box(PAL.lemon, 18, 18, 3, 24, 22, 40.5); B.box(PAL.lemon, 18, 18, 3, -40, 22, 40.5, { ry: 0 });
    B.box(PAL.plum, 22, 2, 4, 24, 20, 41); B.box(PAL.mint, 22, 8, 7, 24, 12, 43);
    for (let k = 0; k < 4; k++) B.sph(PASTELS[k], 3.2, 16 + k * 5.5, 21, 45);
    // barn
    B.at(-130, 0, -10, 0.2, 1, () => {
      B.box(PAL.gum, 110, 74, 84, 0, 0, 0); B.cone(PAL.cream, 66, 46, 0, 74, 0, { seg: 4, ry: Math.PI / 4 });
      B.box(PAL.cream, 46, 56, 3, 0, 0, 42.5); B.box(PAL.gumD, 4, 62, 3.4, 0, -1, 43, { rz: 0.0 });
      B.box(PAL.gumD, 4, 66, 3.4, 0, 0, 43.5, { rz: 0.8 }); B.box(PAL.gumD, 4, 66, 3.4, 0, 0, 43.5, { rz: -0.8 });
    });
    // silo
    B.cyl(PAL.lilac, 24, 24, 118, 80, 0, -30); B.hemi(PAL.sky, 24, 80, 118, -30); B.cyl(PAL.lilacD, 24.5, 24.5, 6, 80, 40, -30); B.cyl(PAL.lilacD, 24.5, 24.5, 6, 80, 80, -30);
    // hay + picket fence + pond-ish bale stack
    for (let k = 0; k < 3; k++) B.at(70 + k * 4, 0, 40 + k * 14, 0.3 * k, 1, () => haybale(B, '#ffe8a4', 0.9));
    for (let k = 0; k < 11; k++) { B.cyl(PAL.white, 2.4, 2.4, 18, -70 + k * 13, 0, 78); B.sph(PAL.cream, 3, -70 + k * 13, 19, 78); }
    B.box(PAL.white, 140, 2.6, 2, 0, 5, 78); B.box(PAL.white, 140, 2.6, 2, 0, 12, 78);
    for (let k = 0; k < 5; k++) sheep(B, -40 + (k % 3) * 34 + (k > 2 ? 14 : 0), 105 + Math.floor(k / 3) * 26, k * 1.7, 1);
  });
  ctx.reserve(x, z, 190 * s);
}
function sheep(B, x, z, ry, s) {
  B.at(x, 0, z, ry, s, () => {
    B.sph('#ffffff', 11, 0, 17, 0, 1.25, 1, 1); B.sph('#fff6fb', 8, 6, 24, 3); B.sph('#fff6fb', 8, -7, 23, -2);
    B.sph(PAL.plumL, 6, 14, 22, 0, 1, 1, 0.9); B.sph(PAL.gum, 2.2, 14, 27, 5); B.sph(PAL.gum, 2.2, 14, 27, -5);
    for (const [px, pz] of [[-6, 4], [6, 4], [-6, -4], [6, -4]]) B.cyl(PAL.plumL, 1.7, 1.5, 11, px, 0, pz, { seg: 5 });
  });
}

export function meadow(ctx, B, anim, scene) {
  const r = ctx.rnd;
  const treeCols = [['#8be08f', '#a3ec9f', '#78d28a', '#b4f2ae'], ['#8fe0b4', '#a9efc9', '#7fd3a9'], ['#ffb9d8', '#ffcfe5', '#f5a4c9', '#ffdcec']];
  const caps = [PAL.gum, PAL.lilac, PAL.peach, PAL.sky];
  // set pieces
  const rotorItems = [], spots = [];
  const used = [];
  ctx.far(5, 280, 520, (x, z, a) => { windmill(B, anim, rotorItems, x, z, a + (r() - 0.5) * 1.2 + (r() < 0.5 ? 0 : Math.PI), 1.3); ctx.reserve(x, z, 90); ctx.mark('windmill', x, z); }, 700);
  for (let k = 0; k < 2; k++) { const sp = findSpot(ctx, { lat: 360, len: 18, avoid: used, maxCurv: 0.6 }); if (sp) { used.push(sp.i); const f = ctx.frame(sp.i + 9, sp.side * sp.lat); farm(B, f.x, f.z, f.a + (sp.side > 0 ? Math.PI : 0) * 0 - (sp.side * Math.PI) / 2 + Math.PI / 2 * 0, 1, ctx); ctx.mark('farm', f.x, f.z); } }
  rotors(anim, scene, rotorItems, { blade: PAL.cream, tip: PAL.gum, len: 92, wide: 17, speed: 0.55 });
  // near band: flowers, bushes, mushrooms, rocks
  ctx.beside(4.4, 66, 140, (x, z, a, i, side) => {
    const q = r(), s = 0.7 + r() * 0.5;
    if (q < 0.35) for (let k = 0; k < 3; k++) at(B, x + (r() - 0.5) * 40, z + (r() - 0.5) * 40, 0, 1, () => flower(B, pick(r, PASTELS), r() < 0.5 ? PAL.lemon : PAL.white, s * 1.1));
    else if (q < 0.55) at(B, x, z, r() * 6, s, () => bush(B, ['#7fd88a', '#93e69a', '#6ccb7e'], s));
    else if (q < 0.78) { const c = pick(r, caps); for (let k = 0; k < 2; k++) at(B, x + (r() - 0.5) * 50, z + (r() - 0.5) * 50, r() * 6, 1, () => mushroom(B, c, s * (0.5 + r() * 0.5))); }
    else if (q < 0.9) at(B, x, z, r() * 6, s, () => rock(B, '#d8d2e6', s, '#e6e0f2'));
    else at(B, x, z, r() * 6, s, () => haybale(B, '#ffe8a4', s));
  });
  // mid band: trees, giant mushrooms, flocks of sheep
  B.lo = true;
  ctx.beside(8, 200, 560, (x, z, a, i) => {
    const q = r(), s = 0.8 + r() * 0.8;
    if (q < 0.62) at(B, x, z, r() * 6, s, () => roundTree(B, '#c9986e', pick(r, treeCols), s));
    else if (q < 0.78) { const c = pick(r, caps); at(B, x, z, 0, 1, () => mushroom(B, c, 1.6 + r() * 1.2)); }
    else if (q < 0.92) for (let k = 0; k < 3; k++) sheep(B, x + (r() - 0.5) * 80, z + (r() - 0.5) * 80, r() * 6, 1.4);
    else at(B, x, z, r() * 6, 1.6, () => { for (let k = 0; k < 6; k++) flower(B, pick(r, PASTELS), PAL.lemon, 3.2); });
  });
  // hills, rainbow, balloons
  B.lo = false;
  ctx.far(36, 900, 2800, (x, z) => hill(B, x, z, 360 + r() * 380, 160 + r() * 200, [pick(r, ['#9fe19a', '#b2eaa6', '#8fd9a8']), '#c3f0b4']), 300);
  ctx.far(14, 1500, 3000, (x, z) => { B.cone(pick(r, ['#c8bff2', '#d7c9f6', '#b9cdf6']), 420 + r() * 200, 700 + r() * 400, x, 0, z, { seg: 7 }); }, 900);
  const rb = findSpot(ctx, { lat: 1500, len: 10, maxCurv: 5, tries: 200 });
  if (rb) { const f = ctx.frame(rb.i, rb.side * rb.lat); rainbow(B, f.x, f.z, -f.a + Math.PI / 2 * 0, 1100, 1); }
  const bl = [];
  ctx.far(7, 500, 1400, (x, z) => bl.push({ x, y: 330 + r() * 160, z, s: 0.9 + r() * 0.8 }), 450);
  hotAirBalloons(anim, scene, bl);
  const fl = []; ctx.far(3, 300, 900, (x, z) => fl.push({ x, z, R: 260, y: 300, n: 3 }), 900);
  birds(anim, scene, fl);
}

// ============================================================ CANYON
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

export function canyon(ctx, B, anim, scene) {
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

// ============================================================ FROSTY
function snowman(B, s) {
  B.sph('#ffffff', 22 * s, 0, 20 * s, 0); B.sph('#ffffff', 16 * s, 0, 52 * s, 0); B.sph('#ffffff', 12 * s, 0, 76 * s, 0);
  B.cone(PAL.peachD, 2.4 * s, 12 * s, 6 * s, 76 * s, 0, { rz: -Math.PI / 2, seg: 6 });
  B.sph(PAL.plum, 1.5 * s, 8 * s, 80 * s, 4 * s); B.sph(PAL.plum, 1.5 * s, 8 * s, 80 * s, -4 * s);
  B.cyl(PAL.lilac, 9 * s, 9 * s, 14 * s, 0, 84 * s, 0); B.cyl(PAL.lilacD, 13 * s, 13 * s, 3 * s, 0, 84 * s, 0);
  B.tor(PAL.gum, 11 * s, 3.2 * s, 0, 66 * s, 0, { ry: 0, sy: 1, rx: Math.PI / 2 }); B.box(PAL.gum, 5 * s, 18 * s, 6 * s, 9 * s, 46 * s, 6 * s);
  for (const k of [0, 1, 2]) B.sph(PAL.plum, 1.8 * s, 15 * s, (58 - k * 9) * s, 0);
  for (const sg of [-1, 1]) B.cyl('#a8806a', 1.4 * s, 1.1 * s, 24 * s, 0, 52 * s, sg * 14 * s, { rx: sg * 1.0 });
}
function crystals(B, s, r) {
  const cols = ['#bfe6ff', '#d9ccff', '#c8f2f2', '#ffd6ee'];
  for (let k = 0; k < 6; k++) {
    const h = (60 + r() * 90) * s, lean = (r() - 0.5) * 0.5;
    B.cone(cols[k % 4], (11 + r() * 8) * s, h, (r() - 0.5) * 40 * s, 0, (r() - 0.5) * 40 * s, { seg: 6, rz: lean, rx: (r() - 0.5) * 0.4 });
  }
  B.sph('#ffffff', 22 * s, 0, 4, 0, 1.6, 0.4, 1.6);
}
function lodge(B, s) {
  B.at(0, 0, 0, 0, s, () => {
    B.box('#e8b894', 150, 66, 100, 0, 0, 0); B.box('#d9a07c', 154, 5, 104, 0, 0, 0); B.box('#d9a07c', 154, 5, 104, 0, 30, 0);
    for (const sg of [-1, 1]) { B.box('#ffffff', 96, 8, 120, 0, 66, sg * 22, { rx: sg * 0.62 }); B.box(PAL.gum, 96, 6, 118, 0, 62, sg * 22, { rx: sg * 0.62 }); }
    B.box(PAL.lilac, 22, 36, 3, -30, 0, 50.5); B.box(PAL.lemon, 24, 24, 3, 24, 20, 50.5, { glow: true }); B.box(PAL.lemon, 24, 24, 3, 56, 20, 50.5, { glow: true });
    B.box(PAL.cream, 26, 3, 4, 24, 18, 51.5); B.box(PAL.cream, 3, 26, 4, 24, 19, 51.5);
    B.box('#c98e78', 18, 44, 18, 40, 70, -20); B.box('#ffffff', 22, 5, 22, 40, 112, -20);
    B.tor(PAL.mintD, 7, 2, -30, 40, 52, {}); B.sph(PAL.gum, 2, -30, 33, 52);
    for (let k = 0; k < 9; k++) B.sph(PASTELS[k % 6], 2.6, -74 + k * 18.5, 69 + Math.sin(k) * 0, 55, 1, 1, 1, { glow: true });
  });
}
function igloo(B, s) { B.hemi('#ffffff', 50 * s, 0, 0, 0, 1, 0.85, 1); B.cyl('#eef5ff', 20 * s, 20 * s, 22 * s, 48 * s, 0, 0, { rz: Math.PI / 2 * 0 }); B.hemi('#ffffff', 21 * s, 48 * s, 20 * s, 0, 1.2, 0.6, 1); B.sph(PAL.sky, 11 * s, 62 * s, 8 * s, 0, 0.4, 1, 1, { glow: false }); }
function penguin(B, s) { B.sph(PAL.plumL, 9 * s, 0, 14 * s, 0, 1, 1.4, 1); B.sph('#ffffff', 6.4 * s, 3 * s, 13 * s, 0, 0.8, 1.3, 0.9); B.cone(PAL.peachD, 2 * s, 5 * s, 9 * s, 24 * s, 0, { rz: -Math.PI / 2, seg: 5 }); B.sph(PAL.white, 1.5 * s, 7 * s, 27 * s, 3 * s); B.sph(PAL.plum, 0.8 * s, 8 * s, 27 * s, 3 * s); B.box(PAL.peachD, 6 * s, 1.5 * s, 4 * s, 3 * s, 0, 4 * s); B.box(PAL.peachD, 6 * s, 1.5 * s, 4 * s, 3 * s, 0, -4 * s); }
function candyCane(B, s) { B.cyl(PAL.white, 3.2 * s, 3.2 * s, 70 * s, 0, 0, 0, { seg: 8 }); for (let k = 0; k < 7; k++) B.cyl(PAL.gum, 3.4 * s, 3.4 * s, 5 * s, 0, (4 + k * 10) * s, 0, { seg: 8 }); B.tor(PAL.white, 10 * s, 3.2 * s, 10 * s, 70 * s, 0, { arc: Math.PI, seg: 12 }); B.sph(PAL.gum, 3.6 * s, 20 * s, 70 * s, 0); }

export function frosty(ctx, B, anim, scene) {
  const r = ctx.rnd;
  const pineCols = [['#7fcab4', '#97dcc4', '#6bbfae', '#a6e6d2'], ['#9ab8f0', '#b3caf6', '#88a8e8', '#c6d8fa']];
  const used = [];
  for (let k = 0; k < 2; k++) { const sp = findSpot(ctx, { lat: 300, len: 10, avoid: used, maxCurv: 5 }); if (sp) { used.push(sp.i); const f = ctx.frame(sp.i, sp.side * sp.lat); at(B, f.x, f.z, -f.a + (sp.side > 0 ? Math.PI : 0), 1.5, () => lodge(B, 1)); ctx.reserve(f.x, f.z, 160); ctx.mark('lodge', f.x, f.z);
    // chimney smoke
    const puffs = []; for (let q = 0; q < 6; q++) puffs.push({ x: f.x, y: 150, z: f.z, ph: q / 6 });
    const sm = swarm(proto((b) => b.sph('#ffffff', 9, 0, 0, 0)), puffs, (it, t, o) => { const u = (t * 0.25 + it.ph) % 1; o.y = 160 + u * 110; o.x = it.x + 24 + u * 40; o.s = 0.5 + u * 1.4; });
    anim.push(sm.update); scene.add(sm.mesh); } }
  // ski lift along a straight stretch: pylons, cable and gondolas gliding up and down
  const sl = findSpot(ctx, { lat: 520, len: 55, avoid: used, maxCurv: 0.2 });
  if (sl) {
    const A = ctx.frame(sl.i, sl.side * sl.lat), Bf = ctx.frame(sl.i + 55, sl.side * sl.lat);
    const ang = Math.atan2(Bf.z - A.z, Bf.x - A.x), L = Math.hypot(Bf.x - A.x, Bf.z - A.z);
    const ux = Math.cos(ang), uz = Math.sin(ang), nx = -uz, nz = ux;
    ctx.mark('skilift', (A.x + Bf.x) / 2, (A.z + Bf.z) / 2);
    const hAt = (u) => 110 + u * 80;
    for (let k = 0; k <= 6; k++) {
      const u = k / 6, x = A.x + ux * L * u, z = A.z + uz * L * u, h = hAt(u);
      at(B, x, z, -ang, 1, () => { B.cyl(PAL.lilacD, 6, 4.5, h, 0, 0, 0); B.box(PAL.lilac, 6, 6, 70, 0, h - 3, -35); B.sph(PAL.gum, 6, 0, h + 4, 0); B.sph(PAL.white, 7, 0, h - 3, -35); B.sph(PAL.white, 7, 0, h - 3, 35); });
      ctx.reserve(x, z, 40);
      if (k < 6) for (const lane of [-1, 1]) {
        const u2 = (k + 1) / 6, x2 = A.x + ux * L * u2 + nx * lane * 35, z2 = A.z + uz * L * u2 + nz * lane * 35, x1 = x + nx * lane * 35, z1 = z + nz * lane * 35;
        const len = Math.hypot(x2 - x1, z2 - z1, hAt(u2) - h);
        B.at(x1, h - 3, z1, -ang, 1, () => B.box(PAL.plumL, len, 1.4, 1.4, L / 12, (hAt(u2) - h) / 2, 0, { rz: Math.atan2(hAt(u2) - h, L / 6) }));
      }
    }
    const cab = proto((b) => { b.cyl(PAL.plum, 0.9, 0.9, 20, 0, 0, 0, { seg: 4 }); b.box('#ffffff', 24, 16, 18, 0, -16, 0); b.box('#ffffff', 26, 3, 20, 0, -2, 0); b.box('#bfe6ff', 20, 8, 19, 0, -13, 0); });
    const gs = [];
    for (let k = 0; k < 6; k++) for (const lane of [-1, 1]) gs.push({ x: 0, y: 0, z: 0, ph: k / 6 + (lane > 0 ? 0.08 : 0), lane, color: PASTELS[(k + (lane > 0 ? 2 : 0)) % 6] });
    const g2 = swarm(cab, gs, (it, t, o) => {
      let u = (t * 0.02 + it.ph) % 1; if (it.lane < 0) u = 1 - u;
      o.x = A.x + ux * L * u + nx * it.lane * 35; o.z = A.z + uz * L * u + nz * it.lane * 35; o.y = hAt(u) - 22; o.ry = -ang; o.s = 1.3;
    });
    anim.push(g2.update); scene.add(g2.mesh);
  }
  ctx.beside(4.4, 58, 130, (x, z, a, i, side) => {
    const q = r(), s = 0.8 + r() * 0.7;
    if (q < 0.3) at(B, x, z, r() * 6, s, () => { B.sph('#ffffff', 22 * s, 0, 4, 0, 1.4, 0.55, 1); B.sph('#f0f7ff', 14 * s, 18 * s, 3, 8 * s, 1.2, 0.5, 1); });
    else if (q < 0.5) at(B, x, z, r() * 6, 1, () => crystals(B, s * 0.7, r));
    else if (q < 0.68) for (let k = 0; k < 2; k++) at(B, x + k * 30, z + k * 14, a + Math.PI, 1, () => candyCane(B, s * 1.1));
    else if (q < 0.82) at(B, x, z, r() * 6, s, () => rock(B, '#c9d8f0', s, '#dde8fa'));
    else at(B, x, z, a + Math.PI * (side > 0 ? 0 : 1), 1, () => { for (let k = 0; k < 3; k++) B.at(k * 22, 0, (k % 2) * 16, r() * 6, 1, () => penguin(B, 1.4)); });
  });
  B.lo = true;
  ctx.beside(7.5, 150, 520, (x, z, a) => {
    const q = r(), s = 0.9 + r() * 0.9;
    if (q < 0.66) at(B, x, z, r() * 6, s, () => pine(B, pick(r, pineCols), '#ffffff', s));
    else if (q < 0.82) at(B, x, z, a + Math.PI / 2, 1, () => snowman(B, 1.5 + r() * 0.8));
    else if (q < 0.92) at(B, x, z, r() * 6, 1, () => crystals(B, 1.8 + r(), r));
    else at(B, x, z, r() * 6, 1, () => igloo(B, 1.3));
  });
  // mountains & aurora sky
  ctx.far(24, 900, 3000, (x, z) => { const h = 600 + r() * 700, c = pick(r, ['#a9bdf0', '#c2b9f2', '#b3cdf4']); B.cone(c, h * 0.62, h, x, 0, z, { seg: 8 }); B.cone('#ffffff', h * 0.26, h * 0.42, x, h * 0.58, z, { seg: 8 }); }, 420);
  ctx.far(14, 500, 1500, (x, z) => at(B, x, z, 0, 1, () => { for (let k = 0; k < 5; k++) B.at((r() - 0.5) * 150, 0, (r() - 0.5) * 150, 0, 1, () => pine(B, pick(r, pineCols), '#ffffff', 2 + r())); }), 460);
  const fl = []; ctx.far(3, 300, 900, (x, z) => fl.push({ x, z, R: 240, y: 280, n: 3 }), 900);
  birds(anim, scene, fl, { body: '#ffffff', tip: PAL.skyD });
}
