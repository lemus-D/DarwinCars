// Small synthesized sound effects (no audio files). Soft sine/triangle voices for the menus and
// stings, a little grit only for the race itself.
const NOTE = { C4: 262, D4: 294, E4: 330, F4: 349, G4: 392, A4: 440, B4: 494, C5: 523, D5: 587, E5: 659, G5: 784, A5: 880, C6: 1047, E6: 1319 };

export class Sound {
  constructor() { this.ctx = null; this.on = true; this.eng = null; this.pitch = 1; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    // one second of white noise, reused for splashes and whooshes
    const n = this.ctx.sampleRate;
    this.noiseBuf = this.ctx.createBuffer(1, n, n);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.5 : 0; return this.on; }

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
  setPitch(p) { this.pitch = p; }
  engine(level, boosting) {
    if (!this.eng) return;
    const t = this.ctx.currentTime;
    this.eng.o.frequency.setTargetAtTime((55 + level * 110 + (boosting ? 40 : 0)) * this.pitch, t, 0.05);
    this.eng.g.gain.setTargetAtTime(0.025 + level * 0.035, t, 0.1);
  }
  engineStop() { if (this.eng) { this.eng.o.stop(); this.eng = null; } }
}
