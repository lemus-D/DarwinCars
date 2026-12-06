// Tiny WebSocket wrapper with event handlers by message type.
export class Net {
  constructor() {
    this.handlers = {};
    this.ws = null;
  }
  connect() {
    return new Promise((resolve, reject) => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      this.ws = ws;
      ws.onopen = () => resolve();
      ws.onerror = () => reject(new Error('Could not reach the game server.'));
      ws.onclose = () => this.emit('disconnected', {});
      ws.onmessage = (e) => {
        let m; try { m = JSON.parse(e.data); } catch { return; }
        this.emit(m.t, m);
      };
    });
  }
  on(type, fn) { this.handlers[type] = fn; }
  emit(type, m) { this.handlers[type]?.(m); }
  send(msg) { if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(msg)); }
}
