import { TR, driftBend, applySet } from './lab.mjs';
import { SETS, COMBOS } from './sets.mjs';
const combo = COMBOS['shelby/zipper 100'];
for (const s of ['CUR', 'B', 'G', 'H', 'L']) {
  applySet(SETS[s]);
  for (const [nm, o] of [['init into', {}], ['init neutral', { init: 0 }], ['delay 6', { every: 6, delay: 6 }], ['delay 12', { every: 12, delay: 12 }], ['delay 9 every 6', { every: 6, delay: 9 }]]) {
    let off = 0, n = 0, inside = 0, outside = 0;
    for (const T of TR) for (const b of T.bends) { const r = driftBend(T, b, combo, 'skill', { every: 9, delay: 9, bailMode: 'now', ...o }); n++; if (r.off) { off++; if (r.maxOutside > 0.9) outside++; else inside++; } }
    console.log(s, nm.padEnd(16), 'off%', Math.round(100 * off / n), 'exitOutside', outside, 'exitInside', inside);
  }
}
