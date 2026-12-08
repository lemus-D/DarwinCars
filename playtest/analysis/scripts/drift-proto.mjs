import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { makeKart, stepKart, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; pts.push([Math.cos(a) * 60000, Math.sin(a) * 60000]); }
const track = buildTrack({ id: 'flat', points: pts, width: 40000, grip: 10, theme: {}, zones: {} });
const deg = (r) => Math.round(r * 180 / Math.PI);
function test(label, over) {
  const saved = { ...TUNE }; Object.assign(TUNE, over);
  const out = [];
  for (const rel of [1, 0, -1]) {
    const k = makeKart({ id: 'a', character: 'shelby', kart: 'zipper', cc: 100, x: 60000, y: 0, angle: Math.PI / 2, idx: 0 });
    for (let i = 0; i < 180; i++) stepKart(k, { steer: 0, gas: true }, TICK, track);
    const a0 = k.angle; let t = 0, blue = null, orange = null, slip = 0, n = 0;
    for (let i = 0; i < 6; i++) { stepKart(k, { steer: 1, gas: true, drift: true }, TICK, track); t += TICK; }
    const at = {};
    for (let i = 0; i < 150; i++) {
      stepKart(k, { steer: rel, gas: true, drift: true }, TICK, track); t += TICK;
      if (!blue && k.driftCharge > TUNE.driftBlue) blue = t; if (!orange && k.driftCharge > TUNE.driftOrange) orange = t;
      const va = Math.atan2(k.vy, k.vx); slip += Math.abs(Math.atan2(Math.sin(k.angle - va), Math.cos(k.angle - va))); n++;
      if (Math.abs(t - 1.0) < TICK / 2) at[1] = deg(k.angle - a0); if (Math.abs(t - 0.6) < TICK / 2) at[0.6] = deg(k.angle - a0);
    }
    out.push(`${rel > 0 ? 'into   ' : rel < 0 ? 'counter' : 'neutral'}: ${at[0.6]}° @0.6s, ${at[1]}° @1s, blue ${blue?.toFixed(2)}s (${deg(0)}), orange ${orange?.toFixed(2)}s, mean slip ${deg(slip / n)}°`);
  }
  Object.assign(TUNE, saved);
  console.log('## ' + label); out.forEach((o) => console.log('  ' + o));
}
test('current', {});
test('proposal A: base .50 range .45 grip 4.5', { driftBase: 0.5, driftRange: 0.45, driftGrip: 4.5 });
test('proposal B: base .45 range .40 grip 4.5, charge 0.95', { driftBase: 0.45, driftRange: 0.4, driftGrip: 4.5, driftChargeRate: 0.95 });
