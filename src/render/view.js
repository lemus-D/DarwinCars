// The 3D race view: renderer, chase camera behind your kart, kart models, items, effects.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildKart, poseKart, setDetail } from './models.js';
import { canvasTexture, mixHex } from './toon.js';
import { ENV } from './scenery/shade.js';
import { oilSlick, zapOrb, buzzyBee, rainCloud, boomBomb, makeRipples, makeShocks } from './hazards.js';

// Chase camera: raised and pulled back so the road ahead is easy to read.
export const CAM = { back: 165, up: 100, ahead: 50, lookY: 6 };

// Smoothing that behaves the same at 30, 60 or 120 frames a second.
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Follow a moving target: the exact answer for a target that moved steadily from `from` to `to` over dt,
// so an uneven frame doesn't make the camera lurch.
function follow(cur, from, to, rate, dt) {
  if (dt <= 0) return cur;
  const lag = (to - from) / dt / rate;
  return to - lag + (cur - from + lag) * Math.exp(-rate * dt);
}

export class RaceView {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.maxRatio);
    this.pace = { t: 0, n: 0, before: 0, locked: false };
    this.fxAcc = 0; this.fx = true;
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
    const look = this.world.ctx.look;
    this.particles = new Particles(this.scene, look);
    this.skids = new Skids(this.scene);
    this.dust = mixHex(look.ground.a, '#f8e6d0', 0.82); // off the road the karts kick up the colour of the ground
    this.ripples = makeRipples(this.scene);
    this.shocks = makeShocks(this.scene, 10);
    this.cam = null;
    this.airLift = 0;
  }

  dispose() {
    // models share geometry between races, so just drop references and let GC clean up
    this.karts.clear();
    this.hazMeshes?.clear();
    this.dying = [];
    this.hazT = undefined;
    this.scene = null;
  }

  /** Phones that can't keep up get fewer pixels instead of a choppy race. Call once per race frame with real frame time. */
  keepPace(dt) {
    const p = this.pace;
    if (p.locked || dt > 0.25) return; // a pause or tab switch isn't a slow frame
    p.t += dt; p.n++;
    if (p.t < 2) return;
    const avg = p.t / p.n, ratio = this.renderer.getPixelRatio();
    p.t = 0; p.n = 0;
    if (p.before && avg > p.before * 0.9) {
      // fewer pixels didn't help (say, a phone in low-power mode capped at 30): put them back and stop trying
      this.renderer.setPixelRatio(p.prevRatio); p.locked = true;
      return;
    }
    p.before = 0;
    if (avg < 0.021) return;
    if (ratio <= 1) { this.world?.lowPower(); return; } // nothing left to shrink: drop the shadows
    p.before = avg; p.prevRatio = ratio;
    this.renderer.setPixelRatio(Math.max(1, ratio * 0.8));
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
    // sparks and trails are emitted 60 times a second at most, whatever the screen's refresh rate
    this.fxAcc = Math.min(2, this.fxAcc + dt * 60);
    this.fx = this.fxAcc >= 0.99;
    if (this.fx) this.fxAcc = Math.max(0, this.fxAcc - 1);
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
      k.steerVis = m.userData.steerVis = (m.userData.steerVis || 0) + (steerTarget - (m.userData.steerVis || 0)) * ease(12, dt);
      m.userData.k = k;
      poseKart(m, k, dt, time);
      // air trick: one full twirl
      if (k.trick > 0) m.rotation.y -= (1 - k.trick / 0.45) * Math.PI * 2;
      // spring jump: a forward somersault
      m.rotation.z = k.spring > 0 ? (1 - k.spring / 1.05) * Math.PI * 2 : 0;
      const camDist = Math.hypot(k.x - this.camera.position.x, k.y - this.camera.position.z);
      setDetail(m, camDist);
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
      if (this.fx && k.drifting && k.driftCharge > 0.3 && Math.abs(k.speed) > 100 && mode === 'road') {
        const col = k.driftCharge > 1.3 ? 0xff9a3c : k.driftCharge > 0.7 ? 0x8fd3ff : 0xffffff;
        const back = [-Math.cos(k.angle) * 60, 40, -Math.sin(k.angle) * 60];
        for (const s of [-1, 1]) this.particles.emit(rearWheel(k, s), col, 1, 90, 0.35, { push: back, size: 0.8 + Math.min(1, k.driftCharge) * 0.5 });
        if (Math.random() < 0.3) this.particles.emit(rearWheel(k, k.driftDir > 0 ? -1 : 1, 22), 0xffffff, 1, 26, 0.5, { kind: 'puff', size: 0.9 });
      }
      const skid = mode === 'road' && gz < 1 && !k.offroad && Math.abs(k.speed) > 60 && (k.drifting || k.spin > 0);
      for (const s of [-1, 1]) { const w = rearWheel(k, s * 0.95, 14); this.skids.mark(k.id + s, w.x, 0.8, w.z, skid); }
      // engines puff away while waiting on the grid
      if (this.fx && mode === 'road' && Math.abs(k.speed) < 15 && camDist < 420 && Math.random() < 0.09) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 0.7, 30).setY(gz + 8), 0xffffff, 1, 8, 0.8, { kind: 'puff', size: 0.6, push: [-Math.cos(k.angle) * 22, 10, -Math.sin(k.angle) * 22] });
      if (this.fx && k.boost > 0) {
        this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 0.8, 36).setY(gz + 8), Math.random() < 0.5 ? 0xff9a4d : 0xffd95a, 1, 40, 0.35);
        if (Math.random() < 0.2) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 0.8, 52).setY(gz + 7), 0xfff1e0, 1, 24, 0.4, { kind: 'puff', size: 0.75 });
      }
      // Sugar Rush: a rainbow trail
      if (this.fx && k.rush > 0) for (let r = 0; r < 2; r++) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 2, 22), RAINBOW[Math.floor(Math.random() * RAINBOW.length)], 1, 90, 0.6, { kind: r ? 'star' : 'spark' });
      // slipstream: wind streaks around a kart that is tucked in behind someone
      if (this.fx && k.draft && Math.random() < 0.7) {
        const fx = Math.cos(k.angle), fy = Math.sin(k.angle), s = Math.random() < 0.5 ? 1 : -1;
        this.particles.emit(new THREE.Vector3(k.x + fx * 30 - fy * s * 26, gzOf(k) + 18, k.y + fy * 30 + fx * s * 26), 0xe8f6ff, 1, 4, 0.3, { kind: 'streak', push: [fx * 60, 0, fy * 60] });
      }
      if (this.fx && k.offroad && Math.abs(k.speed) > 60 && mode === 'road') {
        this.particles.emit(rearWheel(k, Math.random() < 0.5 ? 1 : -1), this.dust, 1, 34, 0.6, { kind: 'puff' });
        if (Math.random() < 0.4) this.particles.emit(rearWheel(k, Math.random() < 0.5 ? 1 : -1), this.world.ctx.look.ground.b, 1, 90, 0.4, { kind: 'drop', size: 0.7 });
      }
      if (mode === 'water') {
        if (was !== 'water') this.splash(k.x, k.y, 14);
        const sp = Math.abs(k.speed);
        if (this.fx && sp > 30) {
          for (const s of [-1, 1]) this.particles.emit(rearWheel(k, s * 0.9, 6), Math.random() < 0.5 ? 0xffffff : 0xa8e4ff, 1, 60 + sp * 0.14, 0.45, { kind: 'drop', up: 1.2 });
          if (Math.random() < 0.6) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 1.6, 24), 0xffffff, 1, 30, 0.5, { kind: 'puff', size: 0.8 });
        }
        m.userData.nextRipple = (m.userData.nextRipple || 0) - dt;
        if (m.userData.nextRipple <= 0) { m.userData.nextRipple = 0.16; this.ripples.emit(k.x, 0.9, k.y, 22 + Math.min(20, sp * 0.1), 1.0); }
      } else if (was === 'water') this.splash(k.x, k.y, 10);
      if (was === 'air' && mode !== 'air') this.landing(k.x, k.y);
      // gliding: wind streams off the wing tips
      if (this.fx && mode === 'air' && Math.random() < (k.isMe ? 0.9 : 0.35)) {
        const sx = Math.cos(k.angle), sy = Math.sin(k.angle), s = Math.random() < 0.5 ? 1 : -1;
        this.particles.emit(new THREE.Vector3(k.x - sx * 14 - sy * s * 44, gz + 52, k.y - sy * 14 + sx * s * 44), 0xffffff, 1, 6, 0.55, { kind: 'streak', push: [sx * 40, 0, sy * 40] });
      }
      if (gz > 0) m.userData.airborne = true;
    }
    for (const [id, m] of this.karts) if (!seen.has(id)) { this.scene.remove(m); this.karts.delete(id); }

    this.drawHazards(hazards, time);
    this.world.update(time, inactiveBoxes);
    this.particles.update(dt);
    this.skids.update(dt);
    this.ripples.update(dt);
    this.shocks.update(dt);
    if (me) this.updateCamera(dt, me, time);
    this.world.frame(this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  updateCamera(dt, me, time = 0) {
    if (this.attract) return this.attractCamera(dt, me, time);
    // the camera follows a smoothed heading so drifts swing the view a little
    const c = this.cam ||= { a: me.angle, x: me.x, y: me.y, ta: me.angle, tx: me.x, ty: me.y };
    if (Math.hypot(me.x - c.tx, me.y - c.ty) > 150) { c.x += me.x - c.tx; c.y += me.y - c.ty; c.tx = me.x; c.ty = me.y; } // put back on the road: go along
    const ta = c.ta + wrap(me.angle - c.ta); // same heading, without the jump at +-180 degrees
    c.a = follow(c.a, c.ta, ta, me.spin > 0 ? 1.5 : 5, dt);
    if (Math.abs(ta - c.a) > Math.PI) c.a = ta - wrap(ta - c.a);
    c.x = follow(c.x, c.tx, me.x, 20, dt);
    c.y = follow(c.y, c.ty, me.y, 20, dt);
    c.ta = ta; c.tx = me.x; c.ty = me.y;
    // while gliding the camera eases up and back so the landing stays in view
    this.airLift += ((me.mode === 'air' ? 1 : 0) - this.airLift) * ease(me.mode === 'air' ? 1.8 : 2.6, dt);
    const lift = this.airLift * this.airLift * (3 - 2 * this.airLift);
    // follow the kart's height (glides, ramps) so it stays in the same spot on screen
    // (lags a little more in the air, so the glider floats up and down on screen instead of feeling bolted on)
    this.camZ = (this.camZ ?? 0) + ((me.z || 0) - (this.camZ ?? 0)) * ease(me.mode === 'air' ? 2.6 : 6, dt);
    const gz = this.camZ;
    const fx = Math.cos(this.cam.a), fy = Math.sin(this.cam.a), back = CAM.back + lift * 40;
    this.camera.position.set(this.cam.x - fx * back, CAM.up + lift * 26 + gz, this.cam.y - fy * back);
    this.camera.lookAt(this.cam.x + fx * (CAM.ahead + lift * 40), CAM.lookY + gz - lift * 14, this.cam.y + fy * (CAM.ahead + lift * 40));
    // gliding: the view rolls gently with the bank
    this.camRoll = (this.camRoll || 0) + ((lift * -(me.steerInput || 0) * 0.07) - (this.camRoll || 0)) * ease(3, dt);
    if (this.camRoll) this.camera.rotateZ(this.camRoll);
    const targetFov = this.baseFov + (me.boost > 0 ? 10 : 0) + lift * 7;
    this.camera.fov += (targetFov - this.camera.fov) * ease(4, dt);
    this.camera.updateProjectionMatrix();
  }

  /** Menu backdrop: a slow, low side shot that swings around a kart. */
  attractCamera(dt, me, time) {
    if (!this.cam) this.cam = { a: me.angle, x: me.x, y: me.y };
    let da = me.angle - this.cam.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cam.a += da * ease(1.5, dt);
    this.cam.x += (me.x - this.cam.x) * ease(6, dt);
    this.cam.y += (me.y - this.cam.y) * ease(6, dt);
    const orbit = this.cam.a + 2.3 + Math.sin(time * 0.12) * 0.9;
    const dist = 190 + Math.sin(time * 0.21) * 40;
    this.camera.position.set(this.cam.x + Math.cos(orbit) * dist, 100 + Math.sin(time * 0.17) * 20, this.cam.y + Math.sin(orbit) * dist);
    this.camera.lookAt(this.cam.x + Math.cos(this.cam.a) * 40, 14, this.cam.y + Math.sin(this.cam.a) * 40);
    if (this.camera.fov !== this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); }
  }

  drawHazards(list, time) {
    const g = this.hazardGroup;
    this.hazMeshes ||= new Map();
    this.dying ||= [];
    const live = new Set();
    const cx = this.camera.position.x, cz = this.camera.position.z;
    const dt = Math.min(0.1, Math.max(0, time - (this.hazT ?? time))); this.hazT = time;
    for (const [id, kind, x, y, z] of list) {
      live.add(id);
      let m = this.hazMeshes.get(id);
      if (!m) {
        // each hazard sits in a wrapper so it can pop in / shrink out without touching its own animation
        const inner = kind === 'oil' ? oilSlick() : kind === 'bee' ? buzzyBee() : kind === 'cloud' ? rainCloud() : kind === 'bomb' ? boomBomb() : zapOrb();
        m = new THREE.Group();
        m.add(inner);
        m.userData = { kind, inner, born: time };
        if (kind !== 'oil' && kind !== 'cloud') { m.userData.shadow = new THREE.Mesh(BLOB, BLOB_MAT); g.add(m.userData.shadow); }
        g.add(m);
        this.hazMeshes.set(id, m);
        if (kind === 'oil') this.splat(x, y);
      }
      const u = m.userData, h = z || 0;
      if (kind === 'oil') m.position.set(x, 0.9, y);
      else if (kind === 'bee') {
        // face the way it is flying
        if (u.px !== undefined && Math.hypot(x - u.px, y - u.py) > 0.2) {
          const a = Math.atan2(-(y - u.py), x - u.px);
          let d = a - m.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d));
          m.rotation.y += d * ease(20, dt);
        }
        u.px = x; u.py = y;
        m.position.set(x, 17 + h, y);
        if (this.fx && Math.random() < 0.5) this.particles.emit(new THREE.Vector3(x, 17 + h, y), Math.random() < 0.5 ? 0xffe36e : 0xffffff, 1, 14, 0.35);
      } else if (kind === 'bomb') {
        u.inner.userData.landed = u.prevZ !== undefined && Math.abs(h - u.prevZ) < 0.5;
        u.prevZ = h;
        m.position.set(x, 13 + h, y);
        // fuse sparks while it flies, a ring of sparks while it ticks on the ground
        if (!this.fx) { /* between sparks */ } else if (!u.inner.userData.landed) this.particles.emit(new THREE.Vector3(x, 36 + h, y), Math.random() < 0.5 ? 0xffe36e : 0xffb38a, 1, 50, 0.3);
        else if (Math.random() < 0.6) this.particles.emit(new THREE.Vector3(x, 34 + h, y), 0xff8fc7, 1, 90, 0.35);
      } else if (kind === 'cloud') {
        m.rotation.y = Math.atan2(-(cz - y), cx - x); // face the camera
        m.position.set(x, (h > 24 ? h : 54 + h), y);
      } else {
        m.position.set(x, 14 + h, y);
        m.rotation.y = time * 8;
        // crackling trail behind the orb
        if (this.fx) for (let i = 0; i < 2; i++) this.particles.emit(new THREE.Vector3(x + (Math.random() - 0.5) * 10, 14 + h + (Math.random() - 0.5) * 10, y + (Math.random() - 0.5) * 10), ZAP_TRAIL[Math.floor(Math.random() * 3)], 1, 30, 0.3);
      }
      // pop in: oil splats flat and wide, everything else springs up from nothing
      const t = Math.min(1, (time - u.born) / (kind === 'oil' ? 0.35 : 0.3));
      if (kind === 'oil') { const sp = easeOutBack(t, 2.6); m.scale.set(sp, 1, sp); }
      else m.scale.setScalar(Math.max(0.01, easeOutBack(t, 2.2)));
      if (u.shadow) {
        const ground = this.world?.heightAt?.(x, y) || 0;
        const lift = Math.max(0, m.position.y - ground);
        u.shadow.position.set(x, ground + 1.1, y);
        u.shadow.scale.setScalar(Math.max(0.3, (kind === 'bomb' ? 15 : 10) * m.scale.x * (1 - Math.min(0.65, lift / 260))));
      }
      u.inner.userData.update?.(time);
    }
    for (const [id, m] of this.hazMeshes) {
      if (live.has(id)) continue;
      this.hazMeshes.delete(id);
      if (m.userData.shadow) g.remove(m.userData.shadow);
      // a quick shrink and puff instead of vanishing (bombs already explode)
      if (m.userData.kind === 'bomb') { g.remove(m); continue; }
      const p = m.position;
      for (let i = 0; i < 8; i++) this.particles.emit(new THREE.Vector3(p.x, p.y, p.z), i % 2 ? 0xffffff : 0xe8dcff, 1, 110, 0.45, { kind: 'puff', size: 0.9 });
      this.dying.push({ m, t: 0, s: m.scale.clone() });
    }
    this.dying = this.dying.filter((d) => {
      d.t += dt;
      const k = Math.max(0, 1 - d.t / 0.2);
      d.m.scale.set(d.s.x * k, d.s.y * (d.m.userData.kind === 'oil' ? 1 : k), d.s.z * k);
      d.m.userData.inner.userData.update?.(time);
      if (k > 0) return true;
      g.remove(d.m);
      return false;
    });
  }

  /** Oil hitting the road: a few dark droplets. */
  splat(x, y) {
    for (let i = 0; i < 10; i++) this.particles.emit(new THREE.Vector3(x, 8, y), i % 3 ? 0x6a4a80 : 0xb9a2ff, 1, 120, 0.4, { kind: 'drop', up: 1.1 });
  }

  /** Visual punch when any racer uses an item (sounds and callouts stay in main.js). */
  itemFx(e) {
    const m = this.karts.get(e.id);
    if (!m) return;
    const k = m.userData.k;
    if (!k) return;
    const fx = Math.cos(k.angle), fy = Math.sin(k.angle), gz = k.z || 0;
    const at = (fwd, up) => new THREE.Vector3(k.x + fx * fwd, gz + up, k.y + fy * fwd);
    if (e.e === 'boost') {
      // exhaust blast and a ring kicked off the back
      for (let i = 0; i < 16; i++) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 1.6, 24), FLAME[i % 3], 1, 160, 0.45, { kind: i % 2 ? 'puff' : 'spark' });
      this.shocks.emit(k.x - fx * 26, gz + 4, k.y - fy * 26, 45, 0xffb38a);
    } else if (e.e === 'rush') {
      for (let i = 0; i < 30; i++) this.particles.emit(at(0, 18), RAINBOW[i % RAINBOW.length], 1, 260, 0.6, { kind: 'star' });
      this.shocks.emit(k.x, gz + 3, k.y, 90, 0xff8fc7);
    } else if (e.e === 'shield') {
      for (let i = 0; i < 20; i++) this.particles.emit(at(0, 22), i % 2 ? 0x8fd3ff : 0xffffff, 1, 200, 0.7, { kind: 'bubble', size: 1 + (i % 3) * 0.5 });
    } else if (e.e === 'magnet') {
      for (let i = 0; i < 16; i++) this.particles.emit(at(20, 16), i % 2 ? 0xff8fc7 : 0xffffff, 1, 160, 0.45);
    } else if (e.e === 'spring') {
      for (let i = 0; i < 18; i++) this.particles.emit(at(0, 3), i % 2 ? 0xffffff : 0x7fe0c0, 1, 200, 0.45, { kind: i % 3 ? 'puff' : 'spark', up: 0.4 });
      this.shocks.emit(k.x, gz + 2, k.y, 70, 0x7fe0c0);
    } else if (e.e === 'zap' || e.e === 'bee' || e.e === 'bomb') {
      // launch flash at the nose
      const col = e.e === 'zap' ? 0x8fd3ff : e.e === 'bee' ? 0xffe36e : 0xff8fc7;
      for (let i = 0; i < 12; i++) this.particles.emit(at(32, 16), i % 2 ? col : 0xffffff, 1, 150, 0.3);
    }
  }

  burst(x, y, color, n = 24) {
    for (let i = 0; i < n; i++) this.particles.emit(new THREE.Vector3(x, 12, y), color, 1, 220, 0.6, { kind: i % 3 ? 'spark' : 'star' });
  }

  /** A glider touching down: a ring of dust puffs rolling outwards. */
  landing(x, y) {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.particles.emit(new THREE.Vector3(x + Math.cos(a) * 18, 5, y + Math.sin(a) * 18), 0xffffff, 1, 12, 0.6, { kind: 'puff', size: 1.2, push: [Math.cos(a) * 130, 14, Math.sin(a) * 130] });
    }
  }

  /** Boom Bomb explosion: fat smoke, stars and sparks. */
  boom(x, y, z = 0) {
    const p = new THREE.Vector3(x, z + 14, y);
    for (let i = 0; i < 18; i++) this.particles.emit(p, [0xffd95a, 0xff9a5c, 0xff8fc7, 0xffffff][i % 4], 1, 300, 0.75, { kind: 'puff', size: 2.2 });
    for (let i = 0; i < 24; i++) this.particles.emit(p, [0xffe36e, 0xff8fc7, 0xffb38a, 0xffffff][i % 4], 1, 420, 0.7, { kind: i % 3 ? 'spark' : 'star', size: 1.3 });
    this.shocks.emit(x, z + 3, y, 120);
  }

  /** Boost ring flown through. */
  ringBurst(x, y, z) {
    for (let i = 0; i < 16; i++) this.particles.emit(new THREE.Vector3(x, z + 20, y), RAINBOW[i % RAINBOW.length], 1, 200, 0.5, { kind: 'star' });
  }

  /** Water splash where a kart enters or leaves a river. */
  splash(x, y, n = 14) {
    for (let i = 0; i < n * 1.5; i++) this.particles.emit(new THREE.Vector3(x, 6, y), i % 3 ? 0xa8e4ff : 0xffffff, 1, 190, 0.75, { kind: 'drop', up: 1.3, size: 1.3 });
    for (let i = 0; i < n * 0.6; i++) this.particles.emit(new THREE.Vector3(x, 4, y), 0xffffff, 1, 120, 0.6, { kind: 'puff', up: 0.4 });
    this.ripples.emit(x, 0.9, y, 46, 1.1);
  }
}

const RAINBOW = [0xff8fc7, 0xffb38a, 0xffe36e, 0x8fdc4a, 0x8fd3ff, 0xb9a2ff];
const FLAME = [0xffe36e, 0xffb38a, 0xffffff];
const ZAP_TRAIL = [0xfff6b8, 0x8fd3ff, 0xffffff];
const BLOB = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x4a2d5c, transparent: true, opacity: 0.18, depthWrite: false });
const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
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

// ------------------------------------------------------------------ effects
// Little painted pictures on camera-facing cards, all drawn in one call. In the picture red is light against shade
// and green is white highlight, so one puff can be any colour.
const FX = {
  //       cell, size, end size, gravity, drag, spin
  puff:   { cell: 0, size: 13, grow: 1.7, g: -30, drag: 3.2, spin: 1.2 },
  spark:  { cell: 1, size: 11, grow: 0.2, g: 300, drag: 0, spin: 5 },
  drop:   { cell: 2, size: 7, grow: 0.7, g: 420, drag: 0, spin: 0 },
  streak: { cell: 3, size: 26, grow: 0.8, g: 0, drag: 0, spin: 0 },
  star:   { cell: 4, size: 12, grow: 0.5, g: 220, drag: 0.8, spin: 6 },
  bubble: { cell: 5, size: 7, grow: 1.3, g: -40, drag: 2, spin: 0 },
};
let fxMap;
function fxTexture() {
  return fxMap ||= canvasTexture(512, 256, (g) => {
    const lit = (r, h = 0, a = 1) => `rgba(${r * 255 | 0},${h * 255 | 0},0,${a})`, disc = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
    const cell = (i, draw) => { g.save(); g.translate((i % 4) * 128 + 64, (i >> 2) * 128 + 64); g.beginPath(); g.rect(-62, -62, 124, 124); g.clip(); draw(); g.restore(); };
    cell(0, () => { // cartoon puff: shaded lumps with a lit crown
      const lumps = [[0, 4, 34], [-28, 10, 24], [28, 8, 25], [-14, -18, 26], [16, -20, 24], [2, 28, 24]];
      g.fillStyle = lit(0); for (const [x, y, r] of lumps) disc(x, y, r);
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = lit(0.6); for (const [x, y, r] of lumps) disc(x - 3, y - 7, r * 0.94);
      g.fillStyle = lit(1); for (const [x, y, r] of lumps) disc(x - 5, y - 13, r * 0.8);
      g.fillStyle = lit(1, 0.7); disc(-20, -28, 9);
    });
    cell(1, () => { // four-point sparkle in a soft glow
      const h = g.createRadialGradient(0, 0, 0, 0, 0, 58); h.addColorStop(0, lit(1, 0.5, 0.75)); h.addColorStop(0.4, lit(1, 0, 0.3)); h.addColorStop(1, lit(1, 0, 0));
      g.fillStyle = h; g.fillRect(-64, -64, 128, 128);
      for (const [r, hi] of [[56, 0], [36, 1]]) { g.fillStyle = lit(1, hi); g.beginPath(); for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); g.quadraticCurveTo(0, 0, Math.cos(a + Math.PI / 2) * r, Math.sin(a + Math.PI / 2) * r); } g.fill(); }
    });
    cell(2, () => { // droplet, point trailing (down)
      const d = (k) => { g.beginPath(); g.moveTo(0, 56 * k); g.bezierCurveTo(-10 * k, 26 * k, -34 * k, 10 * k, -34 * k, -16 * k); g.arc(0, -16 * k, 34 * k, Math.PI, 0); g.bezierCurveTo(34 * k, 10 * k, 10 * k, 26 * k, 0, 56 * k); g.fill(); };
      g.fillStyle = lit(0.25); d(1); g.fillStyle = lit(1); d(0.8); g.fillStyle = lit(1, 1); disc(-11, -24, 9);
    });
    cell(3, () => { const h = g.createLinearGradient(0, -60, 0, 60); h.addColorStop(0, lit(1, 0.4, 0)); h.addColorStop(0.25, lit(1, 0.4, 0.9)); h.addColorStop(1, lit(1, 0, 0)); g.fillStyle = h; g.beginPath(); g.ellipse(0, 0, 7, 58, 0, 0, Math.PI * 2); g.fill(); });
    cell(4, () => { // chunky star
      const st = (r) => { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.55 : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.3; g.stroke(); g.fill(); };
      g.fillStyle = g.strokeStyle = lit(0.15); st(46); g.fillStyle = g.strokeStyle = lit(1); st(33); g.fillStyle = lit(1, 0.9); disc(-9, -12, 6);
    });
    cell(5, () => { g.fillStyle = lit(1, 0, 0.25); disc(0, 0, 50); g.strokeStyle = lit(1, 0.3, 0.95); g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 48, 0, Math.PI * 2); g.stroke(); g.fillStyle = lit(1, 1); disc(-18, -20, 10); });
  });
}

/** Particle pool: dust, smoke, sparkles, droplets, stars. emit(point, colour, count, speed, seconds, options). */
class Particles {
  constructor(scene, look, max = 700) {
    this.max = max; this.next = 0;
    this.list = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), k: FX.spark }));
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = {};
    for (const [name, size] of [['iPos', 3], ['iVel', 3], ['iCol', 3], ['iInfo', 4]]) {
      const a = this.at[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a);
    }
    g.instanceCount = 0;
    // dust and smoke take the light of the course, so they do not glow at night
    const day = new THREE.Color(look.hemi[0]).multiplyScalar(look.hemi[2] / Math.PI).add(new THREE.Color(look.sunCol).multiplyScalar((look.sunK ?? 2) / Math.PI));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uMap: { value: fxTexture() }, uDay: { value: day }, uShade: ENV.uShade },
      vertexShader: `
        attribute vec3 iPos, iVel, iCol; attribute vec4 iInfo; // info: size, angle, cell, opacity
        varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vGlow;
        void main() {
          vec4 mv = viewMatrix * vec4( iPos, 1.0 );
          vec2 up = vec2( - sin( iInfo.y ), cos( iInfo.y ) );
          if ( iInfo.z > 1.5 && iInfo.z < 3.5 ) up = normalize( ( viewMatrix * vec4( iVel, 0.0 ) ).xy + vec2( 0.0, 0.001 ) ); // drops and streaks point the way they fly
          mv.xy += ( vec2( up.y, - up.x ) * position.x + up * position.y ) * iInfo.x * 0.5;
          mv.xyz -= normalize( mv.xyz ) * iInfo.x * 0.7; // nudged towards the camera so the road does not slice through it
          gl_Position = projectionMatrix * mv;
          vUv = ( vec2( mod( iInfo.z, 4.0 ), 1.0 - floor( iInfo.z / 4.0 ) ) + position.xy * 0.485 + 0.5 ) * vec2( 0.25, 0.5 );
          vCol = iCol; vA = iInfo.w; vGlow = iInfo.z == 0.0 || iInfo.z == 2.0 ? 0.0 : 1.0;
        }`,
      fragmentShader: `
        uniform sampler2D uMap; uniform vec3 uDay, uShade; varying vec2 vUv; varying vec3 vCol; varying float vA; varying float vGlow;
        void main() {
          vec4 t = texture2D( uMap, vUv );
          if ( t.a * vA < 0.01 ) discard;
          vec3 c = mix( vCol * mix( uShade, vec3( 1.0 ), 0.5 ), vCol, t.r );
          c = mix( c, vec3( 1.0 ), t.g ) * mix( uDay, vec3( 1.0 ), vGlow );
          gl_FragColor = vec4( c, t.a * vA );
          #include <colorspace_fragment>
        }`,
    }));
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }
  /** o: { kind, size (multiplier), up (0..1.5, how much it jumps), flat (spread sideways only), push: [x, y, z] extra velocity } */
  emit(p, color, n, speed, life, o = {}) {
    const k = FX[o.kind] || FX.spark, up = o.up ?? 0.8;
    for (let i = 0; i < n; i++) {
      const q = this.list[this.next]; this.next = (this.next + 1) % this.max;
      q.k = k; q.p.copy(p); q.c.set(color);
      q.v.set((Math.random() - 0.5) * speed, Math.random() * speed * up, (Math.random() - 0.5) * speed);
      if (o.push) q.v.set(q.v.x + o.push[0], q.v.y + o.push[1], q.v.z + o.push[2]);
      q.life = q.max = life * (0.6 + Math.random() * 0.4);
      q.size = k.size * (o.size || 1) * (0.75 + Math.random() * 0.5);
      q.a = Math.random() * 6.28; q.w = (Math.random() - 0.5) * k.spin;
    }
  }
  update(dt) {
    const { iPos, iVel, iCol, iInfo } = this.at;
    let n = 0;
    for (const q of this.list) {
      if (q.life <= 0) continue;
      q.life -= dt;
      const k = q.k, t = 1 - Math.max(0, q.life) / q.max;
      q.v.y -= k.g * dt;
      if (k.drag) q.v.multiplyScalar(Math.exp(-k.drag * dt));
      q.p.addScaledVector(q.v, dt); q.a += q.w * dt;
      q.p.toArray(iPos.array, n * 3); q.v.toArray(iVel.array, n * 3); q.c.toArray(iCol.array, n * 3);
      const born = Math.min(1, t * 8 + 0.35); // pops open, then grows (smoke) or shrinks (sparks) and fades at the end
      iInfo.array.set([q.size * born * (1 + (k.grow - 1) * t), q.a, k.cell, Math.min(1, (1 - t) * 2.6) * (k === FX.puff ? 0.8 : 1)], n * 4);
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of Object.values(this.at)) a.needsUpdate = true;
  }
}

/** Dark tyre marks left by drifting, fading out after a few seconds. One mesh for all karts. */
class Skids {
  constructor(scene, max = 360) {
    this.max = max; this.next = 0; this.t = 0; this.last = new Map();
    const idx = []; for (let i = 0; i < max; i++) idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 12), 3));
    g.setAttribute('born', new THREE.BufferAttribute(new Float32Array(max * 4).fill(-99), 1));
    g.setIndex(idx);
    this.now = { value: 0 };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uNow: this.now, uShade: ENV.uShade },
      vertexShader: 'attribute float born; uniform float uNow; varying float vA; void main() { vA = 1.0 - clamp( ( uNow - born ) / 5.0, 0.0, 1.0 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: 'uniform vec3 uShade; varying float vA; void main() { gl_FragColor = vec4( uShade * 0.2, vA * 0.3 );\n#include <colorspace_fragment>\n}',
    }));
    this.mesh.frustumCulled = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  /** Add to the mark of one wheel; `on` false lifts the wheel, so the next mark starts afresh. */
  mark(id, x, y, z, on) {
    const l = this.last.get(id);
    if (!on) { if (l) this.last.delete(id); return; }
    if (!l) { this.last.set(id, { x, z, w: 0 }); return; }
    const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz);
    if (d < 9) return;
    l.w = Math.min(2.3, l.w + 0.6); // a mark starts as a thin point
    const w = l.w, nx = (-dz / d) * w, nz = (dx / d) * w, i = this.next, { position, born } = this.geo.attributes; this.next = (i + 1) % this.max;
    if (d < 60) {
      const e = l.e || [l.x, l.z, l.x, l.z], f = [x - nx, z - nz, x + nx, z + nz];
      position.array.set([e[0], y, e[1], e[2], y, e[3], f[0], y, f[1], f[2], y, f[3]], i * 12);
      born.array.fill(this.now.value, i * 4, i * 4 + 4);
      position.needsUpdate = born.needsUpdate = true;
      this.until = this.now.value + 5; l.e = f;
    } else l.e = null;
    l.x = x; l.z = z;
  }
  update(dt) { this.now.value += dt; this.mesh.visible = this.now.value < (this.until || 0); }
}
