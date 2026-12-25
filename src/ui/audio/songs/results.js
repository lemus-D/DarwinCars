// Podium and standings: a block party. Stomps, dry claps and one brass riff ("FA! ... so-LA!") that leaves half of every bar empty,
// so the crowd can fill it: clap-clap, and falsetto voices answering "ooh-ooh OOH". The bass bounces in the holes between them.
// The last chorus lifts everything a whole step, and a four-bar tag falls back home.

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'], PC = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
// the same part a whole step higher, for the last chorus
const up = (part) => part.replace(/([A-G])([#b]?)(\d)/g, (_, n, a, o) => { const m = PC[n] + (a === '#' ? 1 : a ? -1 : 0) + 2 + 12 * o; return NAMES[m % 12] + Math.floor(m / 12); });

// the riff: a hit on one, then "so-LA!" just before the middle of the bar; the second bar holds back the downbeat
const call = `[A4 C5 F5]!' .:4 [Bb4 Eb5 G5]'  [C5 F5 A5]!:3 .:7`, reply = `.:2 [C5 F5 Ab5]' [C5 F5 Ab5]'  .:2 [Bb4 D5 G5]!:3v .:7`;
const call2 = `[A4 C5 F5]!' .:4 [Bb4 Eb5 G5]'  [C5 F5 A5]!:2 [Eb5 G5 C6]!:2 .:6`, reply2 = `.:2 [D5 F5 Bb5]' [D5 F5 Bb5]'  .:2 [Bb4 D5 G5]!:3v .:7`;
const turn = `[C5 E5 G5]!' .:2 [C5 E5 G5]'  .:4  [C5 F#5 A5]!' .:2 [C5 F#5 A5]'  .:4 | [Bb4 D5 F5]!' .:2 [Bb4 D5 F5]'  .:4  [Bb4 E5 A5]!:4v .:4`;
const riff4 = [call, reply, call2, reply2].join(' | '), riff = [riff4, call, reply, turn].join(' | ');
// "ooh-ooh OOH"
const ooh1 = `.:10 [A4 C5 F5]' [C5 Eb5 G5]'  . [A4 C5 F5]:3-`, ooh2 = `.:10 [Ab4 D5 F5]' [Ab4 D5 F5]'  . [F4 Ab4 D5]:3-`, ooh3 = `.:10 [A4 C5 F5]' [C5 Eb5 G5]'  . [C5 F5 A5]:3-`, ooh4 = `.:10 [D5 F5 Ab5]' [Bb4 D5 G5]'  . [Ab4 D5 F5]:3-`;
const oohs4 = [ooh1, ooh2, ooh3, ooh4].join(' | '), oohTurn = `.:4  [G4 C5 E5]' . [G4 C5 E5]:2-  .:4  [A4 C5 F#5]' . [A4 C5 F#5]:2- | .:4  [F4 Bb4 D5]' . [F4 Bb4 D5]:2-  .:8`;
const oohs = [oohs4, ooh1, ooh2, oohTurn].join(' | ');
const bass = `F1!:2 . F1'  .:4  F1:2 . C2'  .:2 D2' C2' | Bb1!:2 .:2  .:3 Bb1'  Bb1:2 . F2'  .:2 C2' A1' | F1!:2 . F1'  .:4  F1:2 . C2'  .:2 D2' C2' | Bb1!:2 .:2  .:3 Bb1'  Bb1:2 . F2'  .:2 C2' A1'
  | F1!:2 . F1'  .:4  F1:2 . C2'  . Eb2' D2' C2' | Bb1!:2 .:2  .:3 Bb1'  Bb1:2 . F2'  .:2 Bb1' G#1' | A1!:2 . A1'  .:3 A1'  D2!:2 . D2'  . F#2' A2' F#2' | G1!:2 . G1'  .:3 G1'  C2!:2 . C2'  . E2' D2' C2'`;
// piano pushing against the beat, only for the big choruses
const chop2 = (c, d) => `.:3 ${c}'  .:4  . ${d}' .:2  .:2 ${d}' .`, chop = (c) => chop2(c, c);
const F9 = '[A3 Eb4 G4]', Bb13 = '[Ab3 D4 F4]';
const piano = [chop(F9), chop(Bb13), chop(F9), chop(Bb13), chop(F9), chop(Bb13), chop2('[G3 C4 E4]', '[F#3 C4 D4]'), chop2('[F3 Bb3 D4]', '[E3 Bb3 D4]')].join(' | ');

export default {
  title: 'Everybody on the Podium', bpm: 106, swing: 0.15, key: 'F', scale: 'major', gain: 0.74, pump: 0.12,
  tracks: {
    drums: { kit: 'stomp', gain: 0.95 },
    snare: { kit: 'dry', gain: 0.9, late: 0.006 },
    claps: { kit: 'dry', gain: 1.35, late: 0.004 },
    perc: { kit: 'dry', gain: 1 },
    bass: { inst: 'finger', gain: 0.6, drive: 3, cut: [900, 3400], eq: [[44, -4, 1], [120, 4, 0.7], [500, 8, 0.6]] },
    horns: { inst: 'brass', gain: 0.7, pan: -0.06, rev: 0.06 },
    voices: { inst: 'ooh', gain: 0.66, pan: 0.1, rev: 0.12, dly: 0.08 },
    clav: { inst: 'clav', gain: 0.6, pan: 0.35, rev: 0.03 },
    sax: { inst: 'sax', gain: 0.75, pan: -0.12, rev: 0.12, dly: 0.12, late: 0.008 },
    piano: { inst: 'piano', gain: 0.62, pan: -0.35, rev: 0.06 },
    keys: { inst: 'epiano', gain: 0.42, pan: -0.15, rev: 0.14, chorus: 0.7 },
    vibes: { inst: 'vibes', gain: 0.75, pan: 0.15, rev: 0.2, dly: 0.16 },
  },
  patterns: {
    stomp1: { k: 'X..x....X..x....' }, stomp2: { k: 'X......xX....x..' }, stomp4: { k: 'X..x....X.x.....' }, party: { k: 'X..x....X..x....', im: 'x...............' }, open: { k: 'XX.x............', im: 'x...............', C: 'X...............' },
    bare1: { k: 'X..x...x..x.....' }, bare2: { k: 'X..x......xx....' }, stop: { k: 'X..x............' }, soft: { k: 'x......x..x.....' }, lift: { k: 'X..X..X.X..X..X.' },
    back: { s: '....X.......X...' }, back2: { s: '....X..o....X..o' }, fill: { s: '....X..o.oxxX.xx' }, stopFill: { s: 'X..X........xxXX' }, liftSn: { s: 'X..X..X.X..XxxXX' },
    // the clap in the gap of the riff is part of the hook
    clap1: { c: '....X.....X.X...' }, clap2: { c: '....X.......X.XX' }, clapOff: { c: '....X.......X...' }, clapAll: { c: '....X.....X.X...', n: '....x.......x...' }, clapStop: { c: 'X..X......X.X.X.' }, clapLift: { c: 'X..X..X.X..X..X.' },
    cow1: { cb: '..x...x....x....', tb: '..o...o...o...o.' }, cow2: { cb: '..x...x..x....x.', tb: '..o...o...o...o.' },
    tamb1: { cb: '..x...x....x....', tb: 'o.xoo.xoo.xoo.xo' }, tamb2: { cb: '..x...x..x....x.', tb: 'o.xoo.xoo.xoo.xo' },
    conga1: { ch: '..x..x........x.', cl: '.........xx.....', wb: '.............x.x' }, conga2: { ch: '..x..x....x.....', cl: '.......x.....xx.', wb: '................' },
    snaps: { n: '....X.......X...', wb: '..o....o..o....o', sh: 'x.X.x.X.x.X.x.Xo' }, crash: { C: 'X...............', tb: 'o.xoo.xoo.xoo.xo' },

    // ---- the big chorus, and the same a whole step up
    ooh1, oohs4, oohTurn, riff4, turn, riff, riffG: up(riff), oohs, oohsG: up(oohs), bassA: bass, bassG: up(bass), piano, pianoG: up(piano),

    // ---- intro: a stuttered first hit, stomps and claps alone, then the riff with a run-up
    introH: `[A4 C5 F5]!' [A4 C5 F5]' . [A4 C5 F5]' [C5 F5 A5]!:3v .:9 | .:16 | ${call} | ${reply}`,
    introB: `F1!' F1' . F1' F1!:3 .:9 | .:16 | F1!:2 .:6 F1:2 . C2'  . Eb2' D2' C2' | Bb1!:2 .:5 Bb1'  C2:2 . C2'  . E2' D2' C2'`,

    // ---- verse: clavinet and saxophone strut through the minor
    clavB: [`.:2 [A3 F4]' .:2 [C4 E4]' [A3 F4]' .:4 D4' . F4' .:2`, `.:2 [B3 F4]' .:2 [B3 E4]' [B3 F4]' .:4 D4' . E4' .:2`, `.:2 [A3 F4]' .:2 [C4 E4]' [A3 F4]' .:4 D4' . F4' .:2`, `.:2 [B3 F4]' .:2 [B3 E4]' [B3 F4]' .:4 D4' . E4' .:2`,
      `.:2 [A3 D4]' .:2 [C4 F4]' [A3 D4]' .:4 F4' . D4' .:2`, `.:2 [G3 E4]' .:2 [C4 G4]' [G3 E4]' .:3 [F#3 C4]' .:2 [F4 C5]' .:2`, `.:2 [Bb3 D4]' .:2 [D4 F4]' [Bb3 D4]' .:4 A3' . D4' .:2`, `[Bb3 D4 F4]!' .:2 [Bb3 D4 F4]!' .:12`].join(' | '),
    saxB: `.:10 A4' C5'  D5!:3 . | . F5' E5' D5'  .:2 B4:2  .:8 | .:10 A4' C5'  D5!:2 F5:2 | . A5' G5' F5'  .:2 D5:2  E5:5 .:3
      | ^D5!:3 F5:3 A5:4  G5:2 F5:2 .:2 | E5:3 G5:3 C6:2  ^A5!:3 .  F#5' A5' C6:2 | Bb5!:6 A5:2  G5:2 F5:2 D5:4 | G5!' .:2 G5!' .:12`,
    bassB: `D2!:2 . D2'  .:3 D2'  . C2:2 .  . F2' D2' C2' | G1!:2 . G1'  .:3 G1'  . F2:2 .  . D2' B1' C#2' | D2!:2 . D2'  .:3 D2'  . C2:2 .  . F2' D2' C2' | G1!:2 . G1'  .:3 G1'  . F2:2 .  . D2' C2' B1'
      | Bb1!:2 . Bb1'  .:3 Bb1'  . F2:2 .  . D2' C2' Bb1' | A1!:2 . A1'  .:3 A1'  D2!:2 . D2'  . F#2' A2' F#2' | G1!:2 . G1'  .:3 G1'  . D2:2 .  . F2' D2' Db2' | C2!' .:2 C2!' .:12`,

    // ---- break: everybody stamps and sings, nothing else
    chant: `.:2 [A4 C5 F5]!:2-  . [C5 Eb5 G5]'  [C5 F5 A5]!:3- .:7 | .:2 [C5 F5 Ab5]!' [C5 F5 Ab5]'  .:2 [Bb4 D5 G5]!:3- .:7 | .:2 [A4 C5 F5]!:2-  . [C5 Eb5 G5]'  [Eb5 G5 C6]!:3- .:7 | .:2 [D5 G5 Bb5]!' [D5 G5 Bb5]'  .:2 [C5 F5 G5]!:3- .:7`,
    // the voices take the riff over from the horns for two bars
    swap: `[A4 C5 F5]!' .:4 [Bb4 Eb5 G5]'  [C5 F5 A5]!:3- .:7 | .:2 [C5 F5 Ab5]!' [C5 F5 Ab5]'  .:2 [Bb4 D5 G5]!:3- .:7`,
    pickup: `.:16 | .:16 | .:16 | .:8  C2!:2 . C2'  . E2' D2' C2'`,

    // ---- the soft one: far-off chords, and the riff remembered on vibraphone
    vibC: `F5!' .:4 G5'  Ab5:6 .:4 | .:2 F5' F5'  .:2 Eb5:6 .:4 | Db5!' .:4 Eb5'  F5:6 .:4 | .:2 Eb5' Eb5'  .:2 C5:6 .:4 | F5!' .:4 G5'  Ab5:2 C6:4 .:4 | .:2 Bb5' Bb5'  .:2 G5:6 .:4 | Db5!' .:4 F5'  Ab5:2 C6:4 .:4 | .:16`,
    keysC: `[Ab3 C4 Db4 F4]!:4 .:6 [Ab3 C4 F4]:3 .:3 | [G3 Bb3 D4 Eb4]:4 .:6 [G3 Bb3 Eb4]:3 .:3 | [F3 Ab3 C4 Db4]:4 .:6 [F3 Ab3 Db4]:3 .:3 | [G3 Bb3 C4 Eb4]:4 .:6 [G3 C4 Eb4]:3 .:3
      | [Ab3 C4 Db4 F4]!:4 .:6 [Ab3 C4 F4]:3 .:3 | [G3 Bb3 D4 Eb4]:4 .:6 [G3 Bb3 Eb4]:3 .:3 | [F3 Ab3 C4 Db4]:4 .:6 [F3 Ab3 Db4]:3 .:3 | [G3 C4 E4 A4]!' .:2 [G3 C4 E4 A4]' .:2 [F#3 C4 E4 A4]!' .  [F#3 C4 E4 A4]' .:2 [F#3 C4 E4 A4]!' .:4`,
    bassC: `Db2!:4 .:3 Db2'  .:2 Ab1:2  Db2' . C2' . | C2!:4 .:3 C2'  .:2 G1:2  C2' . B1' . | Bb1!:4 .:3 Bb1'  .:2 F1:2  Bb1' . A1' . | Ab1!:4 .:3 Ab1'  .:2 Eb2:2  Ab1' . C2' .
      | Db2!:4 .:3 Db2'  .:2 Ab1:2  Db2' . C2' . | C2!:4 .:3 C2'  .:2 G1:2  C2' . B1' . | Bb1!:4 .:3 Bb1'  .:2 F1:2  Bb1' . C2' C#2' | D2!' .:2 D2' .:2 D2!' .  D2' .:2 D2!' .:4`,
    oohC: `.:10 [F4 Ab4 C5]:4- .:2 | .:16 | .:10 [F4 Ab4 C5]:4- .:2 | .:16 | .:10 [F4 Ab4 C5]:4- .:2 | .:10 [G4 Bb4 Eb5]:4- .:2 | .:10 [F4 Ab4 Db5]:4- .:2 | [G4 C5 E5]!' .:2 [G4 C5 E5]' .:2 [A4 C5 F#5]!' .  [A4 C5 F#5]' .:2 [A4 C5 F#5]!:3v .:2`,

    // ---- tag: four bars home to the first key
    tagH: `[E5 G5 B5]!' .:4 [D5 G5 B5]'  [E5 G5 C6]!:3 .:7 | .:2 [D5 F#5 A5]' [D5 F#5 A5]'  .:4  [D5 G#5 B5]!' .:2 [D5 G5 B5]!:3v .:2 | [C5 E5 A5]!' .:2 [C5 E5 A5]'  .:4  [C5 G5 A5]!' .:2 [D5 G5 A5]'  .:4 | [D5 F5 Bb5]!' .:2 [D5 F5 Bb5]'  .:4  [Bb4 E5 A5]!:4v .:4`,
    tagB: `C2!:2 . C2'  .:4  C2:2 . G2'  . E2' D2' C2' | B1!:2 . B1'  .:3 B1'  E2!:2 . E2'  . G#2' E2' B1' | A1!:2 . A1'  .:3 A1'  D2!:2 . D2'  . F#2' D2' C#2' | C2!:2 . C2'  .:3 C2'  C2!:2 . C2'  . E2' D2' C2'`,
    tagO: `.:10 [G4 B4 E5]' [B4 D5 G5]'  . [C5 E5 G5]:3- | .:4  [A4 D5 F#5]' . [A4 D5 F#5]:2-  .:8 | .:4  [G4 C5 E5]' . [G4 C5 E5]:2-  .:4  [G4 C5 E5]' . [G4 C5 E5]:2- | .:4  [F4 Bb4 D5]' . [F4 Bb4 D5]:2-  .:8`,
    tagP: [chop('[G3 C4 E4]'), chop2('[A3 D4 F#4]', '[G#3 D4 G4]'), chop2('[G3 C4 E4]', '[G3 C4 E4]'), chop2('[F3 Bb3 D4]', '[E3 Bb3 D4]')].join(' | '),
  },
  form: [
    { name: 'intro', chords: 'F9 | F9 | F9 | Bb13 C13', play: { drums: ['open', 'bare1', 'stomp1', 'stomp4'], snare: [null, 'back', 'back', 'fill'], claps: ['clapStop', 'clap2', 'clap1', 'clap2'], perc: [null, null, 'cow1', 'cow2'], horns: 'introH', bass: 'introB', voices: [null, null, 'ooh1', null] } },
    { name: 'A', chords: 'F9 | Bb13 | F9 | Bb13 | F9 | Bb13 | Am7 D7#9 | Gm9 C13', play: { drums: ['party', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp4'], snare: ['back', 'back2', 'back', 'back2', 'back', 'back2', 'back', 'fill'], claps: ['clap1', 'clap2', 'clap1', 'clap2', 'clap1', 'clap2', 'clapOff', 'clapOff'], perc: ['cow1', 'cow2'], bass: 'bassA', horns: 'riff', voices: 'oohs' } },
    { name: 'B', chords: 'Dm9 | G13 | Dm9 | G13 | Bbmaj9 | Am7 D7#9 | Gm9 | C9sus4', play: { drums: ['stomp1', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stop'], snare: ['back', 'back2', 'back', 'back2', 'back', 'back2', 'back', 'stopFill'], claps: [...Array(7).fill('clapOff'), 'clapStop'], perc: ['conga1', 'conga2', 'conga1', 'conga2', 'conga1', 'conga2', 'conga1', null], bass: 'bassB', clav: 'clavB', sax: 'saxB' } },
    { name: 'break', chords: 'F9 | Bb13 | F9 | C9sus4', play: { drums: ['party', 'bare2', 'bare1', 'stop'], snare: ['back', 'back', 'back', 'fill'], claps: ['clapAll', 'clap2', 'clapAll', 'clap2'], voices: 'chant', bass: 'pickup' } },
    { name: 'A2', chords: 'F9 | Bb13 | F9 | Bb13 | F9 | Bb13 | Am7 D7#9 | Gm9 C13', play: { drums: ['party', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp4'], snare: ['back', 'back2', 'back', 'back2', 'back', 'back2', 'back', 'fill'], claps: ['clap1', 'clap2', 'clap1', 'clap2', 'clap1', 'clap2', 'clapOff', 'clapOff'], perc: ['tamb1', 'tamb2'], bass: 'bassA', horns: ['riff4', null, null, 'turn'], voices: ['oohs4', 'swap', 'oohTurn'], piano: 'piano' } },
    { name: 'soft', chords: 'Dbmaj9 | Cm9 | Bbm9 | Abmaj9 | Dbmaj9 | Cm9 | Bbm9 | Am7 D13', play: { drums: [...Array(7).fill('soft'), 'lift'], snare: [...Array(7).fill(null), 'liftSn'], claps: [...Array(7).fill(null), 'clapLift'], perc: [...Array(7).fill('snaps'), null], bass: 'bassC', keys: 'keysC', vibes: 'vibC', voices: 'oohC' } },
    { name: 'final', chords: 'G9 | C13 | G9 | C13 | G9 | C13 | Bm7 E7#9 | Am9 D13 | Cmaj9 | Bm7 E7#9 | Am9 D9sus4 | Bb C13', play: {
      drums: ['party', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp2', 'stomp1', 'stomp4', 'party', 'stomp1', 'stomp1', 'stomp4'], snare: ['back', 'back2', 'back', 'back2', 'back', 'back2', 'back', 'fill', 'back', 'back', 'back', 'fill'],
      claps: ['clap1', 'clap2', 'clap1', 'clap2', 'clap1', 'clap2', 'clapOff', 'clapOff', 'clap1', 'clapOff', 'clapOff', 'clapOff'], perc: ['crash', 'tamb2', 'tamb1', 'tamb2', 'tamb1', 'tamb2', 'tamb1', 'tamb2', 'crash', 'tamb1', 'tamb1', 'tamb1'],
      bass: ['bassG', 'tagB'], horns: ['riffG', 'tagH'], voices: ['oohsG', 'tagO'], piano: ['pianoG', 'tagP'] } },
  ],
  loop: 'A', final: 'final',
};
