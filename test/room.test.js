// Race-host tests: a full race with bots, plus the cheat-protection rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, PROTOCOL } from '../src/shared/room.js';
import { sillyName, tagText, BOT_NAME_MAX, TAG_MAX } from '../src/shared/names.js';
import { TICK } from '../src/shared/physics.js';
import * as physics from '../src/shared/physics.js';
const stepKartOnce = (room, k) => physics.stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, room.race.track);

function harness(fixedHost) {
  const inbox = {};
  const room = new Room({
    send: (id, d) => (inbox[id] ||= []).push(JSON.parse(d)),
    broadcast: (d) => { for (const id of room.clients.keys()) (inbox[id] ||= []).push(JSON.parse(d)); },
  }, fixedHost);
  const join = (id, name) => { room.onConnect(id); room.onMessage(id, JSON.stringify({ t: 'hello', v: PROTOCOL, name, character: 'pip', skin: 'gold' })); };
  const last = (id, t) => [...(inbox[id] || [])].reverse().find((m) => m.t === t);
  const run = (seconds) => { for (let i = 0; i < seconds / TICK; i++) room.step(); };
  return { room, inbox, join, last, run };
}
const send = (room, id, msg) => room.onMessage(id, JSON.stringify(msg));

test('full 1-lap race with bots ends with results', () => {
  const { room, join, last, run } = harness();
  join('a', 'Ann');
  send(room, 'a', { t: 'add-bot', name: 'Zoomer', character: 'bolt', skin: 'ocean' });
  send(room, 'a', { t: 'add-bot', name: 'Skid', character: 'mochi', skin: 'lime' });
  send(room, 'a', { t: 'config', laps: 1, trackId: 'canyon' });
  send(room, 'a', { t: 'start' });
  room.stopLoop(); // drive the clock by hand
  assert.equal(room.phase, 'countdown');
  // Ann holds the gas but doesn't steer, so she won't finish; bots should
  let seq = 0;
  for (let s = 0; s < 110 / TICK && room.phase !== 'results'; s++) {
    if (s % 2 === 0) send(room, 'a', { t: 'in', i: [[++seq, 0, 1], [++seq, 0, 1]] });
    room.step();
  }
  const res = last('a', 'results');
  assert.ok(res, 'results were sent');
  assert.equal(res.standings.length, 3);
  assert.equal(res.standings[0].time > 0, true, 'winner has a time');
  assert.equal(res.standings.at(-1).name, 'Ann', 'non-steering human is last');
  assert.equal(res.standings.at(-1).time, null);
});

test('guests cannot use host commands, and bad input is clamped', () => {
  const { room, join, run } = harness();
  join('a', 'Host'); join('b', 'Guest');
  send(room, 'b', { t: 'config', laps: 5 });
  send(room, 'b', { t: 'start' });
  assert.equal(room.laps, 3);
  assert.equal(room.phase, 'lobby');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  run(5); // past countdown
  const k = room.race.karts.get(room.clients.get('b'));
  send(room, 'b', { t: 'in', i: [[1, 999, 1]] });
  room.step();
  assert.equal(k.input.steer, 1, 'steer clamped to 1');
  // replayed / old sequence numbers are ignored
  send(room, 'b', { t: 'in', i: [[1, -1, 1]] });
  assert.equal(k.queue.length, 0);
  // flooding can't bank more than a few ticks of input
  send(room, 'b', { t: 'in', i: Array.from({ length: 50 }, (_, n) => [10 + n, 0, 1]) });
  assert.ok(k.queue.length <= 8);
});

test('positions come only from the host simulation', () => {
  const { room, join } = harness();
  join('a', 'Host');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  const k = room.race.karts.get(room.clients.get('a'));
  const before = { x: k.x, y: k.y, prog: k.prog };
  // a forged state / finish message does nothing
  send(room, 'a', { t: 'state', id: k.id, x: 99999, y: 99999, prog: 1e6 });
  send(room, 'a', { t: 'finish', id: k.id, time: 1 });
  room.step();
  assert.deepEqual({ x: k.x, y: k.y, prog: k.prog }, before);
  assert.equal(k.finished, false);
});

test('using an item you do not hold does nothing', () => {
  const { room, join, run } = harness();
  join('a', 'Host');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  run(4.1);
  const R = room.race;
  send(room, 'a', { t: 'in', i: [[1, 0, 8]] });
  room.step();
  assert.equal(R.hazards.size, 0);
  const k = R.karts.get(room.clients.get('a'));
  assert.equal(k.boost, 0);
});

test('cutting across the grass earns no progress', () => {
  const { room, join } = harness();
  join('a', 'Host');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  const R = room.race;
  const k = R.karts.get(room.clients.get('a'));
  const prog = k.prog;
  // teleport the kart halfway round the track (as a shortcut would)
  const far = R.track.pts[Math.floor(R.track.N / 3)];
  k.x = far[0]; k.y = far[1];
  room.phase = 'race';
  room.step();
  assert.ok(Math.abs(k.prog - prog) < 5, 'progress did not jump');
});

// ---------------------------------------------------------------- v4: kart, items, zones
const racing = (opts = {}) => {
  const h = harness();
  h.join('a', 'Host');
  if (opts.bots) for (let i = 0; i < opts.bots; i++) send(h.room, 'a', { t: 'add-bot' });
  if (opts.track) send(h.room, 'a', { t: 'config', trackId: opts.track, laps: 1 });
  send(h.room, 'a', { t: 'start' });
  h.room.stopLoop();
  h.run(4.1);
  const R = h.room.race;
  return { ...h, R, me: R.karts.get(h.room.clients.get('a')) };
};

test('kart field is validated, carried in the lobby and the race-start grid', () => {
  const { room, inbox, last } = harness();
  const join = (id, kart) => { room.onConnect(id); room.onMessage(id, JSON.stringify({ t: 'hello', v: PROTOCOL, name: id, character: 'pip', kart, skin: 'gold' })); };
  join('a', 'comet'); join('b', 'not-a-kart');
  const lobby = last('a', 'lobby');
  assert.equal(lobby.players.find((p) => p.name === 'a').kart, 'comet');
  assert.equal(lobby.players.find((p) => p.name === 'b').kart, 'buggy', 'bad kart falls back to the first kart');
  send(room, 'b', { t: 'profile', name: 'b', character: 'pip', kart: 'tubby', skin: 'gold' });
  assert.equal(last('a', 'lobby').players.find((p) => p.name === 'b').kart, 'tubby');
  send(room, 'b', { t: 'profile', kart: { evil: 1 } });
  assert.equal(last('a', 'lobby').players.find((p) => p.name === 'b').kart, 'tubby', 'junk is ignored');
  send(room, 'a', { t: 'add-bot' });
  assert.ok(last('a', 'lobby').players.find((p) => p.isBot).kart, 'bots get a kart');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  const start = last('a', 'race-start');
  assert.ok(start.grid.every((p) => typeof p.kart === 'string'));
  const k = room.race.karts.get(room.clients.get('a'));
  assert.equal(k.kart, 'comet');
  assert.equal(k.stats.maxSpeed > 360, true);
  assert.ok(PROTOCOL >= 3);
});

test('a bubble shield blocks one hit, then the next one lands', () => {
  const { room, R, me } = racing();
  me.shield = 8;
  room.addHazard({ kind: 'oil', x: me.x, y: me.y, z: 0, vx: 0, vy: 0, owner: 'someone-else', life: 40 });
  room.hazards();
  assert.equal(me.spin, 0, 'not spun');
  assert.equal(me.shield, 0, 'shield popped');
  assert.ok(R.events.some((e) => e.e === 'block' && e.id === me.id));
  assert.equal(R.hazards.size, 0);
  room.addHazard({ kind: 'oil', x: me.x, y: me.y, z: 0, vx: 0, vy: 0, owner: 'someone-else', life: 40 });
  room.hazards();
  assert.ok(me.spin > 0, 'second hit spins');
});

test('airborne karts cannot be hit', () => {
  const { room, R, me } = racing();
  me.mode = 'air'; me.z = 100;
  room.addHazard({ kind: 'zap', x: me.x, y: me.y, z: 14, vx: 0, vy: 0, owner: 'x', life: 2 });
  room.hazards();
  assert.equal(me.spin, 0);
  assert.equal(R.hazards.size, 1);
});

test('all items work, and rolls only use items from the odds table', () => {
  const { room, R, me, last, inbox } = racing({ bots: 2 });
  let seq = 0;
  const use = (item) => { me.item = item; me.rolling = 0; me.itemCooldown = 0; me.itemHeld = false; send(room, 'a', { t: 'in', i: [[++seq, 0, 8]] }); room.step(); send(room, 'a', { t: 'in', i: [[++seq, 0, 0]] }); room.step(); };
  // put the human last so every item has someone ahead
  for (const o of R.karts.values()) if (o !== me) o.prog = me.prog + 60;
  use('bubble'); assert.ok(me.shield > 7);
  me.shield = 0;
  let n = R.hazardSeq; use('bee'); assert.ok(R.hazardSeq > n, 'a bee was launched');
  n = R.hazardSeq; use('cloud'); assert.ok(R.hazardSeq > n, 'cloud summoned');
  use('magnet'); assert.ok(me.magnet > 2 && me.boost > 0);
  use('turbo'); assert.ok(me.boost > 1);
  n = R.hazardSeq; use('oil'); assert.ok(R.hazardSeq > n, 'oil dropped');
  n = R.hazardSeq; use('zap'); assert.ok(R.hazardSeq > n, 'zap fired');
  const evs = new Set([...R.events, ...inbox.a.filter((m) => m.t === 'snap').flatMap((m) => m.ev)].map((e) => e.e));
  for (const e of ['shield', 'bee', 'cloud', 'magnet', 'boost', 'zap']) assert.ok(evs.has(e), `event ${e}`);
  // hazards go out as [id, kind, x, y, z]
  room.snapshot();
  const snap = last('a', 'snap');
  assert.ok(snap.h.every((h) => h.length === 5 && typeof h[1] === 'string'));
  assert.ok(snap.k[0].length > 0);
  // rolls
  const seen = new Set();
  for (let i = 0; i < 400; i++) seen.add(room.rollItem(me));
  for (const it of seen) assert.ok(['turbo', 'triple', 'oil', 'zap', 'bubble', 'bee', 'magnet', 'cloud', 'bomb', 'rush', 'spring'].includes(it));
  me.prog = R.karts.size * 100 + 1e6; // leader: no rival items
  for (let i = 0; i < 300; i++) assert.ok(!['bee', 'magnet', 'cloud', 'triple', 'rush'].includes(room.rollItem(me)));
});

test('new items: the bomb bursts and spins out racers nearby, Sugar Rush shrugs off hits, the spring jumps', () => {
  const { room, R, me } = racing({ bots: 1 });
  const bot = [...R.karts.values()].find((k) => k !== me);
  // bomb: lands next to the bot and goes off after its fuse
  room.addHazard({ kind: 'bomb', x: bot.x, y: bot.y, z: 30, vz: 0, vx: 0, vy: 0, owner: me.id, life: 4, idx: bot.idx });
  for (let i = 0; i < 90 && bot.spin <= 0; i++) { bot.speed = 0; bot.vx = 0; bot.vy = 0; room.hazards(); }
  assert.ok(bot.spin > 0, 'bomb hit');
  assert.ok(R.events.some((e) => e.e === 'boom'));
  // rush: a zap passes through harmlessly
  bot.spin = 0; bot.rush = 3;
  room.addHazard({ kind: 'zap', x: bot.x, y: bot.y, z: 14, vx: 0, vy: 0, owner: me.id, life: 2, idx: bot.idx });
  room.hazards();
  assert.equal(bot.spin, 0, 'rush is immune');
  // spring: a big jump that clears oil
  bot.rush = 0; bot.spring = 1.05;
  for (let i = 0; i < 20; i++) stepKartOnce(room, bot);
  assert.ok(bot.z > 10, 'springing kart is off the ground');
  room.addHazard({ kind: 'oil', x: bot.x, y: bot.y, z: 0, vx: 0, vy: 0, owner: me.id, life: 40 });
  room.hazards();
  assert.equal(bot.spin, 0, 'jumped over the oil');
});

test('gliders can be hit in the air, and bump each other', () => {
  const { room, R, me } = racing({ track: 'sky', bots: 1 });
  const bot = [...R.karts.values()].find((k) => k !== me);
  for (const k of [me, bot]) { k.mode = 'air'; k.z = 120; }
  bot.x = me.x + 10; bot.y = me.y;
  room.addHazard({ kind: 'zap', x: bot.x, y: bot.y, z: 134, vx: 0, vy: 0, owner: 'nobody', life: 2 });
  const hz = R.hazards.get(R.hazardSeq - 1); hz.idx = -1;
  // keep it at glider height for this check (no glide zone under the start line)
  room.groundAt = () => 120;
  room.hazards();
  assert.ok(bot.spin > 0 || me.spin > 0, 'a glider was hit');
  const { collide } = physics;
  me.x = bot.x - 20; me.y = bot.y;
  assert.ok(collide(me, bot), 'gliders at the same height bump');
});

test('the bee spins the racer ahead and the cloud slows the leader', () => {
  const { room, R, me } = racing({ bots: 1 });
  const bot = [...R.karts.values()].find((k) => k !== me);
  bot.prog = me.prog + 30;
  room.addHazard({ kind: 'bee', x: bot.x - 60, y: bot.y, z: 24, vx: 0, vy: 0, owner: me.id, target: bot.id, life: 7 });
  for (let i = 0; i < 60 && bot.spin <= 0; i++) { bot.speed = 0; room.hazards(); }
  assert.ok(bot.spin > 0, 'bee hit');
  bot.spin = 0; bot.slow = 0;
  room.addHazard({ kind: 'cloud', x: bot.x, y: bot.y, z: 90, vx: 0, vy: 0, owner: me.id, target: bot.id, life: 4 });
  room.hazards();
  assert.ok(bot.slow > 0, 'cloud slows its target');
});

test('glide and splash events reach the host event queue, snapshots carry z and mode', () => {
  const { room, R, me, last } = racing({ track: 'sky' });
  const zone = R.track.zones[0];
  const g = R.track.pts[zone.from + 2];
  me.x = g[0]; me.y = g[1]; me.idx = zone.from - 2; me.prog = me.idx; me.angle = R.track.tangents[zone.from]; me.speed = 300;
  room.step();
  assert.ok(R.events.some((e) => e.e === 'glide' && e.id === me.id));
  assert.equal(me.mode, 'air');
  room.snapshot();
  const row = last('a', 'snap').k.find((r) => r[0] === me.id);
  assert.ok(row.includes(2), 'mode code in snapshot');
});

test('bots on every course finish and use their own stats', () => {
  for (const id of ['meadow', 'canyon', 'frosty', 'neon', 'lagoon', 'sky']) {
    const { room, R } = racing({ bots: 3, track: id });
    const bots = [...R.karts.values()].filter((k) => k.isBot);
    for (let s = 0; s < 80 / TICK && bots.some((b) => !b.finished); s++) room.step();
    assert.ok(bots.every((b) => b.finished), `${id}: all bots finished`);
    for (const b of bots) assert.equal(b.stats.maxSpeed > 300, true);
  }
});

test('bot rubber banding: bots far behind the lead human get a boost, bots far ahead ease off', () => {
  const { room, R, me } = racing({ bots: 2 });
  const [b1, b2] = [...R.karts.values()].filter((k) => k.isBot);
  me.prog += 200; // human far ahead of b1 and b2
  b2.prog = me.prog + 200; // b2 far ahead of the human
  room.step();
  assert.ok(b1.ai.rubber > 1 && b1.ai.rubber <= 1.05);
  assert.ok(b2.ai.rubber < 1 && b2.ai.rubber >= 0.95);
});

test('engine class: host picks it, it reaches every kart and the grid, guests and bad values are ignored', () => {
  const { room, join, last } = harness();
  join('a', 'Host'); join('b', 'Guest');
  send(room, 'b', { t: 'config', cc: 200 });
  assert.equal(room.cc, 100, 'guest cannot change the class');
  send(room, 'a', { t: 'config', cc: 77 });
  assert.equal(room.cc, 100, 'unknown class ignored');
  send(room, 'a', { t: 'config', cc: 150 });
  assert.equal(last('b', 'lobby').cc, 150);
  send(room, 'a', { t: 'add-bot', name: 'Zoomer' });
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  assert.equal(last('b', 'race-start').cc, 150);
  for (const k of room.race.karts.values()) assert.equal(k.stats.cls, 1.15);
  const bot = [...room.race.karts.values()].find((k) => k.isBot);
  assert.equal(bot.ai.level, 2);
});

test('forgiving hazards: your own oil never gets you, a hop clears oil, Sugar Rush barges instead of spinning', () => {
  const { room, R, me } = racing({ bots: 1 });
  const bot = [...R.karts.values()].find((k) => k !== me);
  // own oil, long after dropping it
  room.addHazard({ kind: 'oil', x: me.x, y: me.y, z: 0, vx: 0, vy: 0, owner: me.id, life: 20 });
  for (const h of R.hazards.values()) h.age = 15;
  room.hazards();
  assert.equal(me.spin, 0, 'own oil is harmless');
  R.hazards.clear();
  // a hop at its peak sails over someone else's oil
  me.z = 9;
  room.addHazard({ kind: 'oil', x: me.x, y: me.y, z: 0, vx: 0, vy: 0, owner: bot.id, life: 20 });
  room.hazards();
  assert.equal(me.spin, 0, 'hopped over');
  me.z = 0;
  room.hazards();
  assert.ok(me.spin > 0 && me.spin <= 0.8, 'on the ground it spins, briefly');
  assert.ok(me.speed >= 0, 'speed kept');
  // Sugar Rush contact: shoved and slowed, never spun
  me.spin = 0; me.speed = 300; bot.rush = 3; bot.x = me.x + 30; bot.y = me.y; bot.z = 0; bot.mode = me.mode;
  room.step();
  assert.equal(me.spin, 0, 'no spin-out from a rush kart');
  assert.ok(R.events.some((e) => e.e === 'barged' && e.id === me.id) || me.speed < 300, 'barged aside');
});

test('a boost on the grass is a little slower than on the road, and a drift released on the grass still pays', async () => {
  const { stepKart: step, makeKart: mk, TICK: T } = await import('../src/shared/physics.js');
  const { buildTrack } = await import('../src/shared/track.js');
  const { TRACKS } = await import('../src/shared/data.js');
  const track = buildTrack(TRACKS[0]);
  const p = track.pts[40], a = track.tangents[40];
  // put the kart well off to the side of the road
  const k = mk({ id: 'g', character: 'ziggy', kart: 'buggy', x: p[0] - Math.sin(a) * track.half * 2.5, y: p[1] + Math.cos(a) * track.half * 2.5, angle: a, idx: 40 });
  k.speed = 500; k.boost = 1;
  for (let i = 0; i < 30; i++) step(k, { steer: 0, gas: true, brake: false, drift: false }, T, track);
  assert.ok(k.offroad);
  assert.ok(k.speed > k.stats.maxSpeed && k.speed < k.stats.maxSpeed * 1.5, `boost on grass is a bit below boost speed (${k.speed.toFixed(0)})`);
  k.boost = 0; k.drifting = true; k.driftDir = 1; k.driftCharge = 1.5; k.speed = 300;
  step(k, { steer: 0, gas: true, brake: false, drift: false }, T, track);
  assert.equal(k.drifting, false);
  assert.ok(k.boost > 0, 'mini-turbo pays out on the grass too');
});

// ---------------------------------------------------------------- Grand Prix
// Ann races with two bots and doesn't steer, so she finishes last (DNF) every race.
function gpRace(room, run) {
  room.onMessage('a', JSON.stringify({ t: 'start' }));
  room.stopLoop();
  for (let s = 0; s < 140 / TICK && room.phase !== 'results'; s++) room.step();
}

test('grand prix: points carry over, the leader starts at the back, and the cup ends after the last course', () => {
  const { room, join, last, inbox } = harness();
  join('a', 'Ann');
  send(room, 'a', { t: 'add-bot', name: 'Zoomer', character: 'pip', skin: 'ocean' });
  send(room, 'a', { t: 'add-bot', name: 'Skid', character: 'mochi', skin: 'lime' });
  send(room, 'a', { t: 'config', laps: 1, cup: ['canyon', 'meadow', 'nope', 'neon'] });
  assert.deepEqual(room.cup, ['canyon', 'meadow', 'neon'], 'unknown courses are dropped');
  assert.equal(last('a', 'lobby').gp.rounds, 3);

  gpRace(room);
  let res = last('a', 'results');
  assert.equal(res.gp.round, 0);
  assert.equal(res.gp.done, false);
  const t1 = new Map(res.gp.table.map((r) => [r.id, r.points]));
  const winner = res.standings[0];
  assert.equal(t1.get(winner.id), 15, 'race winner scores 15');
  assert.equal(t1.get(room.clients.get('a')), 0, 'a DNF scores nothing');

  inbox.a.length = 0;
  gpRace(room);
  const start = last('a', 'race-start');
  assert.equal(start.trackId, 'meadow', 'second race runs the second course');
  assert.equal(start.grid.at(-1).id, res.gp.table[0].id, 'cup leader starts last');
  res = last('a', 'results');
  const t2 = new Map(res.gp.table.map((r) => [r.id, r.points]));
  for (const [id, p] of t1) assert.ok(t2.get(id) >= p, 'points only go up');
  assert.equal(res.gp.table.reduce((s, r) => s + r.points, 0), (15 + 12) * 2, 'two races of points for two finishers');

  gpRace(room);
  res = last('a', 'results');
  assert.equal(res.gp.done, true, 'cup is over after the third course');
  assert.equal(res.gp.round, 2);

  // the next start opens a new cup from zero, on the first course
  gpRace(room);
  assert.equal(last('a', 'race-start').trackId, 'canyon');
  assert.equal(last('a', 'results').gp.round, 0);
});

test('grand prix: guests cannot set the cup, one course is a single race, going to the lobby ends the cup', () => {
  const { room, join } = harness();
  join('a', 'Host'); join('b', 'Guest');
  send(room, 'b', { t: 'config', cup: ['canyon', 'meadow'] });
  assert.equal(room.cup, null);
  send(room, 'a', { t: 'config', cup: ['canyon'] });
  assert.equal(room.cup, null, 'one course is not a cup');
  send(room, 'a', { t: 'config', cup: ['canyon', 'meadow'] });
  send(room, 'a', { t: 'add-bot' });
  send(room, 'a', { t: 'config', laps: 1, cup: ['canyon', 'meadow'] });
  gpRace(room);
  assert.equal(room.gp.round, 0);
  send(room, 'a', { t: 'to-lobby' });
  assert.equal(room.gp, null);
  send(room, 'a', { t: 'config', cup: null });
  assert.equal(room.cup, null, 'back to single races');
});

test('a taken item box is back after a second', () => {
  const { room, R, me } = racing({ bots: 1 });
  const b = R.track.itemBoxes[0];
  Object.assign(me, { x: b.x, y: b.y, mode: 'road', z: 0 });
  room.items(me, { item: false }, 0);
  assert.ok(R.boxes[0] > R.tick, 'taken');
  assert.ok(R.boxes[0] <= R.tick + 1 / TICK, 'back within a second');
});

// ---------------------------------------------------------------- CPU names
test('CPU racers get different silly names and keep them through a Grand Prix', () => {
  const { room, join, last, run } = harness();
  join('a', 'Ann');
  for (let i = 0; i < 7; i++) send(room, 'a', { t: 'add-bot' });
  const names = () => last('a', 'lobby').players.filter((p) => p.isBot).map((p) => p.name).sort();
  const dealt = names();
  assert.equal(new Set(dealt).size, 7, 'no two alike');
  send(room, 'a', { t: 'config', laps: 1, cup: ['meadow', 'frosty'] });
  for (let race = 0; race < 2; race++) {
    gpRace(room, run);
    assert.deepEqual(names(), dealt);
    assert.deepEqual(last('a', 'results').gp.table.filter((r) => r.isBot).map((r) => r.name).sort(), dealt);
  }
});

test('silly names fit, survive the room’s name filter and do not repeat', () => {
  for (let lobby = 0; lobby < 500; lobby++) {
    const taken = [];
    for (let i = 0; i < 7; i++) {
      const n = sillyName(taken);
      assert.ok(n.length <= BOT_NAME_MAX && !/[<>&"']/.test(n), n);
      assert.ok(!taken.includes(n), n);
      taken.push(n);
    }
  }
});

test('tags show short names in full and long ones as initials, and no two CPU racers share one', () => {
  assert.equal(tagText('Doris Snorkel'), 'Doris Snorkel');
  assert.equal(tagText('Moistopher Soupwrangler'), 'MS');
  assert.equal(tagText('Three Ducks In A Coat'), 'TDIAC');
  assert.equal(tagText('x'.repeat(TAG_MAX + 5)).length, TAG_MAX);
  for (let lobby = 0; lobby < 300; lobby++) {
    const taken = [];
    for (let i = 0; i < 7; i++) taken.push(sillyName(taken));
    assert.equal(new Set(taken.map(tagText)).size, 7, taken.join(', '));
  }
});

// ---------------------------------------------------------------- dropped connections
/** Host Ann and guest Bo, racing (a two-course cup when asked). setTimeout is mocked, so holds run on t.mock.timers. */
function withGuest(t, { cup = false, start = true } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const h = harness('a');
  h.join('a', 'Ann'); h.join('b', 'Bo');
  send(h.room, 'a', { t: 'config', laps: 1, cup: cup ? ['canyon', 'meadow'] : null });
  const { id, token } = h.last('b', 'welcome');
  if (start) { send(h.room, 'a', { t: 'start' }); h.room.stopLoop(); h.run(5); }
  const back = (as = 'b2', tok = token) => { h.room.onConnect(as); send(h.room, as, { t: 'hello', v: PROTOCOL, name: 'Bo', character: 'pip', skin: 'gold', token: tok }); };
  return { ...h, id, token, back, tick: (s) => t.mock.timers.tick(s * 1000) };
}

test('a dropped guest gets the same kart back, and it rolls to a stop meanwhile', (t) => {
  const { room, inbox, last, run, id, back, tick } = withGuest(t);
  send(room, 'b', { t: 'in', i: [[500, 0, 1]] });
  run(1.5);
  const k = room.race.karts.get(id);
  k.item = 'turbo';
  assert.ok(k.speed > 100, 'driving');
  room.onDisconnect('b');
  assert.equal(last('a', 'dropped').id, id);
  assert.equal(last('a', 'lobby').players.find((p) => p.id === id).away, true);
  run(5); tick(29);
  assert.equal(room.race.karts.get(id), k, 'still there');
  assert.equal(k.speed, 0, 'not driving itself into a wall');
  inbox.b2 = [];
  back();
  assert.equal(last('b2', 'welcome').id, id);
  assert.equal(last('b2', 'welcome').back, true);
  assert.equal(last('b2', 'race-start').no, last('a', 'race-start').no);
  assert.equal(last('a', 'returned').id, id);
  assert.equal(last('a', 'lobby').players.find((p) => p.id === id).away, false);
  assert.equal(k.item, 'turbo', 'item kept');
  send(room, 'b2', { t: 'in', i: [[1, 0, 1]] }); // a reloaded page starts counting again
  run(1);
  assert.ok(k.speed > 0, 'drives again');
  tick(60);
  assert.ok(room.players.has(id), 'the old hold is off');
});

test('a guest who stays away is removed after the hold, and then the race can end', (t) => {
  const { room, last, id, back, tick } = withGuest(t);
  room.onDisconnect('b');
  room.race.karts.get(room.clients.get('a')).finished = true;
  room.checkEnd();
  assert.equal(room.phase, 'race', 'waits for them');
  tick(31);
  assert.equal(last('a', 'left').id, id);
  assert.equal(room.race.karts.has(id), false);
  assert.equal(room.phase, 'results');
  back();
  assert.notEqual(last('b2', 'welcome').id, id, 'too late: a new racer');
  assert.ok(!last('b2', 'welcome').back);
});

test('cup points survive a drop between races, and a race that started meanwhile is waiting', (t) => {
  const { room, last, id, back, run } = withGuest(t, { cup: true });
  const k = room.race.karts.get(id);
  k.prog = 1e6; // Bo wins
  room.step();
  room.endRace();
  assert.equal(room.gp.points.get(id), 15);
  room.onDisconnect('b');
  back('b2');
  assert.equal(last('b2', 'results').gp.table.find((r) => r.id === id).points, 15, 'missed results are sent again');
  room.onDisconnect('b2');
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  run(1);
  assert.ok(room.race.karts.has(id), 'on the grid while away');
  back('b3');
  assert.equal(last('b3', 'race-start').trackId, 'meadow');
  assert.equal(last('b3', 'race-start').no, 2);
  assert.equal(room.gp.points.get(id), 15);
});

test('the new connection takes over when the host has not noticed the old one die', (t) => {
  const { room, last, id, back } = withGuest(t);
  back('b2');
  assert.equal(room.clients.get('b2'), id);
  assert.equal(last('b', 'error') !== undefined, true, 'the old one is told');
  room.onDisconnect('b'); // the late close changes nothing
  assert.equal(room.players.get(id).away, null);
  assert.equal(room.players.size, 2);
});

test('leaving on purpose is immediate, and a seat needs its token, which nobody else sees', (t) => {
  const { room, inbox, id, token, back } = withGuest(t);
  assert.ok(!JSON.stringify(inbox.a).includes(token), 'not shown to others');
  room.onDisconnect('b');
  back('x', 'wrong'); back('y', null); back('z', { evil: 1 });
  for (const c of ['x', 'y', 'z']) assert.notEqual(room.clients.get(c), id);
  back('b2');
  assert.equal(room.clients.get('b2'), id);
  send(room, 'b2', { t: 'leave' });
  assert.equal(room.players.has(id), false);
  assert.equal(room.race.karts.has(id), false);
});

test('a held seat counts toward a full room but never blocks its owner', (t) => {
  const { room, id, last, back } = withGuest(t, { start: false });
  for (let i = 0; i < 6; i++) send(room, 'a', { t: 'add-bot' });
  room.onDisconnect('b');
  room.onConnect('c');
  send(room, 'c', { t: 'hello', v: PROTOCOL, name: 'Cy' });
  assert.match(last('c', 'error').msg, /full/);
  back();
  assert.equal(room.clients.get('b2'), id);
});

// ---------------------------------------------------------------- changing hosts
const moveTo = (room, clientId, gone) => {
  const inbox = {};
  let next = null;
  next = Room.restore({
    send: (id, d) => (inbox[id] ||= []).push(JSON.parse(d)),
    broadcast: (d) => { for (const id of next?.clients.keys() || []) (inbox[id] ||= []).push(JSON.parse(d)); },
  }, JSON.parse(JSON.stringify(room.save())), clientId, gone);
  return { next, inbox, last: (id, t) => [...(inbox[id] || [])].reverse().find((m) => m.t === t) };
};

test('changing hosts mid-race: the new host has the same race, waits for the others, then runs it on', () => {
  const { room, join, run } = harness();
  join('a', 'Ann'); join('b', 'Bea'); join('c', 'Cy');
  send(room, 'a', { t: 'config', laps: 1, cc: 50 });
  for (let i = 0; i < 3; i++) send(room, 'a', { t: 'add-bot' });
  send(room, 'a', { t: 'start' });
  room.stopLoop();
  run(12);
  room.addHazard({ kind: 'oil', x: 1, y: 2, z: 0, vx: 0, vy: 0, owner: 'x', life: 20 });
  send(room, 'b', { t: 'in', i: [[7, 0.5, 1]] });
  room.step();
  const [a, b, c] = ['a', 'b', 'c'].map((id) => room.clients.get(id));
  const { next, last } = moveTo(room, 'b');
  assert.equal(next.hostId, b);
  assert.equal(next.phase, 'race');
  assert.equal(next.race.raceTick, room.race.raceTick);
  assert.equal(next.race.hazards.size, room.race.hazards.size);
  assert.equal(next.race.graceUntil, room.race.graceUntil);
  for (const [id, k] of room.race.karts) {
    const n = next.race.karts.get(id);
    for (const key of Object.keys(k)) if (!['queue', 'input'].includes(key)) assert.deepEqual(n[key], k[key], `${id}.${key}`);
  }
  assert.equal(next.race.karts.get(b).lastSeq, 7, 'inputs carry on where they were');

  next.back('b', 1);
  next.carryOn();
  assert.equal(next.held, true, 'waits for Cy');
  assert.deepEqual([...next.waitFor], [c], 'but not for the host who went away');
  assert.equal(next.back('stranger', 1), false, 'nobody else gets a seat');
  assert.equal(next.back('c', 1), true);
  assert.equal(last('c', 'back').id, c);
  assert.equal(last('c', 'back').held, true);
  assert.ok(last('c', 'snap'));
  assert.equal(last('c', 'race-start'), undefined, 'same race: nothing to reload');
  assert.equal(last('c', 'resume').in, 2);
  next.resume();
  next.stopLoop();
  assert.equal(next.held, false);
  // the old host comes back later, to its own kart
  assert.equal(next.back('a', 1), true);
  assert.equal(last('a', 'back').id, a);
  send(next, 'a', { t: 'to-lobby' }); send(next, 'a', { t: 'config', laps: 5 });
  assert.equal(next.laps, 1, 'and is no longer the host');
  for (let i = 0; i < 140 / TICK && next.phase !== 'results'; i++) next.step();
  assert.equal(next.phase, 'results');
  assert.equal(last('a', 'results').standings.length, 6);
  next.close(); room.close();
});

test('changing hosts: a host who left is dropped, a Grand Prix keeps its points, seats nobody claims are given up', () => {
  const { room, join } = harness();
  join('a', 'Ann'); join('b', 'Bea'); join('c', 'Cy');
  send(room, 'a', { t: 'add-bot' });
  send(room, 'a', { t: 'config', laps: 1, cup: ['canyon', 'meadow'] });
  gpRace(room);
  const [a, b, c] = ['a', 'b', 'c'].map((id) => room.clients.get(id));
  const points = [...room.gp.points].filter(([id]) => id !== a);
  const { next, last } = moveTo(room, 'b', a);
  assert.equal(next.players.has(a), false);
  assert.equal(next.held, false, 'nothing to hold between races');
  assert.deepEqual([...next.gp.points], points);
  next.back('b', 1); next.carryOn();
  assert.equal(last('b', 'lobby').hostId, b);
  assert.ok(last('b', 'results'), 'results are shown again to whoever missed them');
  next.dropMissing();
  assert.equal(next.players.has(c), false);
  send(next, 'b', { t: 'start' });
  next.stopLoop();
  assert.equal(last('b', 'race-start').trackId, 'meadow', 'the cup goes on');
  next.close(); room.close();
});

test('a dropped guest whose page is still open gets back in without a token, and the hold is off', (t) => {
  const { room, last, id, tick } = withGuest(t);
  room.onDisconnect('b');
  tick(20);
  assert.equal(room.back('b', 1), true);
  assert.equal(last('a', 'returned').id, id);
  assert.equal(last('b', 'back').held, false);
  tick(60);
  assert.ok(room.players.has(id));
});

test('changing hosts: seat tokens stay secret, yet still work with the new host once their owner is back', (t) => {
  const { room, id, token } = withGuest(t);
  room.onConnect('c'); send(room, 'c', { t: 'hello', v: PROTOCOL, name: 'Cy' });
  room.onDisconnect('b'); // its hold timer must not get in the way of save()
  const saved = JSON.stringify(room.save());
  for (const p of room.players.values()) if (p.token) assert.ok(!saved.includes(p.token), 'every player gets this copy');
  const { next, last } = moveTo(room, 'c');
  next.carryOn();
  assert.equal(next.back('b', 1, token), true);
  next.resume(); next.stopLoop();
  next.onDisconnect('b');
  next.dropMissing();
  assert.ok(next.players.has(id), 'a dropped guest has a timer of their own');
  next.onConnect('b2'); send(next, 'b2', { t: 'hello', v: PROTOCOL, name: 'Bo', token });
  assert.equal(last('b2', 'welcome').id, id);
  assert.equal(last('b2', 'race-start').no, 1);
  next.close(); room.close();
});

test('changing hosts: a racer on a shortcut stays on its deck', () => {
  const { room, join, run } = harness();
  join('a', 'Ann'); join('b', 'Bea');
  send(room, 'a', { t: 'config', laps: 1, trackId: 'meadow' });
  send(room, 'a', { t: 'start' });
  room.stopLoop(); run(5);
  const id = room.clients.get('a'), r = room.race.track.routes[1], k = room.race.karts.get(id), j = 20;
  Object.assign(k, { x: r.pts[j][0], y: r.pts[j][1], idx: r.from, route: r.id, ri: j });
  room.step();
  assert.ok(k.route && k.z > 0);
  const { next } = moveTo(room, 'b');
  const n = next.race.karts.get(id);
  assert.deepEqual([n.route, n.ri, n.z], [k.route, k.ri, k.z]);
  next.held = false;
  next.step();
  assert.equal(next.race.karts.get(id).route, r.id);
  next.close(); room.close();
});
