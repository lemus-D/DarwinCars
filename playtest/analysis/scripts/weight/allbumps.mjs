import { readFileSync } from 'fs';
import { run } from './mysim.mjs';
import { makeKart, stepKart, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
for (const r of ['a-shelby-meadow','b-ribbit-meadow','g-rumble-neon']) {
  const S=JSON.parse(readFileSync(`/home/user/DarwinCars/playtest/runs/${r}/session.json`,'utf8'));
  const res=run(S.cfg,S.log); const T=t=>res.ticks[t-1];
  const eps=[];
  for(const b of res.bumps){const key=[b.a,b.b].sort().join('-');const last=eps.findLast(e=>e.key===key);if(last&&b.tick-last.end<=6){last.end=b.tick;last.n++;}else eps.push({key,a:b.a,b:b.b,start:b.tick,end:b.tick,n:1});}
  let rows=[];
  for(const e of eps){ if(e.start<2)continue; const pre=T(e.start-1),en=T(e.end);
    for(const id of [e.a,e.b]){const o=id===e.a?e.b:e.a;
      const dsp=pre.k[id].spd-en.k[id].spd, dl=(en.k[id].lat-pre.k[id].lat)*res.track.half;
      // accel for this kart
      const k=res.R.karts.get(id); const acc=k.stats.accel;
      rows.push({id,m:pre.k[id].mass,om:pre.k[o].mass,n:e.n,dsp,dl,lostU:Math.max(0,dsp)**2/(2*acc),spin:en.k[id].spin>0});}}
  const light=rows.filter(x=>x.m<x.om), heavy=rows.filter(x=>x.m>x.om);
  const avg=(a,f)=>a.length?(a.reduce((s,x)=>s+f(x),0)/a.length):NaN;
  const mx=(a,f)=>Math.max(...a.map(f));
  console.log(`== ${r}: ${eps.length} bump episodes (${res.bumps.length} contact ticks), all karts`);
  for(const [nm,a] of [['lighter side',light],['heavier side',heavy]]) console.log(`  ${nm}: n=${a.length} mean speed loss ${avg(a,x=>x.dsp).toFixed(1)} u/s (max ${mx(a,x=>x.dsp).toFixed(0)}), mean |lateral shift| ${avg(a,x=>Math.abs(x.dl)).toFixed(1)}u (max ${mx(a,x=>Math.abs(x.dl)).toFixed(0)}u, half-width ${res.track.half}), mean est. distance lost ${avg(a,x=>x.lostU).toFixed(2)}u (max ${mx(a,x=>x.lostU).toFixed(1)}u)`);
  const p1=rows.filter(x=>x.id==='p1');
  console.log(`  p1: n=${p1.length} total est distance lost to bumps ${p1.reduce((s,x)=>s+x.lostU,0).toFixed(1)}u; max lat shift ${p1.length?mx(p1,x=>Math.abs(x.dl)).toFixed(0):0}u`);
}
