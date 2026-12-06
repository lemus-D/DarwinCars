// Dev harness for Builder B: lays out karts and takes camera shots under script control.
import * as THREE from 'three';
import { buildKart, poseKart } from '../render/models.js';
import { Turntable, portrait, kartShot, studio } from '../render/showroom.js';
import { CHARACTERS, KARTS, SKINS } from '../shared/data.js';
import { oilSlick, zapOrb, buzzyBee, rainCloud } from '../render/hazards.js';

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.setSize(canvas.width, canvas.height, false);
const scene = studio();
scene.background = new THREE.Color('#fbeaf6');
const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshBasicMaterial({ color: '#dff3e6' }));
floor.rotation.x = -Math.PI / 2;
scene.add(floor);
const camera = new THREE.PerspectiveCamera(40, canvas.width / canvas.height, 1, 5000);
const models = [];

window.DEV = {
  CHARACTERS, KARTS, SKINS,
  clear() { for (const m of models) scene.remove(m); models.length = 0; },
  add(ch, kart, skin, x, z, ang = 0, state = {}) {
    const m = buildKart(ch, kart, skin);
    m.position.set(x, state.z || 0, z);
    m.rotation.y = -ang;
    m.userData.state = { speed: 0, ...state };
    scene.add(m); models.push(m);
    return m;
  },
  cam(pos, look, fov = 40, size) {
    if (size) { canvas.width = size[0]; canvas.height = size[1]; renderer.setSize(size[0], size[1], false); }
    camera.aspect = canvas.width / canvas.height; camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(...pos); camera.lookAt(...look);
  },
  render(t = 1) {
    for (const m of models) { const s = m.userData.state; if (!s) continue; for (let i = 0; i < 12; i++) poseKart(m, s, 0.05, t + i * 0.05); }
    renderer.render(scene, camera);
    return true;
  },
  hazard(kind, x, z, y = 0) {
    const m = { oil: oilSlick, zap: zapOrb, bee: buzzyBee, cloud: rainCloud }[kind]();
    m.position.set(x, y, z); m.userData.update?.(1.3);
    scene.add(m); models.push(m); return m;
  },
  turntable(ch, kart, skin, w = 480, h = 360) {
    const c = document.createElement('canvas');
    c.style.cssText = `position:fixed;left:0;top:0;width:${w}px;height:${h}px;z-index:9;background:linear-gradient(#ffe9f6,#e8f5ff)`;
    document.body.appendChild(c);
    const t = new Turntable(c);
    t.show(ch, kart, skin);
    for (let i = 0; i < 40; i++) t.frame(0.05, i * 0.05);
    return t;
  },
  portrait, kartShot,
  models: () => models,
  dataUrl: () => canvas.toDataURL('image/png'),
  stats: () => ({ calls: renderer.info.render.calls, tris: renderer.info.render.triangles, geos: renderer.info.memory.geometries }),
};
window.THREE = THREE;
window.READY = true;
