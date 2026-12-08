import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
import { makeKart, stepKart, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
const track = buildTrack(TRACKS.find(t => t.id === 'neon'));
const latOf = (idx, x, y) => { const ta = track.tangents[idx], p = track.pts[idx]; return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half; };
function run({ boost, hdgDeg, react, patched, char = 'mochi', kart = 'buggy', cc = 100 }) {
  const i0 = 5, a = track.tangents[i0] + hdgDeg * Math.PI / 180;
  const k = makeKart({ id: 'k', character: char, kart, cc, x: track.pts[i0][0] - Math.sin(track.tangents[i0]) * 0.5 * track.half, y: track.pts[i0][1] + Math.cos(track.tangents[i0]) * 0.5 * track.half, angle: a, idx: i0 });
  const S = k.stats; k.prog = i0;
  const v0 = boost > 0 ? S.maxSpeed * TUNE.boostMul : S.maxSpeed;
  k.speed = v0; k.vx = Math.cos(a) * v0; k.vy = Math.sin(a) * v0; k.boost = boost;
  let maxLat = 0, offT = 0, fastDist = 0, firstOff = null, back = null, t = 0, latBoostEnd = null;
  for (let n = 0; n < 60 * 8; n++) {
    t = n * TICK;
    let steer = 0;
    if (firstOff !== null && t >= firstOff + react) steer = -1; // steer back toward the road (road is to the left)
    const px = k.x, py = k.y, hadBoost = k.boost > 0;
    stepKart(k, { steer, gas: true, brake: false, drift: false }, TICK, track);
    if (patched && k.offroad) k.speed = Math.min(k.speed, S.offroadMax);
    const lat = latOf(k.idx, k.x, k.y);
    if (k.offroad) { if (firstOff === null) firstOff = t; offT += TICK; if (k.speed > S.offroadMax * 1.02) fastDist += Math.hypot(k.x - px, k.y - py); }
    if (hadBoost && k.boost <= 0) latBoostEnd = lat;
    maxLat = Math.max(maxLat, lat);
    if (firstOff !== null && !k.offroad && back === null && t > firstOff) { back = t; break; }
  }
  return `maxLat ${maxLat.toFixed(2)} (${((maxLat - 1) * track.half).toFixed(0)}u past edge), grass ${offT.toFixed(2)}s, ${fastDist.toFixed(0)}u on grass above cap ${k.stats.offroadMax.toFixed(0)}`;
}
console.log('neon half', track.half);
for (const hdg of [15, 30, 45]) for (const react of [0.25, 0.5, 1.0]) {
  const rows = [];
  for (const [name, b] of [['no boost (top speed)', 0], ['pad 0.8', 0.8], ['orange 1.2', 1.2]]) {
    rows.push(`   ${name.padEnd(22)} current: ${run({ boost: b, hdgDeg: hdg, react, patched: false })}`);
    if (b) rows.push(`   ${''.padEnd(22)} cap-respected: ${run({ boost: b, hdgDeg: hdg, react, patched: true })}`);
  }
  console.log(`exit heading ${hdg}deg right, steer -1 after ${react}s on grass:`); console.log(rows.join('\n'));
}
