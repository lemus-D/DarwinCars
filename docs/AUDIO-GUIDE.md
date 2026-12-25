# Audio guide

All music and sound is computed in the browser. There are no audio files to load or license.

```
src/ui/sound.js        what the rest of the game calls: sound.music('neon'), sound.boost(), sound.finalLap()...
src/ui/audio/
  synth.js             instruments and drums, as plain sample arrays
  score.js             reads the song notation below, and checks it
  player.js            plays a song: schedules notes ahead of time, mixes tracks, fades layers in and out
  mixer.js             volumes, reverb, compressor, limiter
  songs/<course>.js    one file per song
  fx.js                one-shot sound effects        voices.js   what the racers shout
  loops.js, drive.js   running sounds: engines, tyres, wind, water, rivals, course ambience
  bank.js, make.js     compute sounds in a worker and keep them ready
tools/audio/render.mjs records any song or sound to WAV and measures it
src/dev/audio.html     audio bench: `npm run dev`, then open /dev/audio.html and click things
```

## Songs

A song is one object. `songs/meadow.js` is a complete example.

| Field | |
|---|---|
| `bpm`, `swing` | 0 straight, 0.12-0.2 light swing, 0.33 triplet shuffle. `swingUnit: 2` swings eighths instead of sixteenths |
| `key`, `scale` | e.g. `'G'`, `'major'`. Effects such as the item pickup are tuned to `key` |
| `gain` | trim for the whole song, so every song is equally loud |
| `pump`, `pumpSteps` | how much each kick ducks the other tracks (0-0.6), and for how many sixteenths |
| `echo` | `{ steps, feedback, lp }`: the ping-pong delay used by `dly`, in sixteenths |
| `tracks` | the band, see below |
| `patterns` | the parts, by name |
| `form` | the arrangement: `{ name, bars, chords, play: { track: pattern or [patterns] } }`. Patterns repeat to fill the section; `null` in a list rests one bar |
| `loop`, `final` | section the song loops back to, and the one it jumps to for the final lap (8% faster, a semitone up) |

**Tracks**: `{ inst }` or `{ kit }`, plus any of `gain`, `pan`, `rev`, `dly` (sends), `hp`, `lp`, `eq: [[hz, dB, q]]`, `drive`, `chorus`,
`wah: { f, depth, q, steps }`, `trem: { steps, depth }`, `autopan: { steps, depth }`, `flt: { f, env, dec, q }` (filter that snaps shut on each note),
`vib: { rate, depth }`, `strum` (seconds between chord notes), `dbl: [12]` (doubles at half level), `oct`, `atk`, `rel`, `gate`, `cut: [soft, hard]`,
`late` (seconds behind the beat; 0.008-0.015 on a snare or bass feels relaxed), `hum` (timing looseness), `tune` (drum speed), `duck: false` (ignore `pump`),
and `layer`:

- `base` (default) always plays, and must sound complete on its own.
- `heat` fades in when you are fighting for position, near the front, or boosting.
- `final` plays on the final lap only, on top of everything else.

**Notes**: tokens separated by spaces, counted in sixteenths. `|` marks bar lines; what's between two must add up to whole bars, or compiling fails with the place.

| | |
|---|---|
| `C4` `F#3` `Bb2` | one sixteenth |
| `C4:4` `C4:4/3` | longer; triplets |
| `[C4 E4 G4]:8` | a chord |
| `.` `.:4` | rest |
| `!` `,` | accent, ghost note |
| `'` `-` | staccato, legato |
| `~C4` `^C4` `C4:4v` | slide from the last note, scoop up into the note, fall off the end |

**Drums**: an object of lanes, one character per sixteenth: `x` hit, `X` accent, `o` ghost, `d` double, `t` triple, `.` rest. Spaces and `|` are ignored.
Lanes: `k` kick, `s` snare, `h` hat, `p` pedal hat, `o` open hat, `B` brush, `r` rim, `c` clap, `n` snap, `R` ride, `b` bell, `C` crash, `S` splash, `t1 t2 t3` toms,
`ch cl cs` congas, `bh bl` bongos, `ti` timbale, `sh` shaker, `tb` tambourine, `sl` sleigh bells, `cb` cowbell, `cv` clave, `wb` wood block, `tr` triangle, `gu` guiro, `sc` scratch, `ri` riser (2 s), `rv` reverse cymbal (1.5 s), `im` impact, `mp` cheek pop, `tc` tongue click.
Kits: `funk pop house electro dnb deep soft stomp`, and `dry` (hard, close, no room).

Instruments are listed in `INSTRUMENTS` in `synth.js`, with their range.

### Checking a song

```
node tools/audio/render.mjs lint neon                       # compiles? notes in their chords? what is unused?
node tools/audio/render.mjs song neon --bar A --seconds 15  # WAV + spectrogram + loudness in audio-out/
```

Targets at the default volume, for a full section: **-17 LUFS** (within 1), peaks under -4 dB. Bands compared with `bass`: `sub` -3 to +2, `lowmid` -4 to 0, `mid` -6 to -2,
`high` -13 to -7, `air` -20 to -12. Phone speakers play almost nothing under 200 Hz, so the bass line needs some life in `lowmid`.

### Taste

The soundtrack leans on modern minimal funk: a hard, dry beat and one syncopated riff that could carry the song alone, odd little percussion as a hook,
bouncy bass that leaves holes, a few jazzy chords, and sections that differ by what drops out. When a part doesn't make the groove better, take it out.
Everything is original: don't quote or approximate existing songs.

## Sound effects

`fx.js` and `voices.js` export objects of `name: { vol, n, vary, tuned, rev, make }`: loudness 0-1, how many variants, random pitch spread in semitones,
whether it follows the song's key (write it in C), reverb send 0-1, and `make(variant)`, which returns `{ ch: [Float32Array, ...] }` at 44100 Hz, mono or stereo.
`loops.js` exports `name: () => ({ ch, loop: [from, to] })` in seconds, with no seam.
