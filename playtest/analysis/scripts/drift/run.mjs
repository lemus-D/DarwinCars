import { TR, driftBend, lapTime, applySet } from './lab.mjs';
import { SETS, COMBOS } from './sets.mjs';
import { writeFileSync } from 'fs';
const sk = process.argv[2], only = process.argv[3];
applySet(SETS[sk]);
const POL = { skill: {}, skillLag: { every: 9, delay: 9, bailMode: 'now' }, key: {}, keyLag: { every: 9, delay: 9, bailMode: 'now' }, naive: { holdT: 1.0 }, naiveLong: {} };
const out = { set: sk, bends: {}, laps: {} };
for (const [ck, c] of Object.entries(COMBOS)) {
  if (only && !ck.startsWith(only)) continue;
  out.bends[ck] = {};
  for (const [pk, o] of Object.entries(POL)) {
    const pol = pk.replace('Lag', '');
    const res = [];
    for (const T of TR) for (const b of T.bends) { const r = driftBend(T, b, c, pol, o); res.push(r ? { ...r, tr: T.t.def.id, from: b.from, water: b.water } : { nostart: true, tr: T.t.def.id, from: b.from }); }
    out.bends[ck][pk] = res;
  }
  out.laps[ck] = {};
  for (const pk of ['none', 'noneIn', 'skill', 'key', 'skillLag', 'naive']) {
    const o = POL[pk] || {}; const pol = pk.replace('Lag', '');
    out.laps[ck][pk] = TR.map((T) => ({ tr: T.t.def.id, ...lapTime(T, c, pol, o) }));
  }
}
writeFileSync(`out_${sk}.json`, JSON.stringify(out));
console.log('done', sk);
