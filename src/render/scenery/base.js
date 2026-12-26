// Ground, road, ribbons, pads, item boxes and ambient particles.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { PAL, SIGN_FONT, tex, mulberry } from './kit.js';
import { ENV } from './shade.js';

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
  const t = tex(256, 512, (c, w, h) => {
    const r = mulberry(seed), n = parseInt(col.slice(1), 16), C = (a) => `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
    const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, C(0.95)); g.addColorStop(0.16, C(0.72)); g.addColorStop(0.55, C(0.18)); g.addColorStop(1, C(0));
    c.fillStyle = g; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 230; i++) { const u = Math.pow(r(), 1.8), x = u * w * 0.8, y = r() * h, q = (5 + r() * 15) * (1 - u * 0.6); c.fillStyle = C(0.35 + r() * 0.35); for (const dy of [-h, 0, h]) { c.beginPath(); c.ellipse(x, y + dy, q * 0.8, q * 1.5, 0, 0, 7); c.fill(); } }
  }, true);
  t.wrapS = THREE.ClampToEdgeWrapping; // or the solid inner edge shows as a line along the outer one
  return t;
}

/**
 * Road surface. Tile: full road width x 384 units. th: {road, roadLine}. look.road may give {paint(c, w, h, th, rnd)} to
 * replace the surface entirely, or {tint: other base colour, grit: 0..2 strength of the fine texture, lines: false}.
 */
export function roadTexture(th, look) {
  const o = look.road || {};
  if (o.paint) return tex(512, 768, (c, w, h) => o.paint(c, w, h, th, mulberry(9)), true);
  const base = o.tint || th.road, grit = o.grit ?? 1;
  return tex(1024, 1536, (c, w, h) => {
    const r = mulberry(9), U = w / 285; // U: pixels per world unit
    const LIGHT = '255,250,246', DARK = '58,40,86';
    c.fillStyle = base; c.fillRect(0, 0, w, h);
    // broad, soft patches of older and newer surface
    const soft = (x, y, q, col, a) => { for (const dy of [-h, 0, h]) { const g = c.createRadialGradient(x, y + dy, 0, x, y + dy, q); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - q, y + dy - q, 2 * q, 2 * q); } };
    for (let i = 0; i < 26; i++) soft(r() * w, r() * h, (34 + r() * 50) * U, i % 2 ? LIGHT : DARK, 0.055);
    // fine grain: small, close in tone, so it reads as a surface and never as specks
    for (let i = 0; i < 5200; i++) { const q = (0.16 + r() * 0.2) * U; c.fillStyle = `rgba(${i % 2 ? LIGHT : DARK},${(i % 2 ? 0.05 + r() * 0.07 : 0.025 + r() * 0.035) * grit})`; c.beginPath(); c.ellipse(r() * w, r() * h, q, q * 1.7, 0, 0, 7); c.fill(); }
    // two polished driving lanes, each with a pair of faint rubber lines
    for (const x of [0.27, 0.73]) {
      const g = c.createLinearGradient((x - 0.16) * w, 0, (x + 0.16) * w, 0); g.addColorStop(0, `rgba(${LIGHT},0)`); g.addColorStop(0.5, `rgba(${LIGHT},0.12)`); g.addColorStop(1, `rgba(${LIGHT},0)`);
      c.fillStyle = g; c.fillRect((x - 0.16) * w, 0, 0.32 * w, h);
      for (const e of [-0.045, 0.045]) { const X = (x + e) * w, q = 5 * U, k = c.createLinearGradient(X - q, 0, X + q, 0); k.addColorStop(0, `rgba(${DARK},0)`); k.addColorStop(0.5, `rgba(${DARK},0.045)`); k.addColorStop(1, `rgba(${DARK},0)`); c.fillStyle = k; c.fillRect(X - q, 0, 2 * q, h); }
    }
    // gutters: the road darkens softly towards both kerbs
    for (const s of [0, 1]) { const q = 22 * U, g = c.createLinearGradient(s ? w : 0, 0, s ? w - q : q, 0); g.addColorStop(0, `rgba(${DARK},0.24)`); g.addColorStop(1, `rgba(${DARK},0)`); c.fillStyle = g; c.fillRect(s ? w - q : 0, 0, q, h); }
    if (o.lines === false) return;
    // painted markings: solid edge lines, rounded centre dashes
    c.fillStyle = th.roadLine;
    c.globalAlpha = 0.88; for (const y of [0.1, 0.6]) { c.beginPath(); c.roundRect(w / 2 - 3.2 * U, y * h, 6.4 * U, h * 0.24, 3.2 * U); c.fill(); }
    c.globalAlpha = 0.92; c.fillRect(11 * U, 0, 5.6 * U, h); c.fillRect(w - 16.6 * U, 0, 5.6 * U, h);
    c.globalAlpha = 1;
  }, true);
}
/** Kerb stones: painted blocks 26 units long, lit on the leading edge, with a thin joint between them. */
export function curbTexture(th) {
  return tex(64, 512, (c, w, h) => {
    const n = 4, s = h / n;
    c.fillStyle = new THREE.Color(th.curbA).lerp(new THREE.Color('#4a3a66'), 0.55).getStyle(); c.fillRect(0, 0, w, h);
    for (let k = 0; k < n; k++) {
      const y = k * s; c.fillStyle = k % 2 ? th.curbB : th.curbA; c.beginPath(); c.roundRect(-10, y + 1.5, w + 20, s - 3, 8); c.fill();
      const g = c.createLinearGradient(0, y, 0, y + s); g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.16, 'rgba(255,255,255,0)'); g.addColorStop(0.84, 'rgba(60,40,90,0)'); g.addColorStop(1, 'rgba(60,40,90,0.14)');
      c.fillStyle = g; c.fillRect(0, y + 1.5, w, s - 3);
    }
    const e = c.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(60,40,90,0.26)'); e.addColorStop(0.2, 'rgba(60,40,90,0)'); c.fillStyle = e; c.fillRect(0, 0, w, h); // foot of the kerb on the road side
  }, true);
}

// ------------------------------------------------------------------ ribbons
/**
 * profile: [{l: lateral offset, y, u, c, w}] ordered so (next - this) x forward points up for the top surface.
 * w(j) may add a sideways wander at sample j; lift(j) scales every height at sample j.
 */
/** Inside a tight bend an edge line runs backwards and loops over itself: gathers each loop [x, z, tangent angle] into the point where it crosses, for a clean corner. */
function unfold(L) {
  const n = L.length, D = (j) => (L[j + 1][0] - L[j][0]) * Math.cos(L[j][2]) + (L[j + 1][1] - L[j][1]) * Math.sin(L[j][2]);
  const cross = (p, q, r, s) => {
    const ax = q[0] - p[0], az = q[1] - p[1], bx = s[0] - r[0], bz = s[1] - r[1], d = ax * bz - az * bx; if (Math.abs(d) < 1e-6) return null;
    const t = ((r[0] - p[0]) * bz - (r[1] - p[1]) * bx) / d, u = ((r[0] - p[0]) * az - (r[1] - p[1]) * ax) / d;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [p[0] + ax * t, p[1] + az * t] : null;
  };
  for (let s = 0; s < n - 1; s++) {
    if (D(s) >= 0) continue;
    let e = s; while (e < n - 2 && D(e + 1) < 0) e++;
    let hit = null;
    for (let w = 2; w < 160 && !hit; w++) for (let i = Math.max(0, s - w); i < s && !hit; i++) { const k = e + w - (s - i); if (k > e && k < n - 1) { const x = cross(L[i], L[i + 1], L[k], L[k + 1]); if (x) hit = [i + 1, k, x]; } }
    if (hit) for (let j = hit[0]; j <= hit[1]; j++) { L[j][0] = hit[2][0]; L[j][1] = hit[2][1]; }
    s = hit ? hit[1] : e;
  }
  return L;
}
export function ribbonGeo(ctx, ranges, prof, { vLen = 64, colors = false, lift = null } = {}) {
  const pos = [], uv = [], col = [], idx = [];
  const C = new THREE.Color();
  const sp = ctx.track.length / ctx.N;
  const K = prof.length;
  for (const [a, b] of ranges) {
    if (b <= a) continue;
    const base = pos.length / 3;
    const lines = prof.map((p) => { const L = []; for (let j = a; j <= b; j++) { const f = ctx.frame(j, p.w ? p.l + p.w(j) : p.l); L.push([f.x, f.z, f.a]); } return unfold(L); });
    for (let j = a; j <= b; j++) {
      for (let k = 0; k < K; k++) {
        const p = prof[k], q = lines[k][j - a];
        pos.push(q[0], lift ? p.y * lift(j) : p.y, q[1]);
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
/** Halves every edge longer than max. On triangles as wide as the whole course the depth goes wrong and the ground flickers through the road. */
function split(g, max) {
  const P = g.attributes.position, pos = Array.from(P.array), idx = [], mid = new Map(), D = (a, b) => Math.hypot(pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1]);
  const half = (a, b) => { const k = a < b ? a * 1e6 + b : b * 1e6 + a; if (!mid.has(k)) { mid.set(k, pos.length / 3); for (let j = 0; j < 3; j++) pos.push((pos[a * 3 + j] + pos[b * 3 + j]) / 2); } return mid.get(k); };
  const cut = (a, b, c) => {
    const ab = D(a, b), bc = D(b, c), ca = D(c, a), L = Math.max(ab, bc, ca);
    if (L <= max) idx.push(a, b, c);
    else if (L === ab) { const m = half(a, b); cut(a, m, c); cut(m, b, c); } else if (L === bc) { const m = half(b, c); cut(a, b, m); cut(a, m, c); } else { const m = half(c, a); cut(a, b, m); cut(m, b, c); }
  };
  for (let i = 0; i < g.index.count; i += 3) cut(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2));
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); out.setIndex(idx);
  return out;
}
export function flatPlane(size, cx, cz, holes, material) {
  const shape = new THREE.Shape(), h = size / 2; // shape y = -z
  shape.moveTo(cx - h, -(cz - h)); shape.lineTo(cx + h, -(cz - h)); shape.lineTo(cx + h, -(cz + h)); shape.lineTo(cx - h, -(cz + h)); shape.closePath();
  for (const poly of holes) { const p = new THREE.Path(); poly.forEach(([x, z], i) => (i ? p.lineTo(x, -z) : p.moveTo(x, -z))); p.closePath(); shape.holes.push(p); }
  const g = split(new THREE.ShapeGeometry(shape), 1200); g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, material); m.receiveShadow = true;
  return m;
}

// ------------------------------------------------------------------ boost pads, item boxes
const fogged = (uniforms) => { const u = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, uniforms]); u.uTime = ENV.uTime; return u; };

/** Glowing arrow pads. One mesh for all of them; the arrows run forward in the shader. */
export function boostPads(track) {
  const pos = [], loc = [], half = [], idx = [], glow = 12;
  for (const p of track.boostPads) {
    const hx = 38, hy = (track.def.width * (p.w ?? 0.42)) / 2 + 3, base = pos.length / 3, cs = Math.cos(p.angle), sn = Math.sin(p.angle);
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const x = i * (hx + glow), y = j * (hy + glow);
      pos.push(p.x + cs * x - sn * y, 1 + (p.z || 0), p.y + sn * x + cs * y); loc.push(x, y); half.push(hx, hy);
    }
    idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
  }
  const g = new THREE.BufferGeometry(); g.setIndex(idx);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('loc', new THREE.Float32BufferAttribute(loc, 2)); g.setAttribute('hsize', new THREE.Float32BufferAttribute(half, 2));
  const mat = new THREE.ShaderMaterial({
    uniforms: fogged({}), fog: true, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 loc, hsize; varying vec2 vP, vH;
      #include <fog_pars_vertex>
      void main() { vP = loc; vH = hsize; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; varying vec2 vP, vH;
      #include <common>
      #include <fog_pars_fragment>
      float line( float d, float w ) { return 1.0 - smoothstep( 0.0, w, d ); }
      void main() {
        vec2 q = abs( vP ) - vH + 9.0; float d = length( max( q, 0.0 ) ) + min( max( q.x, q.y ), 0.0 ) - 9.0, w = max( fwidth( vP.x ) + fwidth( vP.y ), 0.4 ) * 0.7;
        float run = ( vP.x + abs( vP.y ) * 0.62 ) / 27.0 - uTime * 1.9, f = fract( run ), aw = w / 27.0;
        // arrow: a hot leading edge with a fading tail behind it
        float arrow = smoothstep( 0.34, 0.34 + aw * 1.5, f ) * ( 1.0 - smoothstep( 1.0 - aw * 1.5, 1.0, f ) );
        vec3 floorc = mix( vec3( 0.86, 0.20, 0.08 ), vec3( 1.0, 0.42, 0.07 ), smoothstep( -1.0, 1.0, vP.x / vH.x ) );
        vec3 c = mix( floorc, mix( vec3( 1.0, 0.56, 0.08 ), vec3( 1.0, 0.95, 0.52 ), smoothstep( 0.34, 0.95, f ) ), arrow );
        c *= 1.0 - 0.35 * line( -d - 5.0, 7.0 );                       // sunk below its frame
        c = mix( c, mix( vec3( 1.0, 0.72, 0.22 ), vec3( 1.0, 0.97, 0.84 ), smoothstep( -1.0, 0.6, vP.x / vH.x ) ), smoothstep( -5.0 - w, -5.0, d ) );
        float solid = line( d, w ), halo = ( 1.0 - solid ) * pow( clamp( 1.0 - d / 12.0, 0.0, 1.0 ), 2.0 ) * ( 0.42 + 0.14 * sin( uTime * 6.0 ) );
        gl_FragColor = vec4( mix( vec3( 1.0, 0.62, 0.16 ), c, solid ), max( solid, halo ) );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const group = new THREE.Group();
  if (idx.length) group.add(new THREE.Mesh(g, mat));
  return { group, update() {} };
}

/** Item boxes: a rounded glass cube with a rainbow sheen and a big "?" floating inside. They burst when grabbed and pop back in. */
export function itemBoxes(track) {
  // All boxes are drawn together: one instanced mesh each for the glass, the marks and the shadows.
  const glass = new THREE.ShaderMaterial({
    uniforms: fogged({}), fog: true, transparent: true, depthWrite: false,
    vertexShader: `varying vec3 vN, vV, vL; varying float vSeed;
      #include <fog_pars_vertex>
      void main() { mat4 at = modelMatrix * instanceMatrix; vL = position / 12.0; vec4 w = at * vec4( position, 1.0 ); vN = mat3( at ) * normal; vV = cameraPosition - w.xyz; vSeed = ( at[3].x + at[3].z ) * 0.0016;
        vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float uTime; varying vec3 vN, vV, vL; varying float vSeed;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec3 n = normalize( vN ), v = normalize( vV ); float fr = 1.0 - saturate( dot( n, v ) );
        float hue = vSeed + uTime * 0.16 + dot( n, vec3( 0.22, 0.34, 0.16 ) ) + fr * 0.35 + vL.y * 0.12;
        vec3 rain = 0.5 + 0.5 * cos( 6.2832 * ( hue + vec3( 0.0, 0.33, 0.67 ) ) );
        vec3 c = mix( rain, vec3( 1.0 ), 0.12 );
        // the rounded rims catch the light
        vec3 a = abs( vL ); float mid = a.x + a.y + a.z - max( a.x, max( a.y, a.z ) ) - min( a.x, min( a.y, a.z ) );
        float rim = smoothstep( 0.72, 0.90, mid );
        c = mix( c, mix( rain, vec3( 1.0 ), 0.62 ), rim );
        float shine = 0.8 * smoothstep( 0.955, 0.995, dot( n, normalize( v + normalize( vec3( -0.55, 0.75, 0.35 ) ) ) ) );
        float streak = smoothstep( 0.05, 0.0, abs( fract( ( vL.x + vL.y + vL.z ) * 0.42 + 0.2 ) - 0.5 ) - 0.07 ) * ( 1.0 - rim ) * 0.35;
        c = mix( c, vec3( 1.0 ), max( shine, streak ) );
        gl_FragColor = vec4( c, clamp( mix( 0.34, 0.80, smoothstep( 0.1, 0.8, fr ) ) + rim * 0.5 + shine + streak * 0.4, 0.0, 1.0 ) );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  const q = tex(256, 256, (c, w, h) => {
    c.font = `700 220px ${SIGN_FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    c.lineWidth = 44; c.strokeStyle = PAL.plum; c.strokeText('?', w / 2, h / 2 + 20);
    const g = c.createLinearGradient(0, 40, 0, h - 40); g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, '#fff3c4'); g.addColorStop(1, '#ffc93c');
    c.fillStyle = g; c.fillText('?', w / 2, h / 2 + 12);
  }, false, { text: true });
  const soft = tex(64, 64, (c, w, h) => { const g = c.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2); g.addColorStop(0, 'rgba(74,45,92,0.42)'); g.addColorStop(0.5, 'rgba(74,45,92,0.3)'); g.addColorStop(1, 'rgba(74,45,92,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  const group = new THREE.Group(), rnd = mulberry(77);
  const shellGeo = new RoundedBoxGeometry(24, 24, 24, 2, 4.6);
  const shardGeo = new THREE.TetrahedronGeometry(4.2), flashGeo = new THREE.RingGeometry(0.75, 1, 32);
  const shadowGeo = new THREE.PlaneGeometry(30, 30).rotateX(-Math.PI / 2);
  const markMat = new THREE.MeshBasicMaterial({ map: q, transparent: true, depthWrite: false });
  markMat.onBeforeCompile = (sh) => { // always turned to the camera, like a sprite
    sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = viewMatrix * modelMatrix * instanceMatrix * vec4( 0.0, 0.0, 0.0, 1.0 );
      mvPosition.xy += transformed.xy * length( instanceMatrix[0].xyz );
      gl_Position = projectionMatrix * mvPosition;`);
  };
  markMat.customProgramCacheKey = () => 'dc:mark';
  const shadowMat = new THREE.MeshBasicMaterial({ map: soft, transparent: true, depthWrite: false });
  const HUES = ['#ff8fc7', '#ffb38a', '#ffe36e', '#8fdc4a', '#8fd3ff', '#b9a2ff'];
  const boxes = track.itemBoxes.map((b) => {
    const root = new THREE.Group();
    root.position.set(b.x, 18, b.y);
    const shell = new THREE.Object3D(), shadow = new THREE.Object3D(); // only their places count
    root.add(shell);
    shadow.position.set(b.x, 1.2, b.y);
    return { root, shell, shadow, was: true, pop: 1, shards: null, flash: null, burst: 0, d: 0 };
  });
  const all = (geo, mat, order) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, boxes.length)); m.count = 0; m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(m); return m; };
  // fixed order: shadows, then glass (after the karts' own shadows), then the marks so they always read
  const shades = all(shadowGeo, shadowMat, 0.5), shells = all(shellGeo, glass, 1.5), marks = all(new THREE.PlaneGeometry(20, 20), markMat, 2);
  const shown = [], eye = new THREE.Vector3(), fore = new THREE.Vector3(), farFirst = (a, b) => b.d - a.d;
  const addShards = (bx) => {
    bx.shards = HUES.concat(HUES).map((c) => {
      const m = new THREE.Mesh(shardGeo, new THREE.MeshBasicMaterial({ color: c, transparent: true }));
      m.visible = false; group.add(m); return { m, v: new THREE.Vector3(), r: new THREE.Vector3() };
    });
    bx.flash = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    bx.flash.visible = false; group.add(bx.flash);
  };
  if (boxes.length) addShards(boxes[0]); // one set from the start, so its shader is ready before the race
  const shatter = (bx) => {
    if (!bx.shards) addShards(bx);
    const p = bx.root.position;
    bx.shards.forEach((s, i) => {
      const a = (i / bx.shards.length) * Math.PI * 2 + rnd() * 0.4;
      s.m.position.copy(p); s.m.visible = true;
      s.v.set(Math.cos(a) * (90 + rnd() * 80), 120 + rnd() * 110, Math.sin(a) * (90 + rnd() * 80));
      s.r.set(rnd() * 14 - 7, rnd() * 14 - 7, rnd() * 14 - 7);
    });
    bx.flash.position.copy(p); bx.flash.visible = true;
    bx.burst = 0.6;
  };
  const elastic = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -9 * t) * Math.cos(t * Math.PI * 3.2));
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
        bx.pop = Math.min(1, bx.pop + dt / 0.3);
        const s = active ? Math.max(0.001, elastic(bx.pop)) : 0.001;
        bx.root.visible = active;
        bx.root.scale.setScalar(s);
        bx.root.position.y = 18 + Math.sin(time * 3 + i) * 2.5;
        bx.shell.rotation.set(0.42 + Math.sin(time * 0.9 + i) * 0.16, time * 1.3 + i * 0.7, 0);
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
    /** Fill in the boxes this camera can see, far to near so the glass blends right. */
    place(camera) {
      camera.updateMatrixWorld(); eye.setFromMatrixPosition(camera.matrixWorld); camera.getWorldDirection(fore);
      shown.length = 0;
      for (const bx of boxes) {
        if (!bx.root.visible) continue;
        const p = bx.root.position, x = p.x - eye.x, y = p.y - eye.y, z = p.z - eye.z;
        bx.d = x * x + y * y + z * z;
        if (x * fore.x + y * fore.y + z * fore.z > -40 && bx.d < 25e6) shown.push(bx);
      }
      shown.sort(farFirst);
      shown.forEach((bx, i) => {
        bx.root.updateMatrixWorld(true); bx.shadow.updateMatrixWorld(true);
        shells.setMatrixAt(i, bx.shell.matrixWorld); marks.setMatrixAt(i, bx.root.matrixWorld); shades.setMatrixAt(i, bx.shadow.matrixWorld);
      });
      for (const m of [shells, marks, shades]) {
        m.count = shown.length; m.visible = shown.length > 0;
        m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, shown.length * 16); m.instanceMatrix.needsUpdate = m.visible;
      }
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
        gl_PointSize = min(${size.toFixed(1)} * (0.6 + seed) * 420.0 / max(1.0, -mv.z), 11.0);
        a = clamp(1.0 - (-mv.z - 1200.0)/1200.0, 0.0, 1.0) * smoothstep(60.0, 190.0, -mv.z) * smoothstep(0.0, 40.0, p.y) * (1.0 - smoothstep(${(H - 80).toFixed(1)}, ${H.toFixed(1)}, p.y)); k = seed; }`,
    fragmentShader: `uniform vec3 c1; uniform vec3 c2; varying float a; varying float k;
      void main(){ vec2 q = gl_PointCoord - 0.5; float d = length(q); if (d > 0.5) discard;
        gl_FragColor = vec4(mix(c1, c2, step(0.5, k)), a * smoothstep(0.5, 0.2, d) * 0.9); }`,
  });
  const pts = new THREE.Points(g, mat);
  pts.frustumCulled = false;
  return { mesh: pts, update(t) { mat.uniforms.time.value = t; } };
}
