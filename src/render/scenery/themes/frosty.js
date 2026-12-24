// Frosty Peaks
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#d8434e', b: '#ffffff', c: '#2f6fc4', post: '#8a5a44', ink: '#2d3a66' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffffff', tint2: '#e6f2ff', n: 2200, size: 5, fall: 40, sway: 22 }, // drifting specks in the air
  sky: { top: '#3f6fd0', mid: '#a7cdf4', bot: '#f3ecf4', glow: '#ffe9d2', wisps: 0.35, aurora: true },
  fog: ['#dfe9f8', 1000, 5000], hemi: ['#eaf3ff', '#a9bfe8', 1.3], sunCol: '#fff0dc', sunK: 1.8, shade: '#7f97dd', rim: '#ffffff',
  ground: { a: '#eef5ff', b: '#fbfdff', c: '#d9e8fb', detail: 'snow', tile: 380, k: 0.35 },
  verge: '#c9dcf4',
  water: { deep: '#4a9fdc', light: '#c2f0fb', foam: '#ffffff' },
  pit: { top: '#eaf3ff', mid: '#9cc3ee', low: '#5f79c8' },
  bank: '#eef5ff', bankTop: '#ffffff',
  clouds: { n: 14, lit: '#ffffff', under: '#b4c3ea', y: [0.12, 0.40] },
  horizon: [
    { R: 5600, top: '#b7c9ee', h: (a, n) => 420 + 900 * Math.pow(n(12, 1), 1.4) + 260 * n(37, 2) },
    { R: 5100, top: '#c9dbf5', h: (a, n) => 180 + 520 * n(18, 3) + 120 * n(61, 4) },
  ],
  terrain: { start: 430, amp: 190, rim: 380 },
};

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

export function build(ctx, B, anim, scene, look) {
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
