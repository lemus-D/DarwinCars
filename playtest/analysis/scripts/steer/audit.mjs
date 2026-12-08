// For every tick where the tester's steer input was 0: did the absolute kart angle change, and why?
import { simulate, angDiff } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const runs = fs.readdirSync('/home/user/DarwinCars/playtest/runs').filter(r => /^[a-g]-[a-z]+-[a-z]+$/.test(r)).sort();
const D = (r) => r * 180 / Math.PI;
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: true });
  const pl = sim.playerLog;
  const mag = sim.events.filter(e => e.e === 'magnet' && e.id === 'p1').map(e => e.t);
  const cat = { road0: [0, 0, 0], drift: [0, 0, 0], air: [0, 0, 0], magnet: [0, 0, 0], other: [0, 0, 0] };
  let hdgSum0 = 0, n0 = 0, firstTickLag = [];
  for (let i = 1; i < pl.length; i++) {
    const r = pl[i], p = pl[i - 1];
    const da = Math.abs(D(angDiff(r.a, p.a)));
    if (r.st !== 0 && p.st === 0 && !r.dr && r.mode !== 'air' && r.spin <= 0) firstTickLag.push(da > 1e-6 ? 0 : 1);
    if (r.st !== 0) continue;
    const inMag = mag.some(t => r.t >= t && r.t <= t + 6);
    const c = r.mode === 'air' ? 'air' : r.dr || p.dr ? 'drift' : inMag ? 'magnet' : (r.spin > 0 || p.spin > 0) ? 'other' : 'road0';
    cat[c][0]++; if (da > 1e-4) cat[c][1]++; cat[c][2] += da;
    if (c === 'road0') { hdgSum0 += Math.abs(D(angDiff(r.hdg, p.hdg))); n0++; }
  }
  console.log(run, JSON.stringify(Object.fromEntries(Object.entries(cat).map(([k, v]) => [k, { ticks: v[0], ticksAngleChanged: v[1], totalDeg: +v[2].toFixed(1) }]))),
    `| road steer0: |d hdg| readout total ${hdgSum0.toFixed(0)} deg over ${(n0/60).toFixed(1)} s`,
    `| steer onsets with no angle change on first tick: ${firstTickLag.reduce((a, b) => a + b, 0)}/${firstTickLag.length}`);
}
