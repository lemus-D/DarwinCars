import { simulate, angDiff } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const D = (r) => r * 180 / Math.PI;
const runs = fs.readdirSync('/home/user/DarwinCars/playtest/runs').filter(r => /^[a-g]-[a-z]+-[a-z]+$/.test(r)).sort();
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const { playerLog: pl } = simulate(s.cfg, s.log, { record: true });
  const out = [];
  for (let i = 1; i + 30 < pl.length; i++) {
    const p = pl[i - 1], r = pl[i];
    if (!(p.st !== 0 && r.st === 0) || r.mode === 'air' || r.dr || p.dr) continue;
    let j = i; while (j < i + 30 && pl[j].st === 0 && !pl[j].dr && pl[j].mode !== 'air') j++;
    if (j - i < 15) continue; // need >=0.25 s of steer 0 after release
    const e = pl[j - 1];
    out.push({ dA: Math.abs(D(angDiff(e.a, p.a))), dH: D(angDiff(e.hdg, p.hdg)), dur: (j - i) / 60 });
  }
  const big = out.filter(o => Math.abs(o.dH) >= 10).length;
  const mx = Math.max(...out.map(o => Math.abs(o.dH)));
  console.log(`${run}: releases ${out.length}, max |dAngle| after release ${Math.max(...out.map(o => o.dA)).toFixed(4)} deg, readout heading moved >=10 deg in ${big} of them (max ${mx.toFixed(0)} deg, mean |dH| ${(out.reduce((a, o) => a + Math.abs(o.dH), 0) / out.length).toFixed(1)} deg over mean ${(out.reduce((a, o) => a + o.dur, 0) / out.length).toFixed(2)} s)`);
}
