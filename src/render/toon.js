// Toon-shading helpers: soft pastel cel shading, plum ink outlines, geometry baking, paint-job textures.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const INK_COLOR = '#3d2a4d';

// Three soft bands with lilac-tinted shadows (keeps pastels clean instead of going muddy grey).
let gradient;
export function gradientMap() {
  if (gradient) return gradient;
  const data = new Uint8Array([
    206, 186, 232, 255,
    240, 232, 248, 255,
    255, 255, 255, 255,
  ]);
  gradient = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  gradient.minFilter = gradient.magFilter = THREE.NearestFilter;
  gradient.needsUpdate = true;
  return gradient;
}

const matCache = new Map();
/** Cel-shaded material (cached per colour when it has no texture). */
export function toon(color, opts = {}) {
  const key = String(color) + JSON.stringify(opts);
  if (!opts.map && matCache.has(key)) return matCache.get(key);
  const m = new THREE.MeshToonMaterial({ color, gradientMap: gradientMap(), ...opts });
  if (!opts.map) matCache.set(key, m);
  return m;
}

/** Plain scale-based outline (kept for scenery that wants a simple ink line). */
export const OUTLINE = new THREE.MeshBasicMaterial({ color: INK_COLOR, side: THREE.BackSide });

/** Mesh plus an inverted-hull outline. */
export function inked(geom, mat, thickness = 0.9) {
  const g = new THREE.Group();
  const m = new THREE.Mesh(geom, mat);
  g.add(m);
  if (thickness > 0) {
    geom.computeBoundingSphere();
    const r = geom.boundingSphere.radius || 1;
    const o = new THREE.Mesh(geom, OUTLINE);
    o.scale.setScalar(1 + thickness / r);
    g.add(o);
  }
  g.userData.mesh = m;
  return g;
}

export function canvasTexture(w, h, draw, repeat = false) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

// ------------------------------------------------------------------ shared materials for baked models
/** Extrudes each vertex along its normal by the per-vertex `ink` width (world units); ink 0 hides the vertex. */
export const INK_MAT = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  fog: true,
  uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uColor: { value: new THREE.Color(INK_COLOR) } }]),
  vertexShader: `
    attribute float ink;
    #include <fog_pars_vertex>
    void main() {
      if (ink <= 0.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
      vec3 n = normalize(normalMatrix * normal);
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      mvPosition.xyz += n * ink;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform vec3 uColor;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4(uColor, 1.0);
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
export const LIT = new THREE.MeshToonMaterial({ color: 0xffffff, vertexColors: true, gradientMap: gradientMap() });
export const UNLIT = new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true });
const paintMats = new Map();
export function trimMaterial(skin) {
  const key = skin.id + ':trim';
  let m = paintMats.get(key);
  if (!m) { m = new THREE.MeshToonMaterial({ color: skin.trim, vertexColors: true, gradientMap: gradientMap() }); paintMats.set(key, m); }
  return m;
}
export function paintMaterial(skin) {
  let m = paintMats.get(skin.id);
  if (!m) {
    m = new THREE.MeshToonMaterial({ color: 0xffffff, map: skinTexture(skin), vertexColors: true, gradientMap: gradientMap() });
    paintMats.set(skin.id, m);
  }
  return m;
}

// ------------------------------------------------------------------ geometry baking
// Many small smooth shapes are transformed, coloured and merged into one geometry per channel:
//   lit (toon + vertex colours), unlit (flat face details), paint (kart paint texture).
// The outline is drawn by a second mesh that shares the same geometry.
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const _v = new THREE.Vector3();

export class Bake {
  constructor(L = 46, W = 30) { this.L = L; this.W = W; this.parts = { lit: [], unlit: [], paint: [], trim: [] }; }

  /** o: { ch, c (hex | fn(x,y,z) -> hex | null to keep geometry colours), p, r (euler [x,y,z,order?]), s (number | [x,y,z]), ink } */
  add(geom, o = {}) {
    if (geom.userData.lods) {
      const sc = typeof o.s === 'number' ? o.s : Math.max(...(o.s || [1, 1, 1]));
      for (const [max, lo] of geom.userData.lods) if (sc <= max) { geom = lo; break; }
    }
    const g = geom.clone();
    _p.set(...(o.p || [0, 0, 0]));
    const r = o.r || [0, 0, 0];
    _e.set(r[0], r[1], r[2], r[3] || 'XYZ');
    if (o.q) _q.copy(o.q); else _q.setFromEuler(_e);
    if (typeof o.s === 'number') _s.setScalar(o.s); else _s.set(...(o.s || [1, 1, 1]));
    _m.compose(_p, _q, _s);
    g.applyMatrix4(_m);
    const n = g.attributes.position.count;
    const col = g.attributes.color && !o.c ? g.attributes.color : new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    if (!o.c && col !== g.attributes.color) col.array.fill(1);
    if (o.c) {
      const pos = g.attributes.position;
      for (let i = 0; i < n; i++) {
        const hex = typeof o.c === 'function' ? o.c(pos.getX(i), pos.getY(i), pos.getZ(i)) : o.c;
        _c.set(hex);
        col.setXYZ(i, _c.r, _c.g, _c.b);
      }
    }
    g.setAttribute('color', col);
    g.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n).fill(o.ink || 0), 1));
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color', 'ink'].includes(k)) g.deleteAttribute(k);
    this.parts[o.ch || 'lit'].push(g);
    return this;
  }

  /** Add the shape and its mirror image across the kart's centre plane (z -> -z). */
  pair(geom, o = {}) {
    this.add(geom, o);
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0];
    return this.add(geom, { ...o, p: [p[0], p[1], -p[2]], r: [-r[0], -r[1], r[2], r[3]] });
  }

  /** A smooth rounded rod between two points. */
  rod(a, b, rad, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    return this.add(tubeGeo({ pts: [A, B], rings: 3, segs: 6, radius: () => rad }), { ...o, c: o.c });
  }

  /** Merged geometries: paint, lit, unlit, and one shared outline geometry (only parts that have ink).
   *  With a skin, 'trim' parts are recoloured to the skin's trim colour and merged into lit. */
  finish(skin) {
    const parts = { paint: this.parts.paint, lit: this.parts.lit.slice(), unlit: this.parts.unlit };
    if (this.parts.trim.length) {
      const tc = new THREE.Color(skin ? skin.trim : '#ffffff');
      for (const g of this.parts.trim) {
        const col = g.attributes.color;
        for (let i = 0; i < col.count; i++) col.setXYZ(i, tc.r, tc.g, tc.b);
        parts.lit.push(g);
      }
    }
    const out = {};
    const inkParts = [];
    for (const ch of ['paint', 'lit', 'unlit']) {
      const list = parts[ch];
      if (!list.length) continue;
      const g = mergeGeometries(list, false);
      if (ch === 'paint') {
        const pos = g.attributes.position, uv = g.attributes.uv;
        for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / this.L + 0.5, pos.getZ(i) / this.W + 0.5);
      }
      g.computeBoundingSphere();
      out[ch] = g;
      if (ch !== 'unlit') for (const p of list) if (p.attributes.ink.array.some((v) => v > 0)) inkParts.push(p);
    }
    if (inkParts.length) {
      const g = mergeGeometries(inkParts.map((p) => { const c = new THREE.BufferGeometry(); c.setIndex(p.index); c.setAttribute('position', p.attributes.position); c.setAttribute('normal', p.attributes.normal); c.setAttribute('ink', p.attributes.ink); return c; }), false);
      g.computeBoundingSphere();
      out.ink = g;
    }
    return out;
  }
}

/** Turn baked geometry into a Group of meshes (shared geometry, shared materials). */
export function bakedGroup(baked, skin) {
  const grp = new THREE.Group();
  for (const ch of ['paint', 'lit', 'unlit']) {
    const g = baked[ch];
    if (!g) continue;
    grp.add(new THREE.Mesh(g, ch === 'lit' ? LIT : ch === 'unlit' ? UNLIT : paintMaterial(skin)));
  }
  if (baked.ink) { const o = new THREE.Mesh(baked.ink, INK_MAT); o.userData.isInk = true; grp.add(o); }
  return grp;
}

// ------------------------------------------------------------------ smooth tubes (limbs, tails, rims)
const CAP = [0.38, 0.72, 0.93];

/** Fill ring centre/radius lists, adding rounded end caps. Returns {centers, radii, tangents}. */
export function capRings(centers, radii, closed) {
  if (closed) return { centers, radii };
  const n = centers.length;
  const T0 = centers[0].clone().sub(centers[1]).normalize();
  const T1 = centers[n - 1].clone().sub(centers[n - 2]).normalize();
  const c = [], r = [];
  c.push(centers[0].clone().addScaledVector(T0, radii[0])); r.push(0);
  for (const k of [...CAP].reverse()) { c.push(centers[0].clone().addScaledVector(T0, radii[0] * Math.sqrt(1 - k * k))); r.push(radii[0] * k); }
  for (let i = 0; i < n; i++) { c.push(centers[i]); r.push(radii[i]); }
  for (const k of CAP) { c.push(centers[n - 1].clone().addScaledVector(T1, radii[n - 1] * Math.sqrt(1 - k * k))); r.push(radii[n - 1] * k); }
  c.push(centers[n - 1].clone().addScaledVector(T1, radii[n - 1])); r.push(0);
  return { centers: c, radii: r };
}

/** Write ring vertices. `ref` (a fixed up-ish vector) or parallel transport when null. */
export function layoutRings(out, centers, radii, segs, ref, closed) {
  const n = centers.length;
  const T = new THREE.Vector3(), N = new THREE.Vector3(), Bn = new THREE.Vector3(), prevN = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = centers[Math.max(0, i - 1)], b = centers[Math.min(n - 1, i + 1)];
    if (closed) { T.copy(centers[(i + 1) % n]).sub(centers[(i - 1 + n) % n]); } else T.copy(b).sub(a);
    if (T.lengthSq() < 1e-9) T.set(1, 0, 0);
    T.normalize();
    if (ref) { N.crossVectors(T, ref); if (N.lengthSq() < 1e-6) N.crossVectors(T, new THREE.Vector3(0, 0, 1)); N.normalize(); }
    else if (i === 0) { N.crossVectors(T, Math.abs(T.y) < 0.9 ? _v.set(0, 1, 0) : _v.set(1, 0, 0)).normalize(); }
    else { N.copy(prevN).addScaledVector(T, -prevN.dot(T)).normalize(); }
    prevN.copy(N);
    Bn.crossVectors(T, N);
    for (let j = 0; j < segs; j++) {
      const ang = (j / segs) * Math.PI * 2, cs = Math.cos(ang) * radii[i], sn = Math.sin(ang) * radii[i];
      out[(i * segs + j) * 3] = centers[i].x + N.x * cs + Bn.x * sn;
      out[(i * segs + j) * 3 + 1] = centers[i].y + N.y * cs + Bn.y * sn;
      out[(i * segs + j) * 3 + 2] = centers[i].z + N.z * cs + Bn.z * sn;
    }
  }
}

export function ringIndices(nRings, segs, closed) {
  const idx = [];
  const last = closed ? nRings : nRings - 1;
  for (let i = 0; i < last; i++) {
    const i2 = (i + 1) % nRings;
    for (let j = 0; j < segs; j++) {
      const j2 = (j + 1) % segs;
      const a = i * segs + j, b = i * segs + j2, c = i2 * segs + j, d = i2 * segs + j2;
      idx.push(a, b, c, b, d, c);
    }
  }
  return idx;
}

/** Smooth round tube through points. radius(t) with t in 0..1; color(t) -> hex; closed makes a loop. */
export function tubeGeo({ pts, rings = 20, segs = 12, radius = () => 1, color = null, closed = false, ref = null }) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  let centers = [], radii = [], ts = [];
  const count = closed ? rings : rings;
  for (let i = 0; i < count; i++) {
    const t = closed ? i / count : i / (count - 1);
    centers.push(curve.getPointAt(t)); radii.push(radius(t)); ts.push(t);
  }
  const capped = capRings(centers, radii, closed);
  let tAll = ts;
  if (!closed) tAll = [0, 0, 0, 0, ...ts, 1, 1, 1, 1];
  const nR = capped.centers.length;
  const pos = new Float32Array(nR * segs * 3);
  layoutRings(pos, capped.centers, capped.radii, segs, ref || (closed ? new THREE.Vector3(0, 1, 0) : null), closed);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(ringIndices(nR, segs, closed));
  g.computeVertexNormals();
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nR * segs * 2), 2));
  if (color) {
    const col = new Float32Array(nR * segs * 3);
    for (let i = 0; i < nR; i++) {
      _c.set(color(tAll[i], i));
      for (let j = 0; j < segs; j++) { col[(i * segs + j) * 3] = _c.r; col[(i * segs + j) * 3 + 1] = _c.g; col[(i * segs + j) * 3 + 2] = _c.b; }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  return g;
}

/** Make a deformed geometry fully smooth (weld seams, recompute normals). */
export function smoothGeo(g) {
  g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const m = mergeVertices(g, 1e-4);
  m.computeVertexNormals();
  return m;
}

// ------------------------------------------------------------------ kart paint jobs
// Drawn on a canvas covering 46 x 30 kart units (centre origin) and projected from above.
function sparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}
function paintSkin(ctx, skin, L, W) {
  const x0 = -L / 2, y0 = -W / 2;
  ctx.fillStyle = skin.base;
  ctx.fillRect(x0, y0, L, W);
  ctx.fillStyle = skin.trim;
  switch (skin.pattern) {
    case 'stripes':
      ctx.fillRect(x0, -W * 0.2, L, W * 0.1);
      ctx.fillRect(x0, W * 0.1, L, W * 0.1);
      break;
    case 'polka':
      for (let i = 0; i < 22; i++) {
        ctx.beginPath();
        ctx.arc(x0 + ((i * 0.618 * L * 3.1) % L), y0 + ((i * 0.381 * W * 5.3) % W), W * (0.045 + (i % 3) * 0.02), 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'gradient': {
      const g = ctx.createLinearGradient(x0, 0, x0 + L, 0);
      g.addColorStop(0, skin.base); g.addColorStop(1, skin.trim);
      ctx.fillStyle = g; ctx.fillRect(x0, y0, L, W);
      break;
    }
    case 'flames':
      for (const s of [-1, 1]) {
        ctx.fillStyle = skin.trim;
        ctx.beginPath();
        ctx.moveTo(L / 2, s * W * 0.04);
        for (let i = 0; i < 5; i++) {
          const x = L / 2 - L * 0.1 - i * L * 0.17;
          ctx.quadraticCurveTo(x + L * 0.07, s * W * 0.26, x - L * 0.05, s * W * (0.2 + (i % 2) * 0.1));
        }
        ctx.lineTo(x0, s * W * 0.5); ctx.lineTo(L / 2, s * W * 0.5); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe36e';
        ctx.beginPath();
        ctx.moveTo(L / 2, s * W * 0.28);
        ctx.quadraticCurveTo(L * 0.1, s * W * 0.3, -L * 0.05, s * W * 0.42);
        ctx.lineTo(L / 2, s * W * 0.5); ctx.closePath(); ctx.fill();
      }
      break;
    case 'checker': {
      const c = W / 5;
      for (let i = -6; i < 6; i++) for (let j = -3; j < 3; j++) if ((i + j + 12) % 2) ctx.fillRect(i * c, j * c, c, c);
      break;
    }
    case 'galaxy': {
      ctx.fillStyle = 'rgba(255,143,199,0.35)';
      ctx.beginPath(); ctx.ellipse(-4, 2, L * 0.3, W * 0.22, 0.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(143,211,255,0.3)';
      ctx.beginPath(); ctx.ellipse(6, -3, L * 0.2, W * 0.16, -0.4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = skin.trim;
      for (let i = 0; i < 14; i++) sparkle(ctx, x0 + ((i * 29.7) % L), y0 + ((i * 17.3) % W), 0.9 + (i % 3) * 0.7);
      break;
    }
    case 'shine': {
      ctx.fillStyle = skin.trim;
      ctx.globalAlpha = 0.65;
      ctx.beginPath(); ctx.moveTo(x0, -W * 0.05); ctx.lineTo(x0 + L * 0.3, -W * 0.5); ctx.lineTo(x0 + L * 0.45, -W * 0.5); ctx.lineTo(x0 + L * 0.15, -W * 0.05); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x0 + L * 0.5, W * 0.5); ctx.lineTo(x0 + L * 0.6, W * 0.5); ctx.lineTo(x0 + L * 0.85, -W * 0.5); ctx.lineTo(x0 + L * 0.75, -W * 0.5); ctx.fill();
      ctx.globalAlpha = 1;
      break;
    }
    case 'camo':
      for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 31.7) % L), y0 + ((i * 19.3) % W), 6, 3.6, i, 0, Math.PI * 2); ctx.fill(); }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse(x0 + ((i * 41.3 + 9) % L), y0 + ((i * 13.7 + 5) % W), 4.5, 2.6, -i, 0, Math.PI * 2); ctx.fill(); }
      break;
    default: // solid with a racing-number roundel
      ctx.beginPath(); ctx.arc(-3, 0, W * 0.24, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = skin.base;
      ctx.beginPath(); ctx.arc(-3, 0, W * 0.17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = skin.trim; sparkle(ctx, -3, 0, W * 0.15);
  }
}

const skinCache = new Map();
export function skinTexture(skin) {
  if (skinCache.has(skin.id)) return skinCache.get(skin.id);
  const t = canvasTexture(384, 250, (ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / 46, h / 30);
    paintSkin(ctx, skin, 46, 30);
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  skinCache.set(skin.id, t);
  return t;
}
