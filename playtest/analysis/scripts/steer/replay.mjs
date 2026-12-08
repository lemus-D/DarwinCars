import { simulate, angDiff } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const [run, t0, t1, every='6'] = process.argv.slice(2);
const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
const sim = simulate(s.cfg, s.log, { record: true });
const pl = sim.playerLog, tr = sim.track;
const D = (r) => (r * 180 / Math.PI);
let prev = null;
console.log('t      st  spd   lat    a(deg)  dA/tick*60  tan(deg) hdg  velDir-a  mode off dr  evs');
const evs = sim.events.filter(e => e.id === 'p1' || e.a === 'p1' || e.b === 'p1');
for (let i = 1; i < pl.length; i++) {
  const r = pl[i], p = pl[i-1];
  if (r.t < +t0 || r.t > +t1) continue;
  if ((i % +every) && r.st === p.st) continue;
  const vdir = Math.atan2(r.y - p.y, r.x - p.x);
  const e = evs.filter(e => Math.abs(e.t - r.t) < 0.06).map(e => e.e).join(',');
  console.log(`${r.t.toFixed(2)} ${String(r.st).padStart(4)} ${r.spd.toFixed(0).padStart(4)} ${r.lat.toFixed(2).padStart(6)} ${D(r.a).toFixed(1).padStart(8)} ${(D(angDiff(r.a,p.a))*60).toFixed(1).padStart(8)} ${D(tr.tangents[r.idx]).toFixed(1).padStart(8)} ${D(r.hdg).toFixed(1).padStart(6)} ${D(angDiff(vdir, r.a)).toFixed(1).padStart(7)}  ${r.mode} ${r.off} ${r.dr} ${r.boost>0?'B':''}${r.spin>0?'S':''} ${e}`);
}
