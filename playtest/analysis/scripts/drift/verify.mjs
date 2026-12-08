import * as O from '/home/user/DarwinCars/src/shared/physics.js';
import * as X from './physx.js';
import { tracks } from './lib.mjs';
const t = tracks[0];
const mk = (M) => { const p = t.at(0.1, 0); const k = M.makeKart({ id: 'p', character: 'shelby', kart: 'zipper', cc: 100, x: p.x, y: p.y, angle: p.angle, idx: p.idx }); k.speed = 354; k.vx = Math.cos(p.angle) * 354; k.vy = Math.sin(p.angle) * 354; return k; };
const a = mk(O), b = mk(X);
let maxd = 0;
for (let i = 0; i < 600; i++) {
  const inp = { steer: Math.sin(i / 37) * (i % 90 < 45 ? 1 : 0.4), gas: true, drift: (i % 120) > 20 && (i % 120) < 100 };
  O.stepKart(a, inp, O.TICK, t); X.stepKart(b, inp, X.TICK, t);
  if (b.drifting) globalThis.nd = (globalThis.nd || 0) + 1;
  maxd = Math.max(maxd, Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.angle - b.angle) + Math.abs(a.driftCharge - b.driftCharge));
}
console.log('max state diff over 600 ticks', maxd, 'drift ticks', globalThis.nd, 'drifting seen', a.drifting, b.drifting);
