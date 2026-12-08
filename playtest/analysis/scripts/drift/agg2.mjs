import { readFileSync } from 'fs';
const sets = process.argv[2].split(',');
const D = Object.fromEntries(sets.map((s) => [s, JSON.parse(readFileSync(`out_${s}.json`))]));
const combos = Object.keys(D[sets[0]].bends);
const pc = (rs, fn) => { const ok = rs.filter((r) => !r.nostart); return Math.round(100 * ok.filter(fn).length / ok.length); };
const mean = (rs, fn) => { const ok = rs.filter((r) => !r.nostart); return ok.reduce((s, r) => s + fn(r), 0) / ok.length; };
console.log('| set | combo | naive 1 s: off % / over deg | hold-through: off % | skill (10 Hz): orange % / steer | reactive human 0.15 s: off % / bail % / orange % | lap gain vs inside-line no-drift (s, 6 laps): skill / key / reactive / naive |');
console.log('|---|---|---|---|---|---|---|');
for (const ck of combos) for (const s of sets) {
  const B = D[s].bends[ck], L = D[s].laps[ck], sum = (p) => L[p].reduce((a, r) => a + r.lap2, 0);
  const g = (p) => (sum(p) - sum('noneIn')).toFixed(1);
  console.log(`| ${s} | ${ck} | ${pc(B.naive, (r) => r.off)} / ${mean(B.naive, (r) => r.over).toFixed(0)} | ${pc(B.naiveLong, (r) => r.off)} | ${pc(B.skill, (r) => r.tier === 2)} / ${mean(B.skill, (r) => r.meanRel).toFixed(2)} | ${pc(B.skillLag, (r) => r.off)} / ${pc(B.skillLag, (r) => r.bail)} / ${pc(B.skillLag, (r) => r.tier === 2)} | ${g('skill')} / ${g('key')} / ${g('skillLag')} / ${g('naive')} |`);
}
