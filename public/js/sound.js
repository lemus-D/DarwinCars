// Small synthesized sound effects (no audio files needed).
export class Sound {
  constructor() { this.ctx = null; this.on = true; this.eng = null; }
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
  }
  toggle() { this.on = !this.on; if (this.master) this.master.gain.value = this.on ? 0.5 : 0; return this.on; }
  tone(freq, dur, type = 'square', vol = 0.2, slide = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }
  beep(f, d) { this.tone(f, d, 'square', 0.18); }
  pickup() { this.tone(660, 0.08); setTimeout(() => this.tone(990, 0.12), 70); }
  roll() { for (let i = 0; i < 6; i++) setTimeout(() => this.tone(500 + i * 60, 0.05, 'triangle', 0.1), i * 120); }
  boost() { this.tone(200, 0.5, 'sawtooth', 0.15, 500); }
  zap() { this.tone(1200, 0.25, 'sawtooth', 0.12, -900); }
  hit() { this.tone(300, 0.5, 'square', 0.2, -250); }
  bump() { this.tone(120, 0.08, 'square', 0.12); }
  lap() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.12), i * 90)); }
  finish() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.22), i * 130)); }
  engineStart() {
    if (!this.ctx || this.eng) return;
    const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o.frequency.value = 60; f.type = 'lowpass'; f.frequency.value = 400; g.gain.value = 0.05;
    o.connect(f); f.connect(g); g.connect(this.master); o.start();
    this.eng = { o, g };
  }
  engine(level, boosting) {
    if (!this.eng) return;
    const t = this.ctx.currentTime;
    this.eng.o.frequency.setTargetAtTime(55 + level * 110 + (boosting ? 40 : 0), t, 0.05);
    this.eng.g.gain.setTargetAtTime(0.03 + level * 0.04, t, 0.1);
  }
  engineStop() { if (this.eng) { this.eng.o.stop(); this.eng = null; } }
}
