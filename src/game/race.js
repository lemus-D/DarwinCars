// Client side of a race: sends inputs, predicts this phone's kart so steering feels
// instant, and corrects it to the host's authoritative snapshots. Other karts are
// shown slightly in the past, interpolated between host snapshots, so every phone
// sees the same race.
import { TICK, makeKart, stepKart, assistSteer, unpackKart, trackEffects, PACK_LEN } from '../shared/physics.js';

const INTERP_TICKS = 6; // show remote karts ~100 ms behind the newest snapshot
const SNAP_DIST = 120; // corrections bigger than this jump instead of easing
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SEND_EVERY = 2; // ticks per input packet (30/s)

export class RaceClient {
  constructor({ myId, track, laps, cc, grid, send }) {
    this.myId = myId;
    this.track = track;
    this.laps = laps;
    this.send = send;
    this.players = new Map(grid.map((p) => [p.id, p]));
    this.me = makeKart({ ...grid.find((p) => p.id === myId), cc, x: 0, y: 0, angle: 0 });
    this.seq = 0;
    this.pending = []; // inputs not yet confirmed by the host
    this.recent = [];
    this.newInputs = 0;
    this.err = { x: 0, y: 0, z: 0, a: 0 }; // visual smoothing after corrections
    this.step = { x: 0, y: 0, z: 0, a: 0 }; // how far the last tick moved this kart, to draw between ticks
    this.shown = null; // where this kart was last drawn while it was predicted
    this.clockErr = 0; // interpolation clock correction still to be eased in
    this.snaps = []; // recent snapshots for interpolation
    this.renderTick = 0;
    this.phase = 'countdown';
    this.countdown = 4;
    this.raceMs = 0;
    this.lastSnapAt = 0;
    this.hud = { rank: 1, place: 0, item: null, rolling: false, triple: 0, finished: false, shield: false };
    this.hazards = [];
    this.inactiveBoxes = new Set();
    this.acc = 0;
    this.steerInput = 0; // what the kart is really steering, assist included
    this.assist = 0; // steering assist strength, set by main.js from the class and the player's setting
    this.ready = false;
    this.events = [];
  }

  // -------------------------------------------------------- snapshots
  onSnapshot(s, now) {
    this.phase = s.ph;
    this.countdown = s.cd;
    this.raceMs = s.rt;
    this.lastSnapAt = now;
    this.hazards = s.h;
    this.inactiveBoxes = new Set(s.b);
    this.events.push(...s.ev);

    const karts = new Map();
    for (const row of s.k) {
      const id = row[0];
      const state = row.slice(1, 1 + PACK_LEN);
      const [item, rolling, triple, rank, place, ack, shield, draft] = row.slice(1 + PACK_LEN);
      karts.set(id, { state, item, rolling, triple, rank, place, ack, shield: !!shield, draft: !!draft });
    }
    this.snaps.push({ tick: s.tick, karts });
    while (this.snaps.length > 30) this.snaps.shift();

    // keep the interpolation clock near (newest - INTERP_TICKS)
    const target = s.tick - INTERP_TICKS;
    if (!this.ready || Math.abs(this.renderTick - target) > 15) { this.renderTick = target; this.clockErr = 0; }
    else this.clockErr = (target - this.renderTick) * 0.1; // eased in by update()

    const mine = karts.get(this.myId);
    if (!mine) return;
    this.hud = { rank: mine.rank, place: mine.place, item: mine.item || null, rolling: !!mine.rolling, triple: mine.triple, finished: mine.place > 0, shield: mine.shield, draft: mine.draft };
    this.reconcile(mine);
    this.ready = true;
  }

  reconcile(mine) {
    const k = this.me;
    const before = { x: k.x, y: k.y, z: k.z, a: k.angle };
    unpackKart(k, mine.state);
    k.lap = Math.floor(k.prog / this.track.N) + 1;
    if (this.hud.finished) { this.pending = []; return; }
    // re-apply inputs the host hasn't processed yet
    this.pending = this.pending.filter((p) => p.seq > mine.ack);
    if (this.phase === 'race') for (const p of this.pending) this.simulate(p, true);
    if (!this.ready) return;
    const dx = before.x - k.x, dy = before.y - k.y;
    if (Math.hypot(dx, dy) > SNAP_DIST) { this.err = { x: 0, y: 0, z: 0, a: 0 }; this.step = { x: 0, y: 0, z: 0, a: 0 }; return; } // big correction: snap
    this.err.x += dx; this.err.y += dy; this.err.z += before.z - k.z; this.err.a += wrap(before.a - k.angle);
  }

  simulate(inp, replay = false) {
    // zone events come from the host's snapshot; hops and tricks are your own button presses,
    // so they sound right away (but not again when inputs are replayed after a correction)
    const ev = stepKart(this.me, inp, TICK, this.track);
    trackEffects(this.me, this.track);
    if (!replay && (ev === 'hop' || ev === 'trick')) this.events.push({ e: ev, id: this.myId, local: true });
  }

  // -------------------------------------------------------- per frame
  /** input: { steer, gas, brake, drift, item } sampled from controls */
  update(dt, input) {
    if (!this.assist || this.phase !== 'race') this.steerInput = input.steer;
    const t = Math.min(dt, 0.1);
    this.acc += t;
    // the interpolation clock runs on real frame time, so other karts glide at any refresh rate
    const fix = this.clockErr * (1 - Math.exp(-20 * dt));
    this.clockErr -= fix;
    this.renderTick += t / TICK + fix;
    while (this.acc >= TICK) {
      this.acc -= TICK;
      if (this.phase !== 'race' || this.hud.finished || !this.ready) { this.step = { x: 0, y: 0, z: 0, a: 0 }; continue; }
      const p = { seq: ++this.seq, ...input };
      // rounded the way it is sent, so the host and this phone simulate the same steering
      if (this.assist) this.steerInput = p.steer = Math.round(assistSteer(this.me, this.track, p.steer, this.assist, p.drift) * 100) / 100;
      this.pending.push(p);
      this.recent.push([p.seq, Math.round(p.steer * 100) / 100, (p.gas ? 1 : 0) | (p.brake ? 2 : 0) | (p.drift ? 4 : 0) | (p.item ? 8 : 0)]);
      if (this.recent.length > 6) this.recent.shift();
      const k = this.me, x = k.x, y = k.y, z = k.z, a = k.angle;
      this.simulate(p);
      this.step = { x: k.x - x, y: k.y - y, z: k.z - z, a: wrap(k.angle - a) };
      if (++this.newInputs >= SEND_EVERY) this.flush();
      if (this.pending.length > 120) this.pending.shift();
    }
    const f = Math.exp(-10 * dt);
    this.err.x *= f; this.err.y *= f; this.err.z *= f; this.err.a *= f;
  }

  flush() {
    // the last few inputs ride along again, so a lost packet doesn't lose a button press
    // (the host ignores sequence numbers it has already seen)
    this.send({ t: 'in', i: this.recent });
    this.newInputs = 0;
  }

  /** Display state for every kart this frame. */
  kartsForRender() {
    const out = [];
    const t = this.renderTick;
    let a = null, b = null;
    for (const s of this.snaps) { if (s.tick <= t) a = s; else { b = s; break; } }
    if (!a) a = this.snaps[0];
    const alpha = a && b ? (t - a.tick) / (b.tick - a.tick) : 0;
    if (!a) return out;
    for (const [id, cur] of a.karts) {
      const p = this.players.get(id);
      if (!p) continue;
      if (id === this.myId && !this.hud.finished) {
        // physics runs in fixed ticks; draw the part of the last tick that has really elapsed
        const k = this.me, e = this.err, s = this.step, back = 1 - Math.min(1, this.acc / TICK);
        const at = this.shown = { x: k.x + e.x - s.x * back, y: k.y + e.y - s.y * back, z: k.z + e.z - s.z * back, angle: k.angle + e.a - s.a * back };
        out.push({ ...p, isMe: true, ...at, speed: k.speed, spin: k.spin, boost: k.boost, drifting: k.drifting, driftDir: k.driftDir, driftCharge: k.driftCharge, offroad: k.offroad, mode: k.mode, shield: this.hud.shield, rank: this.hud.rank, steerInput: this.steerInput, trick: k.trick, rush: k.rush, spring: k.spring, draft: this.hud.draft });
        continue;
      }
      const ka = {}, kb = {};
      unpackKart(ka, cur.state);
      const next = b?.karts.get(id);
      if (next) unpackKart(kb, next.state); else Object.assign(kb, ka);
      const at = { x: ka.x + (kb.x - ka.x) * alpha, y: ka.y + (kb.y - ka.y) * alpha, z: ka.z + (kb.z - ka.z) * alpha, angle: ka.angle + wrap(kb.angle - ka.angle) * alpha };
      if (id === this.myId) {
        // crossing the line hands this kart from prediction to playback (slightly in the past): ease across the gap
        const w = this.shown;
        if (w) {
          this.shown = null;
          this.err = Math.hypot(w.x - at.x, w.y - at.y) > SNAP_DIST ? { x: 0, y: 0, z: 0, a: 0 } : { x: w.x - at.x, y: w.y - at.y, z: w.z - at.z, a: wrap(w.angle - at.angle) };
        }
        at.x += this.err.x; at.y += this.err.y; at.z += this.err.z; at.angle += this.err.a;
      }
      out.push({
        ...p, isMe: id === this.myId, ...at,
        speed: kb.speed, spin: kb.spin, boost: kb.boost, drifting: kb.drifting, driftDir: kb.driftDir, driftCharge: kb.driftCharge, offroad: false,
        mode: kb.mode, shield: cur.shield, rank: cur.rank, trick: kb.trick, rush: kb.rush, spring: kb.spring, draft: cur.draft,
      });
    }
    return out;
  }

  takeEvents() { const e = this.events; this.events = []; return e; }
}
