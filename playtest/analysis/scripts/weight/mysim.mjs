// copy of tools/playtest/sim.mjs simulate() setup, plus per-tick capture of every kart and tick-exact bump events
import { Room, PROTOCOL } from '/home/user/DarwinCars/src/shared/room.js';
import { TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { CHARACTERS, KARTS, SKINS, BOT_NAMES } from '/home/user/DarwinCars/src/shared/data.js';
import { mulberry32 } from '/home/user/DarwinCars/src/shared/track.js';
export function run(cfg, log) {
  Math.random = mulberry32(cfg.seed >>> 0);
  const room = new Room({ send: () => {}, broadcast: () => {} });
  room.onConnect('me');
  room.onMessage('me', JSON.stringify({ t: 'hello', v: PROTOCOL, name: cfg.name || 'You', character: cfg.character, kart: cfg.kart, skin: cfg.skin || 'cherry' }));
  const rnd = mulberry32((cfg.seed >>> 0) ^ 0x9e3779b9);
  const pickR = (l) => l[Math.floor(rnd() * l.length)];
  for (let i = 0; i < (cfg.bots ?? 5); i++) room.onMessage('me', JSON.stringify({ t: 'add-bot', name: BOT_NAMES[i % BOT_NAMES.length], character: pickR(CHARACTERS).id, kart: pickR(KARTS).id, skin: pickR(SKINS).id }));
  room.onMessage('me', JSON.stringify({ t: 'config', trackId: cfg.track, laps: cfg.laps, cc: cfg.cc }));
  room.onMessage('me', JSON.stringify({ t: 'start' }));
  room.stopLoop();
  const R = room.race, track = R.track;
  while (room.phase === 'countdown') room.step();
  const lat = (k) => { const ta = track.tangents[k.idx], p = track.pts[k.idx]; return (-(k.x - p[0]) * Math.sin(ta) + (k.y - p[1]) * Math.cos(ta)) / track.half; };
  const ticks = [], bumps = [];
  let seq = 0;
  for (const seg of log) {
    if (room.phase !== 'race') break;
    const n = Math.max(1, Math.round(seg.dur / TICK));
    for (let i = 0; i < n && room.phase === 'race'; i++) {
      const tap = seg.item && i < 3;
      const flags = (seg.gas ? 1 : 0) | (seg.brake ? 2 : 0) | (seg.drift ? 4 : 0) | (tap ? 8 : 0);
      room.inputs(room.players.get('p1'), [[++seq, seg.steer, flags]]);
      const ev = R.events, tk = R.raceTick + 1;
      const orig = ev.push;
      ev.push = function (e) { if (e.e === 'bump') bumps.push({ tick: tk, a: e.a, b: e.b }); return Array.prototype.push.call(this, e); };
      room.step();
      const snap = {};
      for (const k of R.karts.values()) snap[k.id] = { x: k.x, y: k.y, spd: k.speed, vx: k.vx, vy: k.vy, lat: lat(k), prog: k.prog, idx: k.idx, off: k.offroad, boost: k.boost, spin: k.spin, a: k.angle, mass: k.stats.mass };
      ticks.push({ tick: R.raceTick, inp: { ...seg }, k: snap });
    }
  }
  return { room, R, track, ticks, bumps };
}
