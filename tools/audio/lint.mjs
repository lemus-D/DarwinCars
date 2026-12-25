// Reads a song on paper: does it compile, do the notes fit the chords, how busy and varied is it?
import { compile } from '../../src/ui/audio/score.js';
const N = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'], nm = (m) => N[m % 12] + (Math.floor(m / 12) - 1);

export function lint(def, id) {
  const s = compile(def, id), out = [`== ${id} "${def.title}" ${def.bpm} bpm, key ${def.key}, ${s.bars.length} bars, ${((s.bars.length * 240) / def.bpm).toFixed(0)} s; loop from bar ${s.loopBar}, final lap from ${s.finalBar}; ${s.keys.length} samples`];
  const stat = {}, clash = [];
  s.bars.forEach((b, bi) => {
    const chordAt = (t) => [...b.chords].reverse().find((c) => c.t <= t + 0.01) || b.chords[0];
    for (const e of b.ev) {
      const T = def.tracks[e.track], st = (stat[e.track] ||= { n: 0, inChord: 0, long: 0, lo: 999, hi: 0, bars: new Set() });
      st.n++; st.bars.add(bi);
      if (T.kit) continue;
      const c = chordAt(e.t);
      for (const m0 of e.notes) {
        const m = m0 + (T.oct || 0) * 12; st.lo = Math.min(st.lo, m); st.hi = Math.max(st.hi, m);
        // a long or accented note has to belong to the chord sounding under it
        if (e.len >= 2 || e.t % 4 === 0) { st.long++; if (c.pcs.includes(m % 12)) st.inChord++; else { const half = c.pcs.some((p) => (m - p + 144) % 12 === 1); clash.push(`${half ? '!!' : '  '} bar ${bi} (${b.section}) step ${e.t} ${e.track}: ${nm(m)} (len ${e.len.toFixed(1)}) over ${c.name}`); } }
      }
      // two tracks a semitone apart on a held note
      for (const o of b.ev) if (o !== e && !def.tracks[o.track].kit && o.track > e.track && o.t < e.t + e.len && e.t < o.t + o.len && Math.min(e.t + e.len, o.t + o.len) - Math.max(e.t, o.t) >= 2) for (const x of e.notes) for (const y of o.notes) { const X = x + (T.oct || 0) * 12, Y = y + (def.tracks[o.track].oct || 0) * 12, d = Math.abs(X - Y); if (d === 1 || (d === 13 && Math.min(X, Y) >= 48)) clash.push(`!! bar ${bi} (${b.section}) step ${e.t}: ${e.track} ${nm(X)} rubs against ${o.track} ${nm(Y)}`); }
    }
  });
  for (const [t, x] of Object.entries(stat)) out.push(`  ${t.padEnd(10)} ${String(x.n).padStart(5)} hits in ${x.bars.size} bars${def.tracks[t].kit ? '' : `, ${nm(x.lo)}..${nm(x.hi)}, ${Math.round((100 * x.inChord) / Math.max(1, x.long))}% of strong notes in the chord`}`);
  const unused = [...Object.keys(def.tracks).filter((t) => !stat[t]).map((t) => 'track ' + t), ...Object.keys(def.patterns).filter((p) => !def.form.some((f) => Object.values(f.play).flat().includes(p))).map((p) => 'pattern ' + p)];
  if (unused.length) out.push('  unused: ' + unused.join(', '));
  const seen = [...new Set(clash)]; out.push(`  ${seen.length} notes outside their chord (!! = a semitone rub, listen to those):`, ...seen.slice(0, 40).map((c) => '   ' + c));
  return out.join('\n');
}
