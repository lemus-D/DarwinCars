// CPU racers (real botInput) alone on each track: lap-2 time and off-road time per drift set
import { TICK, makeKart, stepKart, trackEffects, botInput } from './physx.js';
import { TR, applySet } from './lab.mjs';
import { SETS } from './sets.mjs';
import { mulberry32 } from '/home/user/DarwinCars/src/shared/track.js';
const sets = process.argv[2].split(',');
for (const cc of [150, 200]) for (const s of sets) {
  applySet(SETS[s]);
  let tot = 0, off = 0, drifts = 0;
  for (const T of TR) for (const [ch, kt] of [['shelby', 'zipper'], ['ribbit', 'zipper'], ['rumble', 'tubby']]) {
    Math.random = mulberry32(7);
    const p = T.t.at(0, 0);
    const k = makeKart({ id: 'b', character: ch, kart: kt, cc, isBot: true, x: p.x, y: p.y, angle: p.angle, idx: p.idx });
    k.ai.lane = 0; k.ai.rubber = 1;
    let t = 0, t1 = null, wasD = false;
    while (k.prog < 2 * T.t.N && t < 300) {
      stepKart(k, botInput(k, T.t, t), TICK, T.t); trackEffects(k, T.t); t += TICK;
      if (t1 === null && k.prog >= T.t.N) t1 = t;
      if (t1 !== null) { if (k.offroad) off += TICK; if (k.drifting && !wasD) drifts++; }
      wasD = k.drifting;
    }
    tot += t - t1;
  }
  console.log(`${cc}cc ${s}: CPU lap-2 sum over 6 tracks x 3 karts ${tot.toFixed(1)} s, off-road ${off.toFixed(1)} s, drifts ${drifts}`);
}
