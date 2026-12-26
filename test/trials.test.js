// Time trials: the host's lap times, ghosts that retrace the run, and records that survive (or survive without) storage.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Room, PROTOCOL } from '../src/shared/room.js';
import { TRACKS } from '../src/shared/data.js';
import { TICK, PACK_LEN, botInput, botProfile } from '../src/shared/physics.js';
import { Trials, Recorder, Ghost, TRIAL_LAPS } from '../src/game/trials.js';

const RACER = { character: 'pip', kart: 'zipper', skin: 'gold' };
class Store {
  constructor(room = Infinity) { this.m = new Map(); this.room = room; }
  getItem(k) { return this.m.get(k) ?? null; }
  removeItem(k) { this.m.delete(k); }
  setItem(k, v) { if (v.length > this.room) throw new Error('QuotaExceededError'); this.m.set(k, v); }
}

/** A room with one racer in a trial, driven by the CPU driver through the host's own inputs. */
function trial(trackId = 'meadow', { cc = 150, guests = 0, laps = TRIAL_LAPS } = {}) {
  const log = [], truth = [];
  const room = new Room({ send: (id, d) => id === 'a' && log.push(JSON.parse(d)), broadcast: (d) => log.push(JSON.parse(d)) });
  const say = (m) => room.onMessage('a', JSON.stringify(m));
  for (const id of ['a', ...Array.from({ length: guests }, (_, i) => 'g' + i)]) { room.onConnect(id); room.onMessage(id, JSON.stringify({ t: 'hello', v: PROTOCOL, name: id, ...RACER })); }
  say({ t: 'config', trackId, laps, cc, cup: null, trial: true });
  say({ t: 'start' });
  room.stopLoop();
  const ai = botProfile(2, () => 0.5);
  let seq = 0;
  const drive = (seconds) => {
    for (let i = 0; i < seconds / TICK && room.phase !== 'results'; i++) {
      const R = room.race, k = R.karts.get('p1');
      const inp = botInput({ ...k, ai }, R.track, R.raceTick * TICK);
      say({ t: 'in', i: [[++seq, inp.steer, (inp.gas ? 1 : 0) | (inp.brake ? 2 : 0) | (inp.drift ? 4 : 0) | 8]] });
      room.step();
      truth[R.raceTick] = { x: k.x, y: k.y, z: k.z, angle: k.angle, mode: k.mode };
    }
  };
  return { room, log, truth, say, drive };
}
const record = (log) => { const r = new Recorder('p1'); for (const m of log) if (m.t === 'snap') r.add(m); return r; };

for (const { id } of TRACKS) test(`a trial on ${id}: laps add up, no items, and the ghost retraces the run`, () => {
  const { room, log, truth, drive } = trial(id);
  drive(300);
  const res = log.find((m) => m.t === 'results');
  assert.ok(res?.trial, 'the trial finished');
  const { time, laps } = res.trial;
  assert.equal(laps.length, TRIAL_LAPS);
  assert.equal(laps.reduce((a, b) => a + b, 0), time, 'the laps add up to the total');
  assert.equal(time, res.standings[0].time);
  const events = log.flatMap((m) => (m.t === 'snap' ? m.ev : []));
  assert.deepEqual(events.filter((e) => e.e === 'lap').map((e) => e.lap), laps, 'every lap was announced once');
  assert.ok(!events.some((e) => e.e === 'roll'), 'no item boxes');
  assert.equal(room.race.karts.get('p1').item, null);

  const g = new Ghost(record(log).pack(), RACER);
  assert.ok(Math.abs(g.end - time / 1000) < 0.002, 'the ghost finishes at the official time');
  let worst = 0;
  truth.forEach((k, tick) => {
    if (tick < 1) return;
    const p = g.pose(tick * TICK);
    worst = Math.max(worst, Math.hypot(p.x - k.x, p.y - k.y));
    if (k.mode === 'air') assert.ok(p.mode === 'air', 'in the air whenever the kart was');
  });
  assert.ok(worst < 6, `the ghost strays at most ${worst.toFixed(1)} units from the real line`);
  assert.equal(g.pose(g.end + 1), null, 'gone after the finish');
});

test('a trial needs one racer alone, and only a trial can restart mid-race', () => {
  const crowd = trial('meadow', { guests: 1 });
  assert.equal(crowd.log.find((m) => m.t === 'race-start').trial, false);
  crowd.drive(5);
  crowd.say({ t: 'restart' });
  assert.equal(crowd.log.filter((m) => m.t === 'race-start').length, 1);
  crowd.room.stopLoop();

  const { room, log, say, drive } = trial();
  drive(20);
  assert.ok(room.race.raceTick > 0);
  say({ t: 'restart' });
  room.stopLoop();
  assert.equal(log.filter((m) => m.t === 'race-start').length, 2);
  assert.equal(room.phase, 'countdown');
  assert.equal(room.race.raceTick, 0);
  assert.deepEqual(room.race.karts.get('p1').laps, []);
});

const run = (() => { const { log, drive } = trial(); drive(15); return record(log).pack(); })();
const T = (time, laps) => ({ time, laps });

test('records: the best time with its ghost, the best lap on its own, per course and class', () => {
  const store = new Store(), t = new Trials(store);
  assert.equal(t.best('meadow', 100), null);
  assert.deepEqual(t.finish('meadow', 100, T(90000, [31000, 30000, 29000]), run, RACER), { before: null, record: true, bestLap: true, stored: true });
  const slowButOneFastLap = t.finish('meadow', 100, T(95000, [28000, 33000, 34000]), run, { ...RACER, character: 'bao' });
  assert.equal(slowButOneFastLap.record, false); assert.equal(slowButOneFastLap.bestLap, true);
  assert.equal(t.finish('meadow', 100, T(90000, [30000, 30000, 30000]), run, RACER).record, false, 'a tie is no record');
  const again = new Trials(store); // the next visit
  const best = again.best('meadow', 100);
  assert.equal(best.time, 90000); assert.equal(best.lap, 28000); assert.deepEqual(best.laps, [31000, 30000, 29000]); assert.equal(best.character, 'pip');
  assert.equal(again.ghost('meadow', 100).pose(0).kart, 'zipper');
  assert.equal(again.best('meadow', 150), null); assert.equal(again.best('canyon', 100), null);
  again.finish('meadow', 100, T(88000, [29000, 29500, 29500]), run, RACER);
  assert.equal(again.best('meadow', 100).lap, 28000, 'a new record keeps the faster single lap');
});

test('records: full or blocked storage keeps them for this visit and says so', () => {
  for (const store of [new Store(500), null]) {
    const t = new Trials(store);
    assert.equal(t.finish('sky', 50, T(90000, [30000, 30000, 30000]), run, RACER).stored, false);
    assert.equal(t.best('sky', 50).time, 90000);
    assert.ok(t.ghost('sky', 50));
  }
});

test('records: a failed save never harms what other runs or tabs stored', () => {
  const store = new Store(), a = new Trials(store), b = new Trials(store), even = (ms) => T(ms * 3, [ms, ms, ms]);
  a.finish('meadow', 100, even(30000), run, RACER);
  const set = store.setItem;
  store.setItem = (k, v) => { if (k === 'darwincars.trials') throw new Error('QuotaExceededError'); set.call(store, k, v); };
  assert.equal(a.finish('meadow', 100, even(29900), run, RACER).stored, false);
  a.finish('sky', 100, even(30000), run, RACER);
  assert.ok(new Trials(store).ghost('meadow', 100), 'the stored record still has its own ghost');
  assert.equal(a.best('meadow', 100).time, 89700); assert.ok(a.ghost('meadow', 100));
  store.setItem = set;
  b.finish('sky', 100, even(25000), run, RACER);
  a.finish('neon', 100, even(30000), run, RACER);
  for (const t of [a, new Trials(store)]) { assert.equal(t.best('sky', 100).time, 75000, 'the faster one counts'); assert.ok(t.ghost('sky', 100)); }
});

test('records: damaged data and redrawn courses are ignored, not fatal', () => {
  const store = new Store(), t = new Trials(store);
  t.finish('neon', 200, T(90000, [30000, 30000, 30000]), run, RACER);
  const good = store.getItem('darwincars.trials');
  store.setItem('darwincars.ghost.neon.200', '{"time":90000,"run":"%%%"}');
  assert.equal(t.ghost('neon', 200), null);
  assert.equal(t.best('neon', 200).time, 90000);
  store.setItem('darwincars.trials', good.replace(/"layout":"\w+"/, '"layout":"old"'));
  assert.equal(t.best('neon', 200), null);
  assert.equal(t.finish('neon', 200, T(99000, [33000, 33000, 33000]), run, RACER).record, true, 'an old layout is no record to beat');
  for (const bad of ['{', '[]', 'null', '{"neon.200":5}']) { store.setItem('darwincars.trials', bad); assert.equal(t.best('neon', 200), null); }
});

test('a run beyond ten minutes keeps its time but no ghost', () => {
  const r = new Recorder('p1'), row = ['p1', ...Array(PACK_LEN).fill(0)];
  for (let s = 0; s <= 601; s++) r.add({ rt: s * 1000, k: [row] });
  assert.equal(r.pack(), null);
});
