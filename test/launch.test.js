// The start boost: timing on the grid, what the host accepts, and that phone and host agree.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, PROTOCOL } from '../src/shared/room.js';
import { TICK, TUNE, botLaunch, launch, makeKart } from '../src/shared/physics.js';
import { RaceClient } from '../src/game/race.js';

/** A race between Ann (a real client) and the host, `lag` ticks apart each way. held(seconds left on the host's clock) is her throttle on the grid. */
function start(held, { lag = 0, after = 0.5, seconds = 6 } = {}) {
  const toHost = [], toMe = [], events = [];
  let now = 0, c = null;
  const room = new Room({ send() {}, broadcast: (d) => toMe.push([now + lag, JSON.parse(d)]) });
  room.onConnect('a');
  room.onMessage('a', JSON.stringify({ t: 'hello', v: PROTOCOL, name: 'Ann', character: 'pip', skin: 'gold' }));
  room.onMessage('a', JSON.stringify({ t: 'start' }));
  room.stopLoop();
  const id = room.clients.get('a'), k = room.race.karts.get(id);
  let early = null, gap = 0;
  for (; now < seconds / TICK; now++) {
    while (toHost[0]?.[0] <= now) room.onMessage('a', toHost.shift()[1]);
    room.step();
    while (toMe[0]?.[0] <= now) {
      const m = toMe.shift()[1];
      if (m.t === 'race-start') c = new RaceClient({ myId: id, track: room.race.track, laps: 3, cc: 100, grid: m.grid, send: (o) => toHost.push([now + lag, JSON.stringify(o)]) });
      else if (m.t === 'snap') { events.push(...m.ev); const x = c.me.x, y = c.me.y; c.onSnapshot(m, 0); if (c.phase === 'race' && c.ready) gap = Math.max(gap, Math.hypot(c.me.x - x, c.me.y - y)); }
    }
    c?.update(TICK, { steer: 0, gas: true, brake: false, drift: false, item: false, rev: held(c.left) });
    if (early === null && room.race.raceTick * TICK >= after) early = k.speed;
  }
  return { how: events.find((e) => e.e === 'launch')?.how, count: events.filter((e) => e.e === 'launch').length, speed: early, gap, local: c.takeEvents().filter((e) => e.e === 'launch' && e.local).length };
}

test('a well timed throttle gets a boost, an early one stalls, none is a plain start', () => {
  const plain = start(() => false), good = start((l) => l < 0.5), perfect = start((l) => l < 0.2), early = start(() => true);
  assert.deepEqual([plain.how, good.how, perfect.how, early.how], [undefined, 'good', 'perfect', 'stall']);
  assert.ok(perfect.speed > plain.speed * 1.5, `${perfect.speed} vs ${plain.speed}`);
  assert.equal(early.speed, 0);
  assert.equal(perfect.count, 1);
  assert.equal(perfect.local, 1);
});

test('the start boost lasts longer when the timing is perfect', () => {
  const k = (early) => { const kart = makeKart({ id: 'a', character: 'pip', x: 0, y: 0, angle: 0 }); launch(kart, early); return kart; };
  assert.ok(k(TUNE.launchPerfect).boost > k(TUNE.launchGood).boost);
  assert.ok(k(TUNE.launchGood + 0.01).stall > 0);
  assert.equal(launch(k(0), 0), null);
});

test('letting go, or hammering the throttle, earns nothing', () => {
  assert.equal(start((l) => l > 0.1 && l < 0.5).how, undefined, 'let go before Go!');
  assert.equal(start((l) => Math.floor(l / 0.1) % 2 === 0).how, undefined, 'hammering');
  assert.equal(start((l) => l < 0.2 || (l > 1.5 && l < 3)).how, 'perfect', 'revving early on is just for fun');
});

test('lag does not spoil the timing, and phone and host agree on the boost', () => {
  for (const lag of [3, 9, 15]) {
    const r = start((l) => l < 0.2, { lag, after: 1.2 });
    assert.equal(r.how, 'perfect', `${lag} ticks`);
    assert.ok(r.gap < 0.5, `corrected by ${r.gap} at ${lag} ticks`);
  }
});

test('a guest cannot claim a start boost later in the race, or twice', () => {
  const room = new Room({ send() {}, broadcast() {} });
  const say = (m) => room.onMessage('a', JSON.stringify(m)), run = (s) => { for (let i = 0; i < s / TICK; i++) room.step(); };
  room.onConnect('a'); say({ t: 'hello', v: PROTOCOL, name: 'Ann', character: 'pip', skin: 'gold' });
  for (const wait of [4.2, 7]) {
    room.phase = 'lobby';
    say({ t: 'start' }); room.stopLoop();
    const k = room.race.karts.get(room.clients.get('a'));
    run(wait);
    say({ t: 'in', i: [[1, 0, 1, 0.1]] }); room.step();
    assert.equal(k.boost > 0, wait < 5);
    k.boost = 0;
    say({ t: 'in', i: [[2, 0, 1, 0.1]] }); room.step();
    assert.equal(k.boost, 0);
  }
});

test('CPU racers boost more often in faster classes, and never at 50cc', () => {
  const share = (level) => { let n = 0; for (let i = 0; i < 100; i++) if (botLaunch(level, () => i / 100)) n++; return n; };
  const s = [0, 1, 2, 3].map(share);
  assert.equal(s[0], 0);
  assert.ok(s[1] > 0 && s[2] > s[1] && s[3] > s[2]);
});
