// Scenery toolkit: candy palette, a merging geometry builder (one draw call per map chunk),
// instanced "swarms" for animated repeats, track helpers and the sponsor/sign atlas.
import * as THREE from 'three';

export const PAL = {
  white: '#ffffff', cream: '#fff8fc', plum: '#4a2d5c', plumL: '#6b4a80', gum: '#ff8fc7', gumD: '#f06ba9',
  mint: '#7fe0c0', mintD: '#4cc7a0', lilac: '#b9a2ff', lilacD: '#8f78e6', lemon: '#ffe36e', lemonD: '#f5c94a',
  sky: '#8fd3ff', skyD: '#5db6f0', peach: '#ffb38a', peachD: '#f09a6b',
};
export const PASTELS = [PAL.gum, PAL.mint, PAL.lilac, PAL.lemon, PAL.sky, PAL.peach];

let _grad;
export function softGrad() {
  if (!_grad) {
    const d = new Uint8Array([160, 160, 160, 255, 212, 212, 212, 255, 255, 255, 255, 255]);
    _grad = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
    _grad.minFilter = _grad.magFilter = THREE.NearestFilter;
    _grad.needsUpdate = true;
  }
  return _grad;
}
export const mainMat = () => (mainMat.m ||= new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: softGrad() }));
export const glowMat = () => (glowMat.m ||= new THREE.MeshBasicMaterial({ vertexColors: true }));
export function toonMat(color, opts = {}) { return new THREE.MeshToonMaterial({ color, gradientMap: softGrad(), ...opts }); }

export function tex(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

export function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------ unit primitives (indexed, no uv)
const G = {};
const strip = (g) => { g.deleteAttribute('uv'); return g; };
const geoCache = {
  sph: (lo) => (G[lo ? 'sphL' : 'sph'] ||= strip(lo ? new THREE.SphereGeometry(1, 6, 4) : new THREE.SphereGeometry(1, 9, 6))),
  hemi: (lo) => (G[lo ? 'hemiL' : 'hemi'] ||= strip(lo ? new THREE.SphereGeometry(1, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2) : new THREE.SphereGeometry(1, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2))),
  box: () => (G.box ||= strip(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0))),
  cone: (seg) => (G['cone' + seg] ||= strip(new THREE.ConeGeometry(1, 1, seg, 1).translate(0, 0.5, 0))),
  cyl: (rt, seg) => (G[`cyl${rt}_${seg}`] ||= strip(new THREE.CylinderGeometry(rt, 1, 1, seg, 1).translate(0, 0.5, 0))),
  tor: (tube, arc, seg) => (G[`tor${tube}_${arc}_${seg}`] ||= strip(new THREE.TorusGeometry(1, tube, 6, seg, arc))),
  quad: () => (G.quad ||= new THREE.PlaneGeometry(1, 1)),
};

const _m = new THREE.Matrix4(), _l = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(),
  _v = new THREE.Vector3(), _s = new THREE.Vector3(), _n = new THREE.Matrix3(), _c = new THREE.Color(), _p = new THREE.Vector3();

/** Accumulates transformed primitives; build() returns chunked meshes (one draw call per chunk and material). */
export class Builder {
  constructor({ chunk = 480, atlas = null } = {}) {
    this.chunk = chunk; this.atlas = atlas; this.lo = false;
    this.buckets = new Map();
    this.M = new THREE.Matrix4();
    this.rnd = mulberry(1234);
  }

  /** Run fn inside a local frame (position, yaw, uniform scale). */
  at(x, y, z, ry, s, fn) {
    const save = this.M.clone();
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry || 0, 0)), _s.set(s || 1, s || 1, s || 1));
    this.M.multiply(_l);
    fn(this);
    this.M.copy(save);
  }

  bucket(type, x, z) {
    const k = `${type}|${Math.floor(x / this.chunk)}|${Math.floor(z / this.chunk)}`;
    let b = this.buckets.get(k);
    if (!b) { b = { type, pos: [], nor: [], col: [], uv: [], idx: [] }; this.buckets.set(k, b); }
    return b;
  }

  _emit(g, type, color, x, y, z, sx, sy, sz, o = {}) {
    _l.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(o.rx || 0, o.ry || 0, o.rz || 0)), _s.set(sx, sy, sz));
    _m.multiplyMatrices(this.M, _l);
    _v.set(0, 0, 0).applyMatrix4(_m);
    const b = this.bucket(type, _v.x, _v.z);
    const base = b.pos.length / 3;
    _n.getNormalMatrix(_m);
    const P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv;
    if (type !== 'sign') {
      _c.set(color);
      if (o.j) _c.offsetHSL(0, 0, (this.rnd() - 0.5) * o.j);
    }
    for (let i = 0; i < P.count; i++) {
      _v.fromBufferAttribute(P, i).applyMatrix4(_m);
      b.pos.push(_v.x, _v.y, _v.z);
      _v.fromBufferAttribute(N, i).applyMatrix3(_n).normalize();
      b.nor.push(_v.x, _v.y, _v.z);
      if (type === 'sign') b.uv.push(o.u0 + U.getX(i) * o.du, o.v0 + U.getY(i) * o.dv);
      else b.col.push(_c.r, _c.g, _c.b);
    }
    const I = g.index.array;
    for (let i = 0; i < I.length; i++) b.idx.push(base + I[i]);
  }

  _prim(g, col, x, y, z, sx, sy, sz, o) { this._emit(g, o && o.glow ? 'glow' : 'main', col, x, y, z, sx, sy, sz, o); }
  /** sphere centred at x,y,z; radius r; optional per-axis stretch */
  sph(col, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o) { this._prim(geoCache.sph(this.lo), col, x, y, z, r * sx, r * sy, r * sz, o); }
  hemi(col, r, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1, o) { this._prim(geoCache.hemi(this.lo), col, x, y, z, r * sx, r * sy, r * sz, o); }
  /** box sitting on y (base), size w,h,d */
  box(col, w, h, d, x = 0, y = 0, z = 0, o) { this._prim(geoCache.box(), col, x, y, z, w, h, d, o); }
  /** cylinder/frustum from base y upward */
  cyl(col, rb, rt, h, x = 0, y = 0, z = 0, o) { this._prim(geoCache.cyl(rt / rb, (o && o.seg) || (this.lo ? 6 : 10)), col, x, y, z, rb, h, rb, o); }
  cone(col, r, h, x = 0, y = 0, z = 0, o) { this._prim(geoCache.cone((o && o.seg) || (this.lo ? 6 : 10)), col, x, y, z, r * ((o && o.sq) || 1), h, r, o); }
  /** torus (or arc of one) in the XY plane, radius r, tube thickness t */
  tor(col, r, t, x = 0, y = 0, z = 0, o) { this._prim(geoCache.tor(+(t / r).toFixed(3), (o && o.arc) || Math.PI * 2, (o && o.seg) || (this.lo ? 10 : 18)), col, x, y, z, r * ((o && o.sx) || 1), r * ((o && o.sy) || 1), r, o); }
  /** textured quad from the sign atlas; centred at x,y,z; faces +z before rotation (o.ry etc.) */
  sign(cell, w, h, x, y, z, o = {}) {
    const a = this.atlas;
    this._emit(geoCache.quad(), 'sign', null, x, y, z, w, h, 1, { ...o, u0: a.u0(cell), v0: a.v0(cell), du: a.du, dv: a.dv });
  }

  /** Build all buckets of one type into a single merged BufferGeometry (for prototypes). */
  geometry(type = 'main') {
    const g = new THREE.BufferGeometry();
    const all = { pos: [], nor: [], col: [], idx: [] };
    for (const b of this.buckets.values()) {
      if (b.type !== type) continue;
      const off = all.pos.length / 3;
      all.pos.push(...b.pos); all.nor.push(...b.nor); all.col.push(...b.col);
      for (const i of b.idx) all.idx.push(i + off);
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(all.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(all.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(all.col, 3));
    g.setIndex(all.idx);
    return g;
  }

  build() {
    const grp = new THREE.Group();
    for (const b of this.buckets.values()) {
      if (!b.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      if (b.type === 'sign') g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      else g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx.length > 65000 ? new THREE.Uint32BufferAttribute(b.idx, 1) : new THREE.Uint16BufferAttribute(b.idx, 1));
      const mat = b.type === 'main' ? mainMat() : b.type === 'glow' ? glowMat() : this.atlas.material;
      const m = new THREE.Mesh(g, mat);
      grp.add(m);
    }
    this.buckets.clear();
    return grp;
  }
}

export function proto(fn) { const b = new Builder({ chunk: 1e9 }); fn(b); return b.geometry(); }

// ------------------------------------------------------------ swarms: instanced, cheaply animated
const _mat = new THREE.Matrix4(), _o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, s: 1, sx: 1, sy: 1, sz: 1 };
const _qq = new THREE.Quaternion(), _ee = new THREE.Euler(0, 0, 0, 'YXZ'), _pp = new THREE.Vector3(), _ss = new THREE.Vector3();
/**
 * items: [{x,y,z,ry,s,ph,color?}]; motion(item, t, out) may set out.x/y/z/rx/ry/rz/s (starts from the item).
 * Geometry carries vertex colours; item.color tints per instance.
 */
export function swarm(geom, items, motion, { material = mainMat() } = {}) {
  const mesh = new THREE.InstancedMesh(geom, material, items.length);
  mesh.frustumCulled = false;
  const tinted = items.some((i) => i.color);
  if (tinted) items.forEach((it, i) => mesh.setColorAt(i, _c.set(it.color || '#ffffff')));
  const write = (t) => {
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      _o.x = it.x; _o.y = it.y; _o.z = it.z; _o.rx = it.rx || 0; _o.ry = it.ry || 0; _o.rz = it.rz || 0; _o.s = it.s || 1; _o.sx = _o.sy = _o.sz = 1;
      if (motion) motion(it, t, _o);
      _qq.setFromEuler(_ee.set(_o.rx, _o.ry, _o.rz));
      mesh.setMatrixAt(i, _mat.compose(_pp.set(_o.x, _o.y, _o.z), _qq, _ss.set(_o.s * _o.sx, _o.s * _o.sy, _o.s * _o.sz)));
    }
    mesh.instanceMatrix.needsUpdate = true;
  };
  write(0);
  return { mesh, update: write };
}

// ------------------------------------------------------------ track helpers
export function makeCtx(track, seed = 1) {
  const N = track.N, half = track.half, pts = track.pts, tan = track.tangents;
  const rnd = mulberry(seed * 7919 + 13);
  const zones = track.zones || [];
  const CELL = 180, grid = new Map();
  for (let i = 0; i < N; i++) {
    const k = Math.floor(pts[i][0] / CELL) + ',' + Math.floor(pts[i][1] / CELL);
    let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i);
  }
  const wrap = (i) => ((Math.round(i) % N) + N) % N;
  const ctx = {
    track, N, half, rnd, zones, wrap,
    glide: zones.filter((z) => z.kind === 'glide'),
    water: zones.filter((z) => z.kind === 'water'),
    /** world position of sample i at lateral offset lat (world units, +right of driver) */
    frame(i, lat = 0) {
      const j = wrap(i), a = tan[j];
      return { x: pts[j][0] - Math.sin(a) * lat, z: pts[j][1] + Math.cos(a) * lat, a, i: j };
    },
    /** nearest centreline sample (within a few cells) */
    near(x, z) {
      const cx = Math.floor(x / CELL), cz = Math.floor(z / CELL);
      let best = -1, bd = Infinity;
      for (let r = 1; r <= 4 && best < 0; r++) {
        for (let gx = cx - r; gx <= cx + r; gx++) for (let gz = cz - r; gz <= cz + r; gz++) {
          const a = grid.get(gx + ',' + gz); if (!a) continue;
          for (const i of a) { const d = (pts[i][0] - x) ** 2 + (pts[i][1] - z) ** 2; if (d < bd) { bd = d; best = i; } }
        }
      }
      return { i: best, d: best < 0 ? Infinity : Math.sqrt(bd) };
    },
    reserved: [], landmarks: [],
    mark(name, x, z) { ctx.landmarks.push({ name, x, z }); },
    reserve(x, z, r) { ctx.reserved.push([x, z, r]); },
    /** is (x,z) free of road, gaps, rivers and reserved set pieces by `margin`? */
    clear(x, z, margin = 40, r = 0) {
      const { i, d } = ctx.near(x, z);
      if (i < 0 || d < half + margin + r) return false;
      for (const zn of zones) if (i >= zn.from - 12 && i <= zn.to + 12 && d < half + 200 + r) return false;
      for (const q of ctx.reserved) if ((q[0] - x) ** 2 + (q[1] - z) ** 2 < (q[2] + r) ** 2) return false;
      return true;
    },
    /** signed heading change (rad, +right) around sample i */
    curv(i, k = 7) {
      let d = tan[wrap(i + k)] - tan[wrap(i - k)];
      return Math.atan2(Math.sin(d), Math.cos(d));
    },
    inZone(i, kind, pad = 0) { return zones.some((z) => (!kind || z.kind === kind) && i >= z.from - pad && i <= z.to + pad); },
    /** sample ranges [i0,i1] covering the lap with zones of the given kinds cut out */
    ranges(kinds) {
      const cuts = zones.filter((z) => kinds.includes(z.kind)).sort((a, b) => a.from - b.from);
      const out = []; let s = 0;
      for (const z of cuts) { if (z.from > s) out.push([s, z.from]); s = z.to; }
      if (s < N) out.push([s, N]);
      return out;
    },
    pick(list) { return list[Math.floor(rnd() * list.length)]; },
    /** n props at lateral distance latMin..latMax beyond the road edge, anywhere along the lap (backdrop / mid-field) */
    far(n, latMin, latMax, fn, spacing = 0, rad = 0) {
      const placed = [];
      for (let t = 0; t < n * 40 && placed.length < n; t++) {
        const i = Math.floor(rnd() * N), side = rnd() < 0.5 ? -1 : 1, lat = side * (half + latMin + rnd() * (latMax - latMin));
        const f = ctx.frame(i, lat);
        if (!ctx.clear(f.x, f.z, Math.max(40, latMin - 80), rad)) continue;
        if (ctx.maxLat && Math.abs(lat) > half + ctx.maxLat) continue;
        if (spacing && placed.some((p) => (p[0] - f.x) ** 2 + (p[1] - f.z) ** 2 < spacing * spacing)) continue;
        placed.push([f.x, f.z]); fn(f.x, f.z, f.a, i, side);
      }
      return placed.length;
    },
    /** scatter: calls fn(x, z, a, i, side) at points beside the road */
    beside(step, latMin, latMax, fn, { skip = () => false } = {}) {
      for (let i = 0; i < N; i += 1) {
        // irregular spacing
        if (rnd() * step > 1) continue;
        for (const side of [-1, 1]) {
          const lat = side * (half + latMin + rnd() * (Math.min(latMax, ctx.maxLat ? ctx.maxLat - 10 : latMax) - latMin));
          const f = ctx.frame(i, lat);
          if (skip(i, side)) continue;
          if (ctx.clear(f.x, f.z, latMin - 4)) fn(f.x, f.z, f.a, i, side);
        }
      }
    },
  };
  return ctx;
}

/** Find a straight, clear corridor beside the road: {i, side, lat} where samples i..i+len are all clear. */
export function findSpot(ctx, { lat = 600, len = 40, maxCurv = 0.25, tries = 400, avoid = [], clearance = 150 } = {}) {
  for (let t = 0; t < tries; t++) {
    const i = Math.floor(ctx.rnd() * ctx.N), side = ctx.rnd() < 0.5 ? -1 : 1;
    if (Math.abs(ctx.curv(i + len / 2, len / 2)) > maxCurv) continue;
    if (avoid.some((a) => Math.abs(((i - a + ctx.N * 1.5) % ctx.N) - ctx.N / 2) < len)) continue;
    let ok = true;
    for (let k = 0; k <= len && ok; k += len / 4) { const f = ctx.frame(i + k, side * (ctx.half + lat)); ok = ctx.clear(f.x, f.z, clearance, 0); }
    if (ok) return { i, side, lat: ctx.half + lat };
  }
  return null;
}

// ------------------------------------------------------------ sponsor / sign atlas (made-up brands)
export const BRANDS = [
  'GUMDROP GAS', 'PIP’S PICKLES', 'NIMBUS NOODLES', 'ZOOMIES CEREAL', 'SQUEAKY TYRES', 'BUBBLY BATH CO.',
  'MOO JUICE', 'TURBO TOAST', 'MOCHI MOTORS', 'CLOUD NINE CONES',
  'ITEM BOXES AHEAD!', 'MIND THE GAP!', '', '', 'SPLASH ZONE!', 'GLIDE ZONE!',
];
export function makeAtlas() {
  const cols = 2, rows = 8, cw = 512, ch = 128;
  const t = tex(cw * cols, ch * rows, (ctx) => {
    const fills = [PAL.gum, PAL.mint, PAL.lilac, PAL.lemon, PAL.sky, PAL.peach];
    const font = '"Barlow Condensed", "Arial Narrow", system-ui, sans-serif';
    BRANDS.forEach((name, i) => {
      const x = (i % cols) * cw, y = Math.floor(i / cols) * ch;
      ctx.save(); ctx.translate(x, y);
      if (i === 12 || i === 13) {
        // chevron boards: pink with cream arrows (13 mirrors 12)
        ctx.fillStyle = PAL.plum; ctx.fillRect(0, 0, cw, ch);
        ctx.fillStyle = PAL.gum; ctx.fillRect(8, 8, cw - 16, ch - 16);
        ctx.fillStyle = PAL.cream;
        for (let k = 0; k < 5; k++) {
          const cx = 70 + k * 92, dir = i === 12 ? 1 : -1;
          ctx.beginPath();
          ctx.moveTo(cx - 24 * dir, 22); ctx.lineTo(cx + 12 * dir, ch / 2); ctx.lineTo(cx - 24 * dir, ch - 22);
          ctx.lineTo(cx - 44 * dir, ch - 22); ctx.lineTo(cx - 8 * dir, ch / 2); ctx.lineTo(cx - 44 * dir, 22);
          ctx.closePath(); ctx.fill();
        }
      } else {
        const bg = i >= 14 ? (i === 14 ? PAL.sky : PAL.lemon) : i >= 10 ? PAL.lilac : fills[i % fills.length];
        ctx.fillStyle = PAL.plum; rr(ctx, 0, 0, cw, ch, 26); ctx.fill();
        ctx.fillStyle = bg; rr(ctx, 7, 7, cw - 14, ch - 14, 20); ctx.fill();
        // bunting stripes + doodle
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        for (let k = 0; k < 8; k++) ctx.fillRect(k * 70 - 20, 7, 28, ch - 14);
        ctx.save(); ctx.beginPath(); rr(ctx, 7, 7, cw - 14, ch - 14, 20); ctx.clip();
        ctx.fillStyle = bg; ctx.globalAlpha = 0.0; ctx.restore();
        if (i < 10) doodle(ctx, 62, ch / 2, i);
        ctx.font = `900 italic ${i < 10 ? 58 : 64}px ${font}`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        let sz = i < 10 ? 58 : 64; const maxW = i < 10 ? 340 : 440;
        while (ctx.measureText(name).width > maxW) { sz -= 2; ctx.font = `900 italic ${sz}px ${font}`; }
        const tx = i < 10 ? 292 : cw / 2;
        ctx.lineJoin = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = PAL.cream; ctx.strokeText(name, tx, ch / 2 + 4);
        ctx.fillStyle = PAL.plum; ctx.fillText(name, tx, ch / 2 + 4);
      }
      ctx.restore();
    });
  });
  t.anisotropy = 8;
  const material = new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide });
  return {
    texture: t, material, du: 1 / cols, dv: 1 / rows,
    u0: (i) => (i % cols) / cols,
    v0: (i) => 1 - (Math.floor(i / cols) + 1) / rows,
  };
}
function rr(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function doodle(ctx, x, y, i) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = PAL.cream; ctx.strokeStyle = PAL.plum; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(0, 0, 34, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = [PAL.gumD, PAL.mintD, PAL.lilacD, PAL.lemonD, PAL.skyD][i % 5];
  ctx.beginPath();
  const k = i % 3;
  if (k === 0) { for (let s = 0; s < 10; s++) { const a = (s / 10) * 6.283 - 1.57, r = s % 2 ? 11 : 24; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } }
  else if (k === 1) { ctx.moveTo(0, -22); ctx.bezierCurveTo(26, 4, 12, 24, 0, 24); ctx.bezierCurveTo(-12, 24, -26, 4, 0, -22); }
  else { ctx.arc(0, 0, 20, 0, 7); ctx.moveTo(8, 0); ctx.arc(0, 0, 8, 0, 7, true); }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
