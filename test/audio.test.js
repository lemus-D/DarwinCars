// The audio is computed, so it can be checked without speakers: songs must read correctly, and every sound must be clean.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, CHARACTERS, KARTS } from '../src/shared/data.js';
import { SONGS } from '../src/ui/audio/songs/index.js';
import { compile, parseNotes, parseDrums, parseChord, swung } from '../src/ui/audio/score.js';
import { SR, rootFor, INSTRUMENTS } from '../src/ui/audio/synth.js';
import { makeAny } from '../src/ui/audio/make.js';
import { FX } from '../src/ui/audio/fx.js';
import { VOICES } from '../src/ui/audio/voices.js';
import { Drive } from '../src/ui/audio/drive.js';
import { Player } from '../src/ui/audio/player.js';
import { readFileSync } from 'node:fs';

const songs = Object.fromEntries(Object.entries(SONGS).map(([id, def]) => [id, compile(def, id)]));

function clean(key) {
  const s = makeAny(key);
  assert.ok(s.ch.length === 1 || s.ch.length === 2, `${key}: mono or stereo`);
  let peak = 0;
  for (const c of s.ch) {
    assert.ok(c.length > 100 && c.length <= SR * 8, `${key}: sensible length`);
    for (let i = 0; i < c.length; i++) { const a = Math.abs(c[i]); if (!(a < 4)) assert.fail(`${key}: bad value ${c[i]} at ${i}`); if (a > peak) peak = a; }
  }
  assert.ok(peak > 0.01, `${key}: silent`);
  return { ...s, peak };
}

test('notation: notes, chords, drums and swing', () => {
  const { ev, steps } = parseNotes("C4!:2 . [C4 E4 G4]:4 .:4 ~A3:4v .");
  assert.equal(steps, 16);
  assert.deepEqual(ev.map((e) => e.t), [0, 3, 11]);
  assert.deepEqual(ev[1].notes, [60, 64, 67]);
  assert.ok(ev[0].vel === 1 && ev[2].slide && ev[2].fall);
  assert.throws(() => parseNotes('C4 | D4:16'), /1 steps, not 16/);
  assert.throws(() => parseNotes('H4'), /can't read/);
  assert.equal(parseDrums({ k: 'X...d...', s: '....x...' }).ev.length, 4);
  assert.throws(() => parseDrums({ k: 'x...', s: 'x..' }), /steps/);
  assert.deepEqual(parseChord('Am7/G').pcs, [9, 0, 4, 7]);
  assert.equal(swung(2, 0.3), 2); assert.ok(swung(1, 0.3) > 1);
});

test('every course has its own song, and all songs hold together', () => {
  for (const id of ['menu', 'results', ...TRACKS.map((t) => t.id)]) assert.ok(songs[id], `song for ${id}`);
  assert.equal(new Set(Object.values(SONGS)).size, Object.keys(SONGS).length, 'no two share a song');
  for (const [id, s] of Object.entries(songs)) {
    assert.ok(s.bars.length >= 24, `${id} is long enough not to grate`);
    assert.ok(s.keys.length <= 100, `${id} needs ${s.keys.length} samples`);
    assert.ok(s.bars[0].ev.some((e) => e.t === 0), `${id} starts on the first beat`);
    // the final lap plays a semitone higher: those notes must have been made too
    for (const b of s.bars) for (const e of b.ev) {
      const T = s.def.tracks[e.track];
      if (T.inst) for (const n of e.notes) for (const d of [0, ...(T.dbl || [])]) for (const up of [0, 1]) assert.ok(s.keys.includes(`inst:${T.inst}:${rootFor(T.inst, n + d + (T.oct || 0) * 12 + up)}`), `${id}: ${e.track}`);
    }
  }
});

test('every instrument and drum the songs use is clean, and held notes loop without a seam', () => {
  for (const key of new Set(Object.values(songs).flatMap((s) => s.keys))) {
    const s = clean(key);
    if (key.startsWith('inst:')) assert.ok(Math.abs(Math.log2(s.f / (440 * 2 ** ((+key.split(':')[2] - 69) / 12)))) < 0.03, `${key} is in tune`);
    if (!s.loop) continue;
    seamless(key, s);
  }
  for (const [n, I] of Object.entries(INSTRUMENTS)) assert.ok(I.lo < I.hi && I.rel > 0, n);
});
function seamless(key, s) {
  const [a, b] = s.loop.map((x) => Math.round(x * SR));
  assert.ok(a >= 0 && b > a && b <= s.ch[0].length, `${key}: loop inside the sound`);
  for (const c of s.ch) { // the step from the last sample back to the first must be no bigger than steps elsewhere
    let step = 0; for (let i = a + 1; i < b; i++) step = Math.max(step, Math.abs(c[i] - c[i - 1]));
    assert.ok(Math.abs(c[a] - c[b - 1]) <= step * 1.05 + 1e-4, `${key}: clicks where it loops`);
  }
}

test('effects and voices are clean and start and end at rest', () => {
  for (const [name, F] of Object.entries({ ...FX, ...VOICES })) for (let v = 0; v < (F.n || 1); v++) {
    const s = clean(`fx:${name}:${v}`);
    assert.ok(s.peak <= 1.001, `${name}: peak ${s.peak}`);
    for (const c of s.ch) assert.ok(Math.abs(c[0]) < 0.06 && Math.abs(c[c.length - 1]) < 0.01, `${name}: clicks`);
  }
  for (const c of CHARACTERS) for (const m of ['yay', 'ow']) assert.ok(VOICES[`${c.id}_${m}`], `${c.id} ${m}`);
});

test('the game only asks for sounds that exist', () => {
  const src = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8') + readFileSync(new URL('../src/ui/sound.js', import.meta.url), 'utf8');
  const names = [...src.matchAll(/(?:\.fx|\.play|\bplay)\('(\w+)'/g)].map((m) => m[1]);
  assert.ok(names.length > 30);
  for (const n of names) assert.ok(FX[n], n);
});

test('engines and course sounds loop without a seam', () => {
  const keys = new Set(TRACKS.flatMap((t) => Drive.keys(KARTS.map((k) => k.id), t.id)));
  assert.ok(keys.size > 10);
  for (const key of keys) seamless(key, clean(key));
});

test('after a stall the song picks up mid-bar, on the beat', () => {
  const song = { bars: [0, 1, 2].map(() => ({ ev: [0, 4, 8, 12].map((t) => ({ t })) })), loopBar: 1 };
  const p = { song, stepDur: 0.125, barAt: 0, bar: 0, i: 1 };
  Player.prototype.catchUp.call(p, 1.2); // 0.7 s late: steps 4 and 8 were missed
  assert.deepEqual([p.bar, p.barAt, p.i], [0, 0, 3]);
  Player.prototype.catchUp.call(p, 6.55); // three bars on, past the end and round the loop
  assert.deepEqual([p.bar, p.barAt, p.i], [1, 6, 2]);
  Player.prototype.catchUp.call(p, 6.5); // nothing missed: leave it alone
  assert.deepEqual([p.bar, p.barAt, p.i], [1, 6, 2]);
});
