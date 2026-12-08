// Drift lab: scripted drivers on the real stepKart (patched copy physx.js with a pluggable drift model).
import { TICK, TUNE, DRIFT, defaultDriftModel, makeKart, stepKart, trackEffects } from './physx.js';
import { tracks, bends, curv, angDiff, deg, lateral, SP } from './lib.mjs';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const BASE_TUNE = { ...TUNE };

// ---------------------------------------------------------------- parameter sets
export function applySet(set) {
  Object.assign(TUNE, BASE_TUNE, set.tune || {});
  DRIFT.model = set.model || defaultDriftModel;
}

// precomputed per track: curvature and bends
export const TR = tracks.map((t) => {
  const k = curv(t), N = t.N;
  const bs = bends(t).filter((b) => !b.glide);
  // drift entry: where the bend's curvature first reaches 40% of its peak
  for (const b of bs) { let o = 0; while (o < b.len && Math.abs(k[(b.from + o) % N]) < 0.4 * b.kmax) o++; b.entry = (b.from + o) % N; }
  return { t, k, bends: bs };
});

export function newKart(track, idx, combo, lat = 0) {
  const [character, kart, cc] = combo;
  const p = track.at(idx / track.N, lat);
  const k = makeKart({ id: 'p', character, kart, cc, x: p.x, y: p.y, angle: p.angle, idx: p.idx });
  k.speed = k.stats.maxSpeed; k.vx = Math.cos(p.angle) * k.speed; k.vy = Math.sin(p.angle) * k.speed;
  return k;
}
const clone = (k) => ({ ...k });

// remaining road turn (rad, signed + = right) over the next n samples
function roadAhead(T, idx, n) { let s = 0; for (let o = 0; o < n; o++) s += T.k[(idx + o) % T.t.N]; return s; }

// no-drift line follower (pure pursuit like the bots, gain 2.2). inside: take the inside of bends
export function pursuit(k, T, inside = 0) {
  const track = T.t, N = track.N;
  const look = 7 + Math.floor(Math.abs(k.speed) / 40);
  const i = (k.idx + look) % N, a = track.tangents[i];
  const bend = roadAhead(T, k.idx + 3, look * 2); // + right
  const lane = clamp(bend * 0.8, -0.45, 0.45) * inside; // + = right
  // point at lateral offset `lane` (+ = right, as in lateral()): p + lane*half*(-sin a, cos a)
  const px = track.pts[i][0] - Math.sin(a) * lane * track.half, py = track.pts[i][1] + Math.cos(a) * lane * track.half;
  const want = Math.atan2(py - k.y, px - k.x);
  return clamp(angDiff(want, k.angle) * 2.2, -1, 1);
}

const velDir = (k) => Math.atan2(k.vy, k.vx);
const CANDS = { skill: [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1], key: [-1, 0, 1] };

// MPC drift controller: pick the steer (held over the horizon) whose rollout best keeps the kart near laneT
function mpcSteer(k, T, cands, horizon, laneT) {
  let best = null, bestC = Infinity, bestOff = false;
  for (const s of cands) {
    const c = clone(k); let cost = 0, off = false;
    for (let j = 1; j <= horizon; j++) {
      stepKart(c, { steer: s, gas: true, brake: false, drift: true }, TICK, T.t);
      if (j % 6 === 0 || j === horizon) {
        const lat = lateral(T.t, c.idx, c.x, c.y);
        const e = lat - laneT;
        cost += e * e + 30 * Math.max(0, Math.abs(lat) - 0.75) ** 2;
        if (Math.abs(lat) > 0.97 || c.offroad) off = true;
      }
    }
    const h = angDiff(velDir(c), T.t.tangents[c.idx]);
    cost += 1.5 * h * h;
    if (cost < bestC) { bestC = cost; best = s; bestOff = off; }
  }
  return { steer: best, off: bestOff };
}

/**
 * One drift through bend b, as a per-tick controller. policy:
 *  skill  analog MPC (re-plans every `every` ticks, applies after `delay` ticks), bails out if it predicts leaving the road
 *  key    same, steer limited to -1/0/1 (keyboard; feathering possible at the re-plan rate)
 *  naive  steer into the bend for 0.1 s, then neutral, release after holdT seconds
 *  naiveLong  neutral, held for the whole bend (nominal bend time at top speed), no corrections
 * All MPC policies release when the road ahead straightens (remaining turn over the next 0.35 s < relTurn rad).
 */
export function makeDrift(T, b, policy, opts = {}) {
  const N = T.t.N, dir = b.sign;
  const every = opts.every ?? 6, delay = opts.delay ?? 0, holdT = opts.holdT ?? 1.0;
  const st = { tick: 0, done: false, bail: false, queue: [], steer: dir, maxC: 0, started: false };
  st.step = (k) => {
    let steer = st.steer, drift = true;
    if (st.tick === 0) steer = dir;
    else if (policy === 'naive' || policy === 'naiveLong') {
      steer = st.tick < 6 ? dir : 0;
      if (st.tick * TICK >= (policy === "naive" ? holdT : ((b.to - b.entry + N) % N) * SP / k.stats.maxSpeed + 0.1)) drift = false;
    } else if (policy === 'const') {
      steer = st.tick < 6 ? dir : opts.c * dir;
      if (st.tick > 6) {
        const look = Math.max(6, Math.round(k.speed * 0.35 / SP));
        const rem = roadAhead(T, k.idx, look) * dir;
        const dpast = (k.idx - b.to + N) % N;
        if (rem < (opts.relTurn ?? 0.1) || (dpast > 0 && dpast < N / 2)) drift = false;
      }
    } else {
      if (st.tick % every === 0) {
        const p = mpcSteer(k, T, CANDS[policy], opts.horizon ?? 36, (opts.laneT ?? 0) * dir);
        st.queue.push({ at: st.tick + delay, steer: p.steer });
        if (opts.bailMode !== 'now' && st.tick > 1 && p.off && opts.bail !== false) { drift = false; st.bail = true; }
      }
      if (opts.bailMode === 'now' && st.tick > 1 && Math.abs(lateral(T.t, k.idx, k.x, k.y)) > 0.85) { drift = false; st.bail = true; }
      {
      }
      while (st.queue.length && st.queue[0].at <= st.tick) st.steer = st.queue.shift().steer;
      steer = st.tick < 2 ? dir : (opts.init != null && st.tick < delay + 1 && st.tick >= 6) ? opts.init * dir : st.steer;
      if (st.tick > 6) {
        const look = Math.max(6, Math.round(k.speed * 0.35 / SP));
        const rem = roadAhead(T, k.idx, look) * dir;
        const dpast = (k.idx - b.to + N) % N;
        if (rem < (opts.relTurn ?? 0.1) || (dpast > 0 && dpast < N / 2)) drift = false;
      }
    }
    if (st.tick > 3 && !k.drifting) drift = false;
    if (st.tick > 600) drift = false;
    st.tick++;
    if (k.drifting) st.started = true;
    st.maxC = Math.max(st.maxC, k.driftCharge);
    if (!drift) st.done = true;
    return { steer, gas: true, brake: false, drift };
  };
  return st;
}

/** Drift one bend from 50 samples ahead; metrics as in tools/playtest/report.mjs (over-rotation, off road during or 0.75 s after). */
export function driftBend(T, b, combo, policy, opts = {}) {
  const track = T.t, N = track.N, dir = b.sign;
  const k = newKart(track, (b.entry - 50 + N) % N, combo);
  const startIdx = (b.entry - (opts.lead ?? 4) + N) % N;
  let guard = 0;
  while (k.idx !== startIdx && guard++ < 2000) stepKart(k, { steer: pursuit(k, T), gas: true, brake: false, drift: false }, TICK, track);
  const D = makeDrift(T, b, policy, opts);
  let turn = 0, a = k.angle, off = false, offDuring = false, maxOutside = -9, rels = [], ticks = 0, i0 = k.idx, maxHdg = 0;
  while (!D.done) {
    const inp = D.step(k);
    stepKart(k, inp, TICK, track);
    if (D.done) break;
    ticks++;
    turn += angDiff(k.angle, a); a = k.angle;
    const lat = lateral(track, k.idx, k.x, k.y);
    maxOutside = Math.max(maxOutside, -lat * dir);
    maxHdg = Math.max(maxHdg, angDiff(k.angle, track.tangents[k.idx]) * dir);
    if (k.offroad) offDuring = true;
    rels.push(inp.steer * dir);
  }
  if (!D.started) return null;
  const i1 = k.idx;
  const roadTurn = angDiff(track.tangents[i1], track.tangents[i0]);
  for (let j = 0; j < 45; j++) {
    stepKart(k, { steer: pursuit(k, T), gas: true, brake: false, drift: false }, TICK, track);
    const lat = lateral(track, k.idx, k.x, k.y);
    maxOutside = Math.max(maxOutside, -lat * dir);
    if (k.offroad) off = true;
  }
  const tier = D.maxC > TUNE.driftOrange ? 2 : D.maxC > TUNE.driftBlue ? 1 : 0;
  return {
    dur: ticks * TICK, tier, bail: D.bail, off: off || offDuring, offDuring,
    kartTurn: deg(turn), roadTurn: deg(roadTurn), over: Math.abs(deg(turn)) - Math.abs(deg(roadTurn)), maxHdg: deg(maxHdg),
    maxOutside, meanRel: rels.reduce((s, v) => s + v, 0) / Math.max(1, rels.length),
  };
}

/** Full laps: policy 'none' / 'noneIn' (inside line) or a drift policy on every non-glide bend. Returns lap-2 time. */
export function lapTime(T, combo, policy, opts = {}) {
  const track = T.t, N = track.N;
  const k = newKart(track, 0, combo);
  const bendAt = new Map();
  for (const b of T.bends) bendAt.set((b.entry - (opts.lead ?? 4) + N) % N, b);
  let t = 0, tLap1 = null, offT = 0, D = null, post = 0, offD = false;
  const res = { drifts: 0, tiers: [0, 0, 0], offDrifts: 0, bails: 0 };
  const drifting = policy !== 'none' && policy !== 'noneIn';
  while (k.prog < 2 * N && t < 400) {
    if (tLap1 !== null && !D && drifting && bendAt.has(k.idx) && k.mode !== 'air' && k.speed > 175 * k.stats.cls && !k.offroad) { D = makeDrift(T, bendAt.get(k.idx), policy, opts); post = 0; offD = false; }
    let inp;
    if (D && !D.done) {
      inp = D.step(k);
      if (D.done) { res.drifts++; res.tiers[D.maxC > TUNE.driftOrange ? 2 : D.maxC > TUNE.driftBlue ? 1 : 0]++; if (D.bail) res.bails++; }
    } else inp = { steer: pursuit(k, T, policy === 'noneIn' ? 1 : 0), gas: true, brake: false, drift: false };
    stepKart(k, inp, TICK, track); trackEffects(k, track);
    if (D) { if (k.offroad) offD = true; if (D.done && ++post > 45) { if (offD) res.offDrifts++; D = null; } }
    t += TICK;
    if (tLap1 !== null && k.offroad) offT += TICK;
    if (tLap1 === null && k.prog >= N) tLap1 = t;
  }
  return { lap2: t - tLap1, offT, ...res };
}

// steady-state turn rates on an open plane (fake track): normal lock, drift full away / half away / neutral / full in; time to blue / orange
const PLANE = { N: 1, half: 1e9, grip: 10, tangents: [0], pts: [[0, 0]], bounds: { minX: -1e9, minY: -1e9, maxX: 1e9, maxY: 1e9 }, nearest: () => ({ idx: 0, dist: 0 }), zoneAt: () => null };
export function rates(combo, grip = 10) {
  const out = {};
  const plane = { ...PLANE, grip };
  const mk = () => { const [character, kart, cc] = combo; const k = makeKart({ id: 'p', character, kart, cc, x: 0, y: 0, angle: 0, idx: 0 }); k.speed = k.stats.maxSpeed; k.vx = k.speed; k.vy = 0; return k; };
  { const k = mk(); for (let i = 0; i < 60; i++) stepKart(k, { steer: 1, gas: true, drift: false }, TICK, plane);
    const a0 = k.angle; for (let i = 0; i < 30; i++) stepKart(k, { steer: 1, gas: true, drift: false }, TICK, plane); out.normal = deg((k.angle - a0) * 2); }
  for (const [name, rel] of [['away', -1], ['away50', -0.5], ['neutral', 0], ['into50', 0.5], ['into', 1]]) {
    const k = mk(); let tBlue = null, tOr = null, a10 = 0, a15 = 0, slip = 0, vmag = 0, a025 = 0;
    for (let i = 0; i < 150; i++) {
      stepKart(k, { steer: i < 6 ? 1 : rel, gas: true, drift: true }, TICK, plane);
      if (tBlue === null && k.driftCharge > TUNE.driftBlue) tBlue = (i + 1) * TICK;
      if (tOr === null && k.driftCharge > TUNE.driftOrange) tOr = (i + 1) * TICK;
      if (i === 14) a025 = k.angle;
      if (i === 59) a10 = k.angle;
      if (i === 89) { a15 = k.angle; slip = deg(angDiff(k.angle, Math.atan2(k.vy, k.vx))); vmag = Math.hypot(k.vx, k.vy) / k.speed; }
    }
    out[name] = deg((a15 - a10) * 2);
    if (name === 'neutral') { out.tBlue = tBlue; out.tOrange = tOr; out.slip = slip; out.vmag = vmag; out.kick025 = deg(a025); }
    if (name === 'away') out.tBlueAway = tBlue;
  }
  { const k = mk(); let a = 0; for (let i = 0; i < 400; i++) { stepKart(k, { steer: i < 6 ? 1 : 0, gas: true, drift: true }, TICK, plane); if (k.driftCharge > TUNE.driftOrange) { a = deg(k.angle); break; } } out.turnAtOrange = a; }
  return out;
}
