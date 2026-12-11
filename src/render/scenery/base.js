// Sky, ground, road, ribbons, pads, item boxes, ambient particles and clouds.
import * as THREE from 'three';
import { PAL, tex, mulberry, toonMat, Builder } from './kit.js';

// ------------------------------------------------------------------ sky
export function makeSky(look, time) {
  const s = look.sky;
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new THREE.Color(s.top) }, mid: { value: new THREE.Color(s.mid) }, bot: { value: new THREE.Color(s.bot) },
      glow: { value: new THREE.Color(s.glow) }, time: { value: 0 }, sunDir: { value: new THREE.Vector3(0.55, 0.42, -0.35).normalize() },
      stars: { value: s.stars ? 1 : 0 }, aurora: { value: s.aurora ? 1 : 0 }, moon: { value: s.moon ? 1 : 0 },
    },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot; uniform vec3 glow; uniform float time; uniform vec3 sunDir;
      uniform float stars; uniform float aurora; uniform float moon; varying vec3 d;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      void main(){
        float h = d.y;
        vec3 c = mix(bot, mid, smoothstep(-0.05, 0.22, h));
        c = mix(c, top, smoothstep(0.18, 0.85, h));
        float sd = max(dot(normalize(d), sunDir), 0.0);
        c += glow * (pow(sd, 6.0) * 0.28 + pow(sd, 120.0) * 0.5);
        if (moon > 0.5) { float m = smoothstep(0.9965, 0.9975, sd); c = mix(c, vec3(1.0,0.96,0.85), m); c += glow*0.15*pow(sd,40.0); }
        else { c = mix(c, vec3(1.0,0.99,0.92), smoothstep(0.9985, 0.9992, sd)); }
        if (stars > 0.5) {
          vec3 q = floor(d*140.0); float r = hash(q); float tw = 0.6 + 0.4*sin(time*2.0 + r*60.0);
          c += vec3(1.0,0.95,1.0) * step(0.9965, r) * tw * smoothstep(0.05, 0.4, h);
        }
        if (aurora > 0.5) {
          float az = atan(d.z, d.x);
          float w = sin(az*4.0 + sin(az*2.0 + time*0.25)*2.0 + time*0.18)*0.5 + 0.5;
          float w2 = sin(az*7.0 - time*0.2 + 1.7)*0.5 + 0.5;
          float band = smoothstep(0.10, 0.28, h) * (1.0 - smoothstep(0.28, 0.7, h));
          vec3 ac = mix(vec3(0.5,1.0,0.82), vec3(0.78,0.66,1.0), w2);
          c = mix(c, ac, band * (0.18 + 0.32*w) );
        }
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(6500, 32, 16), mat);
  m.renderOrder = -10; m.frustumCulled = false;
  m.userData.update = (t) => { mat.uniforms.time.value = t; };
  return m;
}

// ------------------------------------------------------------------ tileable textures
function wrapDraw(w, h, fn) { for (let dx = -w; dx <= w; dx += w) for (let dy = -h; dy <= h; dy += h) fn(dx, dy); }
function blob(ctx, x, y, r, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, hexRgba(col, 1)); g.addColorStop(1, hexRgba(col, 0));
  ctx.globalAlpha = a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
}
const rgb = (hex, a = 1) => { const c = new THREE.Color(hex).convertLinearToSRGB(); return `rgba(${Math.round(c.r * 255)},${Math.round(c.g * 255)},${Math.round(c.b * 255)},${a})`; };
const hexRgba = (hex, a = 1) => { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; };

export function groundTexture(g) {
  const S = 512, r = mulberry(11);
  return tex(S, S, (ctx, w, h) => {
    ctx.fillStyle = g.a; ctx.fillRect(0, 0, w, h);
    const soft = (col, n, rad, a) => { for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, rr = rad * (0.6 + r() * 0.8); wrapDraw(w, h, (dx, dy) => blob(ctx, x + dx, y + dy, rr, col, a)); } };
    switch (g.kind) {
      case 'meadow':
        soft(g.b, 14, 90, 0.8); soft('#98d98c', 10, 70, 0.35);
        for (let i = 0; i < 46; i++) { // daisies
          const x = r() * w, y = r() * h; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
          ctx.fillStyle = i % 3 ? '#ffe36e' : '#ff8fc7'; ctx.beginPath(); ctx.arc(x, y, 2, 0, 7); ctx.fill();
        }
        break;
      case 'canyon':
        soft(g.b, 12, 100, 0.8);
        ctx.strokeStyle = hexRgba(g.dot, 0.35); ctx.lineWidth = 3;
        for (let k = 0; k < 9; k++) { ctx.beginPath(); const y0 = (k + 0.5) * h / 9; for (let x = 0; x <= w; x += 8) ctx.lineTo(x, y0 + Math.sin(x / w * 6.283 * 2 + k) * 10); ctx.stroke(); }
        ctx.fillStyle = hexRgba(g.dot, 0.5); for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.ellipse(r() * w, r() * h, 3 + r() * 3, 2 + r() * 2, 0, 0, 7); ctx.fill(); }
        break;
      case 'frosty':
        soft(g.b, 16, 90, 0.9); soft('#d4e8ff', 8, 80, 0.5);
        ctx.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const x = r() * w, y = r() * h; ctx.fillRect(x - 3, y - 0.6, 6, 1.2); ctx.fillRect(x - 0.6, y - 3, 1.2, 6); }
        break;
      case 'neon': {
        soft(g.b, 12, 100, 0.8);
        ctx.strokeStyle = 'rgba(127,243,255,0.28)'; ctx.lineWidth = 2;
        for (let k = 0; k <= w; k += 64) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(255,143,208,0.45)'; ctx.lineWidth = 4;
        for (let k = 0; k <= w; k += 256) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k, h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(0, k); ctx.lineTo(w, k); ctx.stroke(); }
        break;
      }
      case 'sea':
        soft(g.b, 14, 90, 0.7);
        ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; wrapDraw(w, h, (dx, dy) => { ctx.beginPath(); ctx.arc(x + dx, y + dy + 12, 14, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }); }
        break;
      default: // cloud floor
        soft('#ffffff', 18, 120, 0.95); soft('#ffe2f0', 6, 110, 0.28); soft('#e6dcff', 6, 110, 0.28);
    }
  }, true);
}

export function vergeTexture(look) {
  const v = look.verge, kind = look.ground.kind;
  return tex(64, 128, (ctx, w, h) => {
    ctx.fillStyle = v.a; ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = v.b; ctx.fillRect(0, h / 2, w, h / 2); // mowed stripes
    if (kind === 'neon') { ctx.fillStyle = 'rgba(127,243,255,0.5)'; ctx.fillRect(0, 0, w, 4); ctx.fillRect(0, h / 2, w, 3); }
    // fade the outer edge into the ground colour
    const g = ctx.createLinearGradient(0, 0, w, 0);
    const gc = look.ground.a;
    g.addColorStop(0, hexRgba(gc, 0)); g.addColorStop(0.55, hexRgba(gc, 0)); g.addColorStop(1, hexRgba(gc, 1));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }, true);
}

export function roadTexture(th, look) {
  return tex(128, 128, (ctx, w, h) => {
    ctx.fillStyle = th.road; ctx.fillRect(0, 0, w, h);
    const r = mulberry(9);
    for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.06})`; ctx.fillRect(r() * w, r() * h, 2, 2); }
    for (let i = 0; i < 160; i++) { ctx.fillStyle = 'rgba(74,45,92,0.06)'; ctx.fillRect(r() * w, r() * h, 2, 2); }
    // soft lighter lanes where karts drive
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(w * 0.18, 0, w * 0.2, h); ctx.fillRect(w * 0.62, 0, w * 0.2, h);
    ctx.fillStyle = th.roadLine;
    ctx.globalAlpha = 0.85;
    rrect(ctx, w / 2 - 3, 6, 6, h / 2 - 12, 3); // centre dash
    ctx.globalAlpha = 1;
    rrect(ctx, 7, -2, 5, h + 4, 2); rrect(ctx, w - 12, -2, 5, h + 4, 2); // edge lines
  }, true);
}
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); ctx.fill(); }

export function waterTextures(wt) {
  const base = tex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = wt.deep; ctx.fillRect(0, 0, w, h);
    const r = mulberry(31);
    for (let i = 0; i < 12; i++) { const x = r() * w, y = r() * h; wrapDraw(w, h, (dx, dy) => blob(ctx, x + dx, y + dy, 70, wt.light, 0.25)); }
    ctx.strokeStyle = hexRgba(wt.light, 0.75); ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 22; i++) { const x = r() * w, y = r() * h; wrapDraw(w, h, (dx, dy) => { ctx.beginPath(); ctx.arc(x + dx, y + dy + 10, 16, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }); }
  }, true);
  const over = tex(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    const r = mulberry(77);
    ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h; wrapDraw(w, h, (dx, dy) => { ctx.beginPath(); ctx.arc(x + dx, y + dy + 8, 11, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }); }
    ctx.fillStyle = '#fff'; for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h; ctx.fillRect(x - 1.5, y - 1.5, 3, 3); }
  }, true);
  return { base, over };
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

// ------------------------------------------------------------------ ground (with holes for glide gaps)
export function makeGround(ctx, look, size, cx, cz, holes) {
  const shape = new THREE.Shape();
  const h = size / 2;
  // shape y = -z
  shape.moveTo(cx - h, -(cz - h)); shape.lineTo(cx + h, -(cz - h)); shape.lineTo(cx + h, -(cz + h)); shape.lineTo(cx - h, -(cz + h)); shape.closePath();
  for (const poly of holes) {
    const p = new THREE.Path();
    poly.forEach(([x, z], i) => (i ? p.lineTo(x, -z) : p.moveTo(x, -z)));
    p.closePath();
    shape.holes.push(p);
  }
  const g = new THREE.ShapeGeometry(shape);
  const t = groundTexture(look.ground);
  const tile = look.ground.kind === 'cloud' ? 2600 : 900;
  t.repeat.set(1 / tile, 1 / tile);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t }));
  m.rotation.x = -Math.PI / 2;
  return { mesh: m, tex: t };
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
    ctx.font = '900 104px "Barlow Condensed", system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 12; ctx.strokeStyle = PAL.plum; ctx.lineJoin = 'round'; ctx.strokeText('?', w / 2, h / 2 + 6);
    ctx.fillStyle = '#ffe36e'; ctx.fillText('?', w / 2, h / 2 + 6);
  });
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

// ------------------------------------------------------------------ puffy clouds (one merged mesh that drifts)
export function cloudLayer(look, cx, cz, span, { count = 16, low = 560, high = 360, tint = '#ffffff', under = '#e6dcff', skip = false } = {}) {
  const grp = new THREE.Group();
  if (skip) return { group: grp, update() {} };
  const b = new Builder({ chunk: 1e9 });
  const r = mulberry(7);
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2, R = span * (0.3 + r() * 0.7) + 500;
    const x = Math.cos(a) * R, z = Math.sin(a) * R, y = low + r() * high, sc = 0.8 + r() * 0.9;
    b.at(x, y, z, r() * 3, sc, () => {
      const n = 4 + Math.floor(r() * 3);
      for (let j = 0; j < n; j++) {
        const k = 40 + r() * 36, dx = (j - n / 2) * 62;
        b.sph(under, k * 0.95, dx, -k * 0.35, 0, 1.15, 0.7, 1);
        b.sph(tint, k, dx, 0, r() * 20 - 10, 1.2, 0.95, 1);
        if (j % 2) b.sph(tint, k * 0.7, dx + 20, k * 0.6, 0, 1, 1, 1);
      }
    });
  }
  grp.add(b.build());
  grp.position.set(cx, 0, cz);
  return { group: grp, update(t) { grp.rotation.y = t * 0.004; } };
}
