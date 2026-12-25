// How songs are written down (see songs/*.js and docs/AUDIO-GUIDE.md) and turned into a list of timed notes.
// Pure data in, pure data out, so tests can check every song.
import { INSTRUMENTS, KITS, DRUMS, rootFor } from './synth.js';

const PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const acc = (s) => [...s].reduce((n, c) => n + (c === '#' ? 1 : -1), 0);
export function noteToMidi(s) {
  const m = /^([A-G])(#{0,2}|b{0,2})(-?\d)$/.exec(s);
  if (!m) throw new Error(`not a note: "${s}"`);
  return PC[m[1]] + acc(m[2]) + 12 * (+m[3] + 1);
}
export const pitchClass = (s) => { const m = /^([A-G])(#|b)?$/.exec(s); if (!m) throw new Error(`not a key: "${s}"`); return (PC[m[1]] + acc(m[2] || '') + 12) % 12; };

// chord symbols -> semitones above the root
const QUAL = {
  '': [0, 4, 7], m: [0, 3, 7], 5: [0, 7], 6: [0, 4, 7, 9], m6: [0, 3, 7, 9], 69: [0, 4, 7, 9, 14], m69: [0, 3, 7, 9, 14],
  7: [0, 4, 7, 10], maj7: [0, 4, 7, 11], m7: [0, 3, 7, 10], mmaj7: [0, 3, 7, 11], dim: [0, 3, 6], dim7: [0, 3, 6, 9], m7b5: [0, 3, 6, 10], aug: [0, 4, 8], '7#5': [0, 4, 8, 10],
  9: [0, 4, 7, 10, 14], maj9: [0, 4, 7, 11, 14], m9: [0, 3, 7, 10, 14], add9: [0, 4, 7, 14], madd9: [0, 3, 7, 14], 11: [0, 4, 7, 10, 14, 17], m11: [0, 3, 7, 10, 14, 17], 13: [0, 4, 7, 10, 14, 21], m13: [0, 3, 7, 10, 14, 21], 'maj7#11': [0, 4, 7, 11, 18], 'maj9#11': [0, 4, 7, 11, 14, 18], maj13: [0, 4, 7, 11, 14, 21],
  sus2: [0, 2, 7], sus4: [0, 5, 7], '7sus4': [0, 5, 7, 10], '9sus4': [0, 5, 7, 10, 14], '13sus4': [0, 5, 7, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], '7#9': [0, 4, 7, 10, 15], '7alt': [0, 4, 10, 13, 15, 20], '13b9': [0, 4, 7, 10, 13, 21],
};
export function parseChord(s) {
  const m = /^([A-G](?:#|b)?)([^/]*)(?:\/([A-G](?:#|b)?))?$/.exec(s);
  if (!m || !QUAL[m[2]]) throw new Error(`unknown chord "${s}"`);
  const root = pitchClass(m[1]), pcs = QUAL[m[2]].map((x) => (root + x) % 12);
  const bass = m[3] ? pitchClass(m[3]) : root;
  return { name: s, root, bass, pcs: [...new Set([...pcs, bass])] };
}
/** 'Gm9 | C9 F9 | Gm9' -> chords with start step and length; chords in a bar share it evenly, '%' repeats the bar before. */
export function parseChords(line) {
  const out = []; let prev = null;
  line.split('|').map((b) => b.trim()).filter(Boolean).forEach((bar, i) => {
    const names = bar === '%' ? prev : bar.split(/\s+/); prev = names;
    names.forEach((n, j) => out.push({ ...parseChord(n), t: i * 16 + (j * 16) / names.length, len: 16 / names.length }));
  });
  return { list: out, bars: line.split('|').filter((b) => b.trim()).length };
}

/**
 * Notes: tokens separated by spaces; bar lines | are optional, but each one is checked: what's between two must fill whole bars.
 *   C4      one sixteenth          C4:4   four sixteenths (:4/3 = triplet eighth)
 *   [C4 E4 G4]:8   a chord         .      rest one sixteenth      .:4  rest four
 *   !  accent    ,  ghost/soft    '  staccato    -  held full length (legato)
 *   ~  slide in from the last note    ^  scoop up into the note    v  fall off at the end
 */
export function parseNotes(text) {
  const ev = []; let t = 0;
  let from = 0, n = 0;
  for (const tok of (text + ' |').match(/\||[~^]?\[[^\]]*\][^\s|]*|[^\s|]+/g)) {
    if (tok === '|') { const l = Math.round((t - from) * 1000) / 1000; if (l % 16) throw new Error(`between bar lines ${n} and ${n + 1} there are ${l} steps, not 16`); if (l) n++; from = t; continue; }
    const m = /^([~^]?)(\[[^\]]*\]|\.|[A-G](?:#{1,2}|b{1,2})?-?\d)([!,'~^v-]*)(?::(\d+(?:\.\d+)?)(?:\/(\d+))?)?([!,'~^v-]*)$/.exec(tok);
    if (!m) throw new Error(`can't read "${tok}"`);
    const len = m[4] ? +m[4] / (m[5] ? +m[5] : 1) : 1;
    if (m[2] !== '.') {
      const notes = (m[2][0] === '[' ? m[2].slice(1, -1).trim().split(/\s+/) : [m[2]]).map(noteToMidi), f = m[1] + m[3] + m[6]; // slides may lead the note, other marks may stand before or after the length
      ev.push({ t, len, notes, vel: f.includes('!') ? 1 : f.includes(',') ? 0.48 : 0.78, gate: f.includes("'") ? 0.45 : f.includes('-') ? 1 : 0.9, slide: f.includes('~'), scoop: f.includes('^'), fall: f.includes('v') });
    }
    t += len;
  }
  return { ev, steps: Math.round(t * 1000) / 1000 };
}
/** Drum lanes: one character per sixteenth. x hit, X accent, o ghost, d two quick hits, t three quick hits, . rest. */
export function parseDrums(lanes) {
  const ev = []; let steps = 0;
  for (const [lane, text] of Object.entries(lanes)) {
    const s = text.replace(/[\s|]/g, '');
    if (steps && s.length !== steps) throw new Error(`lane "${lane}" has ${s.length} steps, others ${steps}`);
    steps = s.length;
    [...s].forEach((c, t) => {
      if (c === '.' || c === '-') return;
      const vel = { x: 0.8, X: 1, o: 0.36, d: 0.7, t: 0.65 }[c];
      if (!vel) throw new Error(`lane "${lane}": unknown mark "${c}"`);
      const n = c === 'd' ? 2 : c === 't' ? 3 : 1;
      for (let k = 0; k < n; k++) ev.push({ t: t + k / n, lane, vel: vel * (n > 1 ? 0.7 + (0.3 * k) / (n - 1) : 1) });
    });
  }
  return { ev, steps };
}

/** Song definition -> bars of events, plus the list of samples it needs. Throws with a readable message when something is off. */
export function compile(def, id = def.title) {
  const fail = (msg) => { throw new Error(`song ${id}: ${msg}`); };
  const pats = {}, keys = new Set(), bars = [], sections = {};
  for (const [name, p] of Object.entries(def.patterns)) {
    try { pats[name] = typeof p === 'string' ? parseNotes(p) : parseDrums(p); } catch (e) { fail(`pattern ${name}: ${e.message}`); }
    pats[name].drums = typeof p !== 'string';
    if (!pats[name].steps || pats[name].steps % 16) fail(`pattern ${name} is ${pats[name].steps} steps long, not whole bars of 16`);
  }
  for (const [name, t] of Object.entries(def.tracks)) {
    if (t.kit ? !KITS[t.kit] : !INSTRUMENTS[t.inst]) fail(`track ${name}: unknown ${t.kit ? 'kit ' + t.kit : 'instrument ' + t.inst}`);
    if (t.layer && !['base', 'heat', 'final'].includes(t.layer)) fail(`track ${name}: unknown layer ${t.layer}`);
  }
  for (const sec of def.form) {
    const ch = parseChords(sec.chords);
    const n = sec.bars || ch.bars;
    if (n % ch.bars) fail(`section ${sec.name}: ${ch.bars} bars of chords don't fit in ${n}`);
    const start = bars.length;
    sections[sec.name] ??= start;
    for (let b = 0; b < n; b++) bars.push({ section: sec.name, chords: ch.list.filter((c) => Math.floor(c.t / 16) === b % ch.bars).map((c) => ({ ...c, t: c.t % 16 })), ev: [] });
    for (const [track, list] of Object.entries(sec.play)) {
      const T = def.tracks[track];
      if (!T) fail(`section ${sec.name}: no track "${track}"`);
      let at = 0;
      const names = [list].flat();
      for (let i = 0; at < n * 16; i++) {
        const name = names[i % names.length];
        if (name === null) { at += 16; continue; }
        const p = pats[name];
        if (!p) fail(`section ${sec.name}: no pattern "${name}"`);
        if (p.drums !== !!T.kit) fail(`section ${sec.name}: pattern ${name} doesn't suit track ${track}`);
        if (at + p.steps > n * 16) fail(`section ${sec.name}, track ${track}: patterns run past the section's ${n} bars`);
        for (const e of p.ev) {
          const g = at + e.t;
          if (T.kit) { const L = KITS[T.kit][e.lane]; if (!L) fail(`pattern ${name}: kit ${T.kit} has no lane "${e.lane}"`); keys.add('drum:' + L[0]); }
          else for (const m of e.notes) {
            const I = INSTRUMENTS[T.inst], mm = m + (T.oct || 0) * 12;
            if (mm < I.lo - 4 || mm > I.hi + 4) fail(`pattern ${name}: note ${m} is out of range for ${T.inst} (${I.lo}-${I.hi})`);
            for (const d of [0, ...(T.dbl || [])]) for (const up of [0, 1]) keys.add(`inst:${T.inst}:${rootFor(T.inst, mm + d + up)}`); // up: the final lap is a semitone higher
          }
          bars[start + Math.floor(g / 16)].ev.push({ ...e, t: g % 16, track });
        }
        at += p.steps;
      }
    }
  }
  for (const b of bars) b.ev.sort((x, y) => x.t - y.t);
  const at = (name, d) => (name === undefined ? d : sections[name] ?? fail(`no section "${name}"`));
  // the Sugar Rush sparkle is made up on the spot from the chords
  for (const m of [72, 77, 82, 87, 92, 97, 98]) keys.add(`inst:chip:${rootFor('chip', m)}`);
  for (const d of ['tamb', 'crash', 'impact', 'snareFunk', 'reverse']) if (DRUMS[d]) keys.add('drum:' + d);
  return { id, def, bars, sections, loopBar: at(def.loop, 0), finalBar: at(def.final, at(def.loop, 0)), keys: [...keys], key: pitchClass(def.key) };
}

/** Where step `t` of a bar falls once swung, still in steps. sw: 0 straight .. 0.33 triplet feel; unit: 1 swings sixteenths, 2 eighths. */
export function swung(t, sw = 0, unit = 1) {
  if (!sw) return t;
  const pair = 2 * unit, base = Math.floor(t / pair) * pair, p = (t - base) / unit;
  return base + unit * (p <= 1 ? p * (1 + sw) : 1 + sw + (p - 1) * (1 - sw));
}
