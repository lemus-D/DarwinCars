import { P, D, MODELS, RW, tracks } from './common.mjs';
const { TICK, stepKart, makeKart } = P;
const model = process.argv[2] || 'current';
const track = tracks.neon; // long first straight
function zeroTop(st) { // straight-line, full gas, no steer: time to 99% of top and distance
  const k = makeKart({ id: 'z', character: 'ziggy', kart: 'buggy', x: track.pts[0][0], y: track.pts[0][1], angle: track.tangents[0] });
  k.stats = st; let t = 0, d = 0;
  while (k.speed < st.maxSpeed * 0.99 && t < 10) { const x0 = k.x, y0 = k.y; stepKart(k, { steer: 0, gas: true }, TICK, track); t += TICK; d += Math.hypot(k.x - x0, k.y - y0); }
  return { t, d };
}
const rows = [];
for (const cc of [100, 200]) for (const kt of D.KARTS) for (const ch of Object.keys(RW)) {
  const s = MODELS[model](ch, kt.id, cc); const z = zeroTop(s);
  rows.push({ cc, kart: kt.id, ch, w: +s.weight.toFixed(2), mass: +s.mass.toFixed(2), top: +s.maxSpeed.toFixed(1), accel: +s.accel.toFixed(1), t0top: +z.t.toFixed(2), d0top: Math.round(z.d), turn: +s.turnRate.toFixed(2), offMax: +s.offroadMax.toFixed(0) });
}
console.log(JSON.stringify(rows));
