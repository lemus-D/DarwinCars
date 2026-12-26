// Connections to a race host, all in the browser.
// The host's browser runs the race (Room); friends join with a 4-letter room code. If the host leaves or
// switches apps, the room moves to the next player's browser (see Session).
// PeerJS's free matchmaking service only introduces the browsers to each other;
// the race data then goes directly browser-to-browser (WebRTC). When a direct connection is blocked
// (common on cell data), it falls back to a TURN relay (Cloudflare, via worker/) that forwards the data.
// What the game sees is always the same, whoever hosts:
//   conn.send(obj); conn.close(); conn.onmessage = (msg) => {}; conn.onclose = (reason) => {}
import { Peer } from 'peerjs';
import { Room, HOLD_TIME } from '../shared/room.js';

const ID_PREFIX = 'darwincars-r3-';
export const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (look like 1 and 0)

/** Matchmaking server: the free public PeerJS cloud, or your own with ?peer=host:port */
function peerOptions() {
  const custom = new URLSearchParams(location.search).get('peer');
  const base = { debug: 0 };
  if (!custom) return base;
  const [host, port] = custom.split(':');
  return { ...base, host, port: Number(port) || 9000, path: '/', secure: false };
}

/**
 * Relay credentials URL: set at build time with VITE_TURN_URL, or per visit with ?turn=<url>.
 * Without one, PeerJS's built-in defaults (Google STUN + PeerJS's free public relay) are used.
 */
const TURN_URL = new URLSearchParams(location.search).get('turn') || import.meta.env?.VITE_TURN_URL || '';
let iceCache = null; // { iceServers, expires }

async function iceServers() {
  if (!TURN_URL) return null;
  if (iceCache && Date.now() < iceCache.expires) return iceCache.iceServers;
  try {
    const res = await fetch(TURN_URL, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const { iceServers: list, ttl } = await res.json();
    if (!Array.isArray(list) || !list.length) throw new Error('no ICE servers');
    // refresh well before the credentials expire, so a long session never holds stale ones
    iceCache = { iceServers: list, expires: Date.now() + (Number(ttl) || 3600) * 500 };
    return list;
  } catch (e) {
    console.warn('Relay unavailable, trying direct connections only:', e);
    return null;
  }
}

export function newRoomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}
export const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

async function openPeer(id, timeout = 15000) {
  const ice = await iceServers();
  const opts = ice ? { ...peerOptions(), config: { iceServers: ice } } : peerOptions();
  return new Promise((resolve, reject) => {
    const peer = new Peer(id, opts);
    const fail = (err) => { clearTimeout(timer); peer.destroy(); reject(err); };
    const timer = setTimeout(() => fail({ type: 'network' }), timeout);
    peer.once('open', () => { clearTimeout(timer); peer.off('error', fail); resolve(peer); });
    peer.once('error', fail);
  });
}

function friendly(err) {
  switch (err?.type) {
    case 'peer-unavailable': return 'No race with that code. Check the code with the host.';
    case 'network': case 'server-error': case 'socket-error': case 'socket-closed':
      return 'Can’t reach the matchmaking service. Check your internet connection.';
    case 'browser-incompatible': return 'This browser can’t do online play. Try Chrome or Safari.';
    default: return 'Couldn’t connect: ' + (err?.message || err);
  }
}

const LOST_AFTER = 4000; // ms without a route before a connection counts as dropped (the browser alone can take 30 s)
const LAST_WORDS = 300; // ms for a goodbye message to get out before its connection closes
const SILENCE = 6000; // ms without a word from the host before the others go looking for a new one
const AWAY_WAIT = { lobby: 60000, results: 20000 }; // how long a host may be away between races (time to send an invite, say)
const SEAT_WAIT = 60000; // how long the seat of a player who dropped out while the host changed is kept
const HOST_TRY = 3000, HEIR_TRY = 8000; // ms to wait for an answer from the old host / the next one

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Who takes over, in order: first to join goes first, but someone looking at the game goes before someone who isn't. */
export const heirs = (state) => state.players.filter((p) => !p.isBot && p.id !== state.hostId).sort((a, b) => !!a.hidden - !!b.hidden);

/** Reconnect to matchmaking when it drops (live races don't need it, but joining and changing hosts do). */
function keepOnline(peer, wanted) {
  peer.on('error', () => {}); // a failed try shows up as 'disconnected' again
  peer.on('disconnected', () => setTimeout(() => { if (wanted() && !peer.destroyed && peer.disconnected) peer.reconnect(); }, 1000));
}

/** Close a connection that has lost its route and isn't finding it again, so both ends can start on a new one. */
function closeWhenLost(conn) {
  let timer;
  conn.on('iceStateChanged', (state) => {
    clearTimeout(timer);
    if (state === 'disconnected') timer = setTimeout(() => conn.close(), LOST_AFTER);
  });
}

/**
 * This browser's seat in a room. Either it runs the race (this.room is set) or it is connected to the browser that does
 * (this.up), and that can change: when the host leaves or switches apps, the first player to have joined takes over.
 *
 * Every player has a matchmaking id of their own (this.id), which is how the others find the next host and how a player
 * who reconnects gets their own seat back. The host also holds the room code's id, for new friends.
 * The host sends everyone a copy of the whole race each second, so any of them can carry it on.
 *
 * Besides the room's messages, onmessage gets:
 *   { t: 'away', on }                      the host switched away between races / is back
 *   { t: 'lost' }                          the connection to the host broke; looking for it
 *   { t: 'moving', why, from, to, you }    the room is changing hosts (why: 'away' | 'left' | 'lost'; you: this browser takes over)
 *   { t: 'hosting' }                       this browser runs the race now
 *   { t: 'gone' }                          reconnected, but the seat was given up: say hello again
 */
export class Session {
  constructor() {
    this.onmessage = null; this.onclose = null;
    this.id = 'local';
    this.room = null;
    this.guests = new Map(); // player's matchmaking id -> DataConnection
    this.early = []; // connections that arrived before this browser became the host
    this.up = null;
    this.last = null; // newest copy of the race from the host
    this.raceNo = 0;
    this.away = 0; // when the host's time away is up (0: the host is here)
    this.shownAt = 0;
    this.beatAt = this.heardAt = Date.now();
  }

  deliver(data) {
    let m; try { m = typeof data === 'string' ? JSON.parse(data) : data; } catch { return; }
    if (m?.t === 'race-start') this.raceNo = m.no;
    if (m?.t === 'welcome') this.token = m.token;
    if (m) this.onmessage?.(m);
  }

  // ---------------------------------------------------------------- start
  /** Run a room here. online: get a room code so friends can join; otherwise a private race against CPUs (works offline). */
  async host({ online }) {
    if (online) {
      const opened = await Promise.allSettled([this.openSelf(), this.openCode()]);
      const failed = opened.find((o) => o.status === 'rejected');
      if (failed) { this.close(); throw failed.reason; }
    }
    this.runRoom(new Room(this.io(), this.id));
    this.room.onConnect(this.id);
    return this;
  }

  /** Join a friend's room. */
  async join(code) {
    this.code = code;
    await this.openSelf();
    try {
      this.up = await this.dial(ID_PREFIX + code, 15000);
    } catch (e) { this.close(); throw new Error(e?.type ? friendly(e) : 'The host didn’t answer. Are you both online?'); }
    this.listen(this.up);
    this.sayVisible();
    return this;
  }

  async openSelf() {
    try { this.me = await openPeer(undefined); } catch (e) { throw new Error(friendly(e)); }
    this.id = this.me.id;
    this.me.on('connection', (conn) => this.take(conn));
    keepOnline(this.me, () => !this.closed);
    this.timer = setInterval(() => this.beat(), 1000);
    this.onVisible = () => this.visibility();
    this.onLeave = (e) => { if (!e.persisted) this.close(false); };
    document.addEventListener('visibilitychange', this.onVisible);
    window.addEventListener('pagehide', this.onLeave);
  }

  async openCode() {
    for (let attempt = 0; attempt < 5; attempt++) {
      const code = newRoomCode();
      try { this.useCode(await openPeer(ID_PREFIX + code)); this.code = code; return; } catch (e) {
        if (e?.type !== 'unavailable-id') throw new Error(friendly(e));
      }
    }
    throw new Error('Couldn’t get a room code. Try again.');
  }

  useCode(peer) {
    this.codePeer = peer;
    peer.on('connection', (conn) => this.take(conn));
    keepOnline(peer, () => this.codePeer === peer);
  }

  /** A new host takes over the room code as soon as the old one has let go of it. */
  async claimCode() {
    const room = this.room;
    while (this.room === room && !this.closed) {
      try {
        const peer = await openPeer(ID_PREFIX + this.code);
        if (this.room === room && !this.closed) this.useCode(peer); else peer.destroy();
        return;
      } catch { await sleep(2000); }
    }
  }

  send(obj) {
    const data = JSON.stringify(obj);
    if (this.room) queueMicrotask(() => this.room?.onMessage(this.id, data));
    else if (this.up?.open) this.up.send(data);
  }

  // ---------------------------------------------------------------- hosting
  io() {
    const here = (data) => queueMicrotask(() => { if (!this.closed) this.deliver(data); });
    return {
      send: (id, data) => { if (id === this.id) here(data); else this.tell(this.guests.get(id), data); },
      broadcast: (data) => { here(data); this.tellAll(data); },
      changed: () => queueMicrotask(() => this.backup()),
      drop: (id) => { const c = this.guests.get(id); this.guests.delete(id); if (c) setTimeout(() => c.close(), LAST_WORDS); },
    };
  }
  tell(conn, data) { if (conn?.open) conn.send(data); }
  tellAll(data) { for (const c of this.guests.values()) this.tell(c, data); }
  runRoom(room) { this.room = room; this.away = 0; this.beatAt = Date.now(); }
  backup() { if (this.room && this.guests.size) this.tellAll(JSON.stringify({ t: 'copy', state: this.state() })); }
  /** The room as the next host needs it. Players who can't be reached go to the back of the line. */
  state() {
    const state = this.room.save();
    for (const p of state.players) if (!p.isBot && p.clientId !== this.id && !this.guests.get(p.clientId)?.open) p.hidden = true;
    return state;
  }

  /** Someone connected to this browser: a new friend, or a player coming over from the previous host. */
  take(conn) {
    closeWhenLost(conn);
    conn.on('data', (d) => {
      if (typeof d !== 'string') return;
      if (this.room) this.fromGuest(conn, d);
      else if (!this.closed && d.length < 1000 && this.early.length < 50) this.early.push([conn, d]);
    });
    conn.on('close', () => {
      if (this.guests.get(conn.peer) !== conn) return;
      this.guests.delete(conn.peer);
      if (!this.room) return;
      // if this browser was asleep, its connections died meanwhile: those players are on their way back, or have a new host
      const now = Date.now(), asleep = document.hidden || now - this.shownAt < 10000 || now - this.beatAt > 3000;
      if (!asleep) return this.room.onDisconnect(conn.peer);
      this.room.unseat(conn.peer);
      this.dropLater();
    });
  }

  fromGuest(conn, data) {
    const id = conn.peer, known = this.guests.get(id) === conn;
    if (data.startsWith('{"t":"back"')) {
      let m; try { m = JSON.parse(data); } catch { return; }
      const old = this.guests.get(id);
      this.guests.set(id, conn);
      if (old && old !== conn) old.close();
      if (this.away) this.sayAway(conn);
      if (!this.room.back(id, m.no, m.token)) { this.room.onConnect(id); this.tell(conn, '{"t":"gone"}'); }
      return;
    }
    if (data.startsWith('{"t":"visible"')) {
      const p = this.room.players.get(this.room.clients.get(id));
      if (!p) return;
      p.hidden = !data.includes('true');
      if (!p.hidden && document.hidden) this.visibility(); // someone who can take over is back
      return this.backup();
    }
    if (!known) {
      if (this.guests.has(id)) return; // left over from a replaced connection
      this.guests.set(id, conn);
      this.room.onConnect(id);
      if (this.away) this.sayAway(conn);
    }
    this.room.onMessage(id, data);
  }

  dropLater() { const room = this.room; setTimeout(() => { if (this.room === room) room.dropMissing(); }, SEAT_WAIT); }
  sayAway(conn) {
    const data = JSON.stringify({ t: 'away', on: !!this.away, wait: Math.max(0, this.away - Date.now()) });
    if (conn) this.tell(conn, data); else this.tellAll(data);
  }
  heirsHere() { return this.room && this.me ? heirs(this.state()).filter((p) => this.guests.get(p.clientId)?.open) : []; }

  /** Hand the room to the next player. gone: this player is leaving for good. */
  stepDown(gone = false) {
    const state = this.state(), next = heirs(state)[0], mine = this.room.hostId, conns = [...this.guests.values()], code = this.codePeer;
    this.tellAll(JSON.stringify({ t: 'moved', state, gone: gone ? mine : null }));
    this.room.close();
    this.room = null; this.codePeer = null; this.away = 0;
    this.guests.clear();
    code?.disconnect(); // frees the room code for the new host
    setTimeout(() => { for (const c of conns) c.close(); code?.destroy(); }, 1000); // once the message is out
    if (gone) return;
    this.deliver({ t: 'moving', why: 'away', mine: true, to: next.name });
    this.follow(state, { wasHost: true });
  }

  // ---------------------------------------------------------------- playing in someone else's room
  listen(conn) {
    this.heardAt = Date.now(); this.away = 0;
    closeWhenLost(conn);
    conn.on('data', (d) => { if (this.up === conn) this.fromHost(d); });
    conn.on('close', () => { if (this.up === conn && !this.closed) this.lost(); });
  }

  fromHost(data) {
    this.heardAt = Date.now();
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'beat') return;
    if (m.t === 'copy') { this.last = m.state; return; }
    if (m.t === 'moved') { this.moving(m.state, m.gone ? 'left' : 'away'); this.follow(m.state, { gone: m.gone }); return; }
    if (m.t === 'away') this.away = m.on ? Date.now() + m.wait : 0;
    this.deliver(m);
  }

  moving(state, why) {
    const next = heirs(state)[0];
    this.deliver({ t: 'moving', why, from: state.players.find((p) => p.id === state.hostId)?.name, to: next?.name, you: next?.clientId === this.id });
  }

  /** The host went quiet, or the connection to it broke. */
  lost() {
    if (this.busy) return;
    if (!this.last?.players.some((p) => p.clientId === this.id)) { this.up = null; this.onclose?.('The host ended the race.'); return; }
    if (!this.away) this.deliver({ t: 'lost' });
    this.follow(this.last, { tryHost: true });
  }

  /**
   * Find the browser that runs the room now: walk down the line of heirs until one answers, or it is my turn.
   * tryHost: nobody said the host was leaving, so see whether it still answers first. It may be this browser that is offline.
   * wasHost: I just handed over. If nobody took it, I carry on myself.
   */
  async follow(state, { gone = null, tryHost = false, wasHost = false } = {}) {
    if (this.busy || this.closed) return;
    this.busy = true;
    const old = this.up;
    const until = this.away;
    const done = (conn, hello) => {
      if (this.closed) return conn.close();
      this.up = conn; this.busy = false;
      old?.close();
      this.listen(conn);
      this.fromHost(hello);
      this.sayVisible();
    };
    const reach = async (id, ms) => {
      try { await this.seat(id, ms, done); return true; } catch { return false; }
    };
    const host = state.players.find((p) => p.id === state.hostId)?.clientId;
    if (tryHost) {
      // a fresh matchmaking connection shows whether this browser is online: the old one can look alive long after it died
      this.me.disconnect(); this.me.reconnect();
      const began = Date.now(), hold = Math.max(until, began + (HOLD_TIME + 3) * 1000);
      for (let tries = 0, flaky = false; ;) {
        while (!this.me.open && Date.now() < hold && !this.closed) await sleep(100);
        if (this.closed) return;
        if (!this.me.open) { this.up = null; this.busy = false; return this.onclose?.('Couldn’t reconnect to the race.'); }
        if (Date.now() - began > 1500) flaky = true;
        if (await reach(host, HOST_TRY) || this.closed) return;
        if (!this.me.open) continue; // offline again: that says nothing about the host
        if (Date.now() < until) await sleep(1500);
        else if (++tries >= (flaky ? 2 : 1)) break;
      }
      this.moving(state, until ? 'away' : 'lost');
    }
    for (let round = 0, rounds = wasHost ? 3 : 1; round < rounds; round++) {
      for (const p of heirs(state)) {
        if (this.closed) return;
        // my copy may be old: the room could have moved on while I was cut off, and then the code leads to its new host
        if (p.clientId === this.id && tryHost && (await reach(ID_PREFIX + this.code, HOST_TRY) || this.closed)) return;
        if (p.clientId === this.id) { this.up = null; this.busy = false; old?.close(); return this.takeOver(state, gone); }
        if (await reach(p.clientId, HEIR_TRY)) return;
      }
      if (await reach(ID_PREFIX + this.code, HOST_TRY) || this.closed) return;
      if (round < rounds - 1) await sleep(1500);
    }
    if (this.closed) return;
    this.up = null; this.busy = false;
    if (wasHost) return this.takeOver(state, null);
    this.onclose?.('Lost the connection to the race.');
  }

  takeOver(state, gone) {
    const room = Room.restore(this.io(), state, this.id, gone);
    this.runRoom(room);
    this.shownAt = 0;
    this.claimCode();
    this.deliver({ t: 'hosting' });
    room.back(this.id, this.raceNo, this.token);
    const early = this.early; this.early = [];
    for (const [conn, d] of early) if (conn.open) this.fromGuest(conn, d);
    room.carryOn();
    this.dropLater();
  }

  /** Connect to a player's browser. */
  async dial(id, ms) {
    const by = Date.now() + ms;
    while (!this.me.open) { if (Date.now() > by || this.closed) throw new Error('offline'); await sleep(100); }
    return new Promise((resolve, reject) => {
      const conn = this.me.connect(id, { reliable: true, serialization: 'raw' });
      const end = (e) => { clearTimeout(timer); this.me.off('error', onError); if (e) { conn.close(); reject(e); } else resolve(conn); };
      const onError = (e) => { if (e?.type !== 'peer-unavailable' || String(e.message).includes(id)) end(e); };
      const timer = setTimeout(() => end(new Error('no answer')), Math.max(500, by - Date.now()));
      this.me.on('error', onError);
      conn.once('open', () => end());
    });
  }

  /** Connect and ask for my seat back. Only a browser that runs the room answers; then `done` gets the connection and that answer. */
  async seat(id, ms, done) {
    const by = Date.now() + ms;
    const conn = await this.dial(id, ms);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => { conn.close(); reject(new Error('not hosting')); }, Math.max(500, by - Date.now()));
      conn.once('data', (d) => { clearTimeout(timer); done(conn, d); resolve(); });
      conn.once('close', () => { clearTimeout(timer); reject(new Error('closed')); });
      conn.send(JSON.stringify({ t: 'back', no: this.raceNo, token: this.token }));
    });
  }

  sayVisible() { if (!this.room) this.send({ t: 'visible', on: !document.hidden }); }

  // ---------------------------------------------------------------- keeping watch
  beat() {
    const now = Date.now(), since = this.beatAt, slept = now - since > 3000;
    this.beatAt = now;
    if (this.busy || this.closed) return;
    if (!this.room) {
      if (!this.up) return;
      if (document.hidden || slept) { this.heardAt = now; return; } // it was this browser that stopped listening
      if (now > (this.away || this.heardAt + SILENCE)) this.lost();
      return;
    }
    if (!this.me || !heirs(this.room.save()).length) return;
    // time's up, or this phone slept so long that the others have moved on: follow them
    if (now > (this.away || since + SILENCE) - 1000) return this.stepDown();
    this.tellAll('{"t":"beat"}');
    if (!this.room.idle()) this.backup();
    else if (document.hidden && !this.away) this.visibility();
  }

  visibility() {
    if (this.closed) return;
    if (!this.room) return this.sayVisible();
    if (!document.hidden) {
      this.beat(); // first find out whether the room moved on meanwhile
      if (!this.room) return;
      this.shownAt = Date.now();
      if (this.away) { this.away = 0; this.sayAway(); }
      return;
    }
    // a browser slows down or stops a tab nobody is looking at, so a running race moves at once
    if (!this.room.idle()) { if (this.me?.open && this.heirsHere().some((p) => !p.hidden)) this.stepDown(); return; }
    if (this.away) return;
    this.away = Date.now() + AWAY_WAIT[this.room.phase];
    this.sayAway();
  }

  /** Leave. A host passes the room on to the next player. forGood: a guest gives up the seat (closing the page keeps it a while, it may be a reload). */
  close(forGood = true) {
    if (this.closed) return;
    if (forGood && !this.room) this.send({ t: 'leave' });
    const passOn = this.heirsHere().length > 0;
    this.closed = true;
    clearInterval(this.timer);
    document.removeEventListener('visibilitychange', this.onVisible);
    window.removeEventListener('pagehide', this.onLeave);
    if (passOn) this.stepDown(true);
    this.room?.close();
    this.room = null;
    const code = this.codePeer; this.codePeer = null;
    code?.destroy();
    if (passOn) setTimeout(() => this.me?.destroy(), 1200);
    else if (forGood) setTimeout(() => this.me?.destroy(), LAST_WORDS);
    else this.me?.destroy();
  }
}
