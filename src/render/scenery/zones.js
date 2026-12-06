// Zone art: rivers for water sections, ramps / gaps / landings for glide sections.
import * as THREE from 'three';
import { PAL, PASTELS, tex, proto, swarm, mainMat, mulberry } from './kit.js';
import { ribbonGeo, waterTextures } from './base.js';
import { bunting } from './dressing.js';
import { RAMP_H, glideHeight } from '../../shared/track.js';

const TAU = Math.PI * 2;

export function holePoly(ctx, z, width) {
  const L = [], R = [];
  for (let i = z.from; i <= z.to; i++) { const a = ctx.frame(i, -width), b = ctx.frame(i, width); L.push([a.x, a.z]); R.push([b.x, b.z]); }
  return L.concat(R.reverse());
}

// ------------------------------------------------------------------ water
export function waterZone(ctx, look, B, anim, shared) {
  const grp = new THREE.Group();
  if (!ctx.water.length) return grp;
  const wt = shared.water || (shared.water = waterTextures(look.water));
  const half = ctx.half, W = 2 * half + 16;
  const ranges = ctx.water.map((z) => [z.from, z.to]);
  const flow = new THREE.MeshBasicMaterial({ map: wt.base });
  const over = new THREE.MeshBasicMaterial({ map: wt.over, transparent: true, opacity: 0.55, depthWrite: false });
  const prof = [{ l: -(half + 8), y: 0.7, u: 0 }, { l: half + 8, y: 0.7, u: 1 }];
  const geo = ribbonGeo(ctx, ranges, prof, { vLen: W });
  wt.base.repeat.set(1, 1);
  grp.add(new THREE.Mesh(geo, flow));
  const o = new THREE.Mesh(geo, over); o.position.y = 0.5; grp.add(o);
  // foam at both banks
  const foam = tex(64, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0.95)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const fm = new THREE.MeshBasicMaterial({ map: foam, transparent: true, depthWrite: false });
  grp.add(new THREE.Mesh(ribbonGeo(ctx, ranges, [{ l: -(half + 8), y: 1, u: 0 }, { l: -(half - 22), y: 1, u: 1 }], { vLen: 100 }), fm));
  grp.add(new THREE.Mesh(ribbonGeo(ctx, ranges, [{ l: half - 22, y: 1, u: 1 }, { l: half + 8, y: 1, u: 0 }], { vLen: 100 }), fm));
  // banks: rounded dunes
  const bankProf = (s) => {
    const pts = [[8, 0.7, look.bankTop], [18, 6, look.bankTop], [38, 9, look.bankTop], [64, 7, look.bank], [96, 2.5, look.bank], [128, 0.2, look.bank]];
    const p = pts.map(([d, y, c]) => ({ l: s * (half + d), y, c }));
    return s < 0 ? p.reverse() : p;
  };
  const bankMat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: shared.grad });
  for (const s of [-1, 1]) grp.add(new THREE.Mesh(ribbonGeo(ctx, ranges, bankProf(s), { colors: true }), bankMat));

  const items = [], ducks = [], rnd = mulberry(909);
  for (const z of ctx.water) {
    for (let i = z.from + 2; i < z.to; i += 5) for (const s of [-1, 1]) {
      const f = ctx.frame(i, s * (half - 2));
      items.push({ x: f.x, y: 1, z: f.z, ph: rnd() * 6, s: 1 });
    }
    for (let i = z.from + 8; i < z.to - 4; i += 14) {
      const f = ctx.frame(i, (rnd() * 2 - 1) * (half - 40));
      ducks.push({ x: f.x, y: 1, z: f.z, ph: rnd() * 6, ry: rnd() * 6 });
    }
    // splash lines + banner arch where the road meets the water
    for (const [idx, face] of [[z.from, -1], [z.to, 1]]) {
      const f = ctx.frame(idx, 0);
      B.at(f.x, 0, f.z, -f.a, 1, () => {
        for (let k = 0; k < 9; k++) B.box(k % 2 ? PAL.white : PAL.sky, 7, 0.4, (2 * half + 8) / 9, 0, 0.8, -half - 4 + k * ((2 * half + 8) / 9), { glow: true });
      });
    }
    const fa = ctx.frame(z.from - 6, 0), R = half + 30;
    B.at(fa.x, 0, fa.z, -fa.a, 1, () => {
      for (const s of [-1, 1]) { B.cyl(PAL.skyD, 12, 10, 8, 0, 0, s * R); B.cyl(PAL.sky, 8, 8, 78, 0, 8, s * R); B.sph(PAL.white, 11, 0, 90, s * R); }
      B.tor(PAL.sky, R, 6, 0, 82, 0, { arc: Math.PI, sy: 0.16, ry: Math.PI / 2, seg: 24 });
      B.sign(14, 120, 30, -1.8, 78, 0, { ry: -Math.PI / 2 }); B.sign(14, 120, 30, 1.8, 78, 0, { ry: Math.PI / 2 });
    });
  }
  const buoyG = proto((b) => {
    b.cone('#ffffff', 8, 14, 0, 0, 0, { seg: 8 }); b.cyl('#ffffff', 8, 8, 5, 0, 5, 0, { seg: 8 });
    b.cyl(PAL.gum, 8.2, 8.2, 3, 0, 5, 0, { seg: 8 }); b.cyl(PAL.cream, 3, 3, 12, 0, 14, 0); b.sph(PAL.lemon, 4.5, 0, 28, 0);
  });
  const bs = swarm(buoyG, items.map((it, i) => ({ ...it, color: i % 2 ? '#ffffff' : '#ffd0ea' })), (it, t, o) => { o.y = 0.8 + Math.sin(t * 2 + it.ph) * 1.4; o.rz = Math.sin(t * 1.7 + it.ph) * 0.12; });
  anim.push(bs.update); grp.add(bs.mesh);
  if (ducks.length) {
    const duckG = proto((b) => { b.sph(PAL.lemon, 9, 0, 6, 0, 1.15, 0.85, 0.9); b.sph(PAL.lemon, 5.5, 8, 14, 0); b.cone(PAL.peachD, 2.6, 5, 12, 13, 0, { rz: -Math.PI / 2, seg: 6 }); b.sph(PAL.plum, 1, 11, 16, 3); b.sph(PAL.plum, 1, 11, 16, -3); });
    const ds = swarm(duckG, ducks, (it, t, o) => { o.y = 0.7 + Math.sin(t * 1.8 + it.ph) * 1.2; o.ry = it.ry + Math.sin(t * 0.5 + it.ph) * 0.3; });
    anim.push(ds.update); grp.add(ds.mesh);
  }
  anim.push((t) => {
    wt.base.offset.y = -t * 0.18; wt.over.offset.set(t * 0.03, -t * 0.32);
  });
  return grp;
}

// ------------------------------------------------------------------ glide
function rampTexture() {
  return tex(128, 128, (c, w, h) => {
    c.fillStyle = PAL.cream; c.fillRect(0, 0, w, h);
    const cols = [PAL.gum, PAL.lemon, PAL.mint];
    for (let k = 0; k < 2; k++) {
      c.fillStyle = cols[k];
      const y0 = k * 0.5 * h;
      c.beginPath(); c.moveTo(0, y0 + 0.36 * h); c.lineTo(w / 2, y0 + 0.04 * h); c.lineTo(w, y0 + 0.36 * h); c.lineTo(w, y0 + 0.5 * h); c.lineTo(w / 2, y0 + 0.18 * h); c.lineTo(0, y0 + 0.5 * h); c.closePath(); c.fill();
    }
    c.fillStyle = PAL.plum; c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
  }, true);
}

export function glideZone(ctx, look, B, anim, shared) {
  const grp = new THREE.Group();
  const half = ctx.half, ramps = [];
  const rt = rampTexture(), rm = new THREE.MeshToonMaterial({ map: rt, gradientMap: shared.grad, side: THREE.DoubleSide });
  const bm = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: shared.grad, side: THREE.DoubleSide });
  const land = tex(128, 128, (c, w, h) => {
    c.fillStyle = PAL.lemon; c.fillRect(0, 0, w, h);
    for (let k = 4; k >= 0; k--) { c.fillStyle = k % 2 ? PAL.white : PAL.gum; c.beginPath(); c.arc(w / 2, h / 2, 10 + k * 11, 0, TAU); c.fill(); }
    c.fillStyle = PAL.plum; c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
  }, true);
  const lm = new THREE.MeshBasicMaterial({ map: land });
  const rings = [];
  for (const z of ctx.glide) {
    const n = 10, a = z.from - n, H = RAMP_H;
    // launch ramp: top surface + coloured body
    const pos = [], uv = [], col = [], idx = [], bpos = [], bcol = [], bidx = [];
    const C = new THREE.Color();
    const hAt = (j) => 0.6 + H * Math.pow((j - a) / n, 1.7);
    for (let j = a; j <= z.from; j++) {
      const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a), y = hAt(j);
      for (const l of [-half, half]) pos.push(f.x - sn * l, y, f.z + cs * l);
      uv.push(0, (j - a) * 0.14, 1, (j - a) * 0.14);
    }
    for (let j = 0; j < n; j++) { const A = j * 2; idx.push(A, A + 1, A + 2, A + 1, A + 3, A + 2); }
    const m = new THREE.Mesh(new THREE.BufferGeometry(), rm);
    m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    m.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    m.geometry.setIndex(idx); m.geometry.computeVertexNormals();
    grp.add(m);
    // side walls + lip face (candy striped)
    for (let j = a; j <= z.from; j++) {
      const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a), y = hAt(j);
      for (const l of [-half, half]) { bpos.push(f.x - sn * l, y, f.z + cs * l, f.x - sn * l, 0, f.z + cs * l); C.set(j % 2 ? PAL.gum : PAL.cream); bcol.push(C.r, C.g, C.b, C.r, C.g, C.b); }
    }
    for (let j = 0; j < n; j++) for (const s of [0, 1]) { const A = j * 4 + s * 2; bidx.push(A, A + 1, A + 4, A + 1, A + 5, A + 4); }
    // lip (front end)
    const e = bpos.length / 3;
    const f0 = ctx.frame(z.from, 0), s0 = Math.sin(f0.a), c0 = Math.cos(f0.a), yl = hAt(z.from);
    bpos.push(f0.x + s0 * half, yl, f0.z - c0 * half, f0.x - s0 * half, yl, f0.z + c0 * half, f0.x + s0 * half, 0, f0.z - c0 * half, f0.x - s0 * half, 0, f0.z + c0 * half);
    C.set(PAL.lilac); for (let k = 0; k < 4; k++) bcol.push(C.r, C.g, C.b);
    bidx.push(e, e + 1, e + 2, e + 1, e + 3, e + 2);
    const bg = new THREE.BufferGeometry();
    bg.setAttribute('position', new THREE.Float32BufferAttribute(bpos, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bcol, 3));
    bg.setIndex(bidx); bg.computeVertexNormals();
    grp.add(new THREE.Mesh(bg, bm));
    ramps.push({ a, from: z.from, H, hAt });
    // lip light bar
    B.at(f0.x, 0, f0.z, -f0.a, 1, () => { B.box(PAL.gumD, 5, 5, 2 * half + 8, -2, yl - 1, 0); B.box(PAL.lemon, 3, 3, 2 * half + 8, 0.6, yl + 2, 0, { glow: true }); });
    // gantry over the ramp with the GLIDE sign
    const fg = ctx.frame(z.from - 5, 0), R = half + 28;
    B.at(fg.x, 0, fg.z, -fg.a, 1, () => {
      for (const s of [-1, 1]) { B.cyl(PAL.lilacD, 12, 10, 8, 0, 0, s * R); B.cyl(PAL.lilac, 8, 8, 66, 0, 8, s * R); B.sph(PAL.lemon, 10, 0, 78, s * R); }
      B.tor(PAL.gum, R, 6, 0, 66, 0, { arc: Math.PI, sy: 0.22, ry: Math.PI / 2, seg: 24 });
      B.sign(15, 120, 30, -1.8, 78, 0, { ry: -Math.PI / 2 });
      B.sign(15, 120, 30, 1.8, 78, 0, { ry: Math.PI / 2 });
    });
    for (const s of [-1, 1]) { // twin chevron boards beside the ramp
      const fb = ctx.frame(z.from - 14, s * (half + 40));
      B.at(fb.x, 0, fb.z, -fb.a, 1, () => { B.cyl(PAL.gum, 3.6, 3.6, 38, 0, 0, 0); B.box(PAL.plum, 4, 34, 4, 0, 0, 0); B.sign(12, 70, 17.5, -2.2, 46, 0, { ry: -Math.PI / 2 }); });
    }
    // landing pad + pillows
    const lg = ribbonGeo(ctx, [[z.to, z.to + 9]], [{ l: -half, y: 0.9, u: 0 }, { l: half, y: 0.9, u: 1 }], { vLen: 126 });
    grp.add(new THREE.Mesh(lg, lm));
    for (let j = 0; j < 9; j++) for (const s of [-1, 1]) {
      const f = ctx.frame(z.to + j * 2 + 1, s * (half + 10));
      B.sph(PASTELS[(j + (s > 0 ? 3 : 0)) % 6], 11, f.x, 8, f.z, 1, 0.8, 1);
    }
    bunting(ctx, B, z.to + 3, { h: 96, sag: 12, n: 15 });
    // boost rings
    for (const t of [0.2, 0.4, 0.6, 0.8]) {
      const i = Math.round(z.from + (z.to - z.from) * t), f = ctx.frame(i, 0);
      rings.push({ x: f.x, y: glideHeight(z, t) + 14, z: f.z, ry: Math.PI / 2 - f.a, color: PASTELS[(rings.length * 2) % 6], ph: rings.length * 1.3 });
    }
  }
  if (rings.length) {
    const rg = proto((b) => {
      b.tor('#ffffff', 40, 4.6, 0, 0, 0, { seg: 26 });
      b.tor('#fff4fb', 33, 1.5, 0, 0, 0, { seg: 22 });
      for (let k = 0; k < 8; k++) b.sph('#ffffff', 6, Math.cos((k / 8) * TAU) * 40, Math.sin((k / 8) * TAU) * 40, 0);
    });
    const rs = swarm(rg, rings, (it, t, o) => { o.s = 1 + Math.sin(t * 3 + it.ph) * 0.045; o.rz = t * 0.6 + it.ph; });
    anim.push(rs.update); grp.add(rs.mesh);
  }
  grp.userData.heightAt = (x, z) => {
    if (!ramps.length) return 0;
    const { i, d } = ctx.near(x, z);
    if (d > half) return 0;
    for (const r of ramps) if (i >= r.a && i <= r.from) return r.hAt(i);
    return 0;
  };
  return grp;
}

// ------------------------------------------------------------------ pit under a glide gap (non-island courses)
export function pit(ctx, look, z, shared, depth = 170) {
  const grp = new THREE.Group();
  const poly = holePoly(ctx, z, ctx.half + 130);
  const bands = [[0, -18, look.pit.top], [-18, -70, look.pit.mid], [-70, -depth * 0.62, look.pit.mid], [-depth * 0.62, -depth, look.pit.low]];
  const pos = [], col = [], idx = [], C = new THREE.Color();
  const n = poly.length;
  for (let e = 0; e < n; e++) {
    const p = poly[e], q = poly[(e + 1) % n];
    for (let b = 0; b < bands.length; b++) {
      const base = pos.length / 3;
      pos.push(p[0], bands[b][0], p[1], q[0], bands[b][0], q[1], p[0], bands[b][1], p[1], q[0], bands[b][1], q[1]);
      C.set(bands[b][2]); if (b === 1 && e % 2) C.offsetHSL(0, 0, -0.03);
      for (let k = 0; k < 4; k++) col.push(C.r, C.g, C.b);
      idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  grp.add(new THREE.Mesh(g, new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: shared.grad, side: THREE.DoubleSide })));
  // floor: scrolling water
  const shape = new THREE.Shape(); poly.forEach(([x, zz], i) => (i ? shape.lineTo(x, -zz) : shape.moveTo(x, -zz))); shape.closePath();
  const wt = shared.water || (shared.water = waterTextures(look.water));
  const fg = new THREE.ShapeGeometry(shape);
  const floor = new THREE.Mesh(fg, new THREE.MeshBasicMaterial({ map: wt.base }));
  floor.rotation.x = -Math.PI / 2; floor.position.y = -depth;
  // shape uvs are world units: use a separate texture clone with repeat
  const tclone = wt.base.clone(); tclone.needsUpdate = true; tclone.repeat.set(1 / 260, 1 / 260);
  floor.material.map = tclone;
  grp.add(floor);
  grp.userData.scroll = (t) => { tclone.offset.set(t * 0.01, -t * 0.02); };
  return grp;
}
