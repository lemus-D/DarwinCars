import { simulate, load } from './sim2.mjs';
const run = process.argv[2];
const s = load(run); const { L } = simulate(s.cfg, s.log);
let st = -1;
for (let j = 0; j < L.length; j++) {
  const r = L[j];
  if (r.dr && !r.pre.dr) st = j;
  if (!r.dr && r.pre.dr) {
    const a = L[st], p = L[j-1];
    const cause = [];
    if (!r.db) cause.push('button released');
    if (r.mode === 'air') cause.push('air');
    if (r.spin > 0) cause.push('spin');
    // speed at end check: speed computed before drift check in same tick; r.spd is post-step value (drift doesn't change speed after) 
    if (r.spd < 120 * r.cls) cause.push(`speed ${r.spd.toFixed(0)} < ${(120*r.cls).toFixed(0)}`);
    const tier = r.pre.dc > 1.3 ? 'ORANGE' : r.pre.dc > 0.7 ? 'blue' : 'none';
    const steers = [...new Set(L.slice(st, j).map(x=>x.st))];
    const minSpd = Math.min(...L.slice(st, j+1).map(x=>x.spd));
    console.log(`drift ${a.dd>0?'R':'L'} start t=${(a.t-1/60).toFixed(2)} end t=${(r.t-1/60).toFixed(2)} dur=${((j-st)/60).toFixed(2)}s charge=${r.pre.dc.toFixed(3)} ${tier} steers=[${steers}] lastSteer=${r.st} minSpd=${minSpd.toFixed(0)} off@end=${r.off} cause: ${cause.join(', ')||'??'}`);
  }
}
