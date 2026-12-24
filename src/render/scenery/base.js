// Ground, road, ribbons, pads, item boxes and ambient particles.
import * as THREE from 'three';
import { PAL, SIGN_FONT, tex, mulberry } from './kit.js';

// ------------------------------------------------------------------ ground detail: painted strokes around mid grey (0.5 = no change)
function wrapDraw(w, h, fn) { for (let dx = -w; dx <= w; dx += w) for (let dy = -h; dy <= h; dy += h) fn(dx, dy); }
const gray = (v, a = 1) => `rgba(${v},${v},${v},${a})`;
const DETAIL = {
  /** short mown grass: clumps of little strokes, clover and a few pale flecks */
  grass(c, w, h, r) {
    const put = (x, y, f) => wrapDraw(w, h, (dx, dy) => { if (x + dx > -40 && x + dx < w + 40 && y + dy > -40 && y + dy < h + 40) f(x + dx, y + dy); });
    for (let i = 0; i < 90; i++) { const x = r() * w, y = r() * h, q = 26 + r() * 46, v = r() < 0.5 ? 112 : 146; put(x, y, (a, b) => { const g = c.createRadialGradient(a, b, 0, a, b, q); g.addColorStop(0, gray(v, 0.5)); g.addColorStop(1, gray(v, 0)); c.fillStyle = g; c.beginPath(); c.arc(a, b, q, 0, 7); c.fill(); }); }
    c.lineCap = 'round';
    for (let i = 0; i < 340; i++) { const x = r() * w, y = r() * h, v = 96 + r() * 76 | 0, n = 3 + (r() * 3 | 0), s = 7 + r() * 9; put(x, y, (a, b) => { c.strokeStyle = gray(v, 0.75); c.lineWidth = 2.6; for (let k = 0; k < n; k++) { const e = (k - (n - 1) / 2) * 0.42; c.beginPath(); c.moveTo(a + e * 5, b); c.quadraticCurveTo(a + e * 9, b - s * 0.6, a + e * 17, b - s); c.stroke(); } }); }
    for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, q = 3 + r() * 2; put(x, y, (a, b) => { c.fillStyle = gray(150, 0.8); for (let k = 0; k < 3; k++) { c.beginPath(); c.arc(a + Math.cos(k * 2.1) * q, b + Math.sin(k * 2.1) * q, q, 0, 7); c.fill(); } }); }
  },
  /** wind-combed sand: long soft ripples and pebbles */
  sand(c, w, h, r) {
    for (let k = 0; k < 15; k++) { const y0 = (k + 0.5) * h / 15, ph = r() * 6, am = 7 + r() * 7; for (const [off, v, lw] of [[0, 152, 9], [7, 106, 5]]) { c.strokeStyle = gray(v, 0.5); c.lineWidth = lw; c.lineCap = 'round'; for (const dy of [-h, 0, h]) { c.beginPath(); for (let x = -8; x <= w + 8; x += 8) { const u = x / w * 6.283, y = y0 + off + dy + Math.sin(u * 2 + ph) * am + Math.sin(u * 3 + ph * 2) * am * 0.5; x < 0 ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); } } }
    for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h, q = 1.6 + r() * 3.4; wrapDraw(w, h, (dx, dy) => { c.fillStyle = gray(88, 0.45); c.beginPath(); c.ellipse(x + dx + 1, y + dy + 1.6, q * 1.3, q * 0.9, 0, 0, 7); c.fill(); c.fillStyle = gray(162, 0.8); c.beginPath(); c.ellipse(x + dx, y + dy, q * 1.2, q * 0.8, 0, 0, 7); c.fill(); }); }
  },
  /** snow: broad soft drifts and a sprinkle of glints */
  snow(c, w, h, r) {
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, q = 34 + r() * 70, v = r() < 0.5 ? 114 : 142; wrapDraw(w, h, (dx, dy) => { const g = c.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, q); g.addColorStop(0, gray(v, 0.5)); g.addColorStop(1, gray(v, 0)); c.fillStyle = g; c.beginPath(); c.ellipse(x + dx, y + dy, q, q * 0.55, 0, 0, 7); c.fill(); }); }
    for (let i = 0; i < 90; i++) { c.fillStyle = gray(190, 0.7); const x = r() * w, y = r() * h, q = 1 + r() * 1.8; c.beginPath(); c.moveTo(x, y - q * 2.4); c.quadraticCurveTo(x, y, x + q * 2.4, y); c.quadraticCurveTo(x, y, x, y + q * 2.4); c.quadraticCurveTo(x, y, x - q * 2.4, y); c.quadraticCurveTo(x, y, x, y - q * 2.4); c.fill(); }
  },
  /** paving: staggered rounded slabs */
  pave(c, w, h, r) {
    c.fillStyle = gray(98); c.fillRect(0, 0, w, h);
    const n = 8, s = w / n; for (let j = 0; j < n; j++) for (let i = -1; i <= n; i++) { const o = j % 2 ? s / 2 : 0; const v = 122 + hash2(((i % n) + n) % n, j) * 22 | 0; c.fillStyle = gray(v); c.beginPath(); c.roundRect(i * s + o + 2.5, j * s + 2.5, s - 5, s - 5, 9); c.fill(); }
  },
};
const hash2 = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
/** kind: 'grass' | 'sand' | 'snow' | 'pave', or a painter (c, w, h, rnd) that tiles and stays around mid grey. */
export function detailTexture(kind) {
  const S = 512, t = tex(S, S, (c, w, h) => { c.fillStyle = gray(128); c.fillRect(0, 0, w, h); (typeof kind === 'function' ? kind : DETAIL[kind] || DETAIL.grass)(c, w, h, mulberry(11)); }, true);
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
/** look.ground -> options for paint(..., { ground }) */
export const groundDef = (g) => (g.def ||= { a: g.a, b: g.b, c: g.c, k: g.k, tile: g.tile, detail: detailTexture(g.detail) });

/** Trodden strip where the grass meets the kerb: opaque at u = 0, breaking up into the ground at u = 1. */
export function vergeTexture(col, seed = 5) {
  return tex(256, 512, (c, w, h) => {
    const r = mulberry(seed), n = parseInt(col.slice(1), 16), C = (a) => `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, C(0.95)); g.addColorStop(0.16, C(0.72)); g.addColorStop(0.55, C(0.18)); g.addColorStop(1, C(0));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 230; i++) { const u = Math.pow(r(), 1.8), x = u * w * 0.8, y = r() * h, q = (5 + r() * 15) * (1 - u * 0.6); c.fillStyle = C(0.35 + r() * 0.35); for (const dy of [-h, 0, h]) { c.beginPath(); c.ellipse(x, y + dy, q * 0.8, q * 1.5, 0, 0, 7); c.fill(); } }
  }, true);
}

/**
 * Road surface. Tile: full road width x 384 units. th: {road, roadLine}. look.road may give {paint(c, w, h, th, rnd)} to
 * replace the surface entirely, or {tint, grit, lines: false}.
 */
export function roadTexture(th, look) {
  const o = look.road || {};
  return tex(512, 768, (c, w, h) => {
    const r = mulberry(9);
    if (o.paint) return o.paint(c, w, h, th, r);
    c.fillStyle = th.road; c.fillRect(0, 0, w, h);
    const soft = (x, y, q, col, a) => { for (const dy of [-h, 0, h]) { const g = c.createRadialGradient(x, y + dy, 0, x, y + dy, q); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - q, y + dy - q, 2 * q, 2 * q); } };
    for (let i = 0; i < 34; i++) soft(r() * w, r() * h, 50 + r() * 90, r() < 0.5 ? '255,250,255' : '52,36,82', 0.075);
    // aggregate: tiny two-tone chips
    for (let i = 0; i < 2600; i++) { const q = 0.8 + r() * 1.5; c.fillStyle = r() < 0.5 ? `rgba(255,250,255,${0.05 + r() * 0.12})` : `rgba(52,36,82,${0.04 + r() * 0.10})`; c.beginPath(); c.ellipse(r() * w, r() * h, q * 0.8, q * 1.3, 0, 0, 7); c.fill(); }
    // driven lines: two polished lanes with faint rubber streaks
    for (const x of [0.29, 0.71]) { const g = c.createLinearGradient((x - 0.14) * w, 0, (x + 0.14) * w, 0); g.addColorStop(0, 'rgba(255,250,255,0)'); g.addColorStop(0.5, 'rgba(255,250,255,0.13)'); g.addColorStop(1, 'rgba(255,250,255,0)'); c.fillStyle = g; c.fillRect((x - 0.14) * w, 0, 0.28 * w, h); }
    c.lineCap = 'round';
    for (let i = 0; i < 9; i++) { const x = (r() < 0.5 ? 0.29 : 0.71) * w + (r() - 0.5) * 70, y = r() * h, l = 90 + r() * 190; const g = c.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, 'rgba(52,36,82,0)'); g.addColorStop(0.5, 'rgba(52,36,82,0.10)'); g.addColorStop(1, 'rgba(52,36,82,0)'); c.strokeStyle = g; c.lineWidth = 7; for (const dy of [0, -h]) { c.beginPath(); c.moveTo(x, y + dy); c.quadraticCurveTo(x + 6, y + dy + l / 2, x + 2, y + dy + l); c.stroke(); } }
    // gutters: the road darkens softly towards both kerbs
    for (const s of [0, 1]) { const g = c.createLinearGradient(s ? w : 0, 0, s ? w - 70 : 70, 0); g.addColorStop(0, 'rgba(52,36,82,0.26)'); g.addColorStop(1, 'rgba(52,36,82,0)'); c.fillStyle = g; c.fillRect(s ? w - 70 : 0, 0, 70, h); }
    if (o.lines === false) return;
    // painted markings, slightly worn
    c.fillStyle = th.roadLine;
    for (const y of [0.09, 0.59]) { c.globalAlpha = 0.86; c.beginPath(); c.roundRect(w / 2 - 7, y * h, 14, h * 0.27, 7); c.fill(); }
    c.globalAlpha = 0.9; c.fillRect(22, 0, 13, h); c.fillRect(w - 35, 0, 13, h);
    c.globalAlpha = 1; c.fillStyle = th.road;
    for (let i = 0; i < 150; i++) { const x = [28, w - 28, w / 2][i % 3] + (r() - 0.5) * 18, q = 0.8 + r() * 1.7; c.globalAlpha = 0.55; c.beginPath(); c.arc(x, r() * h, q, 0, 7); c.fill(); }
    c.globalAlpha = 1;
  }, true);
}
/** Kerb stones: chunky painted blocks with soft edges. */
export function curbTexture(th) {
  return tex(64, 256, (c, w, h) => {
    [th.curbA, th.curbB].forEach((col, k) => {
      const y = k * h / 2; c.fillStyle = 'rgb(116,98,132)'; c.fillRect(0, y, w, h / 2);
      c.fillStyle = col; c.beginPath(); c.roundRect(-8, y + 2, w + 16, h / 2 - 4, 9); c.fill();
      const g = c.createLinearGradient(0, y, 0, y + h / 2); g.addColorStop(0, 'rgba(255,255,255,0.28)'); g.addColorStop(0.2, 'rgba(255,255,255,0)'); g.addColorStop(0.8, 'rgba(60,40,90,0)'); g.addColorStop(1, 'rgba(60,40,90,0.16)');
      c.fillStyle = g; c.fillRect(0, y + 2, w, h / 2 - 4);
    });
  }, true);
}

// ------------------------------------------------------------------ ribbons
/** profile: [{l: lateral offset, y, u, c}] ordered so (next - this) x forward points up for the top surface. */
export function ribbonGeo(ctx, ranges, prof, { vLen = 64, colors = false } = {}) {
  const pos = [], uv = [], col = [], idx = [];
  const C = new THREE.Color();
  const sp = ctx.track.length / ctx.N;
  const K = prof.length;
  for (const [a, b] of ranges) {
    if (b <= a) continue;
    const base = pos.length / 3;
    for (let j = a; j <= b; j++) {
      const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a);
      for (let k = 0; k < K; k++) {
        const p = prof[k];
        pos.push(f.x - sn * p.l, p.y, f.z + cs * p.l);
        uv.push(p.u ?? k / (K - 1), (j * sp) / vLen);
        if (colors) { C.set(p.c || '#ffffff'); col.push(C.r, C.g, C.b); }
      }
    }
    for (let j = 0; j < b - a; j++) for (let k = 0; k < K - 1; k++) {
      const A = base + j * K + k, B = A + 1, Cc = A + K, D = Cc + 1;
      idx.push(A, B, Cc, B, D, Cc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (colors) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ flat plane with holes for glide gaps
export function flatPlane(size, cx, cz, holes, material) {
  const shape = new THREE.Shape(), h = size / 2; // shape y = -z
  shape.moveTo(cx - h, -(cz - h)); shape.lineTo(cx + h, -(cz - h)); shape.lineTo(cx + h, -(cz + h)); shape.lineTo(cx - h, -(cz + h)); shape.closePath();
  for (const poly of holes) { const p = new THREE.Path(); poly.forEach(([x, z], i) => (i ? p.lineTo(x, -z) : p.moveTo(x, -z))); p.closePath(); shape.holes.push(p); }
  const g = new THREE.ShapeGeometry(shape); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material); m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ boost pads, item boxes
export function boostPads(track) {
  const t = tex(128, 64, (ctx, w, h) => {
    ctx.fillStyle = '#ffe9a0'; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#ff9f6b';
    for (let i = 0; i < 2; i++) {
      const x = i * 64;
      ctx.beginPath(); ctx.moveTo(x + 8, 8); ctx.lineTo(x + 46, h / 2); ctx.lineTo(x + 8, h - 8); ctx.lineTo(x + 24, h / 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, 3); ctx.fillRect(0, h - 3, w, 3);
  }, true);
  t.repeat.set(1.5, 1);
  const mat = new THREE.MeshBasicMaterial({ map: t });
  const group = new THREE.Group();
  const plum = new THREE.MeshBasicMaterial({ color: PAL.plum });
  for (const p of track.boostPads) {
    const w = track.def.width * (p.w ?? 0.42); // side pads are narrower than the full-width middle ones
    const m = new THREE.Mesh(new THREE.PlaneGeometry(70, w), mat);
    m.rotation.x = -Math.PI / 2; m.rotation.z = -p.angle; m.position.set(p.x, 1.0, p.y);
    const edge = new THREE.Mesh(new THREE.PlaneGeometry(76, w + 6), plum);
    edge.rotation.copy(m.rotation); edge.position.set(p.x, 0.95, p.y);
    group.add(edge, m);
  }
  return { group, update(t0) { t.offset.x = -t0 * 1.5; } };
}

export function itemBoxes(track) {
  // frosted rainbow shell with a solid "?" cube spinning inside it; boxes shatter when grabbed and pop back in
  const glass = tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = 'rgba(255,255,255,0.22)'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(255,255,255,0.15)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.strokeRect(6, 6, w - 12, h - 12);
  });
  const q = tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = '#fff8fc'; ctx.fillRect(0, 0, w, h);
    ctx.font = `700 100px ${SIGN_FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = PAL.plum; ctx.lineJoin = 'round'; ctx.strokeText('?', w / 2, h / 2 + 6);
    ctx.fillStyle = '#ffe36e'; ctx.fillText('?', w / 2, h / 2 + 6);
  }, false, { text: true });
  const group = new THREE.Group();
  const shellGeo = new THREE.BoxGeometry(22, 22, 22), coreGeo = new THREE.BoxGeometry(11, 11, 11);
  const shardGeo = new THREE.TetrahedronGeometry(4.2), flashGeo = new THREE.RingGeometry(0.75, 1, 32);
  const shadowGeo = new THREE.CircleGeometry(11, 20).rotateX(-Math.PI / 2);
  const coreMat = new THREE.MeshBasicMaterial({ map: q });
  const shadowMat = new THREE.MeshBasicMaterial({ color: PAL.plum, transparent: true, opacity: 0.16, depthWrite: false });
  const HUES = ['#ff8fc7', '#ffb38a', '#ffe36e', '#8fdc4a', '#8fd3ff', '#b9a2ff'];
  const boxes = track.itemBoxes.map((b) => {
    const root = new THREE.Group();
    root.position.set(b.x, 18, b.y);
    const shell = new THREE.Mesh(shellGeo, new THREE.MeshBasicMaterial({ map: glass, transparent: true, opacity: 0.85, depthWrite: false }));
    const core = new THREE.Mesh(coreGeo, coreMat);
    root.add(core, shell);
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(b.x, 1.2, b.y);
    group.add(root, shadow);
    return { root, shell, core, shadow, was: true, pop: 1, shards: null, flash: null, burst: 0 };
  });
  const shatter = (bx) => {
    if (!bx.shards) {
      bx.shards = HUES.concat(HUES).map((c) => {
        const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true }));
        m.visible = false; group.add(m); return { m, v: new THREE.Vector3(), r: new THREE.Vector3() };
      });
      bx.flash = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      bx.flash.visible = false; group.add(bx.flash);
    }
    const p = bx.root.position;
    bx.shards.forEach((s, i) => {
      const a = (i / bx.shards.length) * Math.PI * 2 + Math.random() * 0.4;
      s.m.position.copy(p); s.m.visible = true;
      s.v.set(Math.cos(a) * (90 + Math.random() * 80), 120 + Math.random() * 110, Math.sin(a) * (90 + Math.random() * 80));
      s.r.set(Math.random() * 14 - 7, Math.random() * 14 - 7, Math.random() * 14 - 7);
    });
    bx.flash.position.copy(p); bx.flash.visible = true;
    bx.burst = 0.6;
  };
  const elastic = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * Math.PI * 3.2));
  const c = new THREE.Color();
  let last = 0;
  return {
    group,
    update(time, inactive) {
      const dt = Math.min(0.1, Math.max(0, time - last)); last = time;
      boxes.forEach((bx, i) => {
        const active = !(inactive && inactive.has(i));
        if (bx.was && !active) shatter(bx);
        if (!bx.was && active) bx.pop = 0;
        bx.was = active;
        bx.pop = Math.min(1, bx.pop + dt / 0.55);
        const s = active ? Math.max(0.001, elastic(bx.pop)) : 0.001;
        bx.root.visible = active;
        bx.root.scale.setScalar(s);
        bx.root.position.y = 18 + Math.sin(time * 3 + i) * 2.5;
        bx.shell.rotation.set(time * 1.1 + i, time * 1.4 + i, 0);
        bx.core.rotation.set(-time * 1.7 + i, -time * 2.1 + i, time * 0.6);
        bx.shell.material.color.copy(c.setHSL((time * 0.25 + i * 0.07) % 1, 0.85, 0.78));
        bx.shadow.visible = active;
        bx.shadow.scale.setScalar(s * (1 - Math.sin(time * 3 + i) * 0.08));
        if (bx.burst > 0) {
          bx.burst -= dt;
          const k = Math.max(0, bx.burst) / 0.6;
          for (const sh of bx.shards) {
            sh.v.y -= 420 * dt;
            sh.m.position.addScaledVector(sh.v, dt);
            sh.m.rotation.x += sh.r.x * dt; sh.m.rotation.y += sh.r.y * dt; sh.m.rotation.z += sh.r.z * dt;
            sh.m.scale.setScalar(0.4 + k * 0.8);
            sh.m.material.opacity = Math.min(1, k * 1.6);
            sh.m.visible = bx.burst > 0;
          }
          bx.flash.lookAt(bx.flash.position.x, bx.flash.position.y + 100, bx.flash.position.z);
          bx.flash.scale.setScalar(6 + (1 - k) * 46);
          bx.flash.material.opacity = k * k;
          bx.flash.visible = bx.burst > 0;
        }
      });
    },
  };
}

// ------------------------------------------------------------------ ambient floating particles along the road
export function particles(ctx, { color = '#ffffff', n = 1400, size = 5, fall = 20, rise = false, sway = 18, H = 420, spread = 520, tint2 = null }) {
  const r = mulberry(404);
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const f = ctx.frame(Math.floor(r() * ctx.N), (r() * 2 - 1) * (ctx.half + spread * r()));
    pos[i * 3] = f.x; pos[i * 3 + 1] = r() * H; pos[i * 3 + 2] = f.z; seed[i] = r();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { time: { value: 0 }, c1: { value: new THREE.Color(color) }, c2: { value: new THREE.Color(tint2 || color) } },
    vertexShader: `uniform float time; attribute float seed; varying float a; varying float k;
      void main(){ vec3 p = position; float sp = ${fall.toFixed(1)} * (0.5 + seed);
        p.y = mod(p.y ${rise ? '+' : '-'} time*sp, ${H.toFixed(1)});
        p.x += sin(time*0.7 + seed*40.0) * ${sway.toFixed(1)}; p.z += cos(time*0.6 + seed*31.0) * ${sway.toFixed(1)};
        vec4 mv = modelViewMatrix * vec4(p,1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = ${size.toFixed(1)} * (0.6 + seed) * 420.0 / max(1.0, -mv.z);
        a = clamp(1.0 - (-mv.z - 1200.0)/1200.0, 0.0, 1.0) * smoothstep(0.0, 40.0, p.y) * (1.0 - smoothstep(${(H - 80).toFixed(1)}, ${H.toFixed(1)}, p.y)); k = seed; }`,
    fragmentShader: `uniform vec3 c1; uniform vec3 c2; varying float a; varying float k;
      void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
        gl_FragColor = vec4(mix(c1, c2, step(0.5, k)), a * smoothstep(0.5, 0.2, d) * 0.9); }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { mesh: pts, update(t) { mat.uniforms.time.value = t; } };
}
