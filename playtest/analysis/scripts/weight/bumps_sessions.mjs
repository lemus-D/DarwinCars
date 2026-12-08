import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const runs = fs.readdirSync('/home/user/DarwinCars/playtest/runs').filter((r) => fs.existsSync('/home/user/DarwinCars/playtest/runs/' + r + '/session.json'));
for (const r of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${r}/session.json`, 'utf8'));
  const cfg = s.config || s.cfg, log = s.log || s.inputs;
  const sim = simulate(cfg, log, { record: true });
  const b = sim.events.filter((e) => e.e === 'bump');
  const mine = b.filter((e) => e.a === 'p1' || e.b === 'p1');
  // collapse consecutive-tick contacts of the same pair into one "bump"
  const collapse = (l) => { const out = []; const lastT = {}; for (const e of l) { const key = [e.a, e.b].sort().join(); if (lastT[key] === undefined || e.t - lastT[key] > 0.3) out.push(e); lastT[key] = e.t; } return out; };
  const cm = collapse(mine), ca = collapse(b);
  const dur = sim.playerLog.at(-1).t;
  console.log(r.padEnd(16), cfg.cc + 'cc', 'dur', dur.toFixed(0) + 's', 'player bumps', cm.length, 'after t>10s', cm.filter((e) => e.t > 10).length, '| all-kart bumps', ca.length, 'after t>10s', ca.filter((e) => e.t > 10).length, 'times', cm.map((e) => e.t).join(','));
}
