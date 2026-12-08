// copy of tools/playtest/sim.mjs simulate() with extra per-tick fields (hop, driftT, slip angle, segment index)
import { Room, PROTOCOL } from '/home/user/DarwinCars/src/shared/room.js';
import { TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
import { CHARACTERS, KARTS, SKINS, BOT_NAMES } from '/home/user/DarwinCars/src/shared/data.js';
import { mulberry32 } from '/home/user/DarwinCars/src/shared/track.js';
import fs from 'fs';
export { TUNE, TICK };
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function load(run){ return JSON.parse(fs.readFileSync(`/home/user/DarwinCars/playtest/runs/${run}/session.json`,'utf8')); }
export function simulate(cfg, log) {
  Math.random = mulberry32(cfg.seed >>> 0);
  const room = new Room({ send: () => {}, broadcast: () => {} });
  const ME='me';
  room.onConnect(ME);
  room.onMessage(ME, JSON.stringify({ t: 'hello', v: PROTOCOL, name: cfg.name || 'You', character: cfg.character, kart: cfg.kart, skin: cfg.skin || 'cherry' }));
  const rnd = mulberry32((cfg.seed >>> 0) ^ 0x9e3779b9);
  const pickR = (l) => l[Math.floor(rnd() * l.length)];
  for (let i = 0; i < (cfg.bots ?? 5); i++) room.onMessage(ME, JSON.stringify({ t: 'add-bot', name: BOT_NAMES[i % BOT_NAMES.length], character: pickR(CHARACTERS).id, kart: pickR(KARTS).id, skin: pickR(SKINS).id }));
  room.onMessage(ME, JSON.stringify({ t: 'config', trackId: cfg.track, laps: cfg.laps, cc: cfg.cc }));
  room.onMessage(ME, JSON.stringify({ t: 'start' }));
  room.stopLoop();
  const R = room.race, track = R.track, me = R.karts.get('p1');
  let seq = 0;
  while (room.phase === 'countdown') room.step();
  const L = [];
  log.forEach((seg, si) => {
    if (room.phase !== 'race') return;
    const n = Math.max(1, Math.round(seg.dur / TICK));
    for (let i = 0; i < n && room.phase === 'race'; i++) {
      const tap = seg.item && i < 3;
      const flags = (seg.gas ? 1 : 0) | (seg.brake ? 2 : 0) | (seg.drift ? 4 : 0) | (tap ? 8 : 0);
      const pre = { dr: me.drifting, dc: me.driftCharge, spd: me.speed, hop: me.hop };
      room.inputs(room.players.get('p1'), [[++seq, seg.steer, flags]]);
      room.step();
      const ta = track.tangents[me.idx], p = track.pts[me.idx];
      const lat = (-(me.x - p[0]) * Math.sin(ta) + (me.y - p[1]) * Math.cos(ta)) / track.half;
      L.push({ t: +(R.raceTick*TICK).toFixed(3), si, i, st: seg.steer, db: seg.drift?1:0, gas: seg.gas?1:0, br: seg.brake?1:0,
        spd: me.speed, cls: me.stats.cls, hop: me.hop, dr: me.drifting?1:0, dd: me.driftDir, dc: me.driftCharge, dT: me.driftT,
        a: me.angle, hdg: angDiff(me.angle, ta), slip: angDiff(me.angle, Math.atan2(me.vy, me.vx)), lat, off: me.offroad?1:0, mode: me.mode,
        spin: me.spin, boost: me.boost, pre });
    }
  });
  return { L, me, track, room };
}
