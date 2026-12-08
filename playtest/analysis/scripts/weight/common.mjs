const R = '/home/user/DarwinCars/src/shared/';
export const P = await import(R + 'physics.js');
export const D = await import(R + 'data.js');
export const T = await import(R + 'track.js');
const { TICK, TUNE, makeKart, stepKart, botInput, botProfile, trackEffects, kartStats } = P;
if (process.env.ACCEL) P.TUNE.accel = +process.env.ACCEL;
export const tracks = Object.fromEntries(D.TRACKS.map((t) => [t.id, T.buildTrack(t)]));
export const RW = { ribbit: 1.0, pip: 1.5, clover: 2.0, ziggy: 2.5, mochi: 2.8, hoot: 3.1, bandit: 3.4, bao: 4.0, shelby: 4.4, rumble: 4.8 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export function lateral(track, idx, x, y) {
  const ta = track.tangents[idx], p = track.pts[idx];
  return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half; // + = right
}
// ---- stat models. Each returns overrides applied on top of the real kartStats
export const MODELS = {
  current: (ch, kt, cc) => kartStats(ch, kt, cc),
  // A: heavy = clearly higher top speed, clearly slower accel (+ accel taper for heavy)
  A: (ch, kt, cc) => {
    const s = kartStats(ch, kt, cc), k = D.KARTS.find((q) => q.id === kt).stats, w = s.weight, m = s.cls;
    return { ...s,
      maxSpeed: (TUNE.maxSpeed + 5 * (k.speed - 3) + 9 * (w - 3)) * m,
      accel: (TUNE.accel + 45 * (k.accel - 3) - 45 * (w - 3)) * m,
      mass: 0.5 + 0.5 * w,
    };
  },
  B2: (...a) => MODELS.B(...a),
  A3: (ch, kt, cc) => { const s = MODELS.A2(ch, kt, cc); return { ...s, driftRate: s.driftRate * (1 - (+process.env.DSLOPE || 0.1) * (s.weight - 3)) }; },
  // C: weight does not change top speed; light = quicker accel (as now), heavy = better on grass (as now) + strong bumps
  C: (ch, kt, cc) => {
    const s = kartStats(ch, kt, cc), k = D.KARTS.find((q) => q.id === kt).stats, w = s.weight, m = s.cls;
    return { ...s, maxSpeed: (TUNE.maxSpeed + 5 * (k.speed - 3)) * m, mass: 0.5 + 0.5 * w };
  },
  // A2: A with a smaller top-speed slope, an acceleration taper for heavy karts and light karts better on grass
  A2: (ch, kt, cc) => {
    const s = kartStats(ch, kt, cc), k = D.KARTS.find((q) => q.id === kt).stats, w = s.weight, m = s.cls;
    return { ...s,
      maxSpeed: (TUNE.maxSpeed + 5 * (k.speed - 3) + 6 * (w - 3)) * m,
      accel: (TUNE.accel + 45 * (k.accel - 3) - 35 * (w - 3)) * m,
      taper: 0.1 * (w - 1),
      offroadMax: (TUNE.offroadMax - 8 * (w - 3)) * m,
      mass: 0.5 + 0.5 * w,
    };
  },
  // B: light = higher top speed AND accel; heavy = big bumps (see collideB)
  B: (ch, kt, cc) => {
    const s = kartStats(ch, kt, cc), k = D.KARTS.find((q) => q.id === kt).stats, w = s.weight, m = s.cls;
    return { ...s,
      maxSpeed: (TUNE.maxSpeed + 5 * (k.speed - 3) - 5 * (w - 3)) * m,
      accel: (TUNE.accel + 45 * (k.accel - 3) - 20 * (w - 3)) * m, // light still quicker (same slope as now)
      mass: 0.5 + 0.5 * w,
    };
  },
};
export function mkKart(model, ch, kt, cc, track, opts = {}) {
  const k = makeKart({ id: opts.id || 'k', name: 'k', character: ch, kart: kt, cc, x: track.pts[0][0], y: track.pts[0][1], angle: track.tangents[0], isBot: !!opts.bot });
  k.stats = MODELS[model](ch, kt, cc);
  k.stats0 = { ...k.stats };
  if (opts.bot) {
    k.ai = botProfile(3, () => 0.5);
    Object.assign(k.ai, { lane: 0, skill: 1, wobbleAmp: 0, rubber: 1 });
  }
  return k;
}
// current collide (copy of physics.js:431-447, parametrised)
export function collideGen(p) {
  return function (a, b) {
    if ((a.mode === 'air') !== (b.mode === 'air') || Math.abs((a.z || 0) - (b.z || 0)) > 26) return false;
    const dx = a.x - b.x, dy = a.y - b.y, dist = Math.hypot(dx, dy), min = TUNE.kartRadius * 2;
    if (dist <= 0 || dist >= min) return false;
    const nx = dx / dist, ny = dy / dist;
    const ma = a.stats.mass, mb = b.stats.mass;
    const pa = Math.pow(ma, p.exp), pb = Math.pow(mb, p.exp);
    const ra = pb / (pa + pb), rb = pa / (pa + pb);
    const overlap = min - dist;
    a.x += nx * overlap * ra; a.y += ny * overlap * ra;
    b.x -= nx * overlap * rb; b.y -= ny * overlap * rb;
    a.vx += nx * p.kick * ra; a.vy += ny * p.kick * ra;
    b.vx -= nx * p.kick * rb; b.vy -= ny * p.kick * rb;
    a.speed *= 1 - p.loss * ra; b.speed *= 1 - p.loss * rb;
    if (p.yaw) {
      // turn the lighter kart's nose away from the hit (heading follows the shove)
      for (const [k, r, sx, sy] of [[a, ra, nx, ny], [b, rb, -nx, -ny]]) {
        const ex = Math.max(0, (r - 0.5) * 2); if (ex <= 0) continue;
        const cr = Math.cos(k.angle) * sy - Math.sin(k.angle) * sx; // + = push is to the kart's left->right (angle increases)
        k.angle += Math.sign(cr) * p.yaw * ex;
      }
    }
    if (p.stagger) {
      // the lighter kart loses grip briefly so the shove carries (needs a k.stagger timer in stepKart: grip *= staggerGrip)
      for (const [k, r] of [[a, ra], [b, rb]]) if (r > 0.55 && !(k.stagger > 0)) { k.stagger = p.stagger * (r - 0.5) * 2; }
    }
    return true;
  };
}
export const COLLIDE = {
  current: collideGen({ exp: 1, kick: 140, loss: 0.1 }),
  A: collideGen({ exp: 1, kick: 140, loss: 0.1 }),
  B: collideGen({ exp: 2, kick: 260, loss: 0.22, stagger: 0.35 }),
  B2: collideGen({ exp: 2, kick: 320, loss: 0.25, stagger: 0.5, yaw: 0.25 }),
  A2: collideGen({ exp: 1.5, kick: 200, loss: 0.15 }),
  C: collideGen({ exp: 2, kick: 260, loss: 0.22, stagger: 0.35 }),
  A3: collideGen({ exp: 1.5, kick: 200, loss: 0.15 }),
};
export const STAGGER_GRIP = 0.3;
// per-tick housekeeping for the stagger emulation (stepKart reads S.gripMul each tick)
export function preStep(k) {
  if (k.stats0.taper) k.stats.accel = k.stats0.accel * (1 - k.stats0.taper * Math.min(1, Math.max(0, k.speed / k.stats0.maxSpeed)) ** 2);
  if (k.stagger > 0) { k.stats.gripMul = k.stats0.gripMul * STAGGER_GRIP; k.stagger = Math.max(0, k.stagger - TICK); }
  else k.stats.gripMul = k.stats0.gripMul;
}
// Clean solo laps with a fixed high-skill bot. knockAt: {lap, frac} -> spin-out like room.js:494
export function runLaps(model, ch, kt, cc, trackId, { laps = 3, knockAt = null, maxT = 400, lane = 0, wob = 0 } = {}) {
  const track = tracks[trackId];
  const k = mkKart(model, ch, kt, cc, track, { bot: true });
  k.ai.lane = lane; k.ai.wobble = wob;
  const N = track.N; let t = 0; const lapT = []; let last = 0, off = 0, knocked = false;
  while (k.prog < laps * N && t < maxT) {
    const inp = botInput(k, track, t);
    preStep(k); stepKart(k, inp, TICK, track); trackEffects(k, track);
    t += TICK;
    if (k.offroad) off += TICK;
    if (knockAt && !knocked && k.prog >= (knockAt.lap - 1) * N + knockAt.frac * N) {
      knocked = true; if (k.spin <= 0) { k.spin = 1.1; k.speed *= 0.35; k.boost = 0; k.drifting = false; k.driftCharge = 0; k.trickDone = 0; k.ai.drifting = false; }
    }
    if (k.prog >= (lapT.length + 1) * N) { lapT.push(t - last); last = t; }
  }
  return { total: t, lapT, off };
}
