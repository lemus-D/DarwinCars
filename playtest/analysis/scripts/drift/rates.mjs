import { rates, applySet } from './lab.mjs';
import { SETS, COMBOS } from './sets.mjs';
const f = (v) => v == null ? '-' : typeof v === 'number' ? (Math.abs(v) < 5 ? v.toFixed(2) : v.toFixed(0)) : v;
console.log('| set | combo | normal lock | drift away | away 50% | neutral | into 50% | full into | slip@neutral | |v|/speed | t blue | t orange | heading turned at orange |');
for (const [sk, set] of Object.entries(SETS)) {
  if (sk === 'E') continue;
  applySet(set);
  for (const [ck, c] of Object.entries(COMBOS)) {
    const r = rates(c);
    console.log(`| ${sk} | ${ck} | ${f(r.normal)} | ${f(r.away)} | ${f(r.away50)} | ${f(r.neutral)} | ${f(r.into50)} | ${f(r.into)} | ${f(r.slip)} | ${f(r.vmag)} | ${f(r.tBlue)} | ${f(r.tOrange)} | ${f(r.turnAtOrange)} |`);
  }
}
