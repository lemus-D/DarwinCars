// Client side of a race: sends inputs, predicts this phone's kart so steering feels
// instant, and corrects it to the host's authoritative snapshots. Other karts are
// carried forward from the newest snapshot to that same moment, so when two karts touch
// on screen they really do touch, and bumps are felt right away instead of a round trip later.
import { TICK, makeKart, stepKart, launch, assistSteer, unpackKart, trackEffects, collide, jumpHeight, rideDeck, PACK_LEN } from '../shared/physics.js';
import { glideHeight } from '../shared/track.js';

const MAX_AHEAD = 30; // ticks a remote kart is carried on without news from the host
const MAX_TURN = 4; // rad/s, the fastest turn a remote kart is assumed to keep up
const PULL = 18; // how fast a correction closes, per second
const HOLD = 3; // after a hitch, only about this many of the newest inputs go to the host
const SNAP_DIST = 120; // corrections bigger than this jump instead of easing
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const SEND_EVERY = 2; // ticks per input packet (30/s)
/** Something drawn at `from` has been corrected to `k`: remember the gap, so it closes smoothly instead of jumping. */
function ease(o, from, k) {
  const dx = from.x - k.x, dy = from.y - k.y;
  if (Math.hypot(dx, dy) > SNAP_DIST) { o.err = still(); o.errV = still(); o.step = still(); return; } // big correction: jump
  const e = o.err;
  o.err = { x: e.x + dx, y: e.y + dy, z: e.z + ((from.mode === 'air') === (k.mode === 'air') ? from.z - k.z : 0), a: e.a + wrap(from.a - k.angle) };
}
const still = () => ({ x: 0, y: 0, z: 0, a: 0 });

export class RaceClient {
  constructor({ myId, track, laps, cc, grid, send }) {
    this.myId = myId;
    this.track = track;
    this.glides = track.zones.some((z) => z.kind === 'glide');
    this.laps = laps;
    this.send = send;
    this.players = new Map(grid.map((p) => [p.id, p]));
    this.cc = cc;
    this.me = makeKart({ ...grid.find((p) => p.id === myId), cc, x: 0, y: 0, angle: 0 });
    this.seq = 0;
    this.pending = []; // inputs not yet confirmed by the host
    this.recent = [];
    this.newInputs = 0;
    this.err = { x: 0, y: 0, z: 0, a: 0 }; // visual smoothing after corrections
    this.errV = still(); // how fast that gap is closing
    this.step = { x: 0, y: 0, z: 0, a: 0 }; // how far the last tick moved this kart, to draw between ticks
    this.others = new Map(); // every kart this phone doesn't drive: { k, row, turn, ahead, err, errV, step }
    this.snapTick = 0;
    this.phase = 'countdown';
    this.countdown = 4;
    this.left = 4; // the countdown, run on between snapshots to time the start boost
    this.revving = false; // throttle held on the grid
    this.revAt = 0; // seconds before Go! that it went down (0: no start boost to claim)
    this.revSpent = false; // let go in the last second: no second try
    this.raceMs = 0;
    this.clock = 0; // race ticks my kart has driven, those the host hasn't confirmed yet included
    this.lastSnapAt = 0;
    this.hud = { rank: 1, place: 0, item: null, rolling: false, triple: 0, finished: false, shield: false };
    this.hazards = [];
    this.flying = new Map(); // moving hazards: { x, y, z, vx, vy, vz, age, ex, ey, ez, rest }
    this.inactiveBoxes = new Set();
    this.acc = 0;
    this.usual = 4; // ticks in a typical frame on this phone: a slow one, until we know better
    this.steerInput = 0; // what the kart is really steering, assist included
    this.assist = 0; // steering assist strength, set by main.js from the class and the player's setting
    this.ready = false;
    this.events = [];
  }

  // -------------------------------------------------------- snapshots
  onSnapshot(s, now) {
    this.phase = s.ph;
    this.countdown = this.left = s.cd;
    this.raceMs = s.rt;
    this.clock = Math.round(s.rt / 1000 / TICK);
    this.lastSnapAt = now;
    this.trackHazards(s.h, s.tick - this.snapTick);
    this.inactiveBoxes = new Set(s.b);
    this.events.push(...s.ev);

    const karts = new Map();
    for (const row of s.k) {
      const id = row[0];
      const state = row.slice(1, 1 + PACK_LEN);
      const [item, rolling, triple, rank, place, ack, shield, draft] = row.slice(1 + PACK_LEN);
      karts.set(id, { state, item, rolling, triple, rank, place, ack, shield: !!shield, draft: !!draft });
    }
    const ticks = s.tick - this.snapTick;
    this.snapTick = s.tick;
    const mine = karts.get(this.myId);
    if (mine) this.hud = { rank: mine.rank, place: mine.place, item: mine.item || null, rolling: !!mine.rolling, triple: mine.triple, finished: mine.place > 0, shield: mine.shield, draft: mine.draft };

    // put everyone where the host says, then replay the inputs it hasn't processed yet, all karts in step
    const others = new Map(), before = new Map();
    for (const [id, row] of karts) {
      if (id === this.myId) { this.row = row; if (!this.hud.finished) continue; }
      if (!this.players.has(id)) continue;
      const old = this.others.get(id);
      // crossing the line hands my kart from prediction to playback: ease across the gap
      const was = old || (id === this.myId && this.ready ? { k: this.me, err: this.err, errV: this.errV, step: this.step } : null);
      if (was) before.set(id, { x: was.k.x, y: was.k.y, z: was.k.z, a: was.k.angle, mode: was.k.mode });
      others.set(id, this.remote(id, row, old, ticks, was));
    }
    this.others = others;
    if (mine) this.reconcile(mine);
    for (const [id, o] of others) if (before.has(id)) ease(o, before.get(id), o.k);
    if (mine) this.ready = true;
  }

  /** Zaps, bees, bombs and clouds keep flying between snapshots. Oil stays put. */
  trackHazards(list, ticks) {
    const next = new Map(), secs = ticks * TICK;
    for (const h of list) {
      const [id, kind, x, y, z] = h;
      if (kind === 'oil') continue;
      const o = this.flying.get(id), n = { x, y, z, vx: 0, vy: 0, vz: 0, age: 0, ex: 0, ey: 0, ez: 0, rest: false };
      if (o && secs > 0) {
        n.vx = (x - o.x) / secs; n.vy = (y - o.y) / secs; n.vz = (z - o.z) / secs;
        n.rest = x === o.x && y === o.y; // a thrown bomb has come down
        const d = this.hazardAt(o); // where it was drawn: close the gap smoothly
        n.ex = d[0] - x; n.ey = d[1] - y; n.ez = d[2] - z;
      }
      next.set(id, n);
    }
    this.flying = next;
    this.hazards = list;
  }

  hazardAt(o) { const t = Math.min(o.age, 0.15); return [o.x + o.vx * t + o.ex, o.y + o.vy * t + o.ey, Math.max(0, o.z + o.vz * t + o.ez)]; }

  /** Hazards where they are this very frame, in the snapshot's format plus whether they have come to rest. */
  hazardsForRender() {
    return this.hazards.map((h) => { const o = this.flying.get(h[0]); return o ? [h[0], h[1], ...this.hazardAt(o), o.rest] : h; });
  }

  /** A kart driven elsewhere, as the host last saw it, with how it was turning. */
  remote(id, row, old, ticks, was) {
    const k = old ? old.k0 : makeKart({ ...this.players.get(id), cc: this.cc, isBot: false, x: 0, y: 0, angle: 0 });
    const last = { angle: k.angle, z: k.z, mode: k.mode };
    unpackKart(k, row.state);
    const secs = old && ticks > 0 ? ticks * TICK : 0;
    const turn = secs ? Math.max(-MAX_TURN, Math.min(MAX_TURN, wrap(k.angle - last.angle) / secs)) : 0;
    return { k0: k, k: { ...k }, row, turn, ahead: 0, err: was ? { ...was.err } : still(), errV: was ? { ...was.errV } : still(), step: was ? was.step : still() };
  }

  /** Carry a remote kart on for one tick: same speed, same turn. */
  carry(o) {
    if (this.phase !== 'race' || ++o.ahead > MAX_AHEAD) return;
    const k = o.k, da = o.turn * TICK, c = Math.cos(da), s = Math.sin(da), vx = k.vx;
    k.angle += da;
    k.vx = vx * c - k.vy * s; k.vy = vx * s + k.vy * c;
    k.x += k.vx * TICK; k.y += k.vy * TICK;
    for (const f of ['hop', 'spring', 'trick', 'spin']) if (k[f] > 0) k[f] = Math.max(0, k[f] - TICK);
    if (k.fall > 0) return; // the host says where it ends up
    // on a deck it follows the deck's height
    if (k.route) { rideDeck(k, this.track); return; }
    k.deck = 0;
    // over a ramp or a gap a kart flies the course's own arc, so it takes off and lands on the same tick as on the host
    const T = this.track;
    if (this.glides) {
      k.idx = T.nearest(k.x, k.y, k.idx).idx;
      const zone = T.zoneAt(k.idx), over = zone?.kind === 'glide';
      if (over && (k.mode === 'air' || k.idx - zone.from <= 8)) { k.mode = 'air'; k.z = glideHeight(zone, T.zoneTf(k.x, k.y, k.idx, zone)); return; }
      if (k.mode === 'air') { k.mode = 'road'; k.z = 0; return; }
    }
    k.z = jumpHeight(k);
  }

  reconcile(mine) {
    const k = this.me;
    const before = { x: k.x, y: k.y, z: k.z, a: k.angle, mode: k.mode };
    unpackKart(k, mine.state);
    k.lap = Math.floor(k.prog / this.track.N) + 1;
    if (this.hud.finished) { this.pending = []; return; }
    this.pending = this.pending.filter((p) => p.seq > mine.ack);
    if (this.phase === 'race') for (const p of this.pending) { this.tick(p, true); this.clock++; }
    if (this.ready) ease(this, before, k);
  }

  /** One tick of the whole field: my kart by its input, the others carried on, then any contact between us. */
  tick(inp, replay = false) {
    this.simulate(inp, replay);
    for (const o of this.others.values()) this.carry(o);
    for (const o of this.others.values()) collide(this.me, o.k);
  }

  simulate(inp, replay = false) {
    // zone events come from the host's snapshot; hops and tricks are your own button presses,
    // so they sound right away (but not again when inputs are replayed after a correction)
    const how = inp.launch ? launch(this.me, inp.launch) : null;
    if (how && !replay) this.events.push({ e: 'launch', id: this.myId, how, local: true });
    const ev = stepKart(this.me, inp, TICK, this.track);
    trackEffects(this.me, this.track);
    if (!replay && (ev === 'hop' || ev === 'trick')) this.events.push({ e: ev, id: this.myId, local: true });
  }

  /** The race stands still while it changes hosts or this browser reconnects: forget inputs nobody answered, so it goes on from where the host has it. */
  freeze() {
    this.pending = []; this.recent = []; this.newInputs = 0; this.acc = 0;
    this.revving = false; this.revAt = 0;
  }

  // -------------------------------------------------------- per frame
  /**
   * On the grid: note when the throttle goes down. Revving and letting go is harmless until the last second;
   * from then on there is one try, so hammering the button doesn't find the right moment for you.
   */
  rev(on, dt) {
    this.left = Math.max(0, this.left - dt);
    if (on && !this.revving && !this.revSpent) this.revAt = Math.max(0.01, Math.round(this.left * 100) / 100);
    if (!on && this.revving) { this.revAt = 0; if (this.left < 1) this.revSpent = true; }
    this.revving = !!on;
  }

  /** input: { steer, gas, brake, drift, item, rev } sampled from controls; rev is the throttle on the grid */
  update(dt, input) {
    if (!this.assist || this.phase !== 'race') this.steerInput = input.steer;
    const t = Math.min(dt, 0.25);
    if (this.phase === 'countdown') this.rev(input.rev, t);
    this.acc += t;
    // a slow but steady phone needs all its inputs; only a frame much longer than its usual ones is a hitch
    const hold = Math.max(HOLD, Math.ceil(this.usual) + 1) * TICK;
    this.usual += (t / TICK - this.usual) * 0.1;
    while (this.acc >= TICK) {
      this.acc -= TICK;
      const was = [...this.others.values()].map((o) => [o, o.k.x, o.k.y, o.k.z, o.k.angle, o.k.mode]);
      const moved = () => { for (const [o, x, y, z, a, m] of was) o.step = { x: o.k.x - x, y: o.k.y - y, z: (m === 'air') === (o.k.mode === 'air') ? o.k.z - z : 0, a: wrap(o.k.angle - a) }; };
      if (this.phase !== 'race' || this.hud.finished || !this.ready) {
        for (const o of this.others.values()) this.carry(o);
        moved();
        this.step = still();
        continue;
      }
      const p = { seq: ++this.seq, ...input };
      // rounded the way it is sent, so the host and this phone simulate the same steering
      if (this.assist) this.steerInput = p.steer = Math.round(assistSteer(this.me, this.track, p.steer, this.assist, p.drift) * 100) / 100;
      if (this.acc < hold) { // the host plays inputs one per tick, so a whole hitch of them would lag behind for the rest of the race
        if (this.revAt) { p.launch = this.revAt; this.revAt = 0; } // rides along with the first input of the race
        this.pending.push(p);
        this.recent.push([p.seq, Math.round(p.steer * 100) / 100, (p.gas ? 1 : 0) | (p.brake ? 2 : 0) | (p.drift ? 4 : 0) | (p.item ? 8 : 0), ...(p.launch ? [p.launch] : [])]);
        if (this.recent.length > 6) this.recent.shift();
      }
      const k = this.me, x = k.x, y = k.y, z = k.z, a = k.angle, m = k.mode;
      this.tick(p); this.clock++;
      moved();
      this.step = { x: k.x - x, y: k.y - y, z: (m === 'air') === (k.mode === 'air') ? k.z - z : 0, a: wrap(k.angle - a) };
      if (++this.newInputs >= SEND_EVERY) this.flush();
      if (this.pending.length > 120) this.pending.shift();
    }
    const f = Math.exp(-PULL * dt);
    if (this.phase === 'race') for (const o of this.flying.values()) { o.age += t; o.ex *= f; o.ey *= f; o.ez *= f; }
    // corrections glide away on a critically damped spring, so nothing starts or stops with a kick
    for (const { err, errV: v } of [this, ...this.others.values()]) for (const c of ['x', 'y', 'z', 'a']) {
      const j = (v[c] + PULL * err[c]) * dt; v[c] = (v[c] - PULL * j) * f; err[c] = (err[c] + j) * f;
    }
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
    // physics runs in fixed ticks; draw the part of the last tick that has really elapsed
    const back = 1 - Math.min(1, this.acc / TICK);
    const at = (k, e, s) => ({ x: k.x + e.x - s.x * back, y: k.y + e.y - s.y * back, z: k.z + e.z - s.z * back, angle: k.angle + e.a - s.a * back });
    const look = (k) => ({ speed: k.speed, spin: k.spin, boost: k.boost, drifting: k.drifting, driftDir: k.driftDir, driftCharge: k.driftCharge, mode: k.mode, trick: k.trick, rush: k.rush, spring: k.spring, stall: k.stall, deck: k.route ? this.track.routes[k.route - 1].height(k.ri * this.track.routes[k.route - 1].step) : 0, route: k.route });
    const info = (r) => ({ shield: r.shield, rank: r.rank, draft: r.draft });
    if (this.ready && !this.hud.finished) {
      out.push({ ...this.players.get(this.myId), isMe: true, ...at(this.me, this.err, this.step), ...look(this.me), offroad: this.me.offroad, steerInput: this.steerInput, ...info(this.row) });
    }
    for (const [id, o] of this.others) out.push({ ...this.players.get(id), isMe: id === this.myId, ...at(o.k, o.err, o.step), ...look(o.k), offroad: false, ...info(o.row) });
    return out;
  }

  /** The moment of the race my kart is drawn at, in seconds: a ghost set to this clock is exactly as far as it was back then. */
  raceClock() { return Math.max(0, this.clock - 1 + Math.min(1, this.acc / TICK)) * TICK; }

  takeEvents() { const e = this.events; this.events = []; return e; }
}
