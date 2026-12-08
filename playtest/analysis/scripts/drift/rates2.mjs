import { rates, applySet } from './lab.mjs';
import { SETS, COMBOS } from './sets.mjs';
const f = (v) => v == null ? '-' : (Math.abs(v) < 5 ? v.toFixed(2) : v.toFixed(0));
console.log('| set | combo | normal lock | drift full away | away 50% | neutral | into 50% | full into | heading after 0.25 s (entry kick) | slip at neutral | path speed / speed | t blue | t orange | heading turned by orange (neutral) |');
console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
for (const sk of process.argv[2].split(',')) { applySet(SETS[sk]); for (const [ck, c] of Object.entries(COMBOS)) { const r = rates(c);
  console.log(`| ${sk} | ${ck} | ${f(r.normal)} | ${f(r.away)} | ${f(r.away50)} | ${f(r.neutral)} | ${f(r.into50)} | ${f(r.into)} | ${f(r.kick025)} | ${f(r.slip)} | ${f(r.vmag)} | ${f(r.tBlue)} | ${f(r.tOrange)} | ${f(r.turnAtOrange)} |`); } }
