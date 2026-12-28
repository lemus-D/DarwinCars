// Shortcuts and side routes: getting in takes a hop or a boost, staying on takes care, and laps still count.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CLASSES } from '../src/shared/data.js';
import { buildTrack, DECK } from '../src/shared/track.js';
import { TICK, TUNE, makeKart, stepKart, trackEffects, packKart, unpackKart, botProfile } from '../src/shared/physics.js';

const tracks = TRACKS.map(buildTrack);
const each = (fn) => { for (const t of tracks) for (const r of t.routes) fn(t, r, `${t.def.id} ${r.kind}`); };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LONG = { steer: 0, gas: true, brake: false, drift: false, item: false };

// a kart lined up on the apron, on its way in
function lined(t, r, over = {}) {
  const a = r.angles[0], d = 150, k = makeKart({ id: 'me', character: 'ziggy', kart: 'buggy', cc: 100, x: r.pts[0][0] - Math.cos(a) * d, y: r.pts[0][1] - Math.sin(a) * d, angle: a, idx: r.from, ...over });
  k.idx = k.prog = t.nearest(k.x, k.y, r.from).idx; k.speed = k.stats.maxSpeed; k.vx = Math.cos(a) * k.speed; k.vy = Math.sin(a) * k.speed;
  return k;
}
// what a careful player does: follow the deck, ease off in the tight bits and hop where it is needed
function press(k, r, { hopIn = true, hopHoles = true, lift = true } = {}) {
  const w = r.where(k.x, k.y, k.route ? k.ri : 0), a0 = r.angles[0], s = w.s + 45 + k.speed * 0.18; // looks further ahead the faster it goes
  const j = Math.max(0, Math.min(r.n, Math.round(s / r.step))), e = s < 0 ? s : s > r.len ? s - r.len : 0, a = s < 0 ? a0 : r.angles[j];
  const steer = Math.max(-1, Math.min(1, wrap(Math.atan2(r.pts[j][1] + Math.sin(a) * e - k.y, r.pts[j][0] + Math.cos(a) * e - k.x) - k.angle) * 4));
  const next = r.holes.find((h) => !h.leap && h.from > w.s - 2);
  const hop = k.route ? hopHoles && next && next.from - w.s < k.speed * 0.07 : hopIn && r.gate === 'hop' && w.s < 0 && -w.s < k.speed * 0.12;
  return { ...LONG, steer, gas: !(lift && k.route && Math.abs(steer) > 0.6), drift: !!hop };
}
function drive(t, r, k, how = {}, each = () => {}) {
  const ev = [];
  for (let n = 0; n < 30 / TICK; n++) {
    const was = k.route, e = stepKart(k, press(k, r, how), TICK, t);
    trackEffects(k, t); each(k);
    if (['route', 'bonk', 'fall', 'respawn'].includes(e)) ev.push(e);
    if (e === 'bonk' || e === 'respawn' || (was && !k.route)) break;
  }
  return ev;
}
const charged = (t, r, o) => { const k = lined(t, r, o); if (r.gate === 'boost') k.boost = 0.8; return k; };

test('every track has a shortcut and a side route, and they are gated', () => {
  for (const t of tracks) assert.deepEqual(t.routes.map((r) => r.kind), ['short', 'alt'], t.def.id);
  each((t, r, name) => { assert.ok(['hop', 'boost'].includes(r.gate), name); assert.ok(r.holes.some((h) => !h.leap), name); });
});

test('a hop gate throws you back unless you hop it', () => {
  each((t, r, name) => { if (r.gate === 'hop') { const k = lined(t, r); assert.deepEqual(drive(t, r, k, { hopIn: false }), ['bonk'], name); assert.equal(k.route, 0); assert.ok(k.speed < 0); } });
});

test('a boost gate drops you in unless you are boosting', () => {
  each((t, r, name) => { if (r.gate === 'boost') { const k = lined(t, r); assert.deepEqual(drive(t, r, k), ['route', 'fall', 'respawn'], name); } });
});

for (const { id: cc } of CLASSES) test(`done right, every route goes all the way at ${cc}cc, and the lap counter follows`, () => {
  each((t, r, name) => {
    const k = charged(t, r, { cc }); let last = k.prog;
    const ev = drive(t, r, k, {}, () => { assert.ok(Math.abs(k.prog - last) < 12, `${name}: progress jumps ${last} -> ${k.prog}`); last = k.prog; });
    assert.deepEqual(ev, ['route'], name);
    assert.ok(Math.abs(k.prog - r.to) <= 6, `${name}: ${k.prog} vs ${r.to}`);
    // and the road picks up where the deck leaves off
    for (let n = 0; n < 5; n++) stepKart(k, LONG, TICK, t);
    assert.ok(Math.abs(k.prog - r.to) < 25, `${name}: after ${k.prog} vs ${r.to}`);
  });
});

test('a hole you do not hop, or an edge you drive over, puts you back at the fork, stopped', () => {
  each((t, r, name) => {
    const k = charged(t, r);
    assert.deepEqual(drive(t, r, k, { hopHoles: false }), ['route', 'fall', 'respawn'], name);
    assert.ok(Math.abs(k.idx - r.from) <= 1 && k.speed === 0 && k.route === 0 && k.fall === 0 && k.z === 0, name);
    assert.ok(Math.abs(k.prog - r.from) <= 2, `${name}: progress ${k.prog}`);

    const q = charged(t, r), ev = [];
    for (let n = 0; n < 10 / TICK && !ev.includes('respawn'); n++) {
      const inp = press(q, r); if (q.route && r.where(q.x, q.y, q.ri).s > DECK.ramp + DECK.leap) inp.steer = 1;
      const e = stepKart(q, inp, TICK, t); if (e === 'fall' || e === 'respawn') ev.push(e);
    }
    assert.deepEqual(ev, ['fall', 'respawn'], `${name} over the edge`);
  });
});

test('near the side of a deck you are eased back, but steering outward still takes you over', () => {
  // seconds until a kart drifting toward the side, just past the entrance gap, falls (a full second if it stays on)
  const lasts = (t, r, side, steer) => {
    const j = Math.round((DECK.ramp + DECK.leap + 5) / r.step), a = r.angles[j], lat = side * r.half * 0.5;
    const k = makeKart({ id: 'me', character: 'ziggy', kart: 'buggy', cc: 100, x: r.pts[j][0] - Math.sin(a) * lat, y: r.pts[j][1] + Math.cos(a) * lat, angle: a + side * 0.15, idx: r.from });
    k.route = r.id; k.ri = j; k.speed = k.stats.maxSpeed; k.vx = Math.cos(k.angle) * k.speed; k.vy = Math.sin(k.angle) * k.speed;
    for (let n = 0; n < 1 / TICK; n++) if (stepKart(k, { ...LONG, steer }, TICK, t) === 'fall') return n * TICK;
    return 1;
  };
  let on = 0, off = 0; const guide = TUNE.deckGuide;
  each((t, r, name) => {
    for (const side of [1, -1]) {
      assert.ok(lasts(t, r, side, side) < 0.6, `${name} side ${side}: steering outward`);
      on += lasts(t, r, side, 0);
      try { TUNE.deckGuide = 0; off += lasts(t, r, side, 0); } finally { TUNE.deckGuide = guide; }
    }
  });
  assert.ok(on > off * 1.2, `with the guide ${on}, without ${off}`);
});

test('a hop just after the lip of a hole still counts', () => {
  each((t, r, name) => {
    const h = r.holes.find((q) => !q.leap);
    for (const [past, hop, want] of [[8, true, false], [8, false, true], [20, true, true]]) {
      const s = h.from + past, j = Math.round(s / r.step), a = r.angles[j], o = s - j * r.step;
      const k = makeKart({ id: 'me', character: 'ziggy', kart: 'buggy', cc: 100, x: r.pts[j][0] + Math.cos(a) * o, y: r.pts[j][1] + Math.sin(a) * o, angle: a, idx: r.from });
      k.route = r.id; k.ri = j; k.idx = k.prog = r.from + Math.round((s / r.len) * (r.to - r.from)); k.speed = k.stats.maxSpeed; k.vx = Math.cos(a) * k.speed; k.vy = Math.sin(a) * k.speed;
      let fell = false;
      for (let n = 0; n < 0.15 / TICK && !fell; n++) fell = stepKart(k, { ...LONG, drift: hop }, TICK, t) === 'fall';
      assert.equal(fell, want, `${name} ${past} ${hop}`);
    }
  });
});

test('CPU racers stay on the road', () => {
  each((t, r, name) => { const k = charged(t, r); k.ai = { ...botProfile(3, () => 0.5), rubber: 1 }; drive(t, r, k, {}, () => assert.equal(k.route, 0, name)); });
});

test('the way in points off the road, not along it', () => {
  each((t, r, name) => assert.ok(Math.abs(wrap(r.angles[0] - t.tangents[r.from])) > 0.25, name));
});

test('a kart on a deck survives the trip over the network, and is predicted the same there', () => {
  each((t, r, name) => {
    const host = charged(t, r);
    const mine = makeKart({ id: 'me', character: 'ziggy', kart: 'buggy', cc: 100, ...t.gridSlot(0) }); let on = 0, far = 0;
    for (let n = 0; n < 20 / TICK; n++) {
      const was = host.route, inp = press(host, r);
      if (n % 3 === 0) unpackKart(mine, packKart(host));
      stepKart(host, inp, TICK, t); stepKart(mine, inp, TICK, t); trackEffects(host, t); trackEffects(mine, t);
      if (host.route) { on++; far = Math.max(far, Math.hypot(host.x - mine.x, host.y - mine.y, host.z - mine.z)); assert.equal(mine.route, host.route, name); }
      if (was && !host.route) break;
    }
    assert.ok(on > 60, name); assert.ok(far < 2, `${name}: ${far}`);
  });
});
