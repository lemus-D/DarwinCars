// Arcade kart handling + bot driver. Shared by the race host (authoritative)
// and by each phone (to predict its own kart between host updates).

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
  driftTurnMul: 1.35,
  driftGrip: 2.4,
  kartRadius: 20,
};

export function makeKart(opts) {
  return {
    id: opts.id, name: opts.name, character: opts.character, skin: opts.skin,
    isBot: !!opts.isBot, local: !!opts.local,
    x: opts.x, y: opts.y, angle: opts.angle,
    vx: 0, vy: 0, speed: 0,
    idx: opts.idx ?? 0, prog: 0, lap: 0,
    spin: 0, boost: 0, drifting: false, driftDir: 0, driftCharge: 0,
    item: null, rolling: 0, tripleLeft: 0, itemCooldown: 0,
    finished: false, finishTime: 0, place: 0,
    wrongWay: false, offroad: false,
    ai: opts.isBot ? { lane: (Math.random() - 0.5) * 0.8, skill: 0.86 + Math.random() * 0.1, itemDelay: 1 + Math.random() * 3, wobble: Math.random() * 10 } : null,
  };
}

// Everything stepKart reads or writes, in a fixed order, for network snapshots.
const FIELDS = ['x', 'y', 'angle', 'vx', 'vy', 'speed', 'idx', 'prog', 'spin', 'boost', 'driftDir', 'driftCharge'];
export function packKart(k) {
  const a = FIELDS.map((f) => Math.round(k[f] * 1000) / 1000);
  a.push(k.drifting ? 1 : 0);
  return a;
}
export function unpackKart(k, a) {
  FIELDS.forEach((f, i) => { k[f] = a[i]; });
  k.drifting = !!a[FIELDS.length];
}
export const PACK_LEN = FIELDS.length + 1;

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

// input: { steer: -1..1, gas: bool, brake: bool, drift: bool }
export function stepKart(k, input, dt, track) {
  const near = track.nearest(k.x, k.y, k.idx);
  // progress (unwrapped sample count)
  let d = near.idx - k.idx;
  if (d < -track.N / 2) d += track.N;
  if (d > track.N / 2) d -= track.N;
  // Anti-shortcut: a kart can't legitimately cover more than ~1 sample per tick,
  // so a bigger jump (cutting across grass between two parts of the track) earns no progress.
  if (Math.abs(d) <= MAX_PROGRESS_STEP) k.prog += d;
  k.idx = near.idx;
  k.offroad = near.dist > track.half;

  let steer = input.steer, gas = input.gas, brake = input.brake;
  if (k.spin > 0) {
    k.spin = Math.max(0, k.spin - dt);
    steer = 0; gas = false; brake = false;
    k.speed *= Math.pow(0.15, dt);
    k.drifting = false; k.driftCharge = 0;
  }
  if (k.boost > 0) k.boost = Math.max(0, k.boost - dt);

  let max = TUNE.maxSpeed * (k.ai ? k.ai.skill : 1);
  if (k.offroad && k.boost <= 0) max = TUNE.offroadMax;
  if (k.boost > 0) max = TUNE.maxSpeed * TUNE.boostMul;

  if (k.boost > 0) {
    k.speed = Math.min(max, k.speed + TUNE.accel * 3 * dt);
  } else if (gas) {
    if (k.speed < max) k.speed = Math.min(max, k.speed + TUNE.accel * dt * (k.speed < 0 ? 2 : 1));
    else k.speed = Math.max(max, k.speed - TUNE.brake * 0.8 * dt);
  } else if (brake) {
    k.speed = Math.max(-TUNE.reverseMax, k.speed - TUNE.brake * dt);
  } else {
    const c = TUNE.coast * dt;
    k.speed = Math.abs(k.speed) <= c ? 0 : k.speed - Math.sign(k.speed) * c;
    if (k.speed > max) k.speed = Math.max(max, k.speed - TUNE.brake * 0.8 * dt);
  }

  // drifting: hold drift while turning at speed; release for a mini-turbo
  if (input.drift && !k.drifting && Math.abs(steer) > 0.3 && k.speed > 160 && k.spin <= 0) {
    k.drifting = true; k.driftDir = Math.sign(steer); k.driftCharge = 0;
  }
  if (k.drifting) {
    if (!input.drift || k.speed < 120) {
      if (k.driftCharge > 1.3) k.boost = Math.max(k.boost, 1.0);
      else if (k.driftCharge > 0.7) k.boost = Math.max(k.boost, 0.55);
      k.drifting = false; k.driftCharge = 0;
    } else {
      k.driftCharge += dt * (Math.sign(steer) === k.driftDir ? 1.25 : 0.6);
      // drifting always turns into the drift; steering widens (counter) or tightens it
      steer = k.driftDir * (0.6 + 0.5 * steer * k.driftDir);
    }
  }

  const speedFactor = Math.min(1, Math.abs(k.speed) / 140);
  const turn = steer * TUNE.turnRate * speedFactor * (k.drifting ? TUNE.driftTurnMul : 1) * Math.sign(k.speed || 1);
  k.angle += turn * dt;

  // velocity chases heading; low grip = slidey
  const hx = Math.cos(k.angle), hy = Math.sin(k.angle);
  const grip = k.drifting ? Math.min(track.grip, TUNE.driftGrip) : track.grip;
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
  const brake = sharp > 1.4 && k.speed > 240;
  return { steer, gas: !brake, brake, drift: false };
}

// Boost pads: shared so the host and the predicting phone agree.
export function trackEffects(k, track) {
  for (const p of track.boostPads) {
    if (Math.hypot(k.x - p.x, k.y - p.y) < track.half * 0.45) {
      const fresh = k.boost < 0.5;
      k.boost = Math.max(k.boost, 0.8);
      if (fresh) return 'pad';
    }
  }
  return null;
}

// Push two overlapping karts apart (host only).
export function collide(a, b) {
  const dx = a.x - b.x, dy = a.y - b.y;
  const dist = Math.hypot(dx, dy);
  const min = TUNE.kartRadius * 2;
  if (dist <= 0 || dist >= min) return false;
  const nx = dx / dist, ny = dy / dist;
  const push = (min - dist) / 2;
  a.x += nx * push; a.y += ny * push;
  b.x -= nx * push; b.y -= ny * push;
  a.vx += nx * 70; a.vy += ny * 70;
  b.vx -= nx * 70; b.vy -= ny * 70;
  a.speed *= 0.95; b.speed *= 0.95;
  return true;
}
