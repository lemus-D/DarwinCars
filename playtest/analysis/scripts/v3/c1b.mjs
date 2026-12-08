import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
import { makeKart, stepKart, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
const latOf = (track, idx, x, y) => { const ta = track.tangents[idx], p = track.pts[idx]; return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half; };
for (const tid of ['frosty', 'meadow', 'canyon', 'neon']) {
  const def = TRACKS.find(t => t.id === tid); if (!def) continue;
  const track = buildTrack(def);
  for (const z of track.zones.filter(z => z.kind === 'glide')) {
    const out = [];
    for (const lat0 of [0, 0.9, 1.1, 1.5, 2.0, 2.27, 2.5, 3.0, 3.5, 4.0]) {
      const i0 = z.from - 15; const a = track.tangents[i0];
      const k = makeKart({ id: 'k', character: 'mochi', kart: 'buggy', cc: 100, x: track.pts[i0][0] - Math.sin(a) * lat0 * track.half, y: track.pts[i0][1] + Math.cos(a) * lat0 * track.half, angle: a, idx: i0 });
      k.prog = i0; k.speed = 150; k.vx = Math.cos(a) * 150; k.vy = Math.sin(a) * 150;
      let res = 'no launch', prevOff = 0, prevSpd = 0;
      for (let t = 0; t < 600; t++) {
        // steer to hold the lateral line (simple P controller on heading) until launch
        const ev = stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, track);
        if (ev === 'glide') { res = `LAUNCH at lat ${latOf(track, k.idx, k.x, k.y).toFixed(2)} (wasOff ${prevOff}) spd ${prevSpd.toFixed(0)}->${k.speed.toFixed(0)}`; 
          // follow to landing
          let tl = 0; while (k.mode === 'air' && tl < 1200) { stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, track); tl++; }
          res += ` | lands t+${(tl*TICK).toFixed(2)}s lat ${latOf(track, k.idx, k.x, k.y).toFixed(2)} spd ${k.speed.toFixed(0)}`; break; }
        if (ev === 'respawn') { res = `respawn (placeAt) at t=${(t*TICK).toFixed(2)}`; break; }
        prevOff = k.offroad ? 1 : 0; prevSpd = k.speed;
        if (k.idx > z.from + 20) { res = `passed zone without launch, lat ${latOf(track, k.idx, k.x, k.y).toFixed(2)}`; break; }
      }
      out.push(`  lat0 ${lat0}: ${res}`);
    }
    console.log(tid, 'glide', z.from, z.to, 'half', track.half); console.log(out.join('\n'));
  }
}
