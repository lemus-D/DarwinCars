// The mixing desk: music and sounds each get their own volume, and share a limiter so a busy moment never distorts.
//   music -> zone filters -> glue compressor -> music volume -.
//   sounds, karts -> sounds volume ---------------------------+-> limiter -> out
import { impulse, SR } from './synth.js';

export class Mixer {
  constructor(ctx, out = ctx.destination) {
    this.ctx = ctx;
    const G = (v = 1) => { const g = ctx.createGain(); g.gain.value = v; return g; };
    const comp = (threshold, ratio, attack, release, knee) => { const c = ctx.createDynamicsCompressor(); Object.entries({ threshold, ratio, attack, release, knee }).forEach(([k, v]) => { c[k].value = v; }); return c; };
    const filt = (type, f) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.6; return b; };
    this.limiter = comp(-5, 20, 0.002, 0.12, 2);
    this.trim = G(0.8); // the compressor's built-in make-up gain, taken back out
    this.limiter.connect(this.trim); this.trim.connect(out);

    this.music = G(); this.hp = filt('highpass', 10); this.lp = filt('lowpass', 20000);
    this.dipGain = G(); this.door = G(); this.musicVol = G(0); // dipGain: brief dips; door: quieter while paused
    const glue = comp(-16, 2.5, 0.012, 0.16, 8);
    this.music.connect(this.hp); this.hp.connect(this.lp); this.lp.connect(glue); glue.connect(this.dipGain); this.dipGain.connect(this.door); this.door.connect(this.musicVol); this.musicVol.connect(this.limiter);
    this.musicReverb = this.reverb(1.7, 0.55, this.music);

    this.sfxVol = G(0); this.sfxVol.connect(this.limiter);
    this.sfx = G(); this.sfx.connect(this.sfxVol);
    this.karts = G(); this.karts.connect(this.sfxVol); // engines and other running sounds, muted while paused
    this.sfxReverb = this.reverb(0.8, 0.5, this.sfx);
  }
  reverb(sec, level, to) {
    const inn = this.ctx.createGain(), c = this.ctx.createConvolver(), g = this.ctx.createGain();
    const ch = impulse(sec), b = this.ctx.createBuffer(2, ch[0].length, SR);
    ch.forEach((x, i) => b.getChannelData(i).set(x));
    c.normalize = false;
    // a convolver needs a buffer at the context's own rate
    if (this.ctx.sampleRate !== SR) { const n = Math.round(sec * this.ctx.sampleRate), r = this.ctx.createBuffer(2, n, this.ctx.sampleRate); ch.forEach((x, i) => { const y = r.getChannelData(i), k = SR / this.ctx.sampleRate; for (let j = 0; j < n; j++) { const p = j * k, a = Math.floor(p); y[j] = (x[a] || 0) + ((x[a + 1] || 0) - (x[a] || 0)) * (p - a); } }); c.buffer = r; } else c.buffer = b;
    g.gain.value = level;
    inn.connect(c); c.connect(g); g.connect(to);
    return inn;
  }
  to(param, v, sec = 0.15) { param.setTargetAtTime(v, this.ctx.currentTime, sec / 3); }
  /** Step the music back for a moment so a big sound stands out. */
  dip(depth = 0.5, hold = 0.4, back = 0.5) {
    const p = this.dipGain.gain, t = this.ctx.currentTime;
    p.cancelScheduledValues(t); p.setTargetAtTime(1 - depth, t, 0.02); p.setTargetAtTime(1, t + hold, back / 3);
  }
}
