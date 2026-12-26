// Steering assist: a nudge that helps sloppy driving and stays out of the way otherwise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CLASSES, classById } from '../src/shared/data.js';
import { buildTrack } from '../src/shared/track.js';
import { TICK, TUNE, makeKart, stepKart, assistSteer, lateral } from '../src/shared/physics.js';

const tracks = TRACKS.map(buildTrack);
const start = (track, cc) => makeKart({ id: 'me', character: 'ziggy', kart: 'buggy', cc, ...track.gridSlot(0) });
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// a casual player: reacts a third of a second late, imprecisely, in coarse steps
function casual(track, cc, strength, seed = 1) {
  const k = start(track, cc), seen = [];
  let held = 0, off = 0, n = 0;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (; n < 60 / TICK; n++) {
    const i = (k.idx + 8 + Math.floor(Math.abs(k.speed) / 40)) % track.N;
    seen.push(wrap(Math.atan2(track.pts[i][1] - k.y, track.pts[i][0] - k.x) - k.angle));
    if (n % 12 === 0) { const e = seen[Math.max(0, n - 20)] + (rnd() - 0.5) * 0.5; held = Math.abs(e) < 0.15 ? 0 : Math.max(-1, Math.min(1, e * 3)); }
    stepKart(k, { steer: assistSteer(k, track, held, strength), gas: true, brake: false, drift: false }, TICK, track);
    off += k.offroad;
  }
  return off / n;
}

test('assist only exists in the slower classes, and is strongest at 50cc', () => {
  const a = CLASSES.map((c) => c.assist);
  assert.ok(a[0] > a[1] && a[1] > 0);
  assert.deepEqual(a.slice(2), [0, 0]);
});

for (const cc of [50, 100]) test(`${cc}cc: a casual player spends clearly less time on the grass`, () => {
  // several drivers: one alone is mostly luck
  const sum = (s) => [1, 7, 14, 21, 28].reduce((t, seed) => tracks.reduce((u, track) => u + casual(track, cc, s, seed), t), 0);
  const without = sum(0), withIt = sum(classById(cc).assist);
  assert.ok(withIt < without * 0.8, `${withIt} vs ${without}`);
});

test('it is only a nudge: letting go of the wheel still puts you on the grass', () => {
  for (const track of tracks) {
    const k = start(track, 50);
    let off = 0;
    for (let n = 0; n < 60 / TICK; n++) { stepKart(k, { steer: assistSteer(k, track, 0, classById(50).assist), gas: true, brake: false, drift: false }, TICK, track); off += k.offroad; }
    assert.ok(off * TICK > 6, track.def.id);
  }
});

test('you can still change lanes, and even leave the road, on purpose', () => {
  const k = start(tracks[0], 50), s = classById(50).assist;
  for (let n = 0; n < 90; n++) stepKart(k, { steer: 0, gas: true }, TICK, tracks[0]);
  const from = lateral(tracks[0], k.x, k.y, k.idx);
  for (let n = 0; n < 66; n++) stepKart(k, { steer: assistSteer(k, tracks[0], 0.6, s), gas: true }, TICK, tracks[0]);
  assert.ok(lateral(tracks[0], k.x, k.y, k.idx) - from > 0.6);
});

test('it never starts or blocks a drift, and leaves gliding, spin-outs and turning round alone', () => {
  const track = tracks[0], k = start(track, 50);
  k.speed = 300;
  for (const turned of [-1, 0, 1]) {
    k.angle = track.tangents[k.idx] + turned;
    assert.ok(Math.abs(assistSteer(k, track, 0, 1, true)) < TUNE.driftSteer);
    for (const s of [-0.3, 0.3]) assert.ok(assistSteer(k, track, s, 1, true) * Math.sign(s) >= TUNE.driftSteer);
  }
  assert.equal(assistSteer({ ...k, mode: 'air' }, track, 0.1, 1), 0.1);
  assert.equal(assistSteer({ ...k, spin: 1 }, track, 0.1, 1), 0.1);
  assert.equal(assistSteer({ ...k, angle: track.tangents[k.idx] + 3 }, track, 0.1, 1), 0.1);
});
