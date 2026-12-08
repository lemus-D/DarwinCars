import fs from 'node:fs';
import { Room } from '/home/user/DarwinCars/src/shared/room.js';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
import { TICK } from '/home/user/DarwinCars/src/shared/physics.js';
let cur;
const origAdd = Room.prototype.addHazard, origKnock = Room.prototype.knock;
Room.prototype.addHazard = function (h) { if (h.kind === 'oil') cur.oils.push({ seq: this.race.hazardSeq, owner: h.owner, t: +(this.race.raceTick*TICK).toFixed(2), x: Math.round(h.x), y: Math.round(h.y) }); return origAdd.call(this, h); };
Room.prototype.knock = function (k, x, y, kind) { if (k.id === 'p1') { const others=[...this.race.karts.values()].filter(o=>o!==k).map(o=>({id:o.id,name:o.name,rush:+o.rush.toFixed(2),d:Math.round(Math.hypot(o.x-k.x,o.y-k.y)), rel: o.prog-k.prog, z:o.z})); cur.knocks.push({ t: +(this.race.raceTick*TICK).toFixed(3), kind, x, y, kx:k.x, ky:k.y, shield:k.shield, others: others.filter(o=>o.d<120) }); } return origKnock.call(this, k, x, y, kind); };
for (const run of process.argv.slice(2)) {
  cur = { oils: [], knocks: [] };
  const s = JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`));
  const sim = simulate(s.cfg, s.log, { record: false });
  console.log('===', run);
  for (const kn of cur.knocks) {
    console.log(JSON.stringify(kn));
    if (kn.kind === 'oil') { const o = cur.oils.find(o => Math.abs(o.x - kn.x) <= 1 && Math.abs(o.y - kn.y) <= 1); console.log('  oil dropped by', o?.owner, 'at t', o?.t); }
  }
}
