// Title screen and picking a racer: a dry, unhurried head-nod. The signature is a hollow synth riff that keeps knocking on the same C
// while its one long note slides down a half step each bar (F, E, Eb, D). Falsetto voices sing "DAR-win-CARS!" (long, short, long)
// into the riff's long note, a step higher each time. Three little toms, a wood block and one triangle talk in the gaps.
// Few parts at a time, and soft on top: it has to stay pleasant under button clicks for minutes.

// the riff: two knocks, one long note (with a sixth under it), then either a hole or an answer
const riff = (long, tail) => `.:2 C4' C4'  .:2 ${long}!:2  ${tail}`;
const HOLE = ". C4' . G3'  .:4";
// electric piano: one soft chord under "CARS"
const under = (c) => `.:6 ${c}:6 .:4`;
const comp = (c, d = c) => `${c}!:3 .:3 ${c}' .  .:2 ${d}:4 .:2`;
const chank = (c) => `.:3 ${c}' .:3 ${c}'  . ${c}, ${c}' .:5`;

export default {
  title: 'Lemonade Paddock', bpm: 98, swing: 0.16, key: 'F', scale: 'major', gain: 0.61, pump: 0.1,
  echo: { steps: 3, feedback: 0.3, lp: 2400 },
  tracks: {
    drums: { kit: 'dry', gain: 1.1 },
    hats: { kit: 'dry', gain: 2.3, late: 0.004 },
    snare: { kit: 'dry', gain: 0.88, tune: 0.9, late: 0.008, lp: 9000 },
    perc: { kit: 'dry', gain: 1.35 },
    toms: { kit: 'dry', gain: 0.95, tune: 1.3, rev: 0.03 },
    conga: { kit: 'dry', gain: 0.85, rev: 0.04 },
    bass: { inst: 'finger', gain: 0.52, late: 0.006, drive: 3, cut: [900, 3400], eq: [[120, 3, 0.7], [450, 8, 0.6]] },
    blip: { inst: 'blip', gain: 1.02, pan: -0.1, lp: 5600 },
    blipHi: { inst: 'blip', gain: 0.24, pan: 0.3, oct: 1, lp: 4500, dly: 0.12 },
    keys: { inst: 'epiano', gain: 0.6, pan: -0.15, rev: 0.12, chorus: 0.8, autopan: { steps: 16, depth: 0.2 }, strum: 0.006 },
    scratch: { inst: 'mute', gain: 0.34, pan: 0.45, rev: 0.05, hp: 350 },
    voice: { inst: 'ooh', gain: 0.52, rev: 0.12, dly: 0.12 },
    stack: { inst: 'ooh', gain: 0.54, pan: 0.12, rev: 0.16, dly: 0.1 },
    vibes: { inst: 'vibes', gain: 0.8, pan: 0.2, rev: 0.18, dly: 0.14 },
    whistle: { inst: 'whistle', gain: 0.82, pan: -0.05, rev: 0.16, dly: 0.14 },
  },
  patterns: {
    // ---- drums: the kick leaves room for the bass, and the bass for the kick
    kick1: { k: 'X......x..x.....' }, kick2: { k: 'X..x......x.....' }, kick4: { k: 'X..x....x....x..' }, start: { k: 'Xx.x...x..x.....' }, stop: { k: 'X..x....x.......' }, soft: { k: 'X.........x.....' }, build: { k: 'X..X..X.X..X....' },
    hat1: { h: '..x...x...x.o.xo' }, hat2: { h: '..x...x...x...x.' }, hat4: { h: '..x...x.o.x.....' },
    shake1: { h: '..x...x...x...x.', sh: 'x.X.x.Xox.X.x.Xo' }, shake2: { h: '..x...x...x.o.xo', sh: 'x.X.x.X.x.Xox.X.' },
    sn1: { s: '....X....o..X...', n: '....x...........', c: '............x...' }, sn2: { s: '....X.....o.X..o', n: '....x...........', c: '............x...' }, snStop: { s: '....X..o........', n: '....x...........' }, sn4: { s: '....X..o....X.xx', n: '....x...........', c: '............x...' },
    clap1: { s: '....X.......X...', c: '....X.......X...' }, clap2: { s: '....X.......X...', c: '....X.....x.X.x.' }, clapStop: { s: '....X...........', c: '....X.......X...' },
    rim1: { r: '....X..o....X...', n: '....x.......x...' }, rim2: { r: '....X..o..o.X..o', n: '....x.......x...' },
    snaps: { n: '....X.......X...' }, snBuild: { s: 'X..X..X.X..X..xx', c: 'X..X..X.X..X....' },
    // the talking percussion: the toms tumble into the next bar, then the wood block hops over the riff
    tumble: { t1: '.............x..', t2: '..............x.', t3: '...............X' }, talk2: { wb: '.X...x...X......' },
    conga1: { ch: '..x...x...x..x..', cl: '.........x....xx', cs: '....o.......o...' }, conga2: { ch: '..x..xx...x.....', cl: '.........x..x.x.', cs: '....o...........' },
    ting: { tr: '............X...' }, taps: { wb: '..o..o....x..o..', tr: '........x.......' },
    full1: { tb: '..x...x...x...x.' }, full2: { wb: '.X...x...X......', tb: '..x...x...x...x.' },

    // ---- the riff
    riffA: [riff('[A3 F4]', HOLE), riff('[G3 E4]', `.:2 C4' E4'  . G3' A3' .`), riff('[G3 Eb4]', HOLE), riff('[F3 D4]', `.:2 C4' D4'  . F4' G4' .`)].join(' | '),
    riffBuild: `C4!' .:2 C4' .:2 D4!' .  F4!' .:2 G4' .:4`,

    // ---- bass: the second and fourth bar leave the first beat to the kick
    bassA: `Bb1!:3 .:4 Bb1'  .:2 F2:2  . A2' .:2 | .:3 A1!:3 .:2  E2' . A1:2  .:2 G2' G#2' | Ab1!:3 .:4 Ab1'  .:2 Eb2:2  . G2' .:2 | .:3 G1!:3 .:2  C2!:3 .  D2' E2' . A1'`,
    bassA2: `Bb1!:3 .:4 Bb1'  .:2 F2:2  . A2' Bb2' . | .:3 A1!:3 .:2  E2' . A1:2  . E2' G2' G#2' | Ab1!:3 .:4 Ab1'  .:2 Eb2:2  . G2' Ab2' . | .:3 G1!:3 .:2  C2!:3 C3'  . Bb2' G2' A1'`,
    bassAs: `Bb1!:3 .:4 Bb1'  .:2 F2:2  . A2' .:2 | .:3 A1!:3 .:2  E2' . A1:2  .:2 G2' G#2' | Ab1!:3 .:4 Ab1'  .:2 Eb2:2  . G2' .:2 | .:3 G1!:3 .:2  C2!:3 .:5`,
    bassB: `G1!:4 .:3 G1'  .:2 D2:2  F2' .:3 | C2!:4 .:3 C2'  .:2 G2:2  Bb2' . G2' . | F1!:4 .:3 F1'  .:2 C2:2  E2' .:3 | Eb2!:4 .:3 Eb2'  .:2 Bb1:2  D2' . Eb2' F#1,
      | G1!:4 .:3 G1'  .:2 D2:2  F2' . A1' . | Bb1!:4 .:3 Bb1'  .:2 F2:2  Ab2' . Bb1' . | A1!:4 .:3 A1'  D2!:3 .  F#2' . C2' Ab1' | G1!:4 .:3 G1'  C2!:3 .  .:4`,
    bassC: `Eb2!:6 .:4 Bb1:2  Eb2:2 .:2 | .:10 Bb1' Bb1'  Eb2:2 . Eb2, | D2!:6 .:4 A1:2  D2:2 .:2 | .:10 A1' A1'  D2:2 . D2, | Db2!:6 .:4 Ab1:2  Db2:2 .:2 | C2!:6 .:4 G1:2  C2:2 .:2 | B1!:6 .:4 F#1:2  B1:2 .:2 | C2!' .:2 C2' .:2 C2!' .  C2!' .:2 C2' .:4`,

    // ---- chords
    keysA: [under('[D4 A4 C5]'), under('[C4 E4 G4]'), under('[C4 G4 Bb4]'), `.:6 [Bb3 F4 A4]:2-  [Bb3 E4 A4]:4 .:4`].join(' | '),
    keysB: [comp('[F3 A3 Bb3 D4]'), comp('[E3 A3 Bb3 D4]'), comp('[E3 G3 A3 C4]'), comp('[D3 F3 G3 Bb3]'), comp('[F3 A3 Bb3 D4]'), comp('[F3 Ab3 C4 Db4]'), comp('[G3 A3 C4 E4]', '[F#3 A3 C4 F4]'), `[F3 A3 Bb3 D4]!:3 .:5 [F3 Bb3 D4]!:3 .:5`].join(' | '),
    keysC: `[D4 F4 G4 Bb4]:6 .:10 | .:6 [D4 F4 Bb4]:4 .:6 | [C4 E4 F4 A4]:6 .:10 | .:6 [C4 E4 A4]:4 .:6 | [C4 Eb4 F4 Ab4]:6 .:4 [C4 F4 Ab4]:3 .:3 | [Bb3 D4 Eb4 G4]:6 .:4 [Bb3 Eb4 G4]:3 .:3 | [A#3 C#4 D#4 F#4]:6 .:4 [A#3 D#4 F#4]:3 .:3 | [Bb3 D4 F4 G4]!' .:2 [Bb3 D4 F4 G4]' .:2 [Bb3 D4 F4 G4]!' .  [Bb3 D4 F4 G4]!:3 .:5`,
    scrB: ['[D5 F5]', '[F4 Ab4]', '[A4 C5]'].map(chank).join(' | ') + ' | .:16',
    scrA: ['[A4 D5]', '[G4 C5]', '[G4 C5]', '[D5 G5]'].map(chank).join(' | '),

    // ---- tunes: "DAR-win-CARS!" always leans into the riff's long note
    hook: `.:2 D5!:3 C5  F5!:6 .:4 | .:16 | .:2 Eb5!:3 C5  G5!:6 .:4 | .:2 F5!:3 D5  A5!:6 .:4 | .:2 D5!:3 C5  F5!:6 .:4 | .:2 E5!:3 D5  G5!:6 .:4 | .:2 Eb5!:3 C5  Bb5!:6 .:4 | .:2 A5!:3 G5  F5:2 .:2  D5:4v .:2`,
    answer: `.:16 | .:8  [E4 G4 C5]' . [E4 G4 C5]' .  [G4 B4 E5]:3- . | .:16 | .:16 | .:16 | .:16 | .:16 | .:16`,
    // the same tune in three parts, over nothing but the beat
    choir: `.:2 [F4 A4 D5]!:3 [F4 A4 C5]  [A4 D5 F5]!:6 .:4 | .:2 [G4 C5 E5]!:3 [G4 B4 D5]  [B4 E5 G5]!:6 .:4 | .:2 [G4 C5 Eb5]!:3 [G4 C5 D5]  [Bb4 Eb5 G5]!:6 .:4 | .:2 [A4 D5 F5]!:3 [A4 D5 E5]  [Bb4 F5 A5]!:2- [Bb4 E5 A5]:3v .:5`,
    choirF: `.:2 [F4 A4 D5]!:3 [F4 A4 C5]  [A4 D5 F5]!:6 .:4 | .:8  [E4 G4 C5]' . [E4 G4 C5]' .  [G4 B4 E5]:3- . | .:2 [G4 C5 Eb5]!:3 [G4 C5 D5]  [Bb4 Eb5 G5]!:6 .:4 | .:2 [A4 D5 F5]!:3 [A4 D5 E5]  [Bb4 F5 A5]!:2- [Bb4 E5 A5]:3v .:5`,
    vibA: `.:16 | .:12  .:2 E5' G5' | .:16 | .:16 | .:12  .:2 A5' C6' | .:16 | .:16 | .:16`,
    tuneB: `.:2 D5:2  F5:2 A5:4 .:2  G5' F5' D5:2 | E5:6 .:6  D5:2 E5:2 | .:2 C5:2  E5:2 G5:4 .:2  F5' E5' C5:2 | D5:6 .:6  C5:2 D5:2
      | .:2 D5:2  F5:2 A5:4 .:2  A5' Bb5' C6:2 | Db6!:4 C6:2 Ab5:4 .:2  F5:2 Ab5:2 | G5:6 .:2  F#5:2 A5:2 F5:2 D5:2 | F5:4 D5:3 .  G5!:4v .:4`,
    tuneC: `.:2 F5:3 D5  G5:6 .:4 | .:12  Bb4' D5' F5:2 | .:2 E5:3 C5  F5:6 .:4 | .:12  A4' C5' E5:2 | .:2 Eb5:3 C5  F5:6 .:4 | .:2 D5:3 Bb4  Eb5:6 .:4 | .:2 C#5:3 A#4  D#5:6 .:4 | .:16`,
  },
  form: [
    { name: 'intro', chords: 'Bbmaj9 | Am9 | Abmaj9 | Gm9 C13', play: { drums: ['start', 'kick2', 'kick1', 'kick4'], hats: [null, null, 'hat1', 'hat4'], snare: ['clap1', 'clap2', 'clap1', 'sn4'], perc: [null, 'talk2'], toms: ['tumble', null], blip: 'riffA' } },
    { name: 'A', chords: 'Bbmaj9 | Am9 | Abmaj9 | Gm9 C13 | Bbmaj9 | Am9 | Abmaj9 | Gm9 C13', play: { drums: ['kick1', 'kick2', 'kick1', 'kick4', 'kick1', 'kick2', 'kick1', 'stop'], hats: ['hat1', 'hat2', 'hat1', 'hat4'], snare: ['sn1', 'sn2', 'sn1', 'sn4', 'sn1', 'sn2', 'sn1', 'snStop'], perc: [null, 'talk2'], toms: ['tumble', null], bass: ['bassA', 'bassAs'], blip: 'riffA', voice: 'hook', stack: 'answer' } },
    { name: 'B', chords: 'Gm9 | C13 | Fmaj9 | Ebmaj9 | Gm9 | Bbm9 | Am7 D7#9 | Gm9 C9sus4', play: { drums: [...Array(7).fill('kick1'), 'stop'], hats: ['shake1', 'shake2', 'shake1', 'shake2', 'shake1', 'shake2', 'shake1', null], snare: ['rim1', 'rim2', 'rim1', 'rim2', 'rim1', 'rim2', 'rim1', 'clapStop'], conga: ['conga1', 'conga2', 'conga1', 'conga2', 'conga1', 'conga2', 'conga1', null], perc: [...Array(7).fill(null), 'ting'], bass: 'bassB', keys: 'keysB', whistle: 'tuneB', scratch: [null, null, null, null, 'scrB'] } },
    { name: 'drop', chords: 'Bbmaj9 | Am9 | Abmaj9 | Gm9 C13', play: { drums: ['kick1', 'kick2', 'kick1', 'stop'], snare: ['clap1', 'clap2', 'clap1', 'clapStop'], perc: [null, 'talk2', null, 'ting'], toms: ['tumble', null], stack: 'choir' } },
    { name: 'A2', chords: 'Bbmaj9 | Am9 | Abmaj9 | Gm9 C13 | Bbmaj9 | Am9 | Abmaj9 | Gm9 C13', play: { drums: ['kick1', 'kick2', 'kick1', 'kick4'], hats: ['hat1', 'hat2', 'hat1', 'hat4'], snare: ['sn1', 'sn2', 'sn1', 'sn4'], perc: [null, 'talk2'], toms: ['tumble', null], bass: 'bassA2', blip: 'riffA', keys: 'keysA', voice: 'hook', stack: 'answer', vibes: 'vibA' } },
    { name: 'C', chords: 'Ebmaj9 | % | Dm9 | % | Dbmaj9 | Cm9 | Bmaj9 | C9sus4', play: { drums: [...Array(7).fill('soft'), 'build'], hats: ['hat2', 'hat1', 'hat2', 'hat1', 'shake1', 'shake2', 'shake1', null], snare: [...Array(7).fill('snaps'), 'snBuild'], perc: [...Array(7).fill('taps'), null], bass: 'bassC', keys: 'keysC', vibes: 'tuneC', blip: [...Array(7).fill(null), 'riffBuild'] } },
    { name: 'final', chords: 'Bbmaj9 | Am9 | Abmaj9 | Gm9 C13 | Bbmaj9 | Am9 | Abmaj9 | Gm9 C13', play: { drums: ['kick1', 'kick2', 'kick1', 'kick4'], hats: ['hat1', 'hat2', 'hat1', 'hat4'], snare: ['clap1', 'clap2', 'clap1', 'sn4'], perc: ['full1', 'full2'], toms: ['tumble', null], bass: 'bassA2', blip: 'riffA', blipHi: 'riffA', scratch: 'scrA', stack: 'choirF', vibes: 'vibA' } },
  ],
  loop: 'A', final: 'final',
};
