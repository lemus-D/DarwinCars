// Coral Lagoon
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#ff7a59', b: '#fffaf0', c: '#16a8b8', post: '#c79a68', ink: '#35506b' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffffff', tint2: '#fff3cf', n: 500, size: 3.5, fall: 9, rise: true, sway: 26 }, // drifting specks in the air
  sky: { top: '#2f9fe6', mid: '#8fdcf0', bot: '#fdf0d6', glow: '#fff3c0', wisps: 0.6 },
  fog: ['#c9eef0', 1200, 5600], hemi: ['#eafaff', '#e2cf9c', 1.3], sunCol: '#fff2cc', sunK: 2.05, shade: '#7d8fcf', rim: '#fff3cc',
  ground: { a: '#f6dca4', b: '#fbe8bd', c: '#ecc98a', detail: 'sand', tile: 300, k: 0.32 },
  verge: '#fff0cc',
  water: { deep: '#19a7cf', light: '#8ff0e4', foam: '#ffffff' },
  pit: { top: '#f6dca4', mid: '#e0aa72', low: '#6f7ec0' },
  bank: '#f6dca4', bankTop: '#fdf0d0',
  clouds: { n: 20, lit: '#ffffff', under: '#b7cdf0', y: [0.07, 0.40], size: 1.1 },
  horizon: [
    { R: 5600, top: '#a4d6e0', y0: 0, h: (a, n) => 340 * Math.max(0, n(14, 1) - 0.55) * 2 },
  ],
  terrain: null,
};

function palm(B, s, r, lean) {
  // curved trunk of tilted segments
  let x = 0, y = 0;
  for (let k = 0; k < 6; k++) {
    const a = lean * (0.1 + k * 0.1);
    B.cyl(k % 2 ? '#e8b894' : '#f2c9a6', (9 - k * 0.8) * s, (8.2 - k * 0.8) * s, 22 * s, x, y, 0, { rz: -a, seg: 7 });
    x += Math.sin(a) * 21 * s; y += Math.cos(a) * 21 * s;
  }
  B.sph('#a8764e', 7 * s, x, y + 4 * s, 3 * s); B.sph('#a8764e', 7 * s, x + 6 * s, y + 2 * s, -4 * s);
  const cols = ['#7fe0b0', '#92ecc0', '#6ad4a4'];
  for (let k = 0; k < 7; k++) {
    const a = (k / 7) * TAU + r() * 0.3;
    B.sph(cols[k % 3], 24 * s, x + Math.cos(a) * 26 * s, y + 5 * s - Math.hypot(Math.cos(a) * 26, 0) * 0.15, Math.sin(a) * 26 * s, 1, 0.1, 0.26, { ry: -a, rz: Math.cos(a) * 0.0, j: 0.03 });
  }
  B.sph('#9aeab8', 12 * s, x, y + 9 * s, 0, 1, 0.7, 1);
}
function hut(B, s, c1, c2) {
  for (let k = 0; k < 6; k++) B.box(k % 2 ? PAL.cream : c1, 14 * s, 54 * s, 70 * s, (-35 + k * 14 + 7) * s, 0, 0);
  B.cone(c2, 62 * s, 36 * s, 0, 54 * s, 0, { seg: 8 }); B.sph(PAL.lemon, 5 * s, 0, 92 * s, 0);
  B.box(PAL.plum, 22 * s, 36 * s, 3 * s, 0, 0, 35.5 * s); B.box(PAL.lemon, 16 * s, 14 * s, 3 * s, -26 * s, 24 * s, 35.5 * s);
  B.box('#e8b894', 100 * s, 3 * s, 30 * s, 0, 0, 50 * s);
}
function umbrella(B, s, c) { B.cyl('#ffffff', 1.8 * s, 1.8 * s, 56 * s, 0, 0, 0, { seg: 5, rz: 0.12 }); B.hemi(c, 32 * s, 3 * s, 56 * s, 0, 1, 0.55, 1); B.hemi(PAL.cream, 32.5 * s, 3 * s, 55.5 * s, 0, 1, 0.52, 1, { ry: 0.0 }); B.sph(c, 3 * s, 3 * s, 73 * s, 0); }
function sandcastle(B, s) {
  const sand = '#f6dba8';
  B.box(sand, 80 * s, 22 * s, 60 * s, 0, 0, 0);
  for (const [x, z] of [[-40, -30], [40, -30], [-40, 30], [40, 30]]) { B.cyl(sand, 14 * s, 12 * s, 48 * s, x * s, 0, z * s, { seg: 8 }); B.cone(PAL.gum, 15 * s, 18 * s, x * s, 48 * s, z * s, { seg: 8 }); }
  B.cyl(sand, 18 * s, 16 * s, 58 * s, 0, 0, 0, { seg: 8 }); B.cone(PAL.lilac, 20 * s, 24 * s, 0, 58 * s, 0, { seg: 8 }); B.cyl(PAL.plum, 0.8 * s, 0.8 * s, 22 * s, 0, 82 * s, 0, { seg: 4 }); B.box(PAL.lemon, 14 * s, 8 * s, 1.4 * s, 7 * s, 94 * s, 0);
}
function coral(B, s, r) {
  const cols = [PAL.gum, PAL.peach, PAL.lilac, '#ffb6c8'];
  for (let k = 0; k < 5; k++) {
    const c = cols[(r() * 4) | 0], a = r() * TAU, h = (30 + r() * 40) * s, rx = Math.cos(a) * 0.5, rz = Math.sin(a) * 0.5;
    B.cyl(c, 5 * s, 3.4 * s, h, Math.cos(a) * 14 * s, 0, Math.sin(a) * 14 * s, { rx: rz, rz: -rx, seg: 6 });
    B.sph(c, 5.6 * s, Math.cos(a) * 14 * s - Math.sin(rx) * h, h * Math.cos(rx), Math.sin(a) * 14 * s + Math.sin(rz) * h);
  }
  B.sph('#ffe0ea', 9 * s, 0, 4 * s, 0, 1.4, 0.5, 1.4);
}
function sailboat(b) {
  b.sph('#ffffff', 22, 0, 4, 0, 1.9, 0.6, 0.8); b.box(PAL.gum, 70, 5, 26, 0, 7, 0, { rz: 0 });
  b.cyl(PAL.plum, 1.6, 1.4, 70, 2, 10, 0, { seg: 5 }); b.cone('#ffffff', 22, 56, 14, 14, 0, { seg: 3, sq: 0.18, rz: -0.08 }); b.cone(PAL.lemon, 14, 34, -12, 14, 0, { seg: 3, sq: 0.18 });
  b.sph(PAL.lemon, 3, 2, 82, 0);
}
function dolphin(b, col = '#9fb6ff') {
  b.sph(col, 14, 0, 0, 0, 2.6, 0.9, 0.8); b.sph('#ffffff', 11, 3, -4, 0, 2.3, 0.55, 0.7); b.sph(col, 6, 33, -1, 0, 1.5, 0.6, 0.55);
  b.cone(col, 7, 18, 0, 11, 0, { seg: 4, rz: 0.5, sq: 0.35 }); b.cone(col, 8, 18, -34, 2, 0, { seg: 4, rz: -1.5 + Math.PI, sq: 0.3 });
  b.box(col, 6, 2, 22, -40, 5, 0, { rz: 0.2 }); b.sph(PAL.plum, 1.8, 28, 4, 7); b.sph(PAL.plum, 1.8, 28, 4, -7);
}

export function build(ctx, B, anim, scene, look) {
  const r = ctx.rnd, half = ctx.half, L = half + 14 + 260;
  const umb = [PAL.gum, PAL.mint, PAL.lemon, PAL.sky];
  // beach huts + boardwalks
  const used = [];
  for (let k = 0; k < 3; k++) {
    const sp = findSpot(ctx, { lat: 90, len: 24, avoid: used, maxCurv: 0.3, tries: 300 });
    if (!sp) continue;
    used.push(sp.i);
    for (let j = 0; j < 4; j++) { const f = ctx.frame(sp.i + 3 + j * 6, sp.side * (half + 140 + (j % 2) * 24)); at(B, f.x, f.z, -f.a + (sp.side > 0 ? -Math.PI / 2 : Math.PI / 2), 1, () => hut(B, 0.9, pick(r, [PAL.gum, PAL.mint, PAL.sky, PAL.lemon]), pick(r, [PAL.lilac, PAL.peach, PAL.mintD]))); ctx.reserve(f.x, f.z, 60); }
    // boardwalk strip
    for (let i = sp.i; i < sp.i + 26; i++) {
      const f = ctx.frame(i, sp.side * (half + 100));
      if (i % 2 === 0) at(B, f.x, f.z, -f.a, 1, () => B.box('#f4cfa4', 30, 3, 56, 7, 0, 0, { j: 0.04 }));
      if (i % 6 === 0) at(B, f.x, f.z, -f.a, 1, () => { B.cyl(PAL.plum, 2.4, 2.4, 22, 0, 0, sp.side * 26, { seg: 5 }); B.sph(PAL.lemon, 5, 0, 24, sp.side * 26, 1, 1, 1, { glow: true }); });
    }
  }
  // near sand: umbrellas, balls, shells, sand castles, coral rocks
  ctx.beside(4.4, 66, 190, (x, z, a, i) => {
    const q = r(), s = 0.8 + r() * 0.5;
    if (q < 0.25) at(B, x, z, r() * 6, 1, () => { umbrella(B, s, pick(r, umb)); B.box(PAL.cream, 40 * s, 3, 18 * s, 14 * s, 0, 24 * s, { ry: 0.5 }); B.box(PAL.gum, 40 * s, 3, 4 * s, 14 * s, 3, 24 * s, { ry: 0.5 }); });
    else if (q < 0.42) at(B, x, z, 0, 1, () => { B.sph(PAL.white, 16 * s, 0, 16 * s, 0); B.tor(PAL.gum, 16 * s, 3 * s, 0, 16 * s, 0, { rx: 0 }); B.tor(PAL.sky, 16 * s, 3 * s, 0, 16 * s, 0, { ry: Math.PI / 2 }); });
    else if (q < 0.58) at(B, x, z, r() * 6, s * 0.9, () => sandcastle(B, 0.8));
    else if (q < 0.78) at(B, x, z, r() * 6, 1, () => coral(B, s * 0.8, r));
    else at(B, x, z, r() * 6, s, () => rock(B, '#f0d2b4', s, '#f8e2c8'));
  });
  B.lo = true;
  // palms (leaning away from the road)
  ctx.beside(4.4, 130, 260, (x, z, a, i, side) => { const s = 0.65 + r() * 0.5; at(B, x, z, a + (side > 0 ? 0 : Math.PI) + (r() - 0.5) * 0.6, s, () => palm(B, 1, r, 0.5 + r() * 0.5)); });
  B.lo = false;
  // sea life
  const sea = (n, lo, hi, fn, sp) => { const placed = []; for (let t = 0; t < n * 60 && placed.length < n; t++) { const i = Math.floor(r() * ctx.N), side = r() < 0.5 ? -1 : 1, lat = side * (half + 14 + 260 + lo + r() * (hi - lo)), f = ctx.frame(i, lat); if (!ctx.clear(f.x, f.z, 14 + 260 + lo - 20)) continue; if (placed.some((p) => (p[0] - f.x) ** 2 + (p[1] - f.z) ** 2 < sp * sp)) continue; placed.push([f.x, f.z]); fn(f.x, f.z, f.a, i); } };
  const boats = [], dol = [], floats = [];
  sea(10, 150, 900, (x, z, a) => boats.push({ x, y: -3, z, ry: r() * 6, ph: r() * 6, s: 1.3 + r() * 0.8, color: '#ffffff', a }), 380);
  const boatG = proto(sailboat);
  const bs = swarm(boatG, boats, (it, t, o) => { o.y = -4 + Math.sin(t * 1.3 + it.ph) * 1.8; o.rz = Math.sin(t * 1.1 + it.ph) * 0.06; o.x = it.x + Math.sin(t * 0.05 + it.ph) * 50; o.z = it.z + Math.cos(t * 0.05 + it.ph) * 50; });
  anim.push(bs.update); scene.add(bs.mesh);
  sea(14, 100, 1100, (x, z) => dol.push({ x, y: 0, z, ph: r() * 8, P: 6 + r() * 4, dir: r() * TAU, big: 0, s: 1 }), 300);
  sea(2, 500, 1200, (x, z) => dol.push({ x, y: 0, z, ph: r() * 8, P: 12, dir: r() * TAU, big: 1, s: 3.4, color: '#c8b2ff' }), 800);
  // gap: dolphins arc over the glide chasm
  for (const gz of ctx.glide) { const f = ctx.frame(Math.round((gz.from + gz.to) / 2), (r() - 0.5) * 120); dol.push({ x: f.x, y: 0, z: f.z, ph: 2, P: 7, dir: f.a, big: 0, s: 1.5 }, { x: f.x + 60, y: 0, z: f.z + 40, ph: 5, P: 8, dir: f.a + 1.2, big: 0, s: 1.4 }); }
  const dg = proto((b) => dolphin(b, '#ffffff'));
  const ds = swarm(dg, dol.map((d) => ({ ...d, color: d.color || '#a9bfff' })), (it, t, o) => {
    const u = ((t + it.ph) % it.P) / it.P, leap = 0.32;
    if (u > leap) { o.s = 0.001; return; }
    const v = u / leap, h = 90 * it.s * (it.big ? 0.7 : 1), run = 190 * it.s;
    o.x = it.x + Math.cos(it.dir) * (v - 0.5) * run; o.z = it.z + Math.sin(it.dir) * (v - 0.5) * run;
    o.y = 4 * h * v * (1 - v) - 8; o.ry = -it.dir; o.rz = Math.atan2(4 * h * (1 - 2 * v), run) * 1.0; o.s = it.s;
  });
  anim.push(ds.update); scene.add(ds.mesh);
  sea(12, 60, 600, (x, z) => floats.push({ x, y: -5, z, ph: r() * 6, color: pick(r, PASTELS), s: 1 + r() * 0.6 }), 200);
  const ring = proto((b) => { b.tor('#ffffff', 22, 9, 0, 0, 0, { seg: 12, rx: Math.PI / 2 }); b.tor(PAL.gum, 22.5, 9.4, 0, 0, 0, { seg: 4, arc: 0.6 }); });
  const fs = swarm(ring, floats, (it, t, o) => { o.y = -5 + Math.sin(t * 1.5 + it.ph) * 1.4; o.rx = Math.PI / 2; o.ry = t * 0.1 + it.ph; });
  anim.push(fs.update); scene.add(fs.mesh);
  // coral reef + shell rocks in the shallows
  B.lo = true;
  sea(26, -40, 130, (x, z) => at(B, x, z, r() * 6, 1, () => { B.at(0, -6, 0, 0, 1.3 + r(), () => coral(B, 1, r)); }), 120);
  // sea stacks and small islets with palms
  sea(11, 250, 1400, (x, z) => at(B, x, z, r() * 6, 1, () => { B.sph('#f8e2c4', 120, 0, -20, 0, 1.2, 0.5, 1.2); B.sph('#fdebc8', 60, 40, 10, 20, 1, 0.5, 1); B.at(10, 20, 0, 1, 1.4, () => palm(B, 1, r, 0.6)); B.at(-50, 14, 20, 2, 1.1, () => palm(B, 1, r, 0.8)); }), 600);
  B.lo = false;
  // lighthouse on a rocky islet
  B.lo = false;
  const lh = findSpot(ctx, { lat: 900, len: 8, maxCurv: 5, tries: 600, clearance: 700 });
  if (lh) {
    const f = ctx.frame(lh.i, lh.side * (lh.lat + 100));
    at(B, f.x, f.z, 0, 1.5, () => {
      B.sph('#c8c0d8', 150, 0, -40, 0, 1.2, 0.55, 1.2); B.sph('#f8e2c4', 90, 20, -10, 20, 1.1, 0.4, 1.1);
      for (let k = 0; k < 6; k++) B.cyl(k % 2 ? PAL.cream : PAL.gum, (46 - k * 4), (42 - k * 4), 34, 0, 20 + k * 34, 0, { seg: 12 });
      B.cyl(PAL.plumL, 38, 38, 8, 0, 224, 0, { seg: 12 }); B.cyl('#fff2b0', 24, 24, 30, 0, 232, 0, { seg: 12, glow: true }); B.cone(PAL.lilac, 34, 34, 0, 262, 0, { seg: 12 }); B.sph(PAL.lemon, 6, 0, 298, 0);
      B.box(PAL.lilacD, 18, 30, 4, 0, 20, 44);
    });
    ctx.mark('lighthouse', f.x, f.z);
    const piv = new THREE.Group(); piv.position.set(f.x, 247 * 1.5, f.z);
    const beam = new THREE.Mesh(new THREE.ConeGeometry(50, 1400, 10, 1, true).translate(0, -700, 0).rotateZ(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff4c0', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    piv.add(beam); scene.add(piv); anim.push((t) => { piv.rotation.y = t * 0.8; });
  }
  const fl = []; ctx.far(4, 300, 900, (x, z) => fl.push({ x, z, R: 260, y: 260, n: 4 }), 700);
  birds(anim, scene, fl);
}

