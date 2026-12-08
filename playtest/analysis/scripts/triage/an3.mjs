import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const D=180/Math.PI;
for (const [run,ts] of [['a-shelby-meadow',[13.767,42.767]],['g-rumble-neon',[14.3,21.017,51.317,68.2]],['c-bao-canyon',[21.1,50.4]],['b-ribbit-meadow',[28.9]],['f-pip-sky',[58.5,62.1]]]) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L=sim.playerLog;
  for (const t of ts){ const rows=L.filter(r=>r.t>=t-0.35&&r.t<=t+0.6).filter((r,i)=>i%5==0);
    console.log(run,t, rows.map(r=>`${r.t}:st${r.st} d${r.dbtn} dr${r.dr} dc${r.dc} spd${Math.round(r.spd)} lat${r.lat} hdg${Math.round(r.hdg*D)} a${Math.round(r.a*D)} b${r.boost} off${r.off} it${r.item}`).join(' | '));
    console.log('  events', sim.events.filter(e=>e.id==='p1'&&Math.abs(e.t-t)<0.8).map(e=>e.t+':'+e.e).join(','));
  }
}
