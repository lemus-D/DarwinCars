import { runLaps } from './common.mjs';
const models = (process.argv[2] || 'current,A,B').split(',');
const ccs = (process.argv[3] || '100,200').split(',').map(Number);
const combos = JSON.parse(process.argv[4] || '[["ribbit","buggy"],["hoot","buggy"],["rumble","buggy"]]');
const trks = (process.argv[5] || 'meadow,canyon,neon').split(',');
const out = [];
for (const cc of ccs) for (const m of models) for (const tr of trks) {
  const row = [cc + 'cc', m.padEnd(7), tr.padEnd(7)];
  for (const [ch, kt] of combos) {
    const r = runLaps(m, ch, kt, cc, tr, { laps: 3 });
    const fly = (r.lapT[1] + r.lapT[2]) / 2;
    row.push(`${ch}/${kt}: total ${r.total.toFixed(2)} fly ${fly.toFixed(2)} off ${r.off.toFixed(1)}`);
    out.push({ cc, m, tr, ch, kt, total: r.total, fly, lap1: r.lapT[0], off: r.off });
  }
  console.log(row.join(' | '));
}
if (process.env.JSON) console.log(JSON.stringify(out));
