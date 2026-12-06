// Connections to a race host, all in the browser.
// The host's browser runs the race (Room); friends join with a 4-letter room code.
// PeerJS's free matchmaking service only introduces the browsers to each other;
// the race data then goes directly browser-to-browser (WebRTC).
// Every connection has the same shape:
//   conn.send(obj); conn.close(); conn.onmessage = (msg) => {}; conn.onclose = (reason) => {}
import { Peer } from 'peerjs';
import { Room } from '../shared/room.js';

const ID_PREFIX = 'darwincars-r3-';
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ'; // no I or O (look like 1 and 0)

// How two browsers find a path to each other. STUN works out each side's public address; when a
// network won't allow a direct path (common on mobile data), TURN relays the race data instead.
// PeerJS's own free TURN server is often overloaded, so a dedicated one can be added at build time:
//   VITE_TURN_URLS="turn:a.example.com:80,turns:a.example.com:443" VITE_TURN_USERNAME=… VITE_TURN_CREDENTIAL=…
function iceServers() {
  const env = import.meta.env || {};
  const list = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] },
  ];
  const turn = String(env.VITE_TURN_URLS || '').split(',').map((u) => u.trim()).filter(Boolean);
  if (turn.length) list.push({ urls: turn, username: env.VITE_TURN_USERNAME, credential: env.VITE_TURN_CREDENTIAL });
  // PeerJS's public relay, last resort
  list.push({ urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' });
  return list;
}

/** Matchmaking server: the free public PeerJS cloud, or your own with ?peer=host:port */
function peerOptions() {
  const custom = new URLSearchParams(location.search).get('peer');
  const base = { debug: 0, config: { iceServers: iceServers(), sdpSemantics: 'unified-plan' } };
  if (!custom) return base;
  const [host, port] = custom.split(':');
  return { ...base, host, port: Number(port) || 9000, path: '/', secure: false };
}

export function newRoomCode() {
  let s = '';
  for (let i = 0; i < 4; i++) s += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  return s;
}
export const normalizeCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);

class Conn {
  constructor() { this.onmessage = null; this.onclose = null; }
  deliver(data) { let m; try { m = JSON.parse(data); } catch { return; } this.onmessage?.(m); }
}

function openPeer(id) {
  return new Promise((resolve, reject) => {
    const peer = new Peer(id, peerOptions());
    const fail = (err) => { peer.destroy(); reject(err); };
    peer.once('open', () => { peer.off('error', fail); resolve(peer); });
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

const MSG_NO_ANSWER = 'The host’s game didn’t answer. Host: keep DarwinCars open on screen (don’t switch apps or let the phone lock), then try again.';
const MSG_BLOCKED = 'Your two networks couldn’t link up (common on mobile data). Try both on the same Wi-Fi, or switch one phone between Wi-Fi and mobile data.';

/** Join a friend's race by room code. */
export class GuestConn extends Conn {
  async open(code, { onStatus } = {}) {
    let peer;
    try { peer = await openPeer(undefined); } catch (e) { throw new Error(friendly(e)); }
    this.peer = peer;
    try {
      // one retry: the host's page may have been in the background for a moment
      for (let attempt = 1; ; attempt++) {
        try { this.conn = await this.dial(peer, code); break; } catch (e) {
          if (attempt >= 2 || !e.retry) throw e;
          onStatus?.('Still trying… host, keep the game open on screen.');
        }
      }
    } catch (e) { peer.destroy(); throw e; }
    this.conn.on('data', (d) => this.deliver(d));
    this.conn.on('close', () => { if (!this.closed) this.onclose?.('The host ended the race.'); });
    peer.on('disconnected', () => { if (!this.closed) peer.reconnect(); }); // matchmaking drop doesn't affect the race
    return this;
  }
  /** One connection attempt. Rejects with a message that says what to fix. */
  dial(peer, code) {
    return new Promise((resolve, reject) => {
      const conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'raw' });
      let ice = 'new';
      const done = (err) => {
        clearTimeout(timer);
        peer.off('error', onPeerError);
        if (!err) return resolve(conn);
        conn.close();
        reject(err);
      };
      const fail = (msg, retry = false) => done(Object.assign(new Error(msg), { retry }));
      const onPeerError = (e) => fail(friendly(e));
      // no ICE activity -> the host's page never answered; ICE started but stuck -> the networks can't connect
      const timer = setTimeout(() => (ice === 'new' ? fail(MSG_NO_ANSWER, true) : fail(MSG_BLOCKED)), 15000);
      peer.on('error', onPeerError);
      conn.on('iceStateChanged', (st) => { ice = st; });
      conn.on('error', (e) => { if (e?.type === 'negotiation-failed') fail(MSG_BLOCKED); });
      conn.once('open', () => done());
    });
  }
  send(obj) { if (this.conn?.open) this.conn.send(JSON.stringify(obj)); }
  close() { this.closed = true; this.peer?.destroy(); }
}

/**
 * Runs the race host (Room) in this browser. online=true registers a room code so friends can
 * join; online=false is a private practice race against bots (works offline).
 * The local player talks to the Room through an in-memory connection.
 */
export class HostSession {
  async start({ online }) {
    const local = new Conn();
    local.send = (obj) => queueMicrotask(() => this.room?.onMessage('local', JSON.stringify(obj)));
    local.close = () => this.stop();
    this.local = local;
    this.guests = new Map(); // clientId -> DataConnection
    const toLocal = (data) => queueMicrotask(() => local.deliver(data));
    this.room = new Room({
      send: (id, data) => (id === 'local' ? toLocal(data) : this.guests.get(id)?.send(data)),
      broadcast: (data) => { toLocal(data); for (const c of this.guests.values()) if (c.open) c.send(data); },
    }, 'local');

    if (online) {
      for (let attempt = 0; attempt < 5 && !this.peer; attempt++) {
        const code = newRoomCode();
        try {
          this.peer = await openPeer(ID_PREFIX + code);
          this.code = code;
        } catch (e) {
          if (e?.type !== 'unavailable-id') throw new Error(friendly(e));
        }
      }
      if (!this.peer) throw new Error('Couldn’t get a room code. Try again.');
      let n = 0;
      this.peer.on('connection', (conn) => {
        const id = 'g' + ++n;
        conn.on('open', () => { this.guests.set(id, conn); this.room?.onConnect(id); });
        conn.on('data', (d) => this.room?.onMessage(id, typeof d === 'string' ? d : ''));
        conn.on('close', () => { if (this.guests.delete(id)) this.room?.onDisconnect(id); });
      });
      // Keep the code registered if the matchmaking socket drops (phone locked, app switched);
      // live races are unaffected. Phones can freeze the page without a 'disconnected' event,
      // so also check whenever the page comes back on screen.
      const peer = this.peer;
      this.revive = () => { if (!this.stopped && peer.disconnected && !peer.destroyed) peer.reconnect(); };
      peer.on('disconnected', () => setTimeout(this.revive, 500));
      peer.on('error', (e) => {
        // the server may still hold the old socket for a moment after a drop: try again shortly
        if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e?.type)) setTimeout(this.revive, 3000);
      });
      this.onVisible = () => { if (document.visibilityState === 'visible') this.revive(); };
      document.addEventListener('visibilitychange', this.onVisible);
      addEventListener('online', this.revive);
    }
    this.room.onConnect('local');
    return local;
  }
  stop() {
    this.stopped = true;
    if (this.onVisible) document.removeEventListener('visibilitychange', this.onVisible);
    if (this.revive) removeEventListener('online', this.revive);
    this.room?.close();
    this.room = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
