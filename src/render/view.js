// The 3D race view: renderer, chase camera behind your kart, kart models, items, effects.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildKart, poseKart } from './models.js';
import { canvasTexture } from './toon.js';

// Chase camera: raised and pulled back so the road ahead is easy to read.
export const CAM = { back: 165, up: 100, ahead: 50, lookY: 6 };

export class RaceView {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(68, 1, 2, 9000);
    this.karts = new Map();
    this.cam = null;
  }

  load(track) {
    this.dispose();
    this.track = track;
    this.world = buildWorld(track, this.renderer);
    this.scene = this.world.scene;
    this.hazardGroup = new THREE.Group();
    this.scene.add(this.hazardGroup);
    this.particles = new Particles(this.scene);
    this.cam = null;
  }

  dispose() {
    // models share geometry between races, so just drop references and let GC clean up
    this.karts.clear();
    this.hazMeshes?.clear();
    this.scene = null;
  }

  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // portrait phones need a wider view
    this.camera.fov = w < h ? 80 : 60;
    this.baseFov = this.camera.fov;
    this.camera.updateProjectionMatrix();
  }

  kartModel(k) {
    let m = this.karts.get(k.id);
    if (!m) {
      m = buildKart(k.character, k.skin);
      if (!k.isMe) { m.userData.tag = nameTag(k.name); m.add(m.userData.tag); }
      this.scene.add(m);
      this.karts.set(k.id, m);
    }
    return m;
  }

  /** karts: display states (see RaceClient.kartsForRender). me: the display state of this phone's kart. */
  render(dt, time, karts, me, hazards, inactiveBoxes) {
    if (!this.scene) return;
    const seen = new Set();
    for (const k of karts) {
      const m = this.kartModel(k);
      seen.add(k.id);
      m.position.set(k.x, 0, k.y);
      m.rotation.y = -k.angle;
      // steering pose is inferred from turn rate for remote karts
      const prev = m.userData.prevAngle ?? k.angle;
      let turn = k.angle - prev; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      m.userData.prevAngle = k.angle;
      const steerTarget = k.isMe && k.steerInput !== undefined ? k.steerInput : Math.max(-1, Math.min(1, turn / (dt || 0.016) / 2.5));
      k.steerVis = m.userData.steerVis = (m.userData.steerVis || 0) + (steerTarget - (m.userData.steerVis || 0)) * Math.min(1, dt * 12);
      poseKart(m, k, dt, time);
      // name tags only for karts that aren't right in front of the camera
      if (m.userData.tag && me) m.userData.tag.visible = Math.hypot(k.x - me.x, k.y - me.y) > 140;
      // drift sparks and boost / offroad dust
      if (k.drifting && k.driftCharge > 0.3 && Math.abs(k.speed) > 100) {
        const col = k.driftCharge > 1.3 ? 0xff7b1c : k.driftCharge > 0.7 ? 0x3fb8ff : 0xffffff;
        for (const s of [-1, 1]) this.particles.emit(rearWheel(k, s), col, 2, 60, 0.25);
      }
      if (k.boost > 0) this.particles.emit(rearWheel(k, 0, 30), 0xffb347, 1, 40, 0.3);
      if (k.offroad && Math.abs(k.speed) > 60) this.particles.emit(rearWheel(k, Math.random() < 0.5 ? 1 : -1), 0xb59a70, 1, 30, 0.5);
    }
    for (const [id, m] of this.karts) if (!seen.has(id)) { this.scene.remove(m); this.karts.delete(id); }

    this.drawHazards(hazards, time);
    this.world.update(time, inactiveBoxes);
    this.particles.update(dt);
    if (me) this.updateCamera(dt, me, time);
    this.renderer.render(this.scene, this.camera);
  }

  updateCamera(dt, me, time = 0) {
    if (this.attract) return this.attractCamera(dt, me, time);
    // the camera follows a smoothed heading so drifts swing the view a little
    if (!this.cam) this.cam = { a: me.angle, x: me.x, y: me.y };
    let da = me.angle - this.cam.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cam.a += da * Math.min(1, dt * (me.spin > 0 ? 1.5 : 5));
    this.cam.x += (me.x - this.cam.x) * Math.min(1, dt * 20);
    this.cam.y += (me.y - this.cam.y) * Math.min(1, dt * 20);
    const fx = Math.cos(this.cam.a), fy = Math.sin(this.cam.a);
    this.camera.position.set(this.cam.x - fx * CAM.back, CAM.up, this.cam.y - fy * CAM.back);
    this.camera.lookAt(this.cam.x + fx * CAM.ahead, CAM.lookY, this.cam.y + fy * CAM.ahead);
    const targetFov = this.baseFov + (me.boost > 0 ? 10 : 0);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 4);
    this.camera.updateProjectionMatrix();
  }

  /** Menu backdrop: a slow, low side shot that swings around a kart. */
  attractCamera(dt, me, time) {
    if (!this.cam) this.cam = { a: me.angle, x: me.x, y: me.y };
    let da = me.angle - this.cam.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cam.a += da * Math.min(1, dt * 1.5);
    this.cam.x += (me.x - this.cam.x) * Math.min(1, dt * 6);
    this.cam.y += (me.y - this.cam.y) * Math.min(1, dt * 6);
    const orbit = this.cam.a + 2.3 + Math.sin(time * 0.12) * 0.9;
    const dist = 190 + Math.sin(time * 0.21) * 40;
    this.camera.position.set(this.cam.x + Math.cos(orbit) * dist, 100 + Math.sin(time * 0.17) * 20, this.cam.y + Math.sin(orbit) * dist);
    this.camera.lookAt(this.cam.x + Math.cos(this.cam.a) * 40, 14, this.cam.y + Math.sin(this.cam.a) * 40);
    if (this.camera.fov !== this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); }
  }

  drawHazards(list, time) {
    const g = this.hazardGroup;
    this.hazMeshes ||= new Map();
    const live = new Set();
    for (const [id, kind, x, y] of list) {
      live.add(id);
      let m = this.hazMeshes.get(id);
      if (!m) {
        m = kind === 'oil' ? oilSlick() : zapOrb();
        g.add(m);
        this.hazMeshes.set(id, m);
      }
      m.position.set(x, kind === 'oil' ? 0.9 : 14, y);
      if (kind === 'zap') { m.rotation.y = time * 8; m.scale.setScalar(1 + Math.sin(time * 30) * 0.1); }
    }
    for (const [id, m] of this.hazMeshes) if (!live.has(id)) { g.remove(m); this.hazMeshes.delete(id); }
  }

  burst(x, y, color, n = 24) {
    for (let i = 0; i < n; i++) this.particles.emit(new THREE.Vector3(x, 12, y), color, 1, 220, 0.6);
  }
}

function rearWheel(k, side, back = 18) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  return new THREE.Vector3(k.x - fx * back - fy * side * 16, 3, k.y - fy * back + fx * side * 16);
}

function nameTag(name) {
  const tex = canvasTexture(256, 64, (ctx, w, h) => {
    ctx.font = 'bold 34px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(0,0,0,0.75)'; ctx.strokeText(name, w / 2, h / 2);
    ctx.fillStyle = '#fff'; ctx.fillText(name, w / 2, h / 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(48, 12, 1);
  s.position.y = 66;
  s.renderOrder = 10;
  return s;
}

function oilSlick() {
  const m = new THREE.Mesh(new THREE.CircleGeometry(30, 16), new THREE.MeshBasicMaterial({ color: 0x15121c }));
  m.rotation.x = -Math.PI / 2;
  const sheen = new THREE.Mesh(new THREE.CircleGeometry(10, 12), new THREE.MeshBasicMaterial({ color: 0x6a4cff, transparent: true, opacity: 0.45 }));
  sheen.position.set(-6, -6, 0.2);
  m.add(sheen);
  return m;
}

function zapOrb() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(10, 16, 12), new THREE.MeshBasicMaterial({ color: 0x9ff0ff })));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(16, 16, 12), new THREE.MeshBasicMaterial({ color: 0x3fc8ff, transparent: true, opacity: 0.35 })));
  for (let i = 0; i < 3; i++) {
    const r = new THREE.Mesh(new THREE.TorusGeometry(14, 1.2, 6, 20), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    r.rotation.set(i, i * 2, 0);
    g.add(r);
  }
  return g;
}

/** Cheap particle pool (sparks, dust, bursts). */
class Particles {
  constructor(scene, max = 400) {
    this.max = max;
    this.pos = new Float32Array(max * 3);
    this.col = new Float32Array(max * 3);
    this.vel = new Float32Array(max * 3);
    this.life = new Float32Array(max);
    this.next = 0;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    const dot = canvasTexture(32, 32, (ctx) => {
      const gr = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, 32, 32);
    });
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 7, map: dot, vertexColors: true, transparent: true, depthWrite: false }));
    this.points.frustumCulled = false;
    scene.add(this.points);
    this.c = new THREE.Color();
  }
  emit(p, color, n, speed, life) {
    this.c.set(color);
    for (let i = 0; i < n; i++) {
      const j = this.next; this.next = (this.next + 1) % this.max;
      this.pos.set([p.x, p.y, p.z], j * 3);
      this.vel.set([(Math.random() - 0.5) * speed, Math.random() * speed * 0.8, (Math.random() - 0.5) * speed], j * 3);
      this.col.set([this.c.r, this.c.g, this.c.b], j * 3);
      this.life[j] = life * (0.6 + Math.random() * 0.4);
    }
  }
  update(dt) {
    for (let j = 0; j < this.max; j++) {
      if (this.life[j] <= 0) { this.pos[j * 3 + 1] = -1000; continue; }
      this.life[j] -= dt;
      this.vel[j * 3 + 1] -= 300 * dt;
      for (let a = 0; a < 3; a++) this.pos[j * 3 + a] += this.vel[j * 3 + a] * dt;
    }
    this.points.geometry.attributes.position.needsUpdate = true;
    this.points.geometry.attributes.color.needsUpdate = true;
  }
}
