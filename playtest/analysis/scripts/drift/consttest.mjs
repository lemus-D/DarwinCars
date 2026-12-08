// "soft drift" test: for each bend, can ONE held steer value (after a 0.1 s entry) carry the kart through without leaving the road?
import { TR, driftBend, applySet } from './lab.mjs';
import { SETS, COMBOS } from './sets.mjs';
const sets = (process.argv[2] || 'CUR,A,B,C,D,E,F').split(',');
const combos = process.argv[3] ? Object.keys(COMBOS).filter((c) => c.startsWith(process.argv[3])) : Object.keys(COMBOS);
const AN = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], KEY = [-1, 0, 1];
console.log('| set | combo | bends one held analog value works | ...keyboard (-1/0/1) works | mean usable analog window (steps of 0.25) | neutral works | full-away works | full-into works |');
console.log('|---|---|---|---|---|---|---|---|');
for (const s of sets) {
  applySet(SETS[s]);
  for (const ck of combos) {
    let an = 0, key = 0, win = 0, n = 0, neu = 0, aw = 0, inn = 0;
    for (const T of TR) for (const b of T.bends) {
      const ok = AN.map((c) => { const r = driftBend(T, b, COMBOS[ck], 'const', { c }); return r && !r.off && r.maxOutside < 0.9 && r.dur > 0.5; });
      n++; if (ok.some(Boolean)) an++; if (KEY.some((c) => ok[AN.indexOf(c)])) key++; win += ok.filter(Boolean).length;
      if (ok[4]) neu++; if (ok[0]) aw++; if (ok[8]) inn++;
    }
    console.log(`| ${s} | ${ck} | ${an}/${n} | ${key}/${n} | ${(win / n).toFixed(1)} | ${neu} | ${aw} | ${inn} |`);
  }
}
