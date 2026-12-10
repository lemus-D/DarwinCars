// Connections to a race host, all in the browser.
// The host's browser runs the race (Room); friends join with a 4-letter room code.
// PeerJS's free matchmaking service only introduces the browsers to each other;
// the race data then goes directly browser-to-browser (WebRTC). When a direct connection is blocked
// (common on cell data), it falls back to a TURN relay (Cloudflare, via worker/) that forwards the data.
// Every connection has the same shape:
//   conn.send(obj); conn.close(); conn.onmessage = (msg) => {}; conn.onclose = (reason) => {}
import { Peer } from 'peerjs';
import { Room } from '../shared/room.js';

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

class Conn {
  constructor() { this.onmessage = null; this.onclose = null; }
  deliver(data) { let m; try { m = JSON.parse(data); } catch { return; } this.onmessage?.(m); }
}

async function openPeer(id) {
  const ice = await iceServers();
  const opts = ice ? { ...peerOptions(), config: { iceServers: ice } } : peerOptions();
  return new Promise((resolve, reject) => {
    const peer = new Peer(id, opts);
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

/** Join a friend's race by room code. */
export class GuestConn extends Conn {
  async open(code) {
    let peer;
    try { peer = await openPeer(undefined); } catch (e) { throw new Error(friendly(e)); }
    this.peer = peer;
    await new Promise((resolve, reject) => {
      const conn = peer.connect(ID_PREFIX + code, { reliable: true, serialization: 'raw' });
      this.conn = conn;
      const timer = setTimeout(() => reject(new Error('The host didn’t answer. Are you both online?')), 15000);
      peer.once('error', (e) => { clearTimeout(timer); reject(new Error(friendly(e))); });
      conn.once('open', () => { clearTimeout(timer); resolve(); });
    }).catch((e) => { peer.destroy(); throw e; });
    this.conn.on('data', (d) => this.deliver(d));
    this.conn.on('close', () => { if (!this.closed) this.onclose?.('The host ended the race.'); });
    peer.on('disconnected', () => peer.reconnect()); // matchmaking drop doesn't affect the race
    return this;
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
      // keep the code registered if the matchmaking socket drops; live races are unaffected
      this.peer.on('disconnected', () => { if (!this.stopped) this.peer.reconnect(); });
    }
    this.room.onConnect('local');
    return local;
  }
  stop() {
    this.stopped = true;
    this.room?.close();
    this.room = null;
    this.peer?.destroy();
    this.peer = null;
  }
}
