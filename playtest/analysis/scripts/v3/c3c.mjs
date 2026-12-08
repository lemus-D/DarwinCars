import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
import { makeKart, stepKart, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
const track = buildTrack(TRACKS.find(t => t.id === 'canyon'));
function go(drift) {
  const i0 = 5, a = track.tangents[i0];
  const k = makeKart({ id: 'k', character: 'bao', kart: 'comet', cc: 150, x: track.pts[i0][0], y: track.pts[i0][1], angle: a, idx: i0 });
  const v = k.stats.maxSpeed * TUNE.boostMul; k.speed = v; k.vx = Math.cos(a) * v; k.vy = Math.sin(a) * v; k.boost = 2.0;
  const out = [];
  for (let n = 0; n < 90; n++) {
    const inp = { steer: n < 6 ? 0 : 0.6, gas: true, brake: false, drift: drift && n >= 6 };
    stepKart(k, inp, TICK, track);
    if (n % 12 === 0) out.push(`${(n*TICK).toFixed(2)}s spd ${k.speed.toFixed(0)} |v| ${Math.hypot(k.vx,k.vy).toFixed(0)} dr ${k.drifting?1:0} boost ${k.boost.toFixed(2)}`);
  }
  return out.join(' | ');
}
console.log('drift   :', go(true));
console.log('no drift:', go(false));
