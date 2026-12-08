import fs from 'fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync('/home/user/DarwinCars/playtest/runs/d-mochi-frosty/session.json'));
const sim = simulate(s.cfg, s.log, { record: true });
const { track, playerLog } = sim;
console.log('half', track.half, 'zones', track.zones.map(z=>[z.kind,z.from,z.to]));
for (const r of playerLog) if (r.t > 3.2 && r.t < 4.3) {
  const n = track.nearest(r.x, r.y, -1);
  console.log(r.t, 'spd', r.spd, 'lat', r.lat, 'off', r.off, r.mode, 'idx', r.idx, 'trueNearest', n.idx, 'dist/half', (n.dist/track.half).toFixed(2), 'z', r.z, 'boost', r.boost);
}
// all glide launches: lateral at launch
let prev = null;
for (const r of playerLog) { if (prev && prev.mode!=='air' && r.mode==='air') console.log('LAUNCH t', r.t, 'prev lat', prev.lat, 'prev off', prev.off, 'spd', r.spd); prev = r; }
