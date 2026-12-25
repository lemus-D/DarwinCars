// Zone art: rivers for water sections; launch ramps, canyons, wind rings and landings for glide sections.
import * as THREE from 'three';
import { Builder, LEAF, tex, proto, swarm, mulberry } from './kit.js';
import { ribbonGeo, groundDef } from './base.js';
import { paint, waterMaterial, shoreMaterial } from './shade.js';
import { noiseAt } from './terrain.js';
import { CLEAR, furniture, mix, cut, put, board, wing, post, pole, gantry, flagRow } from './dressing.js';
import { RAMP_H } from '../../shared/track.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const tidy = (ctx) => ctx.look?.ground?.detail === 'pave'; // city gaps are built, not eroded

/** Outline of the hole under a glide gap. It narrows to the road at both ends and wanders like a real cliff edge. */
export function holePoly(ctx, z, width) {
  const L = [], R = [], n = z.to - z.from, built = tidy(ctx);
  for (let i = z.from; i <= z.to; i++) {
    const open = ss(-1, built ? 3 : 11, Math.min(i - z.from, z.to - i)), near = ctx.half + 34;
    const w = (s) => near + (width - near) * open + (built ? 0 : (Math.sin(i * 0.17 + s * 2) * 15 + Math.sin(i * 0.43 + s) * 8) * open);
    const a = ctx.frame(i, -w(-1)), b = ctx.frame(i, w(1)); L.push([a.x, a.z]); R.push([b.x, b.z]);
  }
  return L.concat(R.reverse());
}

/** Sign on a gantry over the road, readable from the driver's side. High and not too big, so it stays out of the way of the lap counter and map on phones. */
function gantrySign(F, name, r) {
  const { ctx, B, K } = F;
  gantry(F, ctx.half + 40, r);
  for (const s of [-1, 1]) B.box(K.wood, 5, 30, 5, -5, CLEAR + 2, s * 38);
  put(B, board(112, 31, 5, 8), K.dark ? K.wood : K.stone[1], -9, CLEAR + 25, 0, { ry: -Math.PI / 2 });
  F.pic(name, 102, 25.5, -11.7, CLEAR + 25, 0, -Math.PI / 2);
  if (K.snow) B.box(['#dfeafb', '#ffffff'], 9, 5, 108, -9, CLEAR + 39, 0, { b: 2 });
}

// ------------------------------------------------------------------ water
export function waterZone(ctx, look, B, anim, shared) {
  const grp = new THREE.Group();
  grp.userData.passable = true; // buoys and ducks float in the driving lane on purpose
  if (!ctx.water.length) return grp;
  const F = furniture(ctx, B), { K } = F, half = ctx.half, R = half + 18, rnd = mulberry(909), keep = B.rnd; B.rnd = mulberry(88);
  const ranges = ctx.water.map((z) => [z.from, z.to]), inside = (j) => ctx.water.find((z) => j >= z.from && j <= z.to);
  grp.add(new THREE.Mesh(ribbonGeo(ctx, ranges, [{ l: -R, y: 0.7, u: -R }, { l: R, y: 0.7, u: R }], { vLen: 1 }), waterMaterial(look.water, { space: 'uv', half: R, flow: 46 })));

  // banks: wet edge, a sandy hump, then a grassy shoulder that wanders in and out and runs into the ground around it
  const lift = (j) => { const z = inside(j); return z ? ss(0, 7, Math.min(j - z.from, z.to - j)) : 0; };
  const edge = (j) => Math.sin(j * 0.31) * 6 + Math.sin(j * 0.13 + 2) * 8;
  const wet = mix(look.bankTop, '#8a7a72', 0.32), sandMat = paint({ vertexColors: true }, { grain: 0.16, rim: 0.4 }), landMat = paint({}, { ground: groundDef(look.ground), rim: 0.2 });
  const side = (s, pts) => { const p = pts.map(([d, y, c, w]) => ({ l: s * (half + d), y, c, w: w && ((j) => s * w(j)) })); return s < 0 ? p.reverse() : p; };
  for (const s of [-1, 1]) {
    for (const [pts, mat] of [
      [[[15, 0.2, wet], [20, 2.6, wet], [22, 3.8, look.bankTop], [28, 7, look.bankTop], [38, 8.6, look.bankTop], [64, 7.6, look.bankTop, edge]], sandMat],
      [[[52, 7.2, '#fff', edge], [56, 10.4, '#fff', edge], [74, 9.2, '#fff', edge], [104, 4, '#fff'], [140, 0.1, '#fff']], landMat]]) {
      const m = new THREE.Mesh(ribbonGeo(ctx, ranges, side(s, pts), { colors: mat === sandMat, lift }), mat); m.receiveShadow = true; grp.add(m);
    }
  }
  // lane rope of striped floats along both sides, just outside where karts can go
  const rope = tex(16, 128, (c, w, h) => { c.fillStyle = mix(K.pale, K.ink, 0.5); c.fillRect(0, 0, w, h); for (let k = 0; k < 4; k++) { c.fillStyle = k % 2 ? K.pale : K.a; c.beginPath(); c.roundRect(-4, k * 32 + 2, w + 8, 28, 10); c.fill(); } }, true);
  const ropeMat = paint({ map: rope }, { grain: 0, rim: 0.6 });
  for (const s of [-1, 1]) grp.add(new THREE.Mesh(ribbonGeo(ctx, ranges, [[-3, 0.6], [-2.2, 3], [0, 4.2], [2.2, 3], [3, 0.6]].map(([d, y], k) => ({ l: s * (half + 3) + d, y, u: k / 4 })), { vLen: 56 }), ropeMat));

  const lap = shoreMaterial(look.water.foam), items = [], ducks = [], beach = look.ground.detail === 'sand', stone = beach ? ['#b9a08c', '#ead9c0'] : ['#8d93a6', '#c9ccd2'];
  for (const z of ctx.water) {
    for (let i = z.from + 3; i < z.to - 1; i += 11) for (const s of [-1, 1]) { const f = ctx.frame(i, s * (half + 11)); items.push({ x: f.x, y: 1, z: f.z, ph: rnd() * 6, ry: rnd() * 6 }); }
    for (let i = z.from + 12; i < z.to - 6; i += 26) { // ducks come in little families
      const lat = (rnd() < 0.5 ? -1 : 1) * (half - 52);
      [[0, 0, 1.15], [-6, 5, 0.62], [-9.4, -4, 0.62], [-12.6, 3, 0.58]].slice(0, rnd() < 0.55 ? 4 : 1).forEach(([di, dl, s]) => { const f = ctx.frame(i, lat), q = ctx.frame(i + 1, lat), ux = (q.x - f.x) / 14, uz = (q.z - f.z) / 14; ducks.push({ x: f.x + ux * di * 7 - uz * dl, y: 1, z: f.z + uz * di * 7 + ux * dl, ph: rnd() * 6, ry: 0.25 - f.a, s, color: s > 1 ? '#fff6dc' : '#ffffff' }); });
    }
    // a wooden slipway where the road runs into the river, and another where it climbs out
    for (const [idx, d] of [[z.from, -1], [z.to, 1]]) F.road(idx, 0, () => {
      for (let k = 0; k < 4; k++) B.box(k % 2 ? K.wood[1] : mix(K.wood[0], K.wood[1], 0.6), 9.4, 1.3, half * 2 + 40, d * (4 + k * 9.8), 0.2, 0, { b: 0 });
      for (const s of [-1, 1]) { post(F, 26, 4, d * 6, 0, s * (half + 24)); post(F, 20, 3.4, d * 34, 0, s * (half + 24)); }
    });
    // wavelets lapping up to both of them
    for (const [idx, d] of [[z.from, 1], [z.to, -1]]) {
      const f = ctx.frame(idx, 0), g = new THREE.BufferGeometry(), p = [], uv = [], w = half + 14;
      for (const [x, l] of [[-0.5, -w], [-0.5, w], [80, -w], [80, w]]) { p.push(f.x + Math.cos(f.a) * d * x - Math.sin(f.a) * l, 1, f.z + Math.sin(f.a) * d * x + Math.cos(f.a) * l); uv.push(x > 0 ? 1 : 0, l); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(d > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]);
      const m = new THREE.Mesh(g, lap); m.renderOrder = 1; grp.add(m);
    }
    // stones with reeds or beach grass, in groups along the bank
    for (let i = z.from + 9, k = 0; i < z.to - 8; i += 13 + Math.floor(rnd() * 12), k++) {
      const s = k % 3 ? (k % 2 ? 1 : -1) : -1, big = 0.8 + rnd() * 0.7;
      F.road(i, s * (half + 25 + rnd() * 10), () => {
        B.blob(stone, 12 * big, 0, 7, 0, 1.25, 0.75, 1, { seed: k % 5, rough: 0.28 }); B.blob(stone, 7 * big, 15 * big, 5, -s * 6, 1.1, 0.8, 1, { seed: (k + 2) % 5, rough: 0.28 });
        for (let q = 0; q < 5; q++) B.tuft(beach ? ['#a9a45c', '#dcd890'] : ['#4f9a56', '#a9d873'], beach ? 1.1 : 1.35, -10 * big - q * 5, 6.5, s * (3 + (q * 7) % 11), { cell: beach || q % 2 ? LEAF.grass : LEAF.reed, h: beach ? 1 : 1.7 });
      });
    }
    // splash arch
    F.road(z.from - 9, 0, () => {
      gantrySign(F, 'splash', 7);
      for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.lathe(K.dark ? K.c : [mix(K.c, K.ink, 0.15), mix(K.c, '#ffffff', 0.55)], [[0, 0], [4.6, 1.8], [6.4, 6], [4, 12], [0, 19]].map(([r, y]) => [r * (1 - k * 0.22), y * (1 - k * 0.22)]), -6, CLEAR + 13 - k * 2, s * (82 + k * 17), { seg: 10 });
    });
  }
  // buoys: a round float with a striped mast and a lamp
  const buoy = proto((b) => {
    b.lathe([mix(K.a, K.ink, 0.3), K.a], [[4, -3], [9, -1], [10.4, 3], [9, 7], [5, 9]], 0, 0, 0, { seg: 12 }); b.lathe(K.pale, [[10, 1.4], [10.9, 3], [10, 4.6]], 0, 0, 0, { seg: 12 });
    b.lathe(K.pale, [[4.4, 8.6], [3.2, 13]], 0, 0, 0, { seg: 8 }); b.lathe(K.a, [[3.2, 13], [2.6, 17.5]], 0, 0, 0, { seg: 8 }); b.lathe(K.pale, [[2.6, 17.5], [2.1, 22]], 0, 0, 0, { seg: 8 }); b.sph([K.gold, '#fff2b8'], 3.7, 0, 25, 0);
  });
  const duck = proto((b) => {
    const Y = ['#ffc94a', '#fff09c'], W = ['#ffbe3a', '#ffe27a'];
    b.lathe(Y, [[4, 0], [9, 2.4], [10, 6], [7.6, 10], [3.4, 12], [0, 12.6]], 0, 0, 0, { seg: 14, sx: 1.3 }); b.sph(['#ffdf80', '#fff3bd'], 6.4, 7, 6.4, 0, 0.95, 0.95, 1);
    b.cyl(Y, 5.6, 4.6, 7, 5.6, 8.4, 0, { seg: 12 }); b.sph(Y, 6.4, 6.6, 17, 0, 1, 1, 0.98); // neck and head
    b.cone(Y, 5, 12, -8, 7, 0, { rz: 0.8, seg: 14 }); // upturned tail
    b.lathe('#ffffff', [[11.6, -0.5], [12.8, 0.5], [14.2, -0.5]], 0, 0, 0, { seg: 20, sx: 1.3 }); // ripple
    for (const s of [-1, 1]) { b.sph(W, 5.4, -2.6, 8.4, s * 8.4, 1.45, 0.72, 0.5, { ry: s * 0.2, rz: -0.22 }); b.sph('#33243f', 1.15, 11, 18, s * 3.4, 0.7, 1.2, 1); }
    b.sph(['#e2752c', '#ff9d3c'], 2.9, 13, 15, 0, 1.3, 0.5, 1.15);
  });
  const bob = (h, tilt) => (it, t, o) => { o.y = 0.6 + Math.sin(t * 1.9 + it.ph) * h; o.rz = Math.sin(t * 1.6 + it.ph) * tilt; o.rx = Math.cos(t * 1.3 + it.ph) * tilt; };
  for (const [g, list, move] of [[buoy, items, bob(1.3, 0.13)], [duck, ducks, (it, t, o) => { bob(1.2, 0.05)(it, t, o); o.ry = it.ry + Math.sin(t * 0.5 + it.ph) * 0.3; }]]) if (list.length) { const s = swarm(g, list, move); anim.push(s.update); grp.add(s.mesh); }
  grp.add(F.S.build());
  B.rnd = keep;
  return grp;
}

// ------------------------------------------------------------------ glide
/** Deck boards with arrows painted across them. */
function deckTexture(K) {
  return tex(512, 256, (c, w, h) => {
    c.fillStyle = K.dark ? '#3a2f74' : K.pale; c.fillRect(0, 0, w, h);
    c.fillStyle = K.a;
    for (const x of [0.2, 0.5, 0.8]) { const X = x * w, q = 56, y = 34; c.beginPath(); c.moveTo(X - q, y + 96); c.lineTo(X, y); c.lineTo(X + q, y + 96); c.lineTo(X + q, y + 166); c.lineTo(X, y + 70); c.lineTo(X - q, y + 166); c.closePath(); c.fill(); }
    for (let k = 0; k < 8; k++) { const y = k * 32; c.fillStyle = k % 2 ? 'rgba(60,36,70,0.05)' : 'rgba(255,255,255,0.08)'; c.fillRect(0, y, w, 32); c.fillStyle = 'rgba(60,36,70,0.22)'; c.fillRect(0, y, w, 2.5); }
    for (const x of [0, w - 26]) { c.fillStyle = K.c; c.fillRect(x, 0, 26, h); }
  }, true);
}
/** Landing mat: a chequered edge to aim for, then arrows leading you on. */
function matTexture(K) {
  return tex(512, 256, (c, w, h) => {
    const A = K.dark ? '#3a2f74' : K.pale; c.fillStyle = A; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 24; i++) for (let j = 0; j < 3; j++) { c.fillStyle = (i + j) % 2 ? mix(K.ink, '#6a6080', 0.2) : K.pale; c.fillRect(i * w / 24, h - (j + 1) * w / 24 * 0.9, w / 24 + 1, w / 24 * 0.9 + 1); }
    c.fillStyle = K.a;
    for (let q = 0; q < 3; q++) for (let k = 0; k < 2; k++) { const x = w * (0.2 + q * 0.3), y = 18 + k * 76, s = 58; c.beginPath(); c.moveTo(x - s, y + 54); c.lineTo(x, y); c.lineTo(x + s, y + 54); c.lineTo(x + s, y + 88); c.lineTo(x, y + 34); c.lineTo(x - s, y + 88); c.closePath(); c.fill(); }
    c.fillStyle = K.c; c.fillRect(0, 0, 14, h); c.fillRect(w - 14, 0, 14, h);
  });
}
const star = () => cut('star', 7, 1.4, (s) => { for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + Math.PI / 2, r = i % 2 ? 5 : 10.5; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.closePath(); });

export function glideZone(ctx, look, B, anim, shared) {
  const grp = new THREE.Group(), half = ctx.half, ramps = [];
  grp.userData.heightAt = () => 0;
  if (!ctx.glide.length) return grp;
  const F = furniture(ctx, B), { K } = F, keep = B.rnd; B.rnd = mulberry(99);
  const deck = paint({ map: deckTexture(K) }, { grain: 0.1, rim: 0 }), mat = paint({ map: matTexture(K) }, { grain: 0.1, rim: 0 }), socks = [];
  for (const z of ctx.glide) {
    const n = 10, a = z.from - n, H = RAMP_H, hAt = (j) => 0.6 + H * Math.pow((j - a) / n, 1.7);
    ramps.push({ a, from: z.from, hAt });
    // deck
    const pos = [], uv = [], idx = [];
    for (let j = a; j <= z.from; j++) for (const l of [-half - 2, half + 2]) { const f = ctx.frame(j, l); pos.push(f.x, hAt(j), f.z); uv.push(l < 0 ? 0 : 1, (j - a) * 0.2); }
    for (let j = 0; j < n; j++) { const A = j * 2; idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, deck); m.receiveShadow = true; grp.add(m);
    // sides: upright boards under a rail that sweeps up to the lip
    for (const s of [-1, 1]) for (let j = a; j < z.from; j++) {
      const lat = s * (half + 5), f = ctx.frame(j, lat), q = ctx.frame(j + 1, lat), L = Math.hypot(q.x - f.x, q.z - f.z), h0 = hAt(j), h1 = hAt(j + 1);
      F.place(f.x, 0, f.z, -Math.atan2(q.z - f.z, q.x - f.x), () => {
        for (let k = 0; k < 2; k++) B.box(K.dark ? ['#241d4c', '#40357e'] : k ? K.wood : [mix(K.wood[0], K.ink, 0.12), mix(K.wood[1], K.wood[0], 0.35)], L / 2 - 0.6, h0 + (h1 - h0) * (k + 0.5) / 2 + 1, 4, (k + 0.5) * L / 2, 0, 0, { b: 0 });
        pole(B, K.dark ? K.c : [K.deep, K.a], 3, [0, h0 + 2.6, 0], [L, h1 + 2.6, 0], { glow: K.dark, seg: 8 });
        if (j % 3 === 0 && h0 > 5) pole(B, K.wood, 2, [L / 2, 0, s * (4 + h0 * 0.7)], [L / 2, h0 - 1, s * 2], { seg: 6 }); // props leaning in
      });
    }
    const yl = hAt(z.from);
    F.road(z.from, 0, () => {
      B.box(K.dark ? ['#241d4c', '#40357e'] : [mix(K.wood[0], K.ink, 0.3), K.wood[0]], 4, yl - 1, half * 2 + 12, 0, 0, 0);
      B.box(K.dark ? K.a : [K.deep, K.a], 7, 5, half * 2 + 16, 0, yl - 3.4, 0, { b: 1.6, glow: K.dark }); B.box('#ffe9a6', 1.6, 1.6, half * 2 + 10, 3.4, yl - 0.4, 0, { glow: true, b: 0 });
      for (const s of [-1, 1]) { B.cyl(K.stone, 9, 7.5, 6, 0, 0, s * (half + 24)); post(F, 64, 3.6, 0, 5, s * (half + 24)); }
    });
    for (const s of [-1, 1]) socks.push({ i: z.from, lat: s * (half + 24), y: 66 }, { i: z.to + 10, lat: s * (half + 40), y: 52 });
    if (z.from > 80 && [-28, -20, -12].every((d) => Math.abs(ctx.curv(z.from + d, 9)) < 0.3)) for (const s of [-1, 1]) flagRow(F, z.from - 27, 3, s, { lat: 40, step: 5, rise: 0.12 }); // not next to the stands, nor in front of a bend's arrow boards
    F.road(z.from - 6, 0, () => {
      gantrySign(F, 'glide', 7);
      for (const s of [-1, 1]) put(B, wing(), K.dark ? K.c : K.stone[1], -8, CLEAR + 25, s * 54, { ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, sx: 1.05, sy: 1.05, glow: K.dark });
    });
    // landing: painted mat between rolled cushions
    const strip = Array.from({ length: 13 }, (_, k) => ({ l: (k / 6 - 1) * half, y: 0.9, u: k / 12 })), lm = new THREE.Mesh(ribbonGeo(ctx, [[z.to, z.to + 10]], strip), mat), U = lm.geometry.attributes.uv;
    for (let k = 0; k < U.count; k++) U.setY(k, Math.floor(k / 13) / 10); // the picture spans the whole mat once
    lm.receiveShadow = true; grp.add(lm);
    for (const s of [-1, 1]) for (let j = 0; j < 7; j++) F.verge(z.to + 1 + j * 2, s, 27, () => { B.lathe(K.dark ? (j % 2 ? K.c : K.a) : j % 2 ? [mix(K.pale, K.ink, 0.2), K.pale] : [K.deep, K.a], [[0, -13], [6, -12.4], [8.4, -9.5], [8.4, 9.5], [6, 12.4], [0, 13]], 0, 8, 0, { rz: Math.PI / 2, seg: 12 }); for (const x of [-7, 7]) B.lathe(K.dark ? K.wood[1] : K.c, [[8.5, -1], [8.9, 0], [8.5, 1]], x, 8, 0, { rz: Math.PI / 2, seg: 12 }); });
    for (const s of [-1, 1]) F.road(z.to + 10, s * (half + 40), () => { B.cyl(K.stone, 8, 7, 5, 0, 0, 0); post(F, 50, 3, 0, 4, 0); });
  }
  // windsocks at the lip and at the landing
  const sock = proto((b) => { for (let k = 0; k < 5; k++) b.lathe(k % 2 ? K.pale : K.a, [[6.6 - k * 0.85, 0], [5.75 - k * 0.85, 7.6]], 3 + k * 7.4, -k * k * 0.42, 0, { rz: -Math.PI / 2 - k * 0.1, seg: 8 }); b.cyl(K.wood[1], 0.9, 0.9, 5, 0, -2.5, 0); });
  const ws = swarm(sock, socks.map((q, k) => { const f = ctx.frame(q.i, q.lat); return { x: f.x, y: q.y, z: f.z, ry: -f.a, ph: k * 1.7 }; }), (it, t, o) => { o.ry = it.ry + Math.sin(t * 0.9 + it.ph) * 0.3; o.rz = Math.sin(t * 3.1 + it.ph) * 0.07; });
  ws.mesh.material = paint({ vertexColors: true, side: THREE.DoubleSide }, { grain: 0.05 }); anim.push(ws.update); grp.add(ws.mesh);
  // boost rings: the same ones the physics uses (track.glideRings), so flying through one pays out
  const rings = ctx.track.glideRings.map((r, k) => ({ x: r.x, y: r.z + 16, z: r.y, ry: Math.PI / 2 - r.angle, ph: k * 1.3 }));
  const hoop = proto((b) => { b.tor(['#ff9f2e', '#ffd95e'], 40, 4.8, 0, 0, 0, { seg: 30 }); for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + Math.PI / 2; put(b, star(), ['#ffc93c', '#fff2b0'], Math.cos(a) * 40, Math.sin(a) * 40, 0, { rz: a - Math.PI / 2, sx: 1.05, sy: 1.05, sz: 1.4 }); } });
  const glow = proto((b) => { b.tor('#fff6cf', 34, 1.3, 0, 0, 0, { seg: 26 }); });
  const spin = (it, t, o) => { o.s = 1 + Math.sin(t * 3 + it.ph) * 0.04; o.rz = t * 0.5 + it.ph; };
  const rs = swarm(hoop, rings, spin, { material: paint({ vertexColors: true, emissive: '#ff9a2e', emissiveIntensity: K.dark ? 0.5 : 0.16 }, { grain: 0 }) }), rg = swarm(glow, rings, (it, t, o) => { spin(it, t, o); o.s *= 1 - 0.16 * ((t * 0.8 + it.ph) % 1); }, { material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  anim.push(rs.update, rg.update); grp.add(rs.mesh, rg.mesh, F.S.build());
  grp.userData.heightAt = (x, z) => {
    const { i, d } = ctx.near(x, z);
    if (d > half) return 0;
    for (const r of ramps) if (i >= r.a && i <= r.from) {
      const p = ctx.frame(i, 0), q = ctx.frame(i + 1, 0), L = Math.hypot(q.x - p.x, q.z - p.z);
      const u = Math.max(r.a, Math.min(r.from, i + ((x - p.x) * (q.x - p.x) + (z - p.z) * (q.z - p.z)) / (L * L)));
      const j = Math.min(r.from - 1, Math.floor(u));
      return r.hAt(j) + (r.hAt(j + 1) - r.hAt(j)) * (u - j);
    }
    return 0;
  };
  B.rnd = keep;
  return grp;
}

// ------------------------------------------------------------------ canyon under a glide gap (non-island courses)
export function pit(ctx, look, z, shared, depth = 170) {
  const grp = new THREE.Group(), C = new THREE.Color(), built = tidy(ctx), snow = look.ground.detail === 'snow', own = look.pit.own; // own: the course builds its own cliffs, so only the turf lip and the river are needed
  const raw = holePoly(ctx, z, ctx.half + 130), P = [];
  raw.forEach((p, e) => { const q = raw[(e + 1) % raw.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 22)); for (let k = 0; k < n; k++) P.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]); });
  const n = P.length, area = P.reduce((s, p, e) => { const q = P[(e + 1) % n]; return s + p[0] * q[1] - q[0] * p[1]; }, 0), way = area > 0 ? 1 : -1;
  const N = P.map((_, e) => { const a = P[(e + n - 2) % n], b = P[(e + 2) % n], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [(-dz / L) * way, (dx / L) * way]; }); // points into the hole
  const bulge = P.map(([x, y]) => (built ? 0 : (noiseAt(x / 420, y / 420) - 0.5) * 44 + (noiseAt(y / 150 + 0.3, x / 150) - 0.5) * 20));
  const ragged = P.map(([x, y]) => (built ? 0 : noiseAt(x / 90, y / 90) * 13));
  const { top, mid, low } = look.pit, lit = mix(mid, '#fff2dc', 0.28), soil = mix(mid, low, 0.35), far = mix(low, look.water.deep, 0.35);
  // [height, how far the wall leans into the hole, colour, follows the ragged turf line?]: turf lip, undercut, then ledges of banded rock
  const rows = [[0, 0, top], [-3, 5, top], [-11, 5.5, mix(top, mid, 0.18), 1], [-12, 0, soil, 1], [-29, 2, mid], [-30, 6, lit], [-42, 6, lit], [-44, 1, mid], [-74, 4, mid], [-75.5, 9, lit], [-84, 9, mix(mid, lit, 0.5)], [-86, 3, mix(mid, low, 0.35)], [-122, 8, mix(mid, low, 0.7)], [-124, 14, low], [-depth + 8, 22, far], [-depth - 2, 34, far]];
  const pos = [], col = [], idx = [], K = rows.length, lean = (e, r) => rows[r][1] + bulge[e] * ss(8, 60, -rows[r][0]);
  for (let e = 0; e < n; e++) for (let r = 0; r < K; r++) { const d = lean(e, r); pos.push(P[e][0] + N[e][0] * d, rows[r][0] - (rows[r][3] ? ragged[e] : 0), P[e][1] + N[e][1] * d); C.set(rows[r][2]); col.push(C.r, C.g, C.b); }
  for (let e = 0; e < n; e++) for (let r = 0; r < (own ? 6 : K - 1); r++) { const A = e * K + r, D = ((e + 1) % n) * K + r; idx.push(A, D, A + 1, D, D + 1, A + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  grp.add(new THREE.Mesh(g, paint({ vertexColors: true, side: THREE.DoubleSide }, { grain: 0.24, rim: 0.4 })));
  // water far below, with foam round its edge
  const shape = new THREE.Shape(); P.forEach(([x, y], i) => (i ? shape.lineTo(x, -y) : shape.moveTo(x, -y))); shape.closePath();
  const floor = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), waterMaterial(look.water, { flow: 0 })); floor.position.y = -depth; grp.add(floor);
  const b = new Builder({ chunk: 1e9, ao: false }), foam = (e, w0, w1) => { const d = lean(e, K - 2) + 6; return [P[e][0] + N[e][0] * (d + w0), P[e][1] + N[e][1] * (d + w0), P[e][0] + N[e][0] * (d + w1), P[e][1] + N[e][1] * (d + w1)]; };
  const fp = [], fi = []; for (let e = 0; e < n; e++) { const q = foam(e, -12, 5 + 6 * Math.sin(e * 1.7) + ragged[e] * 0.6); fp.push(q[0], 0, q[1], q[2], 0, q[3]); const A = e * 2, D = ((e + 1) % n) * 2; fi.push(A, A + 1, D, D, A + 1, D + 1); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setIndex(fi);
  const fm = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ color: mix(look.water.foam, look.water.light, 0.25), side: THREE.DoubleSide })); fm.position.y = -depth + 0.7; grp.add(fm);

  const at = (e, r, d = 0) => [P[e][0] + N[e][0] * (lean(e, r) + d), P[e][1] + N[e][1] * (lean(e, r) + d), Math.atan2(N[e][0], N[e][1])];
  if (built) { // city: strips of light round the shaft
    for (const [r, c] of [[5, look.trim.a], [9, look.trim.c]]) for (let e = 0; e < n; e++) { const p = at(e, r, 1), q = at((e + 1) % n, r, 1), y = rows[r][0] - 5; pole(b, c, 1.6, [p[0], y, p[1]], [q[0], y, q[1]], { seg: 5, glow: true }); }
  } else if (!own) {
    const falls = [0.24, 0.74].map((u) => Math.floor(u * n));
    // boulders in the water, in threes, and a few on the ledges
    for (let k = 0; k < 9; k++) { const e = Math.floor(((k + 0.4) / 9) * n), [x, y, ry] = at(e, K - 2, 22); b.at(x, -depth, y, ry, 0.8 + (k % 3) * 0.35, () => { b.blob([far, mix(mid, low, 0.4)], 20, 0, 4, 0, 1.2, 0.8, 1, { seed: k % 5, rough: 0.3 }); b.blob([far, mix(mid, low, 0.5)], 12, 24, 2, 10, 1.1, 0.8, 1, { seed: (k + 2) % 5, rough: 0.3 }); }); }
    if (snow) for (let e = 0; e < n; e += 2) { const [x, y] = at(e, 2, -1), L = 9 + ((e * 13) % 17); b.cone(['#bfe0ff', '#f4faff'], 2.4 + (e % 3) * 0.7, L, x, -9 - ragged[e], y, { rx: Math.PI, seg: 5 }); }
    else for (let e = 3; e < n; e += 5) { if (falls.some((f) => Math.abs(e - f) < 6)) continue; const [x, y] = at(e, 9, 4); if (noiseAt(P[e][0] / 300, P[e][1] / 300) > 0.5) b.puff([mix(top, mid, 0.25), top], 9 + (e % 3) * 2, x, rows[9][0] + 4, y, 1.2, 0.8, 1, { n: 9 }); }
    // a waterfall half-way along each side... except where everything is frozen
    if (!snow) for (const e of falls) grp.add(waterfall(e));
  }
  function waterfall(e0) {
    const w = 3, fallP = [], fallU = [], fallI = [], cols = w * 2 + 1, prof = [[1, 0.6, -34], [1, 0.7, 6], [3, -20, 13], [7, -70, 14], [13, -124, 13], [14, -depth + 8, 9], [15, -depth - 1, 6]]; let v = 0;
    prof.forEach(([r, y, out], k) => { if (k) v += Math.hypot(y - prof[k - 1][1], out - prof[k - 1][2]); for (let c = -w; c <= w; c++) { const e = (e0 + c + n) % n, d = (r === 1 ? 0 : Math.max(lean(e, r), 0)) + out; fallP.push(P[e][0] + N[e][0] * d, y, P[e][1] + N[e][1] * d); fallU.push((c / w) * 24, v); } });
    for (let k = 0; k < prof.length - 1; k++) for (let c = 0; c < cols - 1; c++) { const A = k * cols + c; fallI.push(A, A + 1, A + cols, A + 1, A + cols + 1, A + cols); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(fallP, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(fallU, 2)); q.setIndex(fallI);
    const m = waterMaterial(look.water, { space: 'uv', half: 34, flow: 150, scale: 0.55 }); m.side = THREE.DoubleSide;
    for (const s of [-1, 1]) { const e = (e0 + s * (w + 1) + n) % n, [x, y, ry] = at(e, 0, -12); b.at(x, 0, y, ry, 1, () => { b.blob([mix(low, mid, 0.5), lit], 15, 0, 5, 0, 1, 0.8, 1.3, { seed: 1, rough: 0.3 }); b.blob([mix(low, mid, 0.5), lit], 9, s * -4, 3, -20, 1.2, 0.8, 1, { seed: 3, rough: 0.3 }); }); }
    for (let k = 0; k < 11; k++) { const [x, y] = at((e0 + Math.round((k / 10 - 0.5) * 2 * w) + n) % n, K - 1, 5 + ((k * 7) % 4) * 6); b.sph(look.water.foam, 9 + ((k * 5) % 4) * 2.5, x, -depth, y, 1.2, 0.5, 1.2, { glow: true }); } // churned up foam at its foot
    return new THREE.Mesh(q, m);
  }
  grp.add(b.build());
  return grp;
}
