import fs from 'node:fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
for (const run of ['e-clover-lagoon', 'b-ribbit-meadow']) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const { playerLog: L } = simulate(s.cfg, s.log, { record: true });
  const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  const acc = { water: [], road: [] }, yaw = { water: [], road: [] };
  for (let j = 1; j < L.length - 1; j++) {
    const r = L[j]; if (r.spd < 250 || r.off || r.spin > 0 || r.dr || r.mode === 'air' || r.boost > 0) continue;
    const pd = Math.atan2(L[j+1].y - L[j-1].y, L[j+1].x - L[j-1].x);
    acc[r.mode].push(Math.abs(ad(r.a, pd)) * 180 / Math.PI);
    if (Math.abs(r.st) === 1) yaw[r.mode].push(Math.abs(ad(L[j+1].a, L[j-1].a)) * 30 * 180 / Math.PI / r.st * r.st);
  }
  const q = (a, p) => { const b = a.slice().sort((x, y) => x - y); return b.length ? b[Math.floor(p * (b.length - 1))].toFixed(1) : '-'; };
  for (const m of ['road', 'water']) console.log(`${run} ${m}: n=${acc[m].length} slip (heading vs path) median ${q(acc[m], .5)} p90 ${q(acc[m], .9)} max ${q(acc[m], 1)} deg | full-stick yaw rate n=${yaw[m].length} median ${q(yaw[m], .5)} deg/s`);
}
