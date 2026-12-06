// Dev harness for the course scenery: builds a course and flies a camera along it.
// ?id=meadow|canyon|frosty|neon|lagoon|sky   ?zones=test|none|real   ?fly=1 (live fly-through)
import * as THREE from 'three';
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
  renderer.render(world.scene, camera);
  return true;
};
window.info = () => ({ N: track.N, zones: track.zones, buildMs, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, textures: renderer.info.memory.textures, geometries: renderer.info.memory.geometries });
window.landmarks = () => world.landmarks;
window.look = (m, dist = 500, up = 260, ang = 0.6) => { camera.fov = 55; camera.updateProjectionMatrix(); camera.position.set(m.x + Math.cos(ang) * dist, up, m.z + Math.sin(ang) * dist); camera.lookAt(m.x, up * 0.35, m.z); world.update(3, new Set()); renderer.render(world.scene, camera); };
window.stats = () => {
  const rows = []; let total = 0;
  world.scene.traverse((o) => { if (o.isMesh || o.isPoints) { const g = o.geometry; const n = (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.isInstancedMesh ? o.count : 1); total += n; rows.push([Math.round(n), o.type, o.material.type, g.attributes.position.count]); } });
  rows.sort((a, b) => b[0] - a[0]);
  return { total: Math.round(total), meshes: rows.length, top: rows.slice(0, 8) };
};
window.__ready = true;
document.getElementById('hud').textContent = `${id} zones=${zmode}`;
if (q.get('fly')) {
  let idx = 0, last = performance.now();
  (function loop(now) { const dt = (now - last) / 1000; last = now; idx += dt * 60; chase(idx); world.update(now / 1000, new Set()); renderer.render(world.scene, camera); requestAnimationFrame(loop); })(last);
}
