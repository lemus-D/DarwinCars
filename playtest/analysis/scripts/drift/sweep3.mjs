import { TR, driftBend, applySet } from './lab.mjs';
import { asymModel, COMBOS } from './sets.mjs';
const AN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const combo = COMBOS[process.argv[2] || 'shelby/zipper 100'];
console.log('base floor into grip | analogHold keyHold neutralHold /56 | naive1s off% | lag9 off% | lag12 off% | lag6 off%');
for (const base of [0.33, 0.36, 0.4]) for (const floor of [0.0, 0.04, 0.08]) for (const into of [0.85, 0.95]) for (const grip of [3.4, 4.0]) {
  applySet({ tune: { driftBase: base, driftRangeIn: into - base, driftRangeOut: base - floor, driftGrip: grip, driftChargeRate: 0.85, driftChargeRel: 0 }, model: asymModel });
  let an = 0, key = 0, neu = 0, n = 0, nOff = 0, l9 = 0, l12 = 0, l6 = 0;
  for (const T of TR) for (const b of T.bends) {
    const ok = AN.map((c) => { const r = driftBend(T, b, combo, 'const', { c }); return r && !r.off && r.maxOutside < 0.9 && r.dur > 0.5; });
    n++; if (ok.some(Boolean)) an++; if (ok[0] || ok[4] || ok[8]) key++; if (ok[4]) neu++;
    if (driftBend(T, b, combo, 'naive', { holdT: 1.0 }).off) nOff++;
    if (driftBend(T, b, combo, 'skill', { every: 9, delay: 9, bailMode: 'now' }).off) l9++;
    if (driftBend(T, b, combo, 'skill', { every: 12, delay: 12, bailMode: 'now' }).off) l12++;
    if (driftBend(T, b, combo, 'skill', { every: 6, delay: 6, bailMode: 'now' }).off) l6++;
  }
  const p = (v) => Math.round(100 * v / n);
  console.log(`${base} ${floor} ${into} ${grip} | ${an} ${key} ${neu} | ${p(nOff)} | ${p(l9)} | ${p(l12)} | ${p(l6)}`);
}
