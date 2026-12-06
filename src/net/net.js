// Connections to a race host. Same interface whether the host is this phone,
// another phone on the Wi-Fi, or the desktop dev server:
//   conn.send(obj); conn.close(); conn.onmessage = (msg) => {}; conn.onclose = (reason) => {}
import { Capacitor } from '@capacitor/core';
import { LanRace } from 'capacitor-lan-race';
import { Room } from '../shared/room.js';

export const isNative = Capacitor.isNativePlatform();
export const GAME_PORT = 7777;

class Conn {
  constructor() { this.onmessage = null; this.onclose = null; }
  deliver(data) { let m; try { m = JSON.parse(data); } catch { return; } this.onmessage?.(m); }
}

/** Browser WebSocket (web build, desktop dev server). */
export class WebSocketConn extends Conn {
  open(url) {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;
      let opened = false;
      ws.onopen = () => { opened = true; resolve(this); };
      ws.onerror = () => { if (!opened) reject(new Error('Could not reach the host.')); };
      ws.onclose = () => { if (opened) this.onclose?.('Disconnected from the host.'); };
      ws.onmessage = (e) => this.deliver(e.data);
    });
  }
  send(obj) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(obj)); }
  close() { this.ws?.close(); }
}

/** App joining another phone, through the LanRace native plugin. */
export class NativeConn extends Conn {
  async open(host, port = GAME_PORT) {
    this.handles = [
      await LanRace.addListener('clientMessage', (e) => this.deliver(e.data)),
      await LanRace.addListener('clientClose', () => { this.cleanup(); this.onclose?.('The host ended the session.'); }),
    ];
    try {
      await LanRace.connect({ host, port });
    } catch (e) {
      this.cleanup();
      throw new Error('Could not reach that host. Check you are on the same Wi-Fi.');
    }
    return this;
  }
  send(obj) { LanRace.send({ data: JSON.stringify(obj) }); }
  close() { this.cleanup(); LanRace.disconnect(); }
  cleanup() { this.handles?.forEach((h) => h.remove()); this.handles = null; }
}

/**
 * Runs the race host (Room) on this device. With lan=true (app only) other phones can join
 * through the plugin; with lan=false it's a private practice race against bots.
 * The local player talks to the Room through an in-memory connection.
 */
export class HostSession {
  async start({ lan, serviceName }) {
    const local = new Conn();
    local.send = (obj) => queueMicrotask(() => this.room?.onMessage('local', JSON.stringify(obj)));
    local.close = () => this.stop();
    this.local = local;
    this.lan = lan;
    const toLocal = (data) => queueMicrotask(() => local.deliver(data));
    this.room = new Room({
      send: (id, data) => (id === 'local' ? toLocal(data) : LanRace.sendTo({ clientId: id, data })),
      broadcast: (data) => { toLocal(data); if (lan) LanRace.broadcast({ data }); },
    }, 'local');
    if (lan) {
      this.handles = [
        await LanRace.addListener('serverConnection', (e) => this.room.onConnect(e.clientId)),
        await LanRace.addListener('serverMessage', (e) => this.room.onMessage(e.clientId, e.data)),
        await LanRace.addListener('serverDisconnect', (e) => this.room.onDisconnect(e.clientId)),
      ];
      await LanRace.startServer({ port: GAME_PORT, serviceName });
      const { addresses } = await LanRace.getLocalAddresses();
      this.addresses = addresses;
    }
    this.room.onConnect('local');
    return local;
  }
  stop() {
    this.room?.close();
    this.room = null;
    this.handles?.forEach((h) => h.remove());
    this.handles = null;
    if (this.lan) LanRace.stopServer();
  }
}

/** Find hosts on the Wi-Fi (app only). Calls onChange(list) as hosts appear/disappear. */
export async function discoverHosts(onChange) {
  const hosts = new Map();
  const handles = [
    await LanRace.addListener('hostFound', (h) => { hosts.set(h.id, h); onChange([...hosts.values()]); }),
    await LanRace.addListener('hostLost', (h) => { hosts.delete(h.id); onChange([...hosts.values()]); }),
  ];
  await LanRace.startDiscovery();
  return () => { handles.forEach((h) => h.remove()); LanRace.stopDiscovery(); };
}
