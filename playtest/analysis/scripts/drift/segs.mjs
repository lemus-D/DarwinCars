import { simulate, load } from './sim2.mjs';
const [run, t0, t1] = [process.argv[2], +process.argv[3], +process.argv[4]];
const s = load(run); const { L } = simulate(s.cfg, s.log);
let last = -1;
for (const r of L) {
  if (r.t < t0 || r.t > t1) continue;
  const segStart = r.si !== last; last = r.si;
  if (segStart || process.argv[5]==='all' || r.i % (+process.argv[5]||6) === 0)
    console.log(`${segStart?'*':' '} t=${r.t.toFixed(3)} seg${r.si} st=${r.st} db=${r.db} gas=${r.gas} br=${r.br} spd=${r.spd.toFixed(0)} hop=${r.hop.toFixed(3)} dr=${r.dr} dd=${r.dd} dc=${r.dc.toFixed(3)} dT=${r.dT.toFixed(3)} hdg=${(r.hdg*57.3).toFixed(1)} slip=${(r.slip*57.3).toFixed(1)} lat=${r.lat.toFixed(2)} off=${r.off} boost=${r.boost.toFixed(2)} mode=${r.mode}`);
}
