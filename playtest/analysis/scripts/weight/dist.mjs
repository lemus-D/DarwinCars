import { readFileSync } from 'fs';
import { run } from './mysim.mjs';
const r={};
for (const n of ['a-shelby-meadow','b-ribbit-meadow']){const S=JSON.parse(readFileSync(`/home/user/DarwinCars/playtest/runs/${n}/session.json`,'utf8'));const res=run(S.cfg,S.log);
 let d=0,out=[];for(let i=1;i<res.ticks.length;i++){const p=res.ticks[i-1].k.p1,c=res.ticks[i].k.p1;d+=Math.hypot(c.x-p.x,c.y-p.y);if([29,59,89].includes(i))out.push(`${((i+1)/60).toFixed(1)}s:${d.toFixed(1)}u`);}
 // Zoomer's state also
 const z=[...res.R.karts.values()].find(k=>k.name==='Zoomer').id;
 console.log(n,out.join(' '),'| Zoomer prog@1.5s',res.ticks[89].k[z].prog,'spd',res.ticks[89].k[z].spd.toFixed(0));}
