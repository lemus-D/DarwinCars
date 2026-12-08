import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/c-bao-canyon/session.json`));
const sim = simulate(s.cfg, s.log, { record: true });
console.log(JSON.stringify(sim.events.filter(e=>e.id==='p1'&&e.t>72.5&&e.t<76.5)));
const L=sim.playerLog; console.log(L.filter(r=>r.t>73.1&&r.t<73.6).filter((r,i)=>i%3==0).map(r=>`${r.t} ib${r.ibtn} b${r.boost} spin${r.spin} it${r.item}`).join(' | '));
