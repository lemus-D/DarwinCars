// The 3D race view: renderer, chase camera behind your kart, kart models, items, effects.
import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildKart, poseKart, setDetail, setFade, prepareFar, clearFar, freeKart, KART_NIGHT } from './models.js';
import { canvasTexture, mixHex } from './toon.js';
import { ENV } from './scenery/shade.js';
import { oilSlick, zapOrb, buzzyBee, rainCloud, boomBomb, makeRipples, makeShocks } from './hazards.js';
import { tagText } from '../shared/names.js';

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

// Seconds for a kart to appear as it drives out from under the camera, and to go when it drops back there.
const FADE_IN = 0.6, FADE_OUT = 0.3;
const GHOST_FADE = 0.45; // how much of a time trial ghost is there
const HAZARD = { oil: oilSlick, bee: buzzyBee, cloud: rainCloud, bomb: boomBomb, zap: zapOrb };
const nextPaint = () => new Promise((done) => { requestAnimationFrame(() => setTimeout(done)); setTimeout(done, 250); }); // hidden tabs get no animation frames
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

export class RaceView {
  constructor(canvas) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = !!import.meta.env?.DEV; // asking for the logs makes loading wait for the graphics card
    this.maxRatio = Math.min(window.devicePixelRatio || 1, 2);
    this.renderer.setPixelRatio(this.maxRatio);
    // three.js comes back from a lost graphics context with an empty shadow map
    canvas.addEventListener('webglcontextrestored', () => { this.renderer.shadowMap.needsUpdate = true; });
    this.pace = { t: 0, n: 0, from: null, locked: false, wait: 0, slow: 0, noShadows: false };
    this.recallPace();
    this.fxAcc = 0; this.fx = true;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.camera = new THREE.PerspectiveCamera(68, 1, 2, 9000);
    this.karts = new Map();
    this.cam = null;
    this.airLift = 0;
    this.ready = false; // nothing is drawn until a course is built and warmed up
    this.waiting = []; // the karts asked for in the meantime
  }

  /** Show a cover, build the course behind it, then get everything a race can show onto the graphics card, so nothing stalls mid-race. karts: who will race ({ id, character, kart, skin, name, isMe }), as far as known. */
  async load(track, karts = []) {
    const job = this.job = {}, replaced = () => job !== this.job;
    this.dispose(this.track === track); // the course on screen can stay: only the racers change
    this.waiting = karts;
    this.track = track;
    this.cover ||= new Cover(this.renderer.domElement);
    this.cover.show(this.attract ? null : track.def);
    await nextPaint();
    if (replaced()) return;
    this.build(track);
    const extras = new THREE.Group();
    for (const make of Object.values(HAZARD)) extras.add(make());
    for (const k of this.waiting) {
      prepareFar(this.kartModel(k), this.world.ctx.water.length > 0);
      await wait(0); // one at a time, so the countdown keeps running
      if (replaced()) return;
    }
    this.stage.add(extras);
    // one kart half faded, so those shaders are ready too
    const rival = this.waiting.find((k) => !k.isMe), faded = rival && this.kartModel(rival);
    if (faded) setFade(faded, 0.5);
    await wait(0);
    if (replaced()) return;
    await Promise.race([this.renderer.compileAsync(this.scene, this.camera), wait(5000)]);
    // finish pictures and shaders in small bites, so the countdown behind the cover never freezes for long
    const jobs = this.renderer.info.programs.map((p) => () => p.getUniforms());
    const maps = new Set(); this.scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.map?.image) maps.add(m.map); });
    for (const map of maps) jobs.push(() => this.renderer.initTexture(map));
    let t = performance.now();
    for (const run of jobs) {
      if (replaced()) return;
      run();
      if (performance.now() - t > 24) { await wait(0); t = performance.now(); }
    }
    if (replaced()) return;
    await this.warmUp(replaced);
    if (replaced()) return;
    this.stage.remove(extras);
    if (faded) setFade(faded, 1);
    this.ready = true;
    await nextPaint(); // the first real frame, still under the cover
    if (!replaced()) this.cover.hide();
  }

  /**
   * three.js sends a shape to the graphics card the first time it comes into view, which would make the first lap stutter. So draw everything once,
   * into a single pixel behind the cover, a few pieces at a time. Whatever does not fit in the time limit is sent on first sight after all.
   */
  async warmUp(replaced) {
    const r = this.renderer, scene = this.scene, world = this.world, cam = this.camera.clone(), undo = [], list = [], seen = new Set();
    const LAYER = 1, port = r.getViewport(new THREE.Vector4()), most = matchMedia('(pointer: coarse)').matches ? 300e3 : 600e3, end = performance.now() + 1500;
    const set = (o, key, v) => { const was = o[key]; if (was !== v) { undo.push(() => { o[key] = was; }); o[key] = v; } };
    cam.layers.set(LAYER);
    scene.traverse((o) => { if (o.isLight) o.layers.enable(LAYER); }); // with other lights every shader would be built anew
    const collect = (o) => {
      if (o.isLight) return;
      set(o, 'visible', true); if (o.isLOD) set(o, 'autoUpdate', false);
      if (!o.geometry || !o.material) return;
      const key = `${o.geometry.id}|${[o.material].flat().map((m) => m.id)}|${o.isInstancedMesh ? o.id : ''}`;
      if (seen.has(key)) return;
      seen.add(key); set(o, 'frustumCulled', false); list.push(o);
    };
    (world.warm ? this.stage : scene).traverse(collect); // a course that stayed from the last race is there already
    const sun = r.shadowMap.needsUpdate;
    let bite = [], size = 0, t = performance.now(), late = false;
    const flush = () => {
      r.shadowMap.needsUpdate = false; r.autoClear = false; r.setViewport(0, 0, 1, 1);
      for (const o of bite) o.layers.enable(LAYER);
      try { r.render(scene, cam); } finally {
        for (const o of bite) o.layers.disable(LAYER);
        r.shadowMap.needsUpdate = sun; r.autoClear = true; r.setViewport(port);
        bite = []; size = 0;
      }
    };
    try {
      for (const o of list) {
        bite.push(o); for (const a of Object.values(o.geometry.attributes)) size += (a.data || a).array.byteLength;
        if (size < most && bite.length < 40) continue;
        flush();
        if (performance.now() > end) { late = true; break; }
        if (performance.now() - t > 24) { await wait(0); if (replaced()) return; t = performance.now(); }
      }
      if (bite.length) flush();
      if (!late) world.warm = true;
    } finally {
      for (const f of undo) f();
      this.resize(); // the window may have changed meanwhile
    }
  }

  /** The same without cover or warm-up, all in one go (dev pages). */
  loadNow(track) {
    this.dispose();
    this.track = track;
    this.build(track);
    this.ready = true;
  }

  build(track) {
    this.endTrial();
    this.world ||= buildWorld(track, this.renderer);
    if (this.pace.noShadows) this.world.sunShadows(false);
    Object.assign(this.pace, { t: 0, n: 0, wait: 4, slow: 0 }); // the first seconds of a race are no measure
    this.scene = this.world.scene;
    this.scene.add(this.stage = new THREE.Group()); // everything that belongs to one race rather than to the course
    this.hazardGroup = new THREE.Group();
    this.stage.add(this.hazardGroup);
    const look = this.world.ctx.look;
    KART_NIGHT.value = track.def.dark ? 1 : 0;
    this.particles = new Particles(this.stage, look);
    this.skids = new Skids(this.stage);
    this.camZ = 0;
    this.dust = mixHex(look.ground.a, '#f8e6d0', 0.82); // off the road the karts kick up the colour of the ground
    this.ripples = makeRipples(this.stage);
    this.shocks = makeShocks(this.stage, 10);
    this.cam = null;
    this.airLift = 0;
  }

  /** keep: hold on to the course and clear away only the race that was run on it. */
  dispose(keep = false) {
    keep &&= !!this.world;
    // Hand the course back to the graphics card: three.js holds on to buffers until told otherwise. Things shared between races are simply uploaded again
    // the next time they are drawn. Materials stay, so their shaders need no second compile.
    const seen = new Set(), drop = (x) => { if (x && !seen.has(x)) { seen.add(x); x.dispose(); } };
    (keep ? this.stage : this.scene)?.traverse((o) => {
      if (o.geometry) drop(o.geometry);
      if (o.isInstancedMesh) drop(o);
      for (const m of [o.material].flat()) if (m) for (const t of [m.map, m.emissiveMap, ...Object.values(m.uniforms || {}).map((u) => u?.value)]) if (t?.isTexture) drop(t);
    });
    if (keep) this.scene.remove(this.stage);
    else { this.world?.dispose(); this.world = null; }
    this.stage = null;
    clearFar();
    for (const m of this.karts.values()) freeKart(m);
    this.karts.clear();
    this.hazMeshes?.clear();
    this.dying = [];
    this.hazT = undefined;
    this.scene = null;
    this.ready = false;
    this.waiting = [];
  }

  /**
   * Phones that can't keep up get fewer pixels, and at last no sun shadows, instead of a choppy race. Call once per race frame with real frame time.
   * Screens show a frame only at fixed moments, so one step may change nothing while two double the frame rate: judge only when all has been tried.
   */
  keepPace(dt) {
    const p = this.pace;
    if (p.locked || !this.ready || dt > 0.25) return; // a pause or tab switch isn't a slow frame
    if (p.wait > 0) { p.wait -= dt; return; }
    p.t += dt; p.n++;
    if (p.t < 1.2) return;
    const avg = p.t / p.n, ratio = this.renderer.getPixelRatio();
    p.t = 0; p.n = 0;
    if (avg < 0.0205) { p.slow = 0; if (p.from) { p.from = null; this.keepLook(); } return; } // a 50 Hz screen is fine too
    if (!p.from && (++p.slow < 2 || (ratio <= 1 && p.noShadows))) return; // once may be a hiccup
    p.from ||= { avg, ratio, noShadows: p.noShadows };
    p.wait = 0.2; // the change itself takes a moment
    if (ratio > 1) this.renderer.setPixelRatio(ratio > 1.2 ? Math.max(1, ratio * 0.75) : 1);
    else if (!p.noShadows) { p.noShadows = true; this.world.sunShadows(false); }
    else {
      p.locked = true; // nothing left to try
      if (avg > p.from.avg * 0.9) this.endTrial(); // no faster (say, a phone in low-power mode capped at 30): put it all back
      else { p.from = null; this.keepLook(); }
    }
  }

  /** Back to how it looked before an unfinished or useless attempt to go faster. */
  endTrial() {
    const p = this.pace, from = p.from;
    if (!from) return;
    p.from = null;
    this.renderer.setPixelRatio(Math.min(this.maxRatio, from.ratio));
    if (p.noShadows !== from.noShadows) { p.noShadows = from.noShadows; this.world?.sunShadows(!from.noShadows); }
  }

  /** Remember for a day what worked. It counts only once two visits needed it: a single slow spell may have had another cause. */
  keepLook() {
    if (this.pace.noted) return;
    this.pace.noted = true;
    const visits = Math.min(2, (this.keptLook()?.visits || 0) + 1);
    try { localStorage.setItem('darwincars.pace', JSON.stringify({ ratio: this.renderer.getPixelRatio(), noShadows: this.pace.noShadows, visits, at: Date.now() })); } catch { /* private mode */ }
  }

  keptLook() {
    let kept = null; try { kept = JSON.parse(localStorage.getItem('darwincars.pace')); } catch { /* nothing kept */ }
    return kept && Number.isFinite(kept.ratio) && Date.now() - kept.at < 864e5 ? kept : null;
  }

  recallPace() {
    const kept = this.keptLook();
    if (!(kept?.visits >= 2)) return;
    this.renderer.setPixelRatio(Math.min(this.maxRatio, Math.max(1, kept.ratio)));
    this.pace.noShadows = !!kept.noShadows;
  }

  resize() {
    const c = this.renderer.domElement;
    const w = c.clientWidth, h = c.clientHeight;
    if (!w || !h) return;
    this.high = h; // asking the page again every frame can force it to lay itself out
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
      m = buildKart(k.character, k.kart, k.skin, true);
      if (!k.isMe) { m.userData.tag = nameTag(k.name); m.add(m.userData.tag); }
      this.stage.add(m);
      this.karts.set(k.id, m);
    }
    return m;
  }

  /** karts: display states (see RaceClient.kartsForRender). me: the display state of this phone's kart. */
  render(dt, time, karts, me, hazards, inactiveBoxes) {
    if (!this.ready) { if (karts.length) this.waiting = karts; return; }
    // sparks and trails are emitted 60 times a second at most, whatever the screen's refresh rate
    this.fxAcc = Math.min(2, this.fxAcc + dt * 60);
    this.fx = this.fxAcc >= 0.99;
    if (this.fx) this.fxAcc = Math.max(0, this.fxAcc - 1);
    const seen = new Set();
    for (const k of karts) {
      const m = this.kartModel(k);
      seen.add(k.id);
      // launch ramps raise the road surface; airborne karts already carry their height in z
      const ground = k.mode === 'air' || k.route ? 0 : (this.world?.heightAt?.(k.x, k.y) || 0);
      k.z = (k.z || 0) + ground;
      k.ground = ground + (k.deck || 0);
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
      // other karts passing right under the chase camera would fill the screen: they fade out there and
      // fade back in as they pull ahead (on the grid that goes for every kart waiting behind mine)
      const u = m.userData, room = Math.max(u.shown ?? true ? 95 : 115, me ? Math.hypot(me.x - this.camera.position.x, me.y - this.camera.position.z) - 45 - 150 * (1 - (this.cam?.grid || 0)) : 0);
      // a ghost is see-through, and gone where it would sit on top of my own kart
      const solid = k.ghost ? GHOST_FADE * (k.alpha ?? 1) * (me ? clamp((Math.hypot(k.x - me.x, k.y - me.y) - 30) / 70, 0, 1) : 1) : 1;
      u.shown = (!me || k === me || camDist > room) && solid > 0.05;
      u.seen = clamp((u.seen ?? (u.shown ? 1 : 0)) + (u.shown ? dt / FADE_IN : -dt / FADE_OUT), 0, 1);
      setFade(m, k === me ? 1 : u.seen * solid);
      if (k.ghost) continue; // stirs up no dust and leaves no marks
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
      // a stalled engine coughs dark smoke
      if (this.fx && k.stall > 0 && Math.random() < 0.5) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 0.7, 30).setY(gz + 10), 0x8a7a94, 1, 14, 0.9, { kind: 'puff', size: 1.1, push: [-Math.cos(k.angle) * 26, 22, -Math.sin(k.angle) * 26] });
      if (this.fx && k.boost > 0) {
        // hot streaks off the exhausts, carried along by the kart so they trail behind it
        const push = [Math.cos(k.angle) * k.speed * 0.45, 0, Math.sin(k.angle) * k.speed * 0.45];
        this.particles.emit(rearWheel(k, Math.random() < 0.5 ? 0.4 : -0.4, 34).setY(gz + 9), 0xffe9a0, 1, 22, 0.3, { kind: 'streak', size: 0.9, to: 0xff7a3c, push });
        if (Math.random() < 0.3) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 0.8, 40).setY(gz + 8), 0xffd95a, 1, 50, 0.3, { size: 0.7, to: 0xff7a3c, push });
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
          // spray and foam peel off both sides of the swim ring and stay low, so the kart itself is never covered
          const s = Math.random() < 0.5 ? 1 : -1, fx = Math.cos(k.angle), fy = Math.sin(k.angle), out = [-fy * s * 60 + fx * sp * 0.3, 0, fx * s * 60 + fy * sp * 0.3];
          this.particles.emit(rearWheel(k, s * 1.7, 8), Math.random() < 0.5 ? 0xffffff : 0xa8e4ff, 1, 40 + sp * 0.1, 0.4, { kind: 'drop', up: 1.1, push: out });
          if (Math.random() < 0.6) this.particles.emit(rearWheel(k, s * 1.8, 30), 0xffffff, 1, 16, 0.5, { kind: 'puff', size: 0.42, a: 0.6, up: 0.4, push: out });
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
    for (const [id, m] of this.karts) if (!seen.has(id)) { m.visible = false; freeKart(m); this.karts.delete(id); } // stays in the stage, so dispose() finds its shapes and pictures

    this.drawHazards(hazards, time);
    this.world.update(time, inactiveBoxes);
    this.particles.update(Math.min(dt, 0.05));
    this.skids.update(Math.min(dt, 0.05));
    this.ripples.update(dt);
    this.shocks.update(dt);
    if (me) { this.updateCamera(dt, me, time); this.showTags(dt, me); }
    this.world.frame(this.camera);
    this.renderer.render(this.scene, this.camera);
  }

  /** Name tags above the other racers. The nearest gets its spot; one that would cover it moves up, and only hides when there's no room. */
  showTags(dt, me) {
    const cam = this.camera, shown = [], tall = Math.tan((cam.fov * Math.PI) / 360), sharp = this.high || this.renderer.domElement.clientHeight;
    cam.updateMatrixWorld();
    const list = [...this.karts.values()].filter((m) => m.userData.tag).map((m) => ({ m, d: m.position.distanceTo(cam.position) })).sort((a, b) => a.d - b.d);
    const mine = Math.hypot(me.x - cam.position.x, me.y - cam.position.z);
    for (const { m, d } of list) {
      const tag = m.userData.tag, u = tag.userData, s = Math.max(1, (d * tall * 2 * TAG_PX) / (sharp * TAG_H)); // never smaller than TAG_PX on screen
      tag.scale.set(u.w * s, TAG_H * s, 1);
      _p.copy(m.position); _p.y += TAG_Y; _p.project(cam);
      const w = (u.w * s) / 2 / (d * tall * cam.aspect), h = (TAG_H * s) / 2 / (d * tall);
      const x = Math.abs(_p.x) < 1.1 ? clamp(_p.x, w - 0.98, 0.98 - w) : _p.x; // slides in from the edge of the screen while its racer is in view
      tag.center.x = 0.5 + (_p.x - x) / (2 * w);
      const near = m.userData.shown && _p.z < 1 && d > mine * 0.8; // not the ones between the camera and me
      const free = (y) => !shown.some((o) => Math.abs(o.x - x) < o.w + w && Math.abs(o.y - y) < o.h + h);
      let up = 0;
      while (up < TAG_UP && !free(_p.y + h + up * h)) up++;
      const clear = near && d < TAG_FAR && up < TAG_UP;
      if (clear) shown.push({ x, y: _p.y + h + up * h, w, h });
      const lift = clear ? (up * TAG_H * s) / 2 : u.lift;
      u.lift = tag.visible ? u.lift + (lift - u.lift) * ease(10, dt) : lift;
      tag.position.y = TAG_Y + u.lift;
      const mat = tag.material, want = clear ? Math.min(1, (TAG_FAR - d) / 150) : 0;
      mat.opacity = near ? mat.opacity + (want - mat.opacity) * ease(12, dt) : 0;
      tag.visible = mat.opacity > 0.03;
    }
  }

  updateCamera(dt, me, time = 0) {
    if (this.attract) return this.attractCamera(dt, me, time);
    // the camera follows a smoothed heading so drifts swing the view a little
    const c = this.cam ||= { a: me.angle, x: me.x, y: me.y, ta: me.angle, tx: me.x, ty: me.y, grid: Math.abs(me.speed) < 15 ? 1 : 0 };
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
    if (c.grid > 0) this.gridCamera(dt, me, c, fx, fy);
    // gliding: the view rolls gently with the bank
    this.camRoll = (this.camRoll || 0) + ((lift * -(me.steerInput || 0) * 0.07) - (this.camRoll || 0)) * ease(3, dt);
    if (this.camRoll) this.camera.rotateZ(this.camRoll);
    const targetFov = this.baseFov + (me.boost > 0 ? 10 : 0) + lift * 7;
    this.camera.fov += (targetFov - this.camera.fov) * ease(4, dt);
    this.camera.updateProjectionMatrix();
  }

  /** Waiting on the grid: lower (on upright phones further back), turned a little towards the line and tilted up so the whole start banner is in view. Eases into the chase camera once we drive off. */
  gridCamera(dt, me, c, fx, fy) {
    if (Math.abs(me.speed) > 15) c.away = true;
    if (c.away) c.grid = Math.max(0, c.grid - dt / 1.3);
    const t = c.grid * c.grid * (3 - 2 * c.grid), cam = this.camera, tall = cam.aspect < 1;
    const back = tall ? 270 : CAM.back, up = tall ? 118 : 72, gate = this.track.pts[0], x = c.x - fx * back, z = c.y - fy * back;
    const gx = gate[0] - x, gz = gate[1] - z, d = Math.max(120, gx * fx + gz * fy); // from the camera to the banner
    const half = (this.baseFov * Math.PI) / 360, tilt = clamp(Math.atan2(192 - up, d) - half * (tall ? 0.62 : 0.94), -0.36, -0.02);
    const a = c.a + Math.atan2(gz * fx - gx * fy, d) * (tall ? 0.9 : 0.6);
    _p.set(x + Math.cos(a) * 100, up + Math.tan(tilt) * 100 + this.camZ, z + Math.sin(a) * 100);
    _q.copy(cam.quaternion);
    cam.position.lerp(_v.set(x, up + this.camZ, z), t);
    _m.lookAt(_v, _p, cam.up); _r.setFromRotationMatrix(_m);
    cam.quaternion.copy(_q.slerp(_r, t));
  }

  /** Menu backdrop: a slow, low shot swinging in front of one kart, then behind the next. It stays over the road, so it never flies through the scenery. */
  attractCamera(dt, me, time) {
    if (!this.cam) { this.cam = { a: me.angle, x: me.x, y: me.y }; this.fromFront = !this.fromFront; }
    let da = me.angle - this.cam.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    this.cam.a += da * ease(1.5, dt);
    this.cam.x += (me.x - this.cam.x) * ease(24, dt);
    this.cam.y += (me.y - this.cam.y) * ease(24, dt);
    const orbit = this.cam.a + (this.fromFront ? 0.5 : 2.7) + Math.sin(time * 0.12) * 0.45;
    const dist = 225 + Math.sin(time * 0.21) * 30, ctx = this.world.ctx;
    let x = this.cam.x + Math.cos(orbit) * dist, z = this.cam.y + Math.sin(orbit) * dist;
    const f = ctx.frame(ctx.near(x, z).i, 0), sn = Math.sin(f.a), cs = Math.cos(f.a), lat = (z - f.z) * cs - (x - f.x) * sn;
    const over = lat - clamp(lat, 34 - ctx.half, ctx.half - 34);
    x += sn * over; z -= cs * over;
    this.camZ = (this.camZ ?? 0) + ((me.z || 0) - (this.camZ ?? 0)) * ease(4, dt);
    const y = 84 + Math.sin(time * 0.17) * 12 + this.camZ, flat = Math.max(60, Math.hypot(this.cam.x - x, this.cam.y - z));
    // turned so the kart stays clear of the logo and the button: low on the right, or on upright phones just above the button
    const tall = Math.tan((this.baseFov * Math.PI) / 360), wide = this.camera.aspect, tilt = Math.atan(tall * (wide > 1 ? 0.6 : 0.4)) - Math.atan2(y - this.camZ - 16, flat);
    const turn = Math.atan2(this.cam.y - z, this.cam.x - x) - (wide > 1 ? Math.atan(tall * wide * 0.42) : 0);
    this.camera.position.set(x, y, z);
    this.camera.lookAt(x + Math.cos(turn) * flat, y + Math.tan(tilt) * flat, z + Math.sin(turn) * flat);
    if (this.camera.fov !== this.baseFov) { this.camera.fov = this.baseFov; this.camera.updateProjectionMatrix(); }
  }

  drawHazards(list, time) {
    const g = this.hazardGroup;
    this.hazMeshes ||= new Map();
    this.dying ||= [];
    const live = new Set();
    const cx = this.camera.position.x, cz = this.camera.position.z;
    const dt = Math.min(0.1, Math.max(0, time - (this.hazT ?? time))); this.hazT = time;
    for (const [id, kind, x, y, z, rest] of list) {
      live.add(id);
      let m = this.hazMeshes.get(id);
      if (!m) {
        // each hazard sits in a wrapper so it can pop in / shrink out without touching its own animation
        const inner = (HAZARD[kind] || zapOrb)();
        m = new THREE.Group();
        m.add(inner);
        m.userData = { kind, inner, born: time };
        if (kind !== 'oil' && kind !== 'cloud') { m.userData.shadow = new THREE.Mesh(BLOB, BLOB_MAT); g.add(m.userData.shadow); }
        g.add(m);
        this.hazMeshes.set(id, m);
        if (kind === 'oil') this.splat(x, y);
      }
      const u = m.userData, h = z || 0;
      if (kind === 'oil') m.position.set(x, 0.9 + z + (this.world.heightAt(x, y) || 0), y);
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
        u.inner.userData.landed = !!rest;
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
    if (!m || !this.ready) return;
    const k = m.userData.k;
    if (!k) return;
    const fx = Math.cos(k.angle), fy = Math.sin(k.angle), gz = k.z || 0;
    const at = (fwd, up) => new THREE.Vector3(k.x + fx * fwd, gz + up, k.y + fy * fwd);
    if (e.e === 'boost' || (e.e === 'launch' && e.how !== 'stall')) {
      // exhaust blast
      const push = [fx * k.speed * 0.4, 8, fy * k.speed * 0.4];
      for (let i = 0; i < 10; i++) this.particles.emit(rearWheel(k, (Math.random() - 0.5) * 1.3, 30).setY(gz + 8), 0xfff0a8, 1, 90, 0.32, { kind: i % 3 ? 'spark' : 'puff', size: i % 3 ? 0.9 : 0.6, a: i % 3 ? 1 : 0.6, to: 0xff7a3c, push });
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
    if (!this.ready) return;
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
    if (!this.ready) return;
    const p = new THREE.Vector3(x, z + 14, y);
    for (let i = 0; i < 18; i++) this.particles.emit(p, [0xffd95a, 0xff9a5c, 0xff8fc7, 0xffffff][i % 4], 1, 300, 0.75, { kind: 'puff', size: 2.2 });
    for (let i = 0; i < 24; i++) this.particles.emit(p, [0xffe36e, 0xff8fc7, 0xffb38a, 0xffffff][i % 4], 1, 420, 0.7, { kind: i % 3 ? 'spark' : 'star', size: 1.3 });
    this.shocks.emit(x, z + 3, y, 120);
  }

  /** Boost ring flown through. */
  ringBurst(x, y, z) {
    if (!this.ready) return;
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
const ZAP_TRAIL = [0xfff6b8, 0x8fd3ff, 0xffffff];
const BLOB = new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2);
const BLOB_MAT = new THREE.MeshBasicMaterial({ color: 0x4a2d5c, transparent: true, opacity: 0.28, depthWrite: false });
const easeOutBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const gzOf = (k) => k.z || 0;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const _p = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _m = new THREE.Matrix4();

function rearWheel(k, side, back = 18) {
  const fx = Math.cos(k.angle), fy = Math.sin(k.angle);
  return new THREE.Vector3(k.x - fx * back - fy * side * 16, 3 + (k.z || 0), k.y - fy * back + fx * side * 16);
}

const TAG_Y = 77, TAG_H = 14; // where a tag starts above the kart, and how tall it is
const TAG_PX = 28; // smallest height on screen, so far racers stay readable
const TAG_FAR = 1300;
const TAG_UP = 9; // half-steps a tag may climb to clear the ones in front
let tagRuler;

function nameTag(name) {
  const text = tagText(name), font = `700 ${text === name ? 38 : 46}px 'Fredoka', 'Nunito', system-ui, sans-serif`;
  tagRuler ||= document.createElement('canvas').getContext('2d');
  tagRuler.font = font;
  const W = Math.ceil(Math.max(96, tagRuler.measureText(text).width + 56)), H = 84;
  const tex = canvasTexture(W, H, (ctx, w, h) => {
    const x = 8, tw = w - 16, y = 10, th = h - 22, r = th / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.arcTo(x + tw, y, x + tw, y + th, r); ctx.arcTo(x + tw, y + th, x, y + th, r);
    ctx.arcTo(x, y + th, x, y, r); ctx.arcTo(x, y, x + tw, y, r); ctx.closePath();
    ctx.shadowColor = 'rgba(74,45,92,0.25)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#fff8fc'; ctx.fill();
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = '#ff8fc7'; ctx.stroke();
    ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#4a2d5c'; ctx.fillText(text, w / 2, y + th / 2 + 2);
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 }));
  s.center.set(0.5, 0); // grows upwards, off the racer's head
  s.userData = { w: (TAG_H * W) / H, lift: 0 };
  s.scale.set(s.userData.w, TAG_H, 1);
  s.position.y = TAG_Y;
  s.visible = false;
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
const _c = new THREE.Color();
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
    this.list = Array.from({ length: max }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), c: new THREE.Color(), to: new THREE.Color(), k: FX.spark }));
    const g = this.geo = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.at = {};
    for (const [name, size] of [['iPos', 3], ['iVel', 3], ['iCol', 3], ['iInfo', 4]]) {
      const a = this.at[name] = new THREE.InstancedBufferAttribute(new Float32Array(max * size), size);
      a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(name, a);
    }
    this.attrs = Object.values(this.at);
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
          float d = length( mv.xyz ), size = min( iInfo.x, d * 0.07 ); // never a big blot right in front of the camera
          mv.xy += ( vec2( up.y, - up.x ) * position.x + up * position.y ) * size * 0.5;
          mv.xyz -= normalize( mv.xyz ) * size * 0.7; // nudged towards the camera so the road does not slice through it
          gl_Position = projectionMatrix * mv;
          vUv = ( vec2( mod( iInfo.z, 4.0 ), 1.0 - floor( iInfo.z / 4.0 ) ) + position.xy * 0.485 + 0.5 ) * vec2( 0.25, 0.5 );
          vCol = iCol; vA = iInfo.w * smoothstep( 55.0, 105.0, d ); vGlow = iInfo.z == 0.0 || iInfo.z == 2.0 ? 0.0 : 1.0;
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
  /** o: { kind, size (multiplier), up (0..1.5, how much it jumps), push: [x, y, z] extra velocity, to: the colour it turns into, a: opacity } */
  emit(p, color, n, speed, life, o = {}) {
    const k = FX[o.kind] || FX.spark, up = o.up ?? 0.8;
    for (let i = 0; i < n; i++) {
      const q = this.list[this.next]; this.next = (this.next + 1) % this.max;
      q.k = k; q.p.copy(p); q.c.set(color); q.to.set(o.to ?? color); q.alpha = o.a ?? 1;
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
      q.p.toArray(iPos.array, n * 3); q.v.toArray(iVel.array, n * 3); _c.lerpColors(q.c, q.to, t).toArray(iCol.array, n * 3);
      const born = Math.min(1, t * 8 + 0.35); // pops open, then grows (smoke) or shrinks (sparks) and fades at the end
      const f = iInfo.array, o = n * 4;
      f[o] = q.size * born * (1 + (k.grow - 1) * t); f[o + 1] = q.a; f[o + 2] = k.cell; f[o + 3] = Math.min(1, (1 - t) * 2.6) * (k === FX.puff ? 0.8 : 1) * q.alpha;
      n++;
    }
    this.geo.instanceCount = n;
    this.mesh.visible = n > 0;
    if (n) for (const a of this.attrs) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } // only the live ones go to the graphics card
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
    const { position, born } = this.geo.attributes;
    if (!on) {
      if (!l) return;
      if (l.made.length < 3) { for (const i of l.made) { born.array.fill(-99, i * 4, i * 4 + 4); born.addUpdateRange(i * 4, 4); } born.needsUpdate = true; } // a stray sliver, not a mark
      this.last.delete(id); return;
    }
    if (!l) { this.last.set(id, { x, z, w: 0, made: [] }); return; }
    const dx = x - l.x, dz = z - l.z, d = Math.hypot(dx, dz);
    if (d < 9) return;
    l.w = Math.min(2.3, l.w + 0.6); // a mark starts as a thin point
    const w = l.w, nx = (-dz / d) * w, nz = (dx / d) * w, i = this.next; this.next = (i + 1) % this.max;
    if (d < 130) { // slow phones take big steps
      const e = l.e || [l.x, l.z, l.x, l.z], f = [x - nx, z - nz, x + nx, z + nz];
      position.array.set([e[0], y, e[1], e[2], y, e[3], f[0], y, f[1], f[2], y, f[3]], i * 12);
      born.array.fill(this.now.value, i * 4, i * 4 + 4);
      position.addUpdateRange(i * 12, 12); born.addUpdateRange(i * 4, 4);
      position.needsUpdate = born.needsUpdate = true;
      this.until = this.now.value + 5; l.e = f; if (l.made.length < 3) l.made.push(i);
    } else l.e = null;
    l.x = x; l.z = z;
  }
  update(dt) { this.now.value += dt; this.mesh.visible = this.now.value < (this.until || 0); }
}

/** The card over the 3D canvas while a course is being built: its name, its colours and a rolling wheel. Behind the menus the canvas just fades in instead. */
class Cover {
  constructor(canvas) {
    this.canvas = canvas;
    const el = this.el = document.createElement('div');
    el.setAttribute('role', 'status');
    el.style.cssText = 'position:fixed;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:26px;text-align:center';
    el.innerHTML = `<svg viewBox="-50 -50 100 100" width="92" height="92" fill="none" stroke="#4a2d5c" stroke-width="5">
      <circle r="44" fill="#4a2d5c"/><circle r="27" fill="#fff8fc"/><path d="M0-25V25M-22-12 22 12M-22 12 22-12" stroke="currentColor" stroke-width="7"/><circle r="8" fill="#ffe36e"/></svg>
      <b style="font:700 clamp(34px,7vw,64px)/1.05 var(--display);color:#fff;-webkit-text-stroke:.16em #4a2d5c;paint-order:stroke fill;padding:0 20px"></b>`;
    canvas.after(el);
    // turned by the browser's own compositor, so it keeps rolling while the course is being built
    this.roll = el.firstElementChild.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(360deg)' }], { duration: 900, iterations: Infinity });
  }
  show(def) {
    const { el, canvas } = this;
    this.fade?.cancel();
    canvas.style.opacity = 0;
    el.style.display = def ? 'flex' : 'none';
    if (!def) return;
    el.lastElementChild.textContent = def.name;
    el.style.color = def.theme.curbA;
    el.style.background = `radial-gradient(circle at 50% 42%, #ffffff55, transparent 60%), ${def.theme.bg}`;
    this.roll.play();
  }
  hide() {
    const { el, canvas } = this, card = el.style.display !== 'none';
    canvas.style.opacity = 1;
    this.fade = card ? el.animate([{ opacity: 1 }, { opacity: 0 }], 260) : canvas.animate([{ opacity: 0 }, { opacity: 1 }], 500);
    this.fade.onfinish = () => { el.style.display = 'none'; this.roll.pause(); };
  }
}
