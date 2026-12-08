import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync('/home/user/DarwinCars/playtest/runs/c-bao-canyon/session.json'));
const sim = simulate(s.cfg, s.log, { record: true });
const { playerLog, events, me } = sim;
console.log('maxSpeed', me.stats.maxSpeed.toFixed(1), 'offroadMax', me.stats.offroadMax.toFixed(1), 'cls', me.stats.cls, 'accel', me.stats.accel);
for (const r of playerLog) if (r.t > 49.6 && r.t < 51.2 && Math.round(r.t*60)%2===0)
  console.log(r.t, 'spd', r.spd, 'boost', r.boost, 'dr', r.dr, 'dc', r.dc, 'lat', r.lat, 'off', r.off, 'mode', r.mode, 'st', r.st, 'gas', r.gas, 'dbtn', r.dbtn, 'hdg', r.hdg);
console.log(events.filter(e => e.t > 48.5 && e.t < 51.5 && e.id === me.id));
