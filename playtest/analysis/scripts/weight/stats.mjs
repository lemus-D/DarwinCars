import { kartStats, TUNE, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { CHARACTERS, KARTS } from '/home/user/DarwinCars/src/shared/data.js';
const rows=[];
for (const cc of [50,100,150,200]) for (const k of KARTS) for (const c of CHARACTERS) {
  const s=kartStats(c.id,k.id,cc);
  // time to top speed from 0 with gas, constant accel
  const t=s.maxSpeed/s.accel;
  rows.push({cc,kart:k.id,ch:c.id,w:s.weight,mass:s.mass,max:s.maxSpeed,acc:s.accel,t,turn:s.turnRate,off:s.offroadMax});
}
const r100=rows.filter(r=>r.cc===100);
console.log('100cc table per kart: lightest(ribbit) vs heaviest(rumble), shelby');
for (const k of KARTS){ const g=id=>r100.find(r=>r.kart===k.id&&r.ch===id);
  const L=g('ribbit'),H=g('rumble'),S=g('shelby');
  console.log(k.id.padEnd(7), 'ribbit', L.max.toFixed(1),L.acc.toFixed(1),L.t.toFixed(2)+'s m'+L.mass.toFixed(2),'| shelby',S.max.toFixed(1),S.acc.toFixed(1),S.t.toFixed(2)+'s m'+S.mass.toFixed(2),'| rumble',H.max.toFixed(1),H.acc.toFixed(1),H.t.toFixed(2)+'s m'+H.mass.toFixed(2),
   '| dMax%',((H.max/L.max-1)*100).toFixed(1),'dAcc%',((L.acc/H.acc-1)*100).toFixed(1),'dTurn%',((L.turn/H.turn-1)*100).toFixed(1), 'off',L.off.toFixed(0),H.off.toFixed(0));
}
for (const cc of [50,100,150,200]){const rr=rows.filter(r=>r.cc===cc);
 const mn=(f)=>Math.min(...rr.map(f)),mx=(f)=>Math.max(...rr.map(f));
 console.log(cc,'cc: max',mn(r=>r.max).toFixed(0),'-',mx(r=>r.max).toFixed(0),' accel',mn(r=>r.acc).toFixed(0),'-',mx(r=>r.acc).toFixed(0),' t0->top',mn(r=>r.t).toFixed(2),'-',mx(r=>r.t).toFixed(2),'s mass',mn(r=>r.mass).toFixed(2),'-',mx(r=>r.mass).toFixed(2));}
// partial derivative contributions over full racer range (1.0..4.8 => w changes by 1.9 at fixed kart)
console.log('racer weight 1.0->4.8 changes w by 1.9: maxSpeed +',(3.5*1.9).toFixed(2),'u/s (',(3.5*1.9/360*100).toFixed(1),'% of 360), accel -',(20*1.9).toFixed(0),'(',(20*1.9/300*100).toFixed(1),'% of 300), mass +',(0.4*1.9).toFixed(2));
console.log('kart speed stat 1 point = 5 u/s; accel stat 1 pt = 45; full kart speed range 2..5 =',15,'u/s');
