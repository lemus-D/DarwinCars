// Coral Lagoon: a beach carnival run by the percussion. A steel pan riff that everyone claps around, and three pitched
// cheek pops that answer it ("bop-bip, bop"). The horns take over that answer in the chorus, where the beat turns into dembow.

/**
 * Comping: one rhythm laid over a row of voicings, one voicing per bar ('A3 C4 / B3 D4' changes halfway; 'x...|.x..' takes turns).
 * x X o hit, accent, ghost; n already plays the next bar's chord; a digit picks one note of the voicing (arpeggios); - holds; . rests.
 */
export const comp = (rhythm, ...bars) => bars.map((bar, i) => {
  const at = (b, s) => { const h = b.split('/'); return h[Math.floor((s * h.length) / 16)].trim().split(/\s+/); };
  return rhythm.split('|')[i % rhythm.split('|').length].replace(/\s/g, '').replace(/(.)(-*)/g, (_, c, hold, s) => {
    const len = 1 + hold.length;
    if (c === '.') return `.:${len} `;
    const v = c === 'n' ? at(bars[(i + 1) % bars.length], 0) : at(bar, s), one = c >= '0' && c <= '9';
    const mark = c === 'X' ? '!' : c === 'o' || (one && ![0, 3, 6, 8, 11, 14].includes(s)) ? ',' : ''; // arpeggios lean on 3+3+2
    return `${one ? v[c % v.length] : `[${v.join(' ')}]`}${mark}${hold || one ? '' : "'"}:${len} `;
  });
}).join('| ');

const many = (n, p) => Array(n).fill(p);
// the answer always falls on the same three steps, whoever plays it
const answer = (a, b, c) => `.:10 ${a}!' ${b}' . ${c}!:2v .`;

export default {
  title: 'Coral Carnival', bpm: 112, swing: 0.1, key: 'F', scale: 'major', gain: 0.78, pump: 0.16, echo: { steps: 3, feedback: 0.3, lp: 3000 },
  tracks: {
    drums: { kit: 'dry', gain: 0.94, eq: [[8000, -6, 0.5]] },
    crack: { kit: 'dry', gain: 1.27, tune: 0.94, eq: [[230, 5, 0.8], [1500, 2, 0.8], [6500, -6, 0.5]] }, // snare and clap, up front
    conga: { kit: 'dry', gain: 1.1, tune: 0.93, rev: 0.04 },
    pop: { kit: 'dry', gain: 1.8, tune: 0.85 }, bip: { kit: 'dry', gain: 1.6, tune: 1.27, pan: 0.2 }, // cheek pops: low, high
    toys: { kit: 'dry', gain: 0.9, rev: 0.05 },
    bass: { inst: 'finger', gain: 0.74, late: 0.006, drive: 2.6, cut: [900, 3400], eq: [[55, -2, 0.8], [450, 7, 0.6]] },
    pan: { inst: 'steelpan', gain: 0.8, pan: -0.05, rev: 0.1, dly: 0.06 },
    gtr: { inst: 'mute', gain: 0.6, pan: -0.4, strum: 0.006 },
    mar: { inst: 'marimba', gain: 0.6, pan: 0.38, rev: 0.06 },
    mel: { inst: 'melodica', gain: 0.85, pan: 0.05, rev: 0.1, dly: 0.2 },
    horns: { inst: 'brass', gain: 0.66, pan: 0.12, rev: 0.08 },
    ooh: { inst: 'ooh', gain: 1, rev: 0.25, dly: 0.1 },
    timb: { kit: 'dry', gain: 0.95, rev: 0.06, layer: 'heat' },
    arp: { inst: 'marimba', gain: 0.52, pan: -0.45, rev: 0.08, dly: 0.08, layer: 'heat' },
    party: { kit: 'dry', gain: 0.75, rev: 0.08, layer: 'final' },
    whis: { inst: 'whistle', gain: 0.6, pan: 0.45, rev: 0.15, dly: 0.1, layer: 'final' },
  },
  patterns: {
    // ---- drums: kicks answer the bass; the claps have their beats to themselves
    stut: { k: 'X..X.X....x.....', h: '..............x.' },
    beat: { k: 'X.x....x..x.....', h: '..x...x.x.....x.' },
    beat2: { k: 'X..x...x........', h: '..x...x.x.....xx' },
    lazy: { k: 'X.........x.....', h: '..x..xx...x...x.' }, lazy2: { k: 'X..x......x.....', h: '..x..xx...x.....', o: '..............x.' },
    dem: { k: 'X...x...X...x...', h: 'x.x.x.x.x.x.x.xx' }, dem2: { k: 'X...x...X..xx...', h: 'x.x.x.x.x.x.x...', o: '..............x.' },
    gap: { k: 'X..x............', h: '..x...x.........' }, halt: { k: 'X....X..........' },
    dream: { k: 'X....x....x.....', n: '....x.......x...' }, climb: { k: 'X...X...X.X.X.XX' },
    // snare and clap
    clap: { s: '....X.......X...', c: '....X.......X...' }, clap2: { s: '....X.......X..o', c: '....X.......X.x.' },
    clap1: { s: '....X...........', c: '....X...........' }, // the rest of the bar belongs to the pops
    rim: { r: '....X...........', n: '....X...........', s: '............x...', c: '............X...' },
    push: { s: '...X..X....X..X.', c: '......X.......X.' }, push2: { s: '...X..Xo...X.oxx', c: '......X.......x.' },
    roll: { s: '...X..X.X.xXx.XX', c: '......X.........' }, climbS: { s: 'x..xx.xxx.xxxxxX', c: '....x.......x...' }, haltS: { s: 'x....x..........', c: 'X....X..........' },
    // ---- hand percussion and toys
    cong: { cl: '..x......x......', ch: '......xx......x.', cs: '...o........o...' }, cong2: { cl: '..x......x......', ch: '......xx........', cs: '...o............' },
    tumb: { cs: '....x.......x...', ch: '......x.......xx', cl: '..o....o..x.....' },
    solo: { cs: 'x..x....x.....x.', ch: '..x..xx...x.x...', cl: '.......x...x.x..' }, solo2: { cs: 'x..x..x.........', ch: '..x..x..xx.x....', cl: '....x..x..x..xxx' },
    pop0: { mp: '...x............' }, pop1: { mp: '..........X..X..' }, pop2: { mp: '..........X..X.X' }, popS: { mp: 'X..x....X.X..X..' },
    bip1: { mp: '...........X....' }, bip2: { mp: '...........X..X.' }, bipS: { mp: '.....X.....X..X.' },
    boom: { C: 'X...............', im: 'X...............' }, crash: { C: 'x...............' }, zip: { gu: '........x.......' }, bell: { cb: 'x..x..x...x..x..' },
    timbA: { sh: 'x.oxx.oxx.oxx.ox', ti: '.........o....oo' }, timbB: { sh: 'x.oxx.oxx.oxx.ox', ti: '..o......x.xxoX.', cb: 'x.....x...x.....' },
    party: { R: 'x...x...x...x...', tb: '..x...x...x...x.', c: '..........xx.x..' },

    // ---- the riff: two quick notes, then a jump right after the clap
    riff: `A4!' C5' .:3 D5!:2 .  C5' . . E5!'  . . D5' C5'  | A4!' C5' .:3 D5!:2v .  .:8
         | A4!' C5' .:3 D5!:2 .  C5' . . F5!'  . . D5' C5'  | Bb4!' C5' .:3 G5!:2v .  .:8`,
    wink: `.:16 | A4!' C5' .:3 D5!:2v .  .:8 | .:16 | Bb4!' C5' .:3 G5!:2v .  .:8`, // only the first three notes, in the drum break

    // ---- bass: skips the first beat, then bounces; silent while the pops answer
    bassA: `.:2 F1!:2  . . . C2'  . . F1!:2  . . F2' .  | D2!:3 .  . . D3' D2'  .:6  C2' A1'
          | .:2 Bb1!:2  . . . F2'  . . Bb1!:2  . . Bb2' .  | C2!:3 .  . . C3' C2'  .:6  G1' E1'`,
    bassIn: `F1!:2 . F1'  . F1!:2 .  . . F1!:2  . . F2' .  | D2!:3 .  . . D3' D2'  .:6  C2' A1'`,
    bassIn2: `.:2 Bb1!:2  . . . F2'  . . Bb1!:2  . . Bb2' .  | C2!:2 . .  . C2!' . .  .:8`,
    bassB: `Bb1!:5 .  F2:2  . . Bb2' .  F2' . D2:2 | A1!:5 .  E2:2  . . A2' .  G2' . E2:2 | G1!:5 .  D2:2  . . G2' .  F2' . D2:2 | C2!:5 .  G2:2  . . Bb2' .  G2' . F2:2`,
    bassB2: `Bb1!:5 .  F2:2  . . Bb2' .  F2' . D2:2 | A1!:5 .  E2:2  D2!:3 .  A2' . F#2:2 | G1!:5 .  D2:2  . . G2' .  F2' . D2:2 | C2!:2 . .  . C2!' . .  .:8`,
    bassC: `F1!:3 F2'  . . F2' .  F1!:2 . C2'  . . D2' . | A1!:3 A2'  . . A2' .  A1!:2 .  .:3 A1' . | Bb1!:3 Bb2'  . . Bb2' .  Bb1!:2 . F2'  . . G2' . | C2!:3 C3'  . . C3' .  C2!:2 .  .:3 E1' .`,
    bassC2: `F1!:3 F2'  . . F2' .  F1!:2 . C2'  . . D2' . | A1!:3 A2'  . . A2' .  D2!:2 . D3'  . . F#2' . | G1!:3 G2'  . . G2' .  G1!:2 . D2'  . . F2' .`,
    turn: `C2!:3 C3'  . . C3' .  C2!:2 .  G2'  . . E2' .`, stop: `C2!:2 . .  . C2!' . .  .:8`,
    bassD: `Db2!:3 .  . Db2:2 .  .:4  . . Ab1' . | Db2!:3 .  . Db2:2 .  .:8 | C2!:3 .  . C2:2 .  .:4  . . G1' . | F1!:3 .  . F2:2 .  .:8
          | Bb1!:3 .  . Bb1:2 .  .:4  . . F2' . | Eb2!:3 .  . Eb2:2 .  .:8 | G1!' . G1' .  G1' . G1' .  G1' . G1' G1'  G1' . G1' G1' | C2!:2 . .  . C2!' . .  .:8`,

    // ---- chords, only a few at a time
    chop: comp('.........x...x..|.........x......', 'A3 C4 E4 G4', 'A3 C4 E4 F4', 'A3 C4 D4 F4', 'Bb3 D4 F4 G4'),
    marB: comp('0.2.1..32.1..2..', 'F4 A4 C5 D5', 'E4 G4 A4 C5', 'F4 A4 Bb4 D5', 'F4 G4 Bb4 D5'),
    marB2: comp('0.2.1..32.1..2..', 'F4 A4 C5 D5', 'E4 G4 A4 C5 / Eb4 F#4 A4 C5', 'F4 A4 Bb4 D5') + '| [E4 Bb4 D5]:2 .:14',
    chopC: comp('..x....x..x..x..', 'A3 C4 E4', 'G3 C4 E4', 'A3 D4 F4', 'Bb3 D4 G4'), chopC2: comp('..x....x..x..x..', 'A3 C4 E4', 'G3 C4 E4 / F#3 C4 Eb4', 'Bb3 D4 F4'),
    hornC: `.:16 | ${answer('[C4 E4 A4]', '[E4 G4 C5]', '[G4 A4 E5]')} | .:16 | ${answer('[D4 G4 Bb4]', '[F4 Bb4 D5]', '[G4 D5 F5]')}`,
    hornC2: `.:16 | .:16 | [F4 Bb4 D5]:12- .:4`, hornT: `[E4 Bb4 D5]!:3 .  . [G4 Bb4 E5]!:2v .  .:2 [E4 Bb4 D5]!' [E4 Bb4 D5]'  . [G4 Bb4 E5]!:2v .`, hornS: `[E4 Bb4 D5]!:2 . .  . [G4 Bb4 E5]!' . .  .:8`,
    hornIn: `[A4 C5 G5]!:2 . [A4 C5 G5]'  . [A4 C5 G5]!:3v  .:8`, hornIn2: `.:16 | [Bb4 D5 G5]!:2 . .  . [Bb4 D5 G5]!' . .  .:8`,
    oohD: `[Ab4 C5 Eb5]:3 .  . [F4 Ab4 C5]:6v .:5 | .:16 | [G4 Bb4 D5]:3 .  . [G4 C5 Eb5]:6v .:5 | [A4 C5 Eb5]:3 .  . [A4 D5 F5]:6v .:5
         | [Ab4 Db5 F5]:3 .  . [F4 Ab4 C5]:6v .:5 | [G4 C5 F5]:3 .  . [G4 Bb4 Db5]:6v .:5 | [F4 A4 D5]:7 . [G4 Bb4 D5]:7 . | [G4 C5 F5]!:2 .:14`,
    oohC: `.:16 | .:8  [C5 E5]:3 . [E5 G5]:3 . | .:16 | .:8  [Bb4 D5]:3 . [D5 F5]:3 .`,

    // ---- tunes
    verse: `F5!:3 D5:3 C5:2-  D5:5 .:3 | .:2 C5:2 E5:2 G5:2-  E5:5 .:3 | F5!:3 D5:3 C5:2-  A5:5 .:3 | G5:3 F5:3 D5:2-  C5:5 .:3
          | F5!:3 D5:3 C5:2-  D5:3 .  F5:2 D5:2 | E5:3 G5:3 .:2  F#5:3 A5:3 .:2 | ^Bb5!:5 . A5:2  G5:3 F5:3 D5:2 | E5:3 .:13`,
    lead: `C6!' C6' .:3 A5!:2 .  G5' . . A5:2 . F5:2 | E5!:3 .  . G5!:2v .  .:8 | D6!' D6' .:3 C6!:2 .  A5' . . C6:2 . A5:2 | G5!:3 .  . Bb5!:2v .  .:8`,
    lead2: `C6!' C6' .:3 A5!:2 .  G5' . . A5:2 . F5:2 | E5!:3 .  . G5!:2 .  F#5' . . A5:2 . C6:2 | D6!' D6' .:3 F6!:2 .  D6' . . C6:2 . A5:2`,
    leadT: `Bb5!:3 .  . G5!:2v .  .:8`, leadS: `Bb5!:2 . .  . E5!' . .  .:8`,
    drip: `.:8  . . Eb5' C5'  . Ab4' . . | .:2 C5' Eb5'  . Ab5!:2 .  G5' . . Eb5'  . . C5' . | .:8  . . D5' Bb4'  . G4' . . | .:8  . . F5' Eb5'  . C5' . .
         | .:8  . . F5' Db5'  . Ab4' . . | .:8  . . G5' F5'  . Db5' . . | .:16 | .:16`,
    whistle: `.:16 | .:10 A5' A5'  . C6:2v .`,
    arpA: comp('0..2..1..3..2.1.', 'C5 E5 G5 A5', 'C5 E5 F5 A5', 'C5 D5 F5 A5', 'Bb4 D5 F5 G5'), arpC: comp('0..2..1..3..2.1.', 'C5 F5 G5 A5', 'C5 E5 G5 A5', 'C5 D5 F5 A5', 'Bb4 D5 F5 G5'),
    arpB: comp('0..2..1..3..2.1.', 'C5 D5 F5 A5', 'C5 E5 G5 A5', 'Bb4 D5 F5 A5', 'Bb4 D5 F5 G5'), arp7: comp('0..2..1..3..2.1.', 'C5 F5 G5 A5', 'C5 E5 G5 A5 / C5 D5 F#5 A5', 'Bb4 D5 F5 A5'), arpB7: comp('0..2..1..3..2.1.', 'C5 D5 F5 A5', 'C5 E5 G5 A5 / C5 D5 F#5 A5', 'Bb4 D5 F5 A5'),
  },
  form: [
    { name: 'intro', chords: 'Fmaj9 | Dm9 | Bbmaj9 | C9sus4', play: { drums: ['stut', 'beat2', 'beat', 'halt'], crack: ['clap', 'clap', 'clap', 'haltS'], conga: ['cong', 'cong2', 'cong', null], pop: ['pop0', 'pop1', 'pop0', 'pop2'], bip: [null, 'bip1', null, 'bip2'], toys: ['boom', null, 'zip', null], horns: ['hornIn', null, 'hornIn2'], pan: 'riff', bass: ['bassIn', 'bassIn2'], timb: ['timbA', 'timbB', 'timbA', null] } },
    { name: 'A', bars: 8, chords: 'Fmaj9 | Dm9 | Bbmaj9 | C9sus4', play: { drums: ['beat', 'beat2', 'beat', 'beat2', 'beat', 'beat2', 'beat', 'gap'], crack: ['clap', 'clap', 'clap', 'clap2', 'clap', 'clap', 'clap', 'clap1'], conga: ['cong', 'cong2'], pop: ['pop0', 'pop1', 'pop0', 'pop2'], bip: [null, 'bip1', null, 'bip2'], toys: [null, null, 'zip', null], pan: 'riff', bass: 'bassA', gtr: [...many(4, null), 'chop'], timb: ['timbA', 'timbB'], arp: 'arpA', party: 'party', whis: 'whistle' } },
    { name: 'B', bars: 8, chords: 'Bbmaj9 | Am7 | Gm9 | C9sus4 | Bbmaj9 | Am7 D7b9 | Gm9 | C9', play: { drums: ['lazy', 'lazy2', 'lazy', 'lazy2', 'lazy', 'lazy2', 'lazy', 'halt'], crack: [...many(7, 'rim'), 'haltS'], conga: [...many(7, 'tumb'), null], pop: [...many(7, null), 'pop2'], bip: [...many(7, null), 'bip2'], toys: ['crash', ...many(7, null)], bass: ['bassB', 'bassB2'], mar: ['marB', 'marB2'], mel: 'verse', timb: [...['timbA', 'timbB', 'timbA', 'timbB', 'timbA', 'timbB', 'timbA'], null], arp: ['arpB', 'arpB7', null], party: [...many(7, 'party'), null] } },
    { name: 'break', bars: 4, chords: 'Dm9 | Dm9 | Dm9 | C9sus4', play: { drums: ['beat', 'beat2'], crack: ['clap', 'clap', 'clap', 'roll'], conga: ['solo', 'solo2'], pop: 'popS', bip: 'bipS', toys: ['bell', 'zip', 'bell', null], pan: 'wink', timb: ['timbA', 'timbB'], party: 'party' } },
    { name: 'chorus', bars: 8, chords: 'Fmaj9 | Am7 | Bbmaj9 | C9sus4 | Fmaj9 | Am7 D7b9 | Gm9 | C9', play: { drums: ['dem', 'dem2'], crack: ['push', 'push2', 'push', 'push2', 'push', 'push2', 'push', 'roll'], conga: 'tumb', toys: ['crash', ...many(7, null)], bass: ['bassC', 'bassC2', 'turn'], gtr: ['chopC', 'chopC2', null], horns: ['hornC', 'hornC2', 'hornT'], pan: ['lead', 'lead2', 'leadT'], timb: ['timbA', 'timbB'], arp: ['arpC', 'arp7', null], party: 'party', whis: [null, null, null, null, 'whistle', null, null] } },
    { name: 'tide', chords: 'Dbmaj9 | Dbmaj9 | Cm9 | F9 | Bbm9 | Eb9 | Gm9 | C9sus4', play: { drums: [...many(6, 'dream'), 'climb', 'halt'], crack: [...many(6, null), 'climbS', 'haltS'], conga: [...many(6, 'cong2'), null, null], pop: ['pop0', 'pop0', 'pop0', 'pop0', 'pop0', 'pop0', null, 'pop2'], bip: [...many(7, null), 'bip2'], toys: ['boom', ...many(7, null)], bass: 'bassD', ooh: 'oohD', mar: 'drip', timb: ['timbA', 'timbA', 'timbA', 'timbA', 'timbA', 'timbA', 'timbB', null] } },
    { name: 'carnival', bars: 16, chords: 'Fmaj9 | Am7 | Bbmaj9 | C9sus4 | Fmaj9 | Am7 D7b9 | Gm9 | C9 | Fmaj9 | Dm9 | Bbmaj9 | C9sus4 | Fmaj9 | Am7 D7b9 | Gm9 | C9', play: {
      drums: ['dem', 'dem2', 'dem', 'dem2', 'dem', 'dem2', 'dem', 'halt', 'beat', 'beat2', 'beat', 'beat2', 'dem', 'dem2', 'dem', 'halt'], crack: ['push', 'push2', 'push', 'push2', 'push', 'push2', 'push', 'haltS', 'clap', 'clap', 'clap', 'roll', 'push', 'push2', 'push', 'haltS'],
      conga: [...many(7, 'tumb'), null, 'cong', 'cong2', 'cong', 'cong2', 'tumb', 'tumb', 'tumb', null], pop: [...many(7, null), 'pop2', 'pop0', 'pop1', 'pop0', 'pop2', null, null, null, 'pop2'], bip: [...many(7, null), 'bip2', null, 'bip1', null, 'bip2', null, null, null, 'bip2'], toys: ['boom', ...many(7, null), null, null, 'zip', null, 'boom', null, null, null],
      bass: ['bassC', 'bassC2', 'stop', ...many(4, null), 'bassC2', 'stop'], gtr: ['chopC', 'chopC2', null, ...many(4, null), 'chopC2', null], horns: ['hornC', 'hornC2', 'hornS', ...many(4, null), 'hornC2', 'hornS'], ooh: ['oohC', ...many(12, null)],
      pan: ['lead', 'lead2', 'leadS', 'riff', 'lead2', 'leadS'], timb: ['timbA', 'timbB', 'timbA', 'timbB', 'timbA', 'timbB', 'timbA', null], arp: ['arpC', 'arp7', null, 'arpA', 'arp7', null], party: [...many(7, 'party'), null], whis: ['whistle', 'whistle', 'whistle', null, null] } },
  ],
  loop: 'A', final: 'carnival',
};
