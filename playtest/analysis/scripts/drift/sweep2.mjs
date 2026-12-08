import { TR, driftBend, applySet } from './lab.mjs';
import { COMBOS } from './sets.mjs';
const AN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const combo = COMBOS[process.argv[2] || 'shelby/zipper 100'];
const grips = (process.argv[3] || '4.0').split(',').map(Number);
console.log('base range grip floor/into | analogHold keyHold neutralHold /56 | naive1s off% | lag9 off% | lag12 off% | lag9 init-neutral off%');
for (const base of [0.35, 0.4, 0.45, 0.5]) for (const range of [0.3, 0.34, 0.38, 0.42]) for (const grip of grips) {
  applySet({ tune: { driftBase: base, driftRange: range, driftGrip: grip, driftChargeRate: 0.85 } });
  let an = 0, key = 0, neu = 0, n = 0, nOff = 0, l9 = 0, l12 = 0, l9n = 0;
  for (const T of TR) for (const b of T.bends) {
    const ok = AN.map((c) => { const r = driftBend(T, b, combo, 'const', { c }); return r && !r.off && r.maxOutside < 0.9 && r.dur > 0.5; });
    n++; if (ok.some(Boolean)) an++; if (ok[0] || ok[4] || ok[8]) key++; if (ok[4]) neu++;
    if (driftBend(T, b, combo, 'naive', { holdT: 1.0 }).off) nOff++;
    if (driftBend(T, b, combo, 'skill', { every: 9, delay: 9, bailMode: 'now' }).off) l9++;
    if (driftBend(T, b, combo, 'skill', { every: 12, delay: 12, bailMode: 'now' }).off) l12++;
    if (driftBend(T, b, combo, 'skill', { every: 9, delay: 9, bailMode: 'now', init: 0 }).off) l9n++;
  }
  const p = (v) => Math.round(100 * v / n);
  console.log(`${base} ${range} ${grip} ${(base - range).toFixed(2)}/${(base + range).toFixed(2)} | ${an} ${key} ${neu} | ${p(nOff)} | ${p(l9)} | ${p(l12)} | ${p(l9n)}`);
}
