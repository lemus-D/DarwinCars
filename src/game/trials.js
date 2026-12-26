// Time trials: records and ghosts, kept in this browser's localStorage (nothing leaves the device).
// One record per course and class: the best time with its laps and ghost, plus the best single lap ever driven there.
import { TRACKS, CHARACTERS, KARTS, SKINS, byId } from '../shared/data.js';
import { TICK, PACK_LEN, unpackKart } from '../shared/physics.js';

export const TRIAL_LAPS = 3; // fixed, so all times on a course compare
const RULES = 1; // raise when a handling change makes old times unfair: old records are then ignored
const INDEX = 'darwincars.trials'; // { 'meadow.100': record }
const GHOST = 'darwincars.ghost.'; // + 'meadow.100': { time, run }, apart from the index so menus stay quick

// ---------------------------------------------------------------- a run: where the kart was, 20 times a second
const WORDS = 6; // per sample, 16 bits each: tick, x, y, z, angle, look
const GRID = 4; // positions are kept to a quarter of a unit
const TURN = 65536 / (Math.PI * 2);
const TRICK = 0.45; // seconds a trick twirl lasts (physics.js)
const MAX_TICKS = 10 * 60 / TICK; // a run longer than ten minutes keeps no ghost
const JUMP = 150; // units between two samples: put back on the road, not driven
const MODES = ['road', 'water', 'air'];
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const word = (v) => Math.max(-32768, Math.min(32767, Math.round(v)));

/** Takes down my kart from the race host's snapshots, so the ghost runs on the same clock as the official time. */
export class Recorder {
  constructor(id) { this.id = id; this.words = []; this.last = -1; this.k = {}; }
  add(snap) {
    const tick = Math.round(snap.rt / 1000 / TICK), row = snap.k.find((r) => r[0] === this.id);
    if (!row || tick <= this.last) return;
    this.last = tick;
    if (tick > MAX_TICKS) return;
    const k = this.k;
    unpackKart(k, row.slice(1, 1 + PACK_LEN));
    const look = Math.max(0, MODES.indexOf(k.mode)) | (k.drifting ? 4 : 0) | (k.driftDir > 0 ? 8 : 0) | (k.boost > 0 ? 16 : 0) | Math.round(Math.min(1, k.trick / TRICK) * 15) << 5;
    this.words.push(tick, word(k.x * GRID), word(k.y * GRID), word(k.z * GRID), Math.round(wrap(k.angle) * TURN) << 16 >> 16, look);
  }
  /** The finished run as text, or null when it was too long to keep. */
  pack() {
    if (this.last > MAX_TICKS || this.words.length < WORDS * 2) return null;
    let s = '';
    for (const w of this.words) s += String.fromCharCode(w & 255, w >> 8 & 255);
    return btoa(s);
  }
}

/** Plays a run back. */
export class Ghost {
  constructor(run, info = {}) {
    const s = atob(run), n = Math.floor(s.length / 2 / WORDS);
    if (n < 2) throw new Error('empty run');
    this.w = Int16Array.from({ length: n * WORDS }, (_, i) => s.charCodeAt(i * 2) | s.charCodeAt(i * 2 + 1) << 8);
    this.n = n; this.i = 0; this.t = 0;
    for (let i = 1; i < n; i++) if (this.tick(i) <= this.tick(i - 1)) throw new Error('damaged run');
    this.end = this.tick(n - 1) * TICK;
    this.info = info; // { character, kart, skin }
  }
  tick(i) { return this.w[i * WORDS] & 0xffff; }

  /** Move on with the race clock (seconds). Small corrections of that clock are eased in, so the ghost never stutters. */
  follow(dt, clock) {
    if (clock == null) { this.t += dt; return; }
    this.t += dt;
    const off = clock - this.t;
    this.t += Math.abs(off) > 0.3 ? off : off * (1 - Math.exp(-8 * dt));
  }

  /** The ghost right now, in the format RaceClient.kartsForRender() uses, or null once it has finished and gone. */
  pose(t = this.t) {
    const { w, n } = this, over = Math.max(0, t - this.end), at = Math.max(0, Math.min(t, this.end)) / TICK;
    if (over > 0.6) return null;
    while (this.i < n - 2 && this.tick(this.i + 1) <= at) this.i++;
    while (this.i > 0 && this.tick(this.i) > at) this.i--;
    const a = this.i * WORDS, b = a + WORDS, t0 = this.tick(this.i), span = this.tick(this.i + 1) - t0;
    const dx = (w[b + 1] - w[a + 1]) / GRID, dy = (w[b + 2] - w[a + 2]) / GRID, jump = Math.hypot(dx, dy) > JUMP;
    // drives on past the line while it fades away
    const f = jump ? 0 : Math.max(0, (at - t0) / span) + over / TICK / span, look = w[a + 5], angle = w[a + 4] / TURN;
    const next = MODES[w[b + 5] & 3], lift = next === 'air' && (look & 3) !== 2 && f > 0; // off a ramp: up with the next sample, or it would dip into the gap
    const mode = lift ? 'air' : MODES[look & 3] || 'road';
    const rise = lift ? 1 : (mode === 'air') === (next === 'air') ? Math.min(1, f) : 0; // taking off and landing are steps, not slopes
    return {
      id: 'ghost', name: 'Ghost', ghost: true, isMe: false, ...this.info,
      x: w[a + 1] / GRID + dx * f, y: w[a + 2] / GRID + dy * f, z: (w[a + 3] + (w[b + 3] - w[a + 3]) * rise) / GRID,
      angle: angle + wrap((w[b + 4] - w[a + 4]) / TURN) * Math.min(1, f),
      speed: jump ? 0 : Math.hypot(dx, dy) / (span * TICK), mode, drifting: !!(look & 4), driftDir: look & 8 ? 1 : -1, driftCharge: 0, boost: look & 16 ? 0.2 : 0,
      trick: Math.max(0, (look >> 5 & 15) / 15 * TRICK - Math.max(0, at - t0) * TICK),
      spin: 0, rush: 0, spring: 0, shield: false, draft: false, offroad: false, rank: 0, alpha: 1 - over / 0.6,
    };
  }
}

// ---------------------------------------------------------------- records
/** Changes when a course is redrawn: a ghost from the old layout would drive through the scenery. */
function layoutOf(def) {
  let h = 2166136261;
  for (const c of JSON.stringify([RULES, TRIAL_LAPS, def.points, def.width, def.grip, def.boostPads, def.zones, def.routes])) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0).toString(36);
}
const layouts = {};
const layout = (trackId) => (layouts[trackId] ||= layoutOf(byId(TRACKS, trackId)));
/** The layout in 12 bits, for save codes. */
export const courseTag = (trackId) => parseInt(layout(trackId), 36) & 0xfff;
const isTime = (v) => Number.isFinite(v) && v > 0;
const known = (list, id) => list.some((x) => x.id === id);
const sound = (r, trackId) => !!r && r.layout === layout(trackId) && isTime(r.time) && isTime(r.lap) && Array.isArray(r.laps) && r.laps.length === TRIAL_LAPS && r.laps.every(isTime)
  && known(CHARACTERS, r.character) && known(KARTS, r.kart) && known(SKINS, r.skin);

export class Trials {
  /** storage: localStorage, or null where the browser forbids it. Whatever can't be stored still counts until the page closes. */
  constructor(storage) { this.storage = storage; this.kept = {}; this.runs = {}; }

  /** What is on the device. */
  stored() {
    let all = null;
    try { all = JSON.parse(this.storage.getItem(INDEX)); } catch { /* blocked or damaged: start afresh */ }
    return all && typeof all === 'object' && !Array.isArray(all) ? all : {};
  }

  /** { time, laps, lap (best single lap), character, kart, skin, at } or null. */
  best(trackId, cc) {
    const key = `${trackId}.${cc}`, r = this.stored()[key], mine = this.kept[key]; // another tab may have stored a better one than mine
    return sound(r, trackId) && !(mine && (mine.time < r.time || (mine.time === r.time && mine.lap < r.lap))) ? r : mine || null;
  }

  /** The best run, ready to play back, or null. */
  ghost(trackId, cc) {
    const key = `${trackId}.${cc}`, best = this.best(trackId, cc);
    if (!best) return null;
    try {
      const g = this.runs[key]?.time === best.time ? this.runs[key] : JSON.parse(this.storage.getItem(GHOST + key));
      if (g.time !== best.time) return null; // left over from another run
      return new Ghost(g.run, { character: best.character, kart: best.kart, skin: best.skin });
    } catch { return null; }
  }

  /**
   * A finished trial. run: Recorder.pack(). racer: { character, kart, skin }.
   * Returns { before, record, bestLap, stored }: the record it had to beat (or null), what is new, and whether all of it is safe on the device.
   */
  finish(trackId, cc, { time, laps }, run, { character, kart, skin }) {
    const key = `${trackId}.${cc}`, before = this.best(trackId, cc), lap = Math.min(...laps);
    const record = !before || time < before.time, bestLap = !before || lap < before.lap;
    if (!record && !bestLap) return { before, record, bestLap, stored: true };
    const next = record ? { layout: layout(trackId), time, laps, lap: bestLap ? lap : before.lap, character, kart, skin, at: Date.now() } : { ...before, lap };
    let stored = true, old = null;
    try { old = this.storage.getItem(GHOST + key); } catch { /* blocked */ }
    if (record) {
      delete this.runs[key];
      if (run && !this.write(GHOST + key, { time, run })) { this.runs[key] = { time, run }; stored = false; }
    }
    // read again rather than trusting a copy: another tab may have saved something meanwhile
    if (this.write(INDEX, { ...this.stored(), [key]: next })) delete this.kept[key];
    else {
      this.kept[key] = next; stored = false;
      if (record) { // the record on the device stays the old one, so give it its ghost back
        if (run) this.runs[key] = { time, run };
        try { if (old) this.storage.setItem(GHOST + key, old); else this.storage.removeItem(GHOST + key); } catch { /* blocked or full */ }
      }
    }
    return { before, record, bestLap, stored };
  }

  /** What a record from another device would improve here: { record, bestLap }. */
  compare(trackId, cc, { time, lap }) {
    const mine = this.best(trackId, cc);
    return { record: !mine || time < mine.time, bestLap: !mine || lap < mine.lap };
  }

  /**
   * Take in a record from another device (see savecode.js). The faster run and the faster single lap are kept, so nothing gets worse.
   * It comes without a ghost, and the ghost of a slower run here no longer fits, so there is none until the time is beaten.
   * Returns { record, bestLap, stored } like finish().
   */
  merge(trackId, cc, { time, laps, lap, character, kart, skin }) {
    const key = `${trackId}.${cc}`, mine = this.best(trackId, cc), { record, bestLap } = this.compare(trackId, cc, { time, lap });
    if (!record && !bestLap) return { record, bestLap, stored: true };
    const next = { ...(record ? { layout: layout(trackId), time, laps, character, kart, skin, at: Date.now() } : mine), lap: bestLap ? lap : mine.lap };
    const stored = this.write(INDEX, { ...this.stored(), [key]: next });
    if (stored) delete this.kept[key]; else this.kept[key] = next;
    return { record, bestLap, stored };
  }

  write(key, value) { try { this.storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } }
}
