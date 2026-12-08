import { runLaps } from './common.mjs';
const models = (process.argv[2] || 'current,A,B').split(',');
const ccs = (process.argv[3] || '100,200').split(',').map(Number);
const combos = JSON.parse(process.argv[4] || '[["ribbit","buggy"],["hoot","buggy"],["rumble","buggy"]]');
const trks = (process.argv[5] || 'meadow,canyon,neon').split(',');
const VAR = [[-0.12, 0], [-0.06, 2], [0, 4], [0.06, 6], [0.12, 8], [0.03, 1], [-0.03, 3]];
const out = [];
for (const cc of ccs) for (const m of models) for (const tr of trks) {
  const row = [cc + 'cc', m.padEnd(7), tr.padEnd(7)];
  for (const [ch, kt] of combos) {
    const f = [], tot = [], off = [];
    for (const [lane, wob] of VAR) { const r = runLaps(m, ch, kt, cc, tr, { laps: 3, lane, wob }); f.push((r.lapT[1] + r.lapT[2]) / 2); tot.push(r.total); off.push(r.off); }
    const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length, sd = (a) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));
    row.push(`${ch}/${kt}: fly ${mean(f).toFixed(2)}±${sd(f).toFixed(2)} race ${mean(tot).toFixed(1)} off ${mean(off).toFixed(1)}`);
    out.push({ cc, m, tr, ch, kt, fly: mean(f), sd: sd(f), total: mean(tot), off: mean(off) });
  }
  console.log(row.join(' | '));
}
if (process.env.JSON) console.log(JSON.stringify(out));
