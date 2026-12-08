import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync('/home/user/DarwinCars/playtest/runs/c-bao-canyon/session.json'));
const base = simulate(s.cfg, s.log, { record: true });
const i = base.segStarts.findIndex((t, k) => t <= 50.36 && (base.segStarts[k+1] ?? 1e9) > 50.36);
console.log('segment', i, 'start', base.segStarts[i], s.log[i]);
const log2 = s.log.map((g, k) => k === i ? { ...g, drift: false, steer: 0 } : g);
const alt = simulate(s.cfg, log2, { record: true });
const A = base.playerLog, B = alt.playerLog;
for (let k = 0; k < A.length; k++) if (A[k].t >= 50.3 && A[k].t <= 50.95 && k % 4 === 0)
  console.log(A[k].t, 'drift-replay spd', A[k].spd, 'boost', A[k].boost, 'dr', A[k].dr, '| no-drift spd', B[k].spd, 'boost', B[k].boost, 'dr', B[k].dr);
// bump around 50.13
console.log(base.events.filter(e => e.t > 50.0 && e.t < 50.25));
