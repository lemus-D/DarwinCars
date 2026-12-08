import { P, tracks, mkKart, COLLIDE, lateral } from './common.mjs';
import { bumpTest } from './bump.mjs';
const r = bumpTest('current', ['rumble','tubby'], ['ribbit','zipper'], 100, { T: 0.36 + 0.02 });
console.log(r.contact, r.V.vx, r.V.vy, r.V.angle, lateral(tracks.neon, r.V.idx, r.V.x, r.V.y));
for (const T of [0.38, 0.45, 0.5, 0.6, 0.8]) { const q = bumpTest('current', ['rumble','tubby'], ['ribbit','zipper'], 100, { T }); console.log(T, lateral(tracks.neon, q.V.idx, q.V.x, q.V.y).toFixed(4), q.V.speed.toFixed(1)); }
