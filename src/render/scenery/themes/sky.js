// Cloudtop Gardens
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#8a6bdc', b: '#fff7ea', c: '#ffc04d', post: '#fff7ea', ink: '#4d3b7a' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffd9e8', tint2: '#ffffff', n: 1100, size: 5.5, fall: 12, sway: 36 }, // drifting specks in the air
  sky: { top: '#5f7fe6', mid: '#b9a8f4', bot: '#ffdccf', glow: '#fff0c8', wisps: 0.6, wisp: '#fff2f4' },
  fog: ['#ecd9f2', 1200, 5600], hemi: ['#fff4fb', '#c3b2ec', 1.3], sunCol: '#fff0d6', sunK: 2.0, shade: '#8f7fd0', rim: '#fff0d8',
  ground: { a: '#98d47c', b: '#b0e08a', c: '#80c67a', detail: 'grass', tile: 250, k: 0.5 },
  verge: '#efe0c4',
  water: { deep: '#5fa8ec', light: '#cdf2ff', foam: '#ffffff' },
  pit: { top: '#98d47c', mid: '#c9a88a', low: '#a08cc8' },
  bank: '#98d47c', bankTop: '#efe0c4',
  clouds: { n: 26, lit: '#fffaf4', under: '#d3b4e6', y: [0.0, 0.42], size: 1.25 },
  horizon: [],
  terrain: null,
};

function giantFlower(b, s, petal, centre, kind) {
  b.cyl('#8fe0a0', 5 * s, 4 * s, 120 * s, 0, 0, 0, { seg: 6 });
  b.sph('#8fe0a0', 20 * s, 14 * s, 38 * s, 0, 1.8, 0.2, 0.8, { rz: 0.4 }); b.sph('#8fe0a0', 18 * s, -14 * s, 56 * s, 0, 1.6, 0.2, 0.8, { rz: -0.4 });
  if (kind === 0) { // daisy
    for (let k = 0; k < 7; k++) { const a = (k / 7) * TAU; b.sph(petal, 20 * s, Math.cos(a) * 26 * s, 126 * s, Math.sin(a) * 26 * s, 1.3, 0.35, 0.6, { ry: -a }); }
    b.sph(centre, 17 * s, 0, 128 * s, 0, 1, 0.7, 1);
  } else { // tulip cup
    b.sph(petal, 26 * s, 0, 140 * s, 0, 1, 1.35, 1); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; b.sph(PAL.white, 12 * s, Math.cos(a) * 12 * s, 168 * s, Math.sin(a) * 12 * s, 0.7, 1.4, 0.7, { j: 0 }); }
  }
}
function cottonTree(b, s, cols) { b.cyl('#e8c4d8', 8 * s, 6 * s, 50 * s, 0, 0, 0, { seg: 6 }); b.sph(cols[0], 40 * s, 0, 78 * s, 0); b.sph(cols[1], 28 * s, 26 * s, 64 * s, 6 * s); b.sph(cols[1], 26 * s, -24 * s, 70 * s, -4 * s); b.sph(cols[2], 20 * s, 2 * s, 110 * s, 0); }
function crystal(b, s, r) { const cols = ['#d6c8ff', '#c8ecff', '#ffd0ea']; for (let k = 0; k < 4; k++) b.cone(cols[k % 3], (9 + r() * 6) * s, (50 + r() * 60) * s, (r() - 0.5) * 34 * s, 0, (r() - 0.5) * 34 * s, { seg: 6, rz: (r() - 0.5) * 0.5, rx: (r() - 0.5) * 0.4 }); }
function miniIsland(b, R, r, tree) {
  b.cyl('#a8ec9a', R, R * 0.96, 16, 0, -4, 0, { seg: 14 }); b.cyl('#f0d6b0', R * 0.96, R * 0.8, 22, 0, -26, 0, { seg: 14 });
  b.cone('#c8a6c6', R * 0.8, R * 1.0, 0, -138, 0, { seg: 12, rx: Math.PI }); b.sph('#e8b4d0', R * 0.3, R * 0.1, -90, R * 0.2, 1, 1.2, 1);
  if (tree === 0) cottonTree(b, R / 120 + 0.4, ['#ffb9d8', '#ffcfe5', '#ffdcec']);
  else if (tree === 1) { b.box(PAL.cream, R * 0.5, R * 0.3, R * 0.4, 0, 12, 0); b.cone(PAL.gum, R * 0.4, R * 0.25, 0, 12 + R * 0.3, 0, { seg: 4, ry: Math.PI / 4 }); }
  else giantFlower(b, R / 150 + 0.3, PAL.lilac, PAL.lemon, 0);
}

export function build(ctx, B, anim, scene, look) {
  const r = ctx.rnd, half = ctx.half, L = half + 14 + 260;
  // near: giant flowers, cotton trees, crystals, bushes
  ctx.beside(4.4, 70, 180, (x, z, a, i, side) => {
    const q = r(), s = 0.55 + r() * 0.45;
    if (q < 0.4) at(B, x, z, r() * 6, 1, () => giantFlower(B, s, pick(r, [PAL.gum, PAL.lilac, PAL.lemon, PAL.peach, PAL.sky]), pick(r, [PAL.lemon, PAL.white]), r() < 0.55 ? 0 : 1));
    else if (q < 0.65) at(B, x, z, r() * 6, 1, () => crystal(B, s * 0.8, r));
    else if (q < 0.85) at(B, x, z, r() * 6, s, () => { B.sph('#9fe8a8', 17, 0, 11, 0, 1.2, 0.8, 1); B.sph('#b4f0b8', 12, 14, 9, 6); for (let k = 0; k < 3; k++) B.sph(pick(r, PASTELS), 3.4, (k - 1) * 10, 18, k * 4 - 4); });
    else at(B, x, z, r() * 6, s, () => { B.cyl(PAL.cream, 6, 5, 32, 0, 0, 0); B.sph(PAL.gum, 18, 0, 38, 0, 1, 1, 1); B.tor(PAL.white, 18, 2.6, 0, 38, 0, { rx: Math.PI / 2 }); });
  });
  B.lo = true;
  ctx.beside(7.5, 190, 260, (x, z) => { const s = 0.9 + r() * 0.8; at(B, x, z, r() * 6, 1, () => cottonTree(B, s, pick(r, [['#ffb9d8', '#ffcfe5', '#ffdcec'], ['#c8b6ff', '#d9ccff', '#e8e0ff'], ['#9be6c6', '#b4f0d6', '#c8f6e2']]))); });
  // stalactites under the islands + waterfalls over the rim
  for (let i = 0; i < ctx.N; i += 5) {
    if (r() < 0.4) continue;
    const side = r() < 0.5 ? -1 : 1, f = ctx.frame(i, side * (L - 60 - r() * 200));
    at(B, f.x, f.z, 0, 1, () => { const h = 80 + r() * 140; B.cone(pick(r, ['#d6b4cc', '#c4a8d8', '#e0c0c8']), 28 + r() * 26, h, 0, -70 - h * 0.1, 0, { seg: 6, rx: Math.PI }); });
  }
  B.lo = false;
  const falls = [];
  const wf = tex(64, 256, (c, w, h) => { c.fillStyle = 'rgba(190,230,255,0.85)'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,255,0.9)'; for (let k = 0; k < 7; k++) c.fillRect(6 + k * 8.5, 0, 3 + (k % 3), h); for (let y = 0; y < h; y += 42) { c.fillStyle = 'rgba(255,255,255,0.7)'; c.fillRect(0, y, w, 6); } }, true);
  wf.repeat.set(1, 3);
  const wfm = new THREE.MeshBasicMaterial({ map: wf, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  for (let k = 0; k < 7; k++) {
    const i = Math.floor((k / 7) * ctx.N + 20), side = k % 2 ? 1 : -1;
    if (ctx.inZone(i, 'glide', 24)) continue;
    const f = ctx.frame(i, side * (L + 6));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, 360), wfm);
    m.position.set(f.x, -170, f.z); m.rotation.y = faceRoad(-side, f.a) + Math.PI;
    scene.add(m);
    at(B, f.x, f.z, 0, 1, () => { B.sph(PAL.white, 40, 0, -352, 0, 1.4, 0.7, 1.4); B.sph('#d8f0ff', 30, 40, -346, 20, 1.2, 0.7, 1.2); });
    // lip stones
    at(B, f.x, f.z, -f.a, 1, () => { for (let q = -1; q <= 1; q++) B.sph('#c8d8e8', 11, 0, 0, q * 26, 1.2, 0.6, 1); });
  }
  anim.push((t) => { wf.offset.y = -t * 0.6; });
  // floating islands in the distance (bobbing)
  const vari = [0, 1, 2].map((t) => ({ geom: proto((b) => miniIsland(b, 120 + t * 25, r, t)), items: [] }));
  ctx.far(26, 520, 2400, (x, z) => { const v = vari[(r() * 3) | 0], R = 0.8 + r() * 1.2; v.items.push({ x, y: -20 + r() * 330, z, s: R, ry: r() * 6, ph: r() * 6 }); }, 420);
  for (const v of vari) if (v.items.length) { const s = swarm(v.geom, v.items, (it, t, o) => { o.y = it.y + Math.sin(t * 0.6 + it.ph) * 9; }); anim.push(s.update); scene.add(s.mesh); }
  // castle on a big island
  const cs = findSpot(ctx, { lat: 1000, len: 6, maxCurv: 5, tries: 600, clearance: 800 });
  if (cs) {
    const f = ctx.frame(cs.i, cs.side * (cs.lat + 260)), flags = [];
    B.at(f.x, 140, f.z, -f.a + Math.PI / 2, 1.6, () => {
      B.cyl('#a8ec9a', 330, 310, 22, 0, 0, 0, { seg: 20 }); B.cyl('#f0d6b0', 310, 240, 30, 0, -30, 0, { seg: 20 });
      B.cone('#c8a6c6', 240, 360, 0, -390, 0, { seg: 14, rx: Math.PI }); B.sph('#e8b4d0', 90, 120, -200, 80, 1, 1.4, 1);
      B.box(PAL.cream, 230, 100, 24, 0, 22, 170); B.box(PAL.cream, 230, 100, 24, 0, 22, -170); B.box(PAL.cream, 24, 100, 340, 115, 22, 0); B.box(PAL.cream, 24, 100, 340, -115, 22, 0);
      for (const [x, z] of [[-115, -170], [115, -170], [-115, 170], [115, 170]]) { B.cyl(PAL.lilac, 36, 34, 150, x, 22, z, { seg: 12 }); B.cone(PAL.mint, 46, 70, x, 172, z, { seg: 12 }); B.sph(PAL.lemon, 6, x, 246, z); flags.push([x, 250, z]); }
      B.cyl(PAL.cream, 58, 54, 190, 0, 22, 0, { seg: 14 }); B.cyl(PAL.gum, 62, 62, 10, 0, 140, 0, { seg: 14 }); B.cone(PAL.gum, 74, 120, 0, 212, 0, { seg: 14 }); B.sph(PAL.lemon, 9, 0, 340, 0); flags.push([0, 345, 0]);
      B.box(PAL.lilacD, 60, 80, 6, 0, 22, 178); B.hemi(PAL.lilacD, 30, 0, 102, 178, 1, 0.8, 0.2);
      for (let k = 0; k < 4; k++) B.box(PAL.sky, 12, 22, 4, -80 + k * 55, 90, 172);
    });
    ctx.reserve(f.x, f.z, 600); ctx.mark('castle', f.x, f.z);
    const cos = Math.cos(-f.a + Math.PI / 2), sin = Math.sin(-f.a + Math.PI / 2);
    const fi = flags.map(([x, y, z]) => ({ x: f.x + (x * cos + z * sin) * 1.6, y: 140 + y * 1.6, z: f.z + (-x * sin + z * cos) * 1.6, ph: x, color: PASTELS[(Math.abs(x) / 5 | 0) % 6], s: 1.6 }));
    const flg = swarm(proto((b) => { b.box('#ffffff', 36, 16, 2, 0, -8, 0); b.cone('#ffffff', 8, 14, 40, -8, 0, { seg: 3, rz: -Math.PI / 2, sq: 0.2 }); }), fi, (it, t, o) => { o.ry = Math.sin(t * 2.5 + it.ph) * 0.4; o.sz = 1; });
    anim.push(flg.update); scene.add(flg.mesh);
  }
  // rainbows and cloud banks under the gaps
  const rb = findSpot(ctx, { lat: 1200, len: 6, maxCurv: 5, tries: 100 });
  if (rb) { const f = ctx.frame(rb.i, rb.side * (rb.lat + 100)); rainbow(B, f.x, f.z, -f.a, 900, 1); }
  for (const gz of ctx.glide) for (let k = 0; k < 14; k++) { const f = ctx.frame(gz.from + r() * (gz.to - gz.from), (r() - 0.5) * 500); cloudPuff(B, f.x, -90 - r() * 160, f.z, 1.1 + r() * 0.9, '#ffffff'); }
  const fl = []; ctx.far(4, 400, 1000, (x, z) => fl.push({ x, z, R: 240, y: 200, n: 4 }), 600);
  birds(anim, scene, fl);
}
