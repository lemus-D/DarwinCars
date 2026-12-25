// Sunny Meadow: cheeky minimal funk in the sun. Kick, bongo, clavinet: "boom, bop, da - da-da". Slap bass drops in only
// where the clavinet breathes, hand claps finish the sentence, and someone whistles over the fence: a quick skip down and a
// leap up to the long note, then the same two notes again, lazily. The chorus swaps riff and whistle for falsetto singers tumbling down the chords.
const bars = (...b) => b.join(' | ');
const many = (n, p) => Array(n).fill(p);
const chank = (a, b) => `${a}, . . ${b}'  . . ${a}, ${b}!'  . ${b}' . .  ${a}, . ${b}' .`; // scratch guitar around the clavinet
// the riff: a low tap, two on top; then either a blue-note climb or nothing at all
const riffUp = (a, b, c, d, e, f) => `.:3 ${a}'  . ${b}!' ${c}' .  . ${d}' ${e}, ${f}!'  .:4`;
const riffHole = (a, b, c) => `.:3 ${a}'  . ${b}!' ${c}' .  .:8`;

export default {
  title: 'Sunny Side Up', bpm: 124, swing: 0.16, key: 'G', scale: 'major', gain: 0.78, pump: 0.12,
  tracks: {
    drums: { kit: 'dry', gain: 1, eq: [[10000, -7, 0.5]] },
    perc: { kit: 'dry', gain: 1.6 },
    room: { kit: 'funk', gain: 0.7, rev: 0.12 }, // crashes and transitions only
    bass: { inst: 'slap', gain: 1.36, late: 0.004, eq: [[95, 4], [420, 2, 0.8]] },
    pops: { inst: 'pop', gain: 0.55, pan: 0.08 }, // the finger-popped octaves
    clav: { inst: 'clav', gain: 1.12, pan: -0.15, hp: 180, lp: 5500, eq: [[500, 4, 0.8], [2800, -4, 0.8]], flt: { f: 1100, env: 3600, dec: 0.08, q: 2 }, hum: 0.001 },
    keys: { inst: 'epiano', gain: 0.6, pan: 0.25, hp: 180, rev: 0.06, chorus: 0.4 },
    lead: { inst: 'whistle', gain: 0.9, rev: 0.16, dly: 0.14 },
    tine: { inst: 'epiano', gain: 0.5, pan: -0.12, oct: -1, rev: 0.06 }, // doubles the whistle an octave down, gives it a front edge
    ooh: { inst: 'ooh', gain: 0.75, rev: 0.12, dly: 0.06, late: -0.015 },
    horns: { inst: 'brass', gain: 0.62, pan: 0.15, rev: 0.06 },
    conga: { kit: 'dry', gain: 0.7, rev: 0.04, layer: 'heat' },
    gtr: { inst: 'mute', gain: 0.4, pan: 0.5, hp: 300, layer: 'heat' },
    clap: { kit: 'dry', gain: 0.8, layer: 'final' },
    glock: { inst: 'glock', gain: 0.26, oct: 1, pan: -0.3, rev: 0.15, dly: 0.12, layer: 'final' },
  },
  patterns: {
    // ---- drums: the claps answer in the hole at the end of every second bar
    beat: { k: 'X......xx.....x.|X......x..x.....', s: '....X.......X...|....X....o..X...', c: '....X.......X...|....X.......X.xX', h: 'x.x.x.xox.x.x.xo|x.x.x.xox.x.....' },
    beat2: { k: 'X......xx.....x.|X......x..x..x..', s: '....X.......X..o|....X....o..X.dX', c: '....X.......X...|....X.......X...', h: 'x.x.x.xox.x.x.xo|x.x.x.xox.x.....' },
    stop: { k: 'X......xx.....x.|X......xX.......', s: '....X.......X...|....X....o......', c: '....X.......X...|....X.......X.XX', h: 'x.x.x.xox.x.x.xo|x.x.x.x.........' }, // everyone stops but the hands
    first: { k: 'X.xX...xx.....x.|X......x..x.....', s: '....X.......X...|....X....o..X...', c: '....X.......X...|....X.......X.xX', h: '......xox.x.x.xo|x.x.x.xox.x.....' },
    clapOnly: { c: '....X.......X...|....X.......X.xX', k: '................|................' },
    clapKick: { c: '....X.......X...|....X.......X...', k: 'X......xx.......|X.........x.x.xX' },
    skip: { k: 'X.....x..x......|X.....x...x...x.', s: '....X.......X...|....X.......X..o', c: '....X.......X...|....X.......X...', h: 'xoxxxoxxxoxxxox.|xoxxxoxxxoxxxox.', o: '..............x.|..............x.' },
    skipEnd: { k: 'X.....x..x......|X.....X.........', s: '....X.......X...|....X...X.X.XxXX', c: '....X.......X...|....X...........', h: 'xoxxxoxxxoxxxox.|xoxxx...........', o: '..............x.|................' },
    yard: { k: 'X..x..x...x.....|X..x..x...x.x...', c: '....X.......X...|....X..x.x..X...', n: '..x...x...x...x.|..x...x.........' },
    yardEnd: { k: 'X..x..x...x.....|X..x..X.........', c: '....X.......X...|....X.....X.X.XX', s: '....X.......X...|....X.....x.x.XX', n: '..x...x...x...x.|..x.............' },
    half: { k: 'X.....x...x.....|X.....x.......x.', s: '........X.......|........X......o', c: '........X.......|........X.......', h: 'x.x.x.x.x.x.x.x.|x.x.x.x.x.x.x.x.' },
    build: { k: 'X...X...X...X...|X.X.X.X.X.......', s: 'x...x...x...x...|x.x.x.x.X.......', c: '................|........X.....XX' },
    party: { k: 'X...X..xX...X...|X...X..xX.x.X...', s: '....X.......X...|....X....o..X...', c: '....X.......X...|....X.......X.xX', o: '..x...x...x...x.|..x...x...x.....', h: 'x..xx...x..xx...|x..xx...x..xx...' },
    partyEnd: { k: 'X...X..xX...X...|X...X...X.......', s: '....X.......X...|....X...X.xXX.XX', c: '....X.......X...|....X...X...X.XX', o: '..x...x...x...x.|..x...x.........', h: 'x..xx...x..xx...|x..xx...........' },
    // two bongos talk to the clavinet: the high one on the way in, the low one on the way out
    bop: { bh: '..X.............', bl: '........x....x..' }, bopEnd: { bh: '..X...........X.', bl: '........x...x...' },
    bopWb: { bh: '..X.............', bl: '........x....x..', wb: 'x.....x..x..x...' },
    playground: { bh: '..X...X.........|..X...X......x..', bl: '...x....x.x.....|...x....x.x...x.' },
    shaker: { sh: 'o.xoo.xoo.xoo.xo' },
    hit: { C: 'X...............', im: 'X...............' }, crash: { C: 'X...............' }, sweep: { rv: '........x.......' },
    congas: { ch: '..x...x...x...x.|..x...xx..x.....', cl: '...x....x..x....|...x....x....x.x', cs: '....x.......x...|....x.......x...' },
    claps: { c: '....X.......X..x|....X..x....X...', tb: 'x.X.x.X.x.X.x.X.|x.X.x.X.x.X.x.X.' },

    // ---- bass: a stomp, a hole for the riff, then a little hop into the next bar
    bassA: `G1!:2 .:5 D2,  G1' . . .  . . E2' F2,   | G1!:2 .:5 D2,  . . F2' F#2,  G2' . . .
          | A1!:2 .:5 E2,  A1' . . .  . . C2' C#2,   | D2!:2 .:5 A1,  . . C2' C#2,  D2' . F#1, .`,
    bassA2: `G1!:2 .:5 D2,  G1' . . .  . . E2' F2,   | G1!:2 .:5 D2,  . . F2' F#2,  G2' . D2' G#1,
          | A1!:2 .:5 E2,  A1' . . .  . . C2' A1,   | C2!:2 .:5 C2,  D2!' .:7`,
    bassPick: `.:16 | .:16 | .:16 | .:12  A1' C2' D2' F#2'`,
    popsA: `.:12  G2!' .:3 | .:16 | .:12  A2!' .:3 | .:14  D3!' .`, popsA2: `.:12  G2!' .:3 | .:14  F3!' . | .:12  A2!' .:3 | .:8  D3!' .:7`,
    bassGo: `G1!:2 G1' G1!'  .:3 D2,  G1' . . .  . . E2' F2,   | G1!:2 .:5 D2,  . . F2' F#2,  G2' . . .
          | A1!:2 .:5 E2,  A1' . . .  . . C2' C#2,   | D2!:2 .:5 A1,  D2!' . . .  A1' C2' D2' F#2'`,
    bassB: `C2!:2 . C3'  . . C2' .  . C3' . G2'  . . E2' C2,   | B1!:2 . B2'  . . B1' .  . B2' . F#2'  . . D2' B1,
          | A1!:2 . A2'  . . A1' .  . A2' . E2'  . . C2' A1,   | D2!:2 . D3'  . . D2' .  . D3' . A2'  . . B1' .
          | C2!:2 . C3'  . . C2' .  . C3' . G2'  . . E2' C2,   | B1!:2 . B2'  . . B1' .  E2!:2 . B1'  . . G#1' E1,
          | A1!:2 . A2'  . . A1' .  . A2' . E2'  . . C2' A1,   | Eb2!:2 . Eb3'  . . Eb2' .  D2!' .:7`,
    bassYard: `E1!:3 . . E2' D2' .  . B1' . D2'  . . E2!' .   | A1!:3 . . A2' G2' .  . E2' . C#2'  . . A1' G1,
          | E1!:3 . . E2' D2' .  . B1' . D2'  . . G2!' .   | A1!:3 . . A2' G2' .  .:8`,
    bassD: `Eb2!:4 .:2 Bb1' .  .:2 Eb2:2  . . G2' E2, | F2!:4 .:2 C2' .  .:2 F2:2  . . A2' F#2, | G2!:4 .:2 D2' .  .:2 G2:2  . . F#2' D2, | G1!:4 .:2 D2' .  .:2 G1:2  . . B1' D2,`,
    bassD2: `Eb2!:4 .:2 Bb1' .  .:2 Eb2:2  . . G2' E2, | F2!:4 .:2 C2' .  .:2 F2:2  . . G2' G#2, | A1!' . . A1'  . . A1' .  A1' . . A1'  . . C2' C#2, | D2!' . D2' .  D2' . D2' .  D2!' .:7`,

    // ---- the riff
    clavA: bars(riffUp('D4', '[B3 G4]', '[G3 E4]', '[B3 G4]', 'Bb4', '[D4 B4]'), riffHole('D4', '[B3 G4]', '[G3 E4]'), riffUp('E4', '[C4 A4]', '[A3 G4]', '[C4 A4]', 'B4', '[E4 C5]'), riffHole('E4', '[C4 A4]', '[A3 F#4]')),
    clavA2: bars(riffUp('D4', '[B3 G4]', '[G3 E4]', '[B3 G4]', 'Bb4', '[D4 B4]'), riffHole('D4', '[B3 G4]', '[G3 E4]'), riffUp('E4', '[C4 A4]', '[A3 G4]', '[C4 A4]', 'B4', '[E4 C5]'), `.:3 Eb4'  . [C4 A4]!' [A3 G4]' .  . [C4 A4]' . [D4 B4]!'  .:4`),
    clavGo: bars(`[B3 G4]!' . [B3 G4]' D4'  . [B3 G4]!' [G3 E4]' .  . [B3 G4]' Bb4, [D4 B4]!'  .:4`, riffHole('D4', '[B3 G4]', '[G3 E4]'), riffUp('E4', '[C4 A4]', '[A3 G4]', '[C4 A4]', 'B4', '[E4 C5]'), `.:3 E4'  . [C4 A4]!' [A3 F#4]' .  [C4 F#4 B4]!' .:7`),
    clavYard: bars(riffUp('B3', '[B3 G4]', '[G3 E4]', '[B3 G4]', 'A4', '[D4 B4]'), riffHole('C#4', '[B3 G4]', '[G3 E4]'), riffUp('B3', '[B3 G4]', '[G3 E4]', '[B3 G4]', 'A4', '[D4 B4]'), `.:3 C#4'  . [B3 G4]!' [C#4 A4]' .  .:8`),

    keysB: `[B3 D4 E4 G4]!:2 .:4 [B3 D4 E4 G4]:3 .:7   | [A3 D4 F#4]!:2 .:4 [A3 D4 F#4]:3 .:7   | [G3 C4 E4]!:2 .:4 [G3 C4 E4]:3 .:7   | [G3 C4 E4 A4]!:2 .:4 [G3 C4 E4 A4]:3 .:7
          | [B3 D4 E4 G4]!:2 .:4 [B3 D4 E4 G4]:3 .:7   | [A3 D4 F#4]!:2 .:4 [A3 D4]:2  [G#3 B3 E4]!:3 .:5   | [G3 C4 E4]!:2 .:4 [G3 C4 E4]:3 .:7   | [G3 Bb3 D4 F4]!:2 .:4 [G3 Bb3 D4]:2  [F#3 C4 E4 A4]!:2 .:6`,
    keysD: '[G3 Bb3 D4 F4]:12 .:4 | [A3 C4 D4 G4]:12 .:4 | [F#3 A3 B3 D4]:12 .:4 | [F#3 A3 B3 D4]:12 .:4', keysD2: `[G3 Bb3 D4 F4]:12 .:4 | [A3 C4 D4 G4]:12 .:4 | [G3 C4 E4]:12 .:4 | [G3 C4 E4 A4]!' . [G3 C4 E4 A4]' .  [G3 C4 E4 A4]' . [G3 C4 E4 A4]' .  [F#3 C4 E4 A4]!' .:7`,

    // ---- tunes
    hook: `.:14 E5' D5' | G5!:3 .:5  E5' . D5:2  .:4 | .:14 F#5' E5' | A5!:3 .:5  F#5' . E5:2  .:4
          | .:14 E5' D5' | G5!:3 . . .  A5' ^B5:3  .:6 | .:10 E5' G5'  . B5' . C6' | ^C6!:3 A5:3 G5:2-  ~F#5:4 .:4`,
    hook2: `.:14 E5' D5' | G5!:3 .:5  E5' . D5:2  .:4 | .:14 F#5' E5' | A5!:3 .:5  F#5' . E5:2  .:4
          | .:14 E5' D5' | G5!:3 . . .  B5' ^D6:3  .:6 | .:10 B5' C6'  . A5' . G5' | ^A5!:3 G5:3 Eb5:2-  ~F#5:4 .:4`,
    harm: `.:14 B4' B4' | D5!:3 .:5  B4' . A4:2  .:4 | .:14 D5' C5' | E5!:3 .:5  D5' . C5:2  .:4
          | .:14 B4' B4' | D5!:3 . . .  E5' G5:3  .:6 | .:10 E5' E5'  . G5' . A5' | G5!:3 Eb5:3 C5:2-  ~D5:4 .:4`,
    tumble: `[G5 B5]!:3 [E5 G5]:3 [B4 E5]:5 .:5   | [F#5 A5]!:3 [D5 F#5]:3 [B4 D5]:5 .:5   | [E5 G5]!:3 [C5 E5]:3 [A4 C5]:3 .  . D5' E5' .  G5' .   | [E5 A5]:5v .:11
          | [G5 B5]!:3 [E5 G5]:3 [B4 E5]:5 .:5   | [F#5 A5]!:3 [D5 F#5]:3 [B4 D5]:2  [D5 G#5]:4 .:4   | [E5 G5]!:3 [C5 E5]:3 [A4 C5]:3 .  . E5' G5' .  B5' .   | [G5 Bb5]!:3 [D5 G5]:3 [Bb4 F5]:2-  [C5 F#5]:3v .:5`,
    topB: `.:11 E5' . G5' . B5:1 | A5:3v .:13 | .:11 C5' . E5' . G5:1 | A5:5v .:11 | .:11 E5' . G5' . B5:1 | A5:3v .:5  B5:4 .:4 | .:16 | .:8  A5:2 D6:4v .:2`,
    hornB: `.:12 [E4 G4 B4]' . [G4 B4 D5]!:2v | .:12 [D4 F#4 A4]' . [F#4 A4 D5]!:2v | .:16 | .:6 [E4 A4 C5]!' .  [E4 A4 C5]' . . [G4 C5 E5]!:3v .:2
          | .:12 [E4 G4 B4]' . [G4 B4 D5]!:2v | .:12 [E4 G#4 B4]' . [G#4 B4 D5]!:2v | .:16 | .:8 [F#4 A4 C5]!' .:7`,
    hornYard: `.:12 [E4 G4 B4]' . [G4 B4 D5]!:2v | .:16 | .:12 [E4 G4 B4]' . [G4 B4 E5]!:2v | .:8 [E4 G4 C#5]!' . . [E4 G4 C#5]!:2v .:3`,
    hornA: `.:16 | .:12 [D4 G4 B4]' . [D4 A4 B4]!' . | .:16 | .:12 [E4 A4 C5]' . [F#4 B4 D5]!' . | .:16 | .:12 [D4 G4 B4]' . [D4 A4 B4]!' . | .:16 | [Eb4 G4 C5]!:2 .:6 [F#4 C5 D5]!:3v .:5`,
    slow: `. . [D4 G4] [D4 G4]  [G4 Bb4]:4  [D4 G4]:2 [D4 F4]:4 .:2   | . . [D4 G4] [D4 G4]  [G4 C5]:4  [F4 A4]:2 [D4 G4]:4 .:2   | . . [F#4 A4] [F#4 A4]  [B4 D5]:4  [F#4 B4]:2 [F#4 A4]:4 .:2   | . . [D4 F#4] [D4 F#4]  [F#4 A4]:8  .:4
          | . . [D4 G4] [D4 G4]  [Bb4 D5]:4  [G4 Bb4]:2 [D4 G4]:4 .:2   | . . [D4 G4] [D4 G4]  [A4 D5]:4  [G4 C5]:2 [F4 A4]:4 .:2   | . . [E4 A4] [E4 A4]  [E4 C5]:4  [G4 E5]:4 [B4 G5]:4   | [C5 A5]!:8v .:8`,

    // ---- extra excitement
    gBD: chank('B4', 'D5'), gCE: chank('C5', 'E5'), gAC: chank('A4', 'C5'), gFsA: chank('F#4', 'A4'), gBbD: chank('Bb4', 'D5'), gGB: chank('G4', 'B4'), gGCs: chank('G4', 'C#5'),
    glHook: `.:14 E5' D5' | G5!:3 .:5  E5' . D5:2  .:4 | .:14 F#5' E5' | A5!:3 .:5  F#5' . E5:2  .:4`,
    glB: `.:8  E5' . G5' .  B5' . . . | .:8  D5' . F#5' .  A5' . . . | .:8  C5' . E5' .  G5' . . . | .:8  E5' . A5' .  C6' . . .`,
  },
  form: [
    { name: 'intro', chords: 'G69 | G69 | Am9 | D13', play: { drums: ['first', 'beat2'], room: ['hit', null, null, null], perc: ['bop', 'bopEnd'], bass: 'bassGo', clav: 'clavGo', conga: 'congas', gtr: ['gGB', 'gGB', 'gCE', 'gFsA'], clap: 'claps' } },
    { name: 'A', bars: 8, chords: 'G69 | G69 | Am9 | D13 | G69 | G69 | Am9 | Cm6 D13', play: { drums: ['beat', 'beat', 'beat', 'stop'], room: ['crash', ...many(7, null)], perc: ['bop', 'bopEnd'], bass: ['bassA', 'bassA2'], pops: ['popsA', 'popsA2'], clav: ['clavA', 'clavA2'], lead: 'hook', tine: 'hook', conga: 'congas', gtr: ['gGB', 'gGB', 'gCE', 'gFsA', 'gGB', 'gGB', 'gCE', 'gAC'], clap: 'claps', glock: ['glHook', null, null, null, null] } },
    { name: 'B', chords: 'Cmaj9 | Bm7 | Am9 | D9sus4 | Cmaj9 | Bm7 E7#9 | Am9 | Ebmaj9 D13', play: { drums: ['skip', 'skip', 'skip', 'skipEnd'], room: ['crash', ...many(7, null)], perc: 'shaker', bass: 'bassB', keys: 'keysB', ooh: 'tumble', horns: 'hornB', conga: 'congas', gtr: ['gGB', 'gFsA', 'gCE', 'gCE', 'gGB', 'gBD', 'gCE', null], clap: 'claps', glock: ['glB', ...many(4, null)] } },
    { name: 'A2', bars: 8, chords: 'G69 | G69 | Am9 | D13 | G69 | G69 | Am9 | Cm6 D13', play: { drums: ['clapOnly', 'clapKick', 'beat', 'beat2'], room: [...many(4, null), 'crash', null, null, null], perc: ['bop', 'bopEnd', 'bop', 'bopEnd', 'bopWb', 'bopWb', 'bopWb', 'bopEnd'], bass: ['bassPick', 'bassA2'], pops: [...many(4, null), 'popsA2'], clav: ['clavA', 'clavA2'], lead: 'hook2', tine: 'hook2', horns: 'hornA', conga: 'congas', gtr: ['gGB', 'gGB', 'gCE', 'gFsA', 'gGB', 'gGB', 'gCE', 'gAC'], clap: 'claps' } },
    { name: 'break', bars: 8, chords: 'Em9 | A13', play: { drums: ['yard', 'yard', 'yard', 'yardEnd'], room: ['hit', ...many(7, null)], perc: 'playground', bass: [null, null, null, null, 'bassYard'], clav: [null, null, 'clavYard', null, null], horns: [...many(4, null), 'hornYard'], conga: 'congas', gtr: ['gBD', 'gGCs'], clap: 'claps' } },
    { name: 'bridge', chords: 'Ebmaj9 | F69 | Gmaj9 | Gmaj9 | Ebmaj9 | F69 | Am9 | D9sus4 D13', play: { drums: ['half', 'half', 'half', 'build'], room: ['crash', ...many(6, null), 'sweep'], perc: ['shaker', 'shaker', 'shaker', 'shaker', 'shaker', 'shaker', 'shaker', null], bass: ['bassD', 'bassD2'], keys: ['keysD', 'keysD2'], ooh: 'slow', conga: 'congas', gtr: ['gBbD', 'gAC', 'gFsA', 'gFsA', 'gBbD', 'gAC', 'gCE', null] } },
    { name: 'final', chords: 'G69 | G69 | Am9 | D13 | G69 | G69 | Am9 | Cm6 D13 | Cmaj9 | Bm7 | Am9 | D9sus4 | Cmaj9 | Bm7 E7#9 | Am9 | Ebmaj9 D13', play: { drums: [...many(3, 'party'), 'partyEnd', ...many(3, 'party'), 'partyEnd'], room: ['hit', ...many(7, null), 'crash', ...many(7, null)], perc: [...many(7, 'bopWb'), 'bopEnd', ...many(8, 'bop')], bass: ['bassA', 'bassA2', 'bassB'], pops: ['popsA', 'popsA2', ...many(8, null)], clav: ['clavA', 'clavA2', ...many(8, null)], lead: ['hook2', 'topB'], tine: ['hook2', ...many(8, null)], ooh: ['harm', 'tumble'], horns: ['hornA', 'hornB'], keys: [...many(8, null), 'keysB'], conga: 'congas', gtr: ['gGB', 'gGB', 'gCE', 'gFsA', 'gGB', 'gGB', 'gCE', 'gAC', 'gGB', 'gFsA', 'gCE', 'gCE', 'gGB', 'gBD', 'gCE', null], clap: 'claps', glock: ['glHook', ...many(4, null), 'glB', ...many(4, null)] } },
  ],
  loop: 'A', final: 'final',
};
