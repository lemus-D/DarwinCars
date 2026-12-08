// Road vs water: same kart, same input (full stick for D seconds at top speed, then centred), real stepKart.
import { makeKart, stepKart, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
const deg = (r) => r * 180 / Math.PI;
const mkTrack = (water, grip) => buildTrack({ id: 'st', width: 250, grip, theme: {}, zones: { water: water ? [[0.05, 0.4]] : [] }, points: [[0,0],[4000,0],[8000,0],[12000,0],[16000,0],[20000,0],[24000,0],[28000,0],[28000,6000],[0,6000]] });
function test(ch, kt, cc, water, D, steer = 1, grip = 9) {
  const track = mkTrack(water, grip);
  const k = makeKart({ id: 'p', character: ch, kart: kt, cc, x: 6000, y: 0, angle: 0, idx: track.nearest(6000, 0).idx });
  // settle at top speed going straight
  for (let i = 0; i < 180; i++) stepKart(k, { steer: 0, gas: true }, TICK, track);
  const a0 = k.angle, y0 = k.y, v0 = k.speed, mode = k.mode;
  let maxSlip = 0, yawAtRelease = 0, velDirRelease = 0;
  const n = Math.round(D / TICK);
  for (let i = 0; i < n + 60; i++) {
    stepKart(k, { steer: i < n ? steer : 0, gas: true }, TICK, track);
    const vdir = Math.atan2(k.vy, k.vx);
    const slip = Math.abs(deg(Math.atan2(Math.sin(k.angle - vdir), Math.cos(k.angle - vdir))));
    maxSlip = Math.max(maxSlip, slip);
    if (i === n - 1) { yawAtRelease = deg(k.angle - a0); velDirRelease = deg(vdir); }
  }
  const vdirEnd = deg(Math.atan2(k.vy, k.vx));
  return { mode, v0: v0.toFixed(0), yaw: yawAtRelease.toFixed(1), yawEnd: deg(k.angle - a0).toFixed(1), velDirRelease: velDirRelease.toFixed(1), vdirEnd: vdirEnd.toFixed(1), maxSlip: maxSlip.toFixed(1), lat: (k.y - y0).toFixed(0) };
}
console.log('TUNE water:', { waterTurn: TUNE.waterTurn, waterGrip: TUNE.waterGrip, waterSpeed: TUNE.waterSpeed });
for (const [ch, kt, cc] of [['clover', 'tubby', 100], ['ziggy', 'buggy', 100], ['rumble', 'comet', 200]]) for (const D of [0.2, 0.4]) for (const s of [1, 0.5]) {
  const r = test(ch, kt, cc, false, D, s), w = test(ch, kt, cc, true, D, s);
  console.log(`${ch}/${kt} ${cc}cc steer=${s} for ${D}s | ROAD v=${r.v0} yaw@release ${r.yaw}deg (yaw after +1s centred ${r.yawEnd}), path dir@release ${r.velDirRelease}, max slip ${r.maxSlip}deg, lateral after ${D + 1}s ${r.lat}u | WATER(${w.mode}) v=${w.v0} yaw ${w.yaw} (${w.yawEnd}), path dir ${w.velDirRelease}, max slip ${w.maxSlip}, lateral ${w.lat}u`);
}
