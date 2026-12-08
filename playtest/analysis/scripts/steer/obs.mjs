import { simulate, observe } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const [run, ...ts] = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
for (const tt of ts.map(Number)) {
  let t = 0, i = 0; while (i < s.log.length && t + 1e-9 < tt) { t += Math.max(1, Math.round(s.log[i].dur * 60)) / 60; i++; }
  // replay up to segment i, observe with stepStart = start of the last segment group the tester sent (approx: last 1 s)
  const sim = simulate(s.cfg, s.log.slice(0, i), { record: true });
  console.log(`---- ${run} after ${i} segs (t=${t.toFixed(2)}), next segs:`, JSON.stringify(s.log.slice(i, i + 4).map(g => [g.dur, g.steer])));
  console.log(observe(sim, t - 1.0));
}
