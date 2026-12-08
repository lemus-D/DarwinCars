import { TR, driftBend, applySet } from './lab.mjs';
import { asymModel, COMBOS } from './sets.mjs';
const AN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
const combo = COMBOS[process.argv[2] || 'shelby/zipper 100'];
const rows = [];
for (const base of [0.3, 0.35, 0.4, 0.45, 0.5]) for (const floor of [0.05, 0.1, 0.15, 0.2]) for (const grip of [3.4, 4.0, 4.5]) {
  applySet({ tune: { driftBase: base, driftRangeIn: 0.55, driftRangeOut: base - floor, driftGrip: grip, driftChargeRate: 0.9, driftChargeRel: 0 }, model: asymModel });
  let an = 0, key = 0, neu = 0, n = 0, nOff = 0, lagBail = 0, lagOff = 0, nOver = 0;
  for (const T of TR) for (const b of T.bends) {
    const ok = AN.map((c) => { const r = driftBend(T, b, combo, 'const', { c }); return r && !r.off && r.maxOutside < 0.9 && r.dur > 0.5; });
    n++; if (ok.some(Boolean)) an++; if (ok[0] || ok[4] || ok[8]) key++; if (ok[4]) neu++;
    const nv = driftBend(T, b, combo, 'naive', { holdT: 1.0 }); if (nv.off) nOff++; nOver += nv.over;
    const lg = driftBend(T, b, combo, 'skill', { every: 9, delay: 9 }); if (lg.bail) lagBail++; if (lg.off) lagOff++;
  }
  rows.push({ base, floor, grip, an, key, neu, nOff: Math.round(100 * nOff / n), nOver: Math.round(nOver / n), lagBail: Math.round(100 * lagBail / n), lagOff });
}
console.log('base floor grip | analogHold keyHold neutralHold /56 | naive1s off% over | lag-skill bail% off');
for (const r of rows) console.log(`${r.base} ${r.floor} ${r.grip} | ${r.an} ${r.key} ${r.neu} | ${r.nOff} ${r.nOver} | ${r.lagBail} ${r.lagOff}`);
