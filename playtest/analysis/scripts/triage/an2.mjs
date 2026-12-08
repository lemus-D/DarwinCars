import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const runs = ['a-shelby-meadow','b-ribbit-meadow','c-bao-canyon','d-mochi-frosty','e-clover-lagoon','f-pip-sky','g-rumble-neon'];
const D=180/Math.PI, ad=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L = sim.playerLog, S=sim.me.stats, T=sim.track;
  // landings
  const land=[]; let tapIn=false, launch=0;
  for (let i=1;i<L.length;i++){ const p=L[i-1],q=L[i];
    if(q.mode==='air'&&p.mode!=='air'){tapIn=false;launch=q.t;}
    if(q.mode==='air'&&q.dbtn&&!p.dbtn) tapIn=true;
    if(p.mode==='air'&&q.mode!=='air') land.push([+launch.toFixed(2), q.t, tapIn, q.boost]); }
  // held-not-fresh drift attempts: drift held continuously from previous segment, |st|>0.3, not drifting, road, speed>160cls
  let stale=[]; for (let i=1;i<L.length;i++){const q=L[i],p=L[i-1]; if(q.dbtn&&p.dbtn&&!q.dr&&Math.abs(q.st)>0.3&&Math.abs(p.st)<=0.3&&q.mode!=='air') stale.push([q.t,q.st]);}
  // nonzero world yaw with st=0 on ground
  let wy=[]; for (let i=1;i<L.length;i++){const q=L[i],p=L[i-1]; if(q.st===0&&!q.dr&&q.mode!=='air'&&Math.abs(ad(q.a,p.a))>1e-4) wy.push(q.t);}
  // road curvature (deg/s at top speed), fraction of track samples by band
  const N=T.N, sp=14, v=S.maxSpeed; let bands={lt10:0,'10-46':0,'46-100':0,gt100:0};
  for (let i=0;i<N;i++){ const r=Math.abs(ad(T.tangents[(i+3)%N],T.tangents[i]))/(3*sp)*v*D; if(r<10)bands.lt10++; else if(r<46)bands['10-46']++; else if(r<100)bands['46-100']++; else bands.gt100++; }
  for (const k in bands) bands[k]=+(bands[k]/N).toFixed(2);
  // slip: angle between velocity and nose at release events max
  let slip=0; for (const q of L) {}
  console.log(run, JSON.stringify({landings:land, staleDriftHeld:stale.slice(0,8), staleN:stale.length, yawNoSteerTicks:wy.length, yawNoSteerFirst:wy.slice(0,5), roadTurnAtTop:bands}));
}
