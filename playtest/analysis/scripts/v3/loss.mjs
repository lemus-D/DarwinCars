// Time lost per spin-out hit (oil/rush knock = room.js:494) on the real physics, real tracks.
import { makeKart, stepKart, botInput, botProfile, trackEffects, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
const knock = (k) => { k.spin = 1.1; k.speed *= 0.35; k.boost = 0; k.drifting = false; k.driftCharge = 0; k.trickDone = 0; };
function mk(track, ch, kt, cc) {
  const g = track.startPos ? track.startPos(0) : null;
  const k = makeKart({ id: 'x', character: ch, kart: kt, cc, x: track.pts[0][0], y: track.pts[0][1], angle: track.tangents[0], idx: 0, isBot: true });
  Object.assign(k.ai, { skill: 1, rubber: 1, rubberMax: 0, drift: Infinity, wobbleAmp: 0, lane: 0, line: 0 });
  return k;
}
function clone(k) { return { ...k, ai: { ...k.ai }, stats: k.stats }; }
function run(k, track, ticks, t0, hitAt = -1, boostAt = -1) {
  const out = [];
  for (let i = 0; i < ticks; i++) {
    if (i === boostAt) k.boost = 0.8;
    if (i === hitAt) knock(k);
    const inp = botInput(k, track, t0 + i * TICK);
    inp.brake = false; inp.gas = true; inp.drift = false;
    stepKart(k, inp, TICK, track);
    out.push({ prog: k.prog, speed: k.speed, spin: k.spin, x: k.x, y: k.y });
  }
  return out;
}
const SP = 14;
for (const [trackId, ch, kt, cc, boosted] of [
  ['meadow', 'ribbit', 'zipper', 100, false], ['meadow', 'ribbit', 'zipper', 100, true],
  ['lagoon', 'clover', 'tubby', 100, false], ['lagoon', 'clover', 'tubby', 100, true],
  ['neon', 'rumble', 'comet', 200, false], ['neon', 'rumble', 'comet', 200, true],
  ['meadow', 'ziggy', 'buggy', 100, false], ['meadow', 'ziggy', 'buggy', 200, false],
  ['neon', 'ziggy', 'buggy', 100, false], ['neon', 'ziggy', 'buggy', 200, false],
]) {
  const def = TRACKS.find((t) => t.id === trackId), track = buildTrack(def);
  // warm up 6 s to reach top speed; skip zones by testing several hit points and taking median
  const losses = [], zeroT = [], recov = [];
  for (const warm of [360, 420, 480, 540, 600, 900, 1200, 1500]) {
    const k = mk(track, ch, kt, cc);
    run(k, track, warm, 0);
    if (track.zoneAt(k.idx)) continue;
    const A = clone(k), B = clone(k);
    const boostAt = boosted ? 0 : -1, hitAt = boosted ? 15 : 0;
    const base = run(A, track, 600, warm * TICK, -1, boostAt), hit = run(B, track, 600, warm * TICK, hitAt, boostAt);
    // time lost: at end, progress deficit converted using time for hit kart to reach base end progress
    const target = base[base.length - 1 - 120].prog; // base prog at tick 480
    const j = hit.findIndex((r) => r.prog >= target);
    if (j < 0) continue;
    losses.push((j - 479) * TICK);
    const pre = (boosted ? base[hitAt - 1] : { speed: k.speed }).speed;
    const z = hit.findIndex((r, i) => i >= hitAt && r.speed <= 1);
    zeroT.push((z - hitAt) * TICK);
    const top = k.stats.maxSpeed;
    const r95 = hit.findIndex((r, i) => i > hitAt + 66 && r.speed >= 0.95 * top);
    recov.push((r95 - hitAt) * TICK);
    if (losses.length === 1) console.log(`  pre-hit speed ${pre.toFixed(0)}, right after hit ${(hit[hitAt].speed).toFixed(0)}`);
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  console.log(`${trackId} ${ch}/${kt} ${cc}cc${boosted ? ' (hit while boosted)' : ''}: n=${losses.length} time lost median ${med(losses).toFixed(2)}s range ${Math.min(...losses).toFixed(2)}-${Math.max(...losses).toFixed(2)}; speed hits ~0 after ${med(zeroT).toFixed(2)}s; back to 95% top after ${med(recov).toFixed(2)}s`);
}
