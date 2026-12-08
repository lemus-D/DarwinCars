import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
for (const run of ['c-bao-canyon','g-rumble-neon','b-ribbit-meadow','e-clover-lagoon']) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L=sim.playerLog;
  const taps=[]; for(let i=1;i<L.length;i++) if(L[i].ibtn&&!L[i-1].ibtn) taps.push(`${L[i].t}:${L[i].item}->${(L[i+5]||{}).item} dr${L[i].dr} st${L[i].st}`);
  console.log(run,'taps',taps.join(' | '));
  console.log(' hits', JSON.stringify(sim.events.filter(e=>e.e==='hit'&&e.id==='p1')));
  console.log(' myoil', JSON.stringify(sim.events.filter(e=>e.id==='p1'&&['oil','drop'].includes(e.e))));
}
