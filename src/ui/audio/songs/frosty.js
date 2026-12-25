// Frosty Peaks: an icy, minimal two-step. A music box plays one crooked little riff against a hard dry beat, icicles drip
// in the gaps, and warm chords slide about underneath while the riff stays put. It opens up into disco at the drop.
// The whole song is built on the riff's rhythm, off the beat: ..xx.x.x..x.  The bass, chords and drips stay out of its way.

/** Lays a rhythm over a row of voicings, one per bar ('a / b' changes halfway). X accent, x hit, o ghost, - hold, n next bar's chord. */
const comp = (rhythm, ...bars) => bars.map((bar, i) => {
  const at = (b, s) => { const h = b.split('/'); return h[Math.floor((s * h.length) / 16)].trim(); }, r = rhythm.split('|');
  return r[i % r.length].replace(/(.)(-*)/g, (_, c, hold, s) => {
    const len = 1 + hold.length;
    if (c === '.') return `.:${len} `;
    return `[${c === 'n' ? at(bars[(i + 1) % bars.length], 0) : at(bar, s)}]${c === 'X' ? '!' : c === 'o' ? ',' : ''}${hold ? '' : "'"}:${len} `;
  });
}).join('| ');
/** Half a bar of bouncing bass: root, octave, octave, and a step towards the next chord. Beat two is left to the kick. */
const hop = (r, o, x) => `${r}! . ${o}' ${r},  . ${o}' . ${x}'`;

// one voicing per bar: a dark vamp with a surprise in its last bar, and the lift it opens into
const VAMP = ['F3 Bb3 D4 A4', 'F3 Bb3 D4 A4', 'G3 Bb3 D4 F4', 'G3 C4 D4 Bb4'];
const LIFT = ['G3 Bb3 D4 F4', 'F3 A3 C4 E4 / F3 B3 Eb4 G4', 'G3 Bb3 D4 Eb4 / G3 Bb3 Eb4 F4', 'A3 C4 D4 F4'];

const bars = (text, from, to) => text.split('|').slice(from, to).join('|');
const twoBars = (text) => bars(text, 0, 1) + '|' + bars(text, 3, 4);
// the riff: a grace note, a leap of a fifth, one more up, then tumbling down past where it began; the bass leaves beat one open every other bar
const RIFF = `. . G5' D6!  . F6' . C6'  . . Bb5:3 .:3 | . . G5' D6!  . F6' . G6'  . . F6' .  D6' . . . | . . G5' D6!  . F6' . C6'  . . Bb5:3 .:3 | . . G5' D6!  . F6' . C6'  Eb6' . C6' .  Bb5' . G5' .`;
const BASS = `G1!:3 .  . . G2' .  . G2, G1:2  . D2' F2' G2' | . . . G1!:2 . G2' .  . G2, G1:2  . Bb1' D2' . | Eb2!:3 .  . . Eb3' .  . Eb3, Eb2:2  . Bb1' D2' Eb2' | . . . Ab1!:2 . Ab2' .  Eb2' . Ab1:2  . Eb2' D2' F#1'`;
const DISCO = ['Eb2 Eb3 Bb2', 'Eb2 Eb3 D2', 'D2 D3 A2', 'G1 G2 B1', 'C2 C3 G2', 'F1 F2 A1', 'Bb1 Bb2 F2', 'Bb1 Bb2 D2'].map((h, i) => (i % 2 ? '  ' : i ? ' | ' : '') + hop(...h.split(' '))).join('');

export default {
  title: 'Snow Globe Disco', bpm: 128, swing: 0.2, key: 'Bb', scale: 'major', gain: 0.77, pump: 0.22, pumpSteps: 2, echo: { steps: 3, feedback: 0.3, lp: 4200 },
  tracks: {
    drums: { kit: 'dry', gain: 1.15, eq: [[60, -1, 0.8], [9500, -6, 0.5]] },
    drips: { kit: 'dry', gain: 1.4, dly: 0.12 },
    sleigh: { kit: 'dry', gain: 0.8, rev: 0.06 },
    bass: { inst: 'moog', gain: 1.5, hp: 40, lp: 2800, late: 0.004, eq: [[90, 2, 0.8], [500, 4, 0.8]] },
    ep: { inst: 'epiano', gain: 0.62, pan: -0.22, rev: 0.08, hp: 160, chorus: 0.5 },
    box: { inst: 'musicbox', gain: 0.54, pan: 0.06, rev: 0.08, dly: 0.08 },
    glock: { inst: 'glock', gain: 0.3, pan: 0.12, rev: 0.1 },
    blip: { inst: 'blip', oct: -1, gain: 0.62, pan: -0.08, rev: 0.04 },
    flute: { inst: 'flute', gain: 0.95, rev: 0.16, dly: 0.12 },
    oohs: { inst: 'ooh', gain: 0.9, rev: 0.2, dly: 0.08 },
    piano: { inst: 'piano', gain: 0.95, pan: 0.2, rev: 0.06, hp: 220 },
    conga: { kit: 'dry', gain: 0.75, rev: 0.05, layer: 'heat' },
    chat: { inst: 'blip', gain: 0.42, pan: 0.45, dly: 0.14, layer: 'heat' },
    party: { kit: 'dry', gain: 0.75, rev: 0.06, layer: 'final' },
    shine: { inst: 'glock', gain: 0.26, pan: -0.4, rev: 0.2, dly: 0.2, layer: 'final' },
  },
  patterns: {
    // ---- the beat: kicks at odd moments, the crack always on two and four
    go: { k: 'X.xX......x.....', s: '....X.......X...', c: 'X...X.......X...', h: '......x...x..ox.', C: 'X...............' },
    step: { k: 'X.........x..x..', s: '....X.......X..o', c: '............X...', h: '..x..ox...x..ox.' },
    step2: { k: 'X..x......x.....', s: '....X..o....X...', c: '............X...', h: '..x..ox...x...x.' },
    step3: { k: 'X..x...x..x...x.', s: '....X..o.o..X...', c: '....X.......X...', h: '..x..ox..ox..ox.' },
    trip: { k: 'X.........x.....', s: '....X.......X.dX', c: '....X.......X..X', h: '..x..ox.........' },
    snaps: { k: 'X.........x.....', n: '....X.......X...', r: '.......o.......o', h: '..x..ox...x..ox.' }, snaps2: { k: 'X..x......x.....', n: '....X.......X..x', r: '.......o........', h: '..x..ox...x...x.' },
    stop: { k: 'X......x..X.....', s: '....X.....X.....', c: '....X.....X.....', h: '..x..ox.........' }, // and a beat of nothing but drips
    clap1: { k: 'X......X..X.....', s: '....X..o....X..o', c: '....X.......X...' }, clap2: { k: 'X..X......X.....', s: '....X..o.o..X...', c: '....X.......X..X' },
    heart: { k: 'x..x............', n: '........x.......' },
    build: { k: 'X...X...X...X...|X...X...X...X...|X.X.X.X.X.X.X.X.|X..X..X.X.......', c: '....x.......x...|....x.......x...|....x...x...x...|x..x..x.X.......', s: '................|........o.o.o.o.|x.o.x.o.x.o.x.o.|x..x..x.X.......' },
    disco: { k: 'X...X...X...X...', s: '....X.......X..o', c: '....X.......X...', o: '..x...x...x...x.', C: 'X...............' },
    disco1: { k: 'X...X...X...X...', s: '....X.......X..o', c: '....X.......X...', o: '..x...x...x...x.' },
    disco2: { k: 'X...X...X..xX...', s: '....X..o....X...', c: '....X.......X..x', o: '..x...x.......x.' },
    discoStop: { k: 'X...X...X.......', s: '....X...x.xxX...', c: '....X.......X...', o: '..x...x.........' },
    // ---- icicles: tongue clicks and cheek pops drip where the riff rests, and once play its rhythm themselves
    drip: { tc: '...........x.x..', mp: '..............x.' }, drip2: { tc: '..............x.', mp: '...............x' },
    knock: { wb: '..xx.x.x..x.....', tc: '...........x.x..', mp: '..............x.' }, last: { tc: '............x.x.', mp: '.............x.x' },
    bells: { sl: '....x.......x...' }, bells2: { sl: 'x.o.x.o.x.o.x.o.' },
    congas: { ch: '..x..x....x..x.x', cl: 'x......x.x......' }, congas2: { ch: '..x..x.x..x.x...', cl: 'x........x....xx' },
    ride: { R: 'x.x.x.x.x.x.x.x.', tb: '....X.......X..x' },

    // ---- the riff and what it turns into
    riff: RIFF,
    riffStop: `. . G5' D6!  . F6' . C6'  D6' . Bb5! .  .:4`,
    riff2: twoBars(RIFF), riffI: bars(RIFF, 0, 3),
    lift: `. . G5' D6!  . F6' . C6'  . . Bb5:3 .:3 | . . A5' C6!  . E6' . D6'  . . B5:3 .:3 | . . G5' Eb6!  . G6' . D6'  . . C6:3 .:3 | . . F5' D6!  . F6' . C6'  . . A5' C6'  . D6' . .`,
    climb: `. . G5' D6!  . G6' . Eb6'  .:8 | . . A5' D6!  . A6' . F6'  .:8 | . . Bb5' F6!  . Bb6' . G6'  . . Bb5' F6!  . Bb6' . G6' | C6! . . C6!  . . C6! .  F6! .:7`,
    lull: `. . F5' Db6  . F6' . Bb5'  . . Ab5:3 .:3 | . . G5' Eb6  . G6' . C6'  . . Bb5:3 .:3 | . . G5' D6  . F6' . C6'  . . Bb5:3 .:3 | . . G5' Eb6  . F6' . C6'  . . Bb5:3 .:3`,

    // ---- bass
    bassA: `G1!:3 .  . . G2' .  . . G1:2  . D2' F2' . | . . . G1!:2 . G2' .  . . G1:2  . Bb1' D2' . | Eb2!:3 .  . . Eb3' .  . . Eb2:2  . Bb1' D2' . | . . . Ab1!:2 . Ab2' .  . . Ab1:2  . Eb2' D2' F#1'`,
    bassI: bars(BASS, 0, 3), bassStop: `. . . Ab1!:2 . Ab2' .  Eb2' . Ab1! .  .:4`,
    bassA2: BASS,
    bassB: `C2!:5 . C3' .  . . G2:2  . Bb1' C2' . | . . . D2!:2 . D3' .  . . A2:2  . F2' A2' . | Eb2!:5 . Eb3' .  . . Bb2:2  . G2' Eb2' . | . . . F2!:2 . F3' .  . . C3:2  . Eb2' F2' .
      | G1!:5 . G2' .  . . D2:2  . Bb1' G1' . | . . . C2!:2 . C3' .  . . G2:2  . E2' C2' . | Eb2!:5 . Eb3' .  . . Bb2:2  . Gb2' Eb2' . | . . . F2!:2 . F3' .  F2' .:7`,
    bassS: 'Gb2:10 .:6 | Ab1:10 .:6 | Eb2:10 .:6 | F2:10 .:6',
    bassU: `C2! . C2' .  C2' . C2' .  C2' . C2' .  C2' . C2' . | D2! . D2' .  D2' . D2' .  D2' . D2' .  D2' . D2' . | Eb2! . Eb2' .  Eb2' . Eb2' .  Eb2' . Eb3' .  Eb2' . Eb3' . | F2! . . F2!  . . F2! .  F1!:2 .:6`,
    bassD: DISCO, bassD3: bars(DISCO, 0, 3), bassDs: `${hop('Bb1', 'Bb2', 'F2')}  Bb1! .:7`,

    // ---- chords: few, warm, and early
    epA: comp('X--...........n.|..........x-....', ...VAMP),
    epB: comp('X----.........n.|..........x---..', 'Eb3 G3 Bb3 D4', 'F3 A3 C4 E4', 'G3 Bb3 D4 F4', 'G3 Bb3 C4 Eb4', 'F3 Bb3 D4 A4', 'E3 Bb3 D4 G4', 'Eb3 Gb3 Bb3 C4', 'G3 Bb3 C4 Eb4'),
    epS: '[F3 Bb3 Db4 Ab4]:12 .:4 | [G3 C4 Eb4 Bb4]:12 .:4 | [G3 Bb3 D4 F4]:12 .:4 | [G3 Bb3 C4 Eb4]:12 .:4',
    pianoI: comp('X.xX....x..x....|X.......x..x..x.|X.......x..x....', ...VAMP.slice(0, 3)),
    pianoStop: '[G3 C4 D4 Bb4]!:3 .:7 [G3 C4 D4 Bb4]! .:5',
    pianoD: comp('X.......x..x....|X.......x..x..n.', ...LIFT),
    pianoR: comp('..oX.x.x..x.....|..oX.x.x..x..x..', ...LIFT), // the whole band on the riff's rhythm
    pianoU: comp('X.......x.......|X.......x.......|X...x...x...x...|X..X..X.X.......', 'Eb4 G4 Bb4 D4', 'F4 A4 C4 D4', 'F4 Bb4 D4 Eb4', 'F4 Bb4 C4 Eb4'),
    chatA: comp('.x..x......x....|.x..x....x......', 'D4', 'D4', 'D4', 'C4'), chatD: comp('.x..x...x....x..', 'G4', 'A4 / B4', 'G4 / F4', 'F4'),

    // ---- a second tune, cut from the same rhythm
    tune: `.:2 G5' Bb5:2 . G5' .  F5' . Eb5:3 .:3 | .:2 F5' A5:2 . F5' .  D5:6 .:2 | .:2 G5' Bb5:2 . D6' .  C6' . Bb5:3 .:3 | C6:6 .:4  Bb5:2 C6:3 .
      | D6!:5 . Bb5' .  A5' . Bb5' D6:5 | ^E6!:5 . D6' .  C6' . Bb5:4 .:2 | Eb6!:4 . C6' . Bb5'  . Gb5:4 .:3 | C6:7- .:9`,
    oohB: `[A4 D5],:10 .:6 | [Bb4 D5],:10 .:6 | [Bb4 C5],:10 .:6 | [Bb4 Eb5],:7 .:9`,
    oohA: `.:16 | .:13 [A4 D5]' . [Bb4 D5]' | .:16 | .:13 [G4 C5]' . [G4 C5]'`,
    oohD: `.:16 | .:12 .  [G4 B4]!' . . | .:16 | .:16`, oohE: `.:12 . [G4 D5]!:2 . | .:12 . [G4 B4 Eb5]!:2 . | .:12 . [Bb4 Eb5]!:2 . | .:16`,
    oohS: '[F4 Bb4 Db5],:12 .:4 | [G4 C5 Eb5],:12 .:4 | [G4 Bb4 D5],:12 .:4 | [G4 Bb4 C5],:10 .:6',
    shineD: `.:12 F6' G6' Bb6' . | .:12 . D6' F6' . | .:12 G6' Bb6' C7' . | .:12 . . F6' A6'`,
  },
  form: [
    { name: 'intro', chords: 'Gm9 | % | Ebmaj9 | Abmaj9#11', play: { drums: ['go', 'step2', 'step3', 'stop'], drips: ['drip', 'drip2', 'drip', 'last'], bass: ['bassI', 'bassStop'], piano: ['pianoI', 'pianoStop'], box: ['riffI', 'riffStop'], glock: ['riffI', 'riffStop'], blip: ['riffI', 'riffStop'], conga: ['congas', 'congas2'] } },
    { name: 'A', bars: 8, chords: 'Gm9 | % | Ebmaj9 | Abmaj9#11', play: { drums: ['step', 'step2', 'step', 'step2', 'step', 'step2', 'step', 'trip'], drips: ['drip', 'drip2'], sleigh: [null, null, null, null, 'bells', 'bells', 'bells', 'bells'], bass: 'bassA', ep: [null, null, null, null, 'epA'], box: 'riff', glock: 'riff', conga: ['congas', 'congas2'], chat: 'chatA', party: 'ride' } },
    { name: 'B', chords: 'Cm9 | Dm9 | Ebmaj9 | F9sus4 | Gm9 | C9 | Ebm6 | F9sus4', play: { drums: ['snaps', 'snaps2', 'snaps', 'snaps2', 'step', 'step2', 'step', 'stop'], drips: [...Array(7).fill(null), 'last'], bass: 'bassB', ep: 'epB', flute: 'tune', oohs: [null, null, null, null, 'oohB'], conga: ['congas', 'congas2'], party: 'ride' } },
    { name: 'A2', bars: 8, chords: 'Gm9 | % | Ebmaj9 | Abmaj9#11', play: { drums: ['step3', 'step2', 'step3', 'step2', 'step3', 'step2', 'step3', 'trip'], drips: ['drip', null], sleigh: 'bells', bass: 'bassA2', ep: 'epA', blip: 'riff', box: [null, null, null, null, 'riff'], oohs: 'oohA', conga: ['congas', 'congas2'], chat: 'chatA', party: 'ride' } },
    { name: 'dry', chords: 'Gm9 | % | Ebmaj9 | Abmaj9#11', play: { drums: ['clap1', 'clap2', 'clap1', null], drips: ['knock', 'knock', 'drip', null], box: [null, null, 'riff2'], blip: [null, null, 'riff2'], conga: ['congas', 'congas2'] } },
    { name: 'snow', chords: 'Gbmaj9 | Abmaj9 | Ebmaj9 | F9sus4', play: { drums: 'heart', sleigh: 'bells2', bass: 'bassS', ep: 'epS', oohs: 'oohS', box: 'lull' } },
    { name: 'build', chords: 'Cm9 | Dm7 | Ebmaj9 | F9sus4', play: { drums: 'build', drips: [null, null, null, 'last'], bass: 'bassU', piano: 'pianoU', box: 'climb', glock: 'climb' } },
    { name: 'drop', bars: 8, chords: 'Ebmaj9 | Dm9 G7#5 | Cm9 F13sus4 | Bbmaj9', play: { drums: ['disco', 'disco2', 'disco1', 'disco2', 'disco1', 'disco2', 'disco1', 'discoStop'], sleigh: 'bells', bass: 'bassD', piano: 'pianoD', box: 'lift', glock: 'lift', blip: 'lift', oohs: 'oohD', conga: ['congas', 'congas2'], chat: 'chatD', party: 'ride', shine: 'shineD' } },
    { name: 'drop2', bars: 8, chords: 'Ebmaj9 | Dm9 G7#5 | Cm9 F13sus4 | Bbmaj9', play: { drums: ['disco', 'disco2', 'disco1', 'discoStop'], sleigh: 'bells2', bass: ['bassD3', 'bassDs'], piano: 'pianoR', box: 'lift', glock: 'lift', oohs: 'oohE', conga: ['congas', 'congas2'], chat: 'chatD', party: 'ride', shine: 'shineD' } },
  ],
  loop: 'A', final: 'drop',
};
