import { makeKart, stepKart, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
const def = { id: 'straight', width: 230, grip: 10, theme: {}, points: [[0,0],[4000,0],[8000,0],[12000,0],[16000,0],[20000,0],[24000,0],[28000,0],[28000,6000],[0,6000]] };
const track = buildTrack(def);
const k = makeKart({ id: 'p', character: 'ziggy', kart: 'buggy', cc: 100, x: 2000, y: 0, angle: 0, idx: track.nearest(2000,0).idx });
k.speed = k.stats.maxSpeed; k.vx = k.speed; k.boost = 0.8;
for (let i = 0; i < 600; i++) { stepKart(k, { steer: 0, gas: true }, TICK, track); if (i % 60 === 0) console.log(i, k.x.toFixed(0), k.y.toFixed(0), k.speed.toFixed(0), k.idx, k.boost.toFixed(2)); }
