import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const runs = ['a-shelby-meadow','b-ribbit-meadow','c-bao-canyon','d-mochi-frosty','e-clover-lagoon','f-pip-sky','g-rumble-neon'];
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L = sim.playerLog, S = sim.me.stats, cap = S.offroadMax;
  // launches from offroad
  let offLaunch = [];
  for (let i = 1; i < L.length; i++) if (L[i-1].mode !== 'air' && L[i].mode === 'air' && L[i-1].off) offLaunch.push(`${L[i].t}s lat ${L[i-1].lat}`);
  // offroad excursions
  const ex = []; let cur = null;
  for (let i = 0; i < L.length; i++) {
    const r = L[i];
    if (r.off && !cur) cur = { t0: r.t, boostAtEntry: r.boost, spdEntry: r.spd, maxLat: 0, distFast: 0, timeFast: 0, dist: 0, i0: i };
    if (cur && r.off) {
      const p = L[i-1]; const d = Math.hypot(r.x - p.x, r.y - p.y);
      cur.dist += d; cur.maxLat = Math.max(cur.maxLat, Math.abs(r.lat));
      if (r.spd > cap * 1.02) { cur.distFast += d; cur.timeFast += 1/60; }
    }
    if (cur && !r.off) { cur.t1 = r.t; ex.push(cur); cur = null; }
  }
  if (cur) { cur.t1 = L[L.length-1].t; ex.push(cur); }
  const boosted = ex.filter(e => e.boostAtEntry > 0 || e.timeFast > 0.1);
  const plain = ex.filter(e => !(e.boostAtEntry > 0 || e.timeFast > 0.1));
  const avg = (a, f) => a.length ? (a.reduce((s, e) => s + f(e), 0) / a.length) : NaN;
  console.log(`${run}: cap ${cap.toFixed(0)} boostTop ${(S.maxSpeed*1.55).toFixed(0)} | excursions ${ex.length}, boosted ${boosted.length} | boosted: mean maxLat ${avg(boosted,e=>e.maxLat).toFixed(2)}, mean dur ${avg(boosted,e=>e.t1-e.t0).toFixed(2)}s, mean dist above cap ${avg(boosted,e=>e.distFast).toFixed(0)}u (${avg(boosted,e=>e.timeFast).toFixed(2)}s) | unboosted: mean maxLat ${avg(plain,e=>e.maxLat).toFixed(2)}, mean dur ${avg(plain,e=>e.t1-e.t0).toFixed(2)}s | offroad launches: ${offLaunch.join(', ') || 'none'}`);
  for (const e of boosted.sort((a,b)=>b.distFast-a.distFast).slice(0,3)) console.log(`    t ${e.t0}-${e.t1}: entry spd ${e.spdEntry} boost ${e.boostAtEntry}, maxLat ${e.maxLat.toFixed(2)}, ${e.distFast.toFixed(0)}u above cap over ${e.timeFast.toFixed(2)}s`);
}
