import { makeAny } from './make.js';
self.onmessage = ({ data }) => {
  for (const key of data) {
    let sample = null;
    try { sample = makeAny(key); } catch (e) { console.error(key, e); }
    self.postMessage({ key, sample }, sample ? sample.ch.map((c) => c.buffer) : []);
  }
};
