// What you see should move evenly at any refresh rate, and the tutorial should notice what you do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CHARACTERS, KARTS, SKINS } from '../src/shared/data.js';
import { buildTrack } from '../src/shared/track.js';
import { TICK, makeKart, stepKart, packKart, trackEffects } from '../src/shared/physics.js';
import { RaceClient } from '../src/game/race.js';
import { tutorialSteps } from '../src/ui/coach.js';

const track = buildTrack(TRACKS[0]);
const racer = (id, i) => ({ id, name: id, character: CHARACTERS[0].id, kart: KARTS[0].id, skin: SKINS[0].id, ...track.gridSlot(i) });

// Unevenness of the drawn speed: average change between frames, as a share of the average speed.
export function unevenness(Client, frameDt) {
  const grid = [racer('me', 0), racer('cpu', 1)];
  const c = new Client({ myId: 'me', track, laps: 3, cc: 100, grid, send() {} });
  const host = grid.map((g) => makeKart(g));
  let tick = 0, clock = 0, next = 0, seen = { me: [], cpu: [] }, prev = {};
  const input = { steer: 0, gas: true, brake: false, drift: false, item: false };
  for (let f = 0, t = 0; t < 3; f++) {
    const dt = frameDt(f); t += dt; clock += dt;
    for (; clock >= TICK; clock -= TICK) {
      tick++;
      for (const k of host) { stepKart(k, input, TICK, track); trackEffects(k, track); }
      if (tick >= next) {
        next = tick + 3;
        c.onSnapshot({ ph: 'race', cd: 0, rt: 0, h: [], b: [], ev: [], tick, k: host.map((k) => [k.id, ...packKart(k), null, 0, 0, 1, 0, c.seq, 0, 0]) }, 0);
      }
    }
    c.update(dt, input);
    for (const k of c.kartsForRender()) {
      if (prev[k.id] && t > 1.5) seen[k.id].push(Math.hypot(k.x - prev[k.id].x, k.y - prev[k.id].y) / dt);
      prev[k.id] = k;
    }
  }
  const score = (v) => { const mean = v.reduce((a, b) => a + b) / v.length; let d = 0; for (let i = 1; i < v.length; i++) d += Math.abs(v[i] - v[i - 1]); return d / (v.length - 1) / mean; };
  return { me: score(seen.me), cpu: score(seen.cpu) };
}
const RATES = { '60 Hz': () => 1 / 60.3, '90 Hz': () => 1 / 90, '120 Hz': () => 1 / 120, 'uneven': (f) => [0.012, 0.021, 0.016, 0.019][f % 4] };

for (const [name, dt] of Object.entries(RATES)) test(`karts are drawn moving evenly at ${name}`, () => {
  const u = unevenness(RaceClient, dt);
  assert.ok(u.me < 0.05, `own kart ${u.me}`);
  assert.ok(u.cpu < 0.05, `other karts ${u.cpu}`);
});

test('tutorial: a real charged drift passes the drift step, a boost pad does not', () => {
  const step = tutorialSteps({ touch: true }).find((s) => /Drift/.test(s.title));
  const s = {};
  assert.ok(!step.done({ me: { drifting: false, driftCharge: 0, boost: 1 }, s }, TICK));
  const k = makeKart(racer('me', 0));
  const go = (steer, drift, n) => { let ok = false; for (let i = 0; i < n; i++) { stepKart(k, { steer, gas: true, brake: false, drift, item: false }, TICK, track); ok ||= !!step.done({ me: k, s }, TICK); } return ok; };
  go(0, false, 120);
  assert.equal(go(1, true, 90), false, 'still holding');
  assert.equal(go(0, false, 5), true, 'let go with a boost');
});

test('tutorial: steps follow the player', () => {
  const steps = tutorialSteps({ touch: true }), by = (t) => steps.find((s) => s.title === t);
  const use = by('Use it'), s = {};
  const hud = (item, triple = 0) => ({ hud: { item, triple, rolling: false }, s });
  assert.ok(!use.done(hud('triple', 3))); assert.ok(use.done(hud('triple', 2)));
  const steer = by('Steer'), s2 = {};
  let n = 0; while (!steer.done({ input: { steer: 0.8 }, s: s2 }, TICK)) assert.ok(++n < 60);
  assert.ok(n > 40);
  assert.ok(!steps.some((x) => x.title === 'Drive')); // phones drive on their own
  assert.ok(tutorialSteps({ touch: false }).some((x) => x.title === 'Drive'));
});
