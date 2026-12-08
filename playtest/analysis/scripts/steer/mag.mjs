import { simulate, angDiff } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
for (const run of ['c-bao-canyon', 'g-rumble-neon']) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const mags = sim.events.filter(e => e.e === 'magnet' && e.id === 'p1').map(e => e.t);
  const changed = sim.playerLog.filter((r, i) => i && r.st === 0 && !r.dr && r.mode !== 'air' && Math.abs(angDiff(r.a, sim.playerLog[i - 1].a)) > 1e-6).map(r => r.t);
  console.log(run, 'magnet used at', mags, 'steer0 road ticks with angle change: first', changed[0], 'last', changed.at(-1), 'count', changed.length);
}
