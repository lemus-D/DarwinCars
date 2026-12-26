// 3D track scene. Physics (x, y) maps to three.js (x, 0, y).
// Static props are merged per map chunk (see scenery/kit.js); repeated
// animated props are instanced. Decor lives in scenery/*.js; this file assembles the course.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Builder, makeCtx, softGrad, setKeepOut } from './scenery/kit.js';
import { ENV, setEnv, paint, shoreMaterial } from './scenery/shade.js';
import { makeAtmosphere, SUN_DIR } from './scenery/atmosphere.js';
import { shapeLand, makeTerrain, noiseAt } from './scenery/terrain.js';
import { groundDef, flatPlane, ribbonGeo, roadTexture, curbTexture, vergeTexture, boostPads, itemBoxes, particles } from './scenery/base.js';
import { dressCourse } from './scenery/dressing.js';
import { buildRoutes, routeKeepOut } from './scenery/routes.js';
import { waterZone, glideZone, pit, holePoly } from './scenery/zones.js';
import * as meadow from './scenery/themes/meadow.js';
import * as canyon from './scenery/themes/canyon.js';
import * as frosty from './scenery/themes/frosty.js';
import * as neon from './scenery/themes/neon.js';
import * as lagoon from './scenery/themes/lagoon.js';
import * as skyTheme from './scenery/themes/sky.js';

// Each course module exports `look` (sky, light, land, water, horizon) and `build(ctx, B, anim, scene, look)` (its scenery).
const THEMES = { meadow, canyon, frosty, neon, lagoon, sky: skyTheme };
const touch = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches;
const still = () => {};
/** Scenery stands still, so its place in the world is worked out once. Whatever moves sets userData.moves (or is listed in `live`). */
function freeze(o, live) {
  if (o.userData.moves || live.has(o)) return true;
  let any = false; for (const c of o.children) any = freeze(c, live) || any;
  o.matrixAutoUpdate = false;
  if (!any) o.updateMatrixWorld = still;
  return any;
}
export function buildWorld(track, renderer) {
  const def = track.def, id = def.id;
  const theme = THEMES[id] || meadow, look = theme.look;
  const th = { ...def.theme, ...look.theme }; // road and kerb colours; a course module may override them in look.theme
  const island = id === 'lagoon' || id === 'sky';
  setEnv(look);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(look.fog[0], look.fog[1], look.fog[2]);
  scene.background = new THREE.Color(look.sky.bot);

  const seed = id.split('').reduce((s, c) => s * 31 + c.charCodeAt(0), 7);
  const ctx = makeCtx(track, seed);
  ctx.maxLat = island ? 215 : 0; ctx.look = look;
  shapeLand(ctx, look.terrain);
  const B = new Builder({ chunk: island ? 1040 : 560 }); // from an island you see most of the course, so fewer, larger tiles
  B.heightAt = ctx.heightAt;
  const anim = [];
  const shared = { grad: softGrad() };
  const half = ctx.half, N = ctx.N;
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2, span = Math.max(b.maxX - b.minX, b.maxY - b.minY);

  // ---- light: soft sky fill plus one warm sun that casts shadows
  scene.add(new THREE.HemisphereLight(look.hemi[0], look.hemi[1], look.hemi[2]));
  const sun = new THREE.DirectionalLight(look.sunCol, look.sunK ?? 2);
  sun.position.copy(SUN_DIR); scene.add(sun, sun.target);
  const shadows = sunShadows(renderer, sun);

  // ---- sky, clouds, horizon
  const air = makeAtmosphere(look, cx, cz);
  scene.add(air.group); anim.push(air.update);

  // ---- land (or sea, or the cloud floor)
  const size = span + 11000, land = groundDef(look.ground);
  if (id === 'sky') scene.add(theme.floor(ctx, look, anim, { size, cx, cz }));
  else if (!island) { // the lagoon paints its own sea
    // drawn after what stands on it, so ground hidden behind scenery costs nothing
    const plain = flatPlane(size, cx, cz, ctx.glide.map((z) => holePoly(ctx, z, half + 130)), paint({}, { ground: land, rim: 0 })); plain.renderOrder = 501; scene.add(plain);
    for (const z of ctx.glide) { const p = pit(ctx, look, z, shared); scene.add(p); if (p.userData.scroll) anim.push(p.userData.scroll); }
    const hills = makeTerrain(ctx, look.terrain, land); hills.traverse((o) => { if (o.isMesh) o.renderOrder = 500; }); scene.add(hills);
  }

  // ---- road, kerbs, verges
  const receive = (geo, mat, order = 0) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.renderOrder = order; scene.add(m); return m; };
  const roadRanges = ctx.ranges(['water', 'glide']), gapRanges = ctx.ranges(['glide']);
  receive(ribbonGeo(ctx, roadRanges, [{ l: -half, y: 0.5, u: 0 }, { l: half, y: 0.5, u: 1 }], { vLen: 384 }), paint({ map: roadTexture(th, look) }, { grain: 0.10, rim: 0 }));
  const curbTex = curbTexture(th), curbMat = th.dark ? new THREE.MeshBasicMaterial({ map: curbTex }) : paint({ map: curbTex }, { grain: 0.08, rim: 0 });
  const kerb = [[-1, 0.4], [2, 2.0], [13, 2.4], [17, 0.1]];
  // the left and right strip are always both in view, so each pair is one mesh
  receive(mergeGeometries([
    ribbonGeo(ctx, roadRanges, kerb.map(([d, y]) => ({ l: -half - d, y, u: d / 17 })).reverse(), { vLen: 104 }),
    ribbonGeo(ctx, roadRanges, kerb.map(([d, y]) => ({ l: half + d, y, u: d / 17 })), { vLen: 104 })]), curbMat);
  const W = island ? 260 : 170, e0 = half + 14, e1 = e0 + (island ? 120 : 120);
  if (island) { // islands carry their own land strip
    const top = paint({}, { ground: land, rim: 0 });
    receive(mergeGeometries([
      ribbonGeo(ctx, gapRanges, [{ l: -(e0 + W), y: 0.2, u: 1 }, { l: -e0, y: 0.2, u: 0 }]),
      ribbonGeo(ctx, gapRanges, [{ l: e0, y: 0.2, u: 0 }, { l: e0 + W, y: 0.2, u: 1 }])]), top);
  }
  if (look.verge) {
    const vMat = paint({ map: vergeTexture(look.verge), transparent: true, depthWrite: false }, { grain: 0.1, rim: 0 });
    receive(mergeGeometries([
      ribbonGeo(ctx, roadRanges, [{ l: -e1, y: 0.35, u: 1 }, { l: -e0, y: 0.35, u: 0 }], { vLen: 300 }),
      ribbonGeo(ctx, roadRanges, [{ l: e0, y: 0.35, u: 0 }, { l: e1, y: 0.35, u: 1 }], { vLen: 300 })]), vMat, -1);
  }
  if (island) islandEdges(ctx, scene, look, id, gapRanges, e0 + W, shared, anim);
  if (th.dark) {
    // glowing kerb rails
    const rail = (s, c) => new THREE.Mesh(ribbonGeo(ctx, roadRanges, s < 0 ? [{ l: -half - 22, y: 1.1, u: 0 }, { l: -half - 15, y: 1.1, u: 1 }] : [{ l: half + 15, y: 1.1, u: 0 }, { l: half + 22, y: 1.1, u: 1 }], { vLen: 20 }), new THREE.MeshBasicMaterial({ color: c }));
    scene.add(rail(-1, '#ff9fd6'), rail(1, '#8ff3ff'));
  }

  // ---- gates, stands, fences, signs (nothing stands on the shortcuts)
  if (track.routes?.length) setKeepOut(routeKeepOut(track));
  scene.add(dressCourse(ctx, B, anim, look, th));

  // ---- zones
  scene.add(waterZone(ctx, look, B, anim, shared));
  const gz = glideZone(ctx, look, B, anim, shared);
  scene.add(gz);

  // ---- theme
  const themeScene = new THREE.Group();
  scene.add(themeScene);
  theme.build(ctx, B, anim, themeScene, look);
  setKeepOut(null);
  scene.add(B.build());
  if (track.routes?.length) scene.add(buildRoutes(ctx));

  // ---- pads, boxes, ambient
  const pads = boostPads(track), boxes = itemBoxes(track);
  boxes.group.userData.passable = true;
  scene.add(pads.group, boxes.group);
  const fl = particles(ctx, look.motes);
  scene.add(fl.mesh); anim.push(fl.update);

  const live = new Set([air.group, boxes.group, sun, sun.target]);
  scene.updateMatrixWorld(true);
  for (const c of scene.children) freeze(c, live);

  return {
    scene, ctx,
    landmarks: ctx.landmarks,
    heightAt: (x, z) => gz.userData.heightAt(x, z) || ctx.heightAt(x, z),
    update(time, inactiveBoxes) {
      ENV.uTime.value = time;
      for (const fn of anim) fn(time);
      pads.update(time);
      boxes.update(time, inactiveBoxes || new Set());
    },
    /** Call right before drawing: keeps the backdrop round the camera and the shadow map ahead of it. */
    frame(camera) { air.follow(camera); boxes.place(camera); shadows.follow(camera); },
    /** Slow devices: race without sun shadows (the karts keep their blobs). */
    sunShadows(on) { shadows.set(on); },
    dispose() { sun.shadow.dispose(); },
  };
}

/**
 * Sun shadows from static scenery. The map covers the stretch ahead of the camera and is redrawn only when the camera has
 * moved on a good bit, so most frames pay nothing for it. (Karts use blob shadows.)
 */
function sunShadows(renderer, sun) {
  const R = touch ? 780 : 950, size = touch ? 1024 : 2048, step = 150, at = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), f = new THREE.Vector3();
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  sun.castShadow = true;
  sun.shadow.mapSize.set(size, size); sun.shadow.bias = -0.0004; sun.shadow.normalBias = touch ? 3 : 2; sun.shadow.radius = 1.6;
  const c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 10; c.far = 3200; c.updateProjectionMatrix();
  let on = true;
  return {
    set(want) {
      on = want; sun.shadow.intensity = on ? 1 : 0; at.set(1e9, 0, 0);
      if (!on) sun.shadow.matrix.makeScale(0, 0, 0).setPosition(9, 9, 9); // everything falls outside the map, so the shader skips it
    },
    follow(camera) {
      if (!on) return;
      camera.getWorldDirection(dir); dir.y = 0; dir.normalize();
      f.copy(camera.position).addScaledVector(dir, R * 0.62); f.y = 0;
      if (f.distanceToSquared(at) < step * step) return;
      at.copy(f);
      sun.target.position.copy(f); sun.position.copy(f).addScaledVector(SUN_DIR, 1500);
      sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
      renderer.shadowMap.needsUpdate = true;
    },
  };
}

/** Island courses (lagoon, sky): shore slopes or rocky undersides, with capped ends at glide gaps. */
function islandEdges(ctx, scene, look, id, ranges, L, shared, anim) {
  const mat = paint({ vertexColors: true, side: THREE.DoubleSide });
  if (id === 'lagoon') {
    // gentle sandy shelf sinking into the sea
    const right = [[L, 0.2, '#fdebc8'], [L + 26, -2.5, '#f8dcae'], [L + 70, -7.5, '#e7cf9f']];
    const left = right.map(([d, y, c]) => [-d, y, c]);
    // draw as two ribbons (left reversed so normals point up)
    for (const side of [right, left]) {
      const prof = side.map(([l, y, c]) => ({ l, y, c }));
      if (side === left) prof.reverse();
      scene.add(new THREE.Mesh(ribbonGeo(ctx, ranges, prof, { colors: true }), mat));
    }
    const fm = shoreMaterial(look.water.foam); // wavelets rolling up the beach
    for (const s of [-1, 1]) scene.add(new THREE.Mesh(ribbonGeo(ctx, ranges, s > 0 ? [{ l: L + 34, y: -5.8, u: 0 }, { l: L + 150, y: -6.4, u: 1 }] : [{ l: -(L + 150), y: -6.4, u: 1 }, { l: -(L + 34), y: -5.8, u: 0 }], { vLen: 1 }), fm));
  } else {
    // floating island: a turf lip over rounded, creased rock that tapers into the clouds
    const [turf, hi, mid, low] = look.cliff.map((c) => new THREE.Color(c)), dark = new THREE.Color(look.shade), C = new THREE.Color();
    const rows = [[0, 0.2, turf, 0], [5, -5, turf, 0.05], [2, -15, turf, 0.12], [-6, -17, mid, 0.3], [6, -44, hi, 1], [4, -78, hi, 1], [-16, -104, mid, 0.45], [-6, -132, mid, 1], [-24, -170, mid, 0.9], [-60, -196, low, 0.4], [-110, -250, low, 1], [-240, -320, low, 0.5]];
    const sp = ctx.track.length / ctx.N, sm = (t) => t * t * (3 - 2 * t);
    // one round boulder face after another, each course of rock offset from the one above; 0 in a crease, 1 on the belly
    const belly = (u, r) => { const w = 150 + r * 14, q = u / w + r * 0.41 + (noiseAt(u / 900, r * 0.23) - 0.5) * 1.6, f = q - Math.floor(q); return sm(Math.min(1, Math.min(f, 1 - f) * 3.2)); };
    /** The stretch from..to of one side: every `step`-th sample of the lap, and only the listed rows of the cross-section. */
    const strip = (from, to, side, step, use) => {
      const pos = [], col = [], idx = [], K = use.length; let n = 0;
      for (let j = from; ; j = Math.min(to, j + step)) {
        const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a), u = j * sp + side * 4000;
        for (const r of use) {
          const [out, y, c, k] = rows[r], course = r < 4 ? 0 : r < 7 ? 1 : r < 10 ? 2 : 3, h = r < 4 ? 0 : belly(u, course), big = noiseAt(u / 1500, 0.3 + course * 0.2) - 0.5;
          const l = side * (L + out + k * (h * 40 - 22 + big * 70)), hang = r === 2 ? noiseAt(u / 130, 0.6) * 16 - 4 : 0;
          pos.push(f.x - sn * l, y - hang, f.z + cs * l);
          C.copy(c); if (r > 3) C.lerp(dark, (1 - h) * 0.38); col.push(C.r, C.g, C.b);
        }
        if (n++) for (let r = 0; r < K - 1; r++) { const q = (n - 1) * K + r, o = q - K; if (side > 0) idx.push(o, o + 1, q, o + 1, q + 1, q); else idx.push(o, q, o + 1, o + 1, q, q + 1); }
        if (j === to) break;
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      return new THREE.Mesh(g, mat);
    };
    const all = rows.map((_, r) => r), few = [0, 2, 3, 5, 6, 7, 8, 10, 11];
    for (const [a, b] of ranges) { // long pieces, each with a plain version for when it is far away
      const n = Math.max(1, Math.round((b - a) / 240)), cut = (k) => Math.round(a + ((b - a) * k) / n);
      for (let k = 0; k < n; k++) for (const side of [-1, 1]) {
        const mid = ctx.frame((cut(k) + cut(k + 1)) / 2, side * L), lod = new THREE.LOD(); lod.position.set(mid.x, 0, mid.z);
        for (const [far, step, use] of [[0, 2, all], [1900, 4, few]]) { const m = strip(cut(k), cut(k + 1), side, step, use); m.position.copy(lod.position).negate(); lod.addLevel(m, far); }
        scene.add(lod);
      }
    }
    // closed ends where islands stop (glide gaps); the course module dresses them with boulders and falls
    const prof = [];
    for (const s of [1, -1]) { const list = rows.map(([out, y, c, k]) => ({ l: s * (L + out - k * 20), y, c })); prof.push(...(s > 0 ? list : list.reverse())); }
    const caps = [];
    ranges.forEach(([a, b], k) => { if (a > 0 || k > 0) caps.push(a); if (b < ctx.N) caps.push(b); });
    for (const j of caps) scene.add(capMesh(ctx, j, prof, mat, L));
  }
}
function capMesh(ctx, j, prof, mat, L) {
  const f = ctx.frame(j, 0), sn = Math.sin(f.a), cs = Math.cos(f.a);
  const pos = [], col = [], idx = [];
  const C = new THREE.Color();
  const top = { l: 0, y: 0.2, c: prof[0].c };
  [top, ...prof].forEach((p) => { pos.push(f.x - sn * p.l, p.y, f.z + cs * p.l); C.set(p.c); col.push(C.r, C.g, C.b); });
  for (let k = 1; k < prof.length; k++) idx.push(0, k, k + 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
