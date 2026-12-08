import { simulate, load, angDiff } from './sim2.mjs';
const run = process.argv[2];
const s = load(run); const base = simulate(s.cfg, s.log).L;
const D = (r) => (r * 180 / Math.PI).toFixed(1);
let rows = [];
for (let j = 1; j < base.length; j++) {
  if (!(base[j].dr && !base[j].pre.dr)) continue;
  const si = base[j].si; let e = si; while (e + 1 < s.log.length && s.log[e + 1].drift) e++;
  const log2 = s.log.map((g, i) => (i >= si && i <= e ? { ...g, drift: false } : g));
  const cf = simulate(s.cfg, log2).L;
  const a0 = base[j - 1].a;
  const out = [0.1, 0.25, 0.5].map((dt) => { const k = j - 1 + Math.round(dt * 60); return `${dt}s: ${D(angDiff(base[k].a, a0))} vs ${D(angDiff(cf[k].a, a0))}`; });
  const st = [...new Set(base.slice(j, j + 15).map((r) => r.st))];
  console.log(`t=${base[j - 1].t.toFixed(2)} dir=${base[j].dd > 0 ? 'R' : 'L'} steers(first 0.25s)=[${st}] spd=${base[j].spd.toFixed(0)}  yaw drift vs no-drift  ${out.join(' | ')}`);
}
