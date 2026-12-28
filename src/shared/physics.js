// Arcade kart handling + bot driver. Shared by the race host (authoritative)
// and by each phone (to predict its own kart between host updates).
// Everything in stepKart is deterministic (no Math.random, no clocks) so host and client agree.
import { CHARACTERS, KARTS, classById } from './data.js';
import { glideHeight } from './track.js';

export const TICK = 1 / 60;
const MAX_PROGRESS_STEP = 4;

export const TUNE = {
  maxSpeed: 360,
  accel: 300,
  brake: 520,
  reverseMax: 110,
  coast: 140,
  turnRate: 2.7,
  offroadMax: 175, // grass slows you, but not to a crawl
  boostMul: 1.55,
  // steering gets gentler as you go fast (1 -> 1 - highSpeedCut between 180*class u/s and 95% of top speed)
  highSpeedCut: 0.3,
  // drifting
  driftEase: 0.26, // seconds to ease into a drift
  driftGrip: 3.4, // lower than road grip so the kart slides a little, but not wildly
  // While drifting, your steering becomes driftDir * (driftBase + range * rel), rel = +1 into the drift, -1 away.
  // Neutral is a moderate arc (about half of full lock); full away straightens the kart out (it still slides);
  // full into is about normal full lock. So a soft drift into a mild bend is possible, and holding a drift
  // doesn't spin you round the corner.
  driftBase: 0.35,
  driftRangeIn: 0.7,
  driftRangeOut: 0.35,
  driftChargeRate: 0.85, // charge per second (by time held, not by arc), before the kart's drift stat
  driftWindow: 0.5, // after pressing drift, steering past driftSteer within this long starts the drift
  driftSteer: 0.25,
  driftBlue: 0.7, // charge for the blue mini-turbo
  driftOrange: 1.3, // charge for the orange mini-turbo
  // zones
  waterSpeed: 0.93,
  waterAccel: 0.9,
  waterTurn: 0.94,
  waterGrip: 0.5, // multiplier on track grip: boats are floaty
  airMinSpeed: 250,
  airCruise: 1.06, // gliders settle toward this share of top speed, gas or not
  airTurn: 0.8, // wide, banking turns
  airGrip: 2.2, // lower grip than the road: the glider swings a little wide through turns
  slowMul: 0.7, // under a rain cloud
  // hops: tapping drift bunny-hops; holding it while steering turns the hop into a drift
  hopTime: 0.3,
  hopHeight: 11,
  springTime: 1.05, // Boing Spring item: a big jump over hazards and karts
  springHeight: 78,
  // gliding: holding gas tucks the wing (faster, lower); a trick off the ramp pays out a boost on landing
  airTuck: 1.1,
  airFloat: 0.97,
  trickBoost: 1.0,
  ringBoost: 0.9,
  rushBoost: 0.15, // Sugar Rush keeps a little boost topped up the whole time
  offroadBoostShare: 0.85, // on grass a boost gets this share of the way from the grass cap to boost speed (a bit slower than on the road)
  // start boost: seconds before Go! that the throttle went down (and stayed down).
  // The .01s keep the end off a tick's edge, where snapshot rounding would end it a tick apart on host and phone.
  launchPerfect: 0.3, launchPerfectBoost: 1.21,
  launchGood: 0.65, launchGoodBoost: 0.71,
  launchStall: 1.01, // any earlier and the engine stalls for this long
  // routes (raised decks off the road, see track.js)
  leapSpeed: 1.12, // share of top speed needed to clear the entrance gap: only a boost gets you there
  leapHeight: 20,
  deckLip: 8, // how far a kart's middle may hang over the side of a deck (the drawn edge) before it drops
  holeLip: 12, // ...and over either end of a hole, so a hop a touch early or late still makes it
  deckGuide: 1.5, // how firmly a kart near the side of a deck is turned back along it; steering outward overrules it
  fallTime: 0.6, // falling off a deck, before you are put back at the fork
  spinDecay: 0.35, // share of speed kept per second while spinning out
  // bumps: a kart is a rounded outline, 2 * (kartHalf + kartRadius) long and 2 * kartRadius wide
  kartRadius: 18,
  kartHalf: 6,
  bumpMin: 60, // closing speed (u/s) from which a touch counts as a bump; below it karts just rub along
  bumpShove: 130, // sideways shove (u/s) of any bump, split between the two karts by weight
  bumpBounce: 0.6, // ...plus the closing speed itself and this share of it
  bumpMax: 420,
  bumpPass: 0.15, // the same along the nose, where a bump passes speed from the kart behind to the one in front
  bumpLoss: 0.05, // speed lost in a bump, split by weight
  bumpUnstick: 4, // karts deep inside each other (landing on someone) slide apart this many units a tick instead of popping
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
 * Weight doesn't change top speed (that comes from the kart only), so no racer is simply faster.
 * Heavy: big mass (shoves lighter karts and shrugs off bumps), slower to accelerate, a bit wider turning,
 *        slower on grass.
 * Light: quick off the line and after spin-outs, agile, better on grass, gets shoved around.
 */
export function kartStats(characterId, kartId, cc) {
  const ch = CHARACTERS.find((c) => c.id === characterId);
  const kt = KARTS.find((k) => k.id === kartId) || KARTS[0];
  const racerW = RACER_WEIGHT[characterId] ?? CLASS_WEIGHT[ch?.weight] ?? 3;
  const s = kt.stats;
  const w = (racerW + s.weight) / 2; // 1..5 combined
  // engine class: faster classes scale speed and acceleration; turning grows a little less than speed,
  // so corners get harder (drift and brake!) without becoming impossible
  const m = classById(cc).speed;
  return {
    cls: m,
    weight: w, racerWeight: racerW, kartWeight: s.weight,
    mass: 0.5 + 0.5 * w, // 1.0 .. 3.0
    maxSpeed: (TUNE.maxSpeed + 3.5 * (s.speed - 3)) * m,
    accel: (TUNE.accel + 45 * (s.accel - 3) - 30 * (w - 3)) * m,
    turnRate: (TUNE.turnRate + 0.22 * (s.handling - 3) - 0.1 * (w - 3)) * Math.pow(m, 0.65),
    gripMul: 1 + 0.06 * (s.handling - 3),
    driftRate: 0.8 + 0.1 * s.drift,
    driftTurnMul: 1.15 + 0.05 * (s.drift - 3),
    offroadMax: (TUNE.offroadMax - 8 * (w - 3)) * m,
  };
}
const DEFAULT_STATS = kartStats('ziggy', 'buggy');

const MODE_CODE = { road: 0, water: 1, air: 2 };
const MODE_NAME = ['road', 'water', 'air'];

export function makeKart(opts) {
  const kart = KARTS.some((k) => k.id === opts.kart) ? opts.kart : KARTS[0].id;
  return {
    id: opts.id, name: opts.name, character: opts.character, kart, skin: opts.skin,
    cc: classById(opts.cc).id,
    stats: kartStats(opts.character, kart, opts.cc),
    isBot: !!opts.isBot, local: !!opts.local,
    x: opts.x, y: opts.y, angle: opts.angle,
    vx: 0, vy: 0, speed: 0, z: 0, mode: 'road',
    idx: opts.idx ?? 0, prog: 0, lap: 0,
    spin: 0, boost: 0, slow: 0, drifting: false, driftDir: 0, driftCharge: 0, driftT: 0,
    hop: 0, spring: 0, trick: 0, trickDone: 0, driftHeld: false, rush: 0, dpress: 0, stall: 0,
    route: 0, ri: 0, leap: 0, fall: 0, deck: 0,
    item: null, rolling: 0, tripleLeft: 0, itemCooldown: 0, shield: 0, magnet: 0, draft: 0,
    finished: false, finishTime: 0, place: 0,
    wrongWay: false, offroad: false,
    ai: opts.isBot ? botProfile(classById(opts.cc).cpu) : null,
  };
}

/**
 * CPU driver settings for a skill level 0..3 (50cc .. 200cc).
 * skill: share of top speed; line: how much it takes the inside of corners; drift: corner sharpness
 * it drifts at (Infinity = never); react: seconds before it thinks about using an item.
 */
export function botProfile(level, rnd = Math.random) {
  const L = clamp(Math.round(level), 0, 3);
  return {
    level: L,
    lane: (rnd() - 0.5) * [0.9, 0.7, 0.5, 0.4][L],
    skill: [0.82, 0.87, 0.94, 0.965][L] + rnd() * [0.06, 0.05, 0.035, 0.03][L],
    wobble: rnd() * 10,
    wobbleAmp: [0.3, 0.16, 0.08, 0.04][L],
    line: [0, 0.35, 0.7, 0.9][L],
    gain: [1.8, 2.2, 2.6, 2.8][L],
    drift: [Infinity, 1.0, 0.6, 0.5][L],
    brakeAt: [1.3, 1.4, 1.8, 2.0][L],
    react: [2.4, 1.4, 0.8, 0.45][L],
    rubberMax: [0.03, 0.05, 0.06, 0.07][L],
    itemDelay: 1 + rnd() * 3,
    rubber: 1, lineLane: 0, drifting: false, dDir: 0,
  };
}

// Everything stepKart reads or writes, in a fixed order, for network snapshots.
const FIELDS = ['x', 'y', 'z', 'angle', 'vx', 'vy', 'speed', 'idx', 'prog', 'spin', 'boost', 'slow', 'driftDir', 'driftCharge', 'driftT', 'hop', 'spring', 'trick', 'trickDone', 'rush', 'dpress', 'stall', 'route', 'ri', 'leap', 'fall'];
export function packKart(k) {
  const a = FIELDS.map((f) => Math.round((k[f] || 0) * 1000) / 1000);
  a.push(k.drifting ? 1 : 0);
  a.push(MODE_CODE[k.mode] || 0);
  a.push(k.driftHeld ? 1 : 0);
  return a;
}
export function unpackKart(k, a) {
  FIELDS.forEach((f, i) => { k[f] = a[i]; });
  k.drifting = !!a[FIELDS.length];
  k.mode = MODE_NAME[a[FIELDS.length + 1]] || 'road';
  k.driftHeld = !!a[FIELDS.length + 2];
}
export const PACK_LEN = FIELDS.length + 3;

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
  k.drifting = false; k.driftCharge = 0; k.driftT = 0; k.boost = 0; k.hop = 0; k.spring = 0; k.dpress = 0;
  k.route = 0; k.ri = 0; k.leap = 0; k.fall = 0; k.deck = 0;
}

/** Height of a hop (or spring jump) that has `left` seconds to go out of `total`. */
const arc = (left, total, h) => (left > 0 ? h * Math.sin(Math.PI * (1 - left / total)) : 0);
/** Height of a kart on the road that is hopping or springing. */
export const jumpHeight = (k) => Math.max(arc(k.hop, TUNE.hopTime, TUNE.hopHeight), arc(k.spring, TUNE.springTime, TUNE.springHeight));

/**
 * Start boost: the throttle went down `early` seconds before Go! and was still down at Go!.
 * Returns how it went ('perfect' | 'good' | 'stall'), or null if there was no such press.
 */
export function launch(k, early) {
  if (!(early > 0)) return null;
  if (early > TUNE.launchGood) { k.stall = TUNE.launchStall; return 'stall'; }
  const perfect = early <= TUNE.launchPerfect;
  k.boost = Math.max(k.boost, perfect ? TUNE.launchPerfectBoost : TUNE.launchGoodBoost);
  return perfect ? 'perfect' : 'good';
}

/** A CPU racer's start: how early it hits the throttle (see launch), 0 for a plain start. Better drivers boost more often. */
export function botLaunch(level, rnd = Math.random) {
  if (rnd() >= [0, 0.2, 0.45, 0.65][clamp(Math.round(level), 0, 3)]) return 0;
  return rnd() < 0.4 ? TUNE.launchPerfect : TUNE.launchGood;
}

/** Puts a kart on a deck at the right height for where it is; returns its place there (see route.where). */
export function rideDeck(k, track) {
  const r = track.routes[k.route - 1], w = r.where(k.x, k.y, k.ri), hole = r.hole(w.s);
  k.ri = w.j; k.deck = r.height(w.s);
  k.z = k.deck + Math.max(jumpHeight(k), k.leap && hole ? TUNE.leapHeight * Math.sin(Math.PI * (w.s - hole.from) / (hole.to - hole.from)) : 0);
  return { ...w, r, hole };
}

/** Is a kart driving through the mouth of a route? Karts that hit the hop barrier bounce back off it ('bonk'). */
function enterRoute(k, track) {
  if (k.ai || k.mode === 'air') return null; // CPU racers stay on the road
  for (const r of track.routes) {
    if (Math.abs(k.idx - r.from) > 12 || Math.hypot(k.x - r.pts[0][0], k.y - r.pts[0][1]) > r.half + 30) continue;
    const w = r.where(k.x, k.y, 0), a = r.angles[0];
    // over the threshold this tick or just before it, between the posts, going in
    if (w.s < 0 || w.s > 20 || Math.abs(w.lat) > r.half || k.vx * Math.cos(a) + k.vy * Math.sin(a) <= 0) continue;
    if (r.gate === 'hop' && jumpHeight(k) <= 0) {
      const back = w.s + 4;
      k.x -= Math.cos(a) * back; k.y -= Math.sin(a) * back;
      k.speed = -70; k.vx = -Math.cos(a) * 70; k.vy = -Math.sin(a) * 70;
      k.boost = 0; k.drifting = false; k.driftCharge = 0; k.driftT = 0;
      return 'bonk';
    }
    k.route = r.id; k.ri = w.j; k.leap = 0; k.mode = 'road';
    return 'route';
  }
  return null;
}

/** One tick of being on a deck: lap progress, holes, edges and the way off. Returns an event name or null. */
function stepRoute(k, track) {
  const { r, s, lat, hole } = rideDeck(k, track);
  const idx = r.from + Math.round(clamp(s / r.len, 0, 1) * (r.to - r.from));
  k.prog += idx - k.idx; k.idx = idx;
  if (s >= r.len || s <= 0) { k.route = 0; k.ri = 0; k.leap = 0; k.deck = 0; return null; }
  // the entrance gap throws a fast kart across; everyone else drops in
  if (hole && hole.leap) { if (!k.leap && s - hole.from < 20 && k.speed >= TUNE.leapSpeed * (k.stats || DEFAULT_STATS).maxSpeed) k.leap = 1; } else k.leap = 0;
  const up = k.leap > 0 || jumpHeight(k) > 0;
  const over = hole && (hole.leap || (s - hole.from > TUNE.holeLip && hole.to - s > TUNE.holeLip));
  if ((!up && (over || Math.abs(lat) > r.half + TUNE.deckLip)) || Math.abs(lat) > r.half + 60) {
    k.fall = TUNE.fallTime; k.hop = 0; k.spring = 0; k.leap = 0; k.boost = 0; k.rush = 0; k.drifting = false; k.driftCharge = 0; k.driftT = 0;
    return 'fall';
  }
  return null;
}

/** Tumbling off a deck: no control, then back on the road at the fork. */
function stepFall(k, dt, track) {
  k.fall = Math.max(0, k.fall - dt);
  const r = track.routes[k.route - 1];
  if (k.fall <= 0) { placeAt(k, track, r.from); return 'respawn'; }
  const t = TUNE.fallTime - k.fall, drag = Math.pow(0.2, dt);
  k.vx *= drag; k.vy *= drag; k.speed *= drag;
  k.x += k.vx * dt; k.y += k.vy * dt;
  // the islands have nothing below their decks
  const land = !track.def.island || track.nearest(k.x, k.y, k.idx).dist < track.half + 260;
  k.z = Math.max(land ? 0 : -160, k.deck - 620 * t * t);
  return null;
}

// input: { steer: -1..1, gas: bool, brake: bool, drift: bool }
// returns an event name ('glide' | 'splash' | 'respawn') when something just happened, else null
export function stepKart(k, input, dt, track) {
  const S = k.stats || DEFAULT_STATS;
  let ev = null;
  if (k.fall > 0) { k.driftHeld = !!input.drift; k.offroad = false; k.wrongWay = false; return stepFall(k, dt, track); }
  if (!k.route) {
    ev = enterRoute(k, track);
    if (ev === 'bonk') return ev;
  }
  if (k.route) { const e = stepRoute(k, track); if (e) return e; }
  const deck = k.route > 0;
  const near = deck ? { idx: k.idx, dist: 0 } : track.nearest(k.x, k.y, k.idx);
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
  const zone = deck ? null : track.zoneAt(k.idx);
  if (k.mode === 'air') {
    if (zone && zone.kind === 'glide') {
      k.z = glideHeight(zone, track.zoneTf(k.x, k.y, k.idx, zone));
    } else {
      k.z = 0; k.mode = 'road';
      if (k.trickDone > 0) { k.boost = Math.max(k.boost, TUNE.trickBoost); ev = 'trick-land'; }
      k.trick = 0; k.trickDone = 0;
    }
  } else if (zone && zone.kind === 'glide' && consistent) {
    if (k.idx - zone.from <= 8) {
      k.mode = 'air'; k.z = glideHeight(zone, 0); ev = 'glide';
      k.drifting = false; k.driftCharge = 0; k.driftT = 0;
      k.hop = 0; k.spring = 0; k.trick = 0; k.trickDone = 0; k.dpress = 0;
      // the ramp only lifts the speed of karts that actually drove up it (not ones beside it on the grass)
      if (near.dist <= track.half * 1.15 && k.speed < TUNE.airMinSpeed * S.cls) k.speed = TUNE.airMinSpeed * S.cls;
    } else {
      // drove into the gap from the wrong side: back to the ramp
      placeAt(k, track, zone.from - 4);
      ev = 'respawn';
      return ev;
    }
  }
  // hops and spring jumps (road and water only; gliders have their own height)
  const fresh = !!input.drift && !k.driftHeld;
  k.driftHeld = !!input.drift;
  if (k.mode !== 'air') {
    if (fresh && k.hop <= 0 && k.spring <= 0 && k.spin <= 0 && !k.drifting) { k.hop = TUNE.hopTime; if (!ev) ev = 'hop'; }
    if (fresh) k.dpress = TUNE.driftWindow;
    if (k.hop > 0) k.hop = Math.max(0, k.hop - dt);
    if (k.spring > 0) {
      k.spring = Math.max(0, k.spring - dt);
      if (k.spring <= 0) { k.boost = Math.max(k.boost, 0.7); if (!ev) ev = 'spring-land'; }
    }
    if (deck) rideDeck(k, track); else k.z = jumpHeight(k);
  } else if (fresh && k.trickDone <= 0 && k.spin <= 0) {
    // a trick in the air: a quick flip now, a boost when you land
    k.trick = 0.45; k.trickDone = 1; if (!ev) ev = 'trick';
  }
  if (k.trick > 0) k.trick = Math.max(0, k.trick - dt);
  if (k.dpress > 0) k.dpress = input.drift ? Math.max(0, k.dpress - dt) : 0;
  if (k.rush > 0) { k.rush = Math.max(0, k.rush - dt); k.boost = Math.max(k.boost, TUNE.rushBoost); }
  k.offroad = k.mode !== 'air' && near.dist > track.half && k.spring <= 0 && !track.apronAt(k.x, k.y);
  if (k.mode !== 'air') {
    k.mode = zone && zone.kind === 'water' && !k.offroad ? 'water' : 'road';
    if (k.mode === 'water' && wasMode !== 'water') ev = 'splash';
  }
  const air = k.mode === 'air', water = k.mode === 'water';

  let steer = input.steer, gas = input.gas, brake = input.brake;
  if (k.spin > 0) {
    k.spin = Math.max(0, k.spin - dt);
    steer = 0; gas = false; brake = false;
    k.speed *= Math.pow(TUNE.spinDecay, dt);
    k.drifting = false; k.driftCharge = 0; k.driftT = 0;
  }
  if (k.stall > 0) { k.stall = Math.max(0, k.stall - dt); gas = false; } // flooded engine
  if (k.boost > 0) k.boost = Math.max(0, k.boost - dt);
  const slowed = k.slow > 0;
  if (slowed) k.slow = Math.max(0, k.slow - dt);
  const sm = slowed ? TUNE.slowMul : 1;

  let max = S.maxSpeed * (k.ai ? k.ai.skill * (k.ai.rubber || 1) : 1);
  if (water) max *= TUNE.waterSpeed;
  if (k.offroad && k.boost <= 0) max = S.offroadMax;
  if (k.boost > 0) {
    max = S.maxSpeed * TUNE.boostMul;
    // a boost on the grass helps, but doesn't fire you across the field at full boost speed
    if (k.offroad) max = S.offroadMax + (max - S.offroadMax) * TUNE.offroadBoostShare;
  }
  max *= sm;
  const accel = S.accel * (water ? TUNE.waterAccel : 1) * (slowed ? 0.8 : 1);

  if (air && k.boost <= 0 && k.spin <= 0) {
    // gliding: no engine, the wing carries you. Speed settles smoothly toward a cruise speed.
    const tuck = gas ? TUNE.airTuck : brake ? TUNE.airFloat * 0.92 : TUNE.airFloat;
    const cruise = S.maxSpeed * TUNE.airCruise * tuck * sm * (k.ai ? k.ai.skill * (k.ai.rubber || 1) : 1);
    k.speed += (cruise - k.speed) * (1 - Math.exp(-0.9 * dt));
  } else if (k.boost > 0) {
    if (k.speed <= max) k.speed = Math.min(max, k.speed + accel * 3 * dt);
    else k.speed = Math.max(max, k.speed - TUNE.brake * S.cls * 0.8 * dt);
  } else if (gas) {
    if (k.speed < max) k.speed = Math.min(max, k.speed + accel * dt * (k.speed < 0 ? 2 : 1));
    else k.speed = Math.max(max, k.speed - TUNE.brake * S.cls * 0.8 * dt);
  } else if (brake) {
    k.speed = Math.max(-TUNE.reverseMax, k.speed - TUNE.brake * S.cls * dt);
  } else if (k.spin <= 0) {
    const c = TUNE.coast * dt;
    k.speed = Math.abs(k.speed) <= c ? 0 : k.speed - Math.sign(k.speed) * c;
    if (k.speed > max) k.speed = Math.max(max, k.speed - TUNE.brake * 0.8 * dt);
  }
  if (air && k.speed < TUNE.airMinSpeed * S.cls) k.speed = TUNE.airMinSpeed * S.cls; // the glider keeps flying

  // drifting: hold drift while turning at speed; release for a mini-turbo.
  // Entry eases in over driftEase seconds from your own steering to the drift arc.
  // a drift starts when you steer (even gently) while the drift button is down, within driftWindow of pressing it
  if (input.drift && !k.drifting && k.dpress > 0 && Math.abs(steer) >= TUNE.driftSteer && k.speed > 150 * S.cls && k.spin <= 0 && k.spring <= 0 && !air) {
    k.drifting = true; k.driftDir = Math.sign(steer); k.driftCharge = 0; k.driftT = 0; k.dpress = 0;
  }
  let driftMul = 1, driftEase = 0;
  if (k.drifting) {
    if (!input.drift || k.speed < 120 * S.cls || air) {
      if (k.driftCharge > TUNE.driftOrange) k.boost = Math.max(k.boost, 1.2);
      else if (k.driftCharge > TUNE.driftBlue) k.boost = Math.max(k.boost, 0.7);
      k.drifting = false; k.driftCharge = 0; k.driftT = 0;
    } else {
      k.driftT += dt;
      const e = smooth(Math.min(1, k.driftT / TUNE.driftEase));
      driftEase = e;
      const rel = clamp(steer * k.driftDir, -1, 1); // +1 into the drift, -1 away from it
      if (!k.offroad) k.driftCharge += dt * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e);
      const target = k.driftDir * (TUNE.driftBase + (rel >= 0 ? TUNE.driftRangeIn : TUNE.driftRangeOut) * rel);
      steer += (target - steer) * e;
      driftMul = 1 + (S.driftTurnMul - 1) * e;
    }
  }

  // glide assist: steering works freely over the middle of the gap, but a glider drifting toward the edge
  // is eased back so it always lines up with the landing (deterministic: host and phone agree)
  if (air) {
    const ta = track.tangents[k.idx], p = track.pts[k.idx];
    const lat = (-(k.x - p[0]) * Math.sin(ta) + (k.y - p[1]) * Math.cos(ta)) / track.half; // + = left of the road
    // aim at a point down the gap, keeping your own line while it stays within the middle of the road
    const j = (k.idx + 8 + Math.floor(Math.abs(k.speed) / 40)) % track.N, aj = track.tangents[j];
    const keep = clamp(lat, -0.4, 0.4) * track.half;
    const want = Math.atan2(track.pts[j][1] + Math.cos(aj) * keep - k.y, track.pts[j][0] - Math.sin(aj) * keep - k.x);
    // ...and squares up with the road over the last stretch, so you touch down pointing down the track
    const landing = zone && zone.kind === 'glide' ? clamp((track.zoneT(k.idx, zone) - 0.7) / 0.3, 0, 1) : 0;
    const pull = Math.max(clamp((Math.abs(lat) - 0.4) / 0.6, 0, 1), landing * 0.6);
    const da = angleDiff(want, k.angle) * (1 - Math.exp(-(1.2 + 4 * pull) * dt));
    k.angle += da;
    // turn the momentum with it, so the correction isn't lost to the glider's slide
    const c = Math.cos(da), sn = Math.sin(da), vx = k.vx;
    k.vx = vx * c - k.vy * sn; k.vy = vx * sn + k.vy * c;
  }

  // deck guide: free in the middle; heading for the side, the kart is eased back along the deck. Part of the
  // physics (not assistSteer), so it works in every class and host and phone agree.
  if (deck && k.spin <= 0 && k.speed > 60) {
    const r = track.routes[k.route - 1], w = r.where(k.x, k.y, k.ri);
    const latF = (w.lat - k.vx * Math.sin(w.a) * 0.25 + k.vy * Math.cos(w.a) * 0.25) / r.half; // where it will be in a moment
    const j = Math.min(r.n, k.ri + Math.round((40 + k.speed * 0.2) / r.step)), aj = r.angles[j], keep = clamp(w.lat, -0.3 * r.half, 0.3 * r.half);
    const want = Math.atan2(r.pts[j][1] + Math.cos(aj) * keep - k.y, r.pts[j][0] - Math.sin(aj) * keep - k.x);
    const da = angleDiff(want, k.angle), outward = steer * Math.sign(da) < 0 ? Math.abs(steer) : 0;
    const pull = clamp((Math.abs(latF) - 0.25) / 0.5, 0, 1) * (1 - outward);
    if (Math.abs(da) < 1.3) k.angle += da * (1 - Math.exp(-TUNE.deckGuide * pull * dt));
  }

  const speedFactor = Math.min(1, Math.abs(k.speed) / 140);
  const hs = 1 - TUNE.highSpeedCut * clamp((Math.abs(k.speed) - 180 * S.cls) / Math.max(1, 0.95 * S.maxSpeed - 180 * S.cls), 0, 1);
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

  const tang = deck ? track.routes[k.route - 1].angles[k.ri] : track.tangents[k.idx];
  k.wrongWay = k.speed > 60 && Math.cos(angleDiff(k.angle, tang)) < -0.3;
  k.lap = Math.floor(k.prog / track.N) + 1;
  return ev;
}

// bot: aim at a point ahead, taking the inside of corners and drifting through them by skill level
export function botInput(k, track, time) {
  const ai = k.ai, m = k.stats ? k.stats.cls : 1, N = track.N;
  const look = 7 + Math.floor(Math.abs(k.speed) / 40);
  const i = (k.idx + look) % N;
  const a = track.tangents[i];
  // how much the road bends over the next stretch (+ = left)
  const bend = angleDiff(track.tangents[(k.idx + look * 2) % N], track.tangents[(k.idx + 3) % N]);
  // where the kart is across the road right now (-1 right edge .. +1 left edge)
  const ta = track.tangents[k.idx], p = track.pts[k.idx];
  const lat = (-(k.x - p[0]) * Math.sin(ta) + (k.y - p[1]) * Math.cos(ta)) / track.half;
  // ...and where it will be in a moment at its current heading
  const latF = lat + Math.sin(angleDiff(k.angle, ta)) * Math.abs(k.speed) * 0.3 / track.half;
  // take the inside of bends; while drifting aim a bit wide instead (the slide already tightens the line)
  const lineTarget = ai.drifting ? -ai.dDir * 0.25 : clamp(bend * 0.8, -0.45, 0.45) * (ai.line || 0);
  ai.lineLane = (ai.lineLane || 0) + (lineTarget - (ai.lineLane || 0)) * (ai.drifting ? 0.15 : 0.05);
  let lane = ai.lane * (1 - 0.6 * (ai.line || 0)) + ai.lineLane + Math.sin(time * 0.5 + ai.wobble) * (ai.wobbleAmp ?? 0.15);
  // close to an edge: aim back toward the middle so cutting a corner never leaves the road
  lane -= Math.sign(latF) * Math.max(0, Math.abs(latF) - 0.7) * 2.5;
  // gliding: better drivers line up with the next boost ring
  if (k.mode === 'air' && (ai.level ?? 1) >= 1) {
    const r = (track.glideRings || []).find((q) => { const d = (q.idx - k.idx + N) % N; return d > 2 && d < 70; });
    if (r) {
      const rl = (-(r.x - track.pts[r.idx][0]) * Math.sin(track.tangents[r.idx]) + (r.y - track.pts[r.idx][1]) * Math.cos(track.tangents[r.idx])) / track.half;
      lane += (rl - lane) * [0, 0.5, 0.8, 0.95][ai.level ?? 1];
    }
  }
  // traffic: a slower kart just ahead in this lane? swing out and go round it (see botTraffic)
  if (ai.passT > 0 && k.mode !== 'air') lane += (ai.passLane - lane) * Math.min(1, ai.passT * 2);
  lane = clamp(lane, -0.7, 0.7);
  const tx = track.pts[i][0] - Math.sin(a) * lane * track.half;
  const ty = track.pts[i][1] + Math.cos(a) * lane * track.half;
  const want = Math.atan2(ty - k.y, tx - k.x);
  const diff = angleDiff(want, k.angle);
  const steer = clamp(diff * (ai.gain || 2.2), -1, 1);
  // drift through bends sharp enough for this driver; let go as the road straightens (mini-turbo)
  // or when the slide is about to carry it off the road
  const canDrift = k.mode === 'road' && !k.offroad && k.spin <= 0;
  if (ai.drifting) {
    const edge = latF * ai.dDir; // + toward the inside of the bend
    if (!canDrift || Math.abs(bend) < 0.22 || Math.sign(bend) !== ai.dDir || k.speed < 130 * m || edge < -0.6 || edge > 0.6) { ai.drifting = false; ai.driftAgain = time + 0.8; }
  } else if (canDrift && time >= (ai.driftAgain || 0) && Math.abs(bend) > (ai.drift ?? Infinity) && k.speed > 175 * m && Math.sign(steer) === Math.sign(bend) && Math.abs(steer) > 0.35) {
    ai.drifting = true; ai.dDir = Math.sign(bend);
  }
  // brake for sharp turns ahead
  const far = track.tangents[(k.idx + look * 2) % N];
  const sharp = Math.abs(angleDiff(far, track.tangents[k.idx]));
  const brake = sharp > (ai.brakeAt || 1.4) && k.speed > 240 * m && k.mode !== 'air' && !ai.drifting;
  // a trick off the ramp: a tap of the drift button soon after launch
  const trick = k.mode === 'air' && !k.trickDone && (ai.level ?? 1) >= 1 && !k.driftHeld && ((ai.wobble * 7) % 1) < [0, 0.5, 0.8, 0.95][ai.level ?? 1];
  return { steer, gas: !brake, brake, drift: !!ai.drifting || trick };
}

/**
 * Steering assist: like aim assist, but for the road. Bends what the player steers toward "follow the road in the
 * lane you're in". It never picks a lane for you: it is strongest hands-off, gives way the harder you steer, and
 * firms up again only when you're about to run off the edge. Runs on the player's own device, before the input is
 * sent, so the host just sees ordinary steering. strength: 0 (off) .. 1.
 */
export function assistSteer(k, track, steer, strength, drift = false) {
  // the glider has its own assist; and leave slow manoeuvres, reversing and spin-outs alone
  // off the main road (a deck, or the way onto one) you are on your own
  if (!strength || k.route || track.apronAt(k.x, k.y) || k.mode === 'air' || k.spin > 0 || k.speed < 60) return steer;
  const N = track.N, off = angleDiff(k.angle, track.tangents[k.idx]);
  if (Math.abs(off) > 1.9) return steer; // facing back down the road: turning round is up to you
  const lat = lateral(track, k.x, k.y, k.idx);
  // where you'll be across the road in a moment, going by how the kart is really moving (slides included)
  const ta = track.tangents[k.idx];
  const latF = lat + (-k.vx * Math.sin(ta) + k.vy * Math.cos(ta)) * 0.3 / track.half;
  const i = (k.idx + 7 + Math.floor(k.speed / 40)) % N, a = track.tangents[i];
  const lane = clamp(lat, -0.6, 0.6) * track.half;
  const want = Math.atan2(track.pts[i][1] + Math.cos(a) * lane - k.y, track.pts[i][0] - Math.sin(a) * lane - k.x);
  const ideal = clamp(angleDiff(want, k.angle) * 2.4, -1, 1);
  const edge = clamp((Math.abs(latF) - 0.55) / 0.45, 0, 1);
  // steering back toward the road never gets damped by the edge help
  const helping = Math.sign(steer) === -Math.sign(latF) ? 0 : edge;
  let w = strength * (1 - 0.65 * Math.abs(steer) * (1 - helping));
  if (k.drifting) w *= 0.6;
  let out = clamp(steer + (ideal - steer) * w, -1, 1);
  // pressing drift does exactly what you asked: the assist neither starts a drift for you nor stops one
  if (drift && !k.drifting) {
    if (Math.abs(steer) < TUNE.driftSteer) out = clamp(out, -TUNE.driftSteer * 0.9, TUNE.driftSteer * 0.9);
    else out = Math.sign(steer) * Math.max(TUNE.driftSteer, out * Math.sign(steer));
  }
  return out;
}

/** Where a point sits across the road at sample idx: -1 right edge .. +1 left edge. */
export function lateral(track, x, y, idx) {
  const ta = track.tangents[idx], p = track.pts[idx];
  return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half;
}

/**
 * CPU traffic sense (host only, before botInput): when a slower kart is close ahead in the bot's path,
 * pick the side with more room and hold that lane for a moment, so bots overtake instead of
 * bumping along behind each other in single file. Sets k.ai.passLane / k.ai.passT.
 */
export function botTraffic(k, karts, track, dt) {
  const ai = k.ai;
  if (!ai) return;
  if (ai.passT > 0) ai.passT = Math.max(0, ai.passT - dt);
  if (k.mode === 'air' || k.spin > 0 || ai.passT > 0.35) return;
  const ca = Math.cos(k.angle), sa = Math.sin(k.angle);
  let block = null, bf = Infinity;
  for (const o of karts) {
    if (o === k || o.mode === 'air' || Math.abs((o.z || 0) - (k.z || 0)) > 26) continue;
    const dx = o.x - k.x, dy = o.y - k.y, f = dx * ca + dy * sa, s = Math.abs(-dx * sa + dy * ca);
    // close ahead, roughly in our path, and not pulling away
    if (f > 10 && f < 150 + Math.max(0, k.speed - o.speed) * 0.6 && s < 52 && o.speed < k.speed + 25 && f < bf) { block = o; bf = f; }
  }
  if (!block) return;
  const me = lateral(track, k.x, k.y, k.idx), them = lateral(track, block.x, block.y, block.idx);
  // go round on the side we're already leaning to, unless that side is nearly out of road
  let side = Math.sign(me - them) || (ai.lane >= 0 ? 1 : -1);
  if (Math.abs(them + side * 0.5) > 0.72) side = -side;
  ai.passLane = clamp(them + side * 0.5, -0.68, 0.68);
  ai.passT = 0.9;
}

// Boost pads: shared so the host and the predicting phone agree.
export function trackEffects(k, track) {
  if (k.mode === 'air') {
    for (const r of track.glideRings || []) {
      if (Math.abs(r.idx - k.idx) > 3 && Math.abs(r.idx - k.idx) < track.N - 3) continue;
      if (Math.hypot(k.x - r.x, k.y - r.y) < 42) {
        const fresh = k.boost < 0.5;
        k.boost = Math.max(k.boost, TUNE.ringBoost);
        if (fresh) return 'ring';
      }
    }
    return null;
  }
  if (k.z - (k.deck || 0) > 20 || k.fall > 0) return null; // springing over the pad
  for (const p of track.boostPads) {
    if ((p.route || 0) !== (k.route || 0)) continue;
    if (Math.hypot(k.x - p.x, k.y - p.y) < track.half * 0.45 * ((p.w ?? 0.42) / 0.42)) {
      const fresh = k.boost < 0.5;
      k.boost = Math.max(k.boost, 0.8);
      if (fresh) return 'pad';
    }
  }
  return null;
}

/**
 * Two karts touching: moves them apart and, when they run into each other, bumps them. Returns false (no contact),
 * 'touch' (rubbing along) or 'hit' (a real bump). The host decides; phones run it too, to predict their own kart.
 * Heavier karts move less and shove lighter ones harder: each kart's share of the shove goes with the other's mass
 * squared, so a heavy kart really knocks a light one aside.
 */
export function collide(a, b) {
  if (a.fall > 0 || b.fall > 0) return false;
  // karts at the same height bump, in the air too (a hopping or springing kart sails over)
  if ((a.mode === 'air') !== (b.mode === 'air') || Math.abs((a.z || 0) - (b.z || 0)) > 26) return false;
  let dx = a.x - b.x, dy = a.y - b.y;
  const min = TUNE.kartRadius * 2, h = TUNE.kartHalf;
  if (dx * dx + dy * dy >= (min + h * 2) ** 2) return false;
  // nearest points of the two karts' centre lines (each runs h forward and back from the middle)
  const ax = Math.cos(a.angle), ay = Math.sin(a.angle), bx = Math.cos(b.angle), by = Math.sin(b.angle);
  const k = ax * bx + ay * by, e = ax * dx + ay * dy, f = bx * dx + by * dy, den = 1 - k * k;
  let s = den > 1e-6 ? clamp((k * f - e) / den, -h, h) : 0;
  const t = clamp(k * s + f, -h, h);
  s = clamp(k * t - e, -h, h);
  const cx = dx + ax * s - bx * t, cy = dy + ay * s - by * t, gap = Math.hypot(cx, cy);
  if (gap >= min) return false;
  // centre lines crossing: go by the middles; exactly on top of each other: sideways
  if (gap > 0.01) { dx = cx / gap; dy = cy / gap; } else {
    const d = Math.hypot(dx, dy);
    if (d > 0.01) { dx /= d; dy /= d; } else { dx = -ay; dy = ax; }
  }
  const ma = a.stats ? a.stats.mass : 1.8, mb = b.stats ? b.stats.mass : 1.8;
  const ra = (mb * mb) / (ma * ma + mb * mb), rb = 1 - ra; // share of the shove each kart takes (a lighter => bigger ra)
  const apart = Math.min(min - gap, TUNE.bumpUnstick), pa = mb / (ma + mb), pb = 1 - pa; // separating goes by plain mass
  a.x += dx * apart * pa; a.y += dy * apart * pa;
  b.x -= dx * apart * pb; b.y -= dy * apart * pb;
  // only karts moving into each other push: one contact is one bump, not a new shove every tick
  const closing = (b.vx - a.vx) * dx + (b.vy - a.vy) * dy;
  if (closing <= 0) return 'touch';
  const hit = closing > TUNE.bumpMin;
  const along = hit ? closing * (1 + TUNE.bumpPass) : closing;
  const aside = hit ? Math.min(TUNE.bumpMax, closing * (1 + TUNE.bumpBounce) + TUNE.bumpShove) : closing;
  push(a, dx, dy, along * ra, aside * ra, ax, ay); push(b, -dx, -dy, along * rb, aside * rb, bx, by);
  if (!hit) return 'touch';
  a.speed *= 1 - TUNE.bumpLoss * ra; b.speed *= 1 - TUNE.bumpLoss * rb;
  return 'hit';
}
// Along the kart's nose a shove passes speed on (hit from behind you are pushed forward, the one behind is held up);
// across it, it slides the kart sideways.
function push(k, nx, ny, along, aside, fx, fy) {
  const f = (nx * fx + ny * fy) * along, side = (-nx * fy + ny * fx) * aside;
  k.vx += fx * f - fy * side; k.vy += fy * f + fx * side;
  k.speed += f;
}
