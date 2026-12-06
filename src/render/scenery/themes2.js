// Course themes, part 2: Neon City, Coral Lagoon, Cloudtop Gardens.
import * as THREE from 'three';
import { PAL, PASTELS, tex, proto, swarm, mulberry, findSpot } from './kit.js';
import { cloudPuff, birds, rainbow, pick, rock } from './props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

// ============================================================ NEON
function neonSignTexture(text, c1, c2) {
  return tex(512, 256, (c, w, h) => {
    c.fillStyle = '#2b2358'; rr(c, 0, 0, w, h, 36); c.fill();
    c.fillStyle = '#382d6e'; rr(c, 12, 12, w - 24, h - 24, 28); c.fill();
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.shadowColor = c1; c.shadowBlur = 18; c.strokeStyle = c1; c.lineWidth = 7; rr(c, 26, 26, w - 52, h - 52, 22); c.stroke();
    c.shadowBlur = 0;
    for (let k = 0; k < 18; k++) { c.fillStyle = k % 2 ? c2 : '#fff6d0'; c.beginPath(); c.arc(40 + k * ((w - 80) / 17), 16, 4.5, 0, 7); c.fill(); c.beginPath(); c.arc(40 + k * ((w - 80) / 17), h - 16, 4.5, 0, 7); c.fill(); }
    const words = text.split(' ');
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const font = (s) => `900 italic ${s}px "Barlow Condensed", "Arial Narrow", system-ui, sans-serif`;
    words.forEach((wd, k) => {
      let s = words.length > 1 ? 82 : 112; c.font = font(s);
      while (c.measureText(wd).width > w - 110) { s -= 4; c.font = font(s); }
      const y = h / 2 + (k - (words.length - 1) / 2) * 86 + 4;
      c.shadowColor = k % 2 ? c1 : c2; c.shadowBlur = 24; c.fillStyle = k % 2 ? c1 : c2; c.fillText(wd, w / 2, y); c.shadowBlur = 0;
      c.fillStyle = '#fffafc'; c.globalAlpha = 0.6; c.fillText(wd, w / 2, y); c.globalAlpha = 1;
    });
  });
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export function neon(ctx, B, anim, scene) {
  const r = ctx.rnd, half = ctx.half;
  const NEON = ['#ff9fd6', '#8ff3ff', '#ffe98a', '#c8b2ff', '#9cffd0'];
  // --- ferris wheel
  const sp = findSpot(ctx, { lat: 360, len: 14, maxCurv: 5, clearance: 360 });
  if (sp) {
    const f = ctx.frame(sp.i + 7, sp.side * (sp.lat + 120)), yaw = faceRoad(sp.side, f.a) + sp.side * 0.7;
    const R = 200, hy = 240, W = new (B.constructor)({ chunk: 1e9 });
    W.tor(PAL.gum, R, 5, 0, 0, 0, { seg: 36 }); W.tor(PAL.lilac, R * 0.55, 3.5, 0, 0, 0, { seg: 24 });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; W.box(PAL.cream, 3.4, R, 3.4, 0, 0, 0, { rz: a }); W.sph('#fff6c8', 5, -Math.sin(a) * R, Math.cos(a) * R, 0, 1, 1, 1, { glow: true }); }
    W.sph(PAL.lemon, 14, 0, 0, 0);
    const wheel = W.build(), spin = new THREE.Group(), holder = new THREE.Group();
    spin.add(wheel); holder.add(spin); holder.position.set(f.x, hy, f.z); holder.rotation.y = yaw; scene.add(holder);
    at(B, f.x, 0, yaw, 1, () => {
      for (const s of [-1, 1]) { B.cyl(PAL.lilacD, 7, 5, hy + 6, s * 110, 0, 0, { rz: -s * Math.atan(110 / hy), seg: 8 }); B.box(PAL.mint, 36, 6, 18, s * 110, 0, 0); B.cyl(PAL.lilacD, 7, 5, hy + 6, s * 110, 0, 28, { rz: -s * Math.atan(110 / hy), seg: 8 }); }
      B.sph(PAL.plum, 12, 0, hy, 14);
    });
    ctx.reserve(f.x, f.z, 330); ctx.mark('ferris', f.x, f.z);
    const cab = proto((b) => { b.cyl(PAL.plum, 1, 1, 18, 0, 0, 0, { seg: 4 }); b.box('#ffffff', 22, 16, 18, 0, -16, 0); b.box('#ffffff', 25, 3, 21, 0, -2, 0); b.box('#bfe6ff', 17, 8, 19, 0, -13, 0); });
    const cabs = []; for (let k = 0; k < 12; k++) cabs.push({ x: 0, y: 0, z: 0, ph: (k / 12) * TAU, color: PASTELS[k % 6], ry: yaw });
    const cs = swarm(cab, cabs, (it, t, o) => {
      const a = it.ph + t * 0.12, ux = Math.cos(yaw), uz = -Math.sin(yaw);
      o.x = f.x + ux * Math.cos(a) * R * -Math.sin(0) + ux * (-Math.sin(a)) * R; o.z = f.z + uz * (-Math.sin(a)) * R; o.y = hy + Math.cos(a) * R - 4; o.s = 1.2;
    });
    anim.push(cs.update, (t) => { spin.rotation.z = t * 0.12; }); scene.add(cs.mesh);
  }
  // --- skyline: instanced towers with lit windows
  const win = tex(64, 128, (c, w, h) => {
    c.fillStyle = '#2d2660'; c.fillRect(0, 0, w, h);
    const rr2 = mulberry(5);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
      const on = rr2() < 0.58;
      c.fillStyle = on ? ['#ffe98a', '#8ff3ff', '#ffb8e0', '#fff4c8'][Math.floor(rr2() * 4)] : '#41377c';
      rr(c, 5 + x * 15, 6 + y * 15, 10, 10, 2); c.fill();
    }
  }, true);
  const classes = [150, 240, 360, 520].map((h) => {
    const g = new THREE.BoxGeometry(110, h, 110); g.translate(0, h / 2, 0);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * (h / 110) * 1.0);
    return { g, h, items: [] };
  });
  const tint = ['#ffffff', '#ffe0f2', '#dcf6ff', '#e8deff', '#fff4d6'];
  const bld = (x, z, k, sx, sz, ry) => classes[k].items.push({ x, z, k, sx, sz, ry, c: pick(r, tint), cap: pick(r, NEON) });
  ctx.beside(5, 230, 560, (x, z, a) => { bld(x, z, Math.floor(r() * 3), 0.8 + r() * 0.8, 0.8 + r() * 0.8, a); });
  ctx.far(60, 600, 2800, (x, z, a) => { bld(x, z, 2 + (r() < 0.5 ? 1 : 0), 1 + r() * 1.5, 1 + r() * 1.5, a); }, 300, 120);
  const winMat = new THREE.MeshBasicMaterial({ map: win });
  const capG = new THREE.BoxGeometry(110, 7, 110).translate(0, 3.5, 0);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c4 = new THREE.Color();
  for (const cl of classes) {
    if (!cl.items.length) continue;
    const mesh = new THREE.InstancedMesh(cl.g, winMat, cl.items.length), caps = new THREE.InstancedMesh(capG, new THREE.MeshBasicMaterial(), cl.items.length);
    cl.items.forEach((it, i) => {
      const sy = 0.9 + r() * 0.5;
      q.setFromEuler(e.set(0, -it.ry, 0));
      mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(it.x, 0, it.z), q, new THREE.Vector3(it.sx, sy, it.sz)));
      mesh.setColorAt(i, c4.set(it.c));
      caps.setMatrixAt(i, m4.compose(new THREE.Vector3(it.x, cl.h * sy, it.z), q, new THREE.Vector3(it.sx * 1.06, 1, it.sz * 1.06)));
      caps.setColorAt(i, c4.set(it.cap).multiplyScalar(0.5));
      if (r() < 0.5) { B.cyl('#6b5aa8', 2.5, 1.5, 60, it.x, cl.h * sy + 7, it.z, { seg: 5 }); B.sph(it.cap, 5, it.x, cl.h * sy + 68, it.z, 1, 1, 1, { glow: true }); }
    });
    mesh.frustumCulled = false; caps.frustumCulled = false;
    scene.add(mesh, caps);
  }
  // --- billboards with flickering neon
  const signs = [];
  const texts = [['NOODLES', 0, 1], ['ARCADE', 1, 0], ['MOCHI', 0, 2], ['HOT BUNS', 2, 0], ['KARAOKE', 3, 0], ['SPACE DONUTS', 0, 3], ['MEOW MART', 1, 2], ['BUBBLE TEA', 4, 0]];
  const texCache = texts.map(([t, a, b]) => neonSignTexture(t, NEON[a], NEON[b]));
  let n = 0;
  ctx.beside(14, 100, 170, (x, z, a, i, side) => {
    const k = n++ % texts.length;
    if (n > 20) return;
    const w = 150, h = 75, y = 70;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texCache[k], side: THREE.DoubleSide }));
    m.position.set(x, y + h / 2, z); m.rotation.y = faceRoad(side, a);
    scene.add(m); signs.push({ m, ph: r() * 10 });
    at(B, x, z, faceRoad(side, a), 1, () => { for (const s of [-1, 1]) B.cyl('#6b5aa8', 4, 3.4, y + 2, s * 52, 0, -2); B.box('#4a3d8c', w + 8, 6, 6, 0, y - 4, -2); B.box('#4a3d8c', w + 8, 6, 6, 0, y + h - 2, -2); });
    ctx.reserve(x, z, 70);
  });
  anim.push((t) => { for (const s of signs) { const f = Math.sin(t * 2.2 + s.ph) > -0.88 ? 1 : 0.4; const w = 0.9 + 0.1 * Math.sin(t * 9 + s.ph); s.m.material.color.setScalar(f * w); } });
  // --- lamps + neon arches
  B.lo = true;
  for (let i = 6; i < ctx.N; i += 5) {
    if (ctx.inZone(i, null, 10)) continue;
    const side = (i / 5) % 2 ? 1 : -1, f = ctx.frame(i, side * (half + 58));
    at(B, f.x, f.z, -f.a, 1, () => { B.cyl('#6b5aa8', 3, 2.4, 78, 0, 0, 0, { seg: 6 }); B.sph(NEON[(i / 5) % 5 | 0], 8, 0, 82, 0, 1, 1, 1, { glow: true }); B.cyl('#6b5aa8', 1.6, 1.6, 20, 0, 70, -side * 10, { rx: side * 1.2, seg: 5 }); });
  }
  B.lo = false;
  for (const fr of [0.14, 0.4, 0.63, 0.88]) {
    const i = Math.floor(fr * ctx.N); if (ctx.inZone(i, null, 12) || Math.abs(ctx.curv(i, 8)) > 0.2) continue;
    const f = ctx.frame(i, 0), R = half + 26;
    at(B, f.x, f.z, -f.a, 1, () => {
      for (const s of [-1, 1]) B.cyl('#6b5aa8', 6, 5, 40, 0, 0, s * R);
      B.tor('#8ff3ff', R, 3.4, 0, 40, 0, { arc: Math.PI, sy: 0.38, ry: Math.PI / 2, seg: 24, glow: true });
      B.tor('#ff9fd6', R - 9, 2.2, 0, 40, 0, { arc: Math.PI, sy: 0.36, ry: Math.PI / 2, seg: 24, glow: true });
    });
  }
  // --- sweeping searchlights
  const beams = [];
  ctx.far(3, 500, 1300, (x, z) => {
    const piv = new THREE.Group(); piv.position.set(x, 0, z);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(70, 2400, 12, 1, true).translate(0, 1200, 0), new THREE.MeshBasicMaterial({ color: pick(r, ['#ffd0ee', '#c8f6ff', '#fff2c0']), transparent: true, opacity: 0.13, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
    cone.rotation.z = 0.35 + r() * 0.3; piv.add(cone); scene.add(piv); beams.push([piv, r() * 6, (r() < 0.5 ? 1 : -1) * (0.15 + r() * 0.1)]);
  }, 800);
  anim.push((t) => beams.forEach(([p, ph, sp2]) => { p.rotation.y = ph + t * sp2; }));
  // --- space donuts
  const donut = proto((b) => { b.tor(PAL.peach, 50, 22, 0, 0, 0, { seg: 18 }); b.tor(PAL.gum, 50, 17, 0, 6, 0, { seg: 18 }); for (let k = 0; k < 14; k++) { const a = (k / 14) * TAU; b.box(pick(r, PASTELS), 2.4, 2.4, 8, Math.cos(a) * 50, 20, Math.sin(a) * 50, { ry: a, rx: 0.3 }); } });
  const ds = []; ctx.far(2, 700, 1200, (x, z) => ds.push({ x, y: 340, z, s: 1.3, ph: x }), 900);
  const dsw = swarm(donut, ds, (it, t, o) => { o.rx = 1.1; o.ry = t * 0.5 + it.ph; o.y = it.y + Math.sin(t + it.ph) * 14; });
  anim.push(dsw.update); scene.add(dsw.mesh);
  const fl = []; ctx.far(2, 400, 1000, (x, z) => fl.push({ x, z, R: 200, y: 300, n: 3 }), 900);
  birds(anim, scene, fl, { body: '#ffe0f2', tip: PAL.plumL });
}

// ============================================================ LAGOON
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

export function lagoon(ctx, B, anim, scene) {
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

// ============================================================ SKY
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

export function sky(ctx, B, anim, scene) {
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
