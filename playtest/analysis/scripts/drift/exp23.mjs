import { TUNE, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { straight, kartAt, run } from './mini.mjs';
const T = straight(10, 1e5);
// claim 2: full counter-steer held with drift held
for (const who of [['shelby','zipper',100], ['rumble','comet',200], ['ribbit','zipper',100]]) {
  const L = run(kartAt(...who), [{ dur: 0.1, steer: 1, drift: true }, { dur: 3, steer: -1, drift: true }], T);
  const end = L.findIndex((r, i) => i > 0 && !r.dr && L[i-1].dr);
  console.log(`2. ${who.join('/')}: s=+1 0.1s then FULL counter s=-1 3s, drift held -> drifting at 3.1s: ${L[L.length-1].dr}, ended at tick ${end}, final charge ${L[L.length-1].dc.toFixed(2)}, speed min ${Math.min(...L.map(r=>r.spd)).toFixed(0)}`);
}
// claim 2/3: what speed-floor exits need: coast / brake times from top speed to 120*cls
for (const who of [['shelby','zipper',100], ['rumble','comet',200]]) {
  for (const mode of ['coast', 'brake']) {
    const L = run(kartAt(...who), [{ dur: 0.1, steer: 1, drift: true }, { dur: 3, steer: 0, drift: true, gas: false, brake: mode === 'brake' }], T);
    const end = L.findIndex((r, i) => i > 0 && !r.dr && L[i-1].dr);
    console.log(`   ${who.join('/')} ${mode} while drifting: drift ends after ${(end/60).toFixed(2)} s at speed ${L[end]?.spd.toFixed(0)} (floor ${120*kartAt(...who).stats.cls})`);
  }
}
// claim 3: time to blue/orange per steer (rel), per kart; cc independence
for (const who of [['rumble','comet',200], ['rumble','comet',100], ['shelby','zipper',100], ['ribbit','zipper',100]]) {
  const k0 = kartAt(...who);
  const out = [];
  for (const rel of [1, 0, -0.5, -1]) {
    const L = run(kartAt(...who), [{ ticks: 1, steer: 1, drift: true }, { dur: 2.5, steer: rel, drift: true }], T);
    const tb = L.findIndex(r => r.dc > TUNE.driftBlue) + 1, to = L.findIndex(r => r.dc > TUNE.driftOrange) + 1;
    out.push(`rel ${rel}: blue ${(tb/60).toFixed(2)}s orange ${(to/60).toFixed(2)}s`);
  }
  console.log(`3. ${who.join('/')} (driftRate ${k0.stats.driftRate.toFixed(2)}, top speed ${k0.stats.maxSpeed.toFixed(0)}): ${out.join(' | ')}`);
}
// charge after 0.85/0.90/0.95 s with G-like mixed steer
const L = run(kartAt('rumble','comet',200), [{ dur: 0.3, steer: 0.7, drift: true }, { dur: 0.3, steer: -0.2, drift: true }, { dur: 0.4, steer: -0.3, drift: true }], T);
console.log('3. G-like 0.7/-0.2/-0.3 drift: charge at 0.85s', L[50].dc.toFixed(3), ' 0.90s', L[53].dc.toFixed(3), ' 0.95s', L[56].dc.toFixed(3), ' 1.0s', L[59].dc.toFixed(3));
// offroad speed floor check: offroadMax vs 120*cls for every char/kart/cc
import { CHARACTERS, KARTS, CLASSES } from '/home/user/DarwinCars/src/shared/data.js';
let minMargin = Infinity, worst;
for (const c of CHARACTERS) for (const k of KARTS) for (const cl of CLASSES) { const s = kartAt(c.id, k.id, cl.id).stats; const m = s.offroadMax - 120 * s.cls; if (m < minMargin) { minMargin = m; worst = `${c.id}/${k.id}/${cl.id} offroadMax ${s.offroadMax.toFixed(1)} vs floor ${(120*s.cls).toFixed(1)}`; } }
console.log('offroadMax - drift floor, worst case:', worst);
