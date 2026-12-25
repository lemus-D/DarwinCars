// Plays a compiled song (score.js) on Web Audio: schedules notes a little ahead of time, mixes the tracks,
// and brings layers in and out as the race heats up. Works on a live AudioContext and on an OfflineAudioContext.
import { INSTRUMENTS, KITS, mtof, rootFor, rng } from './synth.js';
import { swung } from './score.js';

const panner = (ctx, v) => { if (!ctx.createStereoPanner) return ctx.createGain(); const p = ctx.createStereoPanner(); p.pan.value = v; return p; };
let curve = null;
const softClip = () => { if (!curve) { curve = new Float32Array(1025); for (let i = 0; i < 1025; i++) curve[i] = Math.tanh((i / 512 - 1) * 2.2) / Math.tanh(2.2); } return curve; };

export class Player {
  /** out: where the music goes; reverb: a reverb input. opts: { at, bar, tempo, transpose, layers: { heat, final, rush }, fadeIn } */
  constructor(ctx, bank, song, { out, reverb }, opts = {}) {
    Object.assign(this, { ctx, bank, song, tempo: opts.tempo || 1, transpose: opts.transpose || 0 });
    const d = song.def, t0 = opts.at ?? ctx.currentTime + 0.06;
    this.r = rng(9);
    this.out = ctx.createGain();
    this.out.gain.value = d.gain ?? 1;
    this.fade = ctx.createGain(); // separate from the song's own level
    if (opts.fadeIn) { this.fade.gain.setValueAtTime(0.0001, t0); this.fade.gain.linearRampToValueAtTime(1, t0 + opts.fadeIn); }
    this.out.connect(this.fade); this.fade.connect(out);
    this.rev = ctx.createGain(); this.rev.gain.value = d.gain ?? 1;
    this.rev.connect(reverb);
    this.revFade = this.rev;
    this.duckBus = ctx.createGain(); this.duckBus.connect(this.out); // dips on every kick drum
    this.stepDur = 60 / d.bpm / 4 / this.tempo;
    this.makeDelay(d.echo);
    this.levels = { base: 1, heat: 0, final: 0, rush: 0, ...opts.layers };
    this.layers = {};
    for (const [name, v] of Object.entries(this.levels)) this.layers[name] = v;
    this.tracks = {};
    for (const [name, T] of Object.entries(d.tracks)) this.tracks[name] = this.makeTrack(T);
    this.tracks.$rush = this.makeTrack({ inst: 'chip', gain: 0.24, layer: 'rush', dly: 0.25, rev: 0.15, lp: 6000 });
    this.tracks.$rushTb = this.makeTrack({ kit: 'funk', gain: 0.8, layer: 'rush' });
    this.bar = opts.bar || 0; this.i = 0; this.barAt = t0; this.startAt = t0;
    this.voices = 0; this.missed = 0;
  }

  makeDelay({ steps = 3, feedback = 0.32, lp = 3200 } = {}) { // ping-pong echo in time with the song
    const c = this.ctx, inn = c.createGain(), l = c.createDelay(2), r = c.createDelay(2), f = c.createBiquadFilter(), fb = c.createGain();
    l.delayTime.value = r.delayTime.value = Math.min(1.9, steps * this.stepDur);
    f.type = 'lowpass'; f.frequency.value = lp; fb.gain.value = feedback;
    const pl = panner(c, -0.7), pr = panner(c, 0.7);
    inn.connect(f); f.connect(l); l.connect(pl); l.connect(r); r.connect(pr); r.connect(fb); fb.connect(f);
    pl.connect(this.duckBus); pr.connect(this.duckBus);
    this.dly = inn;
  }

  makeTrack(T) {
    const c = this.ctx, inn = c.createGain();
    let n = inn;
    const add = (x) => { n.connect(x); n = x; return x; };
    const bq = (type, f, q = 0.7) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; };
    const lfo = (rate, depth, param, type = 'sine') => { const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.value = rate; g.gain.value = depth; o.connect(g); g.connect(param); o.start(); (this.lfos ||= []).push(o); };
    if (T.drive) { const pre = add(c.createGain()); pre.gain.value = T.drive; const s = add(c.createWaveShaper()); s.curve = softClip(); const post = add(c.createGain()); post.gain.value = 1 / Math.sqrt(T.drive); }
    if (T.wah) { const b = add(bq('bandpass', T.wah.f || 1100, T.wah.q || 2.2)); lfo(1 / ((T.wah.steps || 8) * this.stepDur), (T.wah.f || 1100) * (T.wah.depth ?? 0.6), b.frequency, 'triangle'); const post = add(c.createGain()); post.gain.value = 1.8; }
    if (T.hp) add(bq('highpass', T.hp));
    if (T.lp) add(bq('lowpass', T.lp));
    if (T.eq) for (const [f, db, q = 1] of T.eq) { const b = add(bq('peaking', f, q)); b.gain.value = db; }
    if (T.chorus) { const dl = c.createDelay(0.05), wet = c.createGain(), p = panner(c, 0.6), sum = c.createGain(); dl.delayTime.value = 0.014; lfo(0.7, 0.004 * T.chorus, dl.delayTime); wet.gain.value = 0.6; n.connect(sum); n.connect(dl); dl.connect(wet); wet.connect(p); p.connect(sum); n = sum; }
    if (T.trem) { const g = add(c.createGain()); g.gain.value = 1 - T.trem.depth / 2; lfo(1 / ((T.trem.steps || 2) * this.stepDur), T.trem.depth / 2, g.gain); }
    const gain = add(c.createGain()); gain.gain.value = T.gain ?? 0.5;
    const layer = add(c.createGain()), name = T.layer || 'base';
    layer.gain.value = this.levels[name];
    const pan = add(panner(c, T.pan || 0));
    if (T.autopan) lfo(1 / ((T.autopan.steps || 16) * this.stepDur), T.autopan.depth ?? 0.5, pan.pan || c.createGain().gain);
    pan.connect(T.kit || T.duck === false ? this.out : this.duckBus);
    if (T.rev) { const s = c.createGain(); s.gain.value = T.rev; pan.connect(s); s.connect(this.rev); }
    if (T.dly) { const s = c.createGain(); s.gain.value = T.dly; pan.connect(s); s.connect(this.dly); }
    const trk = { T, inn, layer, layerName: name, last: null, choke: null };
    if (T.vib) { const o = c.createOscillator(); o.frequency.value = T.vib.rate || 5.5; o.start(); trk.vib = o; (this.lfos ||= []).push(o); }
    if (T.kit) { trk.lanes = {}; for (const [k, [, g, p]] of Object.entries(KITS[T.kit])) trk.lanes[k] = { g, p }; }
    return trk;
  }

  /** Bring a layer to a level (0..1) over `sec`. */
  setLayer(name, v, sec = 0.6) {
    if (this.levels[name] === v) return;
    this.levels[name] = v;
    for (const t of Object.values(this.tracks)) if (t.layerName === name) t.layer.gain.setTargetAtTime(v, this.ctx.currentTime, sec / 3);
  }

  /** Schedule everything that starts before `until` (audio clock seconds). */
  schedule(until) {
    for (;;) {
      const bar = this.song.bars[this.bar], d = this.song.def;
      if (this.i === 0 && this.barAt < until) this.rushBar(bar);
      while (this.i < bar.ev.length) {
        const e = bar.ev[this.i], t = this.barAt + swung(e.t, d.swing, d.swingUnit) * this.stepDur;
        if (t >= until) return;
        this.i++;
        const trk = this.tracks[e.track];
        if (this.levels[trk.layerName] <= 0) continue;
        if (trk.lanes) this.drum(trk, e, t); else this.note(trk, e, t);
      }
      if (this.barAt + 16 * this.stepDur >= until) return;
      this.barAt += 16 * this.stepDur; this.i = 0;
      this.bar = this.bar + 1 < this.song.bars.length ? this.bar + 1 : this.song.loopBar;
    }
  }
  /** Sound was asleep (hidden tab, stalled phone): skip what was missed and carry on in time, instead of rushing through it. */
  catchUp(now) {
    const len = 16 * this.stepDur, evs = () => this.song.bars[this.bar].ev, late = now - 0.03;
    if (this.barAt + (evs()[this.i]?.t ?? 16) * this.stepDur > now - 0.12) return;
    if (late - this.barAt > 4 * len) { this.barAt += Math.floor((late - this.barAt) / len) * len; this.i = 0; } // asleep for long: no need to walk every bar
    while (this.barAt + len <= late) { this.barAt += len; this.i = 0; this.bar = this.bar + 1 < this.song.bars.length ? this.bar + 1 : this.song.loopBar; }
    while (this.i < evs().length && this.barAt + evs()[this.i].t * this.stepDur < late) this.i++;
  }

  /** Sugar Rush: a bubbling arpeggio over whatever chord is playing. */
  rushBar(bar) {
    if (this.levels.rush <= 0) return;
    for (const c of bar.chords) {
      const tones = []; for (let m = 72; m < 98; m++) if (c.pcs.includes(m % 12)) tones.push(m);
      for (let s = 0; s < c.len; s++) {
        const k = (c.t + s) % (2 * tones.length - 2), m = tones[k < tones.length ? k : 2 * tones.length - 2 - k];
        this.note(this.tracks.$rush, { len: 1, notes: [m], vel: s % 4 ? 0.7 : 1, gate: 0.7 }, this.barAt + (c.t + s) * this.stepDur);
      }
    }
    for (let s = 0; s < 16; s += 2) this.drum(this.tracks.$rushTb, { lane: 'tb', vel: s % 4 ? 0.9 : 0.5 }, this.barAt + s * this.stepDur);
  }

  drum(trk, e, t) {
    const [name] = KITS[trk.T.kit][e.lane], L = trk.lanes[e.lane], b = this.bank.get('drum:' + name);
    if (!b) { this.missed++; return; }
    const c = this.ctx;
    t = Math.max(c.currentTime, t + (trk.T.late || 0) + (e.lane === 'k' ? 0 : (this.r() - 0.5) * 0.004));
    const s = c.createBufferSource(), g = c.createGain();
    s.buffer = b.audio;
    s.playbackRate.value = (trk.T.tune || 1) * (1 + (this.r() - 0.5) * 0.025);
    g.gain.value = L.g * e.vel ** 1.4 * (1 - this.r() * 0.08);
    s.connect(g);
    if (L.p) { L.pan ||= (() => { const p = panner(c, L.p); p.connect(trk.inn); return p; })(); g.connect(L.pan); } else g.connect(trk.inn);
    s.start(t);
    this.voices++;
    if ('hop'.includes(e.lane)) { // hats cut each other off, like the real thing
      if (trk.choke && trk.choke.end > t) { trk.choke.g.gain.setTargetAtTime(0, t, 0.008); trk.choke.s.stop(t + 0.06); }
      trk.choke = { g, s, end: t + b.audio.duration };
    }
    const pump = this.song.def.pump;
    if (e.lane === 'k' && pump) {
      const p = this.duckBus.gain, rec = (this.song.def.pumpSteps || 2.2) * this.stepDur;
      p.setTargetAtTime(1 - pump * e.vel, t, 0.006); p.setTargetAtTime(1, t + 0.035, rec / 3);
    }
  }

  note(trk, e, t) {
    const { T } = trk, c = this.ctx, I = INSTRUMENTS[T.inst];
    t += (T.late || 0) + (this.r() - 0.5) * 2 * (T.hum ?? 0.003);
    t = Math.max(c.currentTime, t);
    const len = Math.max(0.03, e.len * e.gate * this.stepDur * (T.gate || 1));
    const vel = Math.min(1, e.vel * (1 - this.r() * 0.08));
    const notes = T.strum && e.notes.length > 1 ? e.notes : e.notes;
    notes.forEach((m0, k) => {
      const tt = t + (T.strum || 0) * k;
      for (const [d, dg] of [[0, 1], ...(T.dbl || []).map((x) => [x, 0.5])]) {
        const m = m0 + d + (T.oct || 0) * 12 + this.transpose, b = this.bank.get(`inst:${T.inst}:${rootFor(T.inst, m)}`);
        if (!b) { this.missed++; continue; }
        const s = c.createBufferSource(), g = c.createGain(), rate = mtof(m) / b.f, end = tt + len;
        s.buffer = b.audio;
        if (b.loop) { s.loop = true; [s.loopStart, s.loopEnd] = b.loop; }
        const p = s.playbackRate;
        if (e.slide && trk.last) { p.setValueAtTime(rate * 2 ** ((trk.last - m0) / 12), tt); p.exponentialRampToValueAtTime(rate, tt + Math.min(0.09, len * 0.5)); }
        else if (e.scoop) { p.setValueAtTime(rate * 0.89, tt); p.exponentialRampToValueAtTime(rate, tt + Math.min(0.08, len * 0.5)); }
        else p.setValueAtTime(rate, tt);
        if (trk.vib && len > 0.25) { const vg = c.createGain(); vg.gain.value = 0; vg.gain.setValueAtTime(0, tt + 0.12); vg.gain.linearRampToValueAtTime(rate * (T.vib.depth ?? 0.008), tt + 0.32); trk.vib.connect(vg); vg.connect(p); s.onended = () => { try { trk.vib.disconnect(vg); } catch {} }; }
        const v = dg * vel ** 1.3 / Math.sqrt(Math.min(4, e.notes.length)), atk = T.atk ?? I.atk ?? 0.002, rel = T.rel ?? I.rel;
        g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(v, tt + atk);
        let stop = end + rel * 1.6;
        if (e.fall) { const f0 = Math.max(tt + atk, end - 0.05); p.setValueAtTime(rate, f0); p.exponentialRampToValueAtTime(rate * 0.6, f0 + 0.24); g.gain.setTargetAtTime(0, f0 + 0.04, 0.07); stop = f0 + 0.32; }
        else if (!I.ring) g.gain.setTargetAtTime(0, Math.max(end, tt + atk), rel / 3);
        let node = s;
        const cut = T.cut || I.cut;
        if (T.flt || cut) {
          const F = c.createBiquadFilter(); F.type = 'lowpass';
          if (T.flt) { const { f = 500, env = 2500, dec = 0.14, q = 3 } = T.flt; F.Q.value = q; F.frequency.setValueAtTime(f + env * vel ** 1.5, tt); F.frequency.setTargetAtTime(f, tt + 0.004, dec); }
          else { F.Q.value = 0.5; F.frequency.value = cut[0] * (cut[1] / cut[0]) ** vel; }
          node.connect(F); node = F;
        }
        node.connect(g); g.connect(trk.inn);
        s.start(tt);
        if (!I.ring || e.fall) s.stop(stop);
        this.voices++;
      }
    });
    trk.last = e.notes[e.notes.length - 1];
  }

  /** Seconds of the next beat (step multiple) after `t`, for lining sounds up with the groove. */
  nextBeat(t, steps = 4) { const q = steps * this.stepDur; return this.startAt + Math.ceil((t - this.startAt) / q - 1e-6) * q; }

  stop(sec = 0.08, at = this.ctx.currentTime) {
    for (const g of [this.fade.gain, this.rev.gain]) { g.cancelScheduledValues?.(at); g.setTargetAtTime(0, at, sec / 3); }
    this.done = true;
    const kill = () => { for (const o of this.lfos || []) { try { o.stop(); } catch {} } this.fade.disconnect(); this.rev.disconnect(); };
    if (typeof setTimeout === 'function' && !('startRendering' in this.ctx)) setTimeout(kill, (at - this.ctx.currentTime + sec) * 1000 + 700);
  }
}
