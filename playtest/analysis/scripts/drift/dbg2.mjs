import { TR, makeDrift, newKart, pursuit, applySet } from './lab.mjs';
import { stepKart, TICK } from './physx.js';
import { lateral, deg } from './lib.mjs';
applySet({});
for (const bi of [0, 1]) {
const T = TR[0], b = T.bends[bi], N = T.t.N;
const k = newKart(T.t, (b.from - 50 + N) % N, ['shelby', 'zipper', 100]);
while (k.idx !== b.from - 4) stepKart(k, { steer: pursuit(k, T), gas: true, drift: false }, TICK, T.t);
const D = makeDrift(T, b, 'naive', {});
let i = 0;
while (!D.done) { const inp = D.step(k); stepKart(k, inp, TICK, T.t); if (i++ % 10 == 0) console.log(bi, i, k.idx, inp.steer, inp.drift, k.drifting, k.speed.toFixed(0), lateral(T.t, k.idx, k.x, k.y).toFixed(2), deg(k.angle - T.t.tangents[k.idx]).toFixed(0)); }
}
