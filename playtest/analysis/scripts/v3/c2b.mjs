import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const runs = ['a-shelby-meadow','b-ribbit-meadow','c-bao-canyon','d-mochi-frosty','e-clover-lagoon','f-pip-sky','g-rumble-neon'];
let tot = { off: 0, offB: 0, dB: 0 };
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L = sim.playerLog, cap = sim.me.stats.offroadMax;
  const ex = []; let cur = null;
  for (let i = 1; i < L.length; i++) {
    const r = L[i], p = L[i-1];
    if (r.off && !cur) cur = { t0: r.t, maxLat: 0, bt: 0, bd: 0, bmaxSpd: 0, dur: 0, latAtBoostEnd: null };
    if (cur && r.off) {
      cur.dur += 1/60; cur.maxLat = Math.max(cur.maxLat, Math.abs(r.lat));
      if (p.boost > 0) { cur.bt += 1/60; cur.bd += Math.hypot(r.x-p.x, r.y-p.y); cur.bmaxSpd = Math.max(cur.bmaxSpd, r.spd); cur.latAtBoostEnd = r.lat; }
    }
    if (cur && !r.off) { ex.push(cur); cur = null; }
  }
  if (cur) ex.push(cur);
  const B = ex.filter(e => e.bt > 0.05);
  tot.off += ex.reduce((s,e)=>s+e.dur,0); tot.offB += B.reduce((s,e)=>s+e.bt,0); tot.dB += B.reduce((s,e)=>s+e.bd,0);
  console.log(`${run}: cap ${cap.toFixed(0)} | ${ex.length} excursions, ${B.length} with boost on grass | grass time ${ex.reduce((s,e)=>s+e.dur,0).toFixed(1)}s, boosted grass time ${B.reduce((s,e)=>s+e.bt,0).toFixed(1)}s | maxLat boosted-excursions mean ${(B.reduce((s,e)=>s+e.maxLat,0)/(B.length||1)).toFixed(2)} vs others ${(ex.filter(e=>e.bt<=0.05).reduce((s,e)=>s+e.maxLat,0)/(ex.filter(e=>e.bt<=0.05).length||1)).toFixed(2)}`);
  for (const e of B.sort((a,b)=>b.bd-a.bd).slice(0,3)) console.log(`    t ${e.t0}: ${e.bd.toFixed(0)}u travelled on grass while boosted (${e.bt.toFixed(2)}s, peak ${e.bmaxSpd}), maxLat ${e.maxLat.toFixed(2)}`);
}
console.log(tot);
