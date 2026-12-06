// The race host. Runs on the hosting phone (or the Node dev server) and is the single
// source of truth: phones only send button presses, the host simulates every kart,
// item, hit, lap and finish, then broadcasts snapshots. That keeps every phone in
// agreement and makes the usual cheats (teleporting, speed hacks, fake laps or
// finishes, spawning items you don't have) impossible for guests.
import { TRACKS, CHARACTERS, KARTS, SKINS, ITEMS, CLASSES, DEFAULT_CC, classById, byId } from './data.js';
import { buildTrack } from './track.js';
import { TICK, makeKart, stepKart, packKart, botInput, botProfile, trackEffects, collide } from './physics.js';

export const PROTOCOL = 4;
export const MAX_PLAYERS = 8;
const SNAP_EVERY = 3; // ticks -> 20 snapshots/s
const COUNTDOWN = 4; // seconds
const FINISH_GRACE = 20; // seconds left for others after the first finisher
const MAX_QUEUE = 8; // buffered inputs per player
const MAX_MSG = 4096; // bytes
const BOX_RESPAWN = 3; // seconds
const SHIELD_TIME = 8; // seconds a bubble lasts
const MAGNET_TIME = 2.5;
const CLOUD_TIME = 4;
const BEE_SPEED = 560;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const clean = (s, n) => String(s ?? '').replace(/[<>&"']/g, '').trim().slice(0, n);
const validId = (list, id) => list.some((x) => x.id === id);

export class Room {
  /**
   * @param {object} io
   * @param {(clientId:string, data:string)=>void} io.send
   * @param {(data:string)=>void} io.broadcast
   * @param {string} [hostClientId]  fixed host (the phone running the room); default: first to join
   */
  constructor(io, hostClientId = null) {
    this.io = io;
    this.fixedHost = hostClientId;
    this.clients = new Map(); // clientId -> playerId
    this.players = new Map(); // playerId -> player
    this.hostId = null;
    this.phase = 'lobby'; // lobby | countdown | race | results
    this.trackId = TRACKS[0].id;
    this.laps = 3;
    this.cc = DEFAULT_CC;
    this.nextId = 1;
    this.race = null;
    this.timer = null;
    this.lastTime = 0;
    this.acc = 0;
    this.trackCache = {};
  }

  // ---------------------------------------------------------------- transport hooks
  onConnect(clientId) {
    this.clients.set(clientId, null);
  }

  onMessage(clientId, raw) {
    if (typeof raw !== 'string' || raw.length > MAX_MSG) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const pid = this.clients.get(clientId);
    const me = pid ? this.players.get(pid) : null;
    if (m.t === 'hello') return this.hello(clientId, m);
    if (!me) return;
    const isHost = me.id === this.hostId;

    switch (m.t) {
      case 'in': return this.inputs(me, m.i);
      case 'profile':
        if (this.phase !== 'lobby' && this.phase !== 'results') return;
        this.applyProfile(me, m);
        return this.sendLobby();
      case 'config':
        if (!isHost || !this.idle()) return;
        if (validId(TRACKS, m.trackId)) this.trackId = m.trackId;
        if (Number.isInteger(m.laps)) this.laps = Math.max(1, Math.min(5, m.laps));
        if (CLASSES.some((c) => c.id === m.cc)) this.cc = m.cc;
        return this.sendLobby();
      case 'add-bot': {
        if (!isHost || !this.idle() || this.players.size >= MAX_PLAYERS) return;
        const id = 'b' + this.nextId++;
        const bot = { id, clientId: null, isBot: true, name: 'Bot', character: pick(CHARACTERS).id, kart: pick(KARTS).id, skin: pick(SKINS).id };
        this.applyProfile(bot, m);
        this.players.set(id, bot);
        return this.sendLobby();
      }
      case 'remove-bot': {
        if (!isHost || !this.idle()) return;
        const bots = [...this.players.values()].filter((p) => p.isBot);
        if (bots.length) this.players.delete(bots[bots.length - 1].id);
        return this.sendLobby();
      }
      case 'start':
        if (!isHost || !this.idle()) return;
        return this.startRace();
      case 'to-lobby':
        if (!isHost || this.phase !== 'results') return;
        this.phase = 'lobby';
        return this.sendLobby();
    }
  }

  onDisconnect(clientId) {
    const pid = this.clients.get(clientId);
    this.clients.delete(clientId);
    if (!pid) return;
    this.players.delete(pid);
    if (this.race) {
      this.race.karts.delete(pid);
      this.race.order = this.race.order.filter((id) => id !== pid);
    }
    if (this.hostId === pid) {
      const next = [...this.players.values()].find((p) => !p.isBot);
      this.hostId = next ? next.id : null;
    }
    if (![...this.players.values()].some((p) => !p.isBot)) {
      // nobody left: reset
      this.players.clear();
      this.stopLoop();
      this.race = null;
      this.phase = 'lobby';
      return;
    }
    this.broadcast({ t: 'left', id: pid });
    this.checkEnd();
    this.sendLobby();
  }

  close() { this.stopLoop(); }

  // ---------------------------------------------------------------- lobby
  idle() { return this.phase === 'lobby' || this.phase === 'results'; }

  hello(clientId, m) {
    if (this.clients.get(clientId)) return;
    if (m.v !== PROTOCOL) return this.sendTo(clientId, { t: 'error', msg: 'This phone has a different game version than the host. Update the app.' });
    if (this.players.size >= MAX_PLAYERS) return this.sendTo(clientId, { t: 'error', msg: 'Lobby is full (8 racers max).' });
    const id = 'p' + this.nextId++;
    const p = { id, clientId, isBot: false, name: 'Racer', character: CHARACTERS[0].id, kart: KARTS[0].id, skin: SKINS[0].id };
    this.applyProfile(p, m);
    this.players.set(id, p);
    this.clients.set(clientId, id);
    if (!this.hostId && (!this.fixedHost || this.fixedHost === clientId)) this.hostId = id;
    this.sendTo(clientId, { t: 'welcome', id, tick: TICK });
    this.sendLobby();
    if (!this.idle()) this.sendTo(clientId, { t: 'spectate' });
  }

  applyProfile(p, m) {
    if (m.name !== undefined) p.name = clean(m.name, 14) || p.name;
    if (validId(CHARACTERS, m.character)) p.character = m.character;
    if (validId(KARTS, m.kart)) p.kart = m.kart;
    else if (!KARTS.some((x) => x.id === p.kart)) p.kart = KARTS[0].id;
    if (validId(SKINS, m.skin)) p.skin = m.skin;
  }

  publicPlayer(p) {
    return { id: p.id, name: p.name, character: p.character, kart: p.kart, skin: p.skin, isBot: p.isBot };
  }

  sendLobby() {
    this.broadcast({
      t: 'lobby', hostId: this.hostId, phase: this.phase, trackId: this.trackId, laps: this.laps, cc: this.cc,
      players: [...this.players.values()].map((p) => this.publicPlayer(p)),
    });
  }

  // ---------------------------------------------------------------- race
  track(id) { return (this.trackCache[id] ||= buildTrack(byId(TRACKS, id))); }

  startRace() {
    const track = this.track(this.trackId);
    const order = [...this.players.keys()];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    const karts = new Map();
    order.forEach((id, slot) => {
      const p = this.players.get(id);
      const g = track.gridSlot(slot);
      const k = makeKart({ ...p, cc: this.cc, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: p.isBot });
      k.prog = g.idx - track.N;
      k.queue = []; k.lastSeq = 0; k.ack = 0;
      k.input = { steer: 0, gas: false, brake: false, drift: false, item: false };
      k.itemHeld = false;
      karts.set(id, k);
    });
    this.race = {
      track, laps: this.laps, cc: this.cc, speed: classById(this.cc).speed, karts, order,
      tick: 0, raceTick: 0, hazards: new Map(), hazardSeq: 1,
      boxes: track.itemBoxes.map(() => 0), // tick when the box comes back (0 = active)
      finishes: [], graceUntil: Infinity, events: [],
    };
    this.phase = 'countdown';
    this.broadcast({
      t: 'race-start', trackId: this.trackId, laps: this.laps, cc: this.cc, countdown: COUNTDOWN,
      grid: order.map((id) => this.publicPlayer(this.players.get(id))),
    });
    this.sendLobby();
    this.startLoop();
  }

  inputs(me, list) {
    const k = this.race?.karts.get(me.id);
    if (!k || !Array.isArray(list)) return;
    for (const e of list.slice(0, MAX_QUEUE)) {
      if (!Array.isArray(e)) continue;
      const seq = Number(e[0]);
      if (!Number.isInteger(seq) || seq <= k.lastSeq) continue; // replays / duplicates
      let steer = Number(e[1]);
      if (!Number.isFinite(steer)) steer = 0;
      steer = Math.max(-1, Math.min(1, steer));
      const f = Number(e[2]) | 0;
      k.lastSeq = seq;
      k.queue.push({ seq, steer, gas: !!(f & 1), brake: !!(f & 2), drift: !!(f & 4), item: !!(f & 8) });
    }
    // a flooding client can't bank extra ticks
    if (k.queue.length > MAX_QUEUE) k.queue.splice(0, k.queue.length - MAX_QUEUE);
  }

  startLoop() {
    this.stopLoop();
    this.lastTime = Date.now();
    this.acc = 0;
    this.timer = setInterval(() => {
      const now = Date.now();
      this.acc += Math.min(0.25, (now - this.lastTime) / 1000);
      this.lastTime = now;
      if (this.paused) { this.acc = 0; return; } // solo races can pause; online races never do
      while (this.acc >= TICK && this.timer) { this.acc -= TICK; this.step(); }
    }, 1000 * TICK / 2);
  }

  stopLoop() { if (this.timer) clearInterval(this.timer); this.timer = null; }

  step() {
    const R = this.race;
    if (!R || this.phase === 'results' || this.phase === 'lobby') return;
    R.tick++;
    const racing = this.phase === 'race';
    if (this.phase === 'countdown' && R.tick >= COUNTDOWN / TICK) { this.phase = 'race'; this.sendLobby(); }
    if (racing) R.raceTick++;
    const t = R.raceTick * TICK;
    const track = R.track;

    // rubber band: bots far behind the leading human speed up a little, bots far ahead ease off
    let humanLead = null;
    for (const k of R.karts.values()) if (!k.isBot && !k.finished && (humanLead === null || k.prog > humanLead)) humanLead = k.prog;

    for (const k of R.karts.values()) {
      // consume one buffered input per tick (or repeat the last one if none arrived)
      if (k.queue.length) { const inp = k.queue.shift(); k.input = inp; k.ack = inp.seq; }
      if (!racing) continue;
      let inp = k.input;
      if (k.isBot || k.finished) {
        if (!k.ai) k.ai = { ...botProfile(1), lane: 0, skill: 0.8 }; // a finished human: cruise home
        if (k.isBot && !k.finished && humanLead !== null) {
          const gap = humanLead - k.prog; // samples; >0 means the bot is behind
          const over = Math.sign(gap) * Math.max(0, Math.abs(gap) - 12) / 48;
          k.ai.rubber = 1 + k.ai.rubberMax * clamp(over, -1, 1);
        } else k.ai.rubber = 1;
        inp = botInput(k, track, t);
      }
      const ev = stepKart(k, inp, TICK, track);
      if (ev === 'glide' || ev === 'splash') R.events.push({ e: ev, id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
      if (trackEffects(k, track) === 'pad') R.events.push({ e: 'boost', id: k.id });
      this.items(k, inp, t);
    }
    if (racing) {
      const list = [...R.karts.values()];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        if (collide(list[i], list[j])) R.events.push({ e: 'bump', a: list[i].id, b: list[j].id });
      }
      this.hazards();
      this.finishes();
      if (R.raceTick * TICK >= R.graceUntil) return this.endRace();
    }
    if (R.tick % SNAP_EVERY === 0) this.snapshot();
  }

  /** The unfinished racer standing just ahead of k (or null). */
  ahead(k) {
    const order = this.standingsOrder();
    for (let i = order.indexOf(k) - 1; i >= 0; i--) if (!order[i].finished) return order[i];
    return null;
  }

  /** Is anything useful to do with this item right now? (bots only) */
  botWants(k, it, inp) {
    const R = this.race;
    const others = [...R.karts.values()].filter((o) => o !== k && !o.finished);
    const fwd = (o) => (o.x - k.x) * Math.cos(k.angle) + (o.y - k.y) * Math.sin(k.angle);
    const side = (o) => Math.abs(-(o.x - k.x) * Math.sin(k.angle) + (o.y - k.y) * Math.cos(k.angle));
    const ahead = this.ahead(k);
    switch (it) {
      case 'turbo': case 'triple': return Math.abs(inp.steer) < 0.35 && k.boost <= 0.2;
      case 'oil': return others.some((o) => o.prog < k.prog && k.prog - o.prog < 22);
      case 'zap': return others.some((o) => fwd(o) > 40 && fwd(o) < 650 && side(o) < 55);
      case 'bubble': return others.some((o) => o.prog < k.prog && k.prog - o.prog < 30) || [...R.hazards.values()].some((h) => h.kind !== 'oil' && h.owner !== k.id && Math.hypot(h.x - k.x, h.y - k.y) < 450);
      case 'bee': return !!ahead && ahead.prog - k.prog < 90;
      case 'magnet': return !!ahead && ahead.prog - k.prog < 70 && ahead.prog - k.prog > 4;
      case 'cloud': return !!ahead && this.standingsOrder().find((o) => !o.finished) !== k;
      default: return true;
    }
  }

  items(k, inp, t) {
    const R = this.race;
    if (k.itemCooldown > 0) k.itemCooldown -= TICK;
    if (k.shield > 0) k.shield = Math.max(0, k.shield - TICK);
    if (k.magnet > 0) this.magnet(k);
    if (k.rolling > 0) {
      k.rolling -= TICK;
      if (k.rolling <= 0) {
        k.item = this.rollItem(k);
        if (k.item === 'triple') k.tripleLeft = 3;
        if (k.ai) k.ai.hold = 0;
      }
    }
    // pick up boxes (not while gliding)
    if (k.mode !== 'air') R.track.itemBoxes.forEach((b, i) => {
      if (R.boxes[i] > R.tick || Math.hypot(k.x - b.x, k.y - b.y) > 30) return;
      R.boxes[i] = R.tick + BOX_RESPAWN / TICK;
      if (!k.item && k.rolling <= 0) { k.rolling = 1.0; R.events.push({ e: 'roll', id: k.id }); }
    });
    // use item: only on a fresh press, only if you actually hold one
    let use = false;
    if (k.isBot) {
      if (k.item && k.rolling <= 0) {
        k.ai.itemDelay -= TICK; k.ai.hold = (k.ai.hold || 0) + TICK;
        if (k.ai.itemDelay <= 0) {
          use = this.botWants(k, k.item, inp) || k.ai.hold > 9;
          k.ai.itemDelay = use ? k.ai.react * (0.5 + Math.random()) : 0.25;
        }
      }
    } else if (!k.finished) {
      use = inp.item && !k.itemHeld;
      k.itemHeld = inp.item;
    }
    if (!use || !k.item || k.rolling > 0 || k.itemCooldown > 0 || k.spin > 0) return;
    k.itemCooldown = 0.25;
    const it = k.item;
    const ahead = ['bee', 'magnet'].includes(it) ? this.ahead(k) : null;
    if (it === 'turbo') { k.boost = Math.max(k.boost, 1.3); k.item = null; R.events.push({ e: 'boost', id: k.id }); }
    else if (it === 'triple') {
      k.boost = Math.max(k.boost, 1.1);
      k.tripleLeft -= 1;
      if (k.tripleLeft <= 0) { k.item = null; k.tripleLeft = 0; }
      R.events.push({ e: 'boost', id: k.id });
    } else if (it === 'oil') {
      this.addHazard({ kind: 'oil', x: k.x - Math.cos(k.angle) * 42, y: k.y - Math.sin(k.angle) * 42, z: 0, vx: 0, vy: 0, owner: k.id, life: 40 });
      k.item = null;
    } else if (it === 'zap') {
      const sp = 760 * R.speed + Math.max(0, k.speed);
      this.addHazard({ kind: 'zap', x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34, z: 14, vx: Math.cos(k.angle) * sp, vy: Math.sin(k.angle) * sp, owner: k.id, life: 2.2 });
      k.item = null;
      R.events.push({ e: 'zap', id: k.id });
    } else if (it === 'bubble') {
      k.shield = SHIELD_TIME; k.item = null;
      R.events.push({ e: 'shield', id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'bee') {
      this.addHazard({ kind: 'bee', x: k.x + Math.cos(k.angle) * 40, y: k.y + Math.sin(k.angle) * 40, z: 24, vx: Math.cos(k.angle) * BEE_SPEED * R.speed, vy: Math.sin(k.angle) * BEE_SPEED * R.speed, owner: k.id, target: ahead ? ahead.id : null, life: 7 });
      k.item = null;
      R.events.push({ e: 'bee', id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'magnet') {
      k.magnet = MAGNET_TIME; k.boost = Math.max(k.boost, 1.0); k.item = null;
      R.events.push({ e: 'magnet', id: k.id, to: ahead ? ahead.id : null, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'cloud') {
      const order = this.standingsOrder().filter((o) => !o.finished && o !== k);
      const target = order[0];
      k.item = null;
      if (target) {
        this.addHazard({ kind: 'cloud', x: target.x, y: target.y, z: 90, vx: 0, vy: 0, owner: k.id, target: target.id, life: CLOUD_TIME });
        R.events.push({ e: 'cloud', id: target.id, by: k.id, x: Math.round(target.x), y: Math.round(target.y) });
      }
    }
  }

  // magnet: pull toward the racer just ahead while it lasts (the speed comes from the boost)
  magnet(k) {
    k.magnet = Math.max(0, k.magnet - TICK);
    if (k.spin > 0 || k.mode === 'air') return;
    k.boost = Math.max(k.boost, 0.1);
    const o = this.ahead(k);
    if (!o || o.mode === 'air' || Math.hypot(o.x - k.x, o.y - k.y) > 1400) return;
    const d = angDiff(Math.atan2(o.y - k.y, o.x - k.x), k.angle);
    if (Math.abs(d) < 1.3) k.angle += clamp(d, -1.6 * TICK, 1.6 * TICK);
  }

  rollItem(k) {
    const total = this.race.karts.size;
    const rank = this.rank(k);
    const back = total > 1 ? (rank - 1) / (total - 1) : 0.5; // 0 = leader, 1 = last
    const bucket = back < 0.34 ? 0 : back < 0.67 ? 1 : 2;
    const needsRival = ['bee', 'magnet', 'cloud'];
    const entries = Object.entries(ITEMS).filter(([id]) => !(needsRival.includes(id) && (rank === 1 || total < 2)));
    let sum = 0;
    for (const [, it] of entries) sum += it.odds[bucket];
    let r = Math.random() * sum;
    for (const [id, it] of entries) { r -= it.odds[bucket]; if (r < 0) return id; }
    return 'turbo';
  }

  addHazard(h) {
    const R = this.race;
    R.hazards.set(R.hazardSeq++, { ...h, age: 0 });
  }

  hazards() {
    const R = this.race;
    for (const [id, h] of R.hazards) {
      h.age += TICK;
      if (h.age > h.life) { R.hazards.delete(id); continue; }
      if (h.kind === 'bee') {
        const tg = h.target ? R.karts.get(h.target) : null;
        let ang = Math.atan2(h.vy, h.vx);
        if (tg && !tg.finished) ang += clamp(angDiff(Math.atan2(tg.y - h.y, tg.x - h.x), ang), -5 * TICK, 5 * TICK);
        h.vx = Math.cos(ang) * BEE_SPEED * R.speed; h.vy = Math.sin(ang) * BEE_SPEED * R.speed;
      }
      if (h.kind === 'cloud') {
        const tg = R.karts.get(h.target);
        if (!tg || tg.finished) { R.hazards.delete(id); continue; }
        h.x += (tg.x - h.x) * 0.2; h.y += (tg.y - h.y) * 0.2;
        if (tg.shield > 0) { this.block(tg, h, id); continue; }
        tg.slow = Math.max(tg.slow, 0.2);
        continue;
      }
      h.x += h.vx * TICK; h.y += h.vy * TICK;
      for (const k of R.karts.values()) {
        if (k.spin > 0 || k.mode === 'air') continue; // gliding racers can't be hit
        if (h.owner === k.id && (h.kind === 'zap' || h.kind === 'bee' || h.age < 0.6)) continue;
        if (Math.hypot(k.x - h.x, k.y - h.y) < (h.kind === 'oil' ? 32 : 30)) {
          if (k.shield > 0) { this.block(k, h, id); break; }
          k.spin = 1.1; k.speed *= 0.35; k.boost = 0; k.drifting = false; k.driftCharge = 0;
          R.hazards.delete(id);
          R.events.push({ e: 'hit', id: k.id, x: Math.round(h.x), y: Math.round(h.y), kind: h.kind });
          break;
        }
      }
    }
  }

  // a bubble shield soaks up one hit and pops
  block(k, h, hid) {
    k.shield = 0;
    this.race.hazards.delete(hid);
    this.race.events.push({ e: 'block', id: k.id, x: Math.round(k.x), y: Math.round(k.y), kind: h.kind });
  }

  rank(k) {
    const arr = this.standingsOrder();
    return arr.indexOf(k) + 1;
  }

  standingsOrder() {
    return [...this.race.karts.values()].sort((a, b) => {
      if (a.finished && b.finished) return a.place - b.place;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.prog - a.prog;
    });
  }

  finishes() {
    const R = this.race;
    for (const k of R.karts.values()) {
      if (k.finished || k.prog < R.laps * R.track.N) continue;
      k.finished = true;
      k.place = R.finishes.length + 1;
      k.finishTime = Math.round(R.raceTick * TICK * 1000);
      R.finishes.push({ id: k.id, time: k.finishTime });
      R.events.push({ e: 'finish', id: k.id, place: k.place, time: k.finishTime });
      if (R.finishes.length === 1) R.graceUntil = R.raceTick * TICK + FINISH_GRACE;
    }
    this.checkEnd();
  }

  checkEnd() {
    const R = this.race;
    if (!R || (this.phase !== 'race' && this.phase !== 'countdown')) return;
    const humans = [...R.karts.values()].filter((k) => !k.isBot);
    if (humans.length && humans.every((k) => k.finished)) this.endRace();
  }

  endRace() {
    const R = this.race;
    if (!R || this.phase === 'results') return;
    this.snapshot();
    // CPU racers still on track get a projected time from their pace so far (no wall of "DNF" when you win);
    // humans who didn't finish keep null.
    const nowMs = R.raceTick * TICK * 1000;
    let prev = 0;
    const standings = this.standingsOrder().map((k, i) => {
      let time = k.finished ? k.finishTime : null;
      if (time == null && k.isBot && nowMs > 0) {
        const done = k.prog + 8; // prog starts a few samples behind the line
        const pace = Math.max(1, done) / nowMs;
        time = Math.max(prev + 120, Math.round(nowMs + Math.max(0, R.laps * R.track.N - k.prog) / pace));
      }
      if (time != null) prev = time;
      return { id: k.id, name: k.name, character: k.character, kart: k.kart, skin: k.skin, place: i + 1, time };
    });
    this.phase = 'results';
    this.stopLoop();
    this.broadcast({ t: 'results', standings });
    this.sendLobby();
  }

  snapshot() {
    const R = this.race;
    const order = this.standingsOrder();
    const k = order.map((kart, i) => [
      kart.id, ...packKart(kart),
      kart.item || 0, kart.rolling > 0 ? 1 : 0, kart.tripleLeft || 0,
      i + 1, kart.finished ? kart.place : 0, kart.ack, kart.shield > 0 ? 1 : 0,
    ]);
    const h = [...R.hazards.entries()].map(([id, hz]) => [id, hz.kind, Math.round(hz.x), Math.round(hz.y), Math.round(hz.z || 0)]);
    const b = [];
    R.boxes.forEach((until, i) => { if (until > R.tick) b.push(i); });
    this.broadcast({
      t: 'snap', tick: R.tick, ph: this.phase,
      cd: this.phase === 'countdown' ? Math.max(0, COUNTDOWN - R.tick * TICK) : 0,
      rt: Math.round(R.raceTick * TICK * 1000), k, h, b, ev: R.events,
    });
    R.events = [];
  }

  // ---------------------------------------------------------------- io
  sendTo(clientId, msg) { this.io.send(clientId, JSON.stringify(msg)); }
  broadcast(msg) { this.io.broadcast(JSON.stringify(msg)); }
}
