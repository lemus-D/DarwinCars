// Menu 3D: a turntable for the garage, and still images of racers for lists.
import * as THREE from 'three';
import { buildKart, buildHead } from './models.js';
import { CHARACTERS, byId } from '../shared/data.js';

function studio() {
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x6677aa, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2);
  sun.position.set(1, 2, 1.5);
  scene.add(sun);
  return scene;
}

/** Rotating kart in the garage. */
export class Turntable {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.scene = studio();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(48, 40), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12 }));
    floor.rotation.x = -Math.PI / 2;
    this.scene.add(floor);
    this.camera = new THREE.PerspectiveCamera(32, 1, 1, 1000);
    this.camera.position.set(105, 62, 105);
    this.camera.lookAt(0, 18, 0);
    this.model = null;
    this.angle = 0.6;
  }
  show(characterId, skinId) {
    if (this.model) this.scene.remove(this.model);
    this.model = buildKart(characterId, skinId);
    this.scene.add(this.model);
  }
  frame(dt, time) {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h || !this.model) return;
    if (c.width !== Math.round(w * this.renderer.getPixelRatio())) {
      this.renderer.setSize(w, h, false);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
    }
    this.angle += dt * 0.6;
    this.model.rotation.y = this.angle;
    const u = this.model.userData;
    u.head.rotation.y = Math.sin(time * 1.3) * 0.4;
    u.body.position.y = Math.abs(Math.sin(time * 3)) * 1.2;
    this.renderer.render(this.scene, this.camera);
  }
}

// One shared offscreen renderer makes still portraits (cached as data URLs).
let still;
const cache = new Map();
function stillRenderer() {
  if (still) return still;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.setSize(160, 160, false);
  still = { renderer, scene: studio(), camera: new THREE.PerspectiveCamera(30, 1, 1, 1000) };
  return still;
}

/** Image URL of a character's head (front three-quarter view). */
export function portrait(characterId) {
  if (cache.has(characterId)) return cache.get(characterId);
  const { renderer, scene, camera } = stillRenderer();
  const head = buildHead(byId(CHARACTERS, characterId));
  head.rotation.y = -Math.PI / 2 + 0.35; // face the camera
  scene.add(head);
  camera.position.set(0, 4, 62);
  camera.lookAt(0, 1, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(head);
  cache.set(characterId, url);
  return url;
}

/** Image URL of a full kart with driver. */
export function kartShot(characterId, skinId) {
  const key = characterId + '/' + skinId;
  if (cache.has(key)) return cache.get(key);
  const { renderer, scene, camera } = stillRenderer();
  const kart = buildKart(characterId, skinId);
  kart.rotation.y = -0.6;
  scene.add(kart);
  camera.position.set(80, 55, 95);
  camera.lookAt(0, 20, 0);
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');
  scene.remove(kart);
  cache.set(key, url);
  return url;
}
