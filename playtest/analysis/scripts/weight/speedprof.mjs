import { P, tracks, mkKart } from './common.mjs';
const { TICK, stepKart, botInput, trackEffects } = P;
for (const cc of [100, 200]) for (const tr of ['meadow', 'canyon', 'neon']) for (const [ch, kt] of [['ribbit', 'buggy'], ['rumble', 'buggy']]) {
  const track = tracks[tr]; const k = mkKart('current', ch, kt, cc, track, { bot: true });
  let t = 0, below = 0, brake = 0, boost = 0, air = 0, n = 0, water = 0, deficit = 0;
  while (k.prog < 2 * track.N) {
    const inp = botInput(k, track, t); stepKart(k, inp, TICK, track); trackEffects(k, track); t += TICK;
    if (k.prog < track.N) continue; // lap 2 only
    n++;
    const mx = k.stats.maxSpeed;
    if (k.boost > 0) boost++; else if (k.mode === 'air') air++; else if (k.mode === 'water') water++;
    else if (k.speed < 0.97 * mx) { below++; deficit += (mx - k.speed) * TICK; }
    if (inp.brake) brake++;
  }
  const pct = (x) => (100 * x / n).toFixed(1) + '%';
  console.log(cc, tr.padEnd(7), (ch + '/' + kt).padEnd(13), 'lap2', (n * TICK).toFixed(1) + 's', 'road <97% top:', pct(below), 'braking:', pct(brake), 'boost:', pct(boost), 'air:', pct(air), 'water:', pct(water), 'distance deficit while slow:', (deficit / k.stats.maxSpeed).toFixed(2) + 's');
}
