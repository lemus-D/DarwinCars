// Arcade kart handling + bot driver. Shared by the race host (authoritative)
// and by each phone (to predict its own kart between host updates).
// Everything in stepKart is deterministic (no Math.random, no clocks) so host and client agree.
import { CHARACTERS, KARTS } from './data.js';

export const TICK = 1 / 60;
const MAX_PROGRESS_STEP = 4;

export const TUNE = {
  maxSpeed: 360,
  accel: 300,
  brake: 520,
  reverseMax: 110,
  coast: 140,
  turnRate: 2.7,
  offroadMax: 150,
  boostMul: 1.55,
  kartRadius: 20,
  // steering gets gentler as you go fast (1 -> 1 - highSpeedCut between 180 and 400 u/s)
  highSpeedCut: 0.24,
  // drifting
  driftEase: 0.26, // seconds to ease into a drift
  driftGrip: 3.4, // lower than road grip so the kart slides a little, but not wildly
  driftBase: 0.72, // default steering share while drifting (moderate arc)
  driftRange: 0.38, // steering into the drift adds this, steering away subtracts it
  driftChargeRate: 0.75, // charge per second at default arc, before the kart's drift stat
  driftBlue: 0.7, // charge for the blue mini-turbo
  driftOrange: 1.3, // charge for the orange mini-turbo
  // zones
  waterSpeed: 0.93,
  waterAccel: 0.9,
  waterTurn: 0.94,
  waterGrip: 0.5, // multiplier on track grip: boats are floaty
  airMinSpeed: 250,
  airTurn: 0.9,
  airGrip: 2.6,
  slowMul: 0.7, // under a rain cloud
};

// ---------------------------------------------------------------- stats
// Racers have unique weights inside their class (1..5 scale); karts bring their own 1..5 weight.
const RACER_WEIGHT = {
  ribbit: 1.0, pip: 1.5, clover: 2.0,
  ziggy: 2.5, mochi: 2.8, hoot: 3.1, bandit: 3.4,
  bao: 4.0, shelby: 4.4, rumble: 4.8,
};
const CLASS_WEIGHT = { light: 1.5, medium: 3, heavy: 4.4 };

/**
 * Physics numbers for a racer + kart pair.
 * Heavy: more top speed and mass, slower to accelerate and a bit wider turning.
 * Light: quick off the line and agile, lower top speed, gets shoved around.
 */
export function kartStats(characterId, kartId) {
  const ch = CHARACTERS.find((c) => c.id === characterId);
  const kt = KARTS.find((k) => k.id === kartId) || KARTS[0];
  const racerW = RACER_WEIGHT[characterId] ?? CLASS_WEIGHT[ch?.weight] ?? 3;
  const s = kt.stats;
  const w = (racerW + s.weight) / 2; // 1..5 combined
  return {
    weight: w, racerWeight: racerW, kartWeight: s.weight,
    mass: 0.6 + 0.4 * w, // 1.0 .. 2.6
    maxSpeed: TUNE.maxSpeed + 5 * (s.speed - 3) + 3.5 * (w - 3),
    accel: TUNE.accel + 45 * (s.accel - 3) - 20 * (w - 3),
    turnRate: TUNE.turnRate + 0.22 * (s.handling - 3) - 0.1 * (w - 3),
    gripMul: 1 + 0.06 * (s.handling - 3),
    driftRate: 0.8 + 0.1 * s.drift,
    driftTurnMul: 1.15 + 0.05 * (s.drift - 3),
    offroadMax: TUNE.offroadMax + 10 * (w - 3),
  };
}
const DEFAULT_STATS = kartStats('ziggy', 'buggy');

const MODE_CODE = { road: 0, water: 1, air: 2 };
const MODE_NAME = ['road', 'water', 'air'];

export function makeKart(opts) {
  const kart = KARTS.some((k) => k.id === opts.kart) ? opts.kart : KARTS[0].id;
  return {
    id: opts.id, name: opts.name, character: opts.character, kart, skin: opts.skin,
    stats: kartStats(opts.character, kart),
    isBot: !!opts.isBot, local: !!opts.local,
    x: opts.x, y: opts.y, angle: opts.angle,
    vx: 0, vy: 0, speed: 0, z: 0, mode: 'road',
    idx: opts.idx ?? 0, prog: 0, lap: 0,
    spin: 0, boost: 0, slow: 0, drifting: false, driftDir: 0, driftCharge: 0, driftT: 0,
    item: null, rolling: 0, tripleLeft: 0, itemCooldown: 0, shield: 0, magnet: 0,
    finished: false, finishTime: 0, place: 0,
    wrongWay: false, offroad: false,
    ai: opts.isBot ? { lane: (Math.random() - 0.5) * 0.8, skill: 0.86 + Math.random() * 0.1, itemDelay: 1 + Math.random() * 3, wobble: Math.random() * 10, rubber: 1 } : null,
  };
}

// Everything stepKart reads or writes, in a fixed order, for network snapshots.
const FIELDS = ['x', 'y', 'z', 'angle', 'vx', 'vy', 'speed', 'idx', 'prog', 'spin', 'boost', 'slow', 'driftDir', 'driftCharge', 'driftT'];
export function packKart(k) {
  const a = FIELDS.map((f) => Math.round(k[f] * 1000) / 1000);
  a.push(k.drifting ? 1 : 0);
  a.push(MODE_CODE[k.mode] || 0);
  return a;
}
export function unpackKart(k, a) {
  FIELDS.forEach((f, i) => { k[f] = a[i]; });
  k.drifting = !!a[FIELDS.length];
  k.mode = MODE_NAME[a[FIELDS.length + 1]] || 'road';
}
export const PACK_LEN = FIELDS.length + 2;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
const smooth = (t) => t * t * (3 - 2 * t);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Put a kart back on the centerline (used when it ends up in a glide gap without launching).
function placeAt(k, track, idx) {
  const i = ((idx % track.N) + track.N) % track.N;
  let d = i - k.idx;
  if (d < -track.N / 2) d += track.N;
  if (d > track.N / 2) d -= track.N;
  k.prog += d;
  k.idx = i;
  k.x = track.pts[i][0]; k.y = track.pts[i][1];
  k.angle = track.tangents[i];
  k.vx = 0; k.vy = 0; k.speed = 0; k.z = 0; k.mode = 'road';
  k.drifting = false; k.driftCharge = 0; k.driftT = 0; k.boost = 0;
}

// input: { steer: -1..1, gas: bool, brake: bool, drift: bool }
// returns an event name ('glide' | 'splash' | 'respawn') when something just happened, else null
export function stepKart(k, input, dt, track) {
  const S = k.stats || DEFAULT_STATS;
  let ev = null;
  const near = track.nearest(k.x, k.y, k.idx);
  // progress (unwrapped sample count)
  let d = near.idx - k.idx;
  if (d < -track.N / 2) d += track.N;
  if (d > track.N / 2) d -= track.N;
  // Anti-shortcut: a kart can't legitimately cover more than ~1 sample per tick,
  // so a bigger jump (cutting across grass between two parts of the track) earns no progress.
  const consistent = Math.abs(d) <= MAX_PROGRESS_STEP;
  if (consistent) k.prog += d;
  if (consistent || k.mode !== 'air') k.idx = near.idx;
  const wasMode = k.mode;

  // ---- zones: glide launch / flight / landing, water
  const zone = track.zoneAt(k.idx);
  if (k.mode === 'air') {
    if (zone && zone.kind === 'glide') {
      k.z = zone.peak * 4 * track.zoneT(k.idx, zone) * (1 - track.zoneT(k.idx, zone));
    } else { k.z = 0; k.mode = 'road'; }
  } else if (zone && zone.kind === 'glide' && consistent) {
    if (k.idx - zone.from <= 8) {
      k.mode = 'air'; k.z = 0; ev = 'glide';
      k.drifting = false; k.driftCharge = 0; k.driftT = 0;
      if (k.speed < TUNE.airMinSpeed) k.speed = TUNE.airMinSpeed;
    } else {
      // drove into the gap from the wrong side: back to the ramp
      placeAt(k, track, zone.from - 4);
      ev = 'respawn';
      return ev;
    }
  }
  k.offroad = k.mode !== 'air' && near.dist > track.half;
  if (k.mode !== 'air') {
    k.mode = zone && zone.kind === 'water' && !k.offroad ? 'water' : 'road';
    if (k.mode === 'water' && wasMode !== 'water') ev = 'splash';
  }
  const air = k.mode === 'air', water = k.mode === 'water';

  let steer = input.steer, gas = input.gas, brake = input.brake;
  if (k.spin > 0) {
    k.spin = Math.max(0, k.spin - dt);
    steer = 0; gas = false; brake = false;
    k.speed *= Math.pow(0.15, dt);
    k.drifting = false; k.driftCharge = 0; k.driftT = 0;
  }
  if (k.boost > 0) k.boost = Math.max(0, k.boost - dt);
  const slowed = k.slow > 0;
  if (slowed) k.slow = Math.max(0, k.slow - dt);
  const sm = slowed ? TUNE.slowMul : 1;

  let max = S.maxSpeed * (k.ai ? k.ai.skill * (k.ai.rubber || 1) : 1);
  if (water) max *= TUNE.waterSpeed;
  if (k.offroad && k.boost <= 0) max = S.offroadMax;
  if (k.boost > 0) max = S.maxSpeed * TUNE.boostMul;
  max *= sm;
  const accel = S.accel * (water ? TUNE.waterAccel : 1) * (slowed ? 0.8 : 1);

  if (k.boost > 0) {
    k.speed = Math.min(max, k.speed + accel * 3 * dt);
  } else if (gas) {
    if (k.speed < max) k.speed = Math.min(max, k.speed + accel * dt * (k.speed < 0 ? 2 : 1));
    else k.speed = Math.max(max, k.speed - TUNE.brake * 0.8 * dt);
  } else if (brake) {
    k.speed = Math.max(-TUNE.reverseMax, k.speed - TUNE.brake * dt);
  } else {
    const c = TUNE.coast * dt;
    k.speed = Math.abs(k.speed) <= c ? 0 : k.speed - Math.sign(k.speed) * c;
    if (k.speed > max) k.speed = Math.max(max, k.speed - TUNE.brake * 0.8 * dt);
  }
  if (air && k.speed < TUNE.airMinSpeed) k.speed = TUNE.airMinSpeed; // the glider keeps flying

  // drifting: hold drift while turning at speed; release for a mini-turbo.
  // Entry eases in over driftEase seconds from your own steering to the drift arc.
  if (input.drift && !k.drifting && Math.abs(steer) > 0.3 && k.speed > 160 && k.spin <= 0 && !air) {
    k.drifting = true; k.driftDir = Math.sign(steer); k.driftCharge = 0; k.driftT = 0;
  }
  let driftMul = 1, driftEase = 0;
  if (k.drifting) {
    if (!input.drift || k.speed < 120 || air) {
      if (k.driftCharge > TUNE.driftOrange) k.boost = Math.max(k.boost, 1.2);
      else if (k.driftCharge > TUNE.driftBlue) k.boost = Math.max(k.boost, 0.7);
      k.drifting = false; k.driftCharge = 0; k.driftT = 0;
    } else {
      k.driftT += dt;
      const e = smooth(Math.min(1, k.driftT / TUNE.driftEase));
      driftEase = e;
      const rel = clamp(steer * k.driftDir, -1, 1); // +1 into the drift, -1 away from it
      k.driftCharge += dt * (1 + 0.2 * rel) * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
      const target = k.driftDir * (TUNE.driftBase + TUNE.driftRange * rel);
      steer += (target - steer) * e;
      driftMul = 1 + (S.driftTurnMul - 1) * e;
    }
  }

  const speedFactor = Math.min(1, Math.abs(k.speed) / 140);
  const hs = 1 - TUNE.highSpeedCut * clamp((Math.abs(k.speed) - 180) / 220, 0, 1);
  const modeTurn = water ? TUNE.waterTurn : air ? TUNE.airTurn : 1;
  const turn = steer * S.turnRate * speedFactor * hs * modeTurn * driftMul * Math.sign(k.speed || 1);
  k.angle += turn * dt;

  // velocity chases heading; low grip = slidey
  const hx = Math.cos(k.angle), hy = Math.sin(k.angle);
  let grip = track.grip * S.gripMul;
  if (water) grip *= TUNE.waterGrip;
  if (air) grip = TUNE.airGrip;
  if (k.drifting) grip += (Math.min(grip, TUNE.driftGrip) - grip) * driftEase;
  const g = 1 - Math.exp(-grip * dt);
  k.vx += (hx * k.speed - k.vx) * g;
  k.vy += (hy * k.speed - k.vy) * g;
  k.x += k.vx * dt;
  k.y += k.vy * dt;

  // world bounds
  const b = track.bounds;
  if (k.x < b.minX) { k.x = b.minX; k.vx = Math.abs(k.vx) * 0.3; k.speed *= 0.5; }
  if (k.x > b.maxX) { k.x = b.maxX; k.vx = -Math.abs(k.vx) * 0.3; k.speed *= 0.5; }
  if (k.y < b.minY) { k.y = b.minY; k.vy = Math.abs(k.vy) * 0.3; k.speed *= 0.5; }
  if (k.y > b.maxY) { k.y = b.maxY; k.vy = -Math.abs(k.vy) * 0.3; k.speed *= 0.5; }

  const tang = track.tangents[k.idx];
  k.wrongWay = k.speed > 60 && Math.cos(angleDiff(k.angle, tang)) < -0.3;
  k.lap = Math.floor(k.prog / track.N) + 1;
  return ev;
}

// bot: aim at a point ahead on the centerline
export function botInput(k, track, time) {
  const look = 7 + Math.floor(Math.abs(k.speed) / 40);
  const i = (k.idx + look) % track.N;
  const a = track.tangents[i];
  const lane = k.ai.lane + Math.sin(time * 0.5 + k.ai.wobble) * 0.15;
  const tx = track.pts[i][0] - Math.sin(a) * lane * track.half;
  const ty = track.pts[i][1] + Math.cos(a) * lane * track.half;
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = angleDiff(want, k.angle);
  const steer = Math.max(-1, Math.min(1, diff * 2.2));
  // brake for sharp turns ahead
  const far = track.tangents[(k.idx + look * 2) % track.N];
  const sharp = Math.abs(angleDiff(far, track.tangents[k.idx]));
  const brake = sharp > 1.4 && k.speed > 240 && k.mode !== 'air';
  return { steer, gas: !brake, brake, drift: false };
}

// Boost pads: shared so the host and the predicting phone agree.
export function trackEffects(k, track) {
  if (k.mode === 'air') return null;
  for (const p of track.boostPads) {
    if (Math.hypot(k.x - p.x, k.y - p.y) < track.half * 0.45) {
      const fresh = k.boost < 0.5;
      k.boost = Math.max(k.boost, 0.8);
      if (fresh) return 'pad';
    }
  }
  return null;
}

// Push two overlapping karts apart (host only). Heavier karts move less and shove lighter ones harder.
export function collide(a, b) {
  if (a.mode === 'air' || b.mode === 'air') return false;
  const dx = a.x - b.x, dy = a.y - b.y;
  const dist = Math.hypot(dx, dy);
  const min = TUNE.kartRadius * 2;
  if (dist <= 0 || dist >= min) return false;
  const nx = dx / dist, ny = dy / dist;
  const ma = a.stats ? a.stats.mass : 1.8, mb = b.stats ? b.stats.mass : 1.8;
  const ra = mb / (ma + mb), rb = ma / (ma + mb); // share of the movement each kart takes (a lighter => bigger ra)
  const overlap = min - dist;
  a.x += nx * overlap * ra; a.y += ny * overlap * ra;
  b.x -= nx * overlap * rb; b.y -= ny * overlap * rb;
  a.vx += nx * 140 * ra; a.vy += ny * 140 * ra;
  b.vx -= nx * 140 * rb; b.vy -= ny * 140 * rb;
  a.speed *= 1 - 0.1 * ra; b.speed *= 1 - 0.1 * rb;
  return true;
}
