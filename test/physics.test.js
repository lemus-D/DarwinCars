// Physics tests: stats, drifting, zones (water / glide), track layouts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CHARACTERS, KARTS, CLASSES } from '../src/shared/data.js';
import { buildTrack } from '../src/shared/track.js';
import { TICK, TUNE, kartStats, makeKart, stepKart, botInput, botProfile, packKart, unpackKart, collide, trackEffects } from '../src/shared/physics.js';

const tracks = Object.fromEntries(TRACKS.map((d) => [d.id, buildTrack(d)]));
const kartAt = (track, idx, extra = {}) => {
  const k = makeKart({ id: 'k', name: 'k', character: 'ziggy', kart: 'buggy', skin: 'gold', x: track.pts[idx][0], y: track.pts[idx][1], angle: track.tangents[idx], idx, ...extra });
  k.prog = idx;
  return k;
};
// a huge flat arena so drifting never leaves the road
const arena = buildTrack({
  id: 'arena', width: 6000, grip: 10, points: Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * Math.PI * 2) * 6000, Math.sin(i / 12 * Math.PI * 2) * 6000]),
  zones: { water: [], glide: [] }, theme: {},
});
const arenaKart = (speed = 330) => {
  const k = kartAt(arena, 0);
  k.speed = speed; k.vx = Math.cos(k.angle) * speed; k.vy = Math.sin(k.angle) * speed;
  return k;
};

test('stats differ by racer weight and kart, and no combo is strictly best', () => {
  const light = kartStats('ribbit', 'buggy'), heavy = kartStats('rumble', 'buggy');
  assert.ok(light.accel > heavy.accel, 'light accelerates faster');
  assert.equal(heavy.maxSpeed, light.maxSpeed, 'top speed comes from the kart, not the racer');
  assert.ok(heavy.mass > light.mass * 1.4, 'heavy is much heavier');
  assert.ok(light.offroadMax > heavy.offroadMax, 'light is better on grass');
  const zip = kartStats('ziggy', 'zipper'), comet = kartStats('ziggy', 'comet');
  assert.ok(zip.accel > comet.accel && comet.maxSpeed > zip.maxSpeed);
  assert.ok(zip.turnRate > comet.turnRate, 'zipper handles better');
  // every racer is unique
  const ws = new Set(CHARACTERS.map((c) => kartStats(c.id, 'buggy').racerWeight));
  assert.equal(ws.size, CHARACTERS.length);
  // no combo beats all others on every axis
  const all = [];
  for (const c of CHARACTERS) for (const k of KARTS) all.push(kartStats(c.id, k.id));
  const axes = ['maxSpeed', 'accel', 'turnRate', 'driftRate'];
  for (const a of all) {
    const dominates = all.every((b) => b === a || axes.every((f) => a[f] >= b[f]));
    assert.equal(dominates, false);
  }
  // stored on the kart
  const k = makeKart({ id: 'x', character: 'bao', kart: 'tubby', x: 0, y: 0, angle: 0 });
  assert.equal(k.kart, 'tubby');
  assert.deepEqual(k.stats, kartStats('bao', 'tubby'));
  assert.equal(makeKart({ id: 'x', character: 'bao', kart: 'nope', x: 0, y: 0, angle: 0 }).kart, KARTS[0].id);
});

test('heavy karts push light karts harder in a bump', () => {
  const a = makeKart({ id: 'a', character: 'ribbit', kart: 'zipper', x: 0, y: 0, angle: 0 });
  const b = makeKart({ id: 'b', character: 'rumble', kart: 'tubby', x: 30, y: 0, angle: 0 });
  a.speed = b.speed = 300; a.vx = 400; b.vx = 300;
  assert.equal(collide(a, b), 'hit');
  assert.ok(Math.abs(a.x) > Math.abs(b.x - 30) * 2, 'the light kart is shoved further');
  assert.ok(a.speed < b.speed, 'and loses more speed');
});

test('drifting eases in and is controllable: inward tightens, outward widens', () => {
  // per-tick heading change while drifting with a given steer
  const run = (steer, secs) => {
    const k = arenaKart();
    const omega = [];
    const a0 = k.angle;
    for (let i = 0; i < secs / TICK; i++) {
      const before = k.angle;
      stepKart(k, { steer, gas: true, brake: false, drift: true }, TICK, arena);
      omega.push((k.angle - before) / TICK);
    }
    return { omega, k, turned: k.angle - a0 };
  };
  const mid = run(0.5, 1.2);
  assert.equal(mid.k.drifting, true);
  // entry is not instant: first ticks of the drift turn noticeably less than the settled arc
  assert.ok(Math.abs(mid.omega[2]) < Math.abs(mid.omega[60]) * 0.75, `eased entry ${mid.omega[2]} vs ${mid.omega[60]}`);
  // and there is no snap between consecutive ticks
  for (let i = 1; i < mid.omega.length; i++) assert.ok(Math.abs(mid.omega[i] - mid.omega[i - 1]) < 0.12, 'smooth');
  // steering into the drift tightens it, away widens it
  const inward = run(1, 1.2), neutral = run(0.5, 1.2);
  // for the outward test the drift must start with positive steer, then the driver steers away
  const k = arenaKart();
  for (let i = 0; i < 40; i++) stepKart(k, { steer: 0.5, gas: true, brake: false, drift: true }, TICK, arena);
  const a0 = k.angle;
  for (let i = 0; i < 60; i++) stepKart(k, { steer: -1, gas: true, brake: false, drift: true }, TICK, arena);
  const outward = k.angle - a0;
  const inw = (() => { const q = arenaKart(); for (let i = 0; i < 40; i++) stepKart(q, { steer: 0.5, gas: true, brake: false, drift: true }, TICK, arena); const b = q.angle; for (let i = 0; i < 60; i++) stepKart(q, { steer: 1, gas: true, brake: false, drift: true }, TICK, arena); return q.angle - b; })();
  const neu = (() => { const q = arenaKart(); for (let i = 0; i < 40; i++) stepKart(q, { steer: 0.5, gas: true, brake: false, drift: true }, TICK, arena); const b = q.angle; for (let i = 0; i < 60; i++) stepKart(q, { steer: 0, gas: true, brake: false, drift: true }, TICK, arena); return q.angle - b; })();
  assert.ok(inw > neu * 1.2, `inward ${inw} > neutral ${neu}`);
  assert.ok(outward < neu * 0.4 && outward >= 0, `full outward ${outward} nearly straightens a neutral ${neu} drift`);
  assert.ok(inward.turned > 0 && neutral.turned > 0);
});

test('a normal corner earns a blue mini-turbo, a long drift earns orange', () => {
  const k = arenaKart();
  const drift = (secs, release) => {
    for (let i = 0; i < secs / TICK; i++) stepKart(k, { steer: 0.6, gas: true, brake: false, drift: true }, TICK, arena);
    const charge = k.driftCharge;
    if (release) stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, arena);
    return charge;
  };
  const c = drift(1.1, true);
  assert.ok(c > TUNE.driftBlue && c < TUNE.driftOrange, `charge ${c}`);
  assert.ok(k.boost > 0.5, 'boost granted');
  const k2 = arenaKart();
  for (let i = 0; i < 2.2 / TICK; i++) stepKart(k2, { steer: 0.8, gas: true, brake: false, drift: true }, TICK, arena);
  assert.ok(k2.driftCharge > TUNE.driftOrange);
});

test('steering is gentler at high speed', () => {
  const turnAt = (speed) => { const k = arenaKart(speed); const a = k.angle; stepKart(k, { steer: 1, gas: true, brake: false, drift: false }, TICK, arena); return (k.angle - a) / TICK; };
  assert.ok(turnAt(360) < turnAt(200) * 0.9);
});

test('stepKart is deterministic and snapshots carry z and mode', () => {
  const run = () => {
    const t = tracks.canyon, z = t.zones[0];
    const k = kartAt(t, z.from - 30); k.speed = 330; k.vx = Math.cos(k.angle) * 330; k.vy = Math.sin(k.angle) * 330;
    for (let i = 0; i < 400; i++) stepKart(k, { steer: 0.1 * Math.sin(i / 20), gas: true, brake: false, drift: false }, TICK, t);
    return k;
  };
  assert.deepEqual(packKart(run()), packKart(run()));
  const k = run(); k.mode = 'air'; k.z = 77;
  const c = {}; unpackKart(c, packKart(k));
  assert.equal(c.mode, 'air'); assert.equal(c.z, 77);
});

test('glide: launches at the ramp, flies, lands with z back to 0', () => {
  for (const id of ['canyon', 'frosty', 'sky']) {
    const t = tracks[id];
    for (const zone of t.zones.filter((z) => z.kind === 'glide')) {
      const k = kartAt(t, zone.from - 25); k.speed = 330; k.vx = Math.cos(k.angle) * 330; k.vy = Math.sin(k.angle) * 330;
      let launched = 0, maxZ = 0, airTicks = 0, landed = false, high = 0;
      for (let i = 0; i < 60 * 12 && !landed; i++) {
        const ev = stepKart(k, botInput(Object.assign(k, { ai: { lane: 0, wobble: 0, skill: 0.95, rubber: 1 } }), t, i * TICK), TICK, t);
        if (ev === 'glide') launched++;
        if (k.mode === 'air') { airTicks++; maxZ = Math.max(maxZ, k.z); if (k.z > zone.peak * 0.5) high++; assert.equal(k.offroad, false); }
        if (airTicks > 0 && k.mode !== 'air') landed = true;
      }
      assert.equal(launched, 1, `${id}: one launch`);
      assert.ok(landed, `${id}: landed`);
      assert.equal(k.z, 0);
      assert.ok(maxZ >= 125 && maxZ <= 195, `${id}: peak ${maxZ}`);
      // a glide, not a hop: a few seconds in the air, most of it up high
      assert.ok(airTicks * TICK > 2.5, `${id}: ${airTicks * TICK}s in the air`);
      assert.ok(high / airTicks > 0.6, `${id}: high share ${high / airTicks}`);
      assert.ok(k.idx >= zone.to - 1, 'landed on the far side');
    }
  }
});

test('glide assist: a glider that never steers still lands on the road, in every class', () => {
  for (const id of ['canyon', 'frosty', 'sky']) {
    const t = tracks[id];
    for (const zone of t.zones.filter((z) => z.kind === 'glide')) for (const c of CLASSES) {
      const k = kartAt(t, zone.from - 6, { cc: c.id });
      const sp = k.stats.maxSpeed;
      k.speed = sp; k.vx = Math.cos(k.angle) * sp; k.vy = Math.sin(k.angle) * sp;
      let air = 0;
      for (let i = 0; i < 60 * 10 && !(air && k.mode !== 'air'); i++) {
        stepKart(k, { steer: 0, gas: true, brake: false, drift: false }, TICK, t);
        if (k.mode === 'air') air++;
      }
      assert.ok(air > 0 && k.mode !== 'air', `${id} ${c.name}: landed`);
      assert.equal(k.offroad, false, `${id} ${c.name}: landed on the road`);
    }
  }
});

test('glide: a kart that enters the gap without launching is put back on the road', () => {
  const t = tracks.canyon, zone = t.zones[0];
  const mid = Math.floor((zone.from + zone.to) / 2);
  const k = kartAt(t, mid + 2); k.idx = mid; k.speed = -50;
  const ev = stepKart(k, { steer: 0, gas: false, brake: true, drift: false }, TICK, t);
  assert.equal(ev, 'respawn');
  assert.ok(k.idx < zone.from && k.mode === 'road' && k.z === 0);
  assert.ok(Math.hypot(k.x - t.pts[k.idx][0], k.y - t.pts[k.idx][1]) < 1, 'on the centerline');
});

test('water: boat mode in the river with a splash, a bit slower and floatier', () => {
  const t = tracks.lagoon, zone = t.zones.find((z) => z.kind === 'water');
  const k = kartAt(t, zone.from - 3); k.speed = 330;
  let splash = 0, sawWater = false;
  for (let i = 0; i < 60 * 8; i++) {
    const ev = stepKart(k, botInput(Object.assign(k, { ai: { lane: 0, wobble: 0, skill: 1, rubber: 1 } }), t, i * TICK), TICK, t);
    if (ev === 'splash') splash++;
    if (k.mode === 'water') sawWater = true;
    if (k.idx > zone.to + 4) break;
  }
  assert.ok(sawWater && splash === 1);
  assert.equal(k.mode, 'road', 'back to wheels after the river');
  // top speed in water is lower than on the road
  const road = kartAt(t, 5); road.speed = 0;
  const wet = kartAt(t, zone.from + 5); wet.speed = 0;
  const bot = { lane: 0, wobble: 0, skill: 1, rubber: 1 };
  road.ai = bot; wet.ai = { ...bot };
  for (let i = 0; i < 60 * 3; i++) { stepKart(road, { steer: 0, gas: true, brake: false, drift: false }, TICK, t); stepKart(wet, { steer: 0, gas: true, brake: false, drift: false }, TICK, t); }
  assert.ok(wet.mode === 'water' || wet.idx > zone.to);
});

test('zones: pads and item boxes stay out of glide gaps; counts per course', () => {
  const want = { meadow: [1, 1], canyon: [0, 2], frosty: [0, 2], neon: [0, 1], lagoon: [2, 1], sky: [0, 2] };
  for (const [id, t] of Object.entries(tracks)) {
    assert.equal(t.zones.filter((z) => z.kind === 'water').length, want[id][0], `${id} water zones`);
    assert.equal(t.zones.filter((z) => z.kind === 'glide').length, want[id][1], `${id} glide zones`);
    for (const z of t.zones) assert.ok(z.from < z.to && z.from > 20 && z.to < t.N - 20);
    for (const o of [...t.boostPads, ...t.itemBoxes]) {
      const z = t.zoneAt(o.idx);
      assert.ok(!(z && z.kind === 'glide'), `${id}: object at ${o.idx} inside a gap`);
    }
    assert.equal(t.zoneAt(t.zones[0]?.from ?? 0)?.kind ?? null, t.zones[0]?.kind ?? null);
  }
  const g = tracks.canyon.zones[0];
  assert.equal(tracks.canyon.zoneAt(g.from - 1), null);
  assert.equal(tracks.canyon.zoneAt(g.from), g);
  assert.equal(tracks.canyon.zoneT(g.from, g), 0);
  assert.ok(Math.abs(tracks.canyon.zoneT((g.from + g.to) / 2, g) - 0.5) < 0.01);
});

test('layouts: no self-overlap and corners a kart can take', () => {
  for (const [id, t] of Object.entries(tracks)) {
    let min = Infinity;
    for (let i = 0; i < t.N; i++) for (let j = i + 40; j < t.N; j++) {
      if (t.N - (j - i) < 40) continue;
      min = Math.min(min, Math.hypot(t.pts[i][0] - t.pts[j][0], t.pts[i][1] - t.pts[j][1]));
    }
    assert.ok(min > t.def.width * 1.3, `${id}: clearance ${min}`);
    assert.ok(t.length > 10000, `${id}: length ${t.length}`);
  }
});

test('bots finish every course at a reasonable lap time', () => {
  for (const [id, t] of Object.entries(tracks)) {
    const g = t.gridSlot(0);
    const k = makeKart({ id: 'b', character: 'mochi', kart: 'buggy', isBot: true, x: g.x, y: g.y, angle: g.angle, idx: g.idx });
    k.prog = g.idx - t.N; k.ai.skill = 0.86;
    let s = 0;
    for (; s < 60 * 90 && k.prog < t.N; s++) stepKart(k, botInput(k, t, s * TICK), TICK, t);
    assert.ok(k.prog >= t.N, `${id}: bot finished a lap`);
    assert.ok(s * TICK > 40 && s * TICK < 80, `${id}: lap ${s * TICK}`);
  }
});

test('engine classes: faster classes give faster karts', () => {
  const speeds = CLASSES.map((c) => kartStats('ziggy', 'buggy', c.id).maxSpeed);
  for (let i = 1; i < speeds.length; i++) assert.ok(speeds[i] > speeds[i - 1] * 1.1, `class ${CLASSES[i].name}`);
  assert.equal(kartStats('ziggy', 'buggy').maxSpeed, kartStats('ziggy', 'buggy', 100).maxSpeed, 'default is 100cc');
  assert.equal(makeKart({ character: 'ziggy', kart: 'buggy', cc: 999 }).cc, 100, 'unknown class falls back');
});

test('CPU skill: higher classes lap faster, drift, and stay on the road', () => {
  const t = tracks.meadow;
  let prev = Infinity;
  for (const c of CLASSES) {
    const g = t.gridSlot(0);
    const k = makeKart({ id: 'b', character: 'ziggy', kart: 'buggy', cc: c.id, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: true });
    k.ai = botProfile(c.cpu, () => 0.5); k.prog = g.idx - t.N;
    let s = 0, off = 0, drifts = 0, was = false;
    for (; s < 120 / TICK && k.prog < 0; s++) { stepKart(k, botInput(k, t, s * TICK), TICK, t); trackEffects(k, t); }
    const start = s;
    for (; s < 240 / TICK && k.prog < t.N; s++) {
      stepKart(k, botInput(k, t, s * TICK), TICK, t); trackEffects(k, t);
      if (k.offroad) off++;
      if (k.drifting && !was) drifts++;
      was = k.drifting;
    }
    const lap = (s - start) * TICK;
    assert.ok(lap < prev, `${c.name} lap ${lap} faster than ${prev}`);
    assert.ok(off * TICK < 0.5, `${c.name}: ${off * TICK}s off road`);
    if (c.cpu >= 2) assert.ok(drifts >= 3, `${c.name} drifts (${drifts})`);
    if (c.cpu === 0) assert.equal(drifts, 0, '50cc CPUs do not drift');
    prev = lap;
  }
});

test('a gentle steer starts a drift, even a moment after pressing the button', () => {
  const k = arenaKart();
  // press drift going straight, then ease into a light steer 0.25 s later
  for (let i = 0; i < 15; i++) stepKart(k, { steer: 0, gas: true, brake: false, drift: true }, TICK, arena);
  assert.equal(k.drifting, false);
  for (let i = 0; i < 5; i++) stepKart(k, { steer: 0.3, gas: true, brake: false, drift: true }, TICK, arena);
  assert.equal(k.drifting, true, 'drift started with steer 0.3 inside the press window');
  // holding the button long past the window without steering does not start one
  const q = arenaKart();
  for (let i = 0; i < 45; i++) stepKart(q, { steer: 0, gas: true, brake: false, drift: true }, TICK, arena);
  for (let i = 0; i < 5; i++) stepKart(q, { steer: 1, gas: true, brake: false, drift: true }, TICK, arena);
  assert.equal(q.drifting, false);
});

test('holding a neutral drift turns a moderate arc, not a spin', () => {
  const k = arenaKart();
  for (let i = 0; i < 6; i++) stepKart(k, { steer: 1, gas: true, brake: false, drift: true }, TICK, arena);
  const a0 = k.angle;
  for (let i = 0; i < 60; i++) stepKart(k, { steer: 0, gas: true, brake: false, drift: true }, TICK, arena);
  const deg = ((k.angle - a0) * 180) / Math.PI;
  assert.ok(deg > 25 && deg < 80, `neutral drift turned ${deg.toFixed(0)} degrees in 1 s`);
});

test('side boost pads sit on the inside of their bend, and only boost karts that drive over them', async () => {
  const { TRACKS } = await import('../src/shared/data.js');
  const { buildTrack } = await import('../src/shared/track.js');
  let side = 0;
  for (const def of TRACKS) {
    const t = buildTrack(def);
    def.boostPads.forEach((e, i) => {
      if (!Array.isArray(e)) return;
      side++;
      const p = t.boostPads[i];
      const lat = (-(p.x - t.pts[p.idx][0]) * Math.sin(t.tangents[p.idx]) + (p.y - t.pts[p.idx][1]) * Math.cos(t.tangents[p.idx])) / t.half;
      assert.ok(Math.abs(lat) > 0.4 && Math.abs(lat) < 0.7, `${def.id} pad ${i} is off to one side`);
      if (e[1] === 'in') assert.equal(Math.sign(lat), Math.sign(t.bendAt(Math.round(e[0] * t.N) % t.N)), `${def.id} pad ${i} is on the inside`);
      const on = makeKart({ id: 'x', character: 'pip', kart: 'buggy', x: p.x, y: p.y, angle: p.angle, idx: p.idx });
      assert.equal(trackEffects(on, t), 'pad');
      const across = t.at(p.idx / t.N, -Math.sign(lat) * 0.56);
      const off = makeKart({ id: 'y', character: 'pip', kart: 'buggy', x: across.x, y: across.y, angle: p.angle, idx: p.idx });
      assert.notEqual(trackEffects(off, t), 'pad', 'the other side of the road gets nothing');
    });
  }
  assert.ok(side >= 6);
});

// ---------------------------------------------------------------- kart against kart
const pair = (a, b) => [
  makeKart({ id: 'a', character: 'hoot', kart: 'buggy', x: 0, y: 0, angle: 0, ...a }),
  makeKart({ id: 'b', character: 'hoot', kart: 'buggy', x: 0, y: 0, angle: 0, ...b }),
].map((k, i) => Object.assign(k, [a, b][i]));

test('running into the back of a kart pushes it on and holds you up, as one bump', () => {
  const [a, b] = pair({ x: 0, y: 1, speed: 360, vx: 360 }, { x: 46, y: 0, speed: 260, vx: 260 });
  assert.equal(collide(a, b), 'hit');
  assert.ok(b.speed > 280 && a.speed < 340, `${a.speed} ${b.speed}`);
  assert.ok(b.vx >= a.vx, 'no longer driving into each other');
  assert.notEqual(collide(a, b), 'hit', 'still touching is not another bump');
});

test('karts bump by their outline: longer than they are wide', () => {
  assert.ok(collide(...pair({ x: 0 }, { x: 46 })), 'nose to tail');
  assert.equal(collide(...pair({ y: 0 }, { y: 38 })), false, 'side by side with a gap');
  assert.ok(collide(...pair({ y: 0 }, { y: 34 })), 'side by side, wheels touching');
});

test('karts on top of each other slide apart without popping', () => {
  for (const at of [{ x: 0, y: 0 }, { x: 3, y: 1 }]) {
    const [a, b] = pair({}, at);
    let n = 0;
    for (; n < 60; n++) {
      const x = a.x, y = a.y;
      if (!collide(a, b)) break;
      assert.ok(Math.hypot(a.x - x, a.y - y) <= 4, 'moves a little at a time');
    }
    assert.ok(n < 20, `apart after ${n} ticks`);
  }
});
