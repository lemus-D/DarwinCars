// Dev harness for the course scenery: builds a course and flies a camera along it.
// ?id=meadow|canyon|frosty|neon|lagoon|sky   ?zones=test|none|real   ?fly=1 (live fly-through)
import * as THREE from 'three';
import '@fontsource/fredoka/600.css';
import '@fontsource/fredoka/700.css';
import { TRACKS } from '../shared/data.js';
import { buildTrack } from '../shared/track.js';
import { buildWorld } from '../render/world.js';
import { CAM } from '../render/view.js';

const q = new URLSearchParams(location.search);
const id = q.get('id') || 'meadow';
const zmode = q.get('zones') || 'test';
// fake zones until the real course data carries them (fractions of the lap)
const TEST_ZONES = {
  meadow: { water: [[0.4, 0.48]], glide: [] },
  canyon: { water: [[0.66, 0.72]], glide: [[0.3, 0.345]] },
  frosty: { water: [], glide: [[0.62, 0.665]] },
  neon: { water: [[0.55, 0.62]], glide: [[0.2, 0.245]] },
  lagoon: { water: [[0.3, 0.5]], glide: [[0.8, 0.84]] },
  sky: { water: [], glide: [[0.28, 0.33], [0.7, 0.75]] },
};
const base = TRACKS.find((t) => t.id === id) || TRACKS[0];
const def = { ...base, theme: { decor: [], ...base.theme } };
if (zmode === 'test') def.zones = TEST_ZONES[id];
if (zmode === 'none') def.zones = { water: [], glide: [] };
if (q.get('routes') === '0') def.routes = []; // the course without its shortcuts
const track = buildTrack(def);

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
const camera = new THREE.PerspectiveCamera(60, 16 / 9, 2, 9000);
let t0 = performance.now();
const world = buildWorld(track, renderer);
const buildMs = performance.now() - t0;

// stand-in karts for scale (real ones come from models.js)
const kg = new THREE.BoxGeometry(34, 14, 22), karts = [];
for (let i = 0; i < 8; i++) {
  const m = new THREE.Mesh(kg, new THREE.MeshToonMaterial({ color: ['#ff8fc7', '#7fe0c0', '#b9a2ff', '#ffe36e'][i % 4] }));
  m.position.y = 8; world.scene.add(m); karts.push(m);
}
function placeKarts(idx) {
  karts.forEach((m, i) => {
    const f = track.at(((idx - 2 + i * 0.6) / track.N + 1) % 1, (i % 2 ? 0.4 : -0.4));
    m.position.set(f.x, 8, f.y); m.rotation.y = -f.angle;
  });
}

const sz = () => { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
sz(); addEventListener('resize', sz);

function chase(idx) {
  const j = ((idx % track.N) + track.N) % track.N, p = track.pts[j], a = track.tangents[j];
  const fx = Math.cos(a), fy = Math.sin(a);
  camera.fov = 60; camera.updateProjectionMatrix();
  camera.position.set(p[0] - fx * CAM.back, CAM.up, p[1] - fy * CAM.back);
  camera.lookAt(p[0] + fx * CAM.ahead, CAM.lookY, p[1] + fy * CAM.ahead);
  placeKarts(j);
}
function high(idx, up = 520, back = 650, ahead = 500, side = 0) {
  const j = ((idx % track.N) + track.N) % track.N, p = track.pts[j], a = track.tangents[j] + side;
  const fx = Math.cos(a), fy = Math.sin(a);
  camera.fov = 60; camera.updateProjectionMatrix();
  camera.position.set(p[0] - fx * back, up, p[1] - fy * back);
  camera.lookAt(p[0] + fx * ahead, 0, p[1] + fy * ahead);
  placeKarts(j);
}
function top(h = 0) {
  world.scene.fog.far = 90000; world.scene.fog.near = 50000;
  const b = track.bounds;
  const cx = (b.minX + b.maxX) / 2, cz = (b.minY + b.maxY) / 2, sp = Math.max(b.maxX - b.minX, b.maxY - b.minY);
  camera.fov = 50; camera.updateProjectionMatrix();
  camera.position.set(cx, sp * 1.15, cz + sp * 0.18); camera.lookAt(cx, 0, cz);
}
window.shot = (spec) => {
  const t = spec.t ?? 3;
  if (spec.mode === 'top') top(); else if (spec.mode === 'high') high(spec.idx, spec.up, spec.back, spec.ahead, spec.side); else chase(spec.idx);
  world.update(t, new Set());
  world.frame(camera);
  renderer.render(world.scene, camera);
  return true;
};
window.info = () => ({ N: track.N, zones: track.zones, buildMs, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries });
window.landmarks = () => world.landmarks;
window.look = (m, dist = 500, up = 260, ang = 0.6) => { camera.fov = 55; camera.updateProjectionMatrix(); camera.position.set(m.x + Math.cos(ang) * dist, up, m.z + Math.sin(ang) * dist); camera.lookAt(m.x, up * 0.35, m.z); world.update(3, new Set()); world.frame(camera); renderer.render(world.scene, camera); };
/** Triangles by kind. drawn = this frame without the shadow pass; budget for a chase view: 350k, never above 420k, and 230 calls (docs/ART-GUIDE.md). */
window.stats = () => {
  const by = {}; let total = 0;
  world.scene.traverse((o) => { if (o.isMesh || o.isPoints) { const g = o.geometry, n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1), k = o.userData.kit || (o.isInstancedMesh ? 'swarm' : o.material.type); total += n; (by[k] ||= [0, 0])[0] += Math.round(n); by[k][1]++; } });
  renderer.info.autoReset = true; renderer.shadowMap.needsUpdate = false; renderer.render(world.scene, camera);
  return { total: Math.round(total), drawn: renderer.info.render.triangles, calls: renderer.info.render.calls, by };
};
/** Free camera: pos and target in world units, e.g. cam([x, y, z], [x, y, z], fov) */
window.cam = (pos, look, fov = 60, t = 3) => { camera.fov = fov; camera.updateProjectionMatrix(); camera.position.set(...pos); camera.lookAt(...look); world.update(t, new Set()); world.frame(camera); renderer.render(world.scene, camera); return true; };
/** World position of lap sample idx at lateral offset lat (to aim cam at things). */
window.spot = (idx, lat = 0) => { const f = world.ctx.frame(idx, lat); return [f.x, world.ctx.heightAt(f.x, f.z), f.z, f.a]; };
/**
 * Solid scenery inside the driving corridor (road width, 5..118 units up, not in glide gaps), grouped by where it is.
 * Must be empty. Things karts are meant to touch (item boxes, ducks) carry userData.passable on themselves or a parent. Static merged meshes and first-frame instanced ones are both checked.
 */
window.blockers = (lo = 5, hi = 118) => {
  const ctx = world.ctx, hits = new Map(), v = new THREE.Vector3(), m = new THREE.Matrix4(), W = ctx.half - 4;
  world.scene.updateMatrixWorld(true);
  world.scene.traverse((o) => { if (o.isLOD) o.levels[0].object.visible = true; }); // look at far-off pieces too, not only those near the last camera
  world.scene.traverse((o) => {
    if (!o.isMesh || !o.visible || o.renderOrder >= 970 || karts.includes(o)) return;
    for (let q = o; q; q = q.parent) if (q.userData.passable) return;
    const P = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1, I = o.geometry.index;
    if (P.count > 200000) return;
    for (let k = 0; k < n; k++) {
      m.copy(o.matrixWorld); if (o.isInstancedMesh) { const im = new THREE.Matrix4(); o.getMatrixAt(k, im); m.multiply(im); }
      const T = I ? I.count : P.count, q = [];
      const test = (x, y, z) => { if (y < lo || y > hi) return; const near = ctx.near(x, z); if (near.i < 0 || near.d > W || ctx.inZone(near.i, 'glide', 11)) return; const key = `${o.userData.kit || o.type}@${Math.round(near.i / 6) * 6}`; const h = hits.get(key) || { n: 0, y: 1e9, d: 1e9 }; h.n++; h.y = Math.min(h.y, y); h.d = Math.min(h.d, near.d); hits.set(key, h); };
      for (let i = 0; i < T; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m); test(v.x, v.y, v.z); q.push(v.x, v.y, v.z); if (q.length === 9) { test((q[0] + q[3] + q[6]) / 3, (q[1] + q[4] + q[7]) / 3, (q[2] + q[5] + q[8]) / 3); q.length = 0; } }
    }
  });
  return [...hits].map(([k, h]) => `${k}: ${h.n} verts, lowest ${h.y.toFixed(0)}, ${h.d.toFixed(0)} from centre`);
};
/** The same check for the shortcut decks: scenery inside the space karts and camera pass through. Must be empty. */
window.deckBlockers = () => {
  const hits = new Map(), v = new THREE.Vector3(), m = new THREE.Matrix4(), im = new THREE.Matrix4();
  world.scene.updateMatrixWorld(true);
  world.scene.traverse((o) => {
    if (!o.isMesh || !o.visible || o.renderOrder >= 970 || karts.includes(o)) return;
    for (let q = o; q; q = q.parent) if (q.userData.passable) return;
    const P = o.geometry.attributes.position, n = o.isInstancedMesh ? o.count : 1;
    for (let k = 0; k < n; k++) {
      m.copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(k, im); m.multiply(im); }
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); if (v.y < 3 || v.y > 150) continue;
        for (const r of track.routes) {
          if (Math.abs(v.x - r.pts[r.n >> 1][0]) > r.len || Math.abs(v.z - r.pts[r.n >> 1][1]) > r.len) continue;
          const w = r.where(v.x, v.z); if (w.s < -120 || w.s > r.len + 120 || Math.abs(w.lat) > r.half - 2 || v.y < r.height(w.s) + 9) continue;
          const key = `${r.kind} ${o.userData.kit || (o.isInstancedMesh ? 'swarm' : o.type)}@${Math.round(w.s / 100) * 100}`, h = hits.get(key) || { n: 0, y: 1e9 }; h.n++; h.y = Math.min(h.y, v.y); hits.set(key, h);
        }
      }
    }
  });
  return [...hits].map(([k, h]) => `${k}: ${h.n} verts, lowest ${h.y.toFixed(0)}`);
};
window.__ready = true;
document.getElementById('hud').textContent = `${id} zones=${zmode}`;
if (q.get('fly')) {
  let idx = 0, last = performance.now();
  (function loop(now) { const dt = (now - last) / 1000; last = now; idx += dt * 60; chase(idx); world.update(now / 1000, new Set()); world.frame(camera); renderer.render(world.scene, camera); requestAnimationFrame(loop); })(last);
}
