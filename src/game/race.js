// Client side of a race: sends inputs, predicts this phone's kart so steering feels
// instant, and corrects it to the host's authoritative snapshots. Other karts are
// shown slightly in the past, interpolated between host snapshots, so every phone
// sees the same race.
import { TICK, makeKart, stepKart, unpackKart, trackEffects, PACK_LEN } from '../shared/physics.js';

const INTERP_TICKS = 6; // show remote karts ~100 ms behind the newest snapshot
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
    this.err = { x: 0, y: 0, a: 0 }; // visual smoothing after corrections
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
    this.steerInput = 0;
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
    if (!this.ready || Math.abs(this.renderTick - target) > 15) this.renderTick = target;
    else this.renderTick += (target - this.renderTick) * 0.1;

    const mine = karts.get(this.myId);
    if (!mine) return;
    this.hud = { rank: mine.rank, place: mine.place, item: mine.item || null, rolling: !!mine.rolling, triple: mine.triple, finished: mine.place > 0, shield: mine.shield, draft: mine.draft };
    this.reconcile(mine);
    this.ready = true;
  }

  reconcile(mine) {
    const k = this.me;
    const before = { x: k.x, y: k.y, a: k.angle };
    unpackKart(k, mine.state);
    k.lap = Math.floor(k.prog / this.track.N) + 1;
    if (this.hud.finished) { this.pending = []; return; }
    // re-apply inputs the host hasn't processed yet
    this.pending = this.pending.filter((p) => p.seq > mine.ack);
    if (this.phase === 'race') for (const p of this.pending) this.simulate(p, true);
    if (!this.ready) return;
    const dx = before.x - k.x, dy = before.y - k.y;
    if (Math.hypot(dx, dy) > 120) { this.err = { x: 0, y: 0, a: 0 }; return; } // big correction: snap
    let da = before.a - k.angle;
    da = Math.atan2(Math.sin(da), Math.cos(da));
    this.err.x += dx; this.err.y += dy; this.err.a += da;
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
    this.steerInput = input.steer;
    this.acc += Math.min(dt, 0.1);
    while (this.acc >= TICK) {
      this.acc -= TICK;
      this.renderTick += 1;
      if (this.phase !== 'race' || this.hud.finished || !this.ready) continue;
      const p = { seq: ++this.seq, ...input };
      this.pending.push(p);
      this.recent.push([p.seq, Math.round(p.steer * 100) / 100, (p.gas ? 1 : 0) | (p.brake ? 2 : 0) | (p.drift ? 4 : 0) | (p.item ? 8 : 0)]);
      if (this.recent.length > 6) this.recent.shift();
      this.simulate(p);
      if (++this.newInputs >= SEND_EVERY) this.flush();
      if (this.pending.length > 120) this.pending.shift();
    }
    const f = Math.exp(-10 * dt);
    this.err.x *= f; this.err.y *= f; this.err.a *= f;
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
        const k = this.me;
        out.push({ ...p, isMe: true, x: k.x + this.err.x, y: k.y + this.err.y, z: k.z, angle: k.angle + this.err.a, speed: k.speed, spin: k.spin, boost: k.boost, drifting: k.drifting, driftDir: k.driftDir, driftCharge: k.driftCharge, offroad: k.offroad, mode: k.mode, shield: this.hud.shield, rank: this.hud.rank, steerInput: this.steerInput, trick: k.trick, rush: k.rush, spring: k.spring, draft: this.hud.draft });
        continue;
      }
      const ka = {}, kb = {};
      unpackKart(ka, cur.state);
      const next = b?.karts.get(id);
      if (next) unpackKart(kb, next.state); else Object.assign(kb, ka);
      let da = kb.angle - ka.angle;
      da = Math.atan2(Math.sin(da), Math.cos(da));
      out.push({
        ...p, isMe: id === this.myId,
        x: ka.x + (kb.x - ka.x) * alpha, y: ka.y + (kb.y - ka.y) * alpha, z: ka.z + (kb.z - ka.z) * alpha, angle: ka.angle + da * alpha,
        speed: kb.speed, spin: kb.spin, boost: kb.boost, drifting: kb.drifting, driftDir: kb.driftDir, driftCharge: kb.driftCharge, offroad: false,
        mode: kb.mode, shield: cur.shield, rank: cur.rank, trick: kb.trick, rush: kb.rush, spring: kb.spring, draft: cur.draft,
      });
    }
    return out;
  }

  takeEvents() { const e = this.events; this.events = []; return e; }
}
