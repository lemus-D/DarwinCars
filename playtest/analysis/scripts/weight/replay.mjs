import { readFileSync } from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
for (const run of ['a-shelby-meadow','b-ribbit-meadow']) {
 const S=JSON.parse(readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`,'utf8'));
 const sim=simulate(S.cfg,S.log,{record:true});
 const {R,me,playerLog:L,events:E}=sim;
 console.log('=====',run,'stats',JSON.stringify({mass:me.stats.mass,max:+me.stats.maxSpeed.toFixed(1),acc:me.stats.accel,turn:+me.stats.turnRate.toFixed(3)}));
 console.log('field:',[...R.karts.values()].map(k=>`${k.id}:${k.name}/${k.character}/${k.kart} m${k.stats.mass.toFixed(2)} place${k.place} fin${k.finishTime?.toFixed?.(2)}`).join(' | '));
 console.log('done',sim.done,'me finished',me.finished,'place',me.place,'time',me.finishTime);
 // bumps involving me
 const mb=E.filter(e=>e.e==='bump'&&(e.a==='p1'||e.b==='p1'));
 console.log('bump events w/ me (snap-batched):',mb.length, 'total bumps',E.filter(e=>e.e==='bump').length);
 // per-tick: detect contact via frames? use playerLog; find bumps by recomputing distance to other karts from frames(20Hz). Instead print bump times
 const times=[...new Set(mb.map(e=>e.t))];
 console.log('bump times', times.join(','));
 // time to reach 95% of max from start
 const t95=L.find(r=>r.spd>=0.95*me.stats.maxSpeed);const tmax=L.find(r=>r.spd>=me.stats.maxSpeed-0.5);
 console.log('first reach 95% max at',t95?.t,'max at',tmax?.t, 'gas from t0?', L.slice(0,5).map(r=>r.gas).join(''));
 // lap split times
 let lap=1;for(const r of L){if(r.lap>lap){console.log('lap',lap,'ends at',r.t);lap=r.lap;}}
 const off=L.filter(r=>r.off).length/60;console.log('offroad s',off.toFixed(1),'spin s',(L.filter(r=>r.spin>0).length/60).toFixed(1),'total s',L.length/60);
}
