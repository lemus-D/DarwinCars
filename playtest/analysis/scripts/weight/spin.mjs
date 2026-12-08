import { runLaps } from './common.mjs';
const models = (process.argv[2] || 'current,A,B').split(',');
const combos = [['ribbit', 'buggy'], ['hoot', 'buggy'], ['rumble', 'buggy'], ['ribbit', 'zipper'], ['rumble', 'tubby']];
const VAR = [[-0.06, 2], [0, 4], [0.06, 6]];
const spots = [['meadow', 0.03], ['meadow', 0.45], ['canyon', 0.2], ['neon', 0.5]];
const res = [];
for (const cc of [100, 200]) for (const m of models) {
  const row = [cc + 'cc', m.padEnd(7)];
  for (const [ch, kt] of combos) {
    let lost = 0, n = 0, start = 0;
    for (const [tr, frac] of spots) for (const [lane, wob] of VAR) {
      const c = runLaps(m, ch, kt, cc, tr, { laps: 2, lane, wob });
      const k = runLaps(m, ch, kt, cc, tr, { laps: 2, lane, wob, knockAt: { lap: 2, frac } });
      lost += k.total - c.total; n++;
      start += c.lapT[0] - c.lapT[1];
    }
    row.push(`${ch}/${kt}: spin costs ${(lost / n).toFixed(2)}s`);
    res.push({ cc, m, ch, kt, lost: lost / n, start: start / n });
  }
  console.log(row.join(' | '));
}
console.log(JSON.stringify(res));
