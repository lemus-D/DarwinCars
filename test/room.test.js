// Race-host tests: a full race with bots, plus the cheat-protection rules.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, PROTOCOL } from '../src/shared/room.js';
import { TICK } from '../src/shared/physics.js';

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
  for (let s = 0; s < 70 / TICK && room.phase !== 'results'; s++) {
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
