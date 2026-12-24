// Sunny Meadow
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#e8604c', b: '#fff6e4', c: '#f7c948', post: '#fff6e4', ink: '#5a3a3c' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#fffbe0', tint2: '#ffffff', n: 700, size: 4, fall: 9, sway: 30 }, // drifting specks in the air
  sky: { top: '#3f97ec', mid: '#8fd0f7', bot: '#dff3f4', glow: '#fff3c4', wisps: 0.55 },
  fog: ['#cfe9ee', 1100, 5200], hemi: ['#eaf4ff', '#a8c98a', 1.25], sunCol: '#fff1cf', sunK: 2.05, shade: '#7a86c2', rim: '#fff3c8',
  ground: { a: '#8fce6a', b: '#a6db74', c: '#76bd66', detail: 'grass', tile: 250, k: 0.5 }, // painted land colours + stroke detail
  verge: '#d9c58c', // trodden edge along the kerb
  water: { deep: '#3fb4d8', light: '#a5ecf0', foam: '#ffffff' },
  pit: { top: '#86c468', mid: '#c2976a', low: '#7d6a98' },
  bank: '#8fce6a', bankTop: '#e4d3a0',
  clouds: { n: 20, lit: '#ffffff', under: '#b9c8ec', y: [0.09, 0.42] },
  horizon: [
    { R: 5600, top: '#a9c9ea', h: (a, n) => 260 + 520 * n(9, 1) + 160 * n(31, 2) },
    { R: 5200, top: '#9ccfc4', h: (a, n) => 120 + 330 * n(13, 3) + 60 * n(47, 4) },
    { R: 4800, top: '#93cd94', h: (a, n) => 30 + 210 * n(17, 5) + 22 * n(90, 6) },
  ],
  terrain: { start: 430, amp: 170, rim: 240 },
};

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

export function build(ctx, B, anim, scene, look) {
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

