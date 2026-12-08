import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const runs = ['a-shelby-meadow','b-ribbit-meadow','c-bao-canyon','d-mochi-frosty','e-clover-lagoon','f-pip-sky','g-rumble-neon'];
const D = 180/Math.PI;
const ad = (a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
const out = {};
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L = sim.playerLog, S = sim.me.stats, cls = S.cls;
  const r = { stats: { maxSpeed: +S.maxSpeed.toFixed(0), turnRate: +S.turnRate.toFixed(2), offroadMax: +S.offroadMax.toFixed(0), driftTurnMul: S.driftTurnMul, grip: sim.track.grip*S.gripMul } };
  // 1 full-lock yaw at >=95% top, road mode, not drifting
  let yl=[]; for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(Math.abs(q.st)===1&&!q.dr&&q.mode==='road'&&!q.off&&q.spd>0.95*S.maxSpeed&&q.spin===0) yl.push(Math.abs(ad(q.a,p.a))*60*D);}
  r.fullLockYawDegS = yl.length? +Math.max(...yl).toFixed(0):null;
  // 2 world-yaw after steer release (st->0), road, not drifting, 0.5s window: abs angle change vs hdg change
  let rel=[]; for (let i=1;i<L.length-30;i++){ if(L[i-1].st!==0&&L[i].st===0&&!L[i].dr&&L[i].mode!=='air'&&L[i].spin===0){ let ok=true; for(let j=i;j<i+30;j++) if(L[j].st!==0||L[j].mode==='air'||L[j].dr||L[j].spin>0) ok=false; if(!ok) continue; rel.push({t:L[i].t, worldYaw:+(ad(L[i+29].a,L[i].a)*D).toFixed(1), hdgChg:+((L[i+29].hdg-L[i].hdg)*D).toFixed(1)}); } }
  r.release = { n: rel.length, maxAbsWorldYaw: rel.length?Math.max(...rel.map(x=>Math.abs(x.worldYaw))):null, maxAbsHdgChg: rel.length?Math.max(...rel.map(x=>Math.abs(x.hdgChg))):null, hdgOver10: rel.filter(x=>Math.abs(x.hdgChg)>10).length };
  // velocity heading vs nose: slip after release, use x,y diffs
  // 3 drift rotation rates by rel steer bucket (after ease 0.26s), world yaw deg/s, on road
  const bk = {};
  let driftT=0; for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(q.dr&&p.dr){driftT+=1/60; if(driftT<0.3||q.mode!=='road') continue; const rv=Math.round(q.st*q.dd*10)/10; const rate=ad(q.a,p.a)*60*D*q.dd; (bk[rv]??=[]).push(rate);} else driftT=0;}
  r.driftYawByRel = Object.fromEntries(Object.entries(bk).sort((a,b)=>a[0]-b[0]).map(([k,v])=>[k,{n:v.length,mean:+(v.reduce((a,b)=>a+b,0)/v.length).toFixed(0)}]));
  // 4 drift presses: fresh press on ground
  let presses={started:0, failSmallSteer:0, failOther:0, small:[], other:[]};
  for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(q.dbtn&&!p.dbtn&&q.mode!=='air'&&!p.dr){ let st=false,maxS=0; for(let j=i;j<Math.min(L.length,i+18);j++){ if(!L[j].dbtn) break; maxS=Math.max(maxS,Math.abs(L[j].st)); if(L[j].dr){st=true;break;} } if(st) presses.started++; else if(maxS<=0.3){presses.failSmallSteer++; presses.small.push([q.t,maxS]);} else {presses.failOther++; presses.other.push([q.t,maxS,Math.round(q.spd),q.spin,q.off]);} }}
  // also: steer applied only after hop window (drift held, steer>0.3 later, no drift)
  r.driftPress = presses;
  // 5 drift ends while button held
  let ends=[]; for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(p.dr&&!q.dr&&q.dbtn) ends.push([q.t,Math.round(q.spd),q.mode,q.spin]);}
  let endsAway=[]; for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(p.dr&&!q.dr) endsAway.push({t:q.t, held:q.dbtn, stRel:+(p.st*p.dd).toFixed(2), dc:p.dc});}
  r.driftEndsWithButtonHeld = ends;
  r.driftEndsAtFullAway = endsAway.filter(e=>e.stRel<=-0.99);
  r.driftChargesAtEnd = endsAway.map(e=>e.dc);
  // 6 boost offroad
  let bo=0, maxLatB=0; for (const q of L){ if(q.off&&q.boost>0&&q.spd>S.offroadMax+5){bo++; maxLatB=Math.max(maxLatB,Math.abs(q.lat));}}
  r.boostOffroad = { seconds: +(bo/60).toFixed(2), maxLat: maxLatB };
  // offroad speed pinned
  let offSp=L.filter(q=>q.off&&q.boost===0&&q.gas&&q.spin===0).map(q=>q.spd); r.offroadSpeedMaxNoBoost = offSp.length?Math.max(...offSp):null;
  // 7 glide launches lat
  r.glides = sim.events.filter(e=>e.e==='glide'&&e.id==='p1').map(e=>{const q=L.find(x=>x.t>=e.t-0.02); return [e.t, q?q.lat:null, q?q.off:null];});
  // pre-launch: offroad within 0.1 s before glide
  r.glideLaunchLat = []; for (let i=1;i<L.length;i++) if(L[i].mode==='air'&&L[i-1].mode!=='air') r.glideLaunchLat.push([L[i].t, L[i-1].lat, L[i-1].off]);
  // 8 trick taps and events
  const evs = sim.events.filter(e=>e.id==='p1');
  r.trickEvents = evs.filter(e=>e.e && e.e.startsWith('trick')).map(e=>[e.t,e.e]);
  let taps=[]; for (let i=1;i<L.length;i++){const p=L[i-1],q=L[i]; if(q.dbtn&&!p.dbtn&&q.mode==='air') taps.push(q.t);} r.airTaps=taps;
  r.airHeldAtLaunch = []; for (let i=1;i<L.length;i++) if(L[i].mode==='air'&&L[i-1].mode!=='air') r.airHeldAtLaunch.push([L[i].t, L[i].dbtn]);
  r.eventKinds = [...new Set(sim.events.map(e=>e.e))];
  // 9 hits
  r.hits = evs.filter(e=>e.e==='hit').map(e=>{const q=L.find(x=>x.t>=e.t-0.02); return {t:e.t,kind:e.kind,spd:q&&q.spd};});
  r.done = sim.done; r.raceEnd = +(L[L.length-1].t).toFixed(2);
  r.finishEvents = sim.events.filter(e=>e.e==='finish').map(e=>e.t);
  out[run]=r;
}
fs.writeFileSync('/tmp/claude-0/s/478640748605/scratchpad/wf/triage/out.json', JSON.stringify(out,null,1));
for (const [k,v] of Object.entries(out)) console.log(k, JSON.stringify(v));
