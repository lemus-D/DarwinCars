import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
import { makeKart, stepKart, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
const runs = ['a-shelby-meadow','b-ribbit-meadow','c-bao-canyon','d-mochi-frosty','e-clover-lagoon','f-pip-sky','g-rumble-neon'];
let all = 0, offp = 0;
for (const run of runs) {
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const L = simulate(s.cfg, s.log, { record: true }).playerLog;
  let n = 0, off = 0, ts = [];
  for (let i = 1; i < L.length; i++) if (L[i-1].dr && !L[i].dr && L[i].boost > L[i-1].boost + 0.3) { n++; if (L[i].off || L[i-1].off) { off++; ts.push(L[i].t); } }
  all += n; offp += off;
  console.log(run, 'mini-turbo payouts', n, 'paid while off road', off, ts.join(' '));
}
console.log('total', all, 'offroad', offp);
// Sugar Rush on grass
const track = buildTrack(TRACKS.find(t => t.id === 'neon'));
const i0 = 5, a = track.tangents[i0];
const k = makeKart({ id: 'k', character: 'mochi', kart: 'buggy', cc: 100, x: track.pts[i0][0] - Math.sin(a) * 3 * track.half, y: track.pts[i0][1] + Math.cos(a) * 3 * track.half, angle: a, idx: i0 });
k.speed = 150; k.rush = 6; k.boost = 1.0; let mn = 1e9, mx = 0;
for (let n = 0; n < 360; n++) { stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, track); if (n > 90) { mn = Math.min(mn, k.speed); mx = Math.max(mx, k.speed); } if (!k.offroad) console.log('left grass at', n); }
console.log('Sugar Rush on grass (lat 3), t 1.5-6s: speed min', mn.toFixed(0), 'max', mx.toFixed(0), 'offroadMax', k.stats.offroadMax.toFixed(0), 'offroad', k.offroad);
