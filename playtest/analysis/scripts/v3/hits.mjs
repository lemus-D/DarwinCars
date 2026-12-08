import fs from 'node:fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import { TICK } from '/home/user/DarwinCars/src/shared/physics.js';
const runs = process.argv.slice(2);
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const { events, playerLog, track, R } = sim;
  console.log(`=== ${run} cc=${s.cfg.cc} half=${track.half} done=${sim.done} log ticks=${playerLog.length}`);
  // own oil drops
  const myHits = events.filter((e) => e.id === 'p1' && (e.e === 'hit' || e.e === 'block' || e.e === 'rush'));
  for (const e of events.filter(e=>e.e==='hit' && e.id==='p1')) {
    // find tick
    const i = playerLog.findIndex((r) => r.t >= e.t - 0.005);
    const r = playerLog[i] || playerLog[playerLog.length-1];
    // find exact hit tick: spin jumps to ~1.1
    let j = i - 10; while (j < playerLog.length-1 && !(playerLog[j].spin > 1.0 && (j===0 || playerLog[j-1].spin < 0.01))) j++;
    const h = playerLog[j], pre = playerLog[j-1];
    const d = Math.hypot(h.x - e.x, h.y - e.y);
    // oil lateral relative to road at kart idx
    const ta = track.tangents[h.idx], p = track.pts[h.idx];
    const olat = (-(e.x - p[0]) * Math.sin(ta) + (e.y - p[1]) * Math.cos(ta)) / track.half;
    // time lost: find when speed recovers to pre-hit speed, and compare progress to counterfactual
    let k = j; while (k < playerLog.length-1 && playerLog[k].spd < 0.95*pre.spd) k++;
    const min = Math.min(...playerLog.slice(j, j+90).map(q=>q.spd));
    const tmin = playerLog.slice(j, j+90).find(q=>q.spd===min).t;
    console.log(`hit ${e.kind} t=${h.t} kart lat=${h.lat} oil lat=${olat.toFixed(3)} centerDist=${d.toFixed(1)} preSpd=${pre.spd} boost=${pre.boost} postSpd=${h.spd} minSpd=${min}@${tmin} spinEnd=${playerLog.slice(j).find(q=>q.spin===0)?.t} back to 95% preSpd at ${playerLog[k].t} input st=${pre.st} gas=${pre.gas} z=${pre.z}`);
    // log of lat around last 1s
    const seg = playerLog.slice(Math.max(0,j-60), j+1).filter((_,q)=>q%10===0).map(q=>`${q.t}:lat${q.lat},st${q.st},spd${q.spd}`);
    console.log('  pre:', seg.join(' | '));
  }
  // oil drops by p1
  const drops = events.filter(e=>e.e==='item'||e.e==='use').slice(0,0);
  console.log('  my events:', events.filter(e=>e.id==='p1' && !['bump'].includes(e.e)).map(e=>`${e.t}:${e.e}${e.kind?'/'+e.kind:''}`).join(' '));
}
