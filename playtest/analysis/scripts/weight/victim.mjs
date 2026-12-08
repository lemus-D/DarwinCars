import { bumpTest } from './bump.mjs';
const pairs = [['heavy combo (Rumble/Tubby) -> light combo (Ribbit/Zipper)', ['rumble', 'tubby'], ['ribbit', 'zipper']], ['heavy racer -> light racer (both Buggy)', ['rumble', 'buggy'], ['ribbit', 'buggy']]];
for (const m of ['current', 'A2', 'B', 'B2']) for (const cc of [100, 200]) for (const [name, a, v] of pairs) {
  const cells = [];
  for (const react of [0.2, 0.35, 0.5]) for (const v0 of [0.3, 0.55, 0.72]) {
    const opt = { v0, a0: v0 - 0.45, react };
    const r = bumpTest(m, a, v, cc, opt), c = bumpTest(m, a, v, cc, { ...opt, noCollide: true });
    const lost = (c.progV - r.progV) / r.V.stats.maxSpeed;
    cells.push(`${r.off ? 'OFF' : 'on '} ${lost.toFixed(2)}s`);
  }
  console.log(`${m.padEnd(7)} ${cc}cc ${name.padEnd(56)} | r0.2: ${cells.slice(0, 3).join(' / ')} | r0.35: ${cells.slice(3, 6).join(' / ')} | r0.5: ${cells.slice(6).join(' / ')}`);
}
