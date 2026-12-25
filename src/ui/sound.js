// The game's one door to audio: music that follows the race, sound effects and engines.
// Everything is computed in the browser (no audio files); docs/AUDIO-GUIDE.md explains the parts.
import { SONGS } from './audio/songs/index.js';
import { compile } from './audio/score.js';
import { Player } from './audio/player.js';
import { Mixer } from './audio/mixer.js';
import { Bank } from './audio/bank.js';
import { FX } from './audio/fx.js';
import { VOICES } from './audio/voices.js';
import { Drive } from './audio/drive.js';

const SFX_LEVEL = 0.6, MUSIC_LEVEL = 0.5; // at 100% in the settings
const FINAL_LAP = { tempo: 1.08, transpose: 1, fanfare: 1.5 }; // the fanfare's build lasts exactly this long
const HEAT_HOLD = 6; // seconds the extra layers stay after the action
const AHEAD = 0.35; // music is scheduled this far ahead, so a slow frame doesn't trip the beat
const MENU_FX = ['move', 'ok', 'back', 'pick'];
const HEAR = 900; // how far other racers' sounds carry

const fxKeys = (set, names = Object.keys(set)) => names.flatMap((n) => Array.from({ length: set[n].n || 1 }, (_, v) => `fx:${n}:${v}`));
const compiled = {};
const songOf = (id) => (compiled[id] ||= compile(SONGS[id], id));

// Tuned effects are written in C major; under a minor song they fit its relative major
const major = (song) => (song.key + (/major|lydian|mixo/.test(song.def.scale || 'major') ? 0 : /dorian/.test(song.def.scale) ? 10 : 3)) % 12;
const fanfareKey = (id) => ((songOf(id).key + 6) % 12) - 6; // semitones from C

export class Sound {
  constructor() {
    this.ctx = null; this.mix = null; this.bank = new Bank();
    this.musicVol = 1; this.sfxVol = 1;
    this.want = null; this.player = null; this.ticket = 0;
    this.drive = null; this.driveOn = null; this.paused = false;
    this.key = 0; this.lastAt = {}; this.lastVar = {}; this.live = 0;
    this.heatUntil = 0; this.zone = 'road';
  }

  /** Start computing sounds before anyone has tapped anything, menus first. */
  warm() {
    this.bank.load(fxKeys(FX, MENU_FX));
    this.bank.load(songOf('menu').keys);
    this.bank.load(fxKeys(FX));
  }
  /** This song will be needed soon. */
  prime(id) { if (SONGS[id]) { this.next = id; this.bank.load(songOf(id).keys); } }

  /** Browsers only allow sound after a tap or key press; call this from one. */
  unlock() {
    if (this.ctx) { this.wake(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try { this.ctx = new AC(); this.mix = new Mixer(this.ctx); } catch (e) { console.warn('No sound:', e); this.ctx = null; return; }
    this.bank.ctx = this.ctx;
    this.setVolumes(this.musicVol, this.sfxVol);
    this.wake();
    setInterval(() => this.pump(), 40);
    if (this.want) { const id = this.want; this.want = null; this.music(id); }
    if (this.driveOn) this.startDrive();
  }
  wake() { this.wokenAt = performance.now(); if (this.ctx && this.ctx.state !== 'running') this.ctx.resume?.().catch(() => {}); } // 'suspended', or 'interrupted' by a phone call
  /** Volumes from 0 to 1. */
  setVolumes(music, sfx) {
    this.musicVol = music; this.sfxVol = sfx;
    if (!this.mix) return;
    this.mix.to(this.mix.musicVol.gain, MUSIC_LEVEL * music, 0.1);
    this.mix.to(this.mix.sfxVol.gain, SFX_LEVEL * sfx, 0.1);
  }

  // ---------------------------------------------------------------- music
  /** Start (or switch to) a song: 'menu', 'results' or a course id; null stops the music. */
  async music(name) {
    const id = name && (SONGS[name] ? name : 'meadow');
    if (id === this.want) return;
    this.want = id;
    const ticket = ++this.ticket;
    if (!this.ctx) return; // unlock() picks it up
    if (!id) { this.player?.stop(0.3); this.player = null; return; }
    const song = songOf(id);
    if (!this.bank.has(song.keys)) { this.player?.stop(1); this.player = null; } // don't let the old song linger while this one is made
    await this.bank.load(song.keys);
    if (ticket !== this.ticket) return; // something else was asked for meanwhile
    this.begin(song, this.finalOn && id === this.next ? { bar: song.finalBar, ...FINAL_LAP, layers: { final: 1, heat: 1 } } : {});
  }
  begin(song, opts = {}) {
    this.player?.stop(opts.cut ?? 0.25);
    this.key = major(song) + (opts.transpose || 0);
    this.setZone('road');
    this.heatUntil = 0;
    this.player = new Player(this.ctx, this.bank, song, { out: this.mix.music, reverb: this.mix.musicReverb }, opts);
    this.pump();
    // only keep the notes of songs that can come next
    this.bank.prune([song.id, this.next, this.driveOn && 'results'].filter(Boolean).flatMap((id) => songOf(id).keys));
  }
  pump() {
    const c = this.ctx, p = this.player;
    if (!p || c.state !== 'running' || !this.musicVol) return;
    p.catchUp(c.currentTime);
    p.schedule(c.currentTime + (document.hidden ? 1.6 : AHEAD)); // timers slow down in a hidden tab
  }
  /** What the race feels like right now. heat: is there action around me? rush: Sugar Rush. mode: 'road' | 'water' | 'air'. */
  mood({ heat, rush, mode }) {
    const p = this.player;
    if (!p) return;
    const now = this.ctx.currentTime;
    if (heat) this.heatUntil = now + HEAT_HOLD;
    const hot = now < this.heatUntil;
    p.setLayer('heat', hot ? 1 : 0, hot ? 0.5 : 2.5);
    p.setLayer('rush', rush ? 1 : 0, 0.3);
    if (mode !== this.zone) {
      if (this.zone === 'air' && mode === 'road') { this.hit('impact', 0.5); this.hit('crash', 0.3); } // the bass drops back in as you touch down
      this.setZone(mode);
    }
  }
  /** Gliding thins the music out to air, the lagoon muffles it a little, pausing puts it behind a door. */
  setZone(mode) {
    this.zone = mode;
    if (!this.mix) return;
    const { hp, lp, door } = this.mix;
    this.mix.to(hp.frequency, mode === 'air' && !this.paused ? 330 : 10, mode === 'air' ? 0.5 : 0.06);
    this.mix.to(lp.frequency, this.paused ? 480 : mode === 'water' ? 2600 : 20000, 0.35);
    this.mix.to(door.gain, this.paused ? 0.6 : 1, 0.2);
  }
  hit(drum, vol) { // a drum straight into the music
    const b = this.bank.get('drum:' + drum);
    if (!b) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain();
    s.buffer = b.audio; g.gain.value = vol; s.connect(g); g.connect(this.mix.music); s.start();
  }

  // ---------------------------------------------------------------- race
  /** On the grid: the menu music makes way for engines and the crowd; the course's song waits for "Go!". */
  grid(trackId, racers) { // racers: { kart, character }, mine first
    this.next = trackId; this.finalOn = false; this.paused = false;
    this.want = null; this.ticket++;
    this.player?.stop(0.5); this.player = null;
    this.key = major(songOf(trackId));
    this.setZone('road');
    this.bank.load(songOf(trackId).keys);
    const karts = [...new Set(racers.map((r) => r.kart))];
    this.driveOn = { kart: karts[0], trackId };
    this.bank.load(Drive.keys(karts, trackId));
    this.bank.load(fxKeys(VOICES, Object.keys(VOICES).filter((n) => racers.some((r) => n.startsWith(r.character + '_')))));
    this.bank.load([`fx:finalLap:${fanfareKey(trackId)}`]);
    this.bank.load(songOf('results').keys);
    this.startDrive();
  }
  startDrive() {
    if (!this.ctx) return;
    this.drive ||= new Drive(this.ctx, this.bank, this.mix.karts);
    this.drive.start(this.driveOn);
  }
  /** Lights out: the song starts on this very beat. */
  go(trackId) { this.fx('go'); this.fx('cheer', { vol: 0.4 }); this.music(trackId); }
  /** Last lap: a fanfare, then the song comes back faster and a semitone up. */
  finalLap(trackId) {
    if (this.finalOn) return;
    this.finalOn = true;
    // retuned by rewriting it, not by playing it faster, so its last hit still lands on time
    this.play('finalLap', fanfareKey(trackId));
    const song = songOf(trackId), { tempo, transpose, fanfare } = FINAL_LAP;
    if (!this.player || this.want !== trackId) return;
    const at = this.ctx.currentTime + fanfare;
    this.begin(song, { cut: 0.15, at, bar: song.finalBar, tempo, transpose, layers: { final: 1, heat: 1 } });
    this.heatUntil = at + HEAT_HOLD;
  }
  /** Every frame of a race: see Drive.update() for the state. */
  driveFrame(dt, state) { if (this.drive && this.ctx.state === 'running' && this.sfxVol) this.drive.update(dt, state); }
  driveStop() { this.driveOn = null; this.paused = false; this.drive?.stop(); this.setZone('road'); } // also when quitting from the pause menu
  pause(on) {
    this.paused = on;
    this.setZone(this.zone);
    this.drive?.pause(on);
    this.fx(on ? 'pause' : 'resume');
  }
  finish(place) {
    this.fx('finish'); this.mix?.dip(0.6, 1.8, 1.2);
    this.fx('cheer', { vol: place === 1 ? 1 : place <= 3 ? 0.7 : 0.4, delay: 0.25 });
  }

  // ---------------------------------------------------------------- one-shot sounds
  /** Play an effect or voice. at: { pan, vol, lp } from hear(); delay in seconds; rate changes speed and pitch; gap: skip it if it played less than this long ago. */
  fx(name, { vol = 1, at = null, delay = 0, rate = 1, gap = 0.05 } = {}) {
    const F = FX[name] || VOICES[name], c = this.ctx;
    if (!F || !c || c.state === 'closed' || !this.sfxVol || (at && at.vol < 0.03)) return;
    const now = c.currentTime;
    if (now + delay - (this.lastAt[name] ?? -9) < gap || (this.live > 24 && (F.vol ?? 1) * vol < 0.5)) return; // no pile-ups
    const n = F.n || 1;
    let v = Math.floor(Math.random() * n);
    if (n > 1 && v === this.lastVar[name]) v = (v + 1) % n;
    this.play(name, v, { vol, at, delay, rate });
  }
  play(name, v, { vol = 1, at = null, delay = 0, rate = 1 } = {}) {
    const F = FX[name] || VOICES[name], c = this.ctx, b = c && F && this.bank.get(`fx:${name}:${v}`);
    if (!b || !this.sfxVol) return;
    // while the browser holds sound back, effects would pile up and all go off together; only the tap that wakes it may click
    if (c.state !== 'running' && performance.now() - (this.wokenAt || 0) > 300) return;
    const t = c.currentTime + delay, s = c.createBufferSource(), g = c.createGain();
    this.lastAt[name] = t; this.lastVar[name] = v;
    const semis = (F.tuned && !F.shift ? ((this.key + 5) % 12) - 5 : 0) + (F.vary || 0) * (Math.random() * 2 - 1); // tuned sounds follow the song's key
    s.buffer = b.audio; s.playbackRate.value = rate * 2 ** (semis / 12);
    g.gain.value = (F.vol ?? 1) * vol * (at ? at.vol : 1);
    s.connect(g);
    let n = g;
    if (at?.lp) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = at.lp; n.connect(f); n = f; }
    if (at && c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = at.pan; n.connect(p); n = p; }
    n.connect(this.mix.sfx);
    if (F.rev) { const r = c.createGain(); r.gain.value = F.rev; n.connect(r); r.connect(this.mix.sfxReverb); }
    this.live++; s.onended = () => { this.live--; n.disconnect(); };
    s.start(t);
  }
  /** How something at x, y sounds from my kart: fainter, duller and further to one side with distance. */
  hear(me, x, y) {
    if (!me || x === undefined) return { vol: 0, pan: 0 };
    const dx = x - me.x, dy = y - me.y, d = Math.hypot(dx, dy);
    if (d > HEAR) return { vol: 0, pan: 0 };
    const side = (-dx * Math.sin(me.angle) + dy * Math.cos(me.angle)) / Math.max(120, d);
    return { vol: 0.75 * (1 - d / HEAR) ** 1.6, pan: Math.max(-0.85, Math.min(0.85, side)), lp: 1200 + 12000 * (1 - d / HEAR) ** 2 };
  }
  /** What a racer says about it: 'yay' or 'ow'. */
  say(character, mood, opts) { this.fx(`${character}_${mood}`, opts); }

  // ---- menus
  move() { this.fx('move'); }
  ok() { this.fx('ok'); }
  back() { this.fx('back'); }
  pick() { this.fx('pick'); }
}
