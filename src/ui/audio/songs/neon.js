// Neon City: minimal electro-funk after dark. A bone-dry beat and a hollow little key riff that never once lands on a beat: it
// tumbles down a maj9 chord in the cracks between kick and clap. Every second bar it stops short and the synth bass talks back.
// The riff's first three notes are also the start of the tune in the chorus and the drop. Rimshots echo off the buildings in the gaps.
const bars = (...b) => b.join(' | ');
const many = (n, p) => Array(n).fill(p);
const comp = (c, d = c) => `${c}!:2 .:8 ${d}' .:5`; // chords in the gaps of the tune
const push = (c, d = c) => `${c}!:3 .:3 ${c}:4 .:4 ${d}' .`; // the wide version for the drop
const chank = (a, b) => `. . ${b}' .  ${a}, . ${b}!' .  . ${b}' . ${a},  . . [${a} ${b}]' .`; // scratch guitar, mostly air
// tumbling down in the cracks: all the way and one step back up, or cut short on a longer note (then the bass has the floor)
const riffL = (a, b, c, d) => `. ${a}!' . ${b}'  . . ${c}!' .  . ${d}' . ${c}'  .:4`;
const riffS = (a, b, c) => `. ${a}!' . ${b}'  . . ${c}!:2  .:8`;

export default {
  title: 'Afterglow Boulevard', bpm: 118, swing: 0.1, key: 'A', scale: 'minor', gain: 0.7, pump: 0.32, pumpSteps: 2,
  echo: { steps: 3, feedback: 0.3, lp: 3200 },
  tracks: {
    drums: { kit: 'dry', gain: 1.04, tune: 0.95, eq: [[10000, -7, 0.5]] },
    perc: { kit: 'dry', gain: 1.25, dly: 0.3, rev: 0.05 },
    room: { kit: 'house', gain: 0.6, rev: 0.12 }, // crashes and transitions only
    bass: { inst: 'moog', gain: 1, drive: 1.7, cut: [900, 5200], hp: 50, eq: [[60, -2, 0.8], [420, 5, 0.7]], late: 0.004 },
    riff: { inst: 'blip', gain: 0.74, drive: 1.8, lp: 5200, eq: [[1500, 2, 0.8], [3500, -4, 0.8]], dbl: [-12], pan: 0.1, dly: 0.05, hum: 0.001 },
    keys: { inst: 'epiano', gain: 0.62, pan: -0.25, hp: 180, rev: 0.06, chorus: 0.5 },
    ooh: { inst: 'ooh', gain: 0.75, rev: 0.16, dly: 0.12, late: -0.015 },
    lead: { inst: 'saw', gain: 0.84, atk: 0.012, hp: 250, rev: 0.06, dly: 0.12, eq: [[1500, 2]] },
    chop: { inst: 'supersaw', gain: 0.54, hp: 170, flt: { f: 420, env: 4600, dec: 0.1, q: 2 }, rev: 0.06 },
    sub: { inst: 'sub', gain: 1.1, hp: 65, eq: [[130, 6, 0.7]] }, // long notes under the break
    gtr: { inst: 'mute', gain: 0.55, pan: 0.5, hp: 300, layer: 'heat' },
    conga: { kit: 'dry', gain: 0.7, rev: 0.04, layer: 'heat' },
    top: { inst: 'square', gain: 0.28, pan: -0.3, oct: 1, hp: 600, rev: 0.12, dly: 0.16, layer: 'final' },
    ride: { kit: 'dry', gain: 0.7, layer: 'final' },
  },
  patterns: {
    // ---- drums: the second kick stumbles in right behind the clap, and fills the one crack the riff leaves open
    knock: { k: 'X....x....x.....|X.......X..x....', s: '....X..o....X...|....X....o..X...', h: 'x.x.x.xox.x.x.x.|x.x.x.x.x.xox.o.' },
    knock2: { k: 'X....x....x.....|X.......X..x...x', s: '....X..o....X...|....X....o..X.oX', h: 'x.x.x.xox.x.x.x.|x.x.x.x.x.x.....' },
    stop: { k: 'X....x....x.....|X.......X.x.....', s: '....X..o....X...|....X.....X.....', h: 'x.x.x.xox.x.x.x.|x.x.x.x.........' }, // one beat of nothing: only the singers and an echo
    first: { k: 'XxX.......x.....|X.......X..x....', s: '....X..o....X...|....X....o..X...', c: '....X.......X...|....X.......X...', h: '........x.x.x.x.|x.x.x.x.x.xox.o.' },
    clapOnly: { c: '....X.......X...|....X.......X...', k: '................|..........X..XX.' },
    bounce: { k: 'X.....x...x.....|X.....x...x..x..', s: '....X.......X...|....X..o....X...', c: '....X.......X...|....X.......X...', h: 'xxoxxxoxxxoxxxo.|xxoxxxoxxxoxxxo.', o: '..............x.|..............x.' },
    bounceEnd: { k: 'X.....x...x.....|X.....X.........', s: '....X.......X...|....X..X...X.X.d', c: '....X.......X...|....X...........', h: 'xxoxxxoxxxoxxxo.|xxoxx...........', o: '..............x.|................' },
    half: { k: 'X..x......x.....|X..x...x........', c: '........X.......|........X.......', h: '..x...x...x...x.|..x...x...x.x.x.' },
    halfEnd: { k: 'X..x......x.....|X...X.X.X.......', s: '................|....x.x.X.......', c: '........X.......|........X.......', h: '..x...x...x...x.|................' },
    floor: { k: 'X...X...X..xX...|X...X..xX...X...', s: '....X.......X...|....X....o..X...', c: '....X.......X...|....X.......X...', o: '..X...X...X...X.|..X...X...X...X.', h: 'xo.ox..xxo.ox..x|xo.ox..xxo.ox..x' },
    floorEnd: { k: 'X...X...X..xX...|X..xX...X.......', s: '....X.......X...|....X...x..X.XXX', c: '....X.......X...|....X...x.......', o: '..X...X...X...X.|..X...X.........', h: 'xo.ox..xxo.ox..x|xo.ox...........' },
    street: { k: 'X..x..x....x..x.|X..x...x..x.....', s: '....X.......X..o|....X..o.o..X...', c: '....X.......X...|....X.......X...', h: 'x.xox.x.x.xox.x.|x.xox.x.x.x.....' },
    streetEnd: { k: 'X..x..x....x..x.|X..x..X.........', s: '....X.......X..o|....X....X..X.dX', c: '....X.......X...|....X.......X...', h: 'x.xox.x.x.xox.x.|x.xox...........' },
    // rimshots with an echo, and a clave to answer
    rims: { r: '.............xX.|................', cv: '................|..............X.' },
    rimBlock: { wb: '..........X..x..|..........X.....', r: '................|.............xX.' },
    sparse: { r: 'x..x..x...x..x..|x..x..x......xX.', cv: '............X...|................', n: '....x.......x...|....x.......x...' },
    shaker: { sh: 'xoXoxoXoxoXoxoXo|xoXoxoXoxoXoxoXo', wb: '......X..x......|......X..x......' },
    hit: { C: 'X...............', im: 'X...............' }, crash: { C: 'X...............' }, sweep: { rv: '........x.......' },
    congas: { ch: '..x...x....x..x.|..x...xx...x....', cl: '.......xx.......|.........x....xx', cs: '....x.......x...|....x.......x...' },
    ride: { tb: 'x.X.x.X.x.X.x.X.', cb: 'x..x..x.....x...' }, rideC: { C: 'X...............', tb: 'x.X.x.X.x.X.x.X.', cb: 'x..x..x.....x...' },

    // ---- bass: bounces under the riff, then takes over the second half of every other bar
    bassA: `A1!:2 .:5 A1,  A2' . A1' .  . . G1' G#1,   | .:8  A1!:2 . E2'  . G2' A2' .
          | F1!:2 .:5 F1,  F2' . F1' .  . . C2' D#2,   | .:8  E1!:2 . G#1'  . B1' D2' .`,
    bassA2: `A1!:2 .:5 A1,  A2' . A1' .  . . G1' G#1,   | .:8  A1!:2 . E2'  G2' . A2' C3'
          | F1!:2 .:5 F1,  F2' . F1' .  . . C2' D#2,   | .:8  E1!:2 . G#1'  . B1' E2' G1,`,
    bassStop: `A1!:2 .:5 A1,  A2' . A1' .  . . G1' G#1,   | .:8  A1!:2 . E2'  . G2' A2' .
          | F1!:2 .:5 F1,  F2' . F1' .  . . C2' D#2,   | .:8  E1!:2 E1!' .  .:4`,
    bassIn: `A1!:2 .:14 | .:16 | F1!:2 .:5 F1,  F2' . F1' .  . . C2' D#2,   | .:8  E1!:2 . G#1'  . B1' D2' .`,
    bassIn2: `.:16 | .:12  E1' G1' . G#1' | F1!:2 .:5 F1,  F2' . F1' .  . . C2' D#2,   | .:8  E1!:2 . G#1'  . B1' D2' .`,
    bassB: `D2!:2 . .  D3' . . D2,  . . A1' C2'  . . D2' F#2,   | G2!:2 . .  G1' . . G2,  . . D2' F2'  . . B1' .
          | C2!:2 . .  C3' . . C2,  . . G1' B1'  . . C2' E2,   | F2!:2 . .  F1' . . F2,  . . C2' E2'  . . C2' C#2,
          | D2!:2 . .  D3' . . D2,  . . A1' C2'  . . D2' F#2,   | G2!:2 . .  G1' . . G2,  . . D2' F2'  . . B1' .
          | Ab1!:2 . .  Ab2' . . Ab1,  . . Eb2' G2'  . . Eb2' F2,   | E2!:2 . .  E1' . . .  .:8`,
    bassD: `F1!:2 . .  F2' . F1' F2'  . . F1:2  . . C2' F2,   | G1!:2 . .  G2' . G1' G2'  . . G1:2  . . G1' G#1,
          | A1!:2 . .  A2' . A1' A2'  . . A1:2  . . E2' A2,   | C2!:2 . .  C3' . G1' C2'  . . C2:2  G2' E2' . F#1,`,
    bassD2: `F1!:2 . .  F2' . F1' F2'  . . F1:2  . . C2' F2,   | G1!:2 . .  G2' . G1' G2'  . . G1:2  . . D2' G2,
          | Ab1!:2 . .  Ab2' . Ab1' Ab2'  . . Ab1:2  . . Eb2' Ab2,   | E1!:2 . .  E2' . E1' E2'  E1' .:7`,
    bassSolo: `A1!:2 . A2'  . . G2' A2'  . . E2' G2'  . . C2' C#2'   | D2' . . A1!'  . . E2, A2'  . . C3' A2'  . G2' . E2'
          | A1!:2 . A2'  . . G2' A2'  . . E2' G2'  . . D#2' D2,   | . . . E1!'  . . E2' .  .:8`,
    subBreak: `Bb1!:10 .:6 | A1:10 .:6 | Ab1:10 .:6 | G1:10 .:3 A1:3 | Bb1!:10 .:6 | A1:10 .:6 | F1:10 .:6 | E1!:3 . E1' . E1' .  E1!' .:7`,

    // ---- the riff
    riffA: bars(riffL('C5', 'B4', 'G4', 'E4'), riffS('C5', 'B4', 'A4'), riffL('C5', 'B4', 'G4', 'E4'), riffS('D5', 'B4', 'G#4')),
    riffGo: bars(`C5!' C5' C5' .  . . G4!' .  . E4' . G4'  .:4`, riffS('C5', 'B4', 'A4'), riffL('C5', 'B4', 'G4', 'E4'), riffS('D5', 'B4', 'G#4')),
    riffA2: bars(riffL('C5', 'B4', 'G4', 'E4'), riffS('C5', 'B4', 'A4'), riffL('C5', 'B4', 'G4', 'E4'), riffL('D5', 'B4', 'G#4', 'E4')),
    riffD: bars(riffL('C5', 'B4', 'G4', 'E4'), riffS('D5', 'B4', 'A4'), riffL('C5', 'B4', 'G4', 'E4'), riffS('D5', 'A4', 'G4')),
    riffD2: bars(riffL('C5', 'B4', 'G4', 'E4'), riffS('D5', 'B4', 'A4'), riffL('C5', 'Bb4', 'G4', 'Eb4'), `. D5!' . B4'  . . E4!:2  .:8`),

    riffTag: `.:16 | .:16 | A3!:2 . A4'  . . G4' A4'  . . E4' G4'  . . D#4' D4,   | . . . E4!'  . . E4' .  .:8`, // shadows the bass

    // ---- chords
    keysB: bars(comp('[F3 C4 E4 A4]'), comp('[F3 B3 E4 A4]'), comp('[E3 B3 D4 G4]'), comp('[E3 A3 C4 G4]'), comp('[F3 C4 E4 A4]'), comp('[F3 B3 E4 A4]'), comp('[G3 C4 Eb4 Bb4]'), `[G#3 D4 G4 B4]!:2 .:14`),
    keysBreak: `[A3 C4 D4 F4]:12 .:4 | [G3 C4 E4]:12 .:4 | [G3 Bb3 C4 Eb4]:12 .:4 | [F3 A3 C4 D4]:12 .:4
          | [A3 C4 D4 F4]:12 .:4 | [G3 C4 E4]:12 .:4 | [G3 A3 C4 E4]:12 .:4 | [G#3 B3 E4]!:3 . [G#3 B3 E4]' . [G#3 B3 E4]' .  [G#3 B3 E4]!' .:7`,
    stutter: `[A3 C4 E4 G4]!' [A3 C4 E4 G4]' [A3 C4 E4 G4]' .:13 | .:16 | .:16 | .:16`,
    stabs: `[G3 C4 E4 B4]!' .:15 | .:16 | [A3 C4 E4 G4]!' .:15 | .:8  [G#3 D4 G4]!' .:7`,
    chopD: bars(push('[A3 C4 E4 G4]'), push('[A3 B3 E4 F4]'), push('[G3 C4 E4 A4]'), push('[G3 A3 D4 E4]')),
    chopD2: bars(push('[A3 C4 E4 G4]'), push('[A3 B3 E4 F4]'), push('[C4 Eb4 Bb4]'), `[G#3 D4 G4 B4]!:3 .:3 [G#3 D4 G4 B4]' .  [G#3 D4 G4 B4]' .:7`),

    // ---- tunes
    hook: `. F5!' . E5'  . . C5:3 . . .  A4' . C5' .   | . E5!' . D5'  . . B4:5 .:5   | . E5!' . D5'  . . B4:3 . . .  G4' . B4' .   | . G5!' . E5'  . . C5:5 .:5
          | . F5!' . E5'  . . A5:3 . . .  G5' . F5' .   | . E5!' . D5'  . . G5:5 .:5   | . G5!' . Eb5'  . . C6:3 . . .  Bb5' . C6' .   | ^B5!:5v .:11`,
    hookD: `. E5!' . D5'  . . A5:4 . .  G5' . E5' .   | . D5!' . B4'  . . E5:5 .:5   | . E5!' . D5'  . . B5:4 . .  A5' . G5' .   | . E5!' . D5'  . . A5:5 .:5
          | . E5!' . D5'  . . C6:4 . .  B5' . A5' .   | . A5!' . G5'  . . B5:5 .:5   | . G5!' . Eb5'  . . C6:4 . .  Bb5' . G5' .   | ^B5!:4 . . D5' . E5' .:7`,
    oohA: `.:16 | .:12  [C5 E5] [D5 G5]:3 | [C5 E5]:3v .:13 | .:12  [B4 E5] [D5 G#5]:3v`,
    oohBreak: `. . [F4 D5]:1 [F4 D5]:2 [A4 F5]:7 .:4   | . . [E4 C5]:1 [E4 C5]:2 [G4 E5]:7 .:4   | . . [Eb4 C5]:1 [Eb4 C5]:2 [G4 Eb5]:7 .:4   | . . [D4 A4]:1 [D4 A4]:2 [F4 D5]:7 .:4
          | . . [A4 F5]:1 [A4 F5]:2 [D5 A5]:7 .:4   | . . [G4 E5]:1 [G4 E5]:2 [C5 G5]:7 .:4   | . . [A4 E5]:1 [A4 E5]:2 [C5 A5]:7 .:4   | [D5 G#5]!:3 . [D5 G#5]' . [D5 G#5]' .  [D5 B5]!:2v .:6`,
    oohD: `[C5 G5]:4 .:12 | .:12  [B4 E5] [D5 G5]:3 | [C5 E5]:3v .:13 | .:16`,

    gtrA: bars(chank('C5', 'E5'), chank('C5', 'E5'), chank('A4', 'E5'), chank('B4', 'D5')),
    gtrB: bars(chank('A4', 'C5'), chank('B4', 'D5'), chank('B4', 'D5'), chank('A4', 'C5'), chank('A4', 'C5'), chank('B4', 'D5'), chank('Bb4', 'Eb5'), chank('B4', 'D5')),
    gtrD: bars(chank('A4', 'C5'), chank('B4', 'D5'), chank('C5', 'E5'), chank('C5', 'E5')),
    gtrD2: bars(chank('A4', 'C5'), chank('B4', 'D5'), chank('Bb4', 'Eb5'), `. . D5' .  B4, . D5!' .  B4!' .:7`),
  },
  form: [
    { name: 'intro', bars: 4, chords: 'Am9 | Am9 | Fmaj9 | E7#9', play: { drums: ['first', 'knock2'], room: ['hit', null, null, null], perc: 'rims', bass: 'bassIn', riff: 'riffGo', chop: 'stutter', gtr: 'gtrA', conga: 'congas', ride: 'ride', top: 'riffGo' } },
    { name: 'A', bars: 8, chords: 'Am9 | Am9 | Fmaj9 | E7#9', play: { drums: ['knock', 'knock', 'knock', 'stop'], room: ['crash', ...many(7, null)], perc: ['rims', 'rims', 'rimBlock', 'rimBlock'], bass: ['bassA', 'bassStop'], riff: ['riffA', 'riffA'], ooh: [...many(4, null), 'oohA'], gtr: 'gtrA', conga: 'congas', ride: 'ride', top: 'riffA' } },
    { name: 'B', bars: 8, chords: 'Dm9 | G13 | Cmaj9 | Fmaj9 | Dm9 | G13 | Abmaj9 | E7#9', play: { drums: ['bounce', 'bounce', 'bounce', 'bounceEnd'], room: ['crash', ...many(7, null)], perc: [...many(4, null), 'shaker', null, null], bass: 'bassB', keys: 'keysB', lead: 'hook', gtr: 'gtrB', conga: 'congas', ride: 'ride', top: 'hook' } },
    { name: 'A2', bars: 8, chords: 'Am9 | Am9 | Fmaj9 | E7#9', play: { drums: ['clapOnly', 'knock', 'knock', 'knock2'], room: [null, null, 'crash', ...many(5, null)], perc: ['rims', 'rimBlock', 'rimBlock', 'rimBlock'], bass: ['bassIn2', 'bassA2'], riff: ['riffA', 'riffA2'], chop: [...many(4, null), 'stabs'], ooh: [...many(4, null), 'oohA'], gtr: 'gtrA', conga: 'congas', ride: 'ride', top: ['riffA', 'riffA2'] } },
    { name: 'break', bars: 8, chords: 'Bbmaj9 | Am9 | Abmaj9 | G9sus4 | Bbmaj9 | Am9 | Fmaj9 | E7#9', play: { drums: ['half', 'half', 'half', 'halfEnd'], room: ['hit', ...many(6, null), 'sweep'], perc: 'sparse', sub: 'subBreak', keys: 'keysBreak', ooh: 'oohBreak', conga: 'congas' } },
    { name: 'drop', bars: 16, chords: 'Fmaj9 | G13 | Am9 | C69 | Fmaj9 | G13 | Abmaj9 | E7#9', play: { drums: ['floor', 'floor', 'floor', 'floorEnd'], room: ['hit', ...many(7, null)], perc: ['rims', 'rims', 'rims', 'rims', 'shaker', 'shaker', 'shaker', 'rims'], bass: ['bassD', 'bassD2'], riff: ['riffD', 'riffD2'], chop: ['chopD', 'chopD2'], lead: [...many(8, null), 'hookD'], ooh: ['oohD', ...many(12, null)], gtr: ['gtrD', 'gtrD2'], conga: 'congas', ride: ['rideC', ...many(7, 'ride')], top: ['riffD', 'riffD2', 'hookD'] } },
    { name: 'tag', bars: 4, chords: 'Am9', play: { drums: ['street', 'streetEnd'], room: ['crash', null, null, null], perc: 'rimBlock', bass: 'bassSolo', riff: 'riffTag', conga: 'congas', ride: 'ride' } },
  ],
  loop: 'A', final: 'drop',
};
