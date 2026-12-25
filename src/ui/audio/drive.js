// The running sounds of a race: engines, tyres, wind, water, rivals going by, and the air of the course.
// A fixed set of loops (loops.js) plays all the time, mostly silent; every frame only turns the knobs that
// audibly moved. The music is the star, so engines are thinned out where the band plays.
import { ENGINE_HZ } from './loops.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const step = (x, a, b) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
const near = (x, to, dt, tau) => to + (x - to) * Math.exp(-dt / tau);

// puffs per second at idle and at top speed; level evens the karts out
const MOTOR = { buggy: { idle: 17, top: 98, level: 1 }, zipper: { idle: 23, top: 126, level: 0.78 }, comet: { idle: 20, top: 110, level: 1 }, tubby: { idle: 13, top: 78, level: 1.75 } };
const motor = (kart) => (MOTOR[kart] ? kart : 'buggy');
// [speed from, to, revs from, to]: revs climb, then drop a little at each change
const GEARS = [[0, 0.24, 0.2, 0.7], [0.24, 0.5, 0.46, 0.83], [0.5, 0.79, 0.58, 0.93], [0.79, 1, 0.72, 1]];
const COMMON = ['wind', 'sparks', 'skid', 'jet', 'glide', 'dirt', 'water'];
const TRACKS = ['meadow', 'canyon', 'frosty', 'neon', 'lagoon', 'sky'];
const LEVEL = { me: 0.34, rival: 0.32, wind: 0.1, sparks: 0.15, skid: 0.17, jet: 0.24, glide: 0.2, dirt: 0.3, water: 0.24, amb: 0.17, whoosh: 0.5 };
// GRID: no music plays yet on the grid, so engines and the place itself fill the air
const HEAR = 700, SOUND_SPEED = 2600; // world units (per second)
const RIVALS = 3, GRID = 2.2, TICK = 1 / 45, TRIM = 1.05;

/** Which gear for this speed; it holds on a little when slowing down so it doesn't hunt between two. */
const pickGear = (v, g) => { while (g < 3 && v > GEARS[g][1]) g++; while (g > 0 && v < GEARS[g][0] - 0.05) g--; return g; };
const revsIn = (g, v) => { const [a, b, lo, hi] = GEARS[g]; return v > 1 ? 1 + (v - 1) * 0.4 : lo + (hi - lo) * clamp((v - a) / (b - a), -0.3); };

export class Drive {
  constructor(ctx, bank, out) { Object.assign(this, { ctx, bank, out, on: null }); }

  /** The loops a race needs. kartIds: mine first, then the rivals'. */
  static keys(kartIds, trackId) {
    const ids = (kartIds.length ? kartIds : ['buggy']).map(motor), amb = TRACKS.includes(trackId) ? [`amb_${trackId}`] : [];
    return [...new Set([`engine_${ids[0]}`, `engine_${ids[0]}_hi`, ...amb, ...COMMON, ...ids.map((k) => `engine_${k}_hi`)])].map((n) => `loop:${n}`);
  }

  start({ kart, trackId }) {
    this.stop();
    const c = this.ctx, on = (this.on = { voices: [], kart: motor(kart) });
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
    const F = (type, f, q, to, db = 0) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; b.connect(to); return b; };
    const P = (pan, to) => { if (!c.createStereoPanner) return G(1, to); const p = c.createStereoPanner(); p.pan.value = pan; p.connect(to); return p; };
    on.fade = G(0, this.out); on.fade.gain.setTargetAtTime(TRIM, c.currentTime, 0.12);
    on.bus = G(this.paused ? 0 : 1, on.fade); // pausing has its own knob
    // leave the bass to the band, step back where melodies live, and rasp a little above them (all a phone can play)
    const thin = F('highpass', 170, 0.6, F('peaking', 620, 0.55, F('peaking', 2300, 0.7, on.bus, 4), -6));
    on.lp = F('lowpass', 1200, 0.5, thin); on.cut = this.knob(on.lp.frequency, 0.06, 0.03);
    on.lo = this.voice(`engine_${on.kart}`, on.lp); on.hi = this.voice(`engine_${on.kart}_hi`, on.lp);
    for (const n of COMMON) on[n] = this.voice(n, on.bus);
    if (TRACKS.includes(trackId)) on.amb = [[-0.65, 1], [0.65, 2 ** (-5 / 12)]].map(([pan, rate]) => { const v = this.voice(`amb_${trackId}`, P(pan, on.bus)); v.rate = rate; return v; });
    const crowd = F('highpass', 180, 0.6, F('peaking', 620, 0.55, on.bus, -5));
    on.rivals = Array.from({ length: RIVALS }, (_, i) => {
      const pan = P(0, crowd), lp = F('lowpass', 800, 0.5, pan), r = { v: this.voice(null, lp), id: null, kart: null, gear: 0, rel: 0, close: 0, revs: 0.1 * i, blip: 0, swap: 0 };
      r.cut = this.knob(lp.frequency, 0.08, 0.04); r.pan = pan.pan ? this.knob(pan.pan, 0.05, 0.03, 1) : () => {};
      return r;
    });
    const side = P(0, on.bus); on.whoosh = this.voice('wind', side); on.side = side.pan ? this.knob(side.pan, 0.04, 0.03, 1) : () => {};
    Object.assign(on, { revs: 0, gear: 0, load: 0, shift: 0, air: 0, wet: 0, jetT: 0, fresh: 1, clock: 0, wait: 0, ask: 0 });
    this.fill();
  }

  /** A parameter that only moves when you would hear it. eps: smallest change worth making, relative. */
  knob(param, tau, eps, floor = 0) {
    let last = param.value;
    return (v, slow = tau) => { if (v !== v || v === last || (Math.abs(v - last) <= eps * Math.max(Math.abs(last), floor || 1e-3) && v !== 0)) return; last = v; param.setTargetAtTime(v, this.ctx.currentTime, slow); };
  }
  /** One loop with its own volume; it starts as soon as the bank has the sound. */
  voice(name, to) {
    const g = this.ctx.createGain(); g.gain.value = 0; g.connect(to);
    const v = { name, g, rate: 1, src: null, vol: this.knob(g.gain, 0.05, 0.03, 0.004), turn: null };
    // silent until the sound has arrived, so a late one fades in instead of popping up at full level
    v.set = (vol, rate, slow) => { v.vol(vol < 0.0015 || !v.src ? 0 : vol, slow); if (rate) { v.rate = rate; v.turn?.(rate); } };
    this.on.voices.push(v);
    return v;
  }
  fill() {
    for (const v of this.on.voices) {
      if (v.src || !v.name) continue;
      const b = this.bank.get(`loop:${v.name}`);
      if (!b) continue;
      const s = this.ctx.createBufferSource();
      s.buffer = b.audio; s.loop = true; [s.loopStart, s.loopEnd] = b.loop; s.playbackRate.value = v.rate;
      v.turn = this.knob(s.playbackRate, 0.026, 0.004);
      s.connect(v.g); s.start(0, Math.random() * (b.loop[1] - b.loop[0]) * 0.9);
      v.src = s;
    }
  }
  drop(v) { if (v.src) { v.src.stop(); v.src.disconnect(); v.src = null; v.turn = null; } }

  stop() {
    const on = this.on, t = this.ctx.currentTime;
    this.on = null; this.paused = false;
    if (!on) return;
    on.fade.gain.cancelScheduledValues(t); on.fade.gain.setTargetAtTime(0, t, 0.035);
    const live = on.voices.filter((v) => v.src);
    for (const v of live) v.src.stop(t + 0.2);
    if (live.length) live[0].src.onended = () => on.fade.disconnect(); else on.fade.disconnect();
  }
  pause(p) {
    this.paused = !!p;
    this.on?.bus.gain.setTargetAtTime(p ? 0 : 1, this.ctx.currentTime, 0.03);
  }

  update(dt, s) {
    const on = this.on;
    if (!on || (on.wait += dt) < TICK) return;
    dt = Math.min(on.wait, 0.1); on.wait = 0; on.clock += dt;
    if ((on.ask -= dt) < 0) { on.ask = 0.25; this.fill(); }
    const T = on.clock, L = LEVEL, M = MOTOR[on.kart], v = clamp(s.speed || 0, 0, 1.7), fast = Math.min(v, 1);
    const grid = s.phase === 'countdown', gas = s.gas && !s.finished && !(s.spin > 0), boosting = s.boost > 0 || s.rush > 0;

    // ---- my engine
    const flying = s.mode === 'air' ? 1 : clamp(((s.z || 0) - 14) / 50) * 0.6; // hops only lift the load a little
    on.air = near(on.air, flying, dt, 0.12); on.wet = near(on.wet, s.mode === 'water' ? 1 : 0, dt, 0.1);
    on.load = near(on.load, gas ? 1 : 0, dt, gas ? 0.05 : 0.12);
    let want, tau = 0.06;
    if (grid) { // vroom... vroom! while the throttle is held on the grid
      const b = (T % 0.62) / 0.62;
      want = s.gas ? (b < 0.5 ? 0.72 : 0.34) : 0; tau = want > on.revs ? 0.09 : 0.2;
    } else {
      const g = pickGear(v, on.gear);
      if (g > on.gear) on.shift = 0.1;
      on.gear = g;
      want = revsIn(g, v);
      if (gas && v < 0.24) want = Math.max(want, 0.44); // the clutch slips as you pull away
      if (!gas && !s.finished) want *= 0.93;
      if (v < 0.03 && !gas) want = 0;
      want += (s.drifting ? 0.07 : 0) - 0.05 * Math.abs(s.steer || 0) + (s.offroad ? 0.05 * Math.sin(T * 17) : 0) + (s.final ? 0.025 : 0);
      if (boosting) want = Math.max(want, 0.7) + 0.1;
      if (on.air > 0.5) { want = Math.min(want, 0.52); tau = 0.55; } // nothing to push against: it floats down
      if (on.shift > 0) { want -= 0.1; tau = 0.03; } // clutch in: a quick dip you can hear
    }
    // ears tire of a steady engine: when nothing changes it settles back, and any change brings it forward again
    on.fresh = near(Math.min(1, on.fresh + 5 * Math.max(0, Math.abs(want - on.revs) - 0.012)), 0, dt, 3.5);
    on.revs = near(on.revs, want, dt, tau);
    on.shift = Math.max(0, on.shift - dt);
    let hz = M.idle + (M.top - M.idle) * on.revs * (1 + 0.02 * Math.sin(T * 0.83) + 0.012 * Math.sin(T * 2.1) + 0.007 * Math.sin(T * 5.3)); // never quite still
    if (s.spin > 0) hz *= 0.62 + 0.13 * Math.sin(T * 21);
    const high = step(hz, 36, 60) * (0.8 + 0.2 * on.load); // off the gas a little putt-putt comes back
    const lvl = L.me * M.level * (0.74 + 0.36 * on.fresh) * (0.62 + 0.38 * fast) * (0.55 + 0.45 * on.load) * (on.shift > 0.03 ? 0.55 : 1) * (1 - 0.5 * on.air) * (1 - 0.72 * on.wet) * (s.finished ? 0.6 : 1) * (grid ? GRID : 1);
    on.lo.set(lvl * 1.25 * Math.cos((high * Math.PI) / 2), hz / ENGINE_HZ.lo);
    on.hi.set(lvl * Math.sin((high * Math.PI) / 2), hz / ENGINE_HZ.hi);
    on.cut((700 + 3300 * on.load * (0.35 + 0.65 * Math.min(on.revs, 1.2)) + (boosting ? 1500 : 0)) * (1 - 0.6 * on.wet) * (1 - 0.35 * on.air));

    // ---- tyres, air, water, flame
    const slide = s.spin > 0 ? 0.9 : s.drifting ? 0.7 + 0.3 * clamp(s.charge) : s.brake && v > 0.5 ? 0.45 : 0, ground = (1 - on.air) * (1 - on.wet);
    on.skid.set(L.skid * slide * ground * step(v, 0.08, 0.4) * (s.offroad ? 0.3 : 1), 0.9 + 0.1 * fast + 0.07 * Math.abs(s.steer || 0) + 0.03 * Math.sin(T * 7), slide ? 0.05 : 0.07);
    const c = s.drifting ? s.charge || 0 : 0, stage = c > 1.3 ? 2 : c > 0.7 ? 1 : 0; // each colour of spark jumps up in pitch
    on.sparks.set(c > 0.08 ? L.sparks * (0.25 + 0.3 * Math.min(c / 1.3, 1) + 0.22 * stage) : 0, 0.7 + 0.2 * Math.min(c / 1.3, 1.2) + 0.2 * stage);
    on.wind.set(L.wind * (0.85 * v * v * (1 - 0.6 * on.air) * (1 - 0.6 * on.wet) + (s.draft ? 0.9 : 0) + (boosting ? 0.35 : 0)), 0.65 + 0.4 * v + (s.draft ? 0.22 : 0), 0.12);
    on.glide.set(L.glide * on.air * (0.45 + 0.55 * fast), 0.8 + 0.25 * v + 0.05 * Math.sin(T * 1.7), 0.1);
    on.dirt.set(s.offroad ? L.dirt * step(v, 0.02, 0.6) * (1 - on.air) : 0, 0.65 + 0.5 * v);
    on.water.set(L.water * on.wet * (0.35 + 0.65 * fast), 0.72 + 0.42 * v + (gas ? 0.06 : 0));
    on.jetT = boosting ? on.jetT + dt : 0;
    on.jet.set(boosting ? L.jet * (s.rush > 0 ? 0.7 : clamp(0.3 + s.boost * 2)) * (1 + 0.5 * Math.exp(-on.jetT / 0.2)) : 0, 0.95 + 0.25 * Math.exp(-on.jetT / 0.25) + (s.rush > 0 ? 0.12 : 0), boosting ? 0.025 : 0.12);
    if (on.amb) for (const a of on.amb) a.set(L.amb * (1 - 0.45 * fast) * (grid ? GRID : 1), 0, 0.3);

    this.crowd(dt, s, grid);
  }

  /** The nearest rivals: engines from the side they are on, lower as they pull away, and a whoosh when they pass. */
  crowd(dt, s, grid) {
    const on = this.on, L = LEVEL, all = s.rivals || [], list = all.slice(0, RIVALS), t = on.clock;
    // a rival keeps its place until someone is clearly nearer, so two at the same distance don't keep swapping
    for (const r of on.rivals) if (r.id !== null && !list.some((x) => x.id === r.id)) {
      const x = all.find((q) => q.id === r.id);
      if (!x || x.dist > 1.2 * list[RIVALS - 1].dist) { r.id = null; r.swap = 0.12 + dt; }
    }
    let gust = 0, from = 0, away = 0;
    for (const x of list) if (!on.rivals.some((r) => r.id === x.id)) { // give a newcomer a free place, once its last sound has died away
      const r = on.rivals.find((q) => q.id === null && q.swap <= 0);
      if (!r) continue;
      const kart = motor(x.kart);
      Object.assign(r, { id: x.id, rel: 0, close: x.closing || 0, gear: pickGear(x.speed || 0, 0) });
      if (r.kart !== kart) { this.drop(r.v); r.v.name = `engine_${kart}_hi`; r.kart = kart; this.fill(); }
    }
    on.rivals.forEach((r, i) => {
      r.swap -= dt;
      const x = r.id !== null && all.find((q) => q.id === r.id);
      if (!x) { r.v.set(0, 0, 0.03); return; }
      const M = MOTOR[r.kart], v = clamp(x.speed || 0, 0, 1.7), d = clamp(1 - x.dist / HEAR);
      r.close = near(r.close, x.closing || 0, dt, 0.07);
      r.rel = Math.max(Math.abs(r.close), r.rel * Math.exp(-dt / 0.35)); // as it draws level, closing passes through zero
      r.gear = pickGear(v, r.gear);
      if (grid) { r.blip -= dt; if (r.blip < -0.5 - 0.35 * i) r.blip = 0.18 + 0.2 * Math.random(); } // nervous throttles on the grid
      r.revs = near(r.revs, grid ? (r.blip > 0 ? 0.7 : 0.2) : v < 0.03 ? 0.15 : Math.max(0.2, revsIn(r.gear, v)) + (x.boost ? 0.12 : 0) + (x.drifting ? 0.06 : 0), dt, 0.09);
      const doppler = clamp(SOUND_SPEED / (SOUND_SPEED - clamp(r.close, -1200, 900)), 0.72, 1.4);
      const hz = (M.idle + (M.top - M.idle) * r.revs) * (1 + 0.012 * Math.sin(t * 3 + i * 2)) * doppler;
      r.v.set(L.rival * M.level * (d * d) / (1 + x.dist / 170) * (x.boost || x.rush ? 1.35 : 1) * (0.7 + 0.3 * Math.min(v, 1)) * (grid ? GRID : 1), hz / ENGINE_HZ.hi);
      r.cut(350 + 4200 * d * d); r.pan(clamp((x.pan || 0) * 0.9, -1, 1));
      const w = step(1 - x.dist / 260, 0, 0.85) * clamp((r.rel - 60) / 260, 0, 1.3);
      if (w > gust) { gust = w; from = x.pan || 0; away = r.close < 0 ? 1 : 0; }
    });
    on.whoosh.set(L.whoosh * gust, 1.15 + 0.25 * gust - 0.35 * away, 0.04); on.side(clamp(from, -1, 1));
  }
}
