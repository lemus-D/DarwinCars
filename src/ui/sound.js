// Small synthesized sound effects and music (no audio files). Soft sine/triangle voices for the menus
// and stings, a little grit only for the race itself. Music is a tiny step sequencer: each course has
// its own key, tempo, chords and a seeded melody, so every track sounds different.
const NOTE = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319 };

export class Sound {
  constructor() {
    this.ctx = null; this.on = true; this.eng = null; this.pitch = 1;
    this.musicOn = true; this.musicVol = 1; this.sfxVol = 1; this.want = null; this.song = null; this.ducked = false;
  }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.sfxLevel();
    this.master.connect(this.ctx.destination);
    // one second of white noise, reused for splashes and whooshes
    const n = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, n, n);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = this.musicLevel();
    this.musicBus.connect(this.ctx.destination); // own path, so the sounds volume leaves music alone
    if (this.want) this.music(this.want, true);
  }
  sfxLevel() { return this.on ? 0.5 * this.sfxVol : 0; }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.sfxLevel(); return this.on; }
  /** Volumes from 0 to 1. */
  setVolumes(music, sfx) {
    this.musicVol = music; this.sfxVol = sfx; this.musicOn = music > 0;
    if (this.master) this.master.gain.setTargetAtTime(this.sfxLevel(), this.ctx.currentTime, 0.05);
    this.applyMusicLevel();
  }

  // one voice: soft attack, exponential tail
  tone(freq, dur, type = 'triangle', vol = 0.2, slide = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.03);
  }
  // filtered noise, optionally sweeping
  noise(dur, from, to, vol = 0.15, q = 1.2, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.02);
  }
  seq(notes, step = 0.09, type = 'triangle', vol = 0.18, dur = 0.22) {
    notes.forEach((n, i) => this.tone(typeof n === 'string' ? NOTE[n] : n, dur, type, vol, 0, i * step));
  }

  // ---- menus: soft plucks and bloops
  move() { this.tone(660, 0.07, 'sine', 0.09, 120); }
  ok() { this.tone(NOTE.E5, 0.12, 'triangle', 0.14); this.tone(NOTE.B4 * 2, 0.18, 'sine', 0.12, 0, 0.06); }
  back() { this.tone(520, 0.12, 'sine', 0.1, -170); }
  pick() { this.tone(NOTE.G5, 0.1, 'sine', 0.12); this.tone(NOTE.C6, 0.16, 'sine', 0.1, 0, 0.05); }
  beep(f, d) { this.tone(f, d, 'sine', 0.2); this.tone(f * 2, d * 0.6, 'triangle', 0.06); }
  go() { this.seq([NOTE.G5, NOTE.C6], 0.07, 'triangle', 0.2, 0.3); }

  // ---- items
  pickup() { this.tone(NOTE.E5, 0.1, 'sine', 0.14); this.tone(NOTE.A5, 0.16, 'sine', 0.14, 0, 0.07); }
  roll() { for (let i = 0; i < 7; i++) this.tone(480 + i * 70, 0.06, 'sine', 0.08, 0, i * 0.12); }
  boost() { this.tone(220, 0.45, 'sawtooth', 0.08, 520); this.noise(0.4, 600, 2400, 0.08, 0.8); }
  zap() { this.tone(1300, 0.28, 'triangle', 0.13, -950); this.tone(1900, 0.1, 'sine', 0.06, -1200); }
  hit() { this.tone(330, 0.5, 'triangle', 0.2, -240); this.tone(165, 0.3, 'sine', 0.14, -60, 0.05); }
  bump() { this.tone(150, 0.09, 'sine', 0.16, -40); }
  shield() { this.tone(NOTE.C5, 0.22, 'sine', 0.14, 400); this.tone(NOTE.G5, 0.3, 'sine', 0.1, 300, 0.08); }
  block() { this.tone(NOTE.E6, 0.18, 'sine', 0.16); this.tone(NOTE.C6, 0.3, 'triangle', 0.12, 0, 0.04); }
  bee() { // a tiny buzzing flutter
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), l = this.ctx.createOscillator(), lg = this.ctx.createGain(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 230; l.frequency.value = 38; lg.gain.value = 40;
    l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.05); g.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    o.connect(g); g.connect(this.master); o.start(t); l.start(t); o.stop(t + 0.75); l.stop(t + 0.75);
  }
  magnet() { for (let i = 0; i < 4; i++) this.tone(300 + i * 90, 0.12, 'sine', 0.12, 80, i * 0.07); }
  cloud() { this.seq([NOTE.G4, NOTE.E4, NOTE.D4, 233], 0.14, 'sine', 0.14, 0.3); }
  splash() { this.noise(0.45, 900, 3200, 0.2, 0.9); this.tone(420, 0.2, 'sine', 0.1, 260); }
  glide() { this.noise(0.8, 500, 3000, 0.1, 0.7); this.tone(NOTE.C5, 0.5, 'sine', 0.08, 500); }

  // ---- moves
  hop() { this.tone(300, 0.09, 'sine', 0.08, 220); }
  trick() { this.tone(NOTE.C5, 0.1, 'triangle', 0.12, 300); this.tone(NOTE.G5, 0.16, 'sine', 0.1, 400, 0.07); this.noise(0.3, 1200, 3600, 0.05, 0.8); }
  ring() { this.seq([NOTE.E5, NOTE.A5, NOTE.E6], 0.05, 'sine', 0.12, 0.18); }
  lob() { this.tone(240, 0.3, 'triangle', 0.1, 260); }
  boom() {
    this.noise(0.7, 900, 90, 0.35, 0.6);
    this.tone(120, 0.5, 'sine', 0.3, -80);
    this.tone(70, 0.6, 'triangle', 0.18, -30, 0.03);
  }
  rush() { this.seq([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], 0.05, 'triangle', 0.14, 0.2); this.noise(0.6, 800, 4000, 0.06, 0.7); }
  spring() { // boing
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), l = this.ctx.createOscillator(), lg = this.ctx.createGain(), g = this.ctx.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(520, t + 0.35);
    l.frequency.value = 18; lg.gain.value = 50; l.connect(lg); lg.connect(o.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.16, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(g); g.connect(this.master); o.start(t); l.start(t); o.stop(t + 0.55); l.stop(t + 0.55);
  }

  // ---- laps and finish
  lap() { this.seq([NOTE.C5, NOTE.E5, NOTE.G5], 0.08, 'triangle', 0.18, 0.2); this.tone(NOTE.C6, 0.3, 'sine', 0.08, 0, 0.26); }
  finalLap() { // a little fanfare, then a shimmer
    this.seq([NOTE.G4, NOTE.C5, NOTE.E5, NOTE.G5], 0.09, 'triangle', 0.2, 0.22);
    this.seq([NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6], 0.065, 'sine', 0.1, 0.2);
    this.tone(NOTE.C6, 0.6, 'triangle', 0.16, 0, 0.42); this.tone(NOTE.E6, 0.6, 'sine', 0.08, 0, 0.42);
  }
  finish() {
    this.seq([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6], 0.12, 'triangle', 0.2, 0.28);
    this.tone(NOTE.E6, 0.7, 'sine', 0.1, 0, 0.5);
  }
  cheer() { this.seq([NOTE.C5, NOTE.E5, NOTE.G5, NOTE.E5, NOTE.G5, NOTE.C6], 0.1, 'triangle', 0.16, 0.25); }
  wrong() { this.tone(310, 0.16, 'triangle', 0.12); this.tone(247, 0.22, 'triangle', 0.12, 0, 0.13); }

  // ---- engine: a mellow hum; `pitch` rises on the final lap
  engineStart() {
    if (!this.ctx || this.eng) return;
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 340; g.gain.value = 0.04;
    o.connect(f); f.connect(g); g.connect(this.master); o.start();
    this.eng = { o, g };
  }
  setPitch(p) { this.pitch = p; if (this.song) this.song.tempo = 1 + (p - 1) * 0.8; }
  engine(level, boosting) {
    if (!this.eng) return;
    const t = this.ctx.currentTime;
    this.eng.o.frequency.setTargetAtTime((55 + level * 110 + (boosting ? 40 : 0)) * this.pitch, t, 0.05);
    this.eng.g.gain.setTargetAtTime(0.025 + level * 0.035, t, 0.1);
  }
  engineStop() { if (this.eng) { this.eng.o.stop(); this.eng = null; } }
}

// ------------------------------------------------------------------ music
const MODES = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  mixo: [0, 2, 4, 5, 7, 9, 10],
};
// prog: scale degrees (0 = I) one per bar. bass: 16-step pattern, numbers are chord tones
// (0 root, 1 third, 2 fifth, 3 octave), null = rest. drums: 0 none .. 3 busy.
const SONGS = {
  menu: { bpm: 104, root: 60, mode: 'major', prog: [0, 5, 3, 4], lead: 'triangle', bassW: 'triangle', drums: 1, arp: true, density: 0.5, seed: 3 },
  results: { bpm: 112, root: 65, mode: 'major', prog: [0, 3, 4, 0], lead: 'triangle', bassW: 'triangle', drums: 1, arp: true, density: 0.55, seed: 11 },
  meadow: { bpm: 138, root: 67, mode: 'major', prog: [0, 4, 5, 3], lead: 'square', bassW: 'triangle', drums: 2, arp: false, density: 0.7, seed: 21 },
  canyon: { bpm: 142, root: 57, mode: 'dorian', prog: [0, 6, 5, 6], lead: 'sawtooth', bassW: 'sawtooth', drums: 3, arp: false, density: 0.65, seed: 34, swing: 0.1 },
  frosty: { bpm: 128, root: 64, mode: 'major', prog: [0, 2, 5, 4], lead: 'sine', bassW: 'triangle', drums: 2, arp: true, density: 0.6, seed: 47, bells: true },
  neon: { bpm: 146, root: 53, mode: 'minor', prog: [0, 5, 2, 6], lead: 'square', bassW: 'sawtooth', drums: 3, arp: true, density: 0.7, seed: 58 },
  lagoon: { bpm: 122, root: 62, mode: 'mixo', prog: [0, 6, 3, 0], lead: 'triangle', bassW: 'triangle', drums: 2, arp: false, density: 0.6, seed: 69, swing: 0.16 },
  sky: { bpm: 120, root: 58, mode: 'major', prog: [3, 4, 2, 5], lead: 'triangle', bassW: 'sine', drums: 2, arp: true, density: 0.55, seed: 80 },
};
const BASS = {
  1: [0, null, null, null, null, null, null, null, 2, null, null, null, null, null, null, null],
  2: [0, null, null, 0, null, null, 2, null, 0, null, null, 0, null, 3, 2, null],
  3: [0, null, 0, 3, null, 0, 2, null, 0, null, 0, 3, null, 2, 1, null],
};
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** An 8-bar melody (128 sixteenth steps): A A' A B, phrases built on the chord of each bar. */
function compose(song) {
  const r = rng(song.seed), sc = MODES[song.mode];
  const chordTones = (deg) => [0, 2, 4].map((k) => deg + k); // in scale steps
  const phrase = (bars, cadence) => {
    const out = [];
    let cur = chordTones(song.prog[0])[0] + 7;
    bars.forEach((bar, bi) => {
      const deg = song.prog[bar % song.prog.length];
      for (let s = 0; s < 16; s += 2) {
        const strong = s % 8 === 0;
        const last = cadence && bi === bars.length - 1;
        if (last && s >= 8) { out.push(s === 8 ? { st: deg + 7, len: 8 } : null); continue; } // hold the last note
        if (!strong && r() > song.density) { out.push(null); continue; }
        if (strong) {
          const ct = chordTones(deg).map((x) => x + 7);
          cur = ct.reduce((a, b) => (Math.abs(b - cur) < Math.abs(a - cur) ? b : a));
          if (r() < 0.3) cur = ct[Math.floor(r() * 3)];
        } else cur += [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)];
        cur = Math.max(4, Math.min(13, cur));
        out.push({ st: cur, len: r() < 0.25 ? 4 : 2 });
      }
    });
    return out;
  };
  const A = phrase([0, 1], false), B = phrase([2, 3], false), A2 = A.slice(0, 8).concat(phrase([1], false)), C = phrase([2, 3], true);
  const steps = new Array(128).fill(null);
  [A, B, A2, C].forEach((ph, p) => ph.forEach((n, i) => { if (n) steps[p * 32 + i * 2] = n; }));
  const toMidi = (st) => song.root + 12 * Math.floor(st / 7) + sc[((st % 7) + 7) % 7];
  return steps.map((n) => (n ? { m: toMidi(n.st), len: n.len } : null));
}

Object.assign(Sound.prototype, {
  musicLevel() { return !this.musicOn ? 0 : 0.5 * this.musicVol * (this.ducked ? 0.12 : 0.34); }, // 0.5: what the master bus used to apply
  setMusicOn(on) { this.musicOn = on; this.applyMusicLevel(); },
  duck(on) { this.ducked = on; this.applyMusicLevel(); },
  applyMusicLevel() { if (this.musicBus) this.musicBus.gain.setTargetAtTime(this.musicLevel(), this.ctx.currentTime, 0.15); },

  /** Start (or switch to) a song: 'menu', 'results', or a course id. null stops the music. */
  music(name, force = false) {
    const id = name && (SONGS[name] ? name : 'meadow');
    if (!force && this.want === id && this.song) return;
    this.want = id;
    this.ducked = false;
    if (!this.ctx) return;
    this.applyMusicLevel();
    if (this.song) { clearInterval(this.song.timer); this.song = null; }
    if (!id) return;
    const def = SONGS[id];
    const song = { def, mel: compose(def), step: 0, next: this.ctx.currentTime + 0.12, tempo: 1 + (this.pitch - 1) * 0.8 };
    song.timer = setInterval(() => this.pump(), 25);
    this.song = song;
  },

  pump() {
    const S = this.song;
    if (!S || !this.ctx || this.ctx.state !== 'running') { if (S && this.ctx) S.next = this.ctx.currentTime + 0.05; return; }
    if (S.next < this.ctx.currentTime - 0.3) S.next = this.ctx.currentTime + 0.02; // tab was asleep
    while (S.next < this.ctx.currentTime + 0.14) {
      const dur = 60 / S.def.bpm / 4 / S.tempo;
      const swing = (S.step % 2) && S.def.swing ? dur * S.def.swing : 0;
      this.playStep(S, S.step, S.next + swing, dur);
      S.next += dur;
      S.step = (S.step + 1) % 128;
    }
  },

  playStep(S, step, t, dur) {
    const d = S.def, s16 = step % 16, bar = Math.floor(step / 16);
    const sc = MODES[d.mode];
    const deg = d.prog[bar % d.prog.length];
    const chord = [0, 2, 4, 7].map((k) => { const st = deg + k; return d.root + 12 * Math.floor(st / 7) + sc[st % 7]; });
    // pad: a soft chord each bar
    if (s16 === 0) for (const m of chord.slice(0, 3)) this.voice(midi(m - 12), dur * 15, 'triangle', 0.028, t, 900);
    // bass
    const bp = BASS[Math.max(1, d.drums)][s16];
    if (bp !== null && bp !== undefined) this.voice(midi(chord[bp] - 24), dur * 1.8, d.bassW, d.bassW === 'sawtooth' ? 0.07 : 0.12, t, d.bassW === 'sawtooth' ? 700 : 2000);
    // arpeggio
    if (d.arp && s16 % 2 === 0) {
      const m = chord[(s16 / 2) % 4] + 12;
      this.voice(midi(m), dur * 1.5, d.bells ? 'sine' : 'triangle', d.bells ? 0.04 : 0.025, t, 4000);
    }
    // melody
    const n = S.mel[step];
    if (n) {
      const soft = d.lead === 'square' || d.lead === 'sawtooth';
      this.voice(midi(n.m), dur * n.len * 0.95, d.lead, soft ? 0.045 : 0.08, t, soft ? 2400 : 6000);
      if (d.bells) this.voice(midi(n.m + 12), dur * 3, 'sine', 0.025, t, 8000);
    }
    // drums
    if (d.drums >= 1 && (s16 === 0 || s16 === 8 || (d.drums >= 2 && (s16 === 4 || s16 === 12)) || (d.drums >= 3 && s16 === 14))) this.kick(t, d.drums >= 2 ? 0.32 : 0.2);
    if (d.drums >= 2 && (s16 === 4 || s16 === 12)) this.snare(t);
    if (d.drums >= 1 && s16 % 4 === 2) this.hat(t, 0.05);
    else if (d.drums >= 3 && s16 % 2 === 1) this.hat(t, 0.022);
    // a little fill into the next phrase
    if (d.drums >= 2 && bar % 4 === 3 && s16 >= 13) this.snare(t, 0.06);
  },

  voice(freq, len, type, vol, t, cutoff = 4000) {
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    f.type = 'lowpass'; f.frequency.value = cutoff;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.01);
    g.gain.setTargetAtTime(vol * 0.6, t + 0.02, len * 0.3);
    g.gain.exponentialRampToValueAtTime(0.0005, t + len + 0.05);
    o.connect(f); f.connect(g); g.connect(this.musicBus);
    o.start(t); o.stop(t + len + 0.08);
  },
  kick(t, vol) {
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    o.connect(g); g.connect(this.musicBus); o.start(t); o.stop(t + 0.22);
  },
  snare(t, vol = 0.1) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.7;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.16);
  },
  hat(t, vol) {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this.noiseBuf; f.type = 'highpass'; f.frequency.value = 7000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    s.connect(f); f.connect(g); g.connect(this.musicBus); s.start(t, Math.random() * 0.5); s.stop(t + 0.05);
  },
});
