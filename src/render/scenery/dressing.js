// Racing dressing shared by every course: start gate, grandstands with a bobbing crowd, sponsor fences,
// bunting, corner chevrons, item-box arches, balloons.
import * as THREE from 'three';
import { PAL, PASTELS, SIGN_FONT, tex, mulberry, proto, swarm } from './kit.js';

const TAU = Math.PI * 2;
const SKIN = ['#ffd9c0', '#f6c3a0', '#e9a982', '#c98e6a', '#ffe6d2', '#a9714f'];

/** DARWINCARS gate over the start line (pillars are merged into B, the banner is a textured plane). */
export function startGate(ctx, B, th) {
  const grp = new THREE.Group();
  const f = ctx.frame(0, 0), half = ctx.half, W = half + 36;
  B.at(f.x, 0, f.z, -f.a, 1, () => {
    for (const s of [-1, 1]) {
      B.cyl(PAL.mint, 15, 13, 5, 0, 0, s * W);
      for (let k = 0; k < 8; k++) B.cyl(k % 2 ? PAL.cream : PAL.gum, 9, 9, 13, 0, 5 + k * 13, s * W);
      B.sph(PAL.lemon, 13, 0, 112, s * W);
    }
    B.box(PAL.gumD, 7, 7, W * 2, 0, 99, -W);
    // pennants hanging off the beam
    for (let k = 0; k < 15; k++) {
      const z = -W + 14 + k * ((2 * W - 28) / 14);
      B.cone(PASTELS[k % 6], 5, 12, 0, 99, z, { rx: Math.PI, seg: 3, sq: 0.35 });
    }
    // checkered start line, pastel
  });
  // banner
  const bw = W * 2 - 22, bh = 38;
  const t = tex(1400, 210, (c, w, h) => {
    c.fillStyle = PAL.plum; rr(c, 0, 0, w, h, 46); c.fill();
    c.fillStyle = PAL.cream; rr(c, 10, 10, w - 20, h - 20, 38); c.fill();
    c.strokeStyle = PAL.gum; c.lineWidth = 5; c.setLineDash([16, 14]); rr(c, 24, 24, w - 48, h - 48, 28); c.stroke(); c.setLineDash([]);
    c.font = `700 150px ${SIGN_FONT}`;
    c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
    const word = 'DARWINCARS', cols = [PAL.gumD, PAL.mintD, PAL.lilacD, PAL.lemonD, PAL.skyD];
    let tw = 0; for (const ch of word) tw += c.measureText(ch).width + 6;
    let x = (w - tw) / 2;
    [...word].forEach((ch, i) => {
      const y = h / 2 + 8 + Math.sin(i * 0.9) * 5;
      c.lineWidth = 16; c.strokeStyle = PAL.plum; c.strokeText(ch, x, y);
      c.fillStyle = cols[i % 5]; c.fillText(ch, x, y);
      x += c.measureText(ch).width + 6;
    });
    // stars either side
    for (const sx of [86, w - 86]) { c.fillStyle = PAL.lemon; c.strokeStyle = PAL.plum; c.lineWidth = 6; star(c, sx, h / 2, 34, 15); }
  }, false, { text: true });
  const mat = new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.5, side: THREE.FrontSide });
  for (const s of [-1, 1]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), mat);
    m.position.set(s * 3.8, 80, 0);
    m.rotation.y = s > 0 ? Math.PI / 2 : -Math.PI / 2;
    grp.add(m);
  }
  // pastel chequered line
  const chk = tex(64, 256, (c, w, h) => {
    const s = w / 2;
    for (let i = 0; i < h / s; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? PAL.plum : PAL.cream; c.fillRect(j * s, i * s, s, s); }
  });
  const line = new THREE.Mesh(new THREE.PlaneGeometry(18, ctx.track.def.width), new THREE.MeshBasicMaterial({ map: chk }));
  line.rotation.x = -Math.PI / 2; line.rotation.z = Math.PI / 2; line.position.y = 0.9;
  line.rotation.set(-Math.PI / 2, 0, 0);
  grp.add(line);
  grp.position.set(f.x, 0, f.z); grp.rotation.y = -f.a;
  return grp;
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function star(c, x, y, R, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, q = i % 2 ? r : R; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); }

/** Grandstands either side of the start, with a crowd doing the wave. */
export function grandstands(ctx, B, anim) {
  const people = [];
  const stand = (i0, side, L, roof) => {
    const f = ctx.frame(i0, 0), zS = ctx.half + 80;
    const ca = Math.cos(f.a), sa = Math.sin(f.a);
    const rnd = ctx.rnd;
    ctx.reserve(f.x - sa * side * (zS + 60), f.z + ca * side * (zS + 60), L * 0.62);
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      const T = 4;
      for (let k = 0; k < T; k++) {
        const hk = 18 + k * 20, zc = side * (zS + k * 32);
        B.box(k % 2 ? '#e4dbff' : PAL.cream, L, hk, 32, 0, 0, zc, { seg: 0 });
        B.box([PAL.gum, PAL.mint, PAL.lemon, PAL.sky][k], L + 4, 5, 4, 0, hk - 4, zc - side * 16);
        for (let x = -L / 2 + 14; x < L / 2 - 8; x += 17.5) {
          const lx = x + (rnd() - 0.5) * 4, lz = zc + (rnd() - 0.5) * 8;
          people.push({
            x: f.x + ca * lx - sa * lz, z: f.z + sa * lx + ca * lz, y: hk, ph: lx * 0.028 + k * 0.5 + rnd(),
            color: PASTELS[Math.floor(rnd() * 6)], skin: SKIN[Math.floor(rnd() * SKIN.length)], hat: rnd() < 0.4, ry: -f.a + (rnd() - 0.5) * 0.4,
          });
        }
      }
      const zb = side * (zS + T * 32 + 2);
      B.box(PAL.lilac, L + 10, 112, 8, 0, 0, zb);
      B.box(PAL.lilacD, L + 14, 6, 12, 0, 112, zb);
      for (let k = 0; k < 3; k++) B.sign(2 + ((i0 + k * 3 + (side > 0 ? 1 : 0)) % 8), 100, 25, (k - 1) * (L / 3), 66, zb - side * 4.2, { ry: side > 0 ? Math.PI : 0 });
      if (roof) {
        const zf = side * (zS - 34), zr = side * (zS + T * 32 + 14);
        B.box(PAL.gum, L + 34, 7, Math.abs(zr - zf), 0, 134, (zf + zr) / 2);
        B.box(PAL.cream, L + 34, 3, Math.abs(zr - zf) - 12, 0, 141, (zf + zr) / 2);
        for (let x = -L / 2 - 14; x <= L / 2 + 14; x += 26) B.hemi(Math.round((x + L) / 26) % 2 ? PAL.cream : PAL.gumD, 13, x, 134, zf, 1, -1, 1);
        for (const x of [-L / 2 - 12, L / 2 + 12]) for (const zz of [zf, zr]) { B.cyl(PAL.lilacD, 5, 5, 134, x, 0, zz); B.sph(PAL.lemon, 7, x, 140, zz); }
      }
    });
  };
  stand(10, -1, 330, true); stand(10, 1, 330, true);
  stand(ctx.N - 22, -1, 220, false); stand(ctx.N - 22, 1, 220, false);

  const bodyG = proto((b) => b.cyl('#ffffff', 5.4, 4.4, 12)), headG = proto((b) => b.sph('#ffffff', 5.6, 0, 0, 0)),
    hatG = proto((b) => b.cone('#ffffff', 4.2, 10, 0, 0, 0));
  const bodies = people.map((p) => ({ ...p, color: p.color })), heads = people.map((p) => ({ ...p, y: p.y + 17, color: p.skin })),
    hats = people.filter((p) => p.hat).map((p) => ({ ...p, y: p.y + 21, color: PASTELS[(PASTELS.indexOf(p.color) + 3) % 6] }));
  const wave = (it, t, o) => { const w = Math.max(0, Math.sin(t * 4.5 - it.ph * 2.0)); o.y = it.y + w * 5; o.rz = Math.sin(t * 3 + it.ph * 5) * 0.06 * w; o.s = 1 + w * 0.04; };
  const g = new THREE.Group();
  for (const [geom, items] of [[bodyG, bodies], [headG, heads], [hatG, hats]]) { const s = swarm(geom, items, wave); g.add(s.mesh); anim.push(s.update); }
  return g;
}

/** Sponsor fence: posts, rails and banner boards facing the road. */
export function fenceRun(ctx, B, i0, i1, side, { lat = 36, post = PAL.cream, cap = PAL.gum, banners = true } = {}) {
  const half = ctx.half;
  for (let i = i0; i <= i1; i += 3) {
    const f = ctx.frame(i, side * (half + lat));
    if (ctx.inZone(f.i, 'glide', 6)) continue;
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      B.cyl(post, 3.2, 3, 30, 0, 0, 0); B.sph(cap, 4.2, 0, 31, 0);
      B.box(PAL.white, 46, 3.4, 2.6, 21, 10, 0); B.box(PAL.white, 46, 3.4, 2.6, 21, 21, 0);
      if (banners && ((i - i0) / 3) % 2 === 0) {
        const cell = Math.floor(ctx.rnd() * 10);
        B.sign(cell, 76, 19, 42, 41, 0, { ry: side > 0 ? Math.PI : 0 });
        B.sign(cell, 76, 19, 42, 41, 0.1 * side, { ry: side > 0 ? 0 : Math.PI });
      }
    });
  }
}

/** String of pennants hung across the road between two striped poles. */
export function bunting(ctx, B, i, { h = 112, sag = 16, n = 15 } = {}) {
  const f = ctx.frame(i, 0), R = ctx.half + 30;
  B.at(f.x, 0, f.z, -f.a, 1, () => {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) B.cyl(k % 2 ? PAL.cream : PASTELS[(i + k) % 6], 3.6, 3.6, h / 6 + 0.5, 0, k * (h / 6), s * R);
      B.sph(PAL.lemon, 6, 0, h + 3, s * R);
    }
    let pz = -R, py = h - 2;
    for (let k = 1; k <= n; k++) {
      const u = k / n, z = -R + 2 * R * u, y = h - 2 - sag * (1 - (2 * u - 1) ** 2);
      const len = Math.hypot(z - pz, y - py);
      B.box(PAL.plum, 1.6, 1.6, len + 0.5, 0, (y + py) / 2 - 0.8, (z + pz) / 2, { rx: -Math.atan2(y - py, z - pz) + 0, o: 0 });
      if (k < n) B.cone(PASTELS[(k + i) % 6], 6.5, 15, 0, y, z, { rx: Math.PI, seg: 3, sq: 0.4 });
      pz = z; py = y;
    }
  });
}

/** Corner chevron boards on the outside of tight turns. */
export function chevrons(ctx, B) {
  let last = -99;
  for (let i = 4; i < ctx.N; i++) {
    const c = ctx.curv(i, 6);
    if (Math.abs(c) < 0.4 || i - last < 6 || ctx.inZone(i, null, 8)) continue;
    last = i;
    const outer = c > 0 ? -1 : 1, cell = c > 0 ? 12 : 13;
    const f = ctx.frame(i, outer * (ctx.half + 66));
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      for (const z of [-34, 34]) { B.cyl(PAL.gum, 3.2, 3.2, 34, 0, 0, z); B.sph(PAL.gumD, 4.2, 0, 35, z); }
      B.box(PAL.plum, 4, 29, 104, -1.4, 17, 0);
      B.sign(cell, 96, 24, -3.6, 31, 0, { ry: -Math.PI / 2 });
    });
  }
}

/** Candy arches over each row of item boxes. */
export function itemArches(ctx, B) {
  const track = ctx.track;
  (track.def.itemRows || []).forEach((fr, n) => {
    const i = track.at(fr, 0).idx;
    if (ctx.inZone(i, 'glide', 10)) return;
    const f = ctx.frame(i, 0), R = ctx.half + 26, col = [PAL.mint, PAL.lilac, PAL.gum, PAL.sky][n % 4], dark = [PAL.mintD, PAL.lilacD, PAL.gumD, PAL.skyD][n % 4];
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      for (const s of [-1, 1]) { B.cyl(dark, 11, 9, 8, 0, 0, s * R); B.cyl(col, 7.5, 7.5, 34, 0, 8, s * R); }
      B.tor(col, R, 5.5, 0, 42, 0, { arc: Math.PI, sy: 0.4, ry: Math.PI / 2, seg: 24 });
      for (let k = 1; k < 9; k++) { const th = (k / 9) * Math.PI; B.sph(k % 2 ? PAL.lemon : PAL.white, 5, 0, 42 + Math.sin(th) * R * 0.4, -Math.cos(th) * R); }
      B.sign(10, 104, 26, -1.8, 63, 0, { ry: -Math.PI / 2 });
      B.sign(10, 104, 26, 1.8, 63, 0, { ry: Math.PI / 2 });
      B.box(PAL.plum, 2, 28, 3, 0, 49, -34); B.box(PAL.plum, 2, 28, 3, 0, 49, 34);
    });
  });
}

/** Floating balloon bunches (bobbing). */
export function balloons(ctx, anim, positions) {
  const g = proto((b) => { b.sph('#ffffff', 15, 0, 0, 0, 1, 1.18, 1); b.cone('#ffffff', 4.2, 6, 0, -22, 0, { rx: Math.PI, seg: 6 }); b.cyl(PAL.plum, 0.7, 0.7, 52, 0, -76, 0); });
  const rnd = mulberry(55);
  const items = positions.map((p, i) => ({ ...p, y: p.y + 70, color: PASTELS[i % 6], ph: rnd() * 6, ry: rnd() * 6 }));
  const s = swarm(g, items, (it, t, o) => { o.y = it.y + Math.sin(t * 1.1 + it.ph) * 7; o.x = it.x + Math.sin(t * 0.7 + it.ph) * 5; o.rz = Math.sin(t * 0.9 + it.ph) * 0.08; });
  anim.push(s.update);
  return s.mesh;
}

/** Places all the racing furniture round a course. look.trim holds the course colours. */
export function dressCourse(ctx, B, anim, look, th) {
  const grp = new THREE.Group(), half = ctx.half, N = ctx.N;
  grp.add(startGate(ctx, B, th));
  grp.add(grandstands(ctx, B, anim));
  const rnd = ctx.rnd;
  // sponsor fences on straights
  let nextFence = 30;
  for (let i = 30; i < N - 10; i++) {
    if (i < nextFence) continue;
    if (Math.abs(ctx.curv(i + 8, 9)) < 0.07 && !ctx.inZone(i, null, 14) && !ctx.inZone(i + 20, null, 14)) {
      const side = rnd() < 0.5 ? -1 : 1;
      fenceRun(ctx, B, i, i + 21, side, { cap: look.trim.a });
      if (rnd() < 0.55) fenceRun(ctx, B, i + 2, i + 19, -side, { cap: look.trim.a });
      nextFence = i + 28 + Math.floor(rnd() * 20);
    }
  }
  fenceRun(ctx, B, N - 40, N - 6, 1, { cap: look.trim.a }); fenceRun(ctx, B, N - 40, N - 6, -1, { cap: look.trim.a });
  chevrons(ctx, B);
  itemArches(ctx, B);
  // bunting across the road
  for (let k = 0; k < 7; k++) {
    const i = Math.floor(((k + 0.5) / 7) * N + 12);
    if (!ctx.inZone(i, null, 14) && Math.abs(ctx.curv(i, 8)) < 0.35 && i > 40 && i < N - 40) bunting(ctx, B, i, { h: 150, sag: 20 });
  }
    const bp = [];
  for (const i of [N - 30, N - 10, 26, 44]) for (const s of [-1, 1]) { const f = ctx.frame(i, s * (half + 50 + rnd() * 20)); bp.push({ x: f.x, y: 0, z: f.z }); }
  grp.add(balloons(ctx, anim, bp));
  return grp;
}
