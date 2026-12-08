import { TR, newKart, pursuit, applySet } from './lab.mjs';
import { stepKart, TICK } from './physx.js';
import { lateral } from './lib.mjs';
applySet({});
const T = TR[0], b = T.bends[0], N = T.t.N;
const k = newKart(T.t, (b.from - 50 + N) % N, ['shelby', 'zipper', 100]);
console.log('bend', b.from, 'kart idx', k.idx, 'x', k.x, k.y, 'speed', k.speed);
for (let i = 0; i < 80; i++) { stepKart(k, { steer: pursuit(k, T), gas: true, drift: false }, TICK, T.t); if (i % 10 == 0) console.log(i, k.idx, k.speed.toFixed(0), lateral(T.t, k.idx, k.x, k.y).toFixed(2)); }
