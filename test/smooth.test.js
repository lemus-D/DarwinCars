// What you see should move evenly at any refresh rate, and the tutorial should notice what you do.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CHARACTERS, KARTS, SKINS } from '../src/shared/data.js';
import { buildTrack } from '../src/shared/track.js';
import { TICK, makeKart, stepKart, packKart, trackEffects, collide } from '../src/shared/physics.js';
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

test('rivals are drawn where the host has them now, and never inside my kart', () => {
  // two karts side by side, the rival leaning on mine; the host is 5 ticks away each way
  const LAG = 5, grid = [racer('me', 0), racer('cpu', 1)], toHost = [], toMe = [];
  let now = 0;
  const c = new RaceClient({ myId: 'me', track, laps: 3, cc: 100, grid, send: (o) => toHost.push([now + LAG, o.i]) });
  const [me, cpu] = grid.map((g) => makeKart(g));
  cpu.x = me.x - Math.sin(me.angle) * 45; cpu.y = me.y + Math.cos(me.angle) * 45; cpu.idx = me.idx;
  const queue = [], drive = (steer) => ({ steer, gas: true, brake: false, drift: false, item: false }), path = [];
  const drawn = [];
  let ack = 0, last = 0, input = drive(0), apart = Infinity;
  for (; now < 150; now++) {
    while (toHost[0]?.[0] <= now) for (const e of toHost.shift()[1]) if (e[0] > last) { last = e[0]; queue.push(e); }
    if (queue.length) { const e = queue.shift(); ack = e[0]; input = drive(e[1]); }
    stepKart(me, input, TICK, track); stepKart(cpu, drive(now > 60 && now < 90 ? -0.15 : 0), TICK, track);
    collide(me, cpu);
    path.push([cpu.x, cpu.y]);
    if (now % 3 === 0) toMe.push([now + LAG, { ph: 'race', cd: 0, rt: 0, h: [], b: [], ev: [], tick: now, k: [me, cpu].map((k) => [k.id, ...packKart(k), null, 0, 0, 1, 0, ack, 0, 0]) }]);
    while (toMe[0]?.[0] <= now) c.onSnapshot(toMe.shift()[1], 0);
    c.update(TICK, drive(0));
    const [a, b] = c.kartsForRender();
    if (!b || now < 60) continue;
    apart = Math.min(apart, Math.hypot(a.x - b.x, a.y - b.y));
    drawn.push([now + LAG, b.x, b.y]); // my kart runs one trip ahead of the host, and so does the rival
  }
  assert.ok(apart > 28, `closest drawn ${apart}`);
  const off = Math.max(...drawn.filter(([t]) => path[t]).map(([t, x, y]) => Math.hypot(x - path[t][0], y - path[t][1])));
  assert.ok(off < 20, `drawn ${off} from where the host puts it`);
});

/** Inputs waiting for the host after driving with these frame times; the host plays one per tick. */
function waiting(frames) {
  const grid = [racer('me', 0)], sent = new Map();
  const c = new RaceClient({ myId: 'me', track, laps: 3, cc: 100, grid, send: (o) => { for (const e of o.i) sent.set(e[0], e); } });
  c.onSnapshot({ ph: 'race', cd: 0, rt: 0, h: [], b: [], ev: [], tick: 1, k: [['me', ...packKart(makeKart(grid[0])), null, 0, 0, 1, 0, 0, 0, 0]] }, 0);
  for (const dt of frames) c.update(dt, { steer: 0, gas: true, brake: false, drift: false, item: false });
  c.flush();
  return { sent: sent.size, played: c.seq };
}

test('a slow but steady phone sends every input', () => {
  for (const fps of [30, 15, 12]) {
    const r = waiting(Array(fps * 2).fill(1 / fps));
    assert.ok(r.played - r.sent <= 2, `${fps} fps: ${r.played - r.sent} of ${r.played} inputs never sent`);
  }
});

test('one long hitch does not leave the host behind for the rest of the race', () => {
  const r = waiting([...Array(60).fill(1 / 60), 0.2, ...Array(60).fill(1 / 60)]);
  assert.ok(r.played - r.sent >= 7, `only ${r.played - r.sent} inputs skipped`);
});

test('rivals take off from a ramp without dropping back to the road', () => {
  const course = TRACKS.map(buildTrack).find((t) => t.zones.some((z) => z.kind === 'glide')), zone = course.zones.find((z) => z.kind === 'glide');
  const at = (i) => { const [x, y] = course.pts[i], [u, v] = course.pts[i + 1]; return { x, y, angle: Math.atan2(v - y, u - x), idx: i }; };
  const grid = ['me', 'cpu'].map((id) => ({ ...racer(id, 0), ...at(zone.from - 14) }));
  const c = new RaceClient({ myId: 'me', track: course, laps: 3, cc: 100, grid, send() {} }), host = grid.map((g) => makeKart(g));
  for (const k of host) { k.vx = Math.cos(k.angle) * 260; k.vy = Math.sin(k.angle) * 260; } // at racing speed
  const late = [];
  let flew = false;
  for (let tick = 1; tick < 240; tick++) {
    for (const k of host) { stepKart(k, { steer: 0, gas: true }, TICK, course); trackEffects(k, course); }
    if (tick % 3 === 0) late.push({ ph: 'race', cd: 0, rt: 0, h: [], b: [], ev: [], tick, k: host.map((k) => [k.id, ...packKart(k), null, 0, 0, 1, 0, c.seq, 0, 0]) });
    if (late.length > 3) c.onSnapshot(late.shift(), 0); // news from the host is 9 ticks old
    c.update(TICK, { steer: 0, gas: true, brake: false, drift: false, item: false });
    const r = c.kartsForRender().find((k) => k.id === 'cpu');
    if (!r) continue;
    const i = course.nearest(r.x, r.y, zone.from).idx;
    if (i <= zone.from || i >= zone.to - 12) continue; // before the lip, or about to land
    flew = true;
    assert.equal(r.mode, 'air', `on the road at ${i}, past the lip at ${zone.from}`);
  }
  assert.ok(flew);
});
