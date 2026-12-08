import fs from 'node:fs';
import { simulate, observe } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const [run, t0, t1] = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
const full = simulate(s.cfg, s.log, { record: false });
// session steps: group log entries? replay incrementally per log entry and print observation when segment end in window
let acc = 0; const ends = [];
for (let i = 0; i < s.log.length; i++) { const st = full.segStarts[i]; if (st >= +t0 && st <= +t1) ends.push(i); }
for (const i of ends) {
  const sim = simulate(s.cfg, s.log.slice(0, i + 1), { record: true });
  console.log(`--- after log[${i}] ${JSON.stringify(s.log[i])} (start ${full.segStarts[i].toFixed(2)})`);
  console.log(observe(sim, full.segStarts[i]));
}
