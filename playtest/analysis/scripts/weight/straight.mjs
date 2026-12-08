import { P, tracks, mkKart, preStep, MODELS } from './common.mjs';
const { TICK, stepKart } = P;
const track = tracks.neon;
const models = (process.argv[2] || 'current,A,A2,B,B2').split(',');
const combos = [['ribbit', 'zipper'], ['ribbit', 'buggy'], ['hoot', 'buggy'], ['rumble', 'buggy'], ['rumble', 'tubby'], ['shelby', 'zipper']];
const along = (k) => { const a = track.tangents[k.idx], p = track.pts[k.idx]; return k.idx * 14 + (k.x - p[0]) * Math.cos(a) + (k.y - p[1]) * Math.sin(a); };
function put(k, idx, lat, speed) { const a = track.tangents[idx], p = track.pts[idx]; k.x = p[0] - Math.sin(a) * lat * track.half; k.y = p[1] + Math.cos(a) * lat * track.half; k.idx = idx; k.angle = a; k.speed = speed; k.vx = Math.cos(a) * speed; k.vy = Math.sin(a) * speed; }
const rows = [];
for (const cc of [100, 200]) for (const m of models) for (const [ch, kt] of combos) {
  const k = mkKart(m, ch, kt, cc, track); const S = k.stats0;
  // 0 -> 99% top
  put(k, 5, 0, 0); let t = 0, t95 = null;
  while (k.speed < S.maxSpeed * 0.99 && t < 10) { preStep(k); stepKart(k, { steer: 0, gas: true }, TICK, track); t += TICK; if (t95 === null && k.speed >= 0.95 * S.maxSpeed) t95 = t; }
  // 1 s off road at top speed then back on road; compare with staying at top speed
  const g = mkKart(m, ch, kt, cc, track); put(g, 5, 1.35, S.maxSpeed);
  let tt = 0; while (tt < 1) { preStep(g); stepKart(g, { steer: 0, gas: true }, TICK, track); tt += TICK; }
  const offSpd = g.speed; const lat = 0; const d1 = along(g); put(g, g.idx, 0, g.speed); const shift = along(g) - d1;
  while (tt < 4) { preStep(g); stepKart(g, { steer: 0, gas: true }, TICK, track); tt += TICK; }
  const lost = (S.maxSpeed * 4 - (along(g) - shift - 5 * 14)) / S.maxSpeed;
  rows.push({ cc, m, combo: ch + '/' + kt, w: +S.weight.toFixed(2), mass: +S.mass.toFixed(2), top: +S.maxSpeed.toFixed(0), accel: +S.accel.toFixed(0), t95: +t95.toFixed(2), t99: +t.toFixed(2), offMax: +S.offroadMax.toFixed(0), offLost: +lost.toFixed(2) });
}
for (const r of rows) console.log(Object.values(r).join('\t'));
