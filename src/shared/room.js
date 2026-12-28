// The race host. Runs on the hosting phone (or the Node dev server) and is the single
// source of truth: phones only send button presses, the host simulates every kart,
// item, hit, lap and finish, then broadcasts snapshots. That keeps every phone in
// agreement and makes the usual cheats (teleporting, speed hacks, fake laps or
// finishes, spawning items you don't have) impossible for guests.
import { TRACKS, CHARACTERS, KARTS, SKINS, ITEMS, CLASSES, DEFAULT_CC, classById, byId } from './data.js';
import { sillyName, BOT_NAME_MAX } from './names.js';
import { buildTrack, glideHeight } from './track.js';
import { TICK, TUNE, makeKart, stepKart, packKart, botInput, botProfile, botTraffic, botLaunch, launch, trackEffects, collide } from './physics.js';

export const PROTOCOL = 10;
export const MAX_PLAYERS = 8;
export const HOLD_TIME = 30; // seconds a dropped guest's kart, seat and cup points are kept for them
const SNAP_EVERY = 3; // ticks -> 20 snapshots/s
const COUNTDOWN = 4; // seconds
const LAUNCH_LATE = 1.5; // seconds after Go! that a start boost may still arrive from a slow connection
const REJOIN_WAIT = 6; // seconds a race that changed hosts waits for the others to reach the new one
const RESUME_IN = 2; // seconds of warning before it carries on
const FINISH_GRACE = 30; // seconds left for others after the first finisher
const MAX_QUEUE = 8; // buffered inputs per player
const MAX_MSG = 4096; // bytes
const BOX_RESPAWN = 1; // seconds
const SHIELD_TIME = 8; // seconds a bubble lasts
const MAGNET_TIME = 2.5;
const CLOUD_TIME = 4;
const BEE_SPEED = 560;
const RUSH_TIME = 6; // Sugar Rush
const BARGE_AGAIN = 0.5; // seconds before a Sugar Rush kart can barge the same racer again
const SPIN_TIME = 0.8; // seconds a hit spins you out
const OIL_LIFE = 20; // seconds an oil slick stays on the road (less than a lap, so it doesn't pile up)
const BOMB_RADIUS = 100;
const BOMB_FUSE = 0.55; // seconds on the ground before it goes off
// slipstream: tuck in behind a racer (on the road or in the air) to charge a boost.
// Generous on purpose: following a racer should usually end in a pass, not a queue.
const DRAFT_TIME = 0.8;
const DRAFT_RANGE = 250;
const DRAFT_SIDE = 46;
const DRAFT_BOOST = 1.0;
// Grand Prix: points by finishing place (8 racers max). A racer who doesn't finish scores nothing.
export const GP_POINTS = [15, 12, 10, 8, 6, 4, 2, 1];
export const GP_MIN = 2;
export const GP_MAX = 8;

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

const clean = (s, n) => String(s ?? '').replace(/[<>&"']/g, '').trim().slice(0, n);
const noInput = () => ({ steer: 0, gas: false, brake: false, drift: false, item: false });
// the secret that lets a dropped guest claim their seat back (not Math.random: the playtest simulator replays that)
const newToken = () => [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join('');
const validId = (list, id) => list.some((x) => x.id === id);

export class Room {
  /**
   * @param {object} io
   * @param {(clientId:string, data:string)=>void} io.send
   * @param {(data:string)=>void} io.broadcast
   * @param {(clientId:string)=>void} [io.drop]  close a connection whose seat was claimed from a newer one
   * @param {()=>void} [io.changed]  the lobby changed: a good moment for a new save()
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
    this.cup = null; // Grand Prix course list (2+ track ids), or null for a single race
    this.gp = null; // the Grand Prix in progress: { tracks, round, points: Map(id -> pts), last: Map(id -> place), done }
    this.trial = false; // time trial: one racer against the clock, no items, every lap timed
    this.nextId = 1;
    this.race = null;
    this.timer = null;
    this.lastTime = 0;
    this.acc = 0;
    this.trackCache = {};
    this.raceNo = 0; // counts races, so a player who comes back can tell whether theirs is still on
    this.lastResults = null;
    this.held = false; // a race that just changed hosts waits here until everyone is back
    this.waitFor = new Set();
    this.holdTimer = null;
  }

  // ---------------------------------------------------------------- changing hosts
  /** Everything another browser needs to carry this room on, as plain JSON data. Every player gets it, so it leaves out the seat tokens. */
  save() {
    const R = this.race, g = this.gp;
    return {
      hostId: this.hostId, phase: this.phase, trackId: this.trackId, laps: this.laps, cc: this.cc, cup: this.cup,
      nextId: this.nextId, raceNo: this.raceNo, lastResults: this.lastResults,
      players: [...this.players.values()].map((p) => ({ ...p, token: undefined, away: undefined })),
      gp: g && { ...g, points: [...g.points], last: [...g.last], gained: [...(g.gained || [])], prevRank: [...(g.prevRank || [])] },
      race: R && this.phase !== 'lobby' ? {
        ...R, track: undefined, events: undefined,
        karts: [...R.karts.values()].map((k) => ({ ...k, queue: undefined, input: undefined })),
        hazards: [...R.hazards],
      } : null,
    };
  }

  /**
   * Carry on a saved room with a new host. The other players keep their seats and call back() as they reconnect.
   * @param {object} s  what save() returned (it may have been through JSON)
   * @param {string} clientId  the new host's client id
   * @param {string|null} gone  player who left for good
   */
  static restore(io, s, clientId, gone = null) {
    s = JSON.parse(JSON.stringify(s)); // never share objects with the room it came from
    const room = new Room(io, clientId);
    for (const f of ['phase', 'trackId', 'laps', 'cc', 'cup', 'nextId', 'raceNo', 'lastResults']) room[f] = s[f];
    for (const p of s.players) room.players.set(p.id, p);
    const me = s.players.find((p) => !p.isBot && p.clientId === clientId);
    room.hostId = me.id;
    room.clients.set(clientId, me.id);
    if (s.gp) room.gp = { ...s.gp, points: new Map(s.gp.points), last: new Map(s.gp.last), gained: new Map(s.gp.gained), prevRank: new Map(s.gp.prevRank) };
    if (s.race) {
      const karts = new Map();
      for (const k of s.race.karts) {
        k.queue = []; k.input = noInput();
        if (k.ai) k.ai.drift ??= Infinity; // JSON has no Infinity
        karts.set(k.id, k);
      }
      room.race = { ...s.race, karts, track: room.track(room.trackId), hazards: new Map(s.race.hazards), graceUntil: s.race.graceUntil ?? Infinity, events: [] };
    }
    room.held = !room.idle();
    for (const p of s.players) if (!p.isBot && p.id !== me.id && p.id !== s.hostId && p.id !== gone) room.waitFor.add(p.id);
    if (gone && room.players.has(gone)) room.remove(gone);
    return room;
  }

  /** After restore(): tell everyone where things stand, then run the race on once they are back (or time is up). */
  carryOn() {
    this.sendLobby();
    if (!this.held) return;
    this.snapshot();
    this.holdTimer = setTimeout(() => this.resumeSoon(), REJOIN_WAIT * 1000);
    if (!this.waitFor.size) this.resumeSoon();
  }

  resumeSoon() {
    clearTimeout(this.holdTimer);
    if (!this.held) return;
    this.waitFor.clear();
    this.broadcast({ t: 'resume', in: RESUME_IN });
    this.holdTimer = setTimeout(() => this.resume(), RESUME_IN * 1000);
  }

  resume() {
    clearTimeout(this.holdTimer);
    if (!this.held) return;
    this.held = false;
    this.broadcast({ t: 'resume', in: 0 });
    this.startLoop();
    this.checkEnd();
  }

  /** The player whose seat this client holds. */
  seatOf(clientId) { return [...this.players.values()].find((p) => !p.isBot && p.clientId === clientId) || null; }

  /**
   * A player reconnects to their seat from the same page. raceNo is the race they were in. False: the seat is gone.
   * token: their secret for rejoin(), which a new host doesn't have yet.
   */
  back(clientId, raceNo, token) {
    const p = this.seatOf(clientId);
    if (!p) return false;
    if (!p.token && typeof token === 'string') p.token = token;
    const wasAway = !!p.away;
    clearTimeout(p.away); p.away = null;
    this.clients.set(clientId, p.id);
    const racing = !this.idle();
    this.sendTo(clientId, { t: 'back', id: p.id, held: this.held, racing });
    if (wasAway) this.broadcast({ t: 'returned', id: p.id });
    if (racing && raceNo !== this.raceNo && this.race.karts.has(p.id)) this.sendTo(clientId, this.raceStart());
    if (this.phase === 'results' && this.lastResults) this.sendTo(clientId, this.lastResults);
    this.sendLobby();
    if (racing) this.snapshot();
    if (this.waitFor.delete(p.id) && !this.waitFor.size) this.resumeSoon();
    return true;
  }

  /** Connection lost while this browser was asleep: the seat is kept for back() until dropMissing(). */
  unseat(clientId) {
    const p = this.players.get(this.clients.get(clientId));
    this.clients.delete(clientId);
    const k = p && this.race?.karts.get(p.id);
    if (k) { k.queue = []; k.input = noInput(); }
  }

  /** Give up the seats of players who never came back (a dropped guest's has its own timer). */
  dropMissing() {
    const here = new Set(this.clients.values());
    for (const p of [...this.players.values()]) if (!p.isBot && !p.away && !here.has(p.id)) this.remove(p.id);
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
      case 'leave': // left on purpose: nothing to hold
        this.clients.set(clientId, null);
        return this.remove(me.id);
      case 'profile':
        if (this.phase !== 'lobby' && this.phase !== 'results') return;
        this.applyProfile(me, m);
        return this.sendLobby();
      case 'config':
        if (!isHost || !this.idle()) return;
        if (validId(TRACKS, m.trackId)) this.trackId = m.trackId;
        if (Number.isInteger(m.laps)) this.laps = Math.max(1, Math.min(5, m.laps));
        if (CLASSES.some((c) => c.id === m.cc)) this.cc = m.cc;
        if (m.cup !== undefined) {
          const cup = Array.isArray(m.cup) ? m.cup.filter((id) => validId(TRACKS, id)).slice(0, GP_MAX) : [];
          this.cup = cup.length >= GP_MIN ? cup : null;
          if (this.cup) this.trackId = this.cup[0];
        }
        if (m.trial !== undefined) this.trial = m.trial === true;
        this.gp = null; // any settings change starts a fresh cup
        return this.sendLobby();
      case 'add-bot': {
        if (!isHost || !this.idle() || this.players.size >= MAX_PLAYERS) return;
        const id = 'b' + this.nextId++;
        // only deal a name when none came with it: the playtest simulator replays a seeded Math.random
        const name = m.name ? 'CPU' : sillyName([...this.players.values()].map((p) => p.name));
        const bot = { id, clientId: null, isBot: true, name, character: pick(CHARACTERS).id, kart: pick(KARTS).id, skin: pick(SKINS).id };
        this.applyProfile(bot, m);
        this.players.set(id, bot);
        return this.sendLobby();
      }
      case 'remove-bot': {
        if (!isHost || !this.idle()) return;
        const bots = [...this.players.values()].filter((p) => p.isBot);
        if (bots.length) {
          const id = bots[bots.length - 1].id;
          this.players.delete(id);
          if (this.gp) { this.gp.points.delete(id); this.gp.last.delete(id); }
        }
        return this.sendLobby();
      }
      case 'start':
        if (!isHost || !this.idle()) return;
        return this.startRace();
      case 'restart': // a time trial can start over mid-run; there is nobody else to ask
        if (!isHost || this.idle() || !this.race?.trial) return;
        return this.startRace();
      case 'to-lobby':
        if (!isHost || this.phase !== 'results') return;
        this.phase = 'lobby';
        this.gp = null;
        return this.sendLobby();
    }
  }

  onDisconnect(clientId) {
    const pid = this.clients.get(clientId);
    this.clients.delete(clientId);
    if (!pid) return;
    const p = this.players.get(pid);
    if (pid === this.hostId || !p) return this.remove(pid);
    // a guest dropped: keep everything of theirs for a while. The kart rolls to a stop meanwhile.
    p.away = setTimeout(() => this.remove(pid), HOLD_TIME * 1000);
    const k = this.race?.karts.get(pid);
    if (k) { k.queue = []; k.input = noInput(); }
    this.broadcast({ t: 'dropped', id: pid });
    this.sendLobby();
  }

  /** A guest is back with their token after reloading the page: same player, same kart, same points. */
  rejoin(clientId, p, m) {
    clearTimeout(p.away);
    const wasAway = !!p.away;
    p.away = null;
    // the guest can notice a dead connection before the host does: the new one takes over
    const old = p.clientId;
    if (this.clients.get(old) === p.id) {
      this.clients.delete(old);
      this.sendTo(old, { t: 'error', msg: 'You joined this race from somewhere else.' });
      this.io.drop?.(old);
    }
    p.clientId = clientId;
    this.clients.set(clientId, p.id);
    if (this.idle()) this.applyProfile(p, m);
    const R = this.race, k = R?.karts.get(p.id);
    if (k) { k.queue = []; k.input = noInput(); k.lastSeq = 0; k.ack = 0; k.itemHeld = false; } // a reloaded page counts its inputs from 1 again
    this.sendTo(clientId, { t: 'welcome', id: p.id, tick: TICK, token: p.token, back: true, held: this.held });
    if (wasAway) this.broadcast({ t: 'returned', id: p.id });
    this.sendLobby();
    if (this.phase !== 'lobby') {
      // whatever they missed; a guest who already has it ignores it
      if (k) this.sendTo(clientId, this.raceStart());
      if (this.phase === 'results') this.sendTo(clientId, this.lastResults);
      else if (!k) this.sendTo(clientId, { t: 'spectate' });
    }
    if (this.waitFor.delete(p.id) && !this.waitFor.size) this.resumeSoon();
  }

  /** Take a player out of the room for good. */
  remove(pid) {
    clearTimeout(this.players.get(pid)?.away);
    this.waitFor.delete(pid);
    this.players.delete(pid);
    if (this.gp) { this.gp.points.delete(pid); this.gp.last.delete(pid); }
    if (this.race) {
      this.race.karts.delete(pid);
      this.race.order = this.race.order.filter((id) => id !== pid);
    }
    if (this.hostId === pid) {
      const next = [...this.players.values()].find((p) => !p.isBot && !p.away);
      this.hostId = next ? next.id : null;
    }
    if (![...this.players.values()].some((p) => !p.isBot && !p.away)) {
      // nobody left: reset
      this.clearHolds();
      this.players.clear();
      this.stopLoop();
      this.race = null;
      this.phase = 'lobby';
      return;
    }
    this.broadcast({ t: 'left', id: pid });
    this.checkEnd();
    this.sendLobby();
    if (this.held && this.holdTimer && !this.waitFor.size) this.resumeSoon();
  }

  clearHolds() { for (const p of this.players.values()) { clearTimeout(p.away); p.away = null; } }

  close() { this.stopLoop(); this.clearHolds(); clearTimeout(this.holdTimer); this.holdTimer = null; }

  // ---------------------------------------------------------------- lobby
  idle() { return this.phase === 'lobby' || this.phase === 'results'; }

  hello(clientId, m) {
    if (this.clients.get(clientId)) return;
    if (m.v !== PROTOCOL) return this.sendTo(clientId, { t: 'error', msg: 'This phone has a different game version than the host. Update the app.' });
    const seat = typeof m.token === 'string' && [...this.players.values()].find((p) => p.token === m.token);
    if (seat) return this.rejoin(clientId, seat, m);
    if (this.players.size >= MAX_PLAYERS) return this.sendTo(clientId, { t: 'error', msg: 'Lobby is full (8 racers max).' });
    const id = 'p' + this.nextId++;
    const p = { id, clientId, token: newToken(), away: null, isBot: false, name: 'Racer', character: CHARACTERS[0].id, kart: KARTS[0].id, skin: SKINS[0].id };
    this.applyProfile(p, m);
    this.players.set(id, p);
    this.clients.set(clientId, id);
    if (!this.hostId && (!this.fixedHost || this.fixedHost === clientId)) this.hostId = id;
    this.sendTo(clientId, { t: 'welcome', id, tick: TICK, token: p.token });
    this.sendLobby();
    if (!this.idle()) this.sendTo(clientId, { t: 'spectate' });
  }

  applyProfile(p, m) {
    if (m.name !== undefined) p.name = clean(m.name, p.isBot ? BOT_NAME_MAX : 14) || p.name;
    if (validId(CHARACTERS, m.character)) p.character = m.character;
    if (validId(KARTS, m.kart)) p.kart = m.kart;
    else if (!KARTS.some((x) => x.id === p.kart)) p.kart = KARTS[0].id;
    if (validId(SKINS, m.skin)) p.skin = m.skin;
  }

  publicPlayer(p) {
    return { id: p.id, name: p.name, character: p.character, kart: p.kart, skin: p.skin, isBot: p.isBot };
  }

  /** What clients need to show the Grand Prix: the course list and which race is next / running. */
  gpInfo() {
    if (!this.cup) return null;
    const g = this.gp;
    return { tracks: this.cup, round: g ? g.round : 0, rounds: this.cup.length, started: !!g, done: !!g?.done };
  }

  /** Cup standings, best first: points, then the better place in the latest race. */
  gpTable() {
    const g = this.gp;
    return [...this.players.values()].map((p) => ({
      id: p.id, name: p.name, character: p.character, kart: p.kart, skin: p.skin, isBot: p.isBot,
      points: g.points.get(p.id) || 0, gained: g.gained?.get(p.id) || 0, last: g.last.get(p.id) || 99, prev: g.prevRank?.get(p.id) || 0,
    })).sort((a, b) => b.points - a.points || a.last - b.last).map((r, i) => ({ ...r, rank: i + 1 }));
  }

  sendLobby() {
    this.broadcast({
      t: 'lobby', hostId: this.hostId, phase: this.phase, trackId: this.trackId, laps: this.laps, cc: this.cc, gp: this.gpInfo(),
      players: [...this.players.values()].map((p) => ({ ...this.publicPlayer(p), away: !!p.away })),
    });
    this.io.changed?.();
  }

  // ---------------------------------------------------------------- race
  track(id) { return (this.trackCache[id] ||= buildTrack(byId(TRACKS, id))); }

  startRace() {
    // Grand Prix: the first 'start' opens the cup; each 'start' after a cup race runs the next course;
    // after the last course the next 'start' opens a new cup
    if (this.cup) {
      const g = this.gp;
      if (!g || g.done) this.gp = { tracks: this.cup.slice(), round: 0, points: new Map(), last: new Map(), done: false };
      else if (this.phase === 'results') g.round++;
      this.trackId = this.gp.tracks[this.gp.round];
    } else this.gp = null;
    const track = this.track(this.trackId);
    let order = [...this.players.keys()];
    for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
    // later cup races line up in reverse cup order: the leader starts at the back and has to pass to win
    if (this.gp && this.gp.round > 0) {
      const rank = new Map(this.gpTable().map((r) => [r.id, r.rank]));
      order = order.sort((a, b) => (rank.get(b) || 99) - (rank.get(a) || 99));
    }
    const trial = this.trial && this.players.size === 1;
    const karts = new Map();
    order.forEach((id, slot) => {
      const p = this.players.get(id);
      const g = track.gridSlot(slot);
      const k = makeKart({ ...p, cc: this.cc, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: p.isBot });
      k.prog = g.idx - track.N;
      k.queue = []; k.lastSeq = 0; k.ack = 0;
      k.input = noInput();
      k.itemHeld = false;
      k.laps = []; // time trial: ms per lap
      k.launched = false; // a start boost is judged once, with the first input of the race
      karts.set(id, k);
    });
    this.race = {
      track, trial, laps: this.laps, cc: this.cc, speed: classById(this.cc).speed, karts, order,
      tick: 0, raceTick: 0, hazards: new Map(), hazardSeq: 1,
      boxes: track.itemBoxes.map(() => (trial ? Infinity : 0)), // tick when the box comes back (0 = active)
      finishes: [], graceUntil: Infinity, events: [],
    };
    this.phase = 'countdown';
    this.raceNo++;
    this.broadcast(this.raceStart());
    this.sendLobby();
    this.startLoop();
  }

  raceStart() {
    return {
      t: 'race-start', no: this.raceNo, trackId: this.trackId, laps: this.laps, cc: this.cc, countdown: COUNTDOWN, trial: this.race.trial, gp: this.gpInfo(),
      grid: this.race.order.map((id) => this.publicPlayer(this.race.karts.get(id))),
    };
  }

  inputs(me, list) {
    const k = this.race?.karts.get(me.id);
    if (!k || this.held || !Array.isArray(list)) return;
    for (const e of list.slice(0, MAX_QUEUE)) {
      if (!Array.isArray(e)) continue;
      const seq = Number(e[0]);
      if (!Number.isInteger(seq) || seq <= k.lastSeq) continue; // replays / duplicates
      let steer = Number(e[1]);
      if (!Number.isFinite(steer)) steer = 0;
      steer = Math.max(-1, Math.min(1, steer));
      const f = Number(e[2]) | 0;
      k.lastSeq = seq;
      k.queue.push({ seq, steer, gas: !!(f & 1), brake: !!(f & 2), drift: !!(f & 4), item: !!(f & 8), launch: clamp(Number(e[3]) || 0, 0, COUNTDOWN) });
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
      const fresh = k.queue.length > 0;
      if (fresh) { const inp = k.queue.shift(); k.input = inp; k.ack = inp.seq; }
      if (!racing) continue;
      if (!k.launched && (fresh || k.isBot)) {
        k.launched = true;
        const how = launch(k, k.isBot ? botLaunch(k.ai.level) : t <= LAUNCH_LATE ? k.input.launch : 0);
        if (how) R.events.push({ e: 'launch', id: k.id, how });
      }
      let inp = k.input;
      if (k.isBot || k.finished) {
        if (!k.ai) k.ai = { ...botProfile(1), lane: 0, skill: 0.8 }; // a finished human: cruise home
        if (k.isBot && !k.finished && humanLead !== null) {
          const gap = humanLead - k.prog; // samples; >0 means the bot is behind
          const over = Math.sign(gap) * Math.max(0, Math.abs(gap) - 12) / 48;
          k.ai.rubber = 1 + k.ai.rubberMax * clamp(over, -1, 1);
        } else k.ai.rubber = 1;
        if (k.isBot) botTraffic(k, R.karts.values(), track, TICK);
        inp = botInput(k, track, t);
      }
      const ev = stepKart(k, inp, TICK, track);
      if (ev === 'glide' || ev === 'splash') R.events.push({ e: ev, id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
      else if (ev === 'trick-land' || ev === 'spring-land') R.events.push({ e: 'boost', id: k.id });
      else if (ev === 'route' || ev === 'fall' || ev === 'bonk') R.events.push({ e: ev, id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
      const fx = trackEffects(k, track);
      if (fx === 'pad') R.events.push({ e: 'boost', id: k.id });
      else if (fx === 'ring') R.events.push({ e: 'ring', id: k.id });
      this.items(k, inp, t);
    }
    if (racing) {
      const list = [...R.karts.values()];
      for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
        const a = list[i], b = list[j];
        const touch = collide(a, b);
        if (!touch) continue;
        if (touch === 'hit') R.events.push({ e: 'bump', a: a.id, b: b.id });
        // a Sugar Rush kart barges whoever it touches out of the way
        if (a.rush > 0 && !(b.rush > 0)) this.barge(b, a);
        else if (b.rush > 0 && !(a.rush > 0)) this.barge(a, b);
      }
      this.slipstream(list);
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
      case 'bomb': return others.some((o) => fwd(o) > 120 && fwd(o) < 700 && side(o) < 120);
      case 'rush': return Math.abs(inp.steer) < 0.5 && this.rank(k) > 1;
      case 'spring': return k.mode !== 'air' && (Math.abs(inp.steer) < 0.3 || [...R.hazards.values()].some((h) => h.kind === 'oil' && Math.hypot(h.x - k.x, h.y - k.y) < 160));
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
    if (k.mode !== 'air' && k.z < 30) R.track.itemBoxes.forEach((b, i) => {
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
    if (!use || !k.item || k.rolling > 0 || k.itemCooldown > 0 || k.spin > 0 || k.fall > 0) return;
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
      this.addHazard({ kind: 'oil', x: k.x - Math.cos(k.angle) * 42, y: k.y - Math.sin(k.angle) * 42, z: k.route ? R.track.deckAt(k.x - Math.cos(k.angle) * 42, k.y - Math.sin(k.angle) * 42) : 0, vx: 0, vy: 0, owner: k.id, life: OIL_LIFE });
      k.item = null;
    } else if (it === 'zap') {
      const sp = 760 * R.speed + Math.max(0, k.speed);
      this.addHazard({ kind: 'zap', x: k.x + Math.cos(k.angle) * 34, y: k.y + Math.sin(k.angle) * 34, z: 14, vx: Math.cos(k.angle) * sp, vy: Math.sin(k.angle) * sp, owner: k.id, life: 2.2, idx: k.idx, deck: k.route > 0 });
      k.item = null;
      R.events.push({ e: 'zap', id: k.id });
    } else if (it === 'bubble') {
      k.shield = SHIELD_TIME; k.item = null;
      R.events.push({ e: 'shield', id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'bee') {
      this.addHazard({ kind: 'bee', x: k.x + Math.cos(k.angle) * 40, y: k.y + Math.sin(k.angle) * 40, z: 24, vx: Math.cos(k.angle) * BEE_SPEED * R.speed, vy: Math.sin(k.angle) * BEE_SPEED * R.speed, owner: k.id, target: ahead ? ahead.id : null, life: 7, idx: k.idx });
      k.item = null;
      R.events.push({ e: 'bee', id: k.id, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'magnet') {
      k.magnet = MAGNET_TIME; k.boost = Math.max(k.boost, 1.0); k.item = null;
      R.events.push({ e: 'magnet', id: k.id, to: ahead ? ahead.id : null, x: Math.round(k.x), y: Math.round(k.y) });
    } else if (it === 'bomb') {
      // lobbed ahead in an arc; it bursts on landing (after a short fuse) or on a direct hit
      const sp = 520 * R.speed + Math.max(0, k.speed);
      this.addHazard({ kind: 'bomb', x: k.x + Math.cos(k.angle) * 30, y: k.y + Math.sin(k.angle) * 30, z: (k.z || 0) + 20, vz: 330, vx: Math.cos(k.angle) * sp, vy: Math.sin(k.angle) * sp, owner: k.id, life: 4, idx: k.idx, deck: k.route > 0 });
      k.item = null;
      R.events.push({ e: 'bomb', id: k.id });
    } else if (it === 'rush') {
      k.rush = RUSH_TIME; k.boost = Math.max(k.boost, 1.0); k.item = null;
      R.events.push({ e: 'rush', id: k.id });
    } else if (it === 'spring') {
      if (k.mode === 'air') { k.boost = Math.max(k.boost, 1.0); } // no ground to push off: a boost instead
      else { k.spring = TUNE.springTime; k.hop = 0; k.drifting = false; k.boost = Math.max(k.boost, 0.5); }
      k.item = null;
      R.events.push({ e: 'spring', id: k.id });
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
    if (k.spin > 0 || k.mode === 'air' || k.fall > 0) return;
    k.boost = Math.max(k.boost, 0.1);
    if (k.route) return; // on a deck you steer for yourself
    const o = this.ahead(k);
    if (!o || o.route || o.mode === 'air' || Math.hypot(o.x - k.x, o.y - k.y) > 1400) return;
    // aim at a point down the road on the target's side of it (never straight across the grass)
    const T = this.race.track, j = (k.idx + 10) % T.N, aj = T.tangents[j], p = T.pts[j];
    const tl = clamp((-(o.x - T.pts[o.idx][0]) * Math.sin(T.tangents[o.idx]) + (o.y - T.pts[o.idx][1]) * Math.cos(T.tangents[o.idx])) / T.half, -0.6, 0.6);
    const tx = p[0] - Math.sin(aj) * tl * T.half, ty = p[1] + Math.cos(aj) * tl * T.half;
    const d = angDiff(Math.atan2(ty - k.y, tx - k.x), k.angle);
    if (Math.abs(d) < 1.3) k.angle += clamp(d, -1.2 * TICK, 1.2 * TICK);
  }

  rollItem(k) {
    const total = this.race.karts.size;
    const rank = this.rank(k);
    const back = total > 1 ? (rank - 1) / (total - 1) : 0.5; // 0 = leader, 1 = last
    const bucket = back < 0.34 ? 0 : back < 0.67 ? 1 : 2;
    const needsRival = ['bee', 'magnet', 'cloud', 'rush'];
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
      if (h.kind === 'bomb') { if (this.bomb(h, id)) continue; }
      else {
        h.x += h.vx * TICK; h.y += h.vy * TICK;
        // flying hazards follow the course's height, so they reach gliders too
        if (h.kind === 'zap') h.z = this.groundAt(h) + 14;
        if (h.kind === 'bee') {
          const tg = h.target ? R.karts.get(h.target) : null;
          const want = (tg ? tg.z || 0 : this.groundAt(h)) + 6;
          h.z += (want - h.z) * 0.12;
        }
      }
      const hz = h.kind === 'oil' ? 0 : h.kind === 'bomb' ? h.z : h.z - 14; // height of the hazard's middle
      for (const k of R.karts.values()) {
        if (k.spin > 0 || k.fall > 0) continue;
        // your own zaps, bees and oil never get you (bombs do, once they've left your hands)
        if (h.owner === k.id && (h.kind === 'zap' || h.kind === 'bee' || h.kind === 'oil' || h.age < 0.6)) continue;
        if (h.kind === 'oil' ? (k.z || 0) - (k.deck || 0) > 6 || Math.abs((k.deck || 0) - h.z) > 16 : Math.abs((k.z || 0) - hz) > 42) continue; // hopped or flew over it
        if (Math.hypot(k.x - h.x, k.y - h.y) < (h.kind === 'oil' ? 32 : 30)) {
          if (h.kind === 'bomb') { this.explode(h, id); break; }
          if (k.rush > 0) { R.hazards.delete(id); R.events.push({ e: 'block', id: k.id, x: Math.round(k.x), y: Math.round(k.y), kind: h.kind }); break; }
          if (k.shield > 0) { this.block(k, h, id); break; }
          R.hazards.delete(id);
          this.knock(k, h.x, h.y, h.kind);
          break;
        }
      }
    }
  }

  /** Spin a kart out (in the air too: a glider keeps flying, just slower). */
  knock(k, x, y, kind) {
    if (k.spin > 0 || k.fall > 0) return;
    if (k.shield > 0 && kind === 'rush') { k.shield = 0; this.race.events.push({ e: 'block', id: k.id, x: Math.round(k.x), y: Math.round(k.y), kind }); return; }
    k.spin = SPIN_TIME; k.speed *= 0.5; k.boost = 0; k.drifting = false; k.driftCharge = 0; k.trickDone = 0;
    this.race.events.push({ e: 'hit', id: k.id, x: Math.round(x), y: Math.round(y), kind, air: k.mode === 'air' ? 1 : 0 });
  }

  /** A Sugar Rush kart touched k: shove it aside and slow it down (no spin-out). A shield soaks it up. */
  barge(k, by) {
    if (k.finished || this.race.tick < (k.bargeAt || 0)) return;
    k.bargeAt = this.race.tick + BARGE_AGAIN / TICK; // one shove per run-in, however long the karts touch
    if (k.shield > 0) { k.shield = 0; this.race.events.push({ e: 'block', id: k.id, x: Math.round(k.x), y: Math.round(k.y), kind: 'rush' }); return; }
    const dx = k.x - by.x, dy = k.y - by.y, d = Math.hypot(dx, dy) || 1;
    k.vx += (dx / d) * 200; k.vy += (dy / d) * 200;
    k.speed *= 0.7; k.boost = 0; k.drifting = false; k.driftCharge = 0;
    this.race.events.push({ e: 'barged', id: k.id, by: by.id, x: Math.round(k.x), y: Math.round(k.y) });
  }

  /** Height of the course under a hazard (the glide path over gaps, else 0). */
  groundAt(h) {
    const t = this.race.track, deck = h.deck ? t.deckAt(h.x, h.y) : 0;
    if (deck) return deck;
    const n = t.nearest(h.x, h.y, h.idx ?? -1);
    h.idx = n.idx;
    const z = t.zoneAt(n.idx);
    return z && z.kind === 'glide' ? glideHeight(z, t.zoneT(n.idx, z)) : 0;
  }

  /** Bomb flight. Returns true once it has gone off (the hazard is gone). */
  bomb(h, id) {
    if (h.fuse === undefined) {
      h.x += h.vx * TICK; h.y += h.vy * TICK;
      h.vz -= 900 * TICK; h.z += h.vz * TICK;
      const g = this.groundAt(h);
      if (h.z <= g && h.vz < 0) { h.z = g; h.fuse = BOMB_FUSE; h.vx = 0; h.vy = 0; }
      return false;
    }
    h.z = this.groundAt(h);
    h.fuse -= TICK;
    if (h.fuse <= 0) { this.explode(h, id); return true; }
    return false;
  }

  explode(h, id) {
    const R = this.race;
    R.hazards.delete(id);
    R.events.push({ e: 'boom', x: Math.round(h.x), y: Math.round(h.y), z: Math.round(h.z || 0) });
    for (const k of R.karts.values()) {
      if (k.finished || Math.hypot(k.x - h.x, k.y - h.y) > BOMB_RADIUS || Math.abs((k.z || 0) - (h.z || 0)) > 70) continue;
      if (k.rush > 0) continue;
      if (k.shield > 0) { k.shield = 0; R.events.push({ e: 'block', id: k.id, x: Math.round(k.x), y: Math.round(k.y), kind: 'bomb' }); continue; }
      this.knock(k, h.x, h.y, 'bomb');
    }
  }

  /** Slipstream: sitting close behind another racer charges a boost. */
  slipstream(list) {
    for (const k of list) {
      if (k.finished || k.spin > 0 || k.speed < 150) { k.draft = 0; continue; }
      const ca = Math.cos(k.angle), sa = Math.sin(k.angle);
      const behind = list.some((o) => {
        if (o === k || o.spin > 0 || Math.abs((o.z || 0) - (k.z || 0)) > 40) return false;
        const dx = o.x - k.x, dy = o.y - k.y, f = dx * ca + dy * sa, side = Math.abs(-dx * sa + dy * ca);
        return f > 45 && f < DRAFT_RANGE && side < DRAFT_SIDE;
      });
      if (!behind) { k.draft = Math.max(0, k.draft - TICK * 2); continue; }
      k.draft += TICK;
      if (k.draft >= DRAFT_TIME) {
        k.draft = 0; k.boost = Math.max(k.boost, DRAFT_BOOST);
        this.race.events.push({ e: 'draft', id: k.id });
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
      if (R.trial && !k.finished) this.lapTimes(k);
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

  /** Time trial: note each lap as it is completed (going back over the line and on again doesn't count twice). */
  lapTimes(k) {
    const R = this.race, n = k.laps.length + 1;
    if (n > R.laps || k.prog < n * R.track.N) return;
    const time = Math.round(R.raceTick * TICK * 1000), lap = time - k.laps.reduce((a, b) => a + b, 0);
    k.laps.push(lap);
    R.events.push({ e: 'lap', id: k.id, n, lap, time });
  }

  checkEnd() {
    const R = this.race;
    if (!R || this.held || (this.phase !== 'race' && this.phase !== 'countdown')) return;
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
    let gp = null;
    if (this.gp) {
      const g = this.gp;
      g.prevRank = new Map(g.round > 0 ? this.gpTable().map((r) => [r.id, r.rank]) : []);
      g.gained = new Map();
      for (const s of standings) {
        if (!this.players.has(s.id)) continue;
        const pts = s.time == null ? 0 : GP_POINTS[s.place - 1] || 0;
        g.gained.set(s.id, pts);
        g.points.set(s.id, (g.points.get(s.id) || 0) + pts);
        g.last.set(s.id, s.place);
      }
      g.done = g.round >= g.tracks.length - 1;
      gp = { ...this.gpInfo(), table: this.gpTable() };
    }
    const solo = R.trial ? [...R.karts.values()][0] : null;
    this.lastResults = { t: 'results', standings, gp, trial: solo?.finished ? { time: solo.finishTime, laps: solo.laps } : null };
    this.broadcast(this.lastResults);
    this.sendLobby();
  }

  snapshot() {
    const R = this.race;
    const order = this.standingsOrder();
    const k = order.map((kart, i) => [
      kart.id, ...packKart(kart),
      kart.item || 0, kart.rolling > 0 ? 1 : 0, kart.tripleLeft || 0,
      i + 1, kart.finished ? kart.place : 0, kart.ack, kart.shield > 0 ? 1 : 0, kart.draft > 0.25 ? 1 : 0,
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
