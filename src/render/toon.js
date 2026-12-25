// Looks and geometry baking for racers, karts and item hazards: one lit material that knows paint, metal, rubber and fur,
// ink outlines tinted by the shape they surround, and the paint-job textures.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { SKINS } from '../shared/data.js';
import { toonify } from './scenery/shade.js';

export const INK_COLOR = '#3d2a4d';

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

const _c = new THREE.Color(), _c2 = new THREE.Color();
/** Blend two colours (k = 0 gives a, 1 gives b). */
export const mixHex = (a, b, k) => '#' + _c.set(a).lerp(_c2.set(b), k).getHexString();
/** A colour's own shade: a little deeper and warmer towards plum, never grey. */
export const deep = (hex, k = 0.2) => { _c.set(hex); const m = Math.max(_c.r, _c.g, _c.b, 0.01), sat = 1 + k * 1.4; _c.setRGB(m * Math.pow(_c.r / m, sat), m * Math.pow(_c.g / m, sat), m * Math.pow(_c.b / m, sat)); return mixHex('#' + _c.getHexString(), '#5b2f6e', k); };

// ------------------------------------------------------------------ materials
// Every vertex says what it is made of: surf = [gloss, fur, glow, skin texture]. Gloss and fur together mean metal.
export const SURF = {
  soft: [0, 0.35, 0, 0], fur: [0, 1, 0, 0], skin: [0.3, 0.3, 0, 0], cloth: [0, 0.7, 0, 0],
  plastic: [0.7, 0, 0, 0], paint: [1, 0, 0, 1], metal: [1, 1, 0, 0], rubber: [0.16, 0.1, 0, 0],
  face: [0, 0, 0.8, 0], glow: [0, 0, 1, 0], decal: [0.35, 0, 0.2, 1],
};
const CHANNEL_SURF = { lit: 'soft', unlit: 'face', paint: 'paint', trim: 'plastic', base: 'plastic' };

function kartMaterial(params) {
  const m = toonify(new THREE.MeshToonMaterial({ vertexColors: true, ...params }), { grain: 0, rim: 0 });
  const shared = m.onBeforeCompile;
  m.onBeforeCompile = (sh, renderer) => {
    shared(sh, renderer);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 surf; varying vec4 vSurf;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurf = surf;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vSurf;')
      .replace('mix( uShade, vec3( 1.0 ), min( k, gShadow ) )', 'mix( mix( uShade, vec3( 1.0 ), 0.22 ), vec3( 1.0 ), min( k, 0.3 + 0.7 * gShadow ) )') // racers never sink fully into shade
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          diffuseColor.rgb *= mix( vec3( 1.0 ), texture2D( map, vMapUv ).rgb, vSurf.w );
        #endif`)
      .replace('#include <opaque_fragment>', `
        {
          vec3 V = normalize( vViewPosition ), upV = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz, base = diffuseColor.rgb;
          float metal = smoothstep( 0.5, 1.0, vSurf.x * vSurf.y ), gloss = vSurf.x - metal, fur = vSurf.y - metal;
          float fr = 1.0 - saturate( dot( normal, V ) ), up = dot( normal, upV ), ry = dot( reflect( - V, normal ), upV );
          vec3 sky = vec3( 0.4 ), sunC = vec3( 0.6 ); float nh = 0.0;
          #if NUM_HEMI_LIGHTS > 0
            sky = hemisphereLights[ 0 ].skyColor * RECIPROCAL_PI;
          #endif
          #if NUM_DIR_LIGHTS > 0
            sunC = directionalLights[ 0 ].color * RECIPROCAL_PI;
            nh = saturate( dot( normal, normalize( directionalLights[ 0 ].direction + V ) ) );
          #endif
          float lit = 0.35 + 0.65 * gShadow;
          // racers get a touch more light than the scenery so they pop, and a neutral lamp of their own on dark courses
          float night = 1.0 - smoothstep( 0.45, 0.85, dot( sky + sunC, vec3( 0.21, 0.72, 0.07 ) ) );
          outgoingLight += base * ( sky * 0.34 + 0.07 + night * 0.17 );
          // paint and plastic: a crisp sun glint, a soft bloom round it and a band of reflected sky
          vec3 shine = sunC * lit * ( smoothstep( 0.50, 0.62, pow( nh, 70.0 ) ) * 1.1 + pow( nh, 14.0 ) * 0.20 );
          shine += sky * smoothstep( 0.10, mix( 1.1, 0.34, gloss ), ry ) * ( 0.10 + 0.75 * fr * fr );
          outgoingLight += shine * gloss;
          // metal: dark ground, bright horizon, pale sky
          vec3 mirror = base * ( sky + sunC * 0.7 ) * mix( 0.5, 1.0, smoothstep( -0.18, 0.14, ry ) ) + sky * 0.9 * smoothstep( 0.12, 0.0, abs( ry - 0.12 ) );
          outgoingLight = mix( outgoingLight, mirror + sunC * lit * smoothstep( 0.35, 0.5, pow( nh, 40.0 ) ), metal * 0.85 );
          // fur and cloth: a velvety edge
          outgoingLight += mix( base, uRim, 0.25 ) * ( sky + sunC * 0.4 * lit ) * smoothstep( 0.35, 1.0, fr ) * ( 0.6 + 0.4 * up ) * fur * 0.55;
          // rim light on everything
          outgoingLight += uRim * mix( base, vec3( 1.0 ), 0.2 ) * smoothstep( 0.62, 0.95, fr ) * saturate( 0.45 + 0.55 * up ) * uRimK * 1.4;
          outgoingLight = mix( outgoingLight, base, vSurf.z );
        }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'dc:racer';
  return m;
}
export const LIT = kartMaterial();

/** Outline: pushes each vertex out along its normal by its `ink` width (world units). It thins away with distance. */
export const INK_FAR = 290;
export const INK_MAT = new THREE.ShaderMaterial({
  side: THREE.BackSide, fog: true, vertexColors: true,
  uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
  vertexShader: `
    attribute float ink; varying vec3 vInk;
    #include <fog_pars_vertex>
    #include <skinning_pars_vertex>
    void main() {
      vInk = color;
      vec3 transformed = position, objectNormal = normal;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      vec4 mvPosition = modelViewMatrix * vec4( transformed, 1.0 );
      vec3 away = normalMatrix * objectNormal; // zero for a part that is folded away
      mvPosition.xyz += away / max( length( away ), 1e-6 ) * ink * smoothstep( ${INK_FAR.toFixed(1)}, 220.0, - mvPosition.z );
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    varying vec3 vInk;
    #include <fog_pars_fragment>
    void main() {
      gl_FragColor = vec4( vInk, 1.0 );
      #include <colorspace_fragment>
      #include <fog_fragment>
    }`,
});
const twins = new Map();
/** The same material for skinned meshes. One material on both kinds would have its shader looked up again at every switch. */
export function skinnedTwin(src) {
  if (!twins.has(src)) {
    const m = src.clone();
    if (src.isShaderMaterial) m.uniforms = src.uniforms; // still the same shared fog
    m.onBeforeCompile = src.onBeforeCompile; m.customProgramCacheKey = src.customProgramCacheKey;
    twins.set(src, m);
  }
  return twins.get(src);
}
const paintMats = new Map();
export function paintMaterial(skin) {
  let m = paintMats.get(skin.id);
  if (!m) { m = kartMaterial({ map: skinTexture(skin) }); paintMats.set(skin.id, m); }
  return m;
}

// Fading a kart in or out: it dissolves in a fine pattern of pixels. Real transparency would show the seat and engine through the body.
const DISSOLVE = 'uniform float uFade;\nvoid main() {\n  if ( fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) >= uFade ) discard;';
/** A copy of a material that dissolves with fade.value: 0 gone .. 1 solid. Copies share one shader per kind of material. */
export function fadingCopy(src, fade) {
  const m = src.clone();
  if (src.isShaderMaterial) {
    m.uniforms = { ...src.uniforms, uFade: fade }; // still the same shared time, sun and fog
    m.fragmentShader = src.fragmentShader.replace('void main() {', DISSOLVE);
    return m;
  }
  m.onBeforeCompile = (sh, renderer) => {
    src.onBeforeCompile(sh, renderer);
    sh.uniforms.uFade = fade;
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', DISSOLVE);
  };
  m.customProgramCacheKey = () => src.customProgramCacheKey() + ':fade';
  return m;
}

// ------------------------------------------------------------------ geometry baking
// Many small smooth shapes are transformed, coloured and merged into one lit geometry plus one outline geometry.
// Channels: lit, unlit (face details), paint (skin texture seen from above), trim and base (the skin's two plain colours).
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
const _v = new THREE.Vector3();
const KEEP = ['position', 'normal', 'uv', 'color', 'surf'];

export class Bake {
  constructor(L = 46, W = 30) { this.L = L; this.W = W; this.parts = []; this.hulls = []; this.mapped = false; }

  /** o: { ch, m (SURF name), c (hex | [bottom, top] | fn(x,y,z) -> hex | null to keep geometry colours),
   *        p, r (euler [x,y,z,order?]) or q, s (number | [x,y,z]), ink (outline width), hull (simpler shape for the outline) } */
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
    const ch = o.ch || 'lit', pos = g.attributes.position, n = pos.count;
    let c = o.c;
    if (Array.isArray(c)) { // soft gradient from the bottom of the shape to its top
      g.computeBoundingBox();
      const { min, max } = g.boundingBox, lo = new THREE.Color(c[0]), hi = new THREE.Color(c[1]);
      c = (x, y) => { const t = (y - min.y) / (max.y - min.y || 1); return _c.copy(lo).lerp(hi, t * t * (3 - 2 * t)); };
    }
    if (c || !g.attributes.color) {
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) _c.set(typeof c === 'function' ? c(pos.getX(i), pos.getY(i), pos.getZ(i)) : c || '#ffffff').toArray(col, i * 3);
      g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    }
    const surf = SURF[o.m || CHANNEL_SURF[ch]], sa = new Uint8Array(n * 4);
    for (let i = 0; i < n * 4; i++) sa[i] = Math.round(surf[i % 4] * 255);
    g.setAttribute('surf', new THREE.BufferAttribute(sa, 4, true));
    if (surf[3]) this.mapped = true;
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    for (const k of Object.keys(g.attributes)) if (!KEEP.includes(k)) g.deleteAttribute(k);
    this.parts.push({ g, ch, decal: o.m === 'decal' });
    if (o.ink) {
      const hull = o.hull ? o.hull.clone().applyMatrix4(_m) : g;
      this.hulls.push({ g: hull, ink: o.ink, from: g, ch });
    }
    return this;
  }

  /** Add the shape and its mirror image across the kart's centre plane (z -> -z). */
  pair(geom, o = {}) {
    this.add(geom, o);
    const p = o.p || [0, 0, 0], r = o.r || [0, 0, 0];
    return this.add(geom, { ...o, p: [p[0], p[1], -p[2]], r: [-r[0], -r[1], r[2], r[3]] });
  }

  /** A smooth rounded rod between two points; `open` leaves off the rounded ends (for ends nobody sees). */
  rod(a, b, rad, o = {}) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
    if (!o.open) return this.add(tubeGeo({ pts: [A, B], rings: 2, segs: o.segs || 8, radius: () => rad }), o);
    const d = B.clone().sub(A), len = d.length();
    const g = new THREE.CylinderGeometry(rad, rad, len, o.segs || 7, 1, true);
    return this.add(g, { ...o, p: A.add(B).multiplyScalar(0.5).toArray(), q: new THREE.Quaternion().setFromUnitVectors(_v.set(0, 1, 0), d.divideScalar(len)) });
  }

  /** Merge everything: { main, ink, mapped }. The skin gives the trim and base colours. */
  finish(skin) {
    const tint = { trim: new THREE.Color(skin ? skin.trim : '#ffffff'), base: new THREE.Color(skin ? skin.base : '#ffffff') };
    const paintInk = new THREE.Color(skin ? skin.base : '#ffffff');
    for (const { g, ch, decal } of this.parts) {
      if (tint[ch]) { const a = g.attributes.color.array, t = tint[ch]; for (let i = 0; i < a.length; i += 3) { a[i] *= t.r; a[i + 1] *= t.g; a[i + 2] *= t.b; } }
      if (ch === 'paint' && !decal) this.projectPaint(g);
      if (!this.mapped) g.deleteAttribute('uv');
    }
    const out = { mapped: this.mapped, main: mergeGeometries(this.parts.map((p) => p.g), false) };
    out.main.computeBoundingSphere();
    if (this.hulls.length) {
      const plum = new THREE.Color(INK_COLOR);
      out.ink = mergeGeometries(this.hulls.map(({ g, ink, from, ch }) => {
        const h = new THREE.BufferGeometry(), n = g.attributes.position.count, col = new Float32Array(n * 3), src = from.attributes.color;
        for (let i = 0; i < n; i++) { // the line is a very dark version of the colour next to it
          _c.fromArray(src.array, (g === from ? i : 0) * 3);
          if (ch === 'paint') _c.multiply(paintInk);
          _c.multiplyScalar(0.16).lerp(plum, 0.55).toArray(col, i * 3);
        }
        h.setIndex(g.index); h.setAttribute('position', g.attributes.position); h.setAttribute('normal', g.attributes.normal);
        h.setAttribute('color', new THREE.BufferAttribute(col, 3));
        h.setAttribute('ink', new THREE.BufferAttribute(new Float32Array(n).fill(ink), 1));
        return h;
      }), false);
      out.ink.computeBoundingSphere();
    }
    return out;
  }

  /** Lay the skin texture over a part from above, folding it down the sides so patterns do not smear. */
  projectPaint(g) {
    const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
    const L = this.L + SKIN_FOLD, W = this.W + SKIN_FOLD, clamp = (v) => Math.max(0.004, Math.min(0.996, v));
    for (let i = 0; i < pos.count; i++) {
      const drop = Math.max(0, 14 - pos.getY(i)) * 0.7;
      const u = clamp((pos.getX(i) + nor.getX(i) * drop) / L + 0.5), v = clamp((pos.getZ(i) + nor.getZ(i) * drop) / W + 0.5);
      uv.setXY(i, u, 1 - (1 - v) * SKIN_AREA);
    }
  }
}

/** Turn baked geometry into a Group of meshes (shared geometry, shared materials). */
export function bakedGroup(baked, skin) {
  const grp = new THREE.Group();
  const m = new THREE.Mesh(baked.main, baked.mapped ? paintMaterial(skin) : LIT);
  m.receiveShadow = true;
  grp.add(m);
  if (baked.ink) { const o = new THREE.Mesh(baked.ink, INK_MAT); o.userData.isInk = true; grp.add(o); }
  return grp;
}

// ------------------------------------------------------------------ skinned rings: the base of every sculpted part
/**
 * Join rings of points (arrays of Vector3 with the same length) into one smooth surface.
 * poles: [start, end] points that close the ends (or null). color(ring, seg) -> hex. facing: which way an open sheet looks.
 */
export function skinRings(rings, { poles = [null, null], color = null, facing = null } = {}) {
  const segs = rings[0].length, n = rings.length, pos = [], idx = [], col = [];
  rings.forEach((ring, i) => ring.forEach((p, j) => { pos.push(p.x, p.y, p.z); if (color) { _c.set(color(i, j)); col.push(_c.r, _c.g, _c.b); } }));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < segs; j++) {
    const a = i * segs + j, b = i * segs + (j + 1) % segs, c = a + segs, d = b + segs;
    idx.push(a, b, c, b, d, c);
  }
  poles.forEach((p, k) => {
    if (!p) return;
    const v = pos.length / 3, r = k ? (n - 1) * segs : 0;
    pos.push(p.x, p.y, p.z); if (color) { _c.set(color(k ? n - 1 : 0, 0)); col.push(_c.r, _c.g, _c.b); }
    for (let j = 0; j < segs; j++) { const a = r + j, b = r + (j + 1) % segs; if (k) idx.push(a, b, v); else idx.push(b, a, v); }
  });
  // make sure the faces point outwards (or towards `facing`) whichever way the rings were listed
  const P = (i) => new THREE.Vector3(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]), mid = new THREE.Vector3();
  for (let i = 0; i < pos.length / 3; i++) mid.add(P(i));
  mid.divideScalar(pos.length / 3);
  let sum = 0;
  for (let i = 0; i < idx.length; i += 3) {
    const a = P(idx[i]), nn = P(idx[i + 1]).sub(a).cross(P(idx[i + 2]).sub(a));
    sum += nn.dot(facing || a.sub(mid));
  }
  if (sum < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (color) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const pow = (v, e) => Math.sign(v) * Math.pow(Math.abs(v), e);
/** A rounded-square ring: a runs 0..2 pi, `e` is the squareness (2 = ellipse, 4 = rounded box). */
export const squircle = (a, e) => [pow(Math.cos(a), 2 / e), pow(Math.sin(a), 2 / e)];

/**
 * A sculpted body swept along X through sections [x, bottom, top, halfWidth, squareness], with rounded ends.
 * Returns { geo, at(x, a, out) }: `at` gives a point and normal on the skin (a = 0 is the +Z side, pi/2 the top).
 */
export function loft(secs, { rings = 16, segs = 20, cap = [3, 3] } = {}) {
  const n = secs.length, cr = (k, u) => {
    const i = Math.min(n - 2, Math.floor(u)), t = u - i, p1 = secs[i][k], p2 = secs[i + 1][k];
    const p0 = i > 0 ? secs[i - 1][k] : 2 * p1 - p2, p3 = i < n - 2 ? secs[i + 2][k] : 2 * p2 - p1;
    return 0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t);
  };
  const sec = (u) => [0, 1, 2, 3, 4].map((k) => cr(k, u));
  const pt = ([x, y0, y1, w, e], a, s = 1) => { const [c, d] = squircle(a, e); return new THREE.Vector3(x, (y0 + y1) / 2 + d * s * (y1 - y0) / 2, c * s * w); };
  const list = [];
  for (let i = 0; i < rings; i++) list.push([sec((i / (rings - 1)) * (n - 1)), 1]);
  const round = (s0, dir, r) => [0.45, 0.85, 1.2].map((th) => [[s0[0] + dir * r * Math.sin(th), s0[1], s0[2], s0[3], s0[4]], Math.cos(th)]);
  const first = list[0][0], last = list[rings - 1][0];
  const all = [...round(first, -1, cap[0]).reverse(), ...list, ...round(last, 1, cap[1])];
  const pole = (s, x) => new THREE.Vector3(x, (s[1] + s[2]) / 2, 0);
  const geo = skinRings(all.map(([s, k]) => Array.from({ length: segs }, (_, j) => pt(s, (j / segs) * Math.PI * 2, k))), { poles: [pole(first, first[0] - cap[0]), pole(last, last[0] + cap[1])] });
  const at = (x, a, out = 0) => {
    let lo = 0, hi = n - 1;
    for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; if (cr(0, m) < x) lo = m; else hi = m; }
    const p = pt(sec(lo), a), da = pt(sec(lo), a + 0.02).sub(pt(sec(lo), a - 0.02)), dx = pt(sec(Math.min(n - 1, lo + 0.02)), a).sub(pt(sec(Math.max(0, lo - 0.02)), a));
    const nn = da.cross(dx).normalize();
    if (nn.dot(_v.set(0, p.y - (sec(lo)[1] + sec(lo)[2]) / 2, p.z)) < 0) nn.negate();
    return { p: p.addScaledVector(nn, out), n: nn };
  };
  return { geo, at };
}

/** A thin band laid on a surface along points { p, n }: panel lines, stripes, piping. dash > 0 skips every other piece (stitches). */
export function band(path, width, { dash = false, closed = false } = {}) {
  const pos = [], nor = [], idx = [], n = path.length, T = new THREE.Vector3(), S = new THREE.Vector3();
  path.forEach(({ p, n: nn }, i) => {
    const a = path[closed ? (i - 1 + n) % n : Math.max(0, i - 1)].p, b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)].p;
    S.crossVectors(T.subVectors(b, a), nn).setLength(width / 2);
    pos.push(p.x - S.x, p.y - S.y, p.z - S.z, p.x + S.x, p.y + S.y, p.z + S.z);
    nor.push(nn.x, nn.y, nn.z, nn.x, nn.y, nn.z);
  });
  for (let i = 0; i < (closed ? n : n - 1); i++) { if (dash && i % 2) continue; const a = i * 2, b = ((i + 1) % n) * 2; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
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

/** Smooth round tube through points. radius(t) with t in 0..1; color(t, angle) -> hex; closed makes a loop. */
export function tubeGeo({ pts, rings = 20, segs = 12, radius = () => 1, color = null, closed = false, ref = null }) {
  const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal');
  const centers = [], radii = [], ts = [];
  for (let i = 0; i < rings; i++) {
    const t = closed ? i / rings : i / (rings - 1);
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
      for (let j = 0; j < segs; j++) { _c.set(color(tAll[i], (j / segs) * Math.PI * 2)); _c.toArray(col, (i * segs + j) * 3); }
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
// One canvas per skin. The upper part is the paint seen from above (46 x 30 kart units plus a fold that wraps down the sides);
// the strip below holds small printed parts such as the number plate.
const SKIN_FOLD = 16, SKIN_W = 512, SKIN_H = 448, SKIN_BODY = 352, SKIN_AREA = SKIN_BODY / SKIN_H;
/** Printed parts in the strip: [x, y, w, h] in canvas pixels. */
const DECALS = { plate: [4, 358, 172, 86], star: [184, 358, 86, 86], bolt: [278, 358, 86, 86], vent: [372, 358, 136, 86] };
const plates = new Map();
/** A flat printed part, 1 x 1, facing -X (towards the chase camera), top edge up. */
export function decal(name) {
  if (plates.has(name)) return plates.get(name);
  const [x, y, w, h] = DECALS[name], u0 = x / SKIN_W, u1 = (x + w) / SKIN_W, v1 = 1 - y / SKIN_H, v0 = 1 - (y + h) / SKIN_H;
  const g = new THREE.PlaneGeometry(1, 1).rotateY(-Math.PI / 2), uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  plates.set(name, g);
  return g;
}

function sparkle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.moveTo(x, y - r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.quadraticCurveTo(x, y, x, y + r);
  ctx.quadraticCurveTo(x, y, x - r, y); ctx.quadraticCurveTo(x, y, x, y - r); ctx.fill();
}
/** Five-pointed star with soft, rounded points. */
function starPath(ctx, x, y, r, inner = 0.52) {
  const pts = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * inner : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; });
  ctx.beginPath();
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  ctx.moveTo(...mid(pts[9], pts[0]));
  pts.forEach((p, i) => ctx.arcTo(...p, ...mid(p, pts[(i + 1) % 10]), r * (i % 2 ? 0.1 : 0.16)));
  ctx.closePath();
}
function paintSkin(ctx, skin, L, W) {
  const x0 = -L / 2, y0 = -W / 2, dot = (x, y, r) => { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); };
  ctx.fillStyle = skin.base;
  ctx.fillRect(x0, y0, L, W);
  ctx.fillStyle = skin.trim;
  switch (skin.pattern) {
    case 'stripes': // twin racing stripes with a pinstripe outside each
      for (const s of [-1, 1]) { ctx.fillRect(x0, s * 4.4 - 1.7, L, 3.4); ctx.fillRect(x0, s * 7.4 - 0.35, L, 0.7); }
      break;
    case 'polka':
      for (let j = -5; j <= 5; j++) for (let i = -7; i <= 7; i++) dot(i * 6.2 + (j % 2 ? 3.1 : 0), j * 5.2, 1.55);
      break;
    case 'gradient': {
      const g = ctx.createLinearGradient(x0 + 8, 0, x0 + L - 8, 0);
      g.addColorStop(0, skin.base); g.addColorStop(1, skin.trim);
      ctx.fillStyle = g; ctx.fillRect(x0, y0, L, W);
      ctx.fillStyle = 'rgba(255,244,214,0.75)'; // a low sun with cloud bands
      for (const [y, a, b] of [[-3.4, -20, 6], [0.6, -8, 22], [4.4, -26, -4], [8.6, 0, 24], [-8.2, 2, 20]]) { ctx.beginPath(); ctx.roundRect(a, y, b - a, 1.1, 0.55); ctx.fill(); }
      break;
    }
    case 'flames': // hot-rod licks running back from the nose
      for (const s of [-1, 1]) for (const [col, k] of [[skin.trim, 1], ['#ffe36e', 0.62]]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x0 + L, s * (15 - 13.5 * k)); // hood edge
        let y = 15 - 12 * k;
        [[-10, 2.6], [-2, 3.0], [-15, 3.2], [-7, 3.4]].forEach(([tip, step]) => {
          const x = tip + (1 - k) * 12;
          ctx.bezierCurveTo(16, s * y, x + 14, s * (y - 0.6), x, s * (y + 0.4));
          ctx.bezierCurveTo(x + 9, s * (y + 1.4), x + 14, s * (y + 1.8), x + 14, s * (y + step));
          y += step;
        });
        ctx.lineTo(x0, s * 15); ctx.lineTo(x0, s * W); ctx.lineTo(x0 + L, s * W); ctx.closePath(); ctx.fill();
      }
      break;
    case 'checker': {
      const c = 3.6;
      for (let i = -10; i < 10; i++) for (let j = -7; j < 7; j++) if ((i + j + 40) % 2) ctx.fillRect(i * c, j * c, c, c);
      break;
    }
    case 'galaxy': {
      for (const [x, y, rx, ry, rot, col] of [[-6, 4, 24, 7, -0.35, '255,143,214'], [8, -4, 20, 6, -0.35, '120,214,255'], [-14, -8, 13, 5, -0.35, '255,190,240']]) {
        ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(rx, ry);
        const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
        g.addColorStop(0, `rgba(${col},0.75)`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 1, 0, Math.PI * 2); ctx.fill(); ctx.restore();
      }
      ctx.fillStyle = '#ffffff';
      for (let i = 0; i < 46; i++) dot(x0 + ((i * 23.7) % L), y0 + ((i * 14.3) % W), 0.18 + (i % 3) * 0.12);
      ctx.fillStyle = skin.trim;
      for (let i = 0; i < 15; i++) sparkle(ctx, x0 + ((i * 29.7 + 4) % L), y0 + ((i * 17.3 + 6) % W), 1.3 + (i % 3) * 0.8);
      break;
    }
    case 'shine': { // honeycomb
      const r = 3.5, hex = (x, y, q) => { ctx.beginPath(); for (let k = 0; k < 6; k++) ctx.lineTo(x + Math.cos(k * Math.PI / 3) * q, y + Math.sin(k * Math.PI / 3) * q); ctx.closePath(); };
      ctx.strokeStyle = '#f0a81f'; ctx.lineWidth = 0.55;
      for (let i = -7; i <= 7; i++) for (let j = -5; j <= 5; j++) {
        const x = i * r * 1.5, y = (j + (i % 2 ? 0.5 : 0)) * r * 1.732;
        if ((i * 7 + j * 3 + 90) % 5 === 0) { ctx.fillStyle = skin.trim; hex(x, y, r * 0.86); ctx.fill(); }
        hex(x, y, r); ctx.stroke();
      }
      break;
    }
    case 'camo': // scattered leaves
      for (let j = -3; j <= 3; j++) for (let i = -4; i <= 4; i++) {
        const k = i * 5 + j * 3 + 40;
        ctx.save(); ctx.translate(i * 8 + (j % 2 ? 4 : 0), j * 7); ctx.rotate(k * 1.9); ctx.fillStyle = k % 3 ? skin.trim : '#dffbf0';
        ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.quadraticCurveTo(0, -3, 3.4, 0); ctx.quadraticCurveTo(0, 3, -3.4, 0); ctx.fill();
        ctx.strokeStyle = skin.base; ctx.lineWidth = 0.35; ctx.beginPath(); ctx.moveTo(-3.4, 0); ctx.lineTo(2, 0); ctx.stroke();
        ctx.restore();
      }
      break;
    default: // plain colour with one bold stripe and a star roundel on the hood
      ctx.fillRect(x0, -3.2, L, 6.4);
      ctx.fillStyle = skin.base; ctx.fillRect(x0, -2.3, L, 0.55); ctx.fillRect(x0, 1.75, L, 0.55);
      ctx.fillStyle = skin.trim; dot(13, 0, 5.4);
      ctx.fillStyle = skin.base; starPath(ctx, 13, 0, 4.2); ctx.fill();
  }
}
function paintDecals(ctx, skin, number) {
  const cell = (name, draw) => { const [x, y, w, h] = DECALS[name]; ctx.save(); ctx.translate(x, y); draw(w, h); ctx.restore(); };
  const line = '#4a3a5c', pale = skin.id === 'checker' ? '#ff5d73' : skin.base;
  cell('plate', (w, h) => {
    ctx.fillStyle = line; ctx.fillRect(-4, -4, w + 8, h + 8);
    ctx.fillStyle = '#fff9ea'; ctx.beginPath(); ctx.roundRect(5, 5, w - 10, h - 10, 14); ctx.fill();
    ctx.fillStyle = pale; ctx.beginPath(); ctx.roundRect(5, 5, w - 10, 15, [14, 14, 0, 0]); ctx.fill();
    ctx.fillStyle = line; ctx.font = "700 54px 'Fredoka', 'Nunito', system-ui, sans-serif"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(number, w * 0.66, h * 0.6);
    ctx.fillStyle = pale; starPath(ctx, w * 0.29, h * 0.6, 21); ctx.fill();
  });
  cell('star', (w, h) => { ctx.fillStyle = skin.trim; ctx.fillRect(-4, -4, w + 8, h + 8); ctx.fillStyle = pale; starPath(ctx, w / 2, h / 2 + 3, 36); ctx.fill(); });
  cell('bolt', (w, h) => {
    ctx.fillStyle = skin.trim; ctx.fillRect(-4, -4, w + 8, h + 8); ctx.fillStyle = pale; ctx.beginPath();
    for (const [x, y] of [[50, 6], [20, 48], [40, 48], [32, 80], [66, 36], [45, 36], [58, 6]]) ctx.lineTo(x, y);
    ctx.closePath(); ctx.fill();
  });
  cell('vent', (w, h) => { ctx.fillStyle = '#3f3150'; ctx.fillRect(-4, -4, w + 8, h + 8); ctx.fillStyle = '#7d6b99'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.roundRect(8, 9 + i * 19, w - 16, 9, 4.5); ctx.fill(); } });
}

const skinCache = new Map();
export function skinTexture(skin) {
  if (skinCache.has(skin.id)) return skinCache.get(skin.id);
  const t = canvasTexture(SKIN_W, SKIN_H, (ctx, w) => {
    const L = 46 + SKIN_FOLD, W = 30 + SKIN_FOLD, number = Math.max(0, SKINS.findIndex((s) => s.id === skin.id)) + 1;
    const draw = () => {
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, w, SKIN_BODY); ctx.clip();
      ctx.translate(w / 2, SKIN_BODY / 2); ctx.scale(w / L, SKIN_BODY / W); paintSkin(ctx, skin, L, W); ctx.restore();
      paintDecals(ctx, skin, number);
    };
    draw();
    if (document.fonts && !document.fonts.check("700 54px 'Fredoka'")) document.fonts.load("700 54px 'Fredoka'").then(() => { draw(); t.needsUpdate = true; });
  });
  skinCache.set(skin.id, t);
  return t;
}
