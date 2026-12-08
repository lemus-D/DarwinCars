import { simulate, load } from './sim2.mjs';
const [run, ...ts] = process.argv.slice(2);
const s = load(run); const { L } = simulate(s.cfg, s.log);
const bySeg = new Map();
for (const r of L) { if (!bySeg.has(r.si)) bySeg.set(r.si, []); bySeg.get(r.si).push(r); }
for (const tq of ts.map(Number)) {
  console.log(`--- around t=${tq}`);
  for (const [si, rows] of bySeg) {
    const a = rows[0], z = rows[rows.length-1];
    if (z.t < tq - 1.1 || a.t > tq + 0.35) continue;
    const g = s.log[si];
    console.log(`seg${si} t=${(a.t-1/60).toFixed(2)}-${z.t.toFixed(2)} cmd="${g.dur} s=${g.steer}${g.gas?' gas':''}${g.brake?' brake':''}${g.drift?' drift':''}" | dr ${a.dr}->${z.dr} dc ${a.dc.toFixed(2)}->${z.dc.toFixed(2)} spd ${a.spd.toFixed(0)}->${z.spd.toFixed(0)} hdg ${(a.hdg*57.3).toFixed(0)}->${(z.hdg*57.3).toFixed(0)} slip ${(a.slip*57.3).toFixed(0)}->${(z.slip*57.3).toFixed(0)} lat ${a.lat.toFixed(2)}->${z.lat.toFixed(2)} boost ${z.boost.toFixed(2)}`);
  }
}
