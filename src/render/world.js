// 3D track scene. Physics (x, y) maps to three.js (x, 0, y).
// Art direction: candy pastel. Static props are merged per map chunk (see scenery/kit.js); repeated
// animated props are instanced. Decor lives in scenery/*.js; this file assembles the course.
import * as THREE from 'three';
import { LOOK } from './scenery/look.js';
import { Builder, makeCtx, makeAtlas, softGrad, tex, PAL, PASTELS } from './scenery/kit.js';
import {
  makeSky, makeGround, ribbonGeo, roadTexture, vergeTexture, waterTextures, boostPads, itemBoxes, particles, cloudLayer,
} from './scenery/base.js';
import { startGate, grandstands, fenceRun, bunting, chevrons, itemArches, balloons } from './scenery/dressing.js';
import { waterZone, glideZone, pit, holePoly } from './scenery/zones.js';
import { meadow, canyon, frosty } from './scenery/themes1.js';
import { neon, lagoon, sky as skyTheme } from './scenery/themes2.js';

const THEMES = { meadow, canyon, frosty, neon, lagoon, sky: skyTheme };
const CAP = { meadow: PAL.gum, canyon: PAL.peachD, frosty: PAL.skyD, neon: '#7ff3ff', lagoon: PAL.mintD, sky: PAL.lilacD };
const FLOAT = {
  meadow: { color: '#ffd6ea', tint2: '#ffffff', n: 1300, size: 5, fall: 14, sway: 26 },
  canyon: { color: '#fff0c8', tint2: '#ffd2b0', n: 1100, size: 4, fall: 10, rise: true, sway: 30 },
  frosty: { color: '#ffffff', tint2: '#dff0ff', n: 2400, size: 5, fall: 38, sway: 20 },
  neon: { color: '#ff9fd6', tint2: '#8ff3ff', n: 1500, size: 5.5, fall: 16, rise: true, sway: 14 },
  lagoon: { color: '#ffffff', tint2: '#bff3ff', n: 1100, size: 4.5, fall: 12, rise: true, sway: 24 },
  sky: { color: '#ffd0e6', tint2: '#d6c8ff', n: 1500, size: 6, fall: 12, sway: 34 },
};

export function buildWorld(track, renderer) {
  const def = track.def, th = def.theme, id = def.id;
  const look = LOOK[id] || LOOK.meadow;
  const island = id === 'lagoon' || id === 'sky';
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
  scene.background = new THREE.Color(look.sky.bot);

  const seed = id.split('').reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
  const ctx = makeCtx(track, seed);
  ctx.maxLat = island ? 215 : 0;
  const atlas = makeAtlas();
  const B = new Builder({ atlas });
  const anim = [];
  const shared = { grad: softGrad() };
  const half = ctx.half, N = ctx.N;
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2, span = Math.max(b.maxX - b.minX, b.maxY - b.minY);

  // lights
  scene.add(new THREE.HemisphereLight(look.hemi[0], look.hemi[1], look.hemi[2] * 0.8));
  const sun = new THREE.DirectionalLight(look.sunCol, 1.5);
  sun.position.set(0.55, 0.9, -0.35);
  scene.add(sun);

  // sky
  const skyMesh = makeSky(look);
  skyMesh.position.set(cx, 0, cz); // centred on the course so the camera far plane never clips it
  scene.add(skyMesh);
  anim.push(skyMesh.userData.update);

  // ---- ground
  const size = span + 9000;
  if (!island) {
    const holes = ctx.glide.map((z) => holePoly(ctx, z, half + 130));
    const g = makeGround(ctx, look, size, cx, cz, holes);
    scene.add(g.mesh);
    for (const z of ctx.glide) { const p = pit(ctx, look, z, shared); scene.add(p); anim.push(p.userData.scroll); }
  } else if (id === 'lagoon') {
    const g = makeGround(ctx, look, size, cx, cz, []);
    g.mesh.position.y = -7; scene.add(g.mesh);
    const wt = waterTextures(look.water);
    wt.over.repeat.set(1 / 340, 1 / 340);
    const ov = makeGround(ctx, look, size, cx, cz, []);
    ov.mesh.material = new THREE.MeshBasicMaterial({ map: wt.over, transparent: true, opacity: 0.6, depthWrite: false });
    ov.mesh.position.y = -6.6; scene.add(ov.mesh);
    anim.push((t) => { g.tex.offset.set(t * 0.0002, t * 0.0003); wt.over.offset.set(-t * 0.0004, t * 0.0002); });
  } else {
    const g = makeGround(ctx, look, size, cx, cz, []);
    g.mesh.position.y = -380; scene.add(g.mesh);
  }

  // ---- road, curbs, verges
  const roadRanges = ctx.ranges(['water', 'glide']);
  const road = new THREE.Mesh(ribbonGeo(ctx, roadRanges, [{ l: -half, y: 0.5, u: 0 }, { l: half, y: 0.5, u: 1 }], { vLen: 64 }), new THREE.MeshToonMaterial({ map: roadTexture(th, look), gradientMap: shared.grad }));
  scene.add(road);
  const curbTex = tex(32, 64, (c, w, h) => { c.fillStyle = th.curbA; c.fillRect(0, 0, w, h / 2); c.fillStyle = th.curbB; c.fillRect(0, h / 2, w, h / 2); c.fillStyle = 'rgba(74,45,92,0.12)'; c.fillRect(0, 0, 3, h); c.fillRect(w - 3, 0, 3, h); }, true);
  const curbMat = th.dark ? new THREE.MeshBasicMaterial({ map: curbTex }) : new THREE.MeshToonMaterial({ map: curbTex, gradientMap: shared.grad });
  scene.add(new THREE.Mesh(ribbonGeo(ctx, roadRanges, [{ l: -half - 14, y: 1.4, u: 0 }, { l: -half, y: 1.4, u: 1 }], { vLen: 56 }), curbMat));
  scene.add(new THREE.Mesh(ribbonGeo(ctx, roadRanges, [{ l: half, y: 1.4, u: 0 }, { l: half + 14, y: 1.4, u: 1 }], { vLen: 56 }), curbMat));
  const gapRanges = ctx.ranges(['glide']);
  const W = island ? 260 : 170;
  const vTex = vergeTexture(look);
  const vMat = new THREE.MeshToonMaterial({ map: vTex, gradientMap: shared.grad });
  scene.add(new THREE.Mesh(ribbonGeo(ctx, gapRanges, [{ l: -(half + 14 + W), y: 0.2, u: 1 }, { l: -(half + 14), y: 0.2, u: 0 }], { vLen: 112 }), vMat));
  scene.add(new THREE.Mesh(ribbonGeo(ctx, gapRanges, [{ l: half + 14, y: 0.2, u: 0 }, { l: half + 14 + W, y: 0.2, u: 1 }], { vLen: 112 }), vMat));
  if (island) islandEdges(ctx, scene, look, id, gapRanges, half + 14 + W, shared, anim);
  if (th.dark) {
    // glowing kerb rails
    const rail = (s, c) => new THREE.Mesh(ribbonGeo(ctx, roadRanges, s < 0 ? [{ l: -half - 22, y: 1.1, u: 0 }, { l: -half - 15, y: 1.1, u: 1 }] : [{ l: half + 15, y: 1.1, u: 0 }, { l: half + 22, y: 1.1, u: 1 }], { vLen: 20 }), new THREE.MeshBasicMaterial({ color: c }));
    scene.add(rail(-1, '#ff9fd6'), rail(1, '#8ff3ff'));
  }

  // ---- racing dressing
  scene.add(startGate(ctx, B, th));
  scene.add(grandstands(ctx, B, anim));
  const rnd = ctx.rnd;
  // sponsor fences on straights
  let nextFence = 30;
  for (let i = 30; i < N - 10; i++) {
    if (i < nextFence) continue;
    if (Math.abs(ctx.curv(i + 8, 9)) < 0.07 && !ctx.inZone(i, null, 14) && !ctx.inZone(i + 20, null, 14)) {
      const side = rnd() < 0.5 ? -1 : 1;
      fenceRun(ctx, B, i, i + 21, side, { cap: CAP[id] });
      if (rnd() < 0.55) fenceRun(ctx, B, i + 2, i + 19, -side, { cap: CAP[id] });
      nextFence = i + 28 + Math.floor(rnd() * 20);
    }
  }
  fenceRun(ctx, B, N - 40, N - 6, 1, { cap: CAP[id] }); fenceRun(ctx, B, N - 40, N - 6, -1, { cap: CAP[id] });
  chevrons(ctx, B);
  itemArches(ctx, B);
  // bunting across the road
  for (let k = 0; k < 7; k++) {
    const i = Math.floor(((k + 0.5) / 7) * N + 12);
    if (!ctx.inZone(i, null, 14) && Math.abs(ctx.curv(i, 8)) < 0.35 && i > 40 && i < N - 40) bunting(ctx, B, i, { h: 150, sag: 20 });
  }
    const bp = [];
  for (const i of [N - 30, N - 10, 26, 44]) for (const s of [-1, 1]) { const f = ctx.frame(i, s * (half + 50 + rnd() * 20)); bp.push({ x: f.x, y: 0, z: f.z }); }
  scene.add(balloons(ctx, anim, bp));

  // ---- zones
  scene.add(waterZone(ctx, look, B, anim, shared));
  const gz = glideZone(ctx, look, B, anim, shared);
  scene.add(gz);

  // ---- theme
  const themeScene = new THREE.Group();
  scene.add(themeScene);
  (THEMES[id] || meadow)(ctx, B, anim, themeScene, look);
  scene.add(B.build());

  // ---- pads, boxes, ambient
  const pads = boostPads(track), boxes = itemBoxes(track);
  scene.add(pads.group, boxes.group);
  const fl = particles(ctx, FLOAT[id] || FLOAT.meadow);
  scene.add(fl.mesh); anim.push(fl.update);
  const cl = cloudLayer(look, cx, cz, span, id === 'neon' ? { skip: true } : id === 'sky' ? { count: 22, low: -380, high: 200, under: '#ead8ff' } : id === 'frosty' ? { count: 12, under: '#dfe6ff' } : { count: 16, under: '#e6dcff' });
  scene.add(cl.group); anim.push(cl.update);
  if (id === 'sky') { const hi = cloudLayer(look, cx, cz, span, { count: 14, low: 520, high: 300, under: '#f0dcff' }); scene.add(hi.group); anim.push(hi.update); }

  return {
    scene,
    landmarks: ctx.landmarks,
    heightAt: (x, z) => gz.userData.heightAt(x, z),
    update(time, inactiveBoxes) {
      for (const fn of anim) fn(time);
      pads.update(time);
      boxes.update(time, inactiveBoxes || new Set());
    },
  };
}

/** Island courses (lagoon, sky): shore slopes or rocky undersides, with capped ends at glide gaps. */
function islandEdges(ctx, scene, look, id, ranges, L, shared, anim) {
  const mat = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: shared.grad, side: THREE.DoubleSide });
  let loop;
  if (id === 'lagoon') {
    // gentle sandy shelf sinking into the sea
    const right = [[L, 0.2, '#fdebc8'], [L + 26, -2.5, '#f8dcae'], [L + 70, -7.5, '#e7cf9f']];
    const left = right.map(([d, y, c]) => [-d, y, c]);
    loop = [...left.slice().reverse(), ...right].map(([l, y, c]) => ({ l, y, c }));
    // draw as two ribbons (left reversed so normals point up)
    for (const side of [right, left]) {
      const prof = side.map(([l, y, c]) => ({ l, y, c }));
      if (side === left) prof.reverse();
      scene.add(new THREE.Mesh(ribbonGeo(ctx, ranges, prof, { colors: true }), mat));
    }
    // foam line at the waterline
    const foam = tex(64, 8, (c, w, h) => { const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
    const fm = new THREE.MeshBasicMaterial({ map: foam, transparent: true, depthWrite: false });
    for (const s of [-1, 1]) {
      const prof = s > 0 ? [{ l: L + 52, y: -6.3, u: 0 }, { l: L + 112, y: -6.3, u: 1 }] : [{ l: -(L + 112), y: -6.3, u: 1 }, { l: -(L + 52), y: -6.3, u: 0 }];
      const m = new THREE.Mesh(ribbonGeo(ctx, ranges, prof, { vLen: 80 }), fm); scene.add(m);
    }
    anim.push((t) => { fm.opacity = 0.55 + Math.sin(t * 1.3) * 0.25; });
  } else {
    // floating island: grass rim, soil, then lilac rock tapering to a point
    const half = [[L, 0.2, '#98e28e'], [L + 4, -6, '#98e28e'], [L + 3, -16, '#f0d6b0'], [L - 30, -62, '#e2bf9c'], [L - 100, -118, '#cfa6a4'], [L - 180, -180, '#b99ac6'], [L - 240, -240, '#a88ccc'], [L - 260, -300, '#9a80c8']];
    const prof = [...half.map(([l, y, c]) => ({ l, y, c })), { l: 0, y: -330, c: '#9a80c8' }, ...half.slice().reverse().map(([l, y, c]) => ({ l: -l, y, c }))];
    scene.add(new THREE.Mesh(ribbonGeo(ctx, ranges, prof, { colors: true }), mat));
    loop = prof;
    // closed ends where islands stop (glide gaps)
    const caps = [];
    ranges.forEach(([a, b], k) => { if (a > 0 || k > 0) caps.push(a); if (b < ctx.N) caps.push(b); });
    for (const j of caps) scene.add(capMesh(ctx, j, prof, mat, L));
  }
}
function capMesh(ctx, j, prof, mat, L) {
  const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a);
  const pos = [], col = [], idx = [];
  const C = new THREE.Color();
  const top = { l: 0, y: 0.2, c: '#98e28e' };
  [top, ...prof].forEach((p) => { pos.push(f.x - sn * p.l, p.y, f.z + cs * p.l); C.set(p.c); col.push(C.r, C.g, C.b); });
  for (let k = 1; k < prof.length; k++) idx.push(0, k, k + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
