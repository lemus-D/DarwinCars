// Time lost per spin-out (room.js knock) on a synthetic straight with the real stepKart.
import { makeKart, stepKart, TICK, kartStats } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
const def = { id: 'straight', width: 230, grip: 10, theme: {}, points: [[0,0],[4000,0],[8000,0],[12000,0],[16000,0],[20000,0],[24000,0],[28000,0],[28000,6000],[0,6000]] };
const track = buildTrack(def);
const knock = (k) => { k.spin = 1.1; k.speed *= 0.35; k.boost = 0; k.drifting = false; k.driftCharge = 0; k.trickDone = 0; };
function sim(ch, kt, cc, { hit, boost }) {
  const i0 = track.nearest(5000, 0).idx;
  const k = makeKart({ id: 'p', character: ch, kart: kt, cc, x: 5000, y: 0, angle: 0, idx: i0 });
  k.speed = k.stats.maxSpeed; k.vx = k.speed;
  const xs = []; let zeroAt = null, spinEnd = null;
  for (let i = 0; i < 60 * 12; i++) {
    if (boost && i === 0) k.boost = 0.8;
    if (hit && i === 15) knock(k);
    stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, track);
    if (hit && i >= 15 && zeroAt === null && k.speed <= 1) zeroAt = (i - 15) * TICK;
    if (hit && i > 15 && spinEnd === null && k.spin <= 0) spinEnd = (i - 15) * TICK;
    xs.push(k.x);
  }
  return { xs, zeroAt, spinEnd, max: k.stats.maxSpeed };
}
for (const [ch, kt] of [['ribbit','zipper'], ['ziggy','buggy'], ['clover','tubby'], ['rumble','comet']]) for (const cc of [50, 100, 150, 200]) for (const boost of [false, true]) {
  const a = sim(ch, kt, cc, { hit: false, boost }), b = sim(ch, kt, cc, { hit: true, boost });
  const target = a.xs[60 * 9]; const j = b.xs.findIndex((x) => x >= target);
  console.log(`${ch}/${kt} ${cc}cc top ${a.max.toFixed(0)}${boost?' boosted(0.8s pad)':''}: time lost ${((j - 540) * TICK).toFixed(2)}s, speed ~0 after ${b.zeroAt?.toFixed(2)}s, spin ${b.spinEnd.toFixed(2)}s`);
}
