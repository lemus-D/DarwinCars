// Save codes: the player's name, racer, settings and time trial records packed into a short text that can be copied to
// another device. No ghosts: one alone takes thousands of characters.
//
// Every value is written with as few bits as it needs, then five bits per character, with a checksum at the end.
// Racers, karts, paints, courses and classes are stored as their place in the lists of data.js, so new ones must be added
// at the END of those lists. Anything else that changes the format needs a new VERSION (and a branch in decodeSave to keep reading the old one).
import { TRACKS, CLASSES, CHARACTERS, KARTS, SKINS } from '../shared/data.js';
import { TRIAL_LAPS, courseTag } from './trials.js';

const VERSION = 1;
const CHARS = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O or U: easy to misread
const NAME_CHARS = ' abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-'; // 6 bits each; any other name is stored as UTF-8
const NAME_MAX = 12;
const STEER = ['wheel', 'slide', 'tilt'];
const MAX_CODE = 2000;

class Writer {
  bits = [];
  put(v, n) { for (let i = n - 1; i >= 0; i--) this.bits.push(Math.floor(v / 2 ** i) % 2); }
  /** Any whole number from 0: about n bits while it stays below 2^n, more as it grows. */
  grow(v, n) { while (v >= 2 ** n) { this.bits.push(1); v -= 2 ** n; n++; } this.bits.push(0); this.put(v, n); }
  signed(v, n) { this.grow(v < 0 ? -2 * v - 1 : 2 * v, n); }
}
class Reader {
  at = 0;
  constructor(bits) { this.bits = bits; }
  get(n) { if (this.at + n > this.bits.length) throw new Error('short'); let v = 0; while (n--) v = v * 2 + this.bits[this.at++]; return v; }
  grow(n) { let v = 0; while (this.get(1)) { v += 2 ** n; if (++n > 32) throw new Error('damaged'); } return v + this.get(n); }
  signed(n) { const v = this.grow(n); return v % 2 ? -(v + 1) / 2 : v / 2; }
}
function checksum(bits) { // CRC-15: catches every single wrong character
  let c = 0x5a5a;
  for (const b of bits) { const flip = (c >> 14 & 1) ^ b; c = c << 1 & 0x7fff; if (flip) c ^= 0x4599; }
  return c;
}

// race times are whole 1/60 s ticks rounded to milliseconds
const toTicks = (ms) => Math.round(ms * 60 / 1000), toMs = (ticks) => Math.round(ticks * 1000 / 60);
const place = (list, id) => list.findIndex((x) => x.id === id);

/** p: { character, kart, skin }; writes nothing beyond one bit when it is the same as `usual`. */
function putRacer(w, p) { w.put(place(CHARACTERS, p.character), 6); w.put(place(KARTS, p.kart), 5); w.put(place(SKINS, p.skin), 6); }
function getRacer(r) {
  const [character, kart, skin] = [CHARACTERS[r.get(6)], KARTS[r.get(5)], SKINS[r.get(6)]].map((x) => x?.id);
  if (!character || !kart || !skin) throw new Error('newer');
  return { character, kart, skin };
}

function putRecord(w, rec, usual) {
  const { time, laps } = rec, marks = [laps[0], laps[0] + laps[1], time];
  const ticks = marks.every((ms) => toMs(toTicks(ms)) === ms), [a, b, total] = ticks ? marks.map(toTicks) : marks, even = Math.round(total / TRIAL_LAPS);
  w.put(+!ticks, 1); w.grow(total, 13); w.signed(a - even, 5); w.signed(b - a - even, 5);
  const saving = Math.min(...laps) - rec.lap; // the best single lap may come from another run
  w.put(+(saving > 0), 1); if (saving > 0) w.grow(saving, 8);
  const same = rec.character === usual.character && rec.kart === usual.kart && rec.skin === usual.skin;
  w.put(+!same, 1); if (!same) putRacer(w, rec);
}
function getRecord(r, usual) {
  const raw = r.get(1), total = r.grow(13), even = Math.round(total / TRIAL_LAPS), a = even + r.signed(5), b = a + even + r.signed(5);
  const [m1, m2, time] = raw ? [a, b, total] : [a, b, total].map(toMs), laps = [m1, m2 - m1, time - m2];
  const lap = Math.min(...laps) - (r.get(1) ? r.grow(8) : 0);
  if (lap <= 0) throw new Error('damaged');
  return { time, laps, lap, ...(r.get(1) ? getRacer(r) : usual) };
}
const packable = (rec) => [rec.time, rec.lap, ...rec.laps].every((v) => Number.isInteger(v) && v > 0 && v < 1e8) && rec.laps.reduce((x, y) => x + y, 0) === rec.time;

/**
 * save: { name, character, kart, skin, settings: { music, sfx, vibrate, tilt, assist, ghost }, steer }
 * best(trackId, cc): the record there or null (Trials.best)
 */
export function encodeSave(save, best) {
  const w = new Writer(), name = save.name.trim().slice(0, NAME_MAX), s = save.settings;
  w.put(VERSION, 4);
  const plain = [...name].every((c) => NAME_CHARS.includes(c)), chars = plain ? [...name].map((c) => NAME_CHARS.indexOf(c)) : [...new TextEncoder().encode(name)];
  w.put(+!plain, 1); w.put(chars.length, 6); for (const c of chars) w.put(c, plain ? 6 : 8);
  putRacer(w, save);
  w.put(s.music, 4); w.put(s.sfx, 4); w.put(s.tilt, 2); for (const k of ['vibrate', 'assist', 'ghost']) w.put(+s[k], 1);
  w.put(Math.max(0, STEER.indexOf(save.steer)), 2);
  w.put(TRACKS.length, 6);
  for (const t of TRACKS) {
    const recs = CLASSES.map((c) => best(t.id, c.id)).map((r) => (r && packable(r) ? r : null));
    w.put(+recs.some(Boolean), 1);
    if (!recs.some(Boolean)) continue;
    w.put(courseTag(t.id), 12); // times from a course that has been redrawn since don't count
    for (const r of recs) { w.put(+!!r, 1); if (r) putRecord(w, r, save); }
  }
  w.put(checksum(w.bits), 15);
  while (w.bits.length % 5) w.bits.push(0);
  let code = '';
  for (let i = 0; i < w.bits.length; i += 5) code += CHARS[parseInt(w.bits.slice(i, i + 5).join(''), 2)];
  return code;
}

/**
 * Reads a code, or a link with one in it. Returns { name, character, kart, skin, settings, steer, records, retired },
 * where records is [{ trackId, cc, time, laps, lap, character, kart, skin }] and retired counts times from redrawn courses.
 * Throws an Error with a message for the player.
 */
export function decodeSave(text) {
  const wrong = () => new Error('That code isn’t right. Check that all of it was copied.');
  const newer = () => new Error('That code is from a newer version of the game. Refresh the page and try again.');
  const code = String(text).replace(/^[^]*#save=/, '').toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (!code || code.length > MAX_CODE || [...code].some((c) => !CHARS.includes(c))) throw wrong();
  const bits = [...code].flatMap((c) => [4, 3, 2, 1, 0].map((i) => CHARS.indexOf(c) >> i & 1));
  // the checksum sits right before 0 to 4 filler bits, so it can be checked before anything is read
  if (![0, 1, 2, 3, 4].some((pad) => { const end = bits.length - pad - 15; return end > 0 && bits.slice(end + 15).every((b) => !b) && checksum(bits.slice(0, end)) === new Reader(bits.slice(end)).get(15); })) throw wrong();
  try {
    const r = new Reader(bits);
    if (r.get(4) !== VERSION) throw new Error('newer');
    const utf8 = r.get(1), chars = Array.from({ length: r.get(6) }, () => r.get(utf8 ? 8 : 6));
    const name = (utf8 ? new TextDecoder().decode(new Uint8Array(chars)) : chars.map((c) => NAME_CHARS[c]).join('')).replace(/[\p{Cc}<>&"']/gu, '').slice(0, NAME_MAX);
    const racer = getRacer(r);
    const settings = { music: Math.min(10, r.get(4)), sfx: Math.min(10, r.get(4)), tilt: Math.min(2, r.get(2)), vibrate: !!r.get(1), assist: !!r.get(1), ghost: !!r.get(1) };
    const steer = STEER[r.get(2)] || STEER[0], records = [];
    let retired = 0;
    const count = r.get(6);
    if (count > TRACKS.length) throw new Error('newer');
    for (const t of TRACKS.slice(0, count)) {
      if (!r.get(1)) continue;
      const current = r.get(12) === courseTag(t.id);
      for (const c of CLASSES) {
        if (!r.get(1)) continue;
        const rec = getRecord(r, racer);
        if (current) records.push({ trackId: t.id, cc: c.id, ...rec }); else retired++;
      }
    }
    const end = r.at;
    if (r.get(15) !== checksum(bits.slice(0, end)) || bits.length - r.at > 4) throw new Error('damaged');
    return { name, ...racer, settings, steer, records, retired };
  } catch (e) { throw e.message === 'newer' ? newer() : wrong(); }
}
