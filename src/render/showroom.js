// Menu 3D: a turntable for the garage, and still images of racers and karts for lists.
import * as THREE from 'three';
import { buildKart, poseKart, makeDriver, poseArm, KART_SPEC } from './models.js';

export function studio() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcdbdf0, 2.0));
  const sun = new THREE.DirectionalLight(0xfff4ec, 2.0);
  sun.position.set(1, 2, 1.5);
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xdfe8ff, 0.7);
  fill.position.set(-1.5, 0.6, -1);
  scene.add(fill);
  return scene;
}

/** Rotating kart in the garage. */
export class Turntable {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = studio();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(52, 48), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16 }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 1000);
    this.model = null;
    this.angle = 0.6;
    this.dist = 1;
    this.state = { speed: 0, steerVis: 0 };
  }
  show(characterId, kartId, skinId) {
    if (this.model) this.scene.remove(this.model);
    this.model = buildKart(characterId, kartId, skinId);
    this.scene.add(this.model);
    const spec = KART_SPEC[kartId] || KART_SPEC.buggy;
    this.dist = Math.max(1, spec.L / 46) * (characterId === 'clover' ? 1.1 : 1);
    this.lookY = 22 + (characterId === 'clover' ? 4 : 0);
    this.place();
  }
  /** Camera distance: back off in tall, narrow viewports (phones) so the whole kart stays in frame. */
  place() {
    const d = this.dist * Math.max(1, 1.05 / (this.camera.aspect || 1));
    this.camera.position.set(84 * d, 56 * d, 84 * d);
    this.camera.lookAt(0, this.lookY ?? 22, 0);
  }
  /** Optional: preview a transformation ('road' | 'water' | 'air') or the shield. */
  setMode(mode, shield = false) { this.state.mode = mode; this.state.shield = shield; }
  frame(dt, time) {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h || !this.model) return;
    const pr = this.renderer.getPixelRatio();
    if (Math.abs(c.width - w * pr) > 1 || Math.abs(c.height - h * pr) > 1) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.place();
    }
    this.angle += dt * 0.6;
    this.model.rotation.y = this.angle;
    const st = this.state;
    st.speed = 40;
    st.steerVis = Math.sin(time * 0.9) * 0.45;
    poseKart(this.model, st, dt, time);
    this.renderer.render(this.scene, this.camera);
  }
}

// One shared offscreen renderer makes still images (cached as data URLs).
let still;
const cache = new Map();
function stillRenderer(px) {
  if (!still) {
    const canvas = document.createElement('canvas');
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    still = { renderer, scene: studio(), camera: new THREE.PerspectiveCamera(30, 1, 1, 1000) };
  }
  still.renderer.setSize(px, px, false);
  return still;
}

const REACH = { clover: 8 }; // extra height above the head (ears)
/** Image URL of a racer: head and shoulders, front three-quarter view. */
export function portrait(characterId) {
  const key = 'p:' + characterId;
  if (cache.has(key)) return cache.get(key);
  const { renderer, scene, camera } = stillRenderer(256);
  const d = makeDriver(characterId);
  // relaxed pose: arms resting down at the sides
  for (const arm of d.arms) poseArm(arm, new THREE.Vector3(2.5, 3.5, arm.side * 10.5));
  d.head.rotation.y = 0.1;
  d.scarfTail.rotation.z = -0.5;
  const root = new THREE.Group();
  root.add(d.group);
  root.rotation.y = 0.0;
  scene.add(root);
  const extra = REACH[characterId] || 0;
  const ty = 19 + extra * 0.55, dist = 100 + extra * 2.4;
  const az = 0.4; // from the character's right-hand side, front three-quarter
  camera.position.set(Math.cos(az) * dist, ty + 6, Math.sin(az) * dist);
  camera.lookAt(0, ty, 0);
  camera.fov = 30; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(root);
  cache.set(key, url);
  return url;
}

/** Image URL of a full kart with its driver, three-quarter view. */
export function kartShot(characterId, kartId, skinId) {
  const key = ['k', characterId, kartId, skinId].join(':');
  if (cache.has(key)) return cache.get(key);
  const { renderer, scene, camera } = stillRenderer(256);
  const kart = buildKart(characterId, kartId, skinId);
  const spec = KART_SPEC[kartId] || KART_SPEC.buggy;
  kart.rotation.y = 0;
  poseKart(kart, { speed: 0, steerVis: 0.25 }, 0, 0);
  scene.add(kart);
  const k = Math.max(1, spec.L / 46) * (characterId === 'clover' ? 1.08 : 1);
  camera.position.set(98 * k, 62 * k, 92 * k);
  camera.lookAt(0, 22 + (characterId === 'clover' ? 4 : 0), 0);
  camera.fov = 32; camera.updateProjectionMatrix();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(kart);
  cache.set(key, url);
  return url;
}
