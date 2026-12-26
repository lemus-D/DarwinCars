// Save codes: everything comes back exactly, damaged codes are refused, and loading never makes a record worse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { TRACKS, CLASSES, CHARACTERS, KARTS, SKINS } from '../src/shared/data.js';
import { mulberry32 } from '../src/shared/track.js';
import { Trials } from '../src/game/trials.js';
import { encodeSave, decodeSave } from '../src/game/savecode.js';

const rnd = mulberry32(42), int = (n) => Math.floor(rnd() * n), pick = (l) => l[int(l.length)];
class Store {
  m = new Map();
  getItem(k) { return this.m.get(k) ?? null; }
  removeItem(k) { this.m.delete(k); }
  setItem(k, v) { if (this.full) throw new Error('QuotaExceededError'); this.m.set(k, v); }
}
const racer = () => ({ character: pick(CHARACTERS).id, kart: pick(KARTS).id, skin: pick(SKINS).id });
const ms = (ticks) => Math.round(ticks * 1000 / 60);
/** A finished run with laps as the race host reports them: differences of rounded totals. */
function run(base = 1800 + int(2200)) {
  const a = base + int(300), b = a + base + int(300), c = b + base + int(300);
  return { time: ms(c), laps: [ms(a), ms(b) - ms(a), ms(c) - ms(b)] };
}
const save = (over = {}) => ({ name: 'Racer One 12', character: 'mochi', kart: 'comet', skin: 'galaxy', settings: { music: 7, sfx: 10, vibrate: true, tilt: 2, assist: false, ghost: true }, steer: 'slide', ...over });
const all = TRACKS.flatMap((t) => CLASSES.map((c) => [t.id, c.id]));
const code = (s, t) => encodeSave(s, (id, cc) => t.best(id, cc));
const plain = ({ time, laps, lap, character, kart, skin }) => ({ time, laps, lap, character, kart, skin });
function full(who = racer) {
  const t = new Trials(new Store());
  for (const [id, cc] of all) { t.finish(id, cc, run(), null, who()); t.finish(id, cc, run(), null, who()); }
  return t;
}

test('save code: a full save comes back exactly and stays short', () => {
  const t = full(), s = save(), c = code(s, t), { records, retired, ...rest } = decodeSave(c);
  assert.deepEqual(rest, s);
  assert.equal(retired, 0);
  assert.deepEqual(records, all.map(([trackId, cc]) => ({ trackId, cc, ...plain(t.best(trackId, cc)) })));
  assert.ok(c.length < 400, `${c.length} characters`);
  assert.ok(code(s, new Trials(new Store())).length < 35);
});

test('save code: random saves, names in any script, times off the tick grid', () => {
  for (let i = 0; i < 300; i++) {
    const t = new Trials(new Store());
    for (const [id, cc] of all) if (rnd() < 0.4) t.finish(id, cc, i % 3 ? run() : { time: 90001, laps: [30000, 30000, 30001] }, null, racer());
    const s = save({ ...racer(), name: Array.from({ length: int(12) }, () => pick([...'abzABZ09é日ñ_-'])).join('') });
    const got = decodeSave(code(s, t));
    assert.equal(got.name, s.name);
    assert.deepEqual(got.records.map(plain), all.map(([id, cc]) => t.best(id, cc)).filter(Boolean).map(plain));
  }
  assert.equal(decodeSave(code(save({ name: '🏎️🏎️🏎️' }), new Trials(new Store()))).name, '🏎️🏎️🏎️');
});

test('save code: spaces, dashes, lower case, look-alike letters and whole links are fine', () => {
  const c = code(save(), full()), want = decodeSave(c);
  for (const v of [c.toLowerCase(), c.match(/.{1,4}/g).join('-'), ` ${c}\n`, c.replace(/0/g, 'O').replace(/1/g, 'l'), `https://example.com/game/#save=${c}`]) assert.deepEqual(decodeSave(v), want);
});

test('save code: typos, swaps, cut off and made up codes are refused', () => {
  const c = code(save(), full()), A = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  for (let i = 0; i < c.length; i++) {
    for (const x of A) if (x !== c[i]) assert.throws(() => decodeSave(c.slice(0, i) + x + c.slice(i + 1)), /isn’t right/);
    if (i && c[i] !== c[i - 1]) assert.throws(() => decodeSave(c.slice(0, i - 1) + c[i] + c[i - 1] + c.slice(i + 1)), /isn’t right/);
  }
  for (const bad of ['', ' ', 'hello', '0', '!!!!', c.slice(0, -8), c + c, 'A'.repeat(5000)]) assert.throws(() => decodeSave(bad), /isn’t right/);
});

test('save code: loading keeps the faster run and the faster single lap', () => {
  const who = racer(), T = (...laps) => ({ time: laps.reduce((a, b) => a + b), laps });
  const here = new Trials(new Store()), there = new Trials(new Store());
  here.finish('meadow', 100, T(30000, 30000, 30000), null, who); there.finish('meadow', 100, T(35000, 35000, 28000), null, who); // slower run, faster lap
  here.finish('canyon', 100, T(40000, 40000, 25000), null, who); there.finish('canyon', 100, T(30000, 30000, 30000), null, who); // faster run, slower lap
  there.finish('sky', 50, T(50000, 50000, 50000), null, who); // new here
  here.finish('neon', 50, T(30000, 30000, 30000), null, who); there.finish('neon', 50, T(31000, 31000, 31000), null, who); // worse
  const before = here.best('neon', 50), res = decodeSave(code(save(), there)).records.map((r) => [r.trackId, here.merge(r.trackId, r.cc, r)]);
  assert.deepEqual(Object.fromEntries(res), {
    meadow: { record: false, bestLap: true, stored: true }, canyon: { record: true, bestLap: false, stored: true },
    neon: { record: false, bestLap: false, stored: true }, sky: { record: true, bestLap: true, stored: true },
  });
  const now = (id, cc) => { const { time, lap } = here.best(id, cc); return [time, lap]; };
  assert.deepEqual([now('meadow', 100), now('canyon', 100), now('sky', 50)], [[90000, 28000], [90000, 25000], [150000, 50000]]);
  assert.deepEqual(here.best('neon', 50), before);
  assert.deepEqual(decodeSave(code(save(), here)).records.find((r) => r.trackId === 'meadow').lap, 28000, 'a lap from another run survives the code');
});

test('save code: a loaded faster time has no ghost, a kept one still does', () => {
  const store = new Store(), t = new Trials(store), sample = btoa('\0'.repeat(12) + '\x03' + '\0'.repeat(11)), who = racer();
  t.finish('meadow', 100, { time: 90000, laps: [30000, 30000, 30000] }, sample, who);
  t.merge('meadow', 100, { time: 91000, laps: [30000, 30000, 31000], lap: 29000, ...who });
  assert.ok(t.ghost('meadow', 100));
  t.merge('meadow', 100, { time: 80000, laps: [27000, 27000, 26000], lap: 26000, ...who });
  assert.equal(t.ghost('meadow', 100), null);
  store.full = true;
  assert.equal(t.merge('meadow', 100, { time: 79000, laps: [27000, 26000, 26000], lap: 26000, ...who }).stored, false);
  assert.equal(t.best('meadow', 100).time, 79000, 'still counts until the page closes');
});

test('save code: times from a redrawn course are left out', () => {
  // layouts are hashed once per page, so the redrawn course needs a page of its own
  const src = new URL('../src/', import.meta.url).href, c = code(save(), full());
  const page = `const { TRACKS } = await import('${src}shared/data.js'); TRACKS[0].points[0][0] += 1;
    const got = (await import('${src}game/savecode.js')).decodeSave('${c}');
    console.log(JSON.stringify([got.retired, got.records.length, got.records.some((r) => r.trackId === TRACKS[0].id)]));`;
  const out = execFileSync(process.execPath, ['--input-type=module', '-e', page], { encoding: 'utf8' });
  assert.deepEqual(JSON.parse(out), [CLASSES.length, all.length - CLASSES.length, false]);
});

test('save code: the lists it counts on only ever grow at the end', () => {
  const starts = (list, ids) => assert.deepEqual(list.slice(0, ids.length).map((x) => x.id), ids, 'add new entries at the end, or old save codes load the wrong thing');
  starts(CHARACTERS, ['ribbit', 'pip', 'clover', 'ziggy', 'mochi', 'hoot', 'bandit', 'bao', 'rumble', 'shelby']);
  starts(KARTS, ['buggy', 'zipper', 'comet', 'tubby']);
  starts(SKINS, ['cherry', 'ocean', 'lime', 'sunset', 'flames', 'checker', 'galaxy', 'gold', 'bubblegum', 'camo']);
  starts(TRACKS, ['meadow', 'canyon', 'frosty', 'neon', 'lagoon', 'sky']);
  starts(CLASSES, [50, 100, 150, 200]);
});
