// Cloudtop Gardens: a garden kingdom on islands above the clouds, at golden hour.
// The lap: royal garden (start) -> glide towards the temple isle -> marble colonnade and pavilion -> greenhouse and lavender
// -> castle lookout -> giant flower glade -> airship harbour -> glide past the rope bridges -> spring terraces -> blossom lane.
import * as THREE from 'three';
import { LEAF, tex, paint, proto, swarm, mulberry, mainMat } from '../kit.js';
import { roundTree, birds } from '../props.js';
import { leafCell } from '../foliage.js';
import { byDistance } from './lagoon.js';
import { ENV, waterMaterial } from '../shade.js';
import { groundDef } from '../base.js';
import { SUN_DIR } from '../atmosphere.js';

const TAU = Math.PI * 2;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// colours: [shade or foot, light or top]
const MARBLE = ['#f0e0e4', '#fffaf0'], STONE = ['#ab9fdc', '#dcd4f6'], STONE_D = ['#9a8dd2', '#c6bbee'], GOLD = ['#efb14c', '#ffe48e'], ROOF = ['#7f8fea', '#b6c6ff'];
const GREEN = ['#5cb48f', '#b6e99e'], CLIP = ['#52b08a', '#a4e39a'], CYPRESS = ['#469a86', '#92d8a0'], PINK = ['#f3a0c2', '#ffe6ec'], CREAM = ['#fbd2b4', '#fff7e6'], LILAC = ['#ab96ec', '#e6daff'], LAV = ['#b49cf2', '#dccdff'], WOOD = ['#a9785c', '#d9a982'];
const SEA = -390; // floor of the cloud sea

export const look = {
  cliff: ['#98d47c', '#ffe9d6', '#ecc9cf', '#c3addf'], // island sides: turf, sunlit rock, rock, foot
  theme: { curbA: '#8a6bdc', curbB: '#fff7ea' },
  trim: { a: '#8a6bdc', b: '#fff7ea', c: '#ffc04d', post: '#fff7ea', ink: '#4d3b7a' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffd3e0', tint2: '#fff6e0', n: 900, size: 5, fall: 12, sway: 36 }, // petals in the air
  sky: { top: '#7f9bf2', mid: '#efb2d6', bot: '#ffe6c8', glow: '#fff0b8', wisps: 0.7, wisp: '#fff1ea' },
  fog: ['#fbdfd6', 1500, 6400], hemi: ['#fff2f4', '#c9b2e4', 1.25], sunCol: '#ffebc8', sunK: 2.15, shade: '#8d80d2', rim: '#ffe9c4', rimK: 0.26,
  ground: { a: '#93d79a', b: '#aee4a2', c: '#7ccb9c', detail: 'grass', tile: 260, k: 0.38 },
  verge: '#e6f0c0',
  water: { deep: '#5fb2ea', light: '#c9f1ff', foam: '#ffffff' },
  pit: { top: '#98d47c', mid: '#c9a88a', low: '#a08cc8' },
  bank: '#98d47c', bankTop: '#efe0c4',
  clouds: { n: 16, lit: '#fff6ea', under: '#ecc0d8', y: [0.05, 0.42], size: 1.15 },
  cloudSea: { lit: '#fff6e8', under: '#eabfdc', deep: '#bd9fe0', gold: '#ffe3a6' },
  horizon: [{ R: 5200, height: 1500, y0: -560, seed: 4, paint: paintHorizon }],
  terrain: null,
};

// ------------------------------------------------------------------ backdrop: cloud towers on the horizon
/** One round billow: lit from the upper right, shaded only on its lower left, so stacked billows read as soft puffs. cols: [lit, mid, low] */
function billow(c, x, y, q, cols) {
  const g = c.createRadialGradient(x + q * 0.55, y - q * 0.8, q * 0.75, x + q * 0.3, y - q * 0.45, q * 1.62);
  g.addColorStop(0, cols[0]); g.addColorStop(0.5, cols[1]); g.addColorStop(1, cols[2]); c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill();
}
/** Circles [x, y (up), radius] of a cumulus: a broad foot, piled billows, a lumpy crown. Back to front. */
function cumulusShape(r, wide, tall) {
  const L = [], rows = 6, lean = (r() - 0.5) * 0.5;
  for (let j = 0; j < rows; j++) { const v = 1 - j / (rows - 1), w = wide * Math.sqrt(1 - v * v * 0.93), q0 = tall * (0.17 + 0.13 * (1 - v)), n = Math.max(1, Math.round((w * 1.5) / q0)); for (let k = 0; k <= n; k++) { const u = (k / n) * 2 - 1, q = q0 * (0.72 + r() * 0.62) * (1 - 0.35 * u * u); L.push([u * w + lean * v * wide + (r() - 0.5) * q0 * 0.8, v * tall * 0.8 * (1 - 0.35 * u * u) + (r() - 0.5) * q0 * 0.6 + q * 0.4, q]); } }
  return L.sort((a, b) => b[1] - a[1]);
}
/** Two ranks of tall sunlit cumulus. */
function paintHorizon(c, w, h, r) {
  const W = TAU * 5200, kx = w / W, ky = h / 1500, at = (x, y, fn) => { for (const d of [-w, 0, w]) { c.save(); c.translate(x * kx + d, h - (y + 560) * ky); c.scale(kx, ky); fn(); c.restore(); } }; // units, y up from the road level
  const bank = (n, tall, cols, foot) => {
    for (let k = 0; k < n; k++) { const big = [1, 0.62, 0.8, 0.5, 0.9, 0.7][k % 6], S = cumulusShape(r, (430 + r() * 330) * big ** 0.5, tall * big); at(((k + r() * 0.6) / n) * W, 0, () => { for (const [x, y, q] of S) billow(c, x, 60 - y, q, cols); }); }
    c.globalCompositeOperation = 'source-atop'; const g = c.createLinearGradient(0, h - (tall * 0.42 + 560) * ky, 0, h - 540 * ky); g.addColorStop(0, foot + '00'); g.addColorStop(1, foot); c.fillStyle = g; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'source-over';
  };
  bank(15, 560, ['#fff1dc', '#fddfd2', '#f3c3d4'], '#fbdfd6');
  bank(13, 300, ['#fffaee', '#ffead8', '#f6cbd6'], '#fbdfd6');
}

// ------------------------------------------------------------------ the cloud sea
/** Tileable picture of packed round billows. RG = slope, B = height, A = openness (dark in the creases). */
let _billow;
function billowTexture() {
  if (_billow) return _billow;
  const S = 256, H = new Float32Array(S * S), r = mulberry(77), w = (a) => ((a % S) + S) % S;
  const dome = (x, y, q, lift) => { for (let j = Math.floor(-q); j <= q; j++) for (let i = Math.floor(-q); i <= q; i++) { const d = 1 - (i * i + j * j) / (q * q); if (d <= 0) continue; const o = w(Math.round(y) + j) * S + w(Math.round(x) + i), v = lift + Math.sqrt(d) * q; if (v > H[o]) H[o] = v; } };
  for (let k = 0; k < 46; k++) dome(r() * S, r() * S, 20 + r() * 24, 0);
  for (let k = 0; k < 150; k++) { const x = r() * S, y = r() * S; dome(x, y, 7 + r() * 9, H[w(Math.round(y)) * S + w(Math.round(x))] * 0.78); }
  const blur = (A, q) => { let B = A; for (const [dx, dy] of [[1, 0], [0, 1]]) { const C = new Float32Array(S * S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0; for (let k = -q; k <= q; k++) s += B[w(y + k * dy) * S + w(x + k * dx)]; C[y * S + x] = s / (2 * q + 1); } B = C; } return B; };
  const F = blur(H, 1), G = blur(H, 7), d = new Uint8Array(S * S * 4), b8 = (v) => Math.max(0, Math.min(255, v * 255));
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = y * S + x;
    d[o * 4] = b8(0.5 + (F[y * S + w(x - 1)] - F[y * S + w(x + 1)]) * 0.16); d[o * 4 + 1] = b8(0.5 + (F[w(y - 1) * S + x] - F[w(y + 1) * S + x]) * 0.16);
    d[o * 4 + 2] = b8(F[o] / 58); d[o * 4 + 3] = b8(0.62 + (F[o] - G[o]) * 0.055);
  }
  const t = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return (_billow = t);
}

/** Billowing cloud sea under the islands: real humps for the silhouette, painted billows for the detail, slowly drifting. */
export function floor(ctx, look, anim, { size, cx, cz }) {
  const C = look.cloudSea, grp = new THREE.Group(), n = 102, tiles = 3, R = size / 2, col = (c) => ({ value: new THREE.Color(c) });
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { lit: col(C.lit), under: col(C.under), deep: col(C.deep), gold: col(C.gold), sun: { value: SUN_DIR.clone() }, map: { value: null } }]);
  uniforms.map.value = billowTexture(); uniforms.uTime = ENV.uTime;
  const mat = new THREE.ShaderMaterial({
    uniforms, fog: true,
    vertexShader: `uniform sampler2D map; uniform float uTime; attribute float shade, calm; varying vec2 vP; varying float vS; varying vec3 vV;
      #include <fog_pars_vertex>
      void main() {
        vec4 w = modelMatrix * vec4( position, 1.0 ); vP = w.xz + vec2( uTime * 5.0, uTime * 3.0 ); vS = shade;
        w.y += mix( texture2D( map, vP / 3600.0 ).b * 235.0 + texture2D( map, vP.yx / 1500.0 ).b * 60.0, 120.0, calm );
        vV = w.xyz - cameraPosition; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 lit, under, deep, gold, sun; varying vec2 vP; varying float vS; varying vec3 vV;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec4 a = texture2D( map, vP / 3600.0 ), b = texture2D( map, vP.yx / 1500.0 ), e = texture2D( map, vP / 610.0 + 0.3 );
        float near = 1.0 - smoothstep( 500.0, 2600.0, length( vV ) ); // small billows only close by: the distance stays calm
        vec2 s = ( a.rg - 0.5 ) * 1.7 + ( b.gr - 0.5 ) * ( 0.35 + 0.75 * near ) + ( e.rg - 0.5 ) * 1.05 * near;
        float close = 1.0 - smoothstep( 350.0, 1100.0, length( vV ) ); vec4 p = texture2D( map, vP.yx / 330.0 + 0.17 ); // finer puffs right under the gliders
        s += ( p.gr - 0.5 ) * 1.5 * close;
        vec3 nn = normalize( vec3( s.x, 0.72, s.y ) );
        float l = dot( nn, sun ), k = 0.62 * smoothstep( mix( -0.15, 0.12, close ), mix( 0.62, 0.52, close ), l ) + 0.38 * smoothstep( mix( 0.55, 0.70, close ), mix( 0.95, 0.90, close ), l );
        float open = a.a * 0.5 + mix( 0.62, b.a, 0.4 + 0.6 * near ) * 0.33 + mix( 0.62, e.a, near ) * 0.17;
        k *= 0.35 + 0.65 * smoothstep( 0.20, 0.64, open ); k *= 1.0 - 0.72 * vS;
        vec3 c = mix( under, lit, k );
        c = mix( deep, c, smoothstep( 0.30, 0.78, open + a.b * 0.40 ) * ( 1.0 - 0.45 * vS ) );
        float toward = max( dot( normalize( vV.xz ), normalize( sun.xz ) ), 0.0 );
        c = mix( c, gold, toward * toward * k * 0.35 );
        gl_FragColor = vec4( c, 1.0 );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  // finer mesh near the course, coarse out in the haze; tiles let the camera skip what it cannot see
  const X = (i) => { const u = (i / n) * 2 - 1; return (0.36 * u + 0.64 * u * Math.abs(u) * Math.abs(u)) * R; }, m = n / tiles;
  const line = ctx.glide.flatMap((g) => Array.from({ length: Math.ceil((g.to - g.from) / 6) }, (_, k) => { const f = ctx.frame(g.from + k * 6, 0); return [f.x, f.z]; }));
  for (let tj = 0; tj < tiles; tj++) for (let ti = 0; ti < tiles; ti++) {
    const pos = [], sh = [], calm = [], idx = [];
    for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) {
      const x = cx + X(ti * m + i), z = cz + X(tj * m + j); pos.push(x, SEA, z);
      const q = ctx.dist(x - 130, z + 100) > 800 ? { i: -1 } : ctx.near(x - 130, z + 100); sh.push(q.i >= 0 && !ctx.inZone(q.i, 'glide') ? 1 - ss(260, 620, q.d) : 0); // the islands' shadow
      calm.push(0.72 * (1 - ss(250, 900, Math.min(...line.map(([lx, lz]) => Math.hypot(lx - x, lz - z)))))); // low hills along the flight line, so none cuts across the view
      if (i < m && j < m) { const a = j * (m + 1) + i, b = a + m + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('shade', new THREE.Float32BufferAttribute(sh, 1)); g.setAttribute('calm', new THREE.Float32BufferAttribute(calm, 1)); g.setIndex(idx);
    g.computeBoundingSphere(); g.boundingSphere.radius += 260; grp.add(new THREE.Mesh(g, mat));
  }
  return grp;
}

/** 2 x 2 cumulus pictures. Red = how sunlit, alpha = shape; the foot melts away. */
let _cumulus;
function cumulusTexture() {
  if (_cumulus) return _cumulus;
  const t = tex(1024, 512, (c) => {
    const r = mulberry(404);
    for (let k = 0; k < 4; k++) { const ox = (k % 2) * 512, oy = (k >> 1) * 256; c.save(); c.beginPath(); c.rect(ox + 2, oy + 2, 508, 252); c.clip(); for (const [x, y, q] of cumulusShape(r, [150, 118, 172, 96][k], [150, 168, 108, 128][k])) billow(c, ox + 256 + x, oy + 206 - y, q, ['rgb(255,0,0)', 'rgb(214,0,0)', 'rgb(84,0,0)']); c.restore(); c.save(); c.globalCompositeOperation = 'destination-out'; const g = c.createLinearGradient(0, oy + 168, 0, oy + 226); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(ox, oy + 168, 512, 88); c.restore(); }
  });
  t.colorSpace = THREE.NoColorSpace; return (_cumulus = t);
}
/** Painted cumulus standing in the cloud sea. L: [{x, y (foot), z, w}]. One draw call, sorted far to near. */
function cumulus(look, L) {
  const pos = [], cor = [], uv = [], C = look.cloudSea, r = mulberry(31), n = L.length;
  for (const q of L) { const k = (r() * 4) | 0, f = r() < 0.5 ? -1 : 1, u0 = (k % 2) * 0.5, v0 = k < 2 ? 0.5 : 0; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(q.x, q.y, q.z); cor.push((i * f * q.w) / 2, j * q.w * 0.5); uv.push(u0 + (i + 1) * 0.25, v0 + j * 0.5); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('corner', new THREE.Float32BufferAttribute(cor, 2)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const order = L.map((_, i) => i), I = new THREE.Uint16BufferAttribute(new Uint16Array(n * 6), 1); g.setIndex(I);
  const sort = (p) => { order.sort((a, b) => (L[b].x - p.x) ** 2 + (L[b].z - p.z) ** 2 - (L[a].x - p.x) ** 2 - (L[a].z - p.z) ** 2); order.forEach((o, k) => [0, 1, 2, 0, 2, 3].forEach((v, j) => { I.array[k * 6 + j] = o * 4 + v; })); I.needsUpdate = true; };
  sort({ x: 0, z: 0 });
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { lit: { value: new THREE.Color(C.lit) }, under: { value: new THREE.Color(C.under) }, map: { value: null } }]);
  uniforms.map.value = cumulusTexture(); uniforms.uTime = ENV.uTime;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,
    vertexShader: `attribute vec2 corner; uniform float uTime; varying vec2 vUv; varying float vD;
      #include <fog_pars_vertex>
      void main() { vUv = uv; vec3 w = position; w.x += sin( uTime * 0.05 + position.z ) * 22.0; w.y += sin( uTime * 0.21 + position.x ) * 5.0 + corner.y;
        vec4 mvPosition = viewMatrix * vec4( w, 1.0 ); mvPosition.x += corner.x; vD = -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D map; uniform vec3 lit, under; varying vec2 vUv; varying float vD;
      #include <common>
      #include <fog_pars_fragment>
      void main() { vec4 t = texture2D( map, vUv ); vec3 c = mix( under, lit, smoothstep( 0.32, 1.0, t.r ) ); gl_FragColor = vec4( c, t.a * smoothstep( 120.0, 420.0, vD ) );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = 3; const last = new THREE.Vector3(1e9, 0, 0);
  m.onBeforeRender = (_r, _s, cam) => { if (cam.position.distanceToSquared(last) > 6400) { last.copy(cam.position); sort(last); } };
  return m;
}

// ------------------------------------------------------------------ floating islands
/** Rounded floating islands: a grassy cap and a tapering rock belly. L: [{x, y, z, R, d (depth / R), flat}] */
function isles(L, land) {
  const rock = { p: [], c: [], i: [] }, cap = { p: [], c: [], i: [] }, col = new THREE.Color(), seg = 32;
  const BELLY = [[1.0, 0, '#98e28e'], [1.03, 0.035, '#98e28e'], [1.0, 0.09, '#f0d6b0'], [0.93, 0.24, '#e2bf9c'], [0.80, 0.40, '#cfa6a4'], [0.70, 0.52, '#c3a0b8'], [0.48, 0.74, '#b99ac6'], [0.25, 0.93, '#a88ccc'], [0.0, 1.06, '#9a80c8']];
  L.forEach((q, k) => {
    const wob = (a) => 1 + 0.07 * Math.sin(a * 3 + k * 2.1) + 0.045 * Math.sin(a * 5 + k * 4.7), D = q.R * (q.d || 1.05), dome = q.flat ? 0 : q.R * 0.05;
    const ring = (T, f, y, hex, rough) => { col.set(hex); for (let j = 0; j < seg; j++) { const a = (j / seg) * TAU, s = q.R * f * wob(a) * (1 + rough * Math.sin(a * 4 + k * 3 + f * 7) + rough * 0.7 * Math.sin(a * 7 + f * 11)); T.p.push(q.x + Math.cos(a) * s, q.y + y, q.z + Math.sin(a) * s); T.c.push(col.r, col.g, col.b); } };
    const strip = (T, b) => { for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; T.i.push(b + j, b + j2, b + seg + j, b + j2, b + seg + j2, b + seg + j); } };
    let b = cap.p.length / 3; [[1.0, 0], [0.72, 0.75], [0.36, 0.96], [0.001, 1]].forEach(([f, y], n) => { ring(cap, f, y * dome, '#ffffff', 0); if (n) { const o = b + (n - 1) * seg; for (let j = 0; j < seg; j++) { const j2 = (j + 1) % seg; cap.i.push(o + j, o + seg + j, o + j2, o + j2, o + seg + j, o + seg + j2); } } });
    b = rock.p.length / 3; BELLY.forEach(([f, y, hex], n) => { ring(rock, f, -y * D, hex, y > 0.1 ? 0.06 : 0); if (n) strip(rock, b + (n - 1) * seg); });
  });
  return [[cap, paint({}, { ground: land, rim: 0 })], [rock, paint({ vertexColors: true })]].map(([T, mat]) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(T.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(T.c, 3)); g.setIndex(T.i); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; return m;
  });
}

/**
 * Running water: ribbons that slide over an edge and drop into the clouds, bowed forward, narrowing and thinning out as they fall.
 * Each path: [[x, y, z, width factor], ...] from the source down, half width w. soft: the foot fades away in the clouds.
 */
function waterfalls(look, L) {
  const pos = [], uv = [], end = [], idx = [], K = 6;
  for (const { path, w, soft = true } of L) {
    const b = pos.length / 3, N = path.length, top = path[0][1], deep = top - path[N - 1][1]; let v = 0;
    path.forEach((p, k) => {
      const p0 = path[Math.max(0, k - 1)], p1 = path[Math.min(N - 1, k + 1)], l = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) || 1, tx = (p1[0] - p0[0]) / l, tz = (p1[2] - p0[2]) / l, drop = top - p[1];
      if (k) v += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]);
      const q = w * (p[3] ?? 1) * (1 - 0.24 * ss(0, 150, drop)), bow = w * 0.42 * ss(4, 60, drop);
      for (let j = 0; j <= K; j++) { const e = (j / K) * 2 - 1, out = bow * (1 - e * e); pos.push(p[0] - tz * e * q + tx * out, p[1], p[2] + tx * e * q + tz * out); uv.push(e, v); end.push(soft ? Math.max(0, drop / deep) : 0); }
      if (k) for (let j = 0; j < K; j++) { const a = b + (k - 1) * (K + 1) + j, c = a + K + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('end', new THREE.Float32BufferAttribute(end, 1)); g.setIndex(idx);
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { deep: { value: new THREE.Color(look.water.deep) }, light: { value: new THREE.Color(look.water.light) } }]); uniforms.uTime = ENV.uTime; uniforms.uNoise = ENV.uNoise;
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute float end; varying vec2 vP; varying float vE;
      #include <fog_pars_vertex>
      void main() { vP = uv; vE = end; vec4 mvPosition = modelViewMatrix * vec4( position, 1.0 ); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform vec3 deep, light; uniform float uTime; uniform sampler2D uNoise; varying vec2 vP; varying float vE;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        float v = vP.y - uTime * 150.0, e = abs( vP.x );
        float n = texture2D( uNoise, vec2( vP.x * 0.5 + 0.2, v / 900.0 ) ).r, m = texture2D( uNoise, vec2( vP.x * 1.5 + 0.3, v / 800.0 ) ).r, l = texture2D( uNoise, vec2( vP.x * 2.3 + 0.7, v / 620.0 ) ).r;
        vec3 c = mix( deep, light, 0.45 + 0.5 * smoothstep( 0.30, 0.65, n ) );
        c = mix( c, light, smoothstep( 0.45, 0.62, l ) * 0.7 ); c = mix( c, vec3( 1.0 ), smoothstep( 0.52, 0.74, m ) * 0.85 );
        c = mix( c, vec3( 1.0 ), smoothstep( 0.72, 0.86, e + n * 0.16 ) );
        c = mix( c, vec3( 1.0, 0.95, 0.93 ), smoothstep( 0.30, 0.80, vE ) * 0.9 );
        gl_FragColor = vec4( c, ( 1.0 - smoothstep( 0.86, 1.0, e + m * 0.10 ) ) * ( 1.0 - smoothstep( 0.46, 0.84, vE + ( m - 0.5 ) * 0.4 + e * 0.1 ) ) );
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  }));
}

/** A faint rainbow, seen from far away only. */
function farRainbow(x, z, ry, R) {
  const g = new THREE.RingGeometry(R * 0.86, R, 64, 1, 0.12, Math.PI - 0.24), P = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < P.count; i++) uv.setXY(i, (Math.hypot(P.getX(i), P.getY(i)) / R - 0.86) / 0.14, Math.max(0, P.getY(i)) / R);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 vUv; void main(){ float t = 1.0 - vUv.x; vec3 c = mix( mix( mix( vec3( 1.0, 0.55, 0.62 ), vec3( 1.0, 0.86, 0.50 ), smoothstep( 0.05, 0.40, t ) ), vec3( 0.62, 0.92, 0.78 ), smoothstep( 0.38, 0.62, t ) ), vec3( 0.66, 0.62, 1.0 ), smoothstep( 0.62, 0.95, t ) );
      gl_FragColor = vec4( c, 0.62 * smoothstep( 0.0, 0.16, t ) * smoothstep( 1.0, 0.84, t ) * smoothstep( 0.04, 0.42, vUv.y ) );
      #include <colorspace_fragment>
      }`,
  }));
  m.position.set(x, SEA, z); m.rotation.y = ry; m.renderOrder = 2; return m;
}

// ------------------------------------------------------------------ shapes the kit does not have
/** Round tube through points [[x, y, z], ...]; radius r or [start, end]. */
function tube(B, col, pts, r, seg = 6, o) {
  const p = [], n = [], idx = [], [r0, r1] = Array.isArray(r) ? r : [r, r], N = pts.length, t = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(); let y0 = 1e9, y1 = -1e9;
  pts.forEach((q, k) => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(N - 1, k + 1)], R = r0 + ((r1 - r0) * k) / (N - 1); t.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
    u.set(Math.abs(t.y) > 0.8 ? 1 : 0, Math.abs(t.y) > 0.8 ? 0 : 1, 0).cross(t).normalize(); v.crossVectors(t, u);
    for (let j = 0; j < seg; j++) { const w = (j / seg) * TAU, c = Math.cos(w), s = Math.sin(w), nx = u.x * c + v.x * s, ny = u.y * c + v.y * s, nz = u.z * c + v.z * s; p.push(q[0] + nx * R, q[1] + ny * R, q[2] + nz * R); n.push(nx, ny, nz); if (k < N - 1) { const A = k * seg + j, C = k * seg + ((j + 1) % seg); idx.push(A, C, A + seg, C, C + seg, A + seg); } }
    y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
  });
  B._prim({ p, n, i: idx, y0, y1 }, col, 0, 0, 0, 1, 1, 1, o);
}
/** One puffy panel (1/of) of a balloon turned round the y axis. profile [[r, y], ...] bottom to top. */
function gore(profile, of) {
  const p = [], n = [], idx = [], K = 4; let y0 = 1e9, y1 = -1e9;
  profile.forEach(([r, y], k) => { const a = profile[Math.max(0, k - 1)], b = profile[Math.min(profile.length - 1, k + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nr = (b[1] - a[1]) / L, ny = -(b[0] - a[0]) / L; y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    for (let j = 0; j <= K; j++) { const e = (j / K) * 2 - 1, w = (e * Math.PI) / of, q = r * (1 + 0.035 * (1 - e * e)), tw = w + e * 0.16; p.push(Math.cos(w) * q, y, Math.sin(w) * q); n.push(Math.cos(tw) * nr, ny, Math.sin(tw) * nr); if (k && j < K) { const A = (k - 1) * (K + 1) + j; idx.push(A, A + K + 1, A + 1, A + 1, A + K + 1, A + K + 2); } } });
  return { p, n, i: idx, y0, y1 };
}
function balloonSkin(B, profile, cols, of, o = {}) { const g = gore(profile, of); for (let k = 0; k < of; k++) B._prim(g, cols[k % cols.length], o.x || 0, o.y || 0, o.z || 0, 1, 1, 1, { rx: o.rx || 0, ry: (k / of) * TAU }); }
/** Gable roof: ridge along x, standing on y. */
function gable(B, col, len, w, h, x, y, z, o) {
  const a = len / 2, b = w / 2, V = [[-a, 0, b], [a, 0, b], [a, h, 0], [-a, h, 0], [-a, 0, -b], [a, 0, -b]], F = [[0, 1, 2], [0, 2, 3], [5, 4, 3], [5, 3, 2], [1, 5, 2], [4, 0, 3]], p = [], n = [];
  for (const f of F) { const [A, C, D] = f.map((k) => new THREE.Vector3(...V[k])), q = C.clone().sub(A).cross(D.clone().sub(A)).normalize(); for (const v of [A, C, D]) { p.push(v.x, v.y, v.z); n.push(q.x, q.y, q.z); } }
  B._prim({ p, n, i: p.slice(0, 18).map((_, k) => k), y0: 0, y1: h }, col, x, y, z, 1, 1, 1, o);
}

// ------------------------------------------------------------------ greenery
/** Clipped greenery: lays small leaf clusters flat on a surface, so topiary keeps a crisp shape. P: [[x, y, z, nx, ny, nz], ...] */
function leaves(B, cols, P, size, { cell = LEAF.broad, y0 = 0, y1 = 60 } = {}) {
  const E = B.M.elements, S = B._scale(), b = B.bucket('leaf', E[12], E[14]), [u0, v0, du, dv] = leafCell(cell), lo = new THREE.Color(cols[0]), hi = new THREE.Color(cols[1]), c = new THREE.Color();
  for (const [x, y, z, nx, ny, nz] of P) {
    c.copy(lo).lerp(hi, Math.min(1, ss(y0, y1, y) * 0.75 + Math.max(0, ny) * 0.35)); c.offsetHSL(0, 0, (B.rnd() - 0.5) * 0.05);
    const wx = E[0] * x + E[4] * y + E[8] * z + E[12], wy = E[1] * x + E[5] * y + E[9] * z + E[13], wz = E[2] * x + E[6] * y + E[10] * z + E[14], a = B.rnd() * 6.283, h = size * S * (0.8 + B.rnd() * 0.4), q = Math.cos(a) * h, s = Math.sin(a) * h, base = b.pos.length / 3;
    const mx = (E[0] * nx + E[8] * nz) / S, my = ny + 0.12, mz = (E[2] * nx + E[10] * nz) / S;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) B._leafVert(b, wx, wy, wz, mx, my, mz, c, u0 + (i + 1) * 0.5 * du, v0 + (1 - (j + 1) * 0.5) * dv, i * q - j * s, i * s + j * q, 0.25);
    b.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}
/** Clipped ball (or egg) of leaves. */
function ball(B, r, x, y, z, { sx = 1, sy = 1, sz = 1, cols = CLIP } = {}) {
  B.sph(cols, r * 0.95, x, y, z, sx, sy, sz);
  const n = Math.round(r * r * (B.lo ? 0.05 : 0.125) * Math.max(sx, sy, sz)) + 8, P = [];
  for (let k = 0; k < n; k++) { const v = 1 - ((k + 0.5) / n) * 1.86, q = Math.sqrt(1 - v * v), a = k * 2.39996; P.push([x + Math.cos(a) * q * r * sx, y + v * r * sy, z + Math.sin(a) * q * r * sz, Math.cos(a) * q, v, Math.sin(a) * q]); }
  leaves(B, cols, P, Math.min(9, r * 0.34) * (B.lo ? 1.35 : 1), { y0: y - r * sy, y1: y + r * sy });
}
/** Clipped cone. */
function clipCone(B, r, h, x, y, z, cols = CLIP) {
  B.lathe(cols, [[r * 0.94, 0], [r * 0.97, h * 0.05], [r * 0.5, h * 0.5], [0, h]], x, y, z, { seg: 14 });
  const n = Math.round(r * h * 0.05) + 10, P = [], s = Math.hypot(r, h); for (let k = 0; k < n; k++) { const u = 1 - Math.sqrt(1 - (k + 0.5) / n), a = k * 2.39996; P.push([x + Math.cos(a) * r * (1 - u), y + u * h, z + Math.sin(a) * r * (1 - u), (Math.cos(a) * h) / s, r / s, (Math.sin(a) * h) / s]); }
  leaves(B, cols, P, Math.min(8, r * 0.32), { y0: y, y1: y + h });
}
/** Clipped hedge: len along local x. */
function hedge(B, len, w, h, x = 0, z = 0, ry = 0) {
  B.at(x, 0, z, ry, 1, () => {
    B.box(CLIP, len, h, w, 0, 0, 0, { b: 4 });
    const P = [], st = 11, r = () => (B.rnd() - 0.5) * 5;
    for (let a = -len / 2 + 5; a < len / 2; a += st) { for (let c = -w / 2 + 3; c <= w / 2; c += st) P.push([a + r(), h, c + r(), 0, 1, 0]); for (const s of [-1, 1]) for (let y = 5; y < h; y += st) P.push([a + r(), y + r() * 0.5, (s * w) / 2, 0, 0.1, s]); }
    for (const s of [-1, 1]) for (let c = -w / 2 + 3; c <= w / 2; c += st) for (let y = 5; y < h; y += st) P.push([(s * len) / 2, y, c + r() * 0.5, s, 0.1, 0]);
    leaves(B, CLIP, P, 7, { y0: 0, y1: h });
  });
}
/** Random numbers fixed by the place, so the full and the plain version of a plant match. */
const placed = (B) => mulberry(Math.abs(Math.round(B.M.elements[12] * 7 + B.M.elements[14] * 13)) + 1);
/** Mass of blossom. Every flower leans to the light, so the shaded side stays a clean rosy tone; the form comes from three steps of colour, foot to crown. */
function bloom(B, [lo, hi], r, x, y, z, sx = 1, sy = 1, sz = 1, { n, size = 0.52, core = true } = {}) {
  const E = B.M.elements, S = B._scale(), N = n ? Math.ceil(n * (B.lo ? 0.45 : 1)) : Math.round((B.lo ? 13 : 24) * Math.min(1.5, Math.max(0.55, (r * S) / 38))), [u0, v0, du, dv] = leafCell(LEAF.blossom);
  const b = B.bucket('leaf', E[0] * x + E[4] * y + E[8] * z + E[12], E[2] * x + E[6] * y + E[10] * z + E[14]), C = [0, 0.42, 1].map((q) => new THREE.Color(lo).lerp(new THREE.Color(hi), q)), sway = Math.min(3.2, r * S * 0.05);
  const at = (dx, dy, dz, q) => [x + dx * r * sx * q, y + dy * r * sy * q, z + dz * r * sz * q], world = ([a, c, d]) => [E[0] * a + E[4] * c + E[8] * d + E[12], E[1] * a + E[5] * c + E[9] * d + E[13], E[2] * a + E[6] * c + E[10] * d + E[14]];
  const put = (p, dx, dy, dz, c, u, v, cx, cy) => { const nx = SUN_DIR.x + (E[0] * dx + E[8] * dz) / S * 0.4, ny = SUN_DIR.y + dy * 0.4, nz = SUN_DIR.z + (E[2] * dx + E[10] * dz) / S * 0.4, L = Math.hypot(nx, ny, nz); B._leafVert(b, p[0], p[1], p[2], nx / L, ny / L, nz / L, c, u, v, cx, cy, sway); };
  if (core) { // the inside, in the tone of the shaded flowers, so no gap shows
    const o = b.pos.length / 3, K = B.lo ? 5 : 7, R = B.lo ? 2 : 3;
    for (let j = 0; j <= R; j++) for (let k = 0; k < K; k++) { const e = (j / R) * Math.PI, a = (k / K) * TAU, d = [Math.cos(a) * Math.sin(e), Math.cos(e), Math.sin(a) * Math.sin(e)]; put(world(at(...d, 0.66)), ...d, C[0], u0 + du * 0.5, v0 + dv * 0.5, 0, 0); }
    for (let j = 0; j < R; j++) for (let k = 0; k < K; k++) { const a = o + j * K + k, c = o + j * K + ((k + 1) % K); b.idx.push(a, c, a + K, c, c + K, a + K); }
  }
  const half = r * S * size * Math.sqrt(26 / Math.max(10, N));
  for (let k = 0; k < N; k++) {
    const dy = 1 - ((k + 0.5) / N) * 1.72, q = Math.sqrt(Math.max(0, 1 - dy * dy)), a = k * 2.39996 + B.rnd() * 0.7, dx = Math.cos(a) * q, dz = Math.sin(a) * q, p = world(at(dx, dy, dz, 0.86));
    const tone = dy + 0.35 * (((E[0] * dx + E[8] * dz) / S) * SUN_DIR.x + ((E[2] * dx + E[10] * dz) / S) * SUN_DIR.z) + (B.rnd() - 0.5) * 0.16, c = C[tone < -0.28 ? 0 : tone < 0.36 ? 1 : 2];
    const rot = B.rnd() * 6.283, h = half * (0.82 + B.rnd() * 0.36), ca = Math.cos(rot) * h, sa = Math.sin(rot) * h, o = b.pos.length / 3;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) put(p, dx, dy, dz, c, u0 + (i + 1) * 0.5 * du, v0 + (1 - (j + 1) * 0.5) * dv, i * ca - j * sa, i * sa + j * ca);
    b.idx.push(o, o + 1, o + 2, o, o + 2, o + 3);
  }
}
const urn = (B, x, z, s = 1, y = 0) => { B.lathe(STONE, [[11 * s, 0], [11 * s, 3 * s], [6 * s, 6 * s], [7 * s, 9 * s], [14 * s, 19 * s], [15.5 * s, 25 * s], [17.5 * s, 26 * s], [17.5 * s, 29 * s], [14 * s, 29 * s]], x, y, z, { seg: 14 }); };
/** Pom-pom tree in a stone urn. */
function pompom(B, x, z, s = 1) { urn(B, x, z, s); B.cyl(WOOD, 3 * s, 2.4 * s, 74 * s, x, 26 * s, z); ball(B, 21 * s, x, 46 * s, z); ball(B, 15.5 * s, x, 76 * s, z); ball(B, 10.5 * s, x, 99 * s, z); }
function coneTree(B, x, z, s = 1) { urn(B, x, z, s); clipCone(B, 20 * s, 84 * s, x, 28 * s, z); B.sph(GOLD, 3.4 * s, x, 114 * s, z); }
/** A sitting bunny cut from a bush: the garden's mascot. */
function bunny(B) {
  B.cyl(STONE, 62, 58, 14, 0, 0, 0, { seg: 24 }); B.tor(GOLD, 58, 1.6, 0, 14, 0, { rx: Math.PI / 2 });
  ball(B, 40, 0, 50, 0, { sy: 0.98 }); ball(B, 27, 9, 100, 0); // body, head
  for (const s of [-1, 1]) { ball(B, 10, 2, 146, s * 12, { sy: 2.5, sx: 0.75 }); B.sph('#ffb9cc', 6, 8, 146, s * 12, 0.5, 2.5, 0.75); ball(B, 15, 20, 26, s * 26, { sx: 1.5, sy: 0.7 }); ball(B, 10, 34, 62, s * 13); B.sph('#3d3358', 3.4, 32.5, 106, s * 12, 0.6, 1.2, 1); }
  B.sph('#ff9dbb', 3.6, 36.5, 97, 0, 0.7, 0.8, 1.3); B.puff(['#ffe6e0', '#ffffff'], 13, -40, 34, 0, 1, 1, 1, { cell: LEAF.cotton });
  for (const s of [-1, 1]) B.sph(GOLD, 6, 33, 78, s * 7, 0.6, 0.8, 1); B.sph(GOLD, 3.4, 36, 78, 0); // bow tie
}
const CROWN = [[6, 84, 0, 36, 1.25, 1.2], [-36, 74, 14, 25, 1.2, 1.1], [38, 70, -12, 24, 1.2, 1.1], [2, 68, 34, 22, 1.15, 1]]; // x, y, z, radius, width, depth
/** Spreading blossom tree with a bent trunk and layered crowns. */
function cherry(B, s, cols = PINK, lean = 0.25) {
  const d = lean * 40 * s; tube(B, WOOD, [[0, -3, 0], [2 * s, 18 * s, 0], [d * 0.4, 38 * s, 2 * s], [d, 62 * s, 0]], [10 * s, 5.5 * s], B.lo ? 6 : 9);
  tube(B, WOOD, [[d * 0.4, 36 * s, 2 * s], [d * 0.4 - 18 * s, 54 * s, 8 * s], [d - 34 * s, 66 * s, 12 * s]], [5 * s, 3 * s], 6);
  for (const [x, y, z, q, sx, sz] of CROWN) bloom(B, cols, q * s, d + x * s, y * s, z * s, sx, 0.72, sz, { n: 28 });
}
/** Slim cypress. */
function cypress(B, s) { B.cyl(WOOD, 4 * s, 3.4 * s, 16 * s, 0, 0, 0); B.puff(CYPRESS, 17 * s, 0, 44 * s, 0, 1, 1.9, 1, { size: 0.46 }); B.puff(CYPRESS, 11.5 * s, 0, 84 * s, 0, 1, 2.3, 1, { size: 0.5 }); }
/** Weeping willow. */
function willow(B, s) {
  tube(B, WOOD, [[0, -3, 0], [-2 * s, 26 * s, 0], [4 * s, 60 * s, 0]], [10 * s, 6 * s], 8); B.puff(['#5fb08a', '#c3e99a'], 34 * s, 4 * s, 82 * s, 0, 1.3, 0.6, 1.3);
  B.puff(['#5fb08a', '#c3e99a'], 25 * s, 30 * s, 72 * s, 10 * s, 1.1, 0.62, 1.1); B.puff(['#5fb08a', '#c3e99a'], 23 * s, -26 * s, 74 * s, -12 * s, 1.1, 0.62, 1.1);
  for (let k = 0; k < 34; k++) { // hanging curtains: grass pictures turned upside down
    const a = (k / 34) * TAU, d = (k % 2 ? 34 : 47) * s; B.card([k % 2 ? '#7cc58c' : '#a4dc92', '#c9eda2'], 34 * s, -(k % 2 ? 58 : 46 + (k % 3) * 9) * s, 4 * s + Math.cos(a) * d, (k % 2 ? 80 : 74) * s, Math.sin(a) * d, { ry: a + Math.PI / 2, sway: -1.4 });
  }
}
/** Drift of flowers, one colour: tufts of grass with blossom heads. */
function drift(B, R, col, n = 9) { const r = placed(B); for (let k = 0; k < n; k++) { const a = r() * TAU, d = Math.sqrt(r()) * R, x = Math.cos(a) * d * 1.5, z = Math.sin(a) * d, s = 0.8 + r() * 0.5; B.tuft(['#5fb586', '#a8e09a'], 0.8 * s, x, 0, z); bloom(B, col, 9 * s, x, 11 * s, z, 1.3, 0.55, 1.2, { core: false, n: 6, size: 0.42 }); } }
function shrub(B, s, cols = GREEN) { const o = { n: B.lo ? 12 : 18, size: 0.42 }; B.puff(cols, 17 * s, 0, 9 * s, 0, 1.25, 0.8, 1.05, o); B.puff(cols, 12 * s, 18 * s, 6 * s, 5 * s, 1, 0.8, 1, o); }

// ------------------------------------------------------------------ built things
function lamp(B, x, z, s = 1) { B.cyl(STONE, 6.5 * s, 5 * s, 6 * s, x, 0, z); B.lathe(STONE, [[3.4 * s, 5 * s], [2 * s, 12 * s], [1.8 * s, 48 * s], [4.6 * s, 52 * s]], x, 0, z, { seg: 8 }); B.lathe(['#ffe7a4', '#fffbe6'], [[4 * s, 52 * s], [7 * s, 58 * s], [6 * s, 67 * s]], x, 0, z, { seg: 8, glow: true }); B.lathe(GOLD, [[8.5 * s, 66 * s], [5 * s, 71 * s], [1 * s, 75 * s], [0, 80 * s]], x, 0, z, { seg: 8 }); }
/** Marble column with foot and capital. */
function column(B, x, z, h, r = 8, y = 0) { B.lathe(MARBLE, [[r * 1.45, 0], [r * 1.45, 4], [r * 1.12, 7], [r, 11], [r * 0.84, h - 10], [r * 1.05, h - 8], [r * 1.4, h - 3], [r * 1.4, h]], x, y, z, { seg: B.lo ? 7 : 11 }); B.tor(GOLD, r * 1.0, r * 0.12, x, y + h - 9, z, { rx: Math.PI / 2, seg: 12 }); }
/** Balustrade along local x. */
function balustrade(B, len, z = 0, x = 0) {
  const n = Math.max(2, Math.round(len / 13)); B.box(MARBLE, len, 4, 9, x, 0, z); B.box(MARBLE, len, 4.4, 9, x, 23, z);
  for (let k = 0; k < n; k++) B.lathe(MARBLE, [[2.2, 4], [4, 9], [1.8, 17], [2.8, 23]], x + (k + 0.5) * (len / n) - len / 2, 0, z, { seg: 6 });
  for (const s of [-1, 1]) { B.box(MARBLE, 12, 31, 12, x + (s * len) / 2, 0, z); B.sph(GOLD, 6, x + (s * len) / 2, 36, z); }
}
/** Three-tier fountain. Returns nothing; water discs go to `pools`. */
function fountain(B, pools, x, z) {
  B.at(x, 0, z, 0, 1, () => {
    B.cyl(STONE, 104, 100, 5, 0, 0, 0, { seg: 32 });
    B.lathe(MARBLE, [[80, 4], [84, 8], [79, 14], [79, 22], [85, 26], [85, 30], [72, 30], [72, 18]], 0, 0, 0, { seg: 32 });
    B.lathe(STONE, [[22, 14], [14, 24], [12, 44], [18, 50]], 0, 0, 0); B.lathe(MARBLE, [[12, 48], [30, 52], [46, 62], [48, 66], [43, 66], [36, 60]], 0, 0, 0, { seg: 24 });
    B.lathe(STONE, [[10, 60], [7, 72], [7, 88]], 0, 0, 0); B.lathe(MARBLE, [[6, 86], [16, 89], [25, 97], [26, 100], [22, 100], [18, 96]], 0, 0, 0, { seg: 18 });
    B.lathe(GOLD, [[5, 96], [4, 104], [8, 110], [7, 117], [2, 122], [0, 130]], 0, 0, 0, { seg: 12 });
    // arcs of water from bowl to bowl
    for (const [n, r0, y0, r1, y1, t] of [[14, 45, 65, 66, 26, 1.7], [9, 24, 99, 38, 64, 1.3]]) for (let k = 0; k < n; k++) { const a = (k / n) * TAU, P = [0, 0.3, 0.65, 1].map((u) => { const d = r0 + (r1 - r0) * u; return [Math.cos(a) * d, y0 + 3 * Math.sin(u * 3) + (y1 - y0) * u * u, Math.sin(a) * d]; }); tube(B, ['#ffffff', '#d3f3ff'], P, t, 5); }
  });
  for (const [y, R] of [[24, 73], [63.5, 43], [98.5, 22]]) { const v = new THREE.Vector3(x, y, z).applyMatrix4(B.M); pools.push([v.x, v.y, v.z, R]); }
}
/** Round open temple with a dome and a golden bell. */
function pavilion(B, R = 92) {
  for (const [r, y, h] of [[R + 34, 0, 7], [R + 22, 7, 7], [R + 10, 14, 7]]) B.cyl(y === 7 ? STONE : MARBLE, r, r, h, 0, y, 0, { seg: 32 });
  for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; column(B, Math.cos(a) * (R - 8), Math.sin(a) * (R - 8), 92, 8.5, 21); }
  B.lathe(MARBLE, [[R - 20, 113], [R + 4, 113], [R + 4, 121], [R + 11, 125], [R + 11, 131], [R - 2, 133]], 0, 0, 0, { seg: 32 }); B.tor(GOLD, R + 5, 1.6, 0, 119, 0, { rx: Math.PI / 2 });
  B.lathe(ROOF, [[R, 132], [R * 0.95, 148], [R * 0.78, 170], [R * 0.5, 188], [R * 0.2, 197], [0, 199]], 0, 0, 0, { seg: 32 });
  for (let k = 0; k < 9; k++) { const a = ((k + 0.5) / 9) * TAU, P = [[1.005, 133], [0.955, 149], [0.785, 171], [0.5, 189.5], [0.18, 199]].map(([q, y]) => [Math.cos(a) * R * q, y, Math.sin(a) * R * q]); tube(B, GOLD, P, 1.7, 5); }
  B.lathe(MARBLE, [[14, 196], [12, 200], [11, 212], [15, 215]], 0, 0, 0, { seg: 14 }); B.lathe(GOLD, [[15, 214], [9, 226], [3, 232], [3.5, 237], [0, 250]], 0, 0, 0, { seg: 14 });
  B.cyl(GOLD, 1.4, 1.4, 34, 0, 96, 0); B.lathe(GOLD, [[21, 60], [19, 64], [14, 74], [12, 88], [7, 96], [0, 98]], 0, 0, 0); B.sph(GOLD, 5, 0, 58, 0);
}
/** Glasshouse: octagonal palm house with two vaulted wings. Panes are collected in G (drawn see-through). */
function greenhouse(B, G) {
  const FR = ['#cfc4ee', '#fffaf2'], R = 78, H = 84; G.M.copy(B.M);
  B.cyl(STONE, R + 16, R + 12, 8, 0, 0, 0, { seg: 8, ry: Math.PI / 8 }); B.lathe(STONE, [[R, 6], [R, 24], [R - 5, 26]], 0, 0, 0, { seg: 24 });
  G.lathe(['#a9e6e4', '#e6fff8'], [[R - 2, 24], [R - 2, H]], 0, 0, 0, { seg: 24 }); G.lathe(['#bdeeea', '#f4fffb'], [[R - 2, H], [R * 0.93, H + 28], [R * 0.7, H + 54], [R * 0.3, H + 70]], 0, 0, 0, { seg: 24 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, c = Math.cos(a), s = Math.sin(a); tube(B, FR, [[c * R, 22, s * R], [c * R, H, s * R], [c * R * 0.94, H + 28, s * R * 0.94], [c * R * 0.71, H + 54.5, s * R * 0.71], [c * R * 0.3, H + 71, s * R * 0.3]], 2, 5); }
  for (const [r, y, t] of [[R, 52, 1.5], [R + 1, H, 3], [R * 0.86, H + 40, 1.5]]) B.tor(y === H ? GOLD : FR, r, t, 0, y, 0, { rx: Math.PI / 2 });
  B.lathe(FR, [[R * 0.3 + 4, H + 68], [R * 0.3 + 4, H + 73], [18, H + 75], [18, H + 90], [22, H + 92]], 0, 0, 0, { seg: 12 }); B.lathe(ROOF, [[24, H + 91], [15, H + 103], [4, H + 112], [0, H + 114]], 0, 0, 0, { seg: 12 }); B.sph(GOLD, 5, 0, H + 118, 0);
  for (const s of [-1, 1]) { // wings along x
    const L = 118, x0 = s * (R - 6 + L / 2), w = 46; B.box(STONE, L, 20, w * 2, x0, 0, 0); G.box(['#a9e6e4', '#dffaf4'], L - 4, 40, w * 2 - 4, x0, 20, 0, { b: 0 });
    const arc = Array.from({ length: 9 }, (_, k) => { const a = (k / 8) * Math.PI; return [Math.cos(a) * w, 60 + Math.sin(a) * 34]; });
    for (let k = 0; k <= 5; k++) { const x = x0 - L / 2 + (k * L) / 5; tube(B, FR, [[x, 18, w], ...arc.map(([z, y]) => [x, y, z]), [x, 18, -w]], 1.8, 5); }
    for (const q of [0, 2, 4, 6, 8]) B.box(FR, L, 2.4, 2.4, x0, arc[q][1] - 1.2, arc[q][0]);
    const vault = { p: [], n: [], i: [], y0: 60, y1: 94 }; arc.forEach(([z, y], k) => { for (const e of [-1, 1]) { vault.p.push((e * L) / 2, y, z); vault.n.push(0, (y - 60) / 34, z / w); } if (k) { const a = (k - 1) * 2; vault.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); G._prim(vault, ['#bdeeea', '#f4fffb'], x0, 0, 0, 1, 1, 1);
    const xe = x0 + (s * L) / 2; for (const z of [-20, 20]) B.box(FR, 2.6, 62, 2.6, xe, 18, z); B.sph(GOLD, 4.5, xe, 97, 0);
    for (let k = 0; k < 4; k++) { B.puff(k % 2 ? GREEN : PINK, 17, x0 + (k - 1.5) * 26, 40, (k % 2 ? 1 : -1) * 20, 1, 1, 1, { cell: k % 2 ? LEAF.broad : LEAF.blossom, n: 14 }); }
  }
  B.box(FR, 5, 58, 40, 0, 8, R, { ry: Math.PI / 2 }); B.box(['#7fc7c4', '#c8f2ea'], 6, 48, 13, -8, 8, R + 1, { ry: Math.PI / 2 }); B.box(['#7fc7c4', '#c8f2ea'], 6, 48, 13, 8, 8, R + 1, { ry: Math.PI / 2 }); B.hemi(GOLD, 21, 0, 65, R - 1, 1, 0.7, 0.35);
  // a palm fills the dome
  tube(B, WOOD, [[0, 10, 0], [6, 50, 2], [2, 100, 0]], [8, 5], 7); for (let k = 0; k < 11; k++) B.frond(['#5cb083', '#b3e59a'], 60, 2, 100, 0, { ry: (k / 11) * TAU, rise: 0.75, droop: 1.9 });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU + 0.4; B.puff(k % 3 ? GREEN : CREAM, 21, Math.cos(a) * 48, 36, Math.sin(a) * 48, 1, 1, 1, { n: 14, cell: k % 3 ? LEAF.broad : LEAF.blossom }); }
}
/** Round castle tower with a flared roof. flags collects the tips. */
function tower(B, x, z, r, h, roof, { y = 0, wins = 4, a0 = 0, roofCol = ROOF } = {}) {
  B.lathe(MARBLE, [[r * 1.14, 0], [r, h * 0.1], [r * 0.95, h * 0.84], [r * 1.2, h * 0.91], [r * 1.2, h]], x, y, z, { seg: 18 }); B.tor(GOLD, r * 1.2, r * 0.05, x, y + h * 0.92, z, { rx: Math.PI / 2, seg: 18 });
  B.lathe(roofCol, [[r * 1.42, h - 2], [r * 1.3, h + 1], [r * 0.82, h + roof * 0.3], [r * 0.4, h + roof * 0.64], [r * 0.09, h + roof * 0.95], [0, h + roof]], x, y, z, { seg: 18 }); B.sph(GOLD, Math.max(3.2, r * 0.13), x, y + h + roof, z);
  for (let k = 0; k < wins; k++) { const a = a0 + (k / wins) * TAU, yy = y + h * (k % 2 ? 0.62 : 0.4), c = Math.cos(a), s = Math.sin(a); B.box(['#7a68c0', '#a998e4'], r * 0.12, r * 0.62, r * 0.34, x + c * r * 0.95, yy, z + s * r * 0.95, { ry: -a }); B.cyl(['#7a68c0', '#a998e4'], r * 0.17, r * 0.17, r * 0.12, x + c * r * 0.9, yy + r * 0.62, z + s * r * 0.9, { rz: -Math.PI / 2, ry: -a, seg: 10 }); }
}
/** The castle on its own island; front faces +x. */
function castle(B, flags) {
  const T = (x, z, r, h, roof, o = {}) => { tower(B, x, z, r, h, roof, o); flags.push([x, (o.y || 0) + h + roof, z, r / 30]); };
  // curtain wall with its towers
  const W = [[205, -70], [205, 70], [110, 190], [-90, 200], [-205, 85], [-205, -85], [-90, -200], [110, -190]];
  W.forEach(([x, z], k) => { const [x2, z2] = W[(k + 1) % 8], L = Math.hypot(x2 - x, z2 - z), ry = -Math.atan2(z2 - z, x2 - x), mx = (x + x2) / 2, mz = (z + z2) / 2; if (k) { B.box(MARBLE, L, 58, 16, mx, 0, mz, { ry }); B.box(STONE, L, 6, 21, mx, 56, mz, { ry }); const n = Math.round(L / 20); for (let j = 1; j < n; j++) { const u = j / n; B.box(MARBLE, 11, 9, 18, x + (x2 - x) * u, 62, z + (z2 - z) * u, { ry }); } } T(x, z, k < 2 ? 25 : 21, k < 2 ? 104 : 84, k < 2 ? 70 : 54, { wins: 2, a0: Math.atan2(z, x) }); });
  // gatehouse between the front towers
  B.box(MARBLE, 34, 86, 120, 205, 0, 0); B.box(STONE, 40, 7, 126, 205, 84, 0); for (let k = -3; k <= 3; k++) B.box(MARBLE, 36, 10, 11, 205, 91, k * 18);
  B.box(['#6a55a8', '#8d78cf'], 6, 42, 44, 221, 0, 0); B.cyl(['#6a55a8', '#8d78cf'], 22, 22, 6, 218, 42, 0, { rz: -Math.PI / 2 }); B.tor(GOLD, 25, 3, 224, 42, 0, { ry: Math.PI / 2, arc: Math.PI });
  // great hall with steep roof and rose window
  B.box(MARBLE, 150, 120, 92, 45, 0, 0); gable(B, ROOF, 164, 112, 84, 45, 118, 0); B.cyl(GOLD, 19, 19, 5, 118, 92, 0, { rz: -Math.PI / 2 }); B.cyl(['#8d7ad0', '#ffc9d6'], 15, 15, 7, 118, 92, 0, { rz: -Math.PI / 2 });
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { B.box(['#7a68c0', '#a998e4'], 14, 46, 4, -8 + k * 34, 40, s * 46); B.box(STONE, 8, 104, 12, 9 + k * 34, 0, s * 50); }
  // keep and its cluster of towers, tallest in the middle
  B.lathe(MARBLE, [[78, 0], [72, 20], [70, 170], [80, 182], [80, 192]], -60, 0, 0, { seg: 24 }); B.lathe(STONE, [[84, 190], [84, 198], [76, 200]], -60, 0, 0, { seg: 24 });
  for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU; B.box(MARBLE, 10, 12, 16, -60 + Math.cos(a) * 76, 198, Math.sin(a) * 76, { ry: -a }); }
  T(-60, 0, 44, 116, 142, { y: 196, wins: 6 }); T(2, 58, 25, 212, 92, { wins: 5 }); T(-6, -62, 29, 252, 104, { wins: 5, a0: 0.5 }); T(-128, 44, 27, 236, 98, { wins: 5, a0: 1 }); T(-126, -46, 21, 186, 78, { wins: 4 });
  T(-28, 34, 15, 92, 62, { y: 196, wins: 3 }); T(-96, -30, 13, 70, 54, { y: 196, wins: 3 });
}
/** Lighthouse on a rock. */
function lighthouse(B) {
  for (let k = 0; k < 5; k++) { const y = k * 46, r = (q) => 44 - q * 0.085; B.lathe(k % 2 ? ROOF : MARBLE, [[r(y), y], [r(y + 46), y + 46]], 0, 0, 0, { seg: 20 }); }
  B.lathe(MARBLE, [[26, 230], [40, 238], [40, 244], [24, 244]], 0, 0, 0, { seg: 20 }); B.tor(GOLD, 38, 1.8, 0, 254, 0, { rx: Math.PI / 2 }); B.lathe(['#ffe08a', '#fffbe0'], [[18, 244], [18, 278]], 0, 0, 0, { seg: 12, glow: true });
  for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; B.cyl(STONE, 2, 2, 36, Math.cos(a) * 21, 243, Math.sin(a) * 21); } B.lathe(ROOF, [[31, 277], [18, 296], [4, 308], [0, 316]], 0, 0, 0, { seg: 20 }); B.sph(GOLD, 6, 0, 318, 0);
}
/** Cottage with a steep roof. */
function cottage(B, s = 1, roof = ROOF) {
  B.box(STONE, 78 * s, 8 * s, 62 * s, 0, 0, 0); B.box(MARBLE, 70 * s, 42 * s, 54 * s, 0, 6 * s, 0); gable(B, roof, 86 * s, 74 * s, 44 * s, 0, 46 * s, 0); B.box(STONE, 12 * s, 34 * s, 12 * s, 20 * s, 66 * s, 10 * s); B.box(STONE_D, 15 * s, 3 * s, 15 * s, 20 * s, 99 * s, 10 * s);
  B.box(WOOD, 4 * s, 28 * s, 16 * s, 35 * s, 8 * s, 0); B.box(STONE, 14 * s, 5 * s, 24 * s, 42 * s, 0, 0); for (const e of [-1, 1]) { B.cyl(GOLD, 8.5 * s, 8.5 * s, 3 * s, e * 35 * s - 1.5 * s, 62 * s, 0, { rz: -Math.PI / 2 }); B.cyl(['#ffd889', '#fff0b8'], 6 * s, 6 * s, 4.6 * s, e * 35 * s - 2.3 * s, 62 * s, 0, { rz: -Math.PI / 2 }); for (const z of [-1, 1]) bloom(B, PINK, 8 * s, (35 + 7) * e * s, 6 * s, z * 18 * s, 1, 1, 1); } for (const z of [-1, 1]) { B.box(['#ffd889', '#fff0b8'], 15 * s, 15 * s, 3 * s, -8 * s, 22 * s, z * 27 * s); B.box(GREEN, 19 * s, 4 * s, 7 * s, -8 * s, 17 * s, z * 29 * s); }
}
/** Rope bridge between two points [x, y, z]. */
function ropeBridge(B, a, b) {
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), ry = -Math.atan2(b[2] - a[2], b[0] - a[0]), sag = L * 0.09, n = Math.round(L / 13), P = (u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u - sag * 4 * u * (1 - u), a[2] + (b[2] - a[2]) * u], nx = Math.sin(ry), nz = Math.cos(ry);
  for (let k = 0; k <= n; k++) { const q = P(k / n); B.box(k % 2 ? WOOD : ['#b98a68', '#e6b78f'], 11, 2.4, 34, q[0], q[1], q[2], { ry, rz: 0, b: 0 }); }
  for (const s of [-1, 1]) { tube(B, GOLD, Array.from({ length: 13 }, (_, k) => { const q = P(k / 12); return [q[0] + nx * s * 17, q[1] + 24, q[2] + nz * s * 17]; }), 1.4, 4); for (const e of [a, b]) { B.cyl(WOOD, 4, 3.4, 38, e[0] + nx * s * 18, e[1] - 6, e[2] + nz * s * 18); } }
}
/** Airship: long axis along z, keel at y = 0. */
const airshipGeo = () => proto((B) => {
  const L = 205, R = 66, hull = (z) => R * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(z / L), 2.4)), 0.62) + 0.01, P = Array.from({ length: 23 }, (_, k) => { const z = -Math.cos((k / 22) * Math.PI) * L; return [hull(z), z]; }); // rings crowd together towards nose and tail
  balloonSkin(B, P, [CREAM[1], '#f7a9b8'], 16, { y: 92 + R * 0.5, rx: Math.PI / 2 });
  const y0 = 92 + R * 0.5; for (const z of [-70, 70]) { const q = hull(z) * 1.035; B.lathe(GOLD, [[q - 2, -4], [q + 1.6, -4], [q + 1.6, 4], [q - 2, 4]], 0, y0, z, { rx: Math.PI / 2, seg: 48 }); } B.sph(GOLD, 9, 0, y0, L + 2);
  // tail fins: rounded leading edge, a cream stripe and a hinged rudder
  for (const [rz, k] of [[0, 1], [Math.PI / 2, 1], [-Math.PI / 2, 1], [Math.PI, 0.72]]) B.at(0, y0, -L + 74, 0, 1, () => { const M = B.M.clone(); B.M.multiply(new THREE.Matrix4().makeRotationZ(-rz)).multiply(new THREE.Matrix4().makeScale(1, k, 1));
    const slab = (col, pts, t) => { const p = [], n = [], idx = [], N = pts.length; for (const e of [-1, 1]) { const b = p.length / 3; for (const [z, y] of pts) { p.push(e * t, y, z); n.push(e, 0, 0); } for (let q = 1; q < N - 1; q++) idx.push(b, e > 0 ? b + q + 1 : b + q, e > 0 ? b + q : b + q + 1); } pts.forEach(([z, y], q) => { const [z2, y2] = pts[(q + 1) % N], l = Math.hypot(z2 - z, y2 - y) || 1, b = p.length / 3; p.push(-t, y, z, t, y, z, -t, y2, z2, t, y2, z2); for (let g = 0; g < 4; g++) n.push(0, (z2 - z) / l, -(y2 - y) / l); idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); }); B._prim({ p, n, i: idx, y0: 40, y1: 100 }, col, 0, 0, 0, 1, 1, 1); };
    slab(['#7f8ce0', '#a9b9fa'], [[44, 42], [30, 62], [8, 84], [-8, 96], [-22, 100], [-34, 97], [-34, 24], [20, 34]], 2.6); slab(CREAM, [[22, 69.5], [8, 84], [-34, 84], [-34, 72]], 3.2); slab(['#ee8fb0', '#ffc2d2'], [[-38, 95], [-54, 88], [-58, 74], [-56, 40], [-38, 30]], 2.2); B.box(GOLD, 7, 70, 3, 0, 28, -36);
    B.M.copy(M); });
  // gondola: a little wooden boat with cabin, lanterns and rail
  B.lathe(WOOD, [[4, 0], [16, 5], [22, 16], [24, 30], [21, 31]], 0, 8, 0, { sz: 3.6, seg: 18 }); B.tor(GOLD, 23.5, 1.4, 0, 38, 0, { rx: Math.PI / 2, sy: 3.6 });
  B.box(MARBLE, 30, 22, 62, 0, 36, -10); B.box(ROOF, 36, 5, 70, 0, 57, -10); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) B.box(['#ffd889', '#fff3c4'], 2, 11, 11, s * 15, 42, -28 + k * 18);
  for (const s of [-1, 1]) for (const z of [-62, 62]) { const q = hull(z * 1.13) * 1.05, rim = (a) => [s * Math.sin(a) * q, y0 - Math.cos(a) * q, z * 1.13]; for (const [a, e] of [[0.35, 0.95], [0.75, 0.75], [1.15, 0.5]]) tube(B, '#e9c07a', [[s * 21, 37, z * e], rim(a)], 0.9, 4); }
  for (const s of [-1, 1]) { B.lathe(GOLD, [[3, -9], [6, -4], [6, 8], [2, 12]], s * 34, 40, -52, { rx: Math.PI / 2, seg: 10 }); B.box(WOOD, 14, 3, 5, s * 25, 38, -52); for (let k = 0; k < 3; k++) B.box(MARBLE, 5, 17, 1.6, s * 34, 40, -64, { rz: (k / 3) * TAU, b: 0 }); }
});
const balloonGeo = (a, b) => proto((B) => {
  const P = [[14, -58], [26, -44], [44, -18], [54, 8], [52, 32], [38, 52], [18, 62], [0.01, 64]]; balloonSkin(B, P, [a, b], 12); B.tor(GOLD, 14.5, 1.8, 0, -58, 0, { rx: Math.PI / 2, seg: 14 });
  B.lathe(WOOD, [[9, 0], [12, 4], [13, 16], [11, 17]], 0, -100, 0, { seg: 12 }); B.tor(GOLD, 12.5, 1.6, 0, -84, 0, { rx: Math.PI / 2, seg: 12 }); for (let k = 0; k < 4; k++) { const q = (k / 4) * TAU + 0.8, c = Math.cos(q), s = Math.sin(q); tube(B, MARBLE, [[c * 12, -84, s * 12], [c * 14, -58, s * 14]], 0.7, 4); }
  for (let k = 0; k < 8; k++) { const q = (k / 8) * TAU; B.sph(GOLD, 3, Math.cos(q) * 54.5, 4, Math.sin(q) * 54.5); }
});

/** One petal growing along +y from the origin: rounded tip, cupped, showing its face to -x. w: half width / length, curl: how far the tip bends back. */
function petalShape(L, w, curl, lo) {
  const p = [], n = [], idx = [], U = lo ? [0, 0.5, 0.86, 1] : [0, 0.3, 0.58, 0.78, 0.9, 0.965, 0.992, 1], C = lo ? 2 : 3;
  for (const side of [1, -1]) {
    const b = p.length / 3;
    U.forEach((u, j) => {
      const half = w * L * (0.28 + 0.72 * ss(0, 0.62, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, u - 0.5) / 0.5, 2.2)));
      for (let i = 0; i <= C; i++) {
        const e = (i / C) * 2 - 1; p.push(L * (0.10 * (1 - e * e) * Math.sin(u * 3) - curl * u * u) - side * 0.8 * (1 - e * e), u * L * (1 - 0.07 * e * e * u), e * half);
        const l = Math.hypot(1, 1.6 * curl * u, e * 0.45); n.push(-1 / l, (-1.6 * curl * u) / l, (-e * 0.45) / l); // both faces share the front's light, so the backs glow like thin petals do
        if (j < U.length - 1 && i < C) { const q = b + j * (C + 1) + i, a = q + C + 1; if (side > 0) idx.push(q, q + 1, a, q + 1, a + 1, a); else idx.push(q, a, q + 1, q + 1, a, a + 1); }
      }
    });
  }
  return { p, n, i: idx, y0: 0, y1: L };
}
/** Tulip cup, opening along +y: three petals inside three, each a curved shell with a rounded tip that curls outwards, pale at the rim. */
function tulipCup(B, [lo, hi], L) {
  const mid = [0, 0.18, 0.5, 0.8, 1].map((q) => new THREE.Color(lo).lerp(new THREE.Color(hi), q)), U = B.lo ? 4 : 8, C = B.lo ? 3 : 6, E = B.M.elements, nm = new THREE.Matrix3().getNormalMatrix(B.M), v = new THREE.Vector3(), b = B.bucket('main', E[12], E[14]);
  for (let k = 0; k < 6; k++) for (const face of [1, -1]) { // outer petals first, then the inner ones between them
    const inner = k > 2, a0 = ((k + (inner ? 0.5 : 0)) / 3) * TAU, o = b.pos.length / 3;
    for (let j = 0; j <= U; j++) for (let i = 0; i <= C; i++) {
      const u = j / U, e = (i / C) * 2 - 1, wide = 1.08 * (u < 0.5 ? 0.62 + 0.38 * ss(0, 0.4, u) : Math.sqrt(Math.max(0, 1 - Math.pow((u - 0.5) / 0.505, 3.4)))), a = a0 + e * wide;
      const R = L * (0.09 + 0.33 * Math.sin(Math.min(1, u * 1.7) * Math.PI / 2) - 0.07 * ss(0.45, 0.85, u) + 0.05 * ss(0.8, 1, u)) * (inner ? 0.86 : 1) * (1 - 0.1 * e * e) - (face < 0 ? 1 : 0), y = L * (inner ? 1.05 : 1) * u * (1 - 0.1 * e * e * u);
      v.set(Math.cos(a) * R, y, Math.sin(a) * R).applyMatrix4(B.M); b.pos.push(v.x, v.y, v.z);
      v.set(Math.cos(a), face > 0 ? 0.35 - 0.5 * u : 0.7, Math.sin(a)).applyMatrix3(nm).normalize(); b.nor.push(v.x, v.y, v.z); // the inside glows with the light that falls into the cup
      const c = mid[Math.min(4, Math.round((inner ? 0.6 : 0) + u * 1.7 + e * e * 2.1 + (u > 0.9 ? 0.8 : 0)))]; b.col.push(c.r, c.g, c.b);
      if (j < U && i < C) { const q = o + j * (C + 1) + i, t = q + C + 1; if (face > 0) b.idx.push(q, t, q + 1, q + 1, t, t + 1); else b.idx.push(q, q + 1, t, q + 1, t + 1, t); }
    }
  }
}
/** Run fn with the frame tipped over by `a` radians towards local +x. */
function tipped(B, a, fn) { const save = B.M.clone(); B.M.multiply(new THREE.Matrix4().makeRotationZ(-a)); fn(); B.M.copy(save); }
/** Giant flower looking towards local +x: arching stem, two leaves, a real corolla. kind 0 daisy, 1 tulip, 2 cosmos (wide petals). */
function bigFlower(B, h, s, petal, kind) {
  const r = placed(B), plain = B.lo;
  const d = (kind === 1 ? 8 : 30) * s, ST = ['#58b487', '#a5e09a'], top = [d, h, 0];
  tube(B, ST, Array.from({ length: 9 }, (_, k) => { const u = k / 8; return [d * (u * u * u * 2.2 - u * 1.2), h * (u < 0.7 ? u * 1.08 : 1 - (1 - u) * (1 - u) * 2.72) - (k ? 0 : 4), 0]; }), [5 * s, 3.2 * s], 7);
  B.lo = true; // flat leaves need little detail
  for (const [a, y, l] of [[r() * 2 + 0.6, h * 0.1, 62 * s], [r() * 2 + 3.4, h * 0.26, 50 * s]]) B.at(-d * 0.2, y, 0, a, 1, () => B.sph(['#5fbb8a', '#c0ee9f'], l * 0.5, l * 0.45, l * 0.2, 0, 1, 0.09, 0.34, { rz: 0.42 }));
  B.lo = plain;
  B.at(top[0], h, top[2], 0, s, () => tipped(B, kind === 1 ? 0.15 : 1.0, () => {
    if (kind === 1) { tulipCup(B, petal, 68); B.hemi(ST, 13, 0, 4, 0, 1.2, -0.7, 1.2); return; }
    const ring = (n, L, w, tilt, curl, off, y) => { const g = petalShape(L, w, curl, B.lo); for (let k = 0; k < n; k++) B.at(0, y, 0, ((k + off) / n) * TAU, 1, () => B._prim(g, petal, 5, 0, 0, 1, 1, 1, { rz: tilt - Math.PI / 2 })); };
    B.lathe(ST, [[3, -8], [11, -2], [14, 3]], 0, 0, 0, { seg: 10 });
    if (kind === 0) { ring(12, 50, 0.20, 0.3, 0.16, 0, 0); ring(10, 40, 0.21, 0.56, 0.1, 0.5, 2); } else { ring(5, 52, 0.46, 0.14, 0.14, 0, 0); ring(5, 42, 0.44, 0.42, 0.05, 0.5, 2); }
    B.lathe(GOLD, [[13, 1], [16, 5], [14, 11], [8, 14.5], [0, 15.5]], 0, 0, 0, { seg: 16 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, q = 3.6 * Math.sqrt(k); B.sph('#f5b04c', 2.2, Math.cos(a) * q, 14.6 - q * q * 0.035, Math.sin(a) * q); }
  }));
}
/** Lavender-stone crag with grassy ledges. */
function crag(B, list) { for (const [x, z, r, h, k] of list) { B.blob(STONE_D, r, x, h * 0.42, z, 1, (h * 0.62) / r, 0.95, { seed: k, rough: 0.34 }); B.blob(['#7ccb9c', '#b9ea9f'], r * 0.68, x, h * 0.93, z, 1, 0.42, 0.95, { seed: k, rough: 0.34 }); } }

// ------------------------------------------------------------------ the course
/** Copies everything in one builder into another that has the same map tiles. */
function pour(from, to) {
  for (const [key, a] of from.buckets) {
    if (!to.buckets.has(key)) to.buckets.set(key, { type: a.type, pos: [], nor: [], col: [], uv: [], cor: [], sw: [], idx: [], parts: [] });
    const b = to.buckets.get(key), base = b.pos.length / 3, from0 = b.idx.length;
    for (const part of ['pos', 'nor', 'col', 'uv', 'cor', 'sw']) for (const v of a[part]) b[part].push(v);
    for (const v of a.idx) b.idx.push(v + base);
    for (const q of a.parts) b.parts.push({ ...q, from: q.from + from0 });
  }
  return to;
}

export function build(ctx, shared, anim, scene, look) {
  const B = new shared.constructor({ chunk: 1400 }); // open views see most of the course, so fewer, larger chunks than the shared builder
  // plants and cottages are built twice: in full, and plain for when their map tile is far away
  const near = new B.constructor({ chunk: B.chunk }), plain = new B.constructor({ chunk: B.chunk });
  const grow = (model, ...args) => { for (const q of [near, plain]) { q.M.copy(B.M); q.lo = B.lo || q === plain; model(q, ...args); } };
  const r = mulberry(1157084380), half = ctx.half, EDGE = half + 274, land = groundDef(look.ground);
  const P = (i, lat, fn, ry = 0, s = 1) => { const f = ctx.frame(i, lat); B.at(f.x, 0, f.z, -f.a + ry, s, () => fn(f)); }; // local x runs along the road, z to its right
  const put = (i, lat, fn, s = 1) => P(i, lat, fn, r() * TAU, s);
  /** A family: fn(k, scale) for n members round a spot; the first is the big one, the rest smaller at its feet. */
  const group = (i, lat, n, R, fn) => { for (let k = 0; k < n; k++) { const a = (k / Math.max(1, n - 1)) * TAU + r(), d = k ? R * (0.65 + r() * 0.5) : 0, f = ctx.frame(i, lat), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d, q = ctx.near(x, z).d; if (q < half + 74 || q > EDGE - 22) continue; B.at(x, 0, z, r() * TAU, k ? 0.62 + r() * 0.24 : 1, () => fn(k)); } };
  const isle = [], falls = [], pools = [], glass = new B.constructor({ chunk: 1e9, ao: false });
  B.also = [near, plain, glass];
  /** Terrace grafted onto the rim of the course island. */
  const terrace = (i, lat, R) => { const f = ctx.frame(i, lat); isle.push({ x: f.x, y: -0.8, z: f.z, R, d: 0.95, flat: true }); return f; };
  /** Brook that leaves the course over the side of the island. */
  const spill = (i, side, w) => brook([[2.4, EDGE - 118], [1.4, EDGE - 72], [-0.8, EDGE - 36], [0, EDGE - 8]].map(([d, l]) => { const f = ctx.frame(i + d, side * l); return [f.x, f.z]; }), w);
  const mist = [];
  /** Brook: wells up in a small stone-rimmed pool, winds through the grass and drops over the rim. pts: [x, z] from the spring to the edge, half width w. */
  const brook = (pts, w) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z))), n = 14, line = curve.getSpacedPoints(n), e = line[n], u = curve.getTangent(1), [sx, sz] = pts[0], R = w * 1.15, path = line.map((p, k) => [p.x, 1.2, p.z, 0.5 + 0.5 * ss(0.1, 1, k / n)]);
    for (const [d, y] of [[8, 0.2], [20, -4], [33, -17], [44, -46], [52, -104], [57, -176], [60, -262]]) path.push([e.x + u.x * d, y, e.z + u.z * d]);
    falls.push({ path, w }); mist.push({ x: e.x + u.x * 60, z: e.z + u.z * 60, ux: u.x, uz: u.z, w }); pools.push([sx, 1.5, sz, R]);
    // pebbly banks under the water, then stones and grass leaning over them
    const g = { p: [], n: [], i: [], y0: 0, y1: 1 }; line.forEach((p, k) => { const t = curve.getTangent(k / n), q = w * path[k][3] * 1.32; for (const s of [-1, 1]) { g.p.push(p.x - t.z * s * q, 0.7, p.z + t.x * s * q); g.n.push(0, 1, 0); } if (k) { const a = k * 2 - 2; g.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }); B._prim(g, '#e6d2b4', 0, 0, 0, 1, 1, 1);
    near.M.copy(B.M); near.lo = true;
    for (let k = 0; k < 11; k++) { const a = (k / 11) * TAU; if (Math.cos(a - Math.atan2(line[1].z - sz, line[1].x - sx)) > 0.86) continue; near.blob(k % 3 ? STONE : MARBLE, 8 + (k * 5) % 4, sx + Math.cos(a) * R * 1.08, 1.5, sz + Math.sin(a) * R * 1.08, 1.15, 0.72, 1, { seed: k % 5, rough: 0.25 }); }
    for (let k = 2; k <= n; k++) for (const s of [-1, 1]) { const p = line[k], t = curve.getTangent(k / n), q = w * path[k][3] * 1.22, x = p.x - t.z * s * q, z = p.z + t.x * s * q; if ((k + (s > 0)) % 4 === 0) near.blob(STONE, 6 + (k % 3) * 1.6, x, 1.5, z, 1.2, 0.7, 1, { seed: k % 5, rough: 0.25 }); else near.tuft(['#5cb27e', '#a9e296'], 0.72 + (k % 3) * 0.14, x, 0, z); }
  };

  /** Pieces laid end to end beside the road: fn(length, number) in a frame turned along the line. */
  const along = (from, to, step, lat, fn) => { for (let i = from, k = 0; i < to; i += step, k++) { const f = ctx.frame(i, lat), g = ctx.frame(i + step, lat); B.at((f.x + g.x) / 2, 0, (f.z + g.z) / 2, -Math.atan2(g.z - f.z, g.x - f.x), 1, () => fn(Math.hypot(g.x - f.x, g.z - f.z), k)); } };
  const lift = (u) => ss(0, 0.12, u) * (1 - ss(0.88, 1, u)); // terraces rise from the lawn and sink back into it
  /** Flat strip of ground beside the road. rows: [lat, height, colour] outwards; raised: the ends run down to the lawn. */
  const band = (from, to, rows, raised) => {
    const n = Math.max(2, Math.round((to - from) / 2)), K = rows.length, g = { p: [], n: [], i: [], y0: 0, y1: 1 };
    for (let r0 = 0; r0 < K - 1; r0++) for (let j = 0; j <= n; j++) for (const e of [0, 1]) { const [lat, y] = rows[r0 + e], u = j / n, f = ctx.frame(from + (to - from) * u, lat); g.p.push(f.x, y * (raised ? lift(u) : 1) + (raised ? 0.3 : 0), f.z); g.n.push(0, 1, 0); if (e && j) { const a = r0 * (n + 1) * 2 + j * 2; g.i.push(a - 2, a, a - 1, a - 1, a, a + 1); } }
    const m = new THREE.Vector3(...g.p); for (let k = 0; k < g.p.length; k += 3) { g.p[k] -= m.x; g.p[k + 2] -= m.z; } B.ao = false; B.at(m.x, 0, m.z, 0, 1, () => B._prim(g, rows[0][2], 0, 0, 0, 1, 1, 1)); B.ao = true;
  };

  // ---- 1. Royal garden (1246 .. 118): clipped avenue, bunny, fountain parterre
  for (let k = 0; k < 5; k++) for (const s of [-1, 1]) P(1246 + k * 9, s * (half + 104), () => (k % 2 ? lamp(B, 0, 0, 1.25) : grow(coneTree, 0, 0, 1.05)));
  P(72, half + 158, () => {
    fountain(B, pools, 0, 0);
    for (const s of [-1, 1]) { grow(hedge, 150, 17, 21, s * 190, -62); grow(hedge, 150, 17, 21, s * 190, 62); grow(hedge, 17, 107, 21, s * 256.5, 0); grow(pompom, s * 190, 0, 1.05); for (const e of [-1, 1]) { B.at(s * (190 + e * 38), 0, 0, 0, 0.8, () => grow(drift, 24, s * e > 0 ? PINK : CREAM, 9)); grow(coneTree, s * (190 + e * 66), 0, 0.62); } }
  });
  P(66, -(half + 160), () => { B.at(0, 0, 0, -2.2, 1, () => bunny(B)); for (const s of [-1, 1]) { grow(hedge, 96, 17, 21, s * 128, -44); grow(hedge, 96, 17, 21, s * 128, 44); grow(pompom, s * 128, 0, 0.92); } B.at(0, 0, 84, 0, 1, () => grow(drift, 22, LILAC, 10)); }, 0);
  for (const s of [-1, 1]) { group(103, s * (half + 175), 4, 66, (k) => grow(cherry, k ? 0.95 : 1.25, PINK, k % 2 ? 0.4 : -0.3)); P(92, s * (half + 92), () => lamp(B, 0, 0, 1.25)); P(48, s * (half + 92), () => lamp(B, 0, 0, 1.25)); }
  for (const s of [-1, 1]) spill(112, s, 27);

  // ---- 2. Landing and marble colonnade (240 .. 385): the arcade follows the outside of the bend to the pavilion
  for (const [a, b] of [[262, 290], [302, 338]]) {
    const n = Math.round((b - a) / 4), lat = -(half + 150), pt = (k) => ctx.frame(a + k * 4, lat);
    for (let k = 0; k <= n; k++) { const f = pt(k); B.at(f.x, 0, f.z, -f.a, 1, () => { B.box(STONE, 34, 6, 34, 0, 0, 0); column(B, 0, 0, 104, 9.5, 6); B.box(MARBLE, 30, 9, 30, 0, 110, 0); }); }
    for (let k = 0; k < n; k++) { const f = pt(k), g = pt(k + 1), L = Math.hypot(g.x - f.x, g.z - f.z), ry = -Math.atan2(g.z - f.z, g.x - f.x); B.at((f.x + g.x) / 2, 0, (f.z + g.z) / 2, ry, 1, () => { B.box(MARBLE, L, 11, 19, 0, 119, 0); B.box(STONE, L + 4, 5, 26, 0, 130, 0); if (k % 3 !== 2) { grow(bloom, LILAC, 17, -L * 0.22, 134, 4, 1.9, 0.6, 1.2, { n: 20 }); for (let j = 0; j < 4; j++) grow(bloom, LILAC, 8, -L * 0.36 + j * L * 0.13, 112 - (j % 2) * 9, 12, 0.8, 2 - (j % 2) * 0.4, 0.8, { core: false, n: 9, size: 0.7 }); } }); }
  }
  for (const e of [257, 296, 343]) P(e, -(half + 150), () => { grow(urn, 0, 0, 1.5); grow(ball, 24, 0, 58, 0); });
  { const f = terrace(374, -(half + 372), 205); B.at(f.x, 0, f.z, -f.a, 1.12, () => pavilion(B)); for (let k = 0; k < 6; k++) { const a = -f.a + 1.1 + (k / 5) * 4.1 + Math.PI / 2; B.at(f.x + Math.cos(a) * 172, 0, f.z + Math.sin(a) * 172, 0, 1.15 + (k % 2) * 0.25, () => grow(cypress, 1)); } }
  group(252, half + 170, 4, 60, (k) => grow(cherry, k ? 0.9 : 1.2, CREAM)); group(292, half + 180, 3, 44, (k) => grow(cypress, k ? 1.1 : 1.5)); group(345, half + 175, 4, 62, (k) => grow(roundTree, WOOD, GREEN, k ? 0.95 : 1.3));
  for (const [i, l] of [[270, 96], [318, 100], [360, 92]]) P(i, half + l, () => grow(drift, 34, CREAM, 14));

  // formal garden before the pavilion: clipped hedge with topiary balls along the road, a gravel walk, one bed either side of it
  along(344, 392, 5, -(half + 96), (L, k) => { if (k === 5 || k === 6) return; grow(hedge, L - 17, 15, 15); B.at(-L / 2, 0, 0, 0, 1, () => { B.box(STONE, 19, 14, 19, 0, 0, 0); B.box(MARBLE, 22, 3, 22, 0, 14, 0); grow(ball, 13.5, 0, 29, 0); }); });
  band(370, 374.6, [[-(half + 66), 0.7, '#ecdcc0'], [-(half + 290), 0.7, '#f6e8cf']]);
  for (const i of [359, 385]) P(i, -(half + 178), () => { for (let k = 0; k < 20; k++) { const a = (k / 20) * TAU; B.box(k % 2 ? STONE : MARBLE, 15, 7, 7, Math.cos(a) * 62, 0, Math.sin(a) * 38, { ry: -Math.atan2(Math.cos(a) * 38, -Math.sin(a) * 62) }); } B.cyl('#c9a08c', 1, 1, 3, 0, 0, 0, { seg: 4 }); for (let k = 0; k < 16; k++) { const a = k * 2.4, q = Math.sqrt((k + 0.5) / 16); grow(bloom, PINK, 12, Math.cos(a) * q * 50, 8, Math.sin(a) * q * 28, 1.2, 0.7, 1.1, { n: 9 }); } grow(coneTree, 0, 0, 0.6); });
  for (let k = 0; k < 4; k++) P(318 + k * 7, half + 104, () => { grow(pompom, 0, 0, k % 2 ? 0.72 : 0.9); if (k) B.at(-40, 0, 0, 0, 1, () => grow(hedge, 46, 14, 13)); });

  // ---- 3. Greenhouse and lavender rows (400 .. 476)
  { const f = terrace(444, -(half + 400), 305); B.at(f.x, 0, f.z, -f.a, 1.2, () => { greenhouse(B, glass);
    for (let k = 0; k < 9; k++) B.cyl(MARBLE, 15 - (k % 2) * 2, 14 - (k % 2) * 2, 1.6, Math.sin(k * 0.7) * 9, 0, 108 + k * 25, { seg: 14 });
    for (const s of [-1, 1]) { grow(coneTree, s * 44, 104, 1.05); B.at(s * 118, 0, 96, 0, 1, () => { B.lathe(STONE, [[46, 0], [46, 8], [42, 9], [40, 5]], 0, 0, 0, { seg: 24 }); B.cyl(['#8a6a5c', '#a98672'], 41, 41, 5, 0, 0, 0, { seg: 20 }); grow(ball, 17, 0, 24, 0); for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; grow(bloom, s > 0 ? PINK : CREAM, 10, Math.cos(a) * 29, 11, Math.sin(a) * 29, 1.1, 0.7, 1.1); } }); }
  }); }
  for (let q = 0; q < 6; q++) for (let i = 404; i < 474; i += 1) for (const e of [0, 0.5]) { const u = Math.abs(i + e - 439) / 35, lat = half + 128 + q * 23; if (u > 1 - q * 0.05 || (i > 436 && i < 442)) continue; const f = ctx.frame(i + e, lat); B.at(f.x, 0, f.z, -f.a, 1, () => { B.card(['#9ad6a4', '#cdb8ff'], 20, 19, 0, 0, 0, { cell: LEAF.reed, ry: (r() - 0.5) * 0.7, lean: (r() - 0.5) * 0.3 }); grow(bloom, LAV, 9, 0, 9, 0, 1.5, 0.8, 0.8, { core: false, n: 5, size: 0.4 }); }); }
  group(396, half + 180, 3, 52, (k) => grow(roundTree, WOOD, GREEN, k ? 0.9 : 1.2)); group(484, -(half + 170), 4, 60, (k) => grow(cherry, k ? 0.95 : 1.25, CREAM));

  // ---- 4. Castle lookout (490 .. 535): kept low and open, the castle is straight ahead
  for (let k = 0; k < 3; k++) P(503 + k * 12, half + 232, () => { balustrade(B, 122); });
  for (const i of [497, 533]) P(i, half + 205, () => { grow(urn, 0, 0, 1.4); grow(bloom, PINK, 21, 0, 48, 0, 1.15, 0.8, 1.15, { n: 26 }); });
  P(515, half + 150, () => grow(drift, 32, PINK, 14));

  // ---- 5. Giant flower glade (548 .. 645): the only giant flowers on the course
  const PET = [['#fff0c8', '#ffffff'], ['#f58fb2', '#ffd0dc'], ['#9f84ee', '#f0e8ff']];
  for (const [i, lat, set] of [[556, 1, [[0, 150, 1.5, 0], [66, 104, 1.05, 0], [-64, 82, 0.9, 0]]], [574, -1, [[0, 128, 1.3, 1], [70, 84, 1.0, 1], [-72, 100, 1.05, 1]]], [596, 1, [[0, 172, 1.7, 2], [62, 112, 1.2, 2], [-60, 92, 0.95, 2]]], [611, -1, [[0, 140, 1.4, 0], [-70, 96, 1.0, 0], [66, 74, 0.85, 0]]], [632, -1, [[0, 160, 1.55, 1], [76, 108, 1.1, 1], [-72, 78, 0.9, 1]]], [640, 1, [[0, 132, 1.3, 2], [48, 90, 0.95, 2]]]])
    // the faces are turned to the racers coming up the road
    P(i, lat * (half + 168), (f) => { const eye = ctx.frame(i - 34, 0), face = f.a - Math.atan2(eye.z - f.z, eye.x - f.x); set.forEach(([x, h, s, c], k) => B.at(x, 0, (k % 2 ? 26 : -20) * (k ? 1 : 0), face + (r() - 0.5) * 0.4, 1, () => grow(bigFlower, h, s, PET[c], [0, 2, 1][c]))); for (let k = 0; k < 9; k++) B.frond(['#4fa884', '#9fdc98'], 46 + r() * 22, (r() - 0.5) * 110, 0, (r() - 0.5) * 70, { ry: r() * TAU, rise: 1.0, droop: 1.5, cell: LEAF.fern, wide: 0.8, segs: 3 }); grow(drift, 44, PET[set[0][3]], 8); });

  // ---- 6. Airship harbour (662 .. 750)
  { const f = ctx.frame(716, -(EDGE + 96)), ship = new THREE.Mesh(airshipGeo(), mainMat()); ship.position.set(f.x, -34, f.z); ship.rotation.y = -f.a - Math.PI / 2 + 0.06; ship.userData.moves = true; anim.push((t) => { ship.position.set(f.x, -34 + Math.sin(t * 0.7) * 5, f.z); ship.rotation.z = Math.sin(t * 0.5) * 0.02; }); scene.add(ship); }
  P(716, -EDGE, () => { // landing stage on stilts, sticking out over the rim
    B.box(WOOD, 64, 6, 128, 0, 1, -6); for (let k = 0; k < 10; k++) B.box(['#c49374', '#e2b792'], 66, 1.6, 10.5, 0, 7, -64 + k * 12.8, { b: 0 });
    for (const x of [-30, 30]) for (const z of [-66, -6, 54]) { B.cyl(WOOD, 5, 4.4, 66, x, -34, z); B.sph(GOLD, 6, x, 34, z); } for (const x of [-30, 30]) tube(B, GOLD, Array.from({ length: 9 }, (_, k) => [x, 26 - 8 * Math.sin((k % 4) / 4 * Math.PI), -66 + k * 15]), 1.3, 4);
    for (const [x, z, s] of [[-50, 78, 22], [-28, 92, 17], [-46, 74, 0]]) if (s) { B.box(WOOD, s, s, s, x, 0, z); B.box(GOLD, s + 1, 2.4, s + 1, x, s * 0.45, z); }
  });
  P(694, -(half + 170), () => { grow(cottage, 1.35); }, -Math.PI / 2 + 0.2); P(738, -(half + 190), () => { B.cyl(STONE, 14, 12, 8, 0, 0, 0); B.cyl(MARBLE, 4.4, 3.2, 104, 0, 8, 0); B.sph(GOLD, 6, 0, 114, 0); B.tor(GOLD, 12, 1.6, 4, 106, 14, { rx: 0.2 }); for (let k = 0; k < 5; k++) B.lathe(k % 2 ? CREAM : ['#ee7fa2', '#ffa9bd'], [[12.5 - k * 1.7, 0], [10.8 - k * 1.7, 15]], 4, 106 - k * 1.6, 14 + k * 15, { rx: Math.PI / 2 + 0.1 + k * 0.05, seg: 12 }); }, 0.5);
  group(668, -(half + 175), 4, 60, (k) => grow(roundTree, WOOD, GREEN, k ? 0.95 : 1.3)); group(668, half + 160, 3, 48, (k) => grow(cherry, k ? 0.9 : 1.15, CREAM)); group(730, half + 175, 5, 64, (k) => grow(cherry, k ? 0.95 : 1.3, PINK));
  P(704, half + 110, () => grow(drift, 34, LILAC, 14)); spill(746, 1, 28);

  // ---- 7. Spring terraces (905 .. 1060): a stream drops off a crag into a pool and out over the rim
  {
    const f = terrace(1003, -(half + 385), 235), ca = Math.cos(f.a), sa = Math.sin(f.a), w = (x, z) => [f.x + ca * x - sa * z, f.z + sa * x + ca * z]; // x along the road, z towards it
    B.at(f.x, 0, f.z, -f.a, 1, () => {
      crag(B, [[10, -110, 72, 190, 1], [-74, -88, 60, 128, 2], [86, -96, 56, 142, 3], [-118, -40, 40, 66, 4], [128, -48, 38, 74, 0]]);
      for (let k = 0; k < 15; k++) { const a = (k / 15) * TAU; if (k === 0 || k === 14) continue; B.blob(STONE, 13 + (k % 3) * 4, Math.cos(a) * 92, 3, 34 + Math.sin(a) * 60, 1.2, 0.7, 1, { seed: k % 5, rough: 0.3 }); }
      B.at(-140, 0, 40, 0, 1.25, () => grow(willow, 1)); B.at(-70, 128, -88, 1, 0.62, () => grow(cherry, 1.1)); B.at(90, 140, -98, 2, 0.6, () => grow(cypress, 1.3));
      for (const [x, z] of [[-60, 78], [62, 82], [104, 52]]) B.at(x, 0, z, 0, 0.8, () => { for (let k = 0; k < 4; k++) B.tuft(['#5fae86', '#b5e6a0'], 1.5, (k - 1.5) * 14, 0, (k % 2) * 8, { cell: LEAF.reed, h: 1.5 }); });
    });
    const [px, pz] = w(0, 34); pools.push([px, 1.2, pz, 92, 0.66, -f.a]);
    falls.push({ w: 26, path: [[6, 176, -100], [6, 174, -66], [6, 160, -50], [6, 110, -40], [6, 50, -34], [6, 1.5, -24]].map(([x, y, z]) => { const q = w(x, z); return [q[0], y, q[1]]; }), soft: false });
    brook([[96, 40], [140, 22], [180, 52], [226, 44]].map(([x, z]) => w(x, z)), 22);
  }
  // two low stone terraces along the road: a rill runs along the first, one kind of flower fills each
  { const A = half + 92, turf = look.ground.a;
    band(934, 986, [[-A, 9, turf], [-(A + 44), 9, turf]], 1); band(934, 986, [[-(A + 44), 19, turf], [-(A + 104), 19, turf], [-(A + 150), 0, turf]], 1);
    for (const [lat, h] of [[A, 10], [A + 44, 20]]) along(934, 986, 2, -lat, (L, k) => { const q = h * lift((k * 2 + 1) / 52); if (q > 2) B.box(k % 3 ? STONE : MARBLE, L * 0.97, q + (k % 2) * 1.6, 10, 0, 0, 0, { b: 1.6 }); });
    const pt = (i, lat, y) => { const f = ctx.frame(i, -lat); return [f.x, y, f.z]; }; falls.push({ w: 8, soft: false, path: [...Array.from({ length: 16 }, (_, k) => pt(976 - k * 2, A + 23 + Math.sin(k * 0.8) * 5, 9.8)), pt(945, A + 14, 9.8), pt(944.4, A + 4, 9.6), pt(944.1, A - 7, 8), pt(944, A - 11, 1.2)] });
    pools.push([...pt(976, A + 23, 9.9), 15], [...pt(944, A - 18, 1.4), 17]);
    for (const [i, lat, y, R] of [[976, A + 23, 9, 17], [944, A - 18, 0, 19]]) P(i, -lat, () => { for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU + 0.35; near.M.copy(B.M); near.lo = true; near.blob(k % 3 ? STONE : MARBLE, 6 + k % 3, Math.cos(a) * R, y + 1, Math.sin(a) * R, 1.15, 0.65, 1, { seed: k % 5, rough: 0.25 }); } });
    for (let k = 0; k < 11; k++) { P(941 + k * 4, -(A + 70 + (k % 2) * 14), () => B.at(0, 0, 0, 0, 1, () => { B.M.elements[13] += 18; grow(drift, 21, PINK, 7); })); if (k % 3 !== 1) P(949 + k * 2.6, -(A + 37), () => { B.M.elements[13] += 9; grow(drift, 7, LILAC, 3); }); }
  }
  // opposite: stepping stones winding through a drift of one flower
  for (let k = 0; k < 15; k++) { const i = 972 + k * 3.4, lat = half + 118 + Math.sin(k * 0.55) * 26; P(i, lat, () => { B.cyl(k % 3 ? STONE : MARBLE, 15 - (k % 3) * 2, 13 - (k % 3) * 2, 2.6, 0, 0, 0, { seg: 12 }); }); if (k % 2) P(i, lat + 36, () => grow(drift, 20, LILAC, 6)); else P(i, lat - 30, () => grow(drift, 13, LILAC, 4)); }
  group(925, -(half + 170), 4, 60, (k) => grow(roundTree, WOOD, GREEN, k ? 0.95 : 1.3)); group(944, half + 170, 3, 50, (k) => grow(willow, k ? 0.9 : 1.25)); group(1046, half + 175, 3, 50, (k) => grow(roundTree, WOOD, GREEN, k ? 0.95 : 1.25)); group(1052, -(half + 165), 3, 40, (k) => grow(cypress, k ? 1.1 : 1.5));
  P(966, half + 120, () => grow(drift, 36, CREAM, 14)); 

  // ---- 8. Blossom lane (1072 .. 1232): cherry trees in an avenue, with a window towards the castle
  for (let i = 1072; i < 1234; i += 10) for (const s of [-1, 1]) {
    if (s > 0 && i > 1090 && i < 1136) continue; // the view
    const f = ctx.frame(i + (r() - 0.5) * 3, s * (half + 104 + r() * 26)); if (ctx.near(f.x, f.z).d < half + 92) continue;
    B.at(f.x, 0, f.z, r() * TAU, 1.05 + r() * 0.35, () => grow(cherry, 1, i < 1150 ? PINK : ['#f7b3c4', '#fff3ee'], 0.3)); if (r() < 0.6) B.at(f.x, 0, f.z, r() * 6, 0.9, () => grow(drift, 30, PINK, 5));
  }
  P(1112, half + 215, () => balustrade(B, 150)); for (const i of [1096, 1128]) P(i, half + 190, () => { grow(urn, 0, 0, 1.4); grow(ball, 22, 0, 54, 0); }); P(1186, -(half + 178), () => grow(cottage, 1.2), 0.4);

  // ---- vistas: castle, temple isle with rainbow, lighthouse, islands joined by rope bridges
  const cx = 1820, cz = 1520, cy = -165, cs = 1.15, flags = [];
  isle.push({ x: cx, y: cy, z: cz, R: 385, d: 0.8 });
  const V = new B.constructor({ chunk: 3400 }); V.lo = true; // far-off things
  V.at(cx, cy + 15, cz, 0.12, cs, () => { castle(V, flags); for (let k = 0; k < 11; k++) { const a = 0.62 + (k / 10) * 5.05; V.at(Math.cos(a) * 262, 0, Math.sin(a) * 262, a, 0.85 + (k % 3) * 0.2, () => (k % 3 ? cherry(V, 1, PINK) : cypress(V, 1.3))); } });
  const FL = flags.map(([x, y, z, s]) => ({ x: cx + (x * Math.cos(0.12) + z * Math.sin(0.12)) * cs, y: cy + 15 + y * cs, z: cz + (z * Math.cos(0.12) - x * Math.sin(0.12)) * cs, s: 0.7 + s * 0.6, ph: x }));
  const fs = swarm(proto((b) => { b.cyl(GOLD, 0.9, 0.9, 26, 0, 0, 0, { seg: 5 }); b.box(['#ee7fa2', '#ffb1c4'], 26, 11, 1.4, 14, 14, 0, { b: 0 }); }), FL, (it, t, o) => { o.ry = 0.5 + Math.sin(t * 1.6 + it.ph) * 0.25; }); anim.push(fs.update); scene.add(fs.mesh);
  for (const a of [0.5, 2.4, 3.9]) { const c = Math.cos(a), s = Math.sin(a), q = [[344, 15], [380, 14], [406, -20], [412, -80], [416, -160], [418, -215]].map(([d, y]) => [cx + c * d, cy + y, cz + s * d]); q[0].push(0.4); q[1].push(0.8); falls.push({ path: q, w: 24 }); pools.push([cx + c * 344, cy + 15.5, cz + s * 344, 26]); }

  const I = (x, y, z, R, fn, ry = 0, s = 1) => { isle.push({ x, y, z, R }); V.at(x, y + R * 0.045, z, ry, s, fn); return [x, y, z, R]; };
  const trees = (n, R, fn) => { for (let k = 0; k < n; k++) { const a = (k / n) * TAU + 0.5, d = k ? R : 0; V.at(Math.cos(a) * d, 0, Math.sin(a) * d, a * 3, k ? 0.8 : 1.15, () => fn(k)); } };
  // temple isle, straight ahead on the first glide
  I(6250, -150, -330, 330, () => { V.at(0, 0, 0, 0, 2.1, () => pavilion(V)); for (const s of [-1, 1]) { V.at(-60, 0, s * 235, 0, 1.6, () => { cypress(V, 1.4); }); V.at(60, 0, s * 215, 0, 1.6, () => cherry(V, 1)); } });
  falls.push({ w: 34, path: [[-262, 20, 0.4], [-318, 14, 0.8], [-346, -14], [-356, -80], [-362, -190]].map(([x, y, q]) => [6250 + x, -150 + y, -300, q]) }); pools.push([5988, -128, -300, 38]);
  scene.add(farRainbow(7300, -500, Math.PI / 2, 1450));
  I(-2250, -110, 3420, 230, () => { V.at(0, 0, 0, 0, 1.25, () => lighthouse(V)); V.at(110, 0, 70, -0.6, 1.3, () => cottage(V)); V.at(-90, 0, 90, 0, 1.4, () => cypress(V, 1.3)); }, Math.PI);
  // the rope-bridge islands right of the second glide, leading on to the castle
  const a = I(2420, -110, 2920, 150, () => { trees(4, 78, () => roundTree(V, WOOD, GREEN, 1)); }), b2 = I(1880, -60, 2650, 185, () => { cottage(V, 1.4, ['#e58aa6', '#ffbfc9']); V.at(-105, 0, 50, 0, 1.2, () => cherry(V, 1.1)); V.at(80, 0, -100, 1, 1, () => cherry(V, 1.1)); }, 0.7), c = I(1330, -130, 2810, 135, () => trees(3, 62, () => cypress(V, 1.4)));
  const span = (p, q) => { const d = Math.hypot(q[0] - p[0], q[2] - p[2]), ux = (q[0] - p[0]) / d, uz = (q[2] - p[2]) / d; ropeBridge(V, [p[0] + ux * p[3] * 0.96, p[1] + 4, p[2] + uz * p[3] * 0.96], [q[0] - ux * q[3] * 0.96, q[1] + 4, q[2] - uz * q[3] * 0.96]); };
  span(a, b2); span(b2, c); span(b2, [cx, cy + 4, cz, 385]);
  // beside the first glide
  const d1 = I(2250, -120, -760, 170, () => { trees(4, 84, () => cherry(V, 1.2)); }), d2 = I(2830, -170, -620, 105, () => trees(2, 46, () => cypress(V, 1.3))); span(d1, d2);
  I(2600, -150, 720, 140, () => trees(4, 70, () => roundTree(V, WOOD, GREEN, 1.05))); I(3250, -90, 960, 95, () => trees(2, 40, () => cypress(V, 1.4)));
  I(5900, -140, 1750, 170, () => { trees(4, 84, () => cherry(V, 1.2, CREAM)); }); I(5150, -130, 3050, 150, () => trees(4, 74, () => roundTree(V, WOOD, GREEN, 1.1))); I(1000, -150, 4560, 160, () => { trees(4, 78, () => cherry(V, 1.2)); }); I(-1900, -120, 1500, 170, () => { cottage(V, 1.4); V.at(-90, 0, 70, 0, 1.2, () => cypress(V, 1.4)); V.at(60, 0, -95, 0, 1.2, () => cherry(V, 1)); }, -0.6); I(-1700, -160, 300, 120, () => trees(3, 58, () => cypress(V, 1.4)));
  // rocks and ivy breaking up the rim
  for (let i = 6; i < ctx.N; i += 15) for (const s of [-1, 1]) { if (ctx.inZone(i, 'glide', 6) || r() < 0.42) continue; const f = ctx.frame(i, s * (EDGE - 6)); if (ctx.near(f.x, f.z).d < EDGE - 30) continue; V.at(f.x, 0, f.z, r() * 6, 1, () => { if (r() < 0.32) { V.blob(['#a58ccc', '#d8b8b4'], 28 + r() * 16, 0, -66, 0, 1, 1.0, 1, { seed: (r() * 5) | 0, rough: 0.3 }); } shrub(V, 1 + r() * 0.5); }); }
  scene.add(V.build());

  // island ends at the glides: rock lobes and falls instead of a bare cut
  for (const [i, dir] of [[119, 1], [238, -1], [755, 1], [900, -1]]) {
    const g = ctx.frame(i, 0), ca = Math.cos(g.a), sa = Math.sin(g.a), w = (x, z) => [g.x + ca * x * dir - sa * z, g.z + sa * x * dir + ca * z];
    B.lo = true; B.at(g.x, 0, g.z, -g.a, 1, () => { for (let k = 0; k < 17; k++) { const row = k < 8 ? 0 : k < 14 ? 1 : 2, n = [8, 6, 3][row], u = ((k - [0, 8, 14][row]) / (n - 1)) * 2 - 1, R = 46 + r() * 24; if (dir < 0 && (k === 1 || k === 6)) continue; B.blob([['#edc6c2', '#ffefdc'], ['#d5b8de', '#f3d3d0'], ['#b9a5e0', '#dcc0e2']][row], R, dir * (4 - row * 4), [-R - 12, -128, -205][row] - r() * 14, u * [340, 250, 120][row], 0.62, 1.0, 1.15, { seed: k % 5, rough: 0.32 }); } for (let k = 0; k < 7; k++) { const z = (k / 6) * 2 - 1; if (Math.abs(z) > 0.45) B.at(dir * 4, -3, z * 392, r() * 6, 1, () => grow(shrub, 1 + r() * 0.5)); }
      for (let z = -404; z <= 404; z += 21) B.card(['#a2dc92', '#d2f0a6'], 40, -(26 + r() * 24), dir * 5, 2, z, { ry: Math.PI / 2 + (r() - 0.5) * 0.5, sway: -0.6 }); // grass hanging over the lip
    }); B.lo = false;
    if (dir < 0) for (const s of [-1, 1]) brook([[-92, 92], [-62, 74], [-34, 106], [-4, 118]].map(([x, l]) => w(x, s * (half + l))), 26); // springs either side of the landing
  }

  // ---- moving things
  for (const [cA, cB, L] of [[CREAM[1], '#f59ab4', [[900, 210, -760, 1.25], [2500, 150, 2150, 1.2]]], ['#cbb8ff', '#fff4e6', [[3300, 150, -560, 1.3], [1650, 230, 4180, 1.4]]], ['#ffcf7a', '#fff4e6', [[1500, 120, 700, 1.2], [-1500, 190, 2350, 1.3]]]]) {
    const s = swarm(balloonGeo(cA, cB), L.map(([x, y, z, q], k) => ({ x, y, z, s: q, ph: k * 2.6 + x })), (it, t, o) => { o.y = it.y + Math.sin(t * 0.5 + it.ph) * 12; o.x = it.x + Math.sin(t * 0.07 + it.ph) * 40; o.ry = t * 0.05 + it.ph; }); anim.push(s.update); scene.add(s.mesh);
  }
  birds(anim, scene, [{ x: cx, z: cz, R: 460, y: 210, n: 5 }, { x: 1300, z: 2350, R: 230, y: 120, n: 4 }], { tip: '#cfc6f0' });

  // ---- water, glass, islands, clouds
  const pp = [], pi = []; // all pools in one mesh: fans round a centre
  for (const [x, y, z, R, sq = 1, ry = 0] of pools) { const b = pp.length / 3, c = Math.cos(ry), s = Math.sin(ry); pp.push(x, y, z); for (let k = 0; k < 32; k++) { const a = (k / 32) * TAU, u = Math.cos(a) * R, v = Math.sin(a) * R * sq; pp.push(x + u * c + v * s, y, z + v * c - u * s); pi.push(b, b + 1 + ((k + 1) % 32), b + 1 + k); } }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setIndex(pi); scene.add(new THREE.Mesh(pg, waterMaterial(look.water, { scale: 0.35 })));
  scene.add(byDistance(pour(B, near), pour(B, plain), 1600));
  scene.add(new THREE.Mesh(glass.geometry(), paint({ vertexColors: true, transparent: true, opacity: 0.42, depthWrite: false }, { grain: 0, rim: 2 })));
  scene.add(waterfalls(look, falls), ...isles(isle, land));
  // soft spray hides the foot of every fall
  const puffs = mist.flatMap(({ x, z, ux, uz, w }) => [[6, -1.6, 170, -248], [14, 1.5, 180, -252], [24, 0, 230, -276], [-6, 0.4, 150, -214], [34, -2.8, 230, -290], [38, 2.9, 240, -294]].map(([d, l, q, y]) => ({ x: x + ux * d - uz * l * w, y, z: z + uz * d + ux * l * w, w: q })));
  for (const zone of ctx.glide) for (let i = zone.from + 6, k = 0; i < zone.to - 8; i += 7, k++) { const f = ctx.frame(i, (k % 2 ? 1 : -1) * (120 + ((k * 83) % 210))); puffs.push({ x: f.x, y: -215 - ((k * 37) % 60), z: f.z, w: 190 + ((k * 61) % 110) }); } // small clouds slipping by under the gliders
  const cr = mulberry(12); for (let k = 0; k < 900 && puffs.length < 150; k++) { const x = -2600 + cr() * 9400, z = -2000 + cr() * 7400, w = 420 + cr() * 620, d = ctx.dist(x, z); if (d < 470 + w * 0.5 || isle.some((q) => Math.hypot(q.x - x, q.z - z) < q.R + w * 0.42) || puffs.some((q) => Math.hypot(q.x - x, q.z - z) < (q.w + w) * 0.52)) continue; puffs.push({ x, y: SEA + 30 + cr() * 60, z, w }); }
  scene.add(cumulus(look, puffs));
  ctx.mark('castle', cx, cz);
}
