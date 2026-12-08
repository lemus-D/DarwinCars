import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import fs from 'fs';
const base = '/home/user/DarwinCars/playtest/runs/';
const runs = fs.readdirSync(base).filter((r) => fs.existsSync(base + r + '/session.json'));
for (const r of runs) {
  const s = JSON.parse(fs.readFileSync(base + r + '/session.json', 'utf8'));
  const sim = simulate(s.cfg, s.log, { record: true });
  const L = sim.playerLog, mx = sim.me.stats.maxSpeed;
  let accel = 0, off = 0, exc = 0, prevOff = 0;
  for (const p of L) {
    if (p.off) off += 1 / 60;
    if (p.off && !prevOff) exc++;
    prevOff = p.off;
    if (!p.off && p.mode === 'road' && p.boost <= 0 && p.spd < 0.95 * mx && p.gas) accel += 1 / 60;
  }
  const hits = sim.events.filter((e) => e.e === 'hit');
  const nK = sim.R.karts.size;
  const playerHits = hits.filter((e) => e.id === 'p1').length;
  const dur = L.at(-1).t;
  console.log(r.padEnd(16), `dur ${dur.toFixed(0)}s`, `player: on-road accelerating(<95% top, gas) ${accel.toFixed(1)}s (${(100 * accel / dur).toFixed(0)}%), off-road ${off.toFixed(1)}s in ${exc} excursions, spun ${playerHits}x`, `| all ${nK} karts: ${hits.length} spin-outs => ${(hits.length / nK).toFixed(1)} per kart per race`);
}
