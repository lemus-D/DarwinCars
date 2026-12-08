import { readFileSync } from 'fs';
import { run } from './mysim.mjs';
import { makeKart, stepKart, TICK, kartStats } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
const S=JSON.parse(readFileSync(`/home/user/DarwinCars/playtest/runs/g-rumble-neon/session.json`,'utf8'));
const res=run(S.cfg,S.log);const T=t=>res.ticks[t-1];const R=res.R;
const nm=id=>{const k=R.karts.get(id);return `${k.name}(${k.character}/${k.kart} m${k.stats.mass.toFixed(2)})`};
console.log('p1',nm('p1'));
const mine=res.bumps.filter(b=>b.a==='p1'||b.b==='p1');
for(const b of mine){const o=b.a==='p1'?b.b:b.a;const p=T(b.tick-1),c=T(b.tick);
 console.log(`tick ${b.tick} (${(b.tick/60).toFixed(2)}s) vs ${nm(o)}: me spd ${p.k.p1.spd.toFixed(0)}->${c.k.p1.spd.toFixed(0)} lat ${(p.k.p1.lat*115).toFixed(1)}->${(c.k.p1.lat*115).toFixed(1)}u | opp spd ${p.k[o].spd.toFixed(0)}->${c.k[o].spd.toFixed(0)} lat ${(p.k[o].lat*115).toFixed(1)}->${(c.k[o].lat*115).toFixed(1)}u steer ${c.inp.steer}`);}
// solo standing start on meadow straight, distance covered after t
const track=buildTrack(TRACKS.find(t=>t.id==='meadow'));
for(const [ch,k] of [['ribbit','zipper'],['shelby','zipper'],['rumble','zipper'],['ribbit','tubby'],['rumble','tubby']]){
 const p=track.pts[1284],a=track.tangents[1284];const K=makeKart({id:'x',character:ch,kart:k,cc:100,x:p[0],y:p[1],angle:a,idx:1284});
 let d=0,res2=[];for(let t=1;t<=180;t++){const x=K.x,y=K.y;stepKart(K,{steer:0,gas:true},TICK,track);d+=Math.hypot(K.x-x,K.y-y);if([30,60,90,120,180].includes(t))res2.push(`${t/60}s:${d.toFixed(0)}u`);}
 console.log(ch,k,'max',K.stats.maxSpeed.toFixed(1),'t_top',(K.stats.maxSpeed/K.stats.accel).toFixed(2),res2.join(' '));}
console.log('meadow lap length',track.length,'u; at 350 u/s ->',(track.length/350).toFixed(1),'s; 6 u/s top-speed edge ->',(track.length/348-track.length/354).toFixed(2),'s/lap at full speed');
