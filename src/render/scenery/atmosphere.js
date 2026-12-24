// Blending for the backdrop: CustomBlending with transparent = false keeps these meshes in the opaque pass, so they are
// painted strictly back to front (renderOrder) before the course and everything solid covers them.
// Everything behind the course: painted sky, sun, cloud banks and layered silhouettes on the horizon.
// The whole group travels with the camera (with a little parallax), so it can never clip or be driven into.
import * as THREE from 'three';
import { ENV, noiseTexture } from './shade.js';
import { mulberry } from './kit.js';

const BEHIND = { transparent: false, blending: THREE.CustomBlending, depthTest: false, depthWrite: false };
export const SUN_DIR = new THREE.Vector3(0.55, 0.62, -0.42).normalize();

export function makeSky(look) {
  const s = look.sky;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(s.top) }, mid: { value: new THREE.Color(s.mid) }, bot: { value: new THREE.Color(s.bot) },
      glow: { value: new THREE.Color(s.glow) }, cloud: { value: new THREE.Color(s.wisp || '#ffffff') }, uTime: ENV.uTime, uNoise: { value: noiseTexture() },
      sunDir: { value: new THREE.Vector3(...(s.sunDir || [0.55, 0.36, -0.42])).normalize() }, sunCol: { value: new THREE.Color(s.sunCol || '#fffbe8') },
      wisps: { value: s.wisps ?? 0.6 }, sunSize: { value: s.sunSize ?? 1 }, stars: { value: s.stars ? 1 : 0 }, aurora: { value: s.aurora ? 1 : 0 }, moon: { value: s.moon ? 1 : 0 },
    },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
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
        if (moon > 0.5) { vec2 q = (v.xz - sunDir.xz) * 16.0; c = mix(c, sunCol * 0.90, smoothstep(R, R + 0.00022, sd) * smoothstep(0.52, 0.62, texture2D(uNoise, q * 0.35 + 0.2).r) * 0.8); }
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
  m.renderOrder = -30; m.frustumCulled = false;
  return m;
}

// ------------------------------------------------------------------ cumulus: painted once, coloured per course
let _cloudTex;
/** 2 x 2 atlas. Red = how sunlit each spot is (mixes cloud.under -> cloud.lit), alpha = shape. */
export function cloudTexture() {
  if (_cloudTex) return _cloudTex;
  const W = 1024, H = 512, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), r = mulberry(2024);
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * 512, oy = (k >> 1) * 256, base = oy + 214, wide = [190, 150, 215, 120][k], tall = [120, 140, 78, 96][k];
    const P = [];
    for (let i = 0; i < 26; i++) { const u = r() * 2 - 1, env = Math.pow(1 - u * u, 0.65), rad = (20 + 36 * env * (0.55 + r() * 0.6)); P.push([ox + 256 + u * wide, base - rad * 0.7 - r() * Math.max(0, tall * env - rad), rad]); }
    P.sort((a, b) => a[1] - b[1]); // back (top) to front (bottom)
    c.save(); c.beginPath(); c.rect(ox + 2, oy + 2, 508, 252); c.clip();
    for (const [x, y, q] of P) { // each billow: bright crown, soft shaded belly
      const g = c.createRadialGradient(x - q * 0.28, y - q * 0.42, q * 0.1, x, y, q);
      g.addColorStop(0, 'rgb(255,0,0)'); g.addColorStop(0.55, 'rgb(236,0,0)'); g.addColorStop(1, 'rgb(150,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill();
    }
    // flat, shaded base that fades into haze
    c.globalCompositeOperation = 'source-atop';
    const g = c.createLinearGradient(0, base - 70, 0, base + 14); g.addColorStop(0, 'rgba(90,0,0,0)'); g.addColorStop(1, 'rgba(40,0,0,0.85)');
    c.fillStyle = g; c.fillRect(ox, oy, 512, 256);
    c.globalCompositeOperation = 'destination-out';
    const f = c.createLinearGradient(0, base - 14, 0, base + 16); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(0,0,0,1)');
    c.fillStyle = f; c.fillRect(ox, base - 14, 512, oy + 256 - base + 14);
    c.restore();
  }
  _cloudTex = new THREE.CanvasTexture(cv); _cloudTex.anisotropy = 4; _cloudTex.premultiplyAlpha = false;
  return _cloudTex;
}
export function cloudMaterial({ lit = '#ffffff', under = '#c9c2ee', haze = '#ffffff', hazeK = 0.25, opacity = 1 } = {}, opts = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, ...opts,
    uniforms: { map: { value: cloudTexture() }, lit: { value: new THREE.Color(lit) }, under: { value: new THREE.Color(under) }, haze: { value: new THREE.Color(haze) }, hazeK: { value: hazeK }, op: { value: opacity } },
    vertexShader: 'attribute float far; varying vec2 vUv; varying float vF; void main(){ vUv = uv; vF = far; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform sampler2D map; uniform vec3 lit, under, haze; uniform float hazeK, op; varying vec2 vUv; varying float vF;
      void main(){ vec4 t = texture2D(map, vUv); vec3 c = mix(under, lit, smoothstep(0.12, 0.95, t.r)); c = mix(c, haze, clamp(hazeK + vF * 0.5, 0.0, 1.0)); gl_FragColor = vec4(c, t.a * op);
      #include <colorspace_fragment>
      }`,
  });
}
/** A ring of painted cumulus around the viewer. look.clouds: {n, lit, under, y:[lo,hi] (height as a fraction of distance), size, hazeK, seed} */
function cumulusRing(def, hazeCol) {
  const { n = 20, y = [0.10, 0.42], size = 1, seed = 5 } = def, r = mulberry(seed), pos = [], uv = [], far = [], idx = [];
  const list = Array.from({ length: n }, (_, i) => ({ a: ((i + r() * 0.8) / n) * Math.PI * 2, h: y[0] + (y[1] - y[0]) * Math.pow(r(), 1.4), k: Math.floor(r() * 4), s: 0.7 + r() * 0.7, f: r() < 0.5 ? -1 : 1 })).sort((p, q) => p.h - q.h);
  for (const q of list) {
    const R = 6200, x = Math.cos(q.a) * R, z = Math.sin(q.a) * R, H = q.h * R, w = (900 + q.h * 2600) * q.s * size, t = w * 0.5, tx = -Math.sin(q.a) * w * 0.5 * q.f, tz = Math.cos(q.a) * w * 0.5 * q.f, b = pos.length / 3, u0 = (q.k % 2) * 0.5, v0 = q.k < 2 ? 0.5 : 0;
    pos.push(x - tx, H, z - tz, x + tx, H, z + tz, x + tx, H + t, z + tz, x - tx, H + t, z - tz);
    uv.push(u0, v0, u0 + 0.5, v0, u0 + 0.5, v0 + 0.5, u0, v0 + 0.5); const f = Math.max(0, 1 - q.h / 0.25); far.push(f, f, f, f);
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('far', new THREE.Float32BufferAttribute(far, 1)); g.setIndex(idx);
  const m = new THREE.Mesh(g, cloudMaterial({ ...def, haze: def.haze || hazeCol }, BEHIND));
  m.renderOrder = -28; m.frustumCulled = false;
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
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, ...BEHIND }));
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
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, depthWrite: false, depthTest: false, fog: false }));
  m.renderOrder = order; m.frustumCulled = false; return m;
}

/** Sky, clouds and horizon in one group. follow(camera) keeps them centred on the viewer. */
export function makeAtmosphere(look, cx, cz) {
  const group = new THREE.Group(), sky = makeSky(look), ring = new THREE.Group();
  group.add(sky, ring);
  if (look.clouds !== false) { const c = cumulusRing(look.clouds || {}, look.sky.bot); ring.add(c); ring.userData.clouds = c; }
  const hz = new THREE.Group(); group.add(hz);
  (look.horizon || []).forEach((L, i) => hz.add(horizonLayer(L, look.fog[0], -20 + i)));
  return {
    group,
    update(t) { ring.rotation.y = t * 0.0016; },
    follow(cam) { const p = cam.position; sky.position.set(p.x, 0, p.z); ring.position.copy(sky.position); hz.position.set(cx + (p.x - cx) * 0.93, 0, cz + (p.z - cz) * 0.93); },
  };
}
