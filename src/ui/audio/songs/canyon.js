// Dusty Canyon: western twang over a hard, dry beat. One baritone guitar riff sneaks around the claps, and a wood-block
// horse trots through every hole it leaves. The chorus sings the riff's shape an octave up; the gorge is dreamy and nearly empty.
const many = (n, p) => Array(n).fill(p);
const spin = ([a, b, c, d = c]) => `${a}! . . ${b}  ${c} . ${a}! .  . ${b} ${d} .  ${a} . . ${d}`; // banjo in threes
const CHASE = ['rattle', 'rattle2', 'rattle', 'rattle2', 'rattle', 'rattle2', 'rattle', null]; // the last bar stops with the band
const ROLL = [['E4', 'G4', 'B4', 'Bb4'], ['E4', 'G4', 'D5'], ['D4', 'G4', 'B4'], ['E4', 'A4', 'C#5'], ['E4', 'G4', 'B4', 'Bb4'], ['E4', 'G4', 'D5'], ['D4', 'G4', 'B4']];
const bars = (...b) => b.join(' | ');

// the riff: straight up the chord to a D that turns the harmony over (C9), and back down through a sour B-flat. Two bars that never touch the claps, and the turnaround that ends a round
const low = `.:3 E3!'  . . G3' B3'  . . D4!:2  . Bb3' G3' .  | E3!:2 . .  . . B2' D3'  . E3!:2 .  .:4`;
const turn = `.:3 G3!'  . . B3' D4'  . . E4!:2  . D4' B3' .  | C3!:2 . .  . . E3' G3'  . ~A3!:2 B3'  . F#3' D#3' .`;

export default {
  title: 'Rattlesnake Switchback', bpm: 130, swing: 0.12, key: 'E', scale: 'minor', gain: 0.76, pump: 0.18,
  echo: { steps: 3, feedback: 0.3, lp: 2600 },
  tracks: {
    drums: { kit: 'dry', gain: 0.94, eq: [[8000, -7, 0.5]] },
    crack: { kit: 'dry', gain: 1.34, tune: 0.84, eq: [[210, 6, 0.8], [1500, 2, 0.8], [6500, -7, 0.5]] }, // snare and clap, up front
    boots: { kit: 'stomp', gain: 0.7 }, // the big wooden floor under the beat
    horse: { kit: 'dry', gain: 1.7, late: 0.004 }, // clip...
    hoof: { kit: 'dry', gain: 1.9, tune: 0.74, late: 0.004 }, // ...clop
    bass: { inst: 'slap', gain: 0.69, drive: 1.8, cut: [900, 3600], late: 0.006, eq: [[90, 2], [420, 4, 0.7], [2500, -3]] },
    twang: { inst: 'twang', gain: 1.12, pan: -0.06, dbl: [12], eq: [[450, 3, 0.7], [4000, -4, 0.7]], rev: 0.06 },
    solo: { inst: 'twang', gain: 0.95, pan: 0.06, eq: [[600, 3, 0.7], [4000, -4, 0.7]], trem: { steps: 1, depth: 0.2 }, rev: 0.14, dly: 0.14 },
    scratch: { inst: 'mute', gain: 0.6, pan: -0.45, strum: 0.006 },
    whistle: { inst: 'whistle', gain: 0.95, pan: 0.12, rev: 0.3, dly: 0.2, vib: { rate: 5.5, depth: 0.007 } },
    brass: { inst: 'trumpet', gain: 0.6, lp: 6000, pan: 0.3, rev: 0.12 },
    crunch: { inst: 'crunch', gain: 0.55, pan: -0.25, dbl: [7], eq: [[350, 3, 0.8], [3500, -3]] }, // power chords: root plus fifth
    ooh: { inst: 'ooh', gain: 0.75, rev: 0.3, dly: 0.1 },
    rattle: { kit: 'dry', gain: 1, rev: 0.03, layer: 'heat' },
    banjo: { inst: 'banjo', gain: 0.52, eq: [[3500, -3, 0.7]], pan: 0.5, rev: 0.05, layer: 'heat' },
    posse: { kit: 'dry', gain: 0.75, rev: 0.08, layer: 'final' },
    sky: { inst: 'whistle', gain: 0.34, oct: 1, pan: -0.25, rev: 0.3, dly: 0.15, layer: 'final' },
  },
  patterns: {
    // ---- drums: the kick lands with the riff and the bass, the clap always has its beat to itself
    stut: { k: 'X.XX......X..x..' },
    beat: { k: 'X..x......X..x..', h: '..x...x.x.x...x.' },
    beat2: { k: 'X......x.X......', h: '..x...x.x.x.....' },
    fill: { k: 'X......x.X......', h: '..x...x.........' },
    halt: { k: 'X..X............', h: '..x.............' },
    verse: { k: 'X.....x...x.....', h: '..x.xx..x.x...x.' },
    verse2: { k: 'X.....x...x..x..', h: '..x.xx..x.......', o: '..............x.' },
    big: { k: 'X..x..x...X..x..', h: 'x.xxx.x.x.xxx.x.' },
    big2: { k: 'X..x...x.X....x.', h: 'x.xxx.x.x.xx....', o: '..............x.' },
    lonely: { k: 'X.........x.....', n: '............X...' },
    lonely2: { k: 'X.....x.........', n: '....x.......X...' },
    climb: { k: 'X..x..X..x..X..x' },
    cliff: { k: 'X............XXX' },
    // snare and clap
    stutS: { s: '....X.......X...', c: 'X.XXX.......X...' },
    beatS: { s: '....X.......X..o', c: '....X.......X...' },
    beat2S: { s: '....X..o....X...', c: '....X.......X...' },
    fillS: { s: '....X...X.xX.xXx', c: '....x...........' },
    haltS: { s: '....X...........', c: '....X...........' },
    verseS: { s: '............x...', n: '....X...........', r: '....X..o........', c: '............X...' },
    verse2S: { s: '............x..o', n: '....X...........', r: '....X..o.x......', c: '............X...' },
    bigS: { s: '....X.......X..o', c: '....X.......X...' },
    big2S: { s: '....X..o....X.oo', c: '....X.......X...' },
    climbS: { s: 'x..xx.xx..xxx.xx', c: '....x.......x...' },
    cliffS: { c: 'X............Xxx', s: '..............xx' },
    land: { C: 'X...............', im: 'X...............' }, crash: { C: 'X...............' },
    stomp: { k: 'X..X..X...X.....', cb: '..............x.' }, stomp2: { k: 'X..X..X...X..X..', cb: '........x.x.....' },
    clip: { wb: '..........X..x..' }, clop: { wb: '...........X..x.' },
    trot: { wb: '..X..x..X..x..X.' }, trot2: { wb: '...X..x..X..x..X' },
    rattle: { sh: 'x.oxx.oxx.oxx.ox', bh: '......x..x....x.', bl: '.......x..x....x' }, rattle2: { sh: 'x.oxx.oxx.oxx.ox', bh: '..x...x..x..x.x.', bl: '...x...x..x..x.x', tb: '............X...' },
    posse: { R: 'x...x...x...x...', tb: '..x...x...x...x.', c: '......X.......X.' },

    // ---- the riff: it never touches the claps
    riff: `${low}
         | .:3 G3!'  . . B3' D4'  . . E4!:2  . D4' B3' .  | A3!:2 . .  . . G3' A3'  . E3!:2v .  .:4`,
    riffEnd: `${low}
         | ${turn}`,
    start: `E3!' . E3!' E3!:3v .:2  .:2 D4!:2  . Bb3' G3' .  | E3!:2 . .  . . B2' D3'  . E3!:2 .  .:4
          | ${turn}`,
    reply: `.:16 | .:4  . . B2' D3'  . E3!:2v .  .:4 | .:16 | .:4  . . G3' B3'  . ~D4!:2 Bb3'  . G3' E3' .`,

    // ---- bass: answers the riff, and leaves the first beat of every second bar open
    bassA: `E1!:2 . .  .:4  C2!:2 . C2'  . . . .  | .:2 E1, E1!:2 . . .  E2' E1!:2 .  .:4
          | G1!:2 . .  .:4  G1!:2 . D2'  . . . .  | .:2 A1, A1!:2 . . .  A2' A1!:2 .  . . B1' D2'`,
    bassEnd: `E1!:2 . .  . E2' . .  C2!:2 . C2'  . . . .  | .:2 E1, E1!:2 . . .  E2' E1!:2 .  .:4
          | G1!:2 . .  . G2' . .  G1!:2 . D2'  . . . .  | C2!:2 . .  . C3' . .  B1!:2 . B2'  . F#2' D#2' .`,
    bassIn: `E1!' . E1' E1!:2 . . .  C2!:2 . C2'  . . . .  | .:2 E1, E1!:2 . . .  E2' E1!:2 .  .:4`,
    bassTurn: `G1!:2 . .  . G2' . .  G1!:2 . D2'  . . . .  | C2!:2 . .  . C3' . .  B1!:2 . B2'  . F#2' D#2' .`,
    bassB: `C2!:4  . . G2' .  C3:2 B2' G2:2 . C2, . | B1!:4  . . F#2' .  B2:2 A2' F#2:2 . B1, .
          | A1!:4  . . E2' .  A2:2 G2' E2:2 . A1, . | E1!:4  . . B1' .  E2:2 D2' B1:2 . D2' B1'`,
    bassB2: `C2!:4  . . G2' .  C3:2 B2' G2:2 . C2, . | B1!:4  . . F#2' .  B2:2 A2' F#2:2 . B1, .
          | F1!:4  . . C2' .  F2:2 E2' C2:2 . F1, . | B1!:3 .  . . .  .  .:8`,
    bassC: `E1!:2 . E1'  . . G1' B1'  . . C2!:2  . Bb1' G1' . | E1!:2 . E2'  . . B1' D2'  . E1!:2 .  . . E2' .`,
    bassC4: `A1!:2 . A2'  . . G1' A1'  . A1!:2 .  . . A2' .`,
    bassC3: `G1!:2 . G1'  . . A1' B1'  . . D2!:2  . B1' A1' .`,
    bassTurnC: `C2!:2 . C2'  . . G1' C2'  . B1!:2 B2'  . F#2' D#2' .`, bassStop: `B1!:2 . B1!' .:12`,
    bassD: `C2!:6 .:10 | .:6 G1:2  C2!:3 .:5 | Ab1!:6 .:10 | .:6 Eb2:2  Ab1!:3 .:5 | A1!:6 .:4  E2' . .:4 | D2!:6 .:4  A1' . .:4 | F1!' . . F1'  . . F1' .  . F1' . .  F1' . . F1' | B1!:2 .:11 B1!' B1!' B1!'`,

    // ---- colour
    crunchC: `E2!:2 . E2'  . . . .  . . C3!:3 .:3 | E2!:2 .:7 E2!:2v .:5`, crunchC4: `A2!:2 .:7 A2!:2v .:5`,
    crunchC3: `G2!:2 . G2'  . . . .  . . G2!:3 .:3`, crunchTurn: `C3!:2 .:7 B2!:2v .:5`, crunchStop: `B2!:2 . B2!' .:12`,
    stab: `.:10 [Bb4 E5]!:2v .:4`, // the surprise chord, once every four bars
    scratchB: bars(...['[G3 B3 E4]', '[A3 D4 F#4]', '[G3 C4 E4]', '[G3 B3 D4]', '[G3 B3 E4]', '[A3 D4 F#4]', '[A3 C4 E4]'].map((c) => `.:2 ${c}' .  . ${c}' . ${c}'  .:2 ${c}' .  . ${c}' . .`), `[A3 D#4 F#4]!' .:15`),
    answer: `.:11 [Bb4 E5]!' .  [Bb4 E5]' [D5 G5]:2v | .:16`, answerG: `.:11 [B4 E5]!' .  [B4 E5]' [D5 G5]:2v | .:16`,

    // ---- tunes
    call: `.:16 | .:10 B4:2  . D5' E5' .  | .:16 | .:10 F#5:2  . A5' ~B5:2v`,
    tune: `.:2 G5!:4 E5:2  . D5' E5:2  G5:3 .  | ~F#5:5 .  D5:2 .:2  B4:4 .:2  | .:2 B4:2 C5:2 E5:2  . ~G5:4 .:3  | F#5:4 D5:2  B4:5 .:5
         | .:2 G5!:4 E5:2  . D5' E5:2  B5:3 .  | ~A5:5 .  F#5:2 .:2  D5:4 .:2  | .:2 A5:2 C6:2 B5:2  . A5:2 E5:3 .:2  | ^D#5!:3 .:13`,
    sing: `E4!:2 . G4:2 . B4:2  . D5!:3  . Bb4' G4' .  | E4!:3 . . D4:2 .  . E4!:3v .:4
         | G4!:2 . B4:2 . D5:2  . E5!:3  . D5' B4' .  | A4!:3 . . G4:2 .  . A4!:3v .:4`,
    singUp: `E4!:2 . G4:2 . B4:2  . D5!:3  . Bb4' G4' . | E4!:3 . . G4:2 .  . B4!:3v .:4
         | D5!:2 . D5:2 . E5:2  . G5!:3  . E5' D5' .`, singTurn: `E5!:3 . . C5:2 .  . ~B4!:3v .:4`, singStop: `F#5!:2 . D#5!' .:12`,
    ohs: `[E4 G4 B4]:6 [G4 B4 D5]:8 .:2 | .:16 | [Eb4 G4 C5]:6 [G4 Bb4 Eb5]:8 .:2 | .:16 | [E4 G4 C5]:6 [G4 B4 E5]:8 .:2 | [F#4 B4 D5]:6 [F#4 A4 C5]:8 .:2 | [G4 C5 E5]:16- | [F#4 A4 D#5]!:3 .:13`,
    ohC: `.:16 | .:9 [G4 B4]:3 . [B4 D5]:3 | .:16 | .:16`,
    lost: `.:16 | .:3 E3!'  . . G3' B3'  . . D4!:2v  .:4 | .:16 | .:3 Eb3!'  . . G3' Bb3'  . . C4!:2v  .:4 | .:16 | .:3 F#3!'  . . A3' C4'  . . E4!:2v  .:4 | .:16 | .:16`,

    roll7: bars(...ROLL.map(spin)), rollEnd: `E4! . . G4  C5 . E4! .  . F#4 B4 .  D#4 . . B4`,
    rollB: bars(...[['E4', 'G4', 'B4'], ['D4', 'F#4', 'A4'], ['E4', 'G4', 'C5'], ['D4', 'G4', 'B4'], ['E4', 'G4', 'B4'], ['D4', 'F#4', 'A4'], ['E4', 'A4', 'C5']].map(spin), `D#4! .:15`),
  },
  form: [
    { name: 'intro', chords: 'Em7 C9 | Em7 | G6 | C9 B7', play: { drums: ['stut', 'beat2', 'beat', 'halt'], crack: ['stutS', 'beat2S', 'beatS', 'haltS'], boots: ['land', null, null, null], horse: ['clip', 'clip'], hoof: ['clop', 'clop'], twang: 'start', bass: ['bassIn', 'bassTurn'], rattle: ['rattle', 'rattle2', 'rattle', null] } },
    { name: 'A', bars: 8, chords: 'Em7 C9 | Em7 | G6 | A9 | Em7 C9 | Em7 | G6 | C9 B7', play: { drums: ['beat', 'beat2', 'beat', 'beat2', 'beat', 'beat2', 'beat', 'fill'], crack: ['beatS', 'beat2S', 'beatS', 'beat2S', 'beatS', 'beat2S', 'beatS', 'fillS'], horse: [null, 'clip'], hoof: [null, 'clop'], twang: ['riff', 'riffEnd'], bass: ['bassA', 'bassEnd'], whistle: [null, null, null, null, 'call'], brass: ['stab', null, null, null], rattle: ['rattle', 'rattle2'], banjo: ['roll7', 'rollEnd'], posse: 'posse' } },
    { name: 'B', bars: 8, chords: 'Cmaj9 | Bm7 | Am9 | Em9 | Cmaj9 | Bm7 | Fmaj7#11 | B7', play: { drums: ['verse', 'verse2', 'verse', 'verse2', 'verse', 'verse2', 'verse', 'halt'], crack: ['verseS', 'verse2S', 'verseS', 'verse2S', 'verseS', 'verse2S', 'verseS', 'haltS'], boots: ['crash', ...many(7, null)], horse: [...many(7, null), 'clip'], hoof: [...many(7, null), 'clop'], bass: ['bassB', 'bassB2'], scratch: 'scratchB', whistle: 'tune', rattle: CHASE, banjo: 'rollB', posse: [...many(7, 'posse'), null] } },
    { name: 'stomp', bars: 4, chords: 'Em7', play: { drums: ['beat', 'beat2', 'beat', 'fill'], crack: ['beatS', 'beat2S', 'beatS', 'fillS'], boots: ['stomp', 'stomp2'], horse: 'trot', hoof: 'trot2', twang: 'reply', rattle: ['rattle', 'rattle2'] } },
    { name: 'C', bars: 8, chords: 'Em7 C9 | Em7 | G6 | A9 | Em7 C9 | Em7 | G6 | C9 B7', play: { drums: ['big', 'big2', 'big', 'big2', 'big', 'big2', 'big', 'fill'], crack: ['bigS', 'big2S', 'bigS', 'big2S', 'bigS', 'big2S', 'bigS', 'fillS'], boots: ['crash', ...many(7, null)], horse: [null, 'clip'], hoof: [null, 'clop'], bass: ['bassC', 'bassC3', 'bassC4', 'bassC', 'bassC3', 'bassTurnC'], crunch: ['crunchC', 'crunchC3', 'crunchC4', 'crunchC', 'crunchC3', 'crunchTurn'], solo: ['sing', 'singUp', 'singTurn'], rattle: ['rattle', 'rattle2'], banjo: ['roll7', 'rollEnd'], posse: 'posse', sky: ['sing', 'singUp', 'singTurn'] } },
    { name: 'gorge', bars: 8, chords: 'Cmaj9 | Cmaj9 | Abmaj9 | Abmaj9 | Am9 | D13 | Fmaj9 | B7', play: { drums: ['lonely', 'lonely2', 'lonely', 'lonely2', 'lonely', 'lonely2', 'climb', 'cliff'], crack: [null, null, null, null, null, null, 'climbS', 'cliffS'], boots: ['land', ...many(7, null)], horse: [null, 'clip'], hoof: [null, 'clop'], bass: 'bassD', ooh: 'ohs', solo: 'lost', rattle: CHASE } },
    { name: 'showdown', bars: 16, chords: 'Em7 C9 | Em7 | G6 | A9 | Em7 C9 | Em7 | G6 | B7 | Em7 C9 | Em7 | G6 | A9 | Em7 C9 | Em7 | G6 | B7', play: {
      drums: ['big', 'big2', 'big', 'big2', 'big', 'big2', 'big', 'halt', 'beat', 'beat2', 'beat', 'fill', 'big', 'big2', 'big', 'halt'], crack: ['bigS', 'big2S', 'bigS', 'big2S', 'bigS', 'big2S', 'bigS', 'haltS', 'beatS', 'beat2S', 'beatS', 'fillS', 'bigS', 'big2S', 'bigS', 'haltS'],
      boots: ['land', ...many(7, null), 'stomp', 'stomp2', 'stomp', null, 'land', null, null, null], horse: [null, 'clip'], hoof: [null, 'clop'],
      bass: ['bassC', 'bassC3', 'bassC4', 'bassC', 'bassC3', 'bassStop', ...many(4, null), 'bassC', 'bassC3', 'bassStop'], crunch: ['crunchC', 'crunchC3', 'crunchC4', 'crunchC', 'crunchC3', 'crunchStop', ...many(4, null), 'crunchC', 'crunchC3', 'crunchStop'],
      twang: [...many(8, null), 'riff', ...many(4, null)], solo: ['sing', 'singUp', 'singStop', ...many(4, null), 'singUp', 'singStop'], ooh: ['ohC', 'ohC', ...many(4, null), 'ohC'], brass: ['answer', 'answerG', 'answer', null, null, ...many(4, null), 'answer', null, null],
      rattle: CHASE, banjo: ['roll7', null, 'roll7', null], posse: [...many(7, 'posse'), null], sky: ['sing', 'singUp', 'singStop', 'sing', 'singUp', 'singStop'] } },
  ],
  loop: 'A', final: 'showdown',
};
