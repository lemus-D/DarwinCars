// One door to every computed sound: 'inst:brass:60', 'drum:clap', 'fx:boost:0' (variant), 'loop:engine'.
import { makeSample } from './synth.js';
import { FX } from './fx.js';
import { VOICES } from './voices.js';
import { LOOPS } from './loops.js';

export function makeAny(key) {
  const [kind, name, v] = key.split(':');
  const s = kind === 'fx' ? (FX[name] || VOICES[name]).make(+v || 0) : kind === 'loop' ? LOOPS[name]() : makeSample(key);
  // views into a bigger buffer can't be handed over from a worker one by one
  s.ch = s.ch.map((c) => (c.byteLength === c.buffer.byteLength ? c : c.slice()));
  return s;
}
