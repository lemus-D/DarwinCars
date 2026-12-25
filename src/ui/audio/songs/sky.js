// Cloudtop Gardens: airy drum and bass. Crisp dry drums, a skipping kalimba riff (3-3-1-3-3) that never moves while the chords
// float past below it, and two falsetto singers who come in late, leap a sixth and sigh back down. The middle drops to half speed.
// Bars are short here (1.4 s), so most chords last two of them. Repeated shapes are small functions of the chord's notes.

// bass: r root, o octave, f fifth, x y steps that lead to the next chord. Two bars, the second leaving beat one to the kick; roll1 is one bar.
const roll = (r, o, f, x, y) => `${r}!:4 .:3 ${o}'  .:2 ${r}:2 .:2 ${f}' . | .:2 ${r}!:3 .:2 ${o}'  .:2 ${r}:2 . ${x}' . ${y}'`;
const roll1 = (r, o, f, x, y) => `${r}!:4 .:3 ${o}'  .:2 ${r}:2 . ${x}' . ${y}'`;
// the drop: the bass takes over the riff's rhythm
const drop = (r, o, f, x, y) => `${r}!:2 . ${r}!:2 . ${o}' ${r},  .:2 ${r}!:2 . ${f}' . ${r}' | .:2 ${r}!:2 .:2 ${o}' .  ${r}' . ${r}!:2 . ${f}' ${x} ~${y}`;
const drop1 = (r, o, f, x, y) => `${r}!:2 . ${r}!:2 . ${o}' ${r},  .:2 ${r}!:2 . ${x}' . ${y}'`;
// electric piano: one wide chord, then two short words in the second bar
const comp = (c) => `${c}!:9 .:7 | .:6 ${c}' .:3 ${c}:3 .:3`;
const comp1 = (c) => `${c}!:7 .:3 ${c}' .:5`;
// supersaw stabs that only punctuate
const stab = (c) => `${c}!:2 . ${c}' .:6 ${c}!:2 .:4`, stab2 = (c) => `.:6 ${c}' .:3 ${c}!:2 .:4`;
const unison = (c) => `${c}! .:2 ${c}'  .:2 ${c}' ${c},  .:2 ${c}' .:2 ${c}' .:2`; // the riff's rhythm, in chords
// grouped 3-3-2
const run = (a, b, c, d) => `${a}! ${b} . ${a}! ${b} . ${d}! ${c}  ${a}! ${b} . ${a}! ${b} . ${d}! ${c}`;
const runs = (...list) => list.map((n) => run(...n.split(' '))).join(' | ');

const F = '[A3 C4 E4 G4]', Am = '[G3 B3 C4 E4]', Dm = '[A3 C4 E4 F4]', Bb = '[A3 D4 E4 F4]', Em = '[G3 B3 D4 E4]', E7 = '[G#3 C4 D4 E4]', Gs = '[F3 A3 C4 E4]';
// the stabs sit under the singers, so they are plainer
const AmS = '[G3 C4 E4 A4]', DmS = '[C4 D4 F4]';
const SKIP = `E5! . . G5'  . . E5' D5'  . . C5' .  . G4' . .`; // the riff, and its two ways to answer
const HOP = `. . D5' E5'  . . D5' .  G4' . . .  .:4`, HOP2 = `. . D5' E5'  . . D5' .  A4' . . .  .:4`;
const LATE = `${roll('D2', 'D3', 'A1', 'C2', 'B1')} | ${roll('Bb1', 'Bb2', 'F2', 'A1', 'E1')}`; // the growl only joins halfway through the verse

export default {
  title: 'Cloudhopper', bpm: 172, swing: 0.07, key: 'C', scale: 'major', gain: 0.66, pump: 0.24, pumpSteps: 3,
  echo: { steps: 6, feedback: 0.32, lp: 3600 },
  tracks: {
    drums: { kit: 'dry', gain: 1.12, tune: 1.07, eq: [[60, -1.5, 0.8], [9500, -6, 0.5]] },
    perc: { kit: 'dry', gain: 1.2, rev: 0.04 },
    sub: { inst: 'sub', gain: 1.25, eq: [[120, 7, 0.8]] },
    reese: { inst: 'reese', gain: 0.75, oct: 1, hp: 100, wah: { steps: 32, f: 480, depth: 0.45, q: 0.45 }, chorus: 0.6, eq: [[150, 2, 0.8], [450, -3, 0.7]] },
    keys: { inst: 'epiano', gain: 0.48, pan: 0.18, rev: 0.12, chorus: 0.5 },
    riff: { inst: 'kalimba', gain: 0.85, pan: -0.06, rev: 0.05, dly: 0.05, eq: [[420, -2, 0.8]] },
    pluck: { inst: 'pluck', gain: 0.38, pan: 0.08, rev: 0.05, dly: 0.06 },
    voice: { inst: 'ooh', gain: 0.8, rev: 0.18, dly: 0.12, dbl: [-12] },
    oohs: { inst: 'ooh', gain: 0.7, pan: -0.1, rev: 0.2, dly: 0.1 },
    flute: { inst: 'flute', gain: 0.75, rev: 0.2, dly: 0.16 },
    stabs: { inst: 'supersaw', gain: 0.68, rev: 0.08, hp: 260 },
    bongos: { kit: 'dry', gain: 0.8, rev: 0.05, layer: 'heat' },
    runs: { inst: 'pluck', gain: 0.16, pan: -0.35, dly: 0.12, hp: 400, lp: 6000, layer: 'heat' },
    ride: { kit: 'dry', gain: 0.7, rev: 0.06, layer: 'final' },
    sparkle: { inst: 'kalimba', gain: 0.3, pan: 0.3, rev: 0.2, dly: 0.2, layer: 'final' },
  },
  patterns: {
    // ---- drums
    go: { k: 'X..X..x...X.....', s: '....X..o.o..X..o', c: 'X...X.......X...', h: '......x.x.x...x.', C: 'X...............' },
    step: { k: 'X.........X.....', s: '....X..o.o..X...', c: '............X...', h: 'x.x...x.x.x...x.' },
    step2: { k: 'X..x......X.....', s: '....X..o.o..X..o', c: '............X...', h: 'x.....x.x.x...x.' },
    brk: { k: 'X.x.......X..x..', s: '....X..o.o..X..o', c: '....X.......X...', h: 'x...x.x.x.x...xo' },
    brk2: { k: 'X..x......X.....', s: '....X..o.oo...X.', c: '....X.........X.', h: 'x...x.x.x.x.x...' },
    brkC: { k: 'X.x.......X..x..', s: '....X..o.o..X..o', c: '....X.......X...', h: '....x.x.x.x...xo', C: 'X...............' },
    fill: { k: 'X..x......X.....', s: '....X..oX.oX..dX', c: '....X.......X...', h: 'x.....x.........' },
    stop: { k: 'X..x......X.....', s: '....X..o..X.....', c: '....X.....X.....', h: 'x.....x.........' }, // and a beat of nothing
    half: { k: 'X......x..x.....', s: '.......o.....o..', h: '..x...x...x..ox.' }, half2: { k: '...x......x.....', s: 'X.....o......o.X', c: 'X...............', h: '..x..ox...x...x.' },
    slam: { k: 'X..x..x...x.....', s: '........X.......', c: '........X.......', h: '..x...x...x...x.' }, slam2: { k: 'X......x..x..x..', s: '........X....o.o', c: '........X.......', h: '..x...x...x..ox.' }, slamC: { k: 'X..x..x...x.....', s: '........X.......', c: '........X.......', h: '..x...x...x...x.', C: 'X...............' },
    clap1: { k: 'X..X......X.....', s: '....X..o.o..X...', c: '....X..x....X...' }, clap2: { k: 'X..X......X..x..', s: '....X..o.o..X..o', c: '....X..x....X..x' },
    snap: { n: '........x.......' },
    build: { k: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|X..X..X.X..X....', s: '................|....o...o.o.o.o.|x.o.x.o.x.x.x.x.|x..x..x.X..X....', c: '....x.......x...|....x.......x...|....x...x...x...|x..x..x.X..X....' },
    // ---- small percussion, in the holes the riff leaves
    pecks: { wb: '..........x..x.x' }, pecks2: { cv: '............x.x.', wb: '..........x.....' },
    knock: { wb: 'x..x..xx..x..x..', cv: '.....o......o..o' }, clave: { cv: '...x..x......x..', wb: '...........x....' }, clave2: { cv: '.....x....x.....', wb: '...........xx.x.' },
    rise: { ri: '..........x.....' },
    bongoA: { bh: 'x..x....x..o....', bl: '......x...x..x..' }, bongoB: { bh: 'x..x..x.....o.x.', bl: '........x..x...x' },
    rides: { R: 'x.x.x.x.x.x.x.x.', tb: '....X.......X...' },

    // ---- bass
    bIntro: `${roll('F1', 'F2', 'C2', 'G1', 'G#1')} | ${roll1('A1', 'A2', 'E2', 'C2', 'A1')} | .:2 G1!:3 .:2 G2'  .:2 G1! .  .:4`,
    bA: `${roll('F1', 'F2', 'C2', 'G1', 'G#1')} | ${roll('A1', 'A2', 'E2', 'C2', 'C#2')} | ${LATE}`, bLate: LATE,
    bHook: `${roll('F1', 'F2', 'C2', 'F1', 'D#1')} | ${roll1('E1', 'E2', 'B1', 'D2', 'B1')} | ${roll1('E1', 'E2', 'C2', 'E1', 'G#1')} | ${roll1('A1', 'A2', 'E2', 'B1', 'A1')} | ${roll1('G1', 'G2', 'E2', 'E1', 'C#2')} | ${roll1('D2', 'D3', 'A2', 'C2', 'A1')} | ${roll1('G1', 'G2', 'D2', 'G1', 'F#1')}`,
    bGlide: `A1!:6 .:2  G2' A2:2 .  E2:3 . | .:3 A1!:3 C2' C#2'  D2:4 .:2 E2' C#2' | D2!:6 .:2  C3' D3:2 .  A2:3 . | .:3 D2!:3 C2' B1'  A1:4 .:2 G1' F#1'
      | F1!:6 .:2  E2' F2:2 .  C2:3 . | .:3 F1!:3 A1' C2'  F1:4 .:2 F1' E1' | E1!:6 .:2  D2' E2:2 .  B1:2 E1' ~E1 | Eb1!:6 .:2  D2' Eb2:2 .  Bb1:2 .:2`,
    bB: `${roll('Ab1', 'Ab2', 'Eb2', 'Ab1', 'A1')} | ${roll('Bb1', 'Bb2', 'F2', 'Bb1', 'G#1')} | ${roll1('G1', 'G2', 'D2', 'G1', 'B1')} | ${roll1('C2', 'C3', 'G2', 'Bb1', 'G1')} | ${roll1('F1', 'F2', 'C2', 'E1', 'C#2')} | D2!:4 .:4  G1!:3 .:5`,
    bAir: 'F1:14 .:2 | F1:14 .:2 | E1:14 .:2 | A1:14 .:2',
    bBuild: "F1! . . F1'  . . F1' .  . . F1' .  F1' . F2' . | G1! . . G1'  . . G1' .  . . G1' .  G1' . G2' . | Ab1! . Ab1' .  Ab1' . Ab1' .  Ab1' . Ab1' .  Ab1' . Ab2' . | Bb1! . . Bb1!  . . Bb1' .  C2! . . C2!  .:4",
    bDrop: `${drop('F1', 'F2', 'C2', 'F1', 'E1')} | ${drop1('E1', 'E2', 'B1', 'D2', 'E1')} | ${drop1('E1', 'E2', 'C2', 'G#1', 'A1')} | ${drop1('A1', 'A2', 'E2', 'C2', 'A1')} | ${drop1('G1', 'G2', 'D2', 'E1', 'C#2')} | ${drop1('D2', 'D3', 'A2', 'A1', 'G1')} | G1!:2 . G1!:2 . G2' G1,  .:2 G1! .  .:4`,
    bSlam: `${drop('F1', 'F2', 'C2', 'G1', 'A1')} | ${drop('A1', 'A2', 'E2', 'C2', 'D2')} | ${drop('D2', 'D3', 'A2', 'C2', 'Bb1')} | ${drop1('Bb1', 'Bb2', 'F2', 'A1', 'G1')} | ${roll1('G1', 'G2', 'D2', 'G1', 'F#1')}`,

    // ---- chords
    kA: [F, Am, Dm, Bb].map(comp).join(' | '),
    kHook: `${comp(F)} | ${[Em, E7, Am, Am, '[F3 A3 C4 D4]', Gs].map(comp1).join(' | ')}`,
    kB: `${comp('[G3 C4 Eb4 Bb4]')} | ${comp('[G3 C4 D4 F4]')} | ${['[F3 Bb3 D4 A4]', '[E3 Bb3 D4 A4]', F].map(comp1).join(' | ')} | [A3 C4 E4 F4]!:6 .:2  [F3 A3 C4 E4]!:5 .:3`,
    kGlide: `.:4 [C4 E4 G4 B4]:3 .:3 [C4 E4 G4]:2 .:4 | .:4 [C4 E4 G4 B4]:3 .:9 | .:4 [C4 E4 F#4 B4]:3 .:3 [C4 E4 F#4]:2 .:4 | .:4 [C4 E4 F#4 B4]:3 .:9
      | .:4 [C4 E4 G4 A4]:3 .:3 [C4 E4 G4]:2 .:4 | .:4 [C4 E4 G4 A4]:3 .:9 | .:4 [B3 D4 E4 G4]:3 .:3 [B3 D4 G4]:2 .:4 | .:4 [Bb3 D4 F4 G4]:3 .:9`,
    stIntro: `${unison(F)} | ${stab2(F)} | ${stab(AmS)} | .:6 ${Gs}' .:3 ${Gs}! .:5`,
    stDrop: `${stab(F)} | ${stab2(F)} | ${[Em, E7, AmS, AmS, DmS].map(stab).join(' | ')} | .:6 ${Gs}' .:3 ${Gs}! .:5`,
    stSlam: `${unison(F)} | ${stab2(F)} | ${unison(AmS)} | ${stab2(AmS)} | ${stab(DmS)} | ${stab2(DmS)} | ${stab(DmS)} | ${stab2(Gs)}`,

    // ---- the riff
    riff: `${SKIP} | ${HOP} | ${SKIP} | ${HOP} | ${SKIP} | ${HOP2} | ${SKIP} | ${HOP2}`,
    riffI: `${SKIP} | ${HOP} | ${SKIP} | . . D5' E5'  . . D5' .  . . C5! .  .:4`,
    riff2: `${SKIP} | ${HOP}`,
    reply: `.:16 | ${HOP} | .:16 | . . D5' E5'  . . D5' .  G#4' . . .  .:4 | .:16 | ${HOP} | .:16 | ${HOP2}`, // only its second half, in the singers' rests
    riffUp: `${SKIP} | ${SKIP} | Eb5! . . G5'  . . Eb5' C5'  . . Eb5' .  . G5' . . | F5! . . Bb5'  . . F5' D5'  G5! . . C6!  .:4`,
    glideAns: `.:16 | .:4 E5' . C6'  .  B5' . G5' .  .:4 | .:16 | .:4 F#5' . D6'  .  C6' . A5' .  .:4 | .:16 | .:16 | .:12 E5' G5' B5' . | .:16`,

    // ---- tunes
    hook: `. . E5:3 G5:2 C6!:5 . B5:2 G5' | . . A5:8 .:6 | . . D5:3 G5:2 B5!:5 . A5:2 G5' | . . G#5:3 C6:2 E6!:6 .:3
      | . . E5:3 A5:2 E6!:5 . D6:2 C6' | . . B5:8 .:6 | . . F5:3 A5:2 E6!:5 . D6:2 C6' | . . D6:8v .:6`,
    tuneB: `. . Eb5:3 G5:2 C6!:5 . Bb5:2 G5' | . . Bb5:8 .:6 | . . F5:3 Bb5:2 D6!:5 . C6:2 Bb5' | . . C6:8 .:6
      | . . D5:3 G5:2 F6!:5 . D6:2 Bb5' | . . E6!:6 . D6:2 C6' . A5:2 . | . . G5:3 C6:2 E6!:5 . D6:2 C6' | . . D6:8v .:6`,
    tail: `. . F5:3 A5:2 E6!:5 . D6:2 C6' | . . A5:8 .:6 | . . F5:3 A5:2 D6!:5 . C6:2 A5' | . . D6:8v .:6`,
    glide: `A5!:2 . G5  . E5:3  .:2 C5' D5'  E5:4 | .:16 | B5!:2 . A5  . F#5:3  .:2 E5' F#5'  A5:4 | .:16
      | C6!:2 . B5  . G5:3  .:2 E5' G5'  A5:4 | C6:3 D6:3 E6!:6 .:4 | D6:3 B5:3 G5:6 .:4 | F5:3 G5:3 Bb5!:5 .:5`,
    // two or three singers, answering
    ohoh: `.:16 | .:16 | .:16 | .:10 [G4 B4 E5]!:2 . [A4 C5 E5]:2 . | .:16 | .:16 | .:16 | .:10 [A4 C5 E5]!:2 . [F4 A4 D5]:2 .`,
    ohohS: `.:16 | .:10 [G4 C5 E5]!:2 . [A4 C5 E5]:2 . | .:16 | .:10 [G4 B4 E5]!:2 . [A4 C5 E5]:2 .`,
    ohohB: `.:16 | .:11 [G4 C5 Eb5]:2 [G4 Bb4 Eb5]:2 . | .:16 | .:11 [G4 C5 F5]:2 [G4 Bb4 D5]:2 .`,
    choir: `. . [C5 E5]:3 [E5 G5]:2 [G5 C6]!:7 .:2 | . . [B4 D5]:3 [D5 G5]:2 [G5 B5]!:7 .:2 | . . [B4 D5]:3 [D5 G5]:2 [G5 B5]!:5 . [D5 G5]:3 | . . [C5 E5]:3 [E5 G5]:2 [A5 C6]!:6 .:3`,
    swell: '[C5 E5]:16- | [D5 G5]:16- | [Eb5 G5]:16- | [F5 Bb5]:8- [G5 C6]!:4 .:4',

    // ---- extra layers
    rA: runs('E5 C5 A4 G5', 'E5 C5 A4 G5', 'E5 C5 A4 G5', 'E5 C5 A4 G5', 'E5 D5 A4 C5', 'E5 D5 A4 C5', 'E5 D5 A4 C5', 'E5 D5 A4 C5'),
    rHook: runs('E5 C5 A4 G5', 'E5 C5 A4 G5', 'D5 B4 G4 E5', 'D5 C5 G#4 E5', 'E5 C5 A4 G5', 'E5 C5 A4 E5', 'A5 C5 A4 E5', 'E5 D5 A4 C5'),
    rB: runs('Eb5 C5 Ab4 G5', 'Eb5 C5 Ab4 G5', 'F5 D5 Bb4 G5', 'F5 D5 Bb4 G5', 'D5 Bb4 G4 F5', 'E5 C5 Bb4 G5', 'E5 C5 A4 G5', 'E5 C5 A4 D5'),
    spk: `.:16 | .:12 E6' G6' C7' . | .:16 | .:12 E6' G#6' C7' . | .:16 | .:12 E6' G6' B6' . | .:16 | .:8 F6' A6' C7' .  .:4`,
  },
  form: [
    { name: 'intro', chords: 'Fmaj9 | % | Am9 | G9sus4', play: { drums: ['go', 'brk2', 'brk', 'stop'], sub: 'bIntro', reese: 'bIntro', riff: 'riffI', pluck: 'riffI', stabs: 'stIntro', bongos: ['bongoA', 'bongoB'] } },
    { name: 'A', chords: 'Fmaj9 | % | Am9 | % | Dm9 | % | Bbmaj9#11 | %', play: { drums: ['step', 'step2', 'step', 'step2', 'step', 'step2', 'step', 'fill'], perc: [null, 'pecks', null, 'pecks2'], sub: 'bA', reese: [null, null, null, null, 'bLate'], keys: 'kA', riff: 'riff', pluck: 'riff', oohs: 'ohoh', bongos: ['bongoA', 'bongoB'], runs: 'rA', ride: 'rides' } },
    { name: 'A2', chords: 'Fmaj9 | % | Em7 | E7#5 | Am9 | Am9/G | Dm9 | G13sus4', play: { drums: ['brkC', 'brk2', 'brk', 'brk2', 'brk', 'brk2', 'brk', 'stop'], sub: 'bHook', reese: 'bHook', keys: 'kHook', voice: 'hook', riff: 'reply', pluck: 'reply', bongos: ['bongoA', 'bongoB'], runs: 'rHook', ride: 'rides' } },
    { name: 'glide', chords: 'Am9 | % | D13 | % | Fmaj9 | % | Em7 | Ebmaj9', play: { drums: ['half', 'half2'], perc: ['clave', 'clave2'], sub: 'bGlide', reese: 'bGlide', keys: 'kGlide', flute: 'glide', pluck: 'glideAns', bongos: ['bongoA', 'bongoB'], ride: 'rides' } },
    { name: 'B', chords: 'Abmaj9 | % | Bb69 | % | Gm9 | C13 | Fmaj9 | Dm9 G13sus4', play: { drums: ['brkC', 'brk2', 'brk', 'brk2', 'brk', 'brk2', 'brk', 'stop'], sub: 'bB', reese: 'bB', keys: 'kB', voice: 'tuneB', oohs: ['ohohB', null, null, null, null], bongos: ['bongoA', 'bongoB'], runs: 'rB', ride: 'rides' } },
    { name: 'dry', chords: 'Fmaj9 | % | % | %', play: { drums: ['clap1', 'clap2', null, null], perc: ['knock', 'knock', null, 'pecks'], riff: [null, null, 'riff2'], pluck: [null, null, 'riff2'], bongos: ['bongoA', 'bongoB'] } },
    { name: 'air', chords: 'Fmaj9 | G/F | Em7 | Am9', play: { drums: 'snap', sub: 'bAir', reese: 'bAir', oohs: 'choir' } },
    { name: 'build', chords: 'Fmaj9 | G69 | Abmaj9 | Bb69 C9sus4', play: { drums: 'build', perc: [null, null, 'rise', null], sub: 'bBuild', reese: 'bBuild', riff: 'riffUp', pluck: 'riffUp', oohs: 'swell', bongos: ['bongoA', 'bongoB'] } },
    { name: 'drop', chords: 'Fmaj9 | % | Em7 | E7#5 | Am9 | Am9/G | Dm9 | G13sus4', play: { drums: ['brkC', 'brk2', 'brk', 'brk2', 'brk', 'brk2', 'brk', 'stop'], sub: 'bDrop', reese: 'bDrop', stabs: 'stDrop', voice: 'hook', riff: 'reply', pluck: 'reply', bongos: ['bongoA', 'bongoB'], runs: 'rHook', ride: 'rides', sparkle: 'spk' } },
    { name: 'drop2', chords: 'Fmaj9 | % | Am9 | % | Dm9 | % | Bbmaj9#11 | G13sus4', play: { drums: ['slamC', 'slam2', 'slam', 'slam2', 'brkC', 'brk2', 'brk', 'fill'], perc: [null, 'pecks', null, 'pecks2', null, null, null, null], sub: 'bSlam', reese: 'bSlam', stabs: 'stSlam', riff: 'riff', pluck: 'riff', oohs: ['ohohS', null, null, null, null], voice: [null, null, null, null, 'tail'], bongos: ['bongoA', 'bongoB'], runs: 'rA', ride: 'rides' } },
  ],
  loop: 'A', final: 'drop',
};
