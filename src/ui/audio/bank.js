// Makes the sounds ready to play. They are computed once, in a worker so menus and races never stutter,
// and kept as audio buffers. Without worker support they are computed here, one at a time between frames.
import { SR } from './synth.js';
import { makeAny } from './make.js';

export class Bank {
  constructor() { this.items = new Map(); this.waiting = new Map(); this.ctx = null; this.worker = null; }

  startWorker() {
    if (this.worker !== null) return;
    this.worker = false;
    try {
      this.worker = new Worker(new URL('./bank.worker.js', import.meta.url), { type: 'module' });
      this.worker.onmessage = ({ data }) => this.finish(data.key, data.sample);
      this.worker.onerror = () => { this.worker = false; const left = [...this.waiting.keys()]; this.makeHere(left); };
    } catch { this.worker = false; }
  }
  async makeHere(keys) {
    for (const k of keys) { if (!this.waiting.has(k)) continue; this.finish(k, makeAny(k)); await new Promise((r) => setTimeout(r, 0)); }
  }
  finish(key, sample) {
    const w = this.waiting.get(key);
    this.waiting.delete(key);
    if (sample) this.items.set(key, sample);
    w?.done();
  }

  /** Resolves when all these sounds are ready. Safe to call often, and before the browser allows sound. */
  load(keys) {
    const todo = [], waits = [];
    for (const key of keys) {
      if (this.items.has(key)) continue;
      let w = this.waiting.get(key);
      if (!w) { w = {}; w.promise = new Promise((r) => { w.done = r; }); this.waiting.set(key, w); todo.push(key); }
      waits.push(w.promise);
    }
    if (todo.length) { this.startWorker(); if (this.worker) this.worker.postMessage(todo); else this.makeHere(todo); }
    return Promise.all(waits);
  }
  has(keys) { return keys.every((k) => this.items.has(k)); }
  /** A ready sound as { audio: AudioBuffer, loop, f }, or null. */
  get(key) {
    const s = this.items.get(key);
    if (!s || !this.ctx) return null;
    if (!s.audio) {
      s.audio = this.ctx.createBuffer(s.ch.length, s.ch[0].length, SR);
      s.ch.forEach((c, i) => (s.audio.copyToChannel ? s.audio.copyToChannel(c, i) : s.audio.getChannelData(i).set(c)));
      s.ch = null;
    }
    return s;
  }
  /** Forget notes no listed song needs any more (drums, effects and loops stay). */
  prune(keep) { const k = new Set(keep); for (const key of this.items.keys()) if (key.startsWith('inst:') && !k.has(key)) this.items.delete(key); }
}
