import { stepKart, makeKart, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
const D = (r) => r * 180 / Math.PI;
const tr = { N: 100000, pts: [], tangents: new Array(100000).fill(0), half: 1e6, grip: 10, bounds: { minX: -1e9, maxX: 1e9, minY: -1e9, maxY: 1e9 }, zones: [], glideRings: [], boostPads: [], nearest: (x, y) => ({ idx: Math.round(x / 14), dist: Math.abs(y) }), zoneAt: () => null };
for (const [lbl, ch, kt, cc] of [['A shelby+zipper', 'shelby', 'zipper', 100], ['B ribbit+zipper', 'ribbit', 'zipper', 100], ['C bao+comet', 'bao', 'comet', 150], ['D mochi+buggy', 'mochi', 'buggy', 100], ['E clover+tubby', 'clover', 'tubby', 100], ['F pip+zipper', 'pip', 'zipper', 50], ['G rumble+comet', 'rumble', 'comet', 200]]) {
  const k = makeKart({ id: 'p', character: ch, kart: kt, cc, x: 1000, y: 0, angle: 0 });
  const v = k.stats.maxSpeed; k.speed = v; k.vx = v;
  const res = {};
  for (const n of [6, 7, 15, 30]) { const kk = { ...k, stats: k.stats }; let a = 0; for (let i = 0; i < n; i++) stepKart(kk, { steer: 1, gas: true }, TICK, tr); res[(n / 60).toFixed(2)] = D(kk.angle).toFixed(1); }
  const kb = { ...k, stats: k.stats }; kb.speed = kb.vx = v * 1.55; kb.boost = 1; const a0 = kb.angle; stepKart(kb, { steer: 1, gas: true }, TICK, tr);
  console.log(`${lbl} ${cc}cc top ${v.toFixed(0)}: full lock ${(D(k.stats.turnRate) * (1 - 0.24 * Math.min(1, Math.max(0, (v - 180 * k.stats.cls) / (220 * k.stats.cls))))).toFixed(0)} deg/s at top, ${(D(kb.angle - a0) / TICK).toFixed(0)} deg/s while boosting at ${(v*1.55).toFixed(0)}; heading after tap (s): ${JSON.stringify(res)}`);
}
