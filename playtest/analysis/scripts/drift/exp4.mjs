import { TUNE, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { straight, kartAt, run } from './mini.mjs';
const T = straight(10, 1e5);
const D = (r) => (r * 180 / Math.PI).toFixed(1);
const at = (L, s) => L[Math.round(s / TICK) - 1];
function cmp(label, segsFn, who = ['shelby','zipper',100]) {
  const a = run(kartAt(...who), segsFn(false), T), b = run(kartAt(...who), segsFn(true), T);
  const ts = [0.05, 0.1, 0.15, 0.25, 0.35, 0.5];
  console.log(`${label}\n   no drift: ` + ts.map(t => `${t}s:${D(at(a,t).a)}`).join(' ') + `\n   drift   : ` + ts.map(t => `${t}s:${D(at(b,t).a)}`).join(' ') + `  (driftT@0.25=${at(b,0.25).dT.toFixed(3)}, dr=${at(b,0.25).dr})`);
}
const k0 = kartAt('shelby','zipper',100); console.log('Shelby/Zipper 100cc stats: turnRate', k0.stats.turnRate.toFixed(3), 'driftTurnMul', k0.stats.driftTurnMul, 'maxSpeed', k0.stats.maxSpeed.toFixed(1), 'driftEase', TUNE.driftEase);
cmp('s=1 for 0.15s then s=0 (A t=76.7 style)', (d) => [{ dur: 0.15, steer: 1, drift: d }, { dur: 0.5, steer: 0, drift: d }]);
cmp('s=1 for 0.10s then s=0', (d) => [{ dur: 0.10, steer: 1, drift: d }, { dur: 0.5, steer: 0, drift: d }]);
cmp('s=1 for 0.15s then s=-1 (full counter)', (d) => [{ dur: 0.15, steer: 1, drift: d }, { dur: 0.5, steer: -1, drift: d }]);
cmp('s=0.5 held', (d) => [{ dur: 0.65, steer: 0.5, drift: d }]);
cmp('s=0.35 held', (d) => [{ dur: 0.65, steer: 0.35, drift: d }]);
cmp('s=1 held', (d) => [{ dur: 0.65, steer: 1, drift: d }]);
// effective steer the drift substitutes for s=0 and for s=0.35 once eased
for (const s of [1, 0.6, 0.35, 0, -0.5, -1]) { const rel = s; console.log(`  eased drift steer when stick=${s} (into-drift sign): ${(TUNE.driftBase + TUNE.driftRange * rel).toFixed(2)} x driftTurnMul ${k0.stats.driftTurnMul} = ${((TUNE.driftBase + TUNE.driftRange * rel) * k0.stats.driftTurnMul).toFixed(3)} of full-lock turn`); }
// sensitivity: driftEase 0.26 vs 0.5 vs 0.05 for the s=1 0.15 then 0 case
for (const e of [0.05, 0.26, 0.5]) { TUNE.driftEase = e; const b = run(kartAt('shelby','zipper',100), [{ dur: 0.15, steer: 1, drift: true }, { dur: 0.5, steer: 0, drift: true }], T); console.log(`  driftEase=${e}: heading@0.25s=${D(at(b,0.25).a)} @0.5s=${D(at(b,0.5).a)}`); }
TUNE.driftEase = 0.26;
