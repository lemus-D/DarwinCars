// The 3D race view: renderer, chase camera behind your kart, kart models, items, effects.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildKart, poseKart, setDetail } from './models.js';
import { canvasTexture } from './toon.js';
import { oilSlick, zapOrb, buzzyBee, rainCloud, boomBomb, makeRipples, makeShocks } from './hazards.js';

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
    this.airLift = 0;
  }

  load(track) {
    this.dispose();
    this.track = track;
    this.world = buildWorld(track, this.renderer);
    this.scene = this.world.scene;
    this.hazardGroup = new THREE.Group();
    this.scene.add(this.hazardGroup);
    this.particles = new Particles(this.scene);
    this.ripples = makeRipples(this.scene);
    this.shocks = makeShocks(this.scene);
    this.cam = null;
    this.airLift = 0;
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
      m = buildKart(k.character, k.kart, k.skin);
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
      // launch ramps raise the road surface; airborne karts already carry their height in z
      const ground = k.mode === 'air' ? 0 : (this.world?.heightAt?.(k.x, k.y) || 0);
      k.z = (k.z || 0) + ground;
      m.position.set(k.x, k.z, k.y);
      m.rotation.y = -k.angle;
      // steering pose is inferred from turn rate for remote karts
      const prev = m.userData.prevAngle ?? k.angle;
      let turn = k.angle - prev; turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      m.userData.prevAngle = k.angle;
      const steerTarget = k.isMe && k.steerInput !== undefined ? k.steerInput : Math.max(-1, Math.min(1, turn / (dt || 0.016) / 2.5));
      k.steerVis = m.userData.steerVis = (m.userData.steerVis || 0) + (steerTarget - (m.userData.steerVis || 0)) * Math.min(1, dt * 12);
      poseKart(m, k, dt, time);
      // air trick: one full twirl
      if (k.trick > 0) m.rotation.y -= (1 - k.trick / 0.45) * Math.PI * 2;
      // spring jump: a forward somersault
      m.rotation.z = k.spring > 0 ? (1 - k.spring / 1.05) * Math.PI * 2 : 0;
      const camDist = Math.hypot(k.x - this.camera.position.x, k.y - this.camera.position.z);
      setDetail(m, camDist > 250);
      // other karts passing right under the chase camera would fill the screen: hide them there
      if (!k.isMe && me && !this.attract) m.visible = camDist > (m.visible ? 95 : 115);
      // name tags only for karts that aren't right in front of the camera
      // (also hidden when the kart is close to the camera, e.g. right behind me, where the tag would fill the screen)
      if (m.userData.tag && me) m.userData.tag.visible = Math.hypot(k.x - me.x, k.y - me.y) > 140 && Math.hypot(k.x - this.camera.position.x, k.y - this.camera.position.z) > 230;
      const mode = k.mode || 'road';
      const was = m.userData.prevMode || mode;
      m.userData.prevMode = mode;
      const gz = k.z || 0;
      // sparkles: drift sparks, boost flames, dust, water wake and splashes
      if (k.drifting && k.driftCharge > 0.3 && Math.abs(k.speed) > 100 && mode === 'road') {
        const col = k.driftCharge > 1.3 ? 0xff9a3c : k.driftCharge > 0.7 ? 0x8fd3ff : 0xffffff;
        for (const s of [-1, 1]) this.particles.emit(rearWheel(k, s), col, 2, 60, 0.25);
      }
      if (k.boost > 0) this.particles.emit(rearWheel(k, 0, 30), Math.random() < 0.5 ? 0xffb38a : 0xffe36e, 1, 40, 0.3);
      // Sugar Rush: a rainbow trail
      if (k.rush > 0) for (let r = 0; r < 2; r++) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 2, 22), RAINBOW[Math.floor(Math.random() * RAINBOW.length)], 1, 90, 0.55);
      // slipstream: wind streaks around a kart that is tucked in behind someone
      if (k.draft && Math.random() < 0.7) {
        const fx = Math.cos(k.angle), fy = Math.sin(k.angle), s = Math.random() < 0.5 ? 1 : -1;
        this.particles.emit(new THREE.Vector3(k.x + fx * 30 - fy * s * 26, gzOf(k) + 18, k.y + fy * 30 + fx * s * 26), 0xe8f6ff, 1, 12, 0.3);
      }
      if (k.offroad && Math.abs(k.speed) > 60 && mode === 'road') this.particles.emit(rearWheel(k, Math.random() < 0.5 ? 1 : -1), 0xe8cfa0, 1, 30, 0.5);
      if (mode === 'water') {
        if (was !== 'water') this.splash(k.x, k.y, 14);
        const sp = Math.abs(k.speed);
        if (sp > 30) {
          for (const s of [-1, 1]) this.particles.emit(rearWheel(k, s * 0.9, 6), Math.random() < 0.5 ? 0xffffff : 0xbfe9ff, 1, 50 + sp * 0.12, 0.45);
          if (Math.random() < 0.6) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 1.6, 24), 0xdff4ff, 1, 40, 0.4);
        }
        m.userData.nextRipple = (m.userData.nextRipple || 0) - dt;
        if (m.userData.nextRipple <= 0) { m.userData.nextRipple = 0.16; this.ripples.emit(k.x, 0.9, k.y, 22 + Math.min(20, sp * 0.1), 1.0); }
      } else if (was === 'water') this.splash(k.x, k.y, 10);
      if (was === 'air' && mode !== 'air') this.burst(k.x, k.y, 0xffffff, 18);
      // gliding: wind streams off the wing tips
      if (mode === 'air' && Math.random() < (k.isMe ? 0.9 : 0.35)) {
        const sx = Math.cos(k.angle), sy = Math.sin(k.angle), s = Math.random() < 0.5 ? 1 : -1;
        this.particles.emit(new THREE.Vector3(k.x - sx * 14 - sy * s * 44, gz + 52, k.y - sy * 14 + sx * s * 44), 0xffffff, 1, 18, 0.55);
      }
      if (gz > 0) m.userData.airborne = true;
    }
    for (const [id, m] of this.karts) if (!seen.has(id)) { this.scene.remove(m); this.karts.delete(id); }

    this.drawHazards(hazards, time);
    this.world.update(time, inactiveBoxes);
    this.particles.update(dt);
    this.ripples.update(dt);
    this.shocks.update(dt);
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
    // while gliding the camera eases up and back so the landing stays in view
    this.airLift += ((me.mode === 'air' ? 1 : 0) - this.airLift) * Math.min(1, dt * (me.mode === 'air' ? 1.8 : 2.6));
    const lift = this.airLift * this.airLift * (3 - 2 * this.airLift);
    // follow the kart's height (glides, ramps) so it stays in the same spot on screen
    // (lags a little more in the air, so the glider floats up and down on screen instead of feeling bolted on)
    this.camZ = (this.camZ ?? 0) + ((me.z || 0) - (this.camZ ?? 0)) * Math.min(1, dt * (me.mode === 'air' ? 2.6 : 6));
    const gz = this.camZ;
    const fx = Math.cos(this.cam.a), fy = Math.sin(this.cam.a), back = CAM.back + lift * 40;
    this.camera.position.set(this.cam.x - fx * back, CAM.up + lift * 26 + gz, this.cam.y - fy * back);
    this.camera.lookAt(this.cam.x + fx * (CAM.ahead + lift * 40), CAM.lookY + gz - lift * 14, this.cam.y + fy * (CAM.ahead + lift * 40));
    // gliding: the view rolls gently with the bank
    this.camRoll = (this.camRoll || 0) + ((lift * -(me.steerInput || 0) * 0.07) - (this.camRoll || 0)) * Math.min(1, dt * 3);
    if (this.camRoll) this.camera.rotateZ(this.camRoll);
    const targetFov = this.baseFov + (me.boost > 0 ? 10 : 0) + lift * 7;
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
    const cx = this.camera.position.x, cz = this.camera.position.z;
    for (const [id, kind, x, y, z] of list) {
      live.add(id);
      let m = this.hazMeshes.get(id);
      if (!m) {
        m = kind === 'oil' ? oilSlick() : kind === 'bee' ? buzzyBee() : kind === 'cloud' ? rainCloud() : kind === 'bomb' ? boomBomb() : zapOrb();
        m.userData.kind = kind;
        g.add(m);
        this.hazMeshes.set(id, m);
      }
      const h = z || 0;
      if (kind === 'oil') m.position.set(x, 0.9, y);
      else if (kind === 'bee') {
        // face the way it is flying
        if (m.userData.px !== undefined && Math.hypot(x - m.userData.px, y - m.userData.py) > 0.2) {
          const a = Math.atan2(-(y - m.userData.py), x - m.userData.px);
          let d = a - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
          m.rotation.y += d * 0.3;
        }
        m.userData.px = x; m.userData.py = y;
        m.position.set(x, 17 + h, y);
      } else if (kind === 'bomb') {
        m.userData.landed = m.userData.prevZ !== undefined && Math.abs(h - m.userData.prevZ) < 0.5;
        m.userData.prevZ = h;
        m.position.set(x, 13 + h, y);
      } else if (kind === 'cloud') {
        m.rotation.y = Math.atan2(-(cz - y), cx - x); // face the camera
        m.position.set(x, (h > 24 ? h : 54 + h), y);
      } else {
        m.position.set(x, 14 + h, y);
        m.rotation.y = time * 8;
      }
      m.userData.update?.(time);
    }
    for (const [id, m] of this.hazMeshes) if (!live.has(id)) { g.remove(m); this.hazMeshes.delete(id); }
  }

  burst(x, y, color, n = 24) {
    for (let i = 0; i < n; i++) this.particles.emit(new THREE.Vector3(x, 12, y), color, 1, 220, 0.6);
  }

  /** Boom Bomb explosion. */
  boom(x, y, z = 0) {
    const p = new THREE.Vector3(x, z + 14, y);
    for (let i = 0; i < 40; i++) this.particles.emit(p, [0xffe36e, 0xff8fc7, 0xffb38a, 0xffffff][i % 4], 1, 420, 0.7);
    this.shocks.emit(x, z + 3, y, 120);
  }

  /** Boost ring flown through. */
  ringBurst(x, y, z) {
    for (let i = 0; i < 16; i++) this.particles.emit(new THREE.Vector3(x, z + 20, y), RAINBOW[i % RAINBOW.length], 1, 200, 0.5);
  }

  /** Water splash where a kart enters or leaves a river. */
  splash(x, y, n = 14) {
    for (let i = 0; i < n; i++) this.particles.emit(new THREE.Vector3(x, 6, y), i % 3 ? 0xdff4ff : 0xffffff, 1, 200, 0.7);
    this.ripples.emit(x, 0.9, y, 46, 1.1);
  }
}

const RAINBOW = [0xff8fc7, 0xffb38a, 0xffe36e, 0x8fdc4a, 0x8fd3ff, 0xb9a2ff];
const gzOf = (k) => k.z || 0;

function rearWheel(k, side, back = 18) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  return new THREE.Vector3(k.x - fx * back - fy * side * 16, 3 + (k.z || 0), k.y - fy * back + fx * side * 16);
}

function nameTag(name) {
  const tex = canvasTexture(320, 84, (ctx, w, h) => {
    const text = name.length > 14 ? name.slice(0, 13) + '\u2026' : name;
    ctx.font = "700 36px 'Fredoka', 'Nunito', system-ui, sans-serif";
    const tw = Math.min(w - 36, ctx.measureText(text).width + 52), x = (w - tw) / 2, y = 10, th = h - 22, r = th / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + tw, y, x + tw, y + th, r); ctx.arcTo(x + tw, y + th, x, y + th, r);
    ctx.arcTo(x, y + th, x, y, r); ctx.arcTo(x, y, x + tw, y, r); ctx.closePath();
    ctx.shadowColor = 'rgba(74,45,92,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fff8fc'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = '#ff8fc7'; ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4a2d5c'; ctx.fillText(text, w / 2, y + th / 2 + 2, tw - 30);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(52, 13.6, 1);
  s.position.y = 84;
  s.renderOrder = 10;
  return s;
}

/** Cheap particle pool (sparks, dust, bursts). */
class Particles {
  constructor(scene, max = 700) {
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
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 8, map: dot, vertexColors: true, transparent: true, depthWrite: false }));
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
