// Neon City
import * as THREE from 'three';
import { PAL, PASTELS, LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, findSpot } from '../kit.js';
import { bush, roundTree, pine, flower, mushroom, rock, haybale, hotAirBalloons, birds, rotors, rainbow, hill, cloudPuff, pick } from '../props.js';

const TAU = Math.PI * 2;
const at = (B, x, z, ry, s, fn) => B.at(x, 0, z, ry, s, fn);
const faceRoad = (side, a) => Math.atan2(side * Math.sin(a), -side * Math.cos(a));

export const look = {
  trim: { a: '#ff4fa8', b: '#2b2358', c: '#4fe6ff', post: '#51449a', ink: '#1c1642' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ff9fd6', tint2: '#8ff3ff', n: 700, size: 4, fall: 14, rise: true, sway: 14 }, // drifting specks in the air
  sky: { top: '#17123f', mid: '#4a2f86', bot: '#d9679f', glow: '#ff9fc9', wisps: 0.3, wisp: '#8f5cc0', stars: true, moon: true, sunSize: 2.4, sunCol: '#fff3d2' },
  fog: ['#5b3a86', 800, 4300], hemi: ['#b9a8ff', '#4a3a7c', 1.35], sunCol: '#cdbcff', sunK: 1.3, shade: '#5b4aa6', rim: '#8ff3ff', rimK: 0.4,
  ground: { a: '#2f2a5c', b: '#383168', c: '#28244f', detail: 'pave', tile: 300, k: 0.4 },
  verge: '#4a4288',
  water: { deep: '#2f2f86', light: '#6fd6ff', foam: '#ffc4ec' },
  pit: { top: '#383168', mid: '#4f3a8a', low: '#a04fb0' },
  bank: '#383168', bankTop: '#5a4f98',
  clouds: { n: 9, lit: '#c07ac8', under: '#4a3488', y: [0.14, 0.34] },
  horizon: [
    { R: 5400, top: '#6a4594', bot: '#a8568f', h: (a, n) => 220 + 620 * Math.floor(n(90, 1) * 6) / 6 * n(11, 2) },
    { R: 5000, top: '#4a3580', bot: '#7f4a90', h: (a, n) => 120 + 480 * Math.floor(n(120, 3) * 5) / 5 * n(13, 4) },
  ],
  terrain: null,
};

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
    const font = (s) => `700 ${s}px ${SIGN_FONT}`;
    words.forEach((wd, k) => {
      let s = words.length > 1 ? 82 : 112; c.font = font(s);
      while (c.measureText(wd).width > w - 110) { s -= 4; c.font = font(s); }
      const y = h / 2 + (k - (words.length - 1) / 2) * 86 + 4;
      c.shadowColor = k % 2 ? c1 : c2; c.shadowBlur = 24; c.fillStyle = k % 2 ? c1 : c2; c.fillText(wd, w / 2, y); c.shadowBlur = 0;
      c.fillStyle = '#fffafc'; c.globalAlpha = 0.6; c.fillText(wd, w / 2, y); c.globalAlpha = 1;
    });
  }, false, { text: true });
}
function rr(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }

export function build(ctx, B, anim, scene, look) {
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

