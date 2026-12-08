import { readFileSync } from 'fs';
const sets = (process.argv[2] || 'CUR,A,B,C,D,E,F').split(',');
const D = Object.fromEntries(sets.map((s) => [s, JSON.parse(readFileSync(`out_${s}.json`))]));
const f0 = (v) => v.toFixed(0), f2 = (v) => v.toFixed(2);
const summ = (rs) => {
  const ok = rs.filter((r) => !r.nostart), n = ok.length || 1;
  const m = (fn) => ok.reduce((s, r) => s + fn(r), 0) / n;
  return { n: ok.length, nostart: rs.length - ok.length, off: 100 * m((r) => r.off ? 1 : 0), over: m((r) => r.over), maxHdg: m((r) => r.maxHdg), blue: 100 * m((r) => r.tier === 1 ? 1 : 0), orange: 100 * m((r) => r.tier === 2 ? 1 : 0), none: 100 * m((r) => r.tier === 0 ? 1 : 0), bail: 100 * m((r) => r.bail ? 1 : 0), rel: m((r) => r.meanRel), dur: m((r) => r.dur), absRel: 0 };
};
const combos = Object.keys(D[sets[0]].bends);
const which = process.argv[3] ? combos.filter((c) => c.startsWith(process.argv[3])) : combos;
for (const ck of which) {
  console.log(`\n### ${ck}: per-bend drifts (56 bends)`);
  console.log('| set | policy | off road % | over-rot deg | max hdg vs road | none/blue/orange % | bail % | mean steer into | dur s |');
  console.log('|---|---|---|---|---|---|---|---|---|');
  for (const s of sets) for (const p of ['skill', 'skillLag', 'key', 'keyLag', 'naive', 'naiveLong']) {
    const x = summ(D[s].bends[ck][p]);
    console.log(`| ${s} | ${p} | ${f0(x.off)} | ${f0(x.over)} | ${f0(x.maxHdg)} | ${f0(x.none)}/${f0(x.blue)}/${f0(x.orange)} | ${f0(x.bail)} | ${f2(x.rel)} | ${f2(x.dur)} |${x.nostart ? ' nostart ' + x.nostart : ''}`);
  }
  console.log(`\n${ck}: lap-2 time summed over 6 tracks (s), off-road s, drifts, tiers n/b/o, drifts that left road`);
  console.log('| set | none | none inside | skill | key | skillLag | naive | skill - none | skill - inside | key - inside | lag - inside | naive - inside |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const s of sets) {
    const L = D[s].laps[ck], sum = (p) => L[p].reduce((a, r) => a + r.lap2, 0);
    const tl = (p) => { const t = [0, 1, 2].map((i) => L[p].reduce((a, r) => a + r.tiers[i], 0)); const off = L[p].reduce((a, r) => a + r.offDrifts, 0); const offT = L[p].reduce((a, r) => a + r.offT, 0); return `${sum(p).toFixed(1)} (${t.join('/')}, off ${off}, ${offT.toFixed(1)}s)`; };
    console.log(`| ${s} | ${sum('none').toFixed(1)} | ${sum('noneIn').toFixed(1)} | ${tl('skill')} | ${tl('key')} | ${tl('skillLag')} | ${tl('naive')} | ${(sum('skill') - sum('none')).toFixed(1)} | ${(sum('skill') - sum('noneIn')).toFixed(1)} | ${(sum('key') - sum('noneIn')).toFixed(1)} | ${(sum('skillLag') - sum('noneIn')).toFixed(1)} | ${(sum('naive') - sum('noneIn')).toFixed(1)} |`);
  }
}
