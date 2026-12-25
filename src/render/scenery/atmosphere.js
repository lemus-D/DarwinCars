// Blending for the backdrop: CustomBlending with transparent = false keeps these meshes in the opaque pass, so they are
// painted strictly back to front (renderOrder) before the course and everything solid covers them.
// Everything behind the course: painted sky, sun, cloud banks and layered silhouettes on the horizon.
// The whole group travels with the camera (with a little parallax), so it can never clip or be driven into.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ENV, noiseTexture } from './shade.js';
import { mulberry } from './kit.js';

const BEHIND = { transparent: false, blending: THREE.CustomBlending, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false }; // the canvas itself stays opaque
// The backdrop lies on the far plane and is drawn after everything solid, so nothing is painted that ends up hidden.
const FAR = 'gl_Position.z = gl_Position.w * 0.999999;';
const atFar = (m) => { m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n' + FAR); }; m.customProgramCacheKey = () => 'dc:far'; return m; };
export const SUN_DIR = new THREE.Vector3(0.55, 0.62, -0.42).normalize();

function makeSky(look) {
  const s = look.sky;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(s.top) }, mid: { value: new THREE.Color(s.mid) }, bot: { value: new THREE.Color(s.bot) },
      glow: { value: new THREE.Color(s.glow) }, cloud: { value: new THREE.Color(s.wisp || '#ffffff') }, uTime: ENV.uTime, uNoise: { value: noiseTexture() },
      sunDir: { value: new THREE.Vector3(...(s.sunDir || [0.55, 0.36, -0.42])).normalize() }, sunCol: { value: new THREE.Color(s.sunCol || '#fffbe8') },
      wisps: { value: s.wisps ?? 0.6 }, sunSize: { value: s.sunSize ?? 1 }, stars: { value: s.stars ? 1 : 0 }, aurora: { value: s.aurora ? 1 : 0 }, moon: { value: s.moon ? 1 : 0 },
    },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); ' + FAR + ' }',
    fragmentShader: `
      uniform vec3 top, mid, bot, glow, cloud, sunDir, sunCol; uniform float uTime, wisps, sunSize, stars, aurora, moon; uniform sampler2D uNoise; varying vec3 d;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        vec3 v = normalize(d); float h = v.y;
        vec3 c = mix(bot, mid, smoothstep(-0.02, 0.20, h));
        c = mix(c, top, smoothstep(0.14, 0.72, h));
        float sd = max(dot(v, sunDir), 0.0);
        c = mix(c, glow, pow(sd, 5.0) * 0.30 + pow(sd, 40.0) * 0.35);
        if (wisps > 0.0 && h > 0.02) { // long brushed high cloud
          vec2 p = v.xz / (h + 0.16);
          float n = texture2D(uNoise, p * vec2(0.055, 0.15) + uTime * 0.0006).r * 0.62 + texture2D(uNoise, p.yx * vec2(0.21, 0.12) - uTime * 0.0009).r * 0.38;
          c = mix(c, cloud, smoothstep(0.50, 0.80, n) * wisps * smoothstep(0.03, 0.22, h) * (1.0 - 0.5 * smoothstep(0.6, 1.0, h)));
        }
        float R = 1.0 - 0.0011 * sunSize * sunSize;
        c = mix(c, sunCol, smoothstep(R, R + 0.00022, sd) * step(0.01, sunSize));
        if (moon > 0.5) { vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), sunDir)); vec2 q = vec2(dot(v, mx), dot(v, cross(sunDir, mx))) * 16.0; c = mix(c, sunCol * 0.90, smoothstep(R, R + 0.00022, sd) * smoothstep(0.52, 0.62, texture2D(uNoise, q * 0.35 + 0.2).r) * 0.8); }
        if (stars > 0.5) {
          vec3 q = v * 120.0, id = floor(q); float r = hash(id); vec3 o = fract(q) - 0.5;
          float tw = 0.55 + 0.45 * sin(uTime * (1.0 + r * 2.0) + r * 60.0);
          c += vec3(1.0,0.95,1.0) * step(0.985, r) * smoothstep(0.34, 0.05, length(o)) * tw * smoothstep(0.08, 0.4, h);
        }
        if (aurora > 0.5) {
          float az = atan(v.z, v.x), w = az * 1.5 + 0.5 * sin(az * 2.0 + uTime * 0.05);
          float fold = texture2D(uNoise, vec2(w * 0.16, uTime * 0.004)).r, ray = texture2D(uNoise, vec2(w * 1.9, 0.2 + uTime * 0.006)).r;
          float y0 = 0.17 + 0.16 * fold, a = smoothstep(y0, y0 + 0.03, h) * (1.0 - smoothstep(y0 + 0.05, y0 + 0.34, h));
          c = mix(c, mix(vec3(0.42,1.0,0.80), vec3(0.72,0.55,1.0), smoothstep(y0 + 0.03, y0 + 0.24, h)), a * (0.30 + 0.55 * ray) * 0.8);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(7600, 32, 20), mat);
  m.renderOrder = 970; m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ cumulus: painted once, coloured per course
// Six clouds, each a few round lobes [x, height above the base, radius] on a 512 x 256 card, standing on a flat base.
// folds: which lobes get a soft crease under them.
const CLOUDS = [
  { lobes: [[60, 24, 24], [112, 46, 44], [178, 84, 60], [262, 118, 78], [344, 82, 60], [404, 46, 42], [452, 24, 24]], folds: [2, 4] },
  { lobes: [[64, 20, 20], [118, 34, 33], [196, 52, 48], [288, 66, 56], [368, 42, 40], [436, 25, 25]], folds: [2] },
  { lobes: [[98, 34, 33], [152, 80, 54], [212, 136, 66], [282, 98, 62], [348, 54, 48], [408, 29, 29]], folds: [1, 3] },
  { lobes: [[150, 21, 21], [196, 40, 37], [258, 62, 56], [320, 40, 38], [366, 23, 23]], folds: [1] },
  { lobes: [[62, 24, 24], [108, 48, 42], [172, 92, 60], [246, 62, 50], [326, 106, 64], [398, 60, 47], [450, 27, 27]], folds: [2, 5] },
  { lobes: [[186, 24, 24], [238, 40, 37], [298, 30, 29], [344, 17, 17]], folds: [] },
];
let _cloudTex;
/** 2 x 3 atlas. Red = how sunlit each spot is (mixes cloud.under -> cloud.lit), alpha = shape. */
function cloudTexture() {
  if (_cloudTex) return _cloudTex;
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 768;
  const c = cv.getContext('2d'), BASE = 232, tone = (v) => `rgb(${v},0,0)`;
  CLOUDS.forEach(({ lobes, folds }, k) => {
    const a = lobes[0], b = lobes[lobes.length - 1];
    // the whole cloud as one outline, moved by dx, dy and with every lobe a little smaller
    const outline = (dx = 0, dy = 0, less = 0) => {
      c.beginPath(); for (const [x, h, r] of lobes) { const q = r - Math.min(less, r * 0.4); c.moveTo(x + dx + q, BASE - h + dy); c.arc(x + dx, BASE - h + dy, q, 0, 7); }
      c.fill();
      c.beginPath(); c.moveTo(a[0] + dx, BASE + dy); for (const [x, h] of lobes) c.lineTo(x + dx, BASE - h + dy); c.lineTo(b[0] + dx, BASE + dy); c.fill(); // the body between them
    };
    c.save(); c.translate((k % 2) * 512, (k >> 1) * 256); c.beginPath(); c.rect(2, 2, 508, BASE - 2); c.clip();
    c.fillStyle = tone(84); outline();
    c.globalCompositeOperation = 'source-atop';
    for (let e = 0; e < 5; e++) { c.fillStyle = tone(100 + e * 13); outline(-4 - e * 1.2, -12 - e * 3, 1); } // half tone, its edge brushed out in a few steps
    for (let e = 0; e < 5; e++) { c.fillStyle = tone(178 + e * 19); outline(-10 - e * 1.6, -36 - e * 4, 4); } // sunlit crowns
    // a crease where one lobe sits in front of the next: a crescent that thins out at both ends
    for (const f of folds) {
      const [x, h, r] = lobes[f], side = x < 256 ? 1 : -1, y = BASE - h, A = (deg) => (side > 0 ? -deg : deg - 180) * (Math.PI / 180);
      const p = (deg, q) => [x + Math.cos(A(deg)) * q, y + Math.sin(A(deg)) * q], from = 84, to = -8, mid = (from + to) / 2;
      for (const [w, t] of [[13, 196], [7, 164]]) { c.fillStyle = tone(t); c.beginPath(); c.moveTo(...p(from, r * 0.97)); c.quadraticCurveTo(...p(mid, r * 1.36), ...p(to, r * 0.97)); c.quadraticCurveTo(...p(mid, r * 1.36 - w * 2), ...p(from, r * 0.97)); c.fill(); }
    }
    // the base melts into the haze
    c.globalCompositeOperation = 'destination-out';
    const fade = c.createLinearGradient(0, BASE - 16, 0, BASE); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = fade; c.fillRect(0, BASE - 16, 512, 16);
    c.restore();
  });
  _cloudTex = new THREE.CanvasTexture(cv); _cloudTex.anisotropy = 4; _cloudTex.premultiplyAlpha = false;
  return _cloudTex;
}
function cloudMaterial({ lit = '#ffffff', under = '#c9c2ee', haze = '#ffffff', hazeK = 0.25, opacity = 1 } = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...opts,
    uniforms: { map: { value: cloudTexture() }, lit: { value: new THREE.Color(lit) }, under: { value: new THREE.Color(under) }, haze: { value: new THREE.Color(haze) }, hazeK: { value: hazeK }, op: { value: opacity } },
    vertexShader: 'attribute float far; varying vec2 vUv; varying float vF; void main(){ vUv = uv; vF = far; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); ' + FAR + ' }',
    fragmentShader: `uniform sampler2D map; uniform vec3 lit, under, haze; uniform float hazeK, op; varying vec2 vUv; varying float vF;
      void main(){ vec4 t = texture2D(map, vUv); vec3 c = mix(under, lit, smoothstep(0.12, 0.95, t.r)); c = mix(c, haze, clamp(hazeK + vF * 0.5, 0.0, 1.0)); gl_FragColor = vec4(c, t.a * op);
      #include <colorspace_fragment>
      }`,
  });
}
/** A ring of painted cumulus around the viewer. look.clouds: {n, lit, under, y:[lo,hi] (height as a fraction of distance), size, hazeK, seed} */
function cumulusRing(def, hazeCol) {
  const { n = 20, y = [0.10, 0.42], size = 1, seed = 5 } = def, r = mulberry(seed), pos = [], uv = [], far = [], idx = [];
  const list = Array.from({ length: n }, (_, i) => ({ a: ((i + r() * 0.8) / n) * Math.PI * 2, h: y[0] + (y[1] - y[0]) * Math.pow(r(), 1.4), k: (i * 2 + Math.floor(r() * 2)) % 6, s: 0.55 + Math.pow(r(), 1.6) * 1.15, f: r() < 0.5 ? -1 : 1 })).sort((p, q) => p.h - q.h);
  for (const q of list) {
    const R = 6200, x = Math.cos(q.a) * R, z = Math.sin(q.a) * R, H = q.h * R, w = (900 + q.h * 2600) * q.s * size, t = w * 0.5, tx = -Math.sin(q.a) * w * 0.5 * q.f, tz = Math.cos(q.a) * w * 0.5 * q.f, b = pos.length / 3, u0 = (q.k % 2) * 0.5, v0 = 1 - ((q.k >> 1) + 1) / 3;
    pos.push(x - tx, H, z - tz, x + tx, H, z + tz, x + tx, H + t, z + tz, x - tx, H + t, z - tz);
    uv.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v0 + 1 / 3, u0, v0 + 1 / 3); const f = Math.max(0, 1 - q.h / 0.25); far.push(f, f, f, f);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('far', new THREE.Float32BufferAttribute(far, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, cloudMaterial({ ...def, haze: def.haze || hazeCol }, BEHIND));
  m.renderOrder = 972; m.frustumCulled = false;
  return m;
}

/**
 * Horizon silhouettes. look.horizon = [layer, ...] far to near:
 *   { R: distance, top: colour of the crest, bot: colour at the foot (default fog colour), h: (a, noise) => height in units,
 *     seg: samples round the circle, y0: foot height }
 *   or a painted strip: { R, height, paint(c, w, h, rnd), px: [4096, 512] } drawn on a transparent canvas that wraps the horizon once
 *     (y = 0 is the top of the canvas; keep x = 0 and x = w matching).
 * `a` is the angle 0..2pi; noise(k, seed) gives smooth 0..1 noise that closes on itself after a full turn (k = bumps per turn).
 */
function horizonLayer(L, fogCol, order) {
  const R = L.R || 5200;
  if (L.paint) {
    const [w, h] = L.px || [4096, 512], cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    L.paint(cv.getContext('2d'), w, h, mulberry(L.seed || 3));
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    const H = L.height || 1400, g = new THREE.CylinderGeometry(R, R, H, 96, 1, true).translate(0, H / 2 + (L.y0 || 0), 0);
    const m = new THREE.Mesh(g, atFar(new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, ...BEHIND })));
    m.renderOrder = order; m.frustumCulled = false; return m;
  }
  const seg = L.seg || 420, T = Math.PI * 2, pos = [], col = [], idx = [], ct = new THREE.Color(L.top), cb = new THREE.Color(L.bot || fogCol);
  const noise = (k, s = 0) => (a) => { const u = (a / T) * k, i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f), q = (j) => { const v = Math.sin((((j % k) + k) % k) * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); }; return q(i) * (1 - e) + q(i + 1) * e; };
  for (let i = 0; i <= seg; i++) {
    const a = (i / seg) * T, x = Math.cos(a) * R, z = Math.sin(a) * R, h = L.h(a % T, (k, s) => noise(k, s)(a % T));
    const y0 = L.y0 ?? -40; pos.push(x, y0, z, x, y0 + (h - y0) * 0.55, z, x, h, z);
    for (const k of [0, 0.6, 1]) col.push(cb.r + (ct.r - cb.r) * k, cb.g + (ct.g - cb.g) * k, cb.b + (ct.b - cb.b) * k);
    if (i < seg) { const b = i * 3; idx.push(b, b + 1, b + 3, b + 1, b + 4, b + 3, b + 1, b + 2, b + 4, b + 2, b + 5, b + 4); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, atFar(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false, fog: false })));
  m.renderOrder = order; m.frustumCulled = false; return m;
}

/** Sky, clouds and horizon in one group. follow(camera) keeps them centred on the viewer. */
export function makeAtmosphere(look, cx, cz) {
  const group = new THREE.Group(), sky = makeSky(look), ring = new THREE.Group();
  group.add(sky, ring);
  if (look.clouds !== false) { const c = cumulusRing(look.clouds || {}, look.sky.bot); ring.add(c); ring.userData.clouds = c; }
  const hz = new THREE.Group(); group.add(hz);
  const layers = (look.horizon || []).map((L, i) => horizonLayer(L, look.fog[0], 980 + i));
  if (layers.length > 1 && look.horizon.every((L) => !L.paint)) { // plain silhouettes: one mesh, far to near
    const all = layers[0]; all.geometry = mergeGeometries(layers.map((m) => m.geometry)); hz.add(all);
  } else if (layers.length) hz.add(...layers);
  return {
    group,
    update(t) { ring.rotation.y = t * 0.0016; },
    follow(cam) { const p = cam.position; sky.position.set(p.x, 0, p.z); ring.position.copy(sky.position); hz.position.set(cx + (p.x - cx) * 0.93, 0, cz + (p.z - cz) * 0.93); },
  };
}
