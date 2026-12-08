import { readFileSync } from 'fs';
import { run } from './mysim.mjs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const out={};
for (const r of ['a-shelby-meadow','b-ribbit-meadow']) {
  const S=JSON.parse(readFileSync(`/home/user/DarwinCars/playtest/runs/${r}/session.json`,'utf8'));
  const res=run(S.cfg,S.log);
  // sanity: matches official replay?
  const off=simulate(S.cfg,S.log,{record:true});
  const lastT=res.ticks.at(-1), lastO=off.playerLog.at(-1);
  console.log('=====',r,'sanity final x',lastT.k.p1.x.toFixed(1),lastO.x,'ticks',res.ticks.length,off.playerLog.length);
  const R=res.R; const name=id=>{const k=R.karts.get(id);return `${k.name}(${k.character}/${k.kart} m${k.stats.mass.toFixed(2)})`};
  const mine=res.bumps.filter(b=>b.a==='p1'||b.b==='p1');
  // group consecutive contact ticks per opponent into episodes
  const eps=[];
  for(const b of mine){const o=b.a==='p1'?b.b:b.a;const last=eps.findLast(e=>e.o===o);if(last&&b.tick-last.end<=6){last.end=b.tick;last.n++;}else eps.push({o,start:b.tick,end:b.tick,n:1});}
  const T=t=>res.ticks[t-1];
  console.log('contact ticks with me',mine.length,'episodes',eps.length);
  for(const e of eps){
    const pre=T(e.start-1)||T(e.start), post=T(Math.min(res.ticks.length,e.end+30));
    // per-contact-tick speed multiplier and lateral push: compare state before vs after contact tick
    let dSpMe=0,dSpO=0;
    for(let t=e.start;t<=e.end;t++){ if(!res.bumps.find(b=>b.tick===t&&(b.a==='p1'||b.b==='p1')))continue; }
    console.log(`t=${(e.start/60).toFixed(2)}-${(e.end/60).toFixed(2)}s vs ${name(e.o)} contacts ${e.n}: me spd ${pre.k.p1.spd.toFixed(0)}->${T(e.end).k.p1.spd.toFixed(0)} (0.5s later ${post.k.p1.spd.toFixed(0)}), lat ${pre.k.p1.lat.toFixed(2)}->${T(e.end).k.p1.lat.toFixed(2)} | opp spd ${pre.k[e.o].spd.toFixed(0)}->${T(e.end).k[e.o].spd.toFixed(0)}, lat ${pre.k[e.o].lat.toFixed(2)}->${T(e.end).k[e.o].lat.toFixed(2)}; me steer ${pre.inp.steer}`);
  }
  out[r]=res;
}
// pace: compare p1 in A vs B tick by tick during first 6 s
const A=out['a-shelby-meadow'].ticks,B=out['b-ribbit-meadow'].ticks;
console.log('t  | A(shelby) spd prog lat | B(ribbit) spd prog lat | inputs A / B');
for(const t of [15,30,45,60,75,90,120,150,180,240,300,360]){const a=A[t-1],b=B[t-1];console.log((t/60).toFixed(2),'|',a.k.p1.spd.toFixed(0),a.k.p1.prog,a.k.p1.lat.toFixed(2),'|',b.k.p1.spd.toFixed(0),b.k.p1.prog,b.k.p1.lat.toFixed(2),'|',JSON.stringify(a.inp),JSON.stringify(b.inp));}
