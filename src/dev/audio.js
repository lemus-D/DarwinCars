// Listen to every song, layer and sound effect without racing. tools/audio/render.mjs also uses this page to record to WAV.
import { SONGS } from '../ui/audio/songs/index.js';
import { compile } from '../ui/audio/score.js';
import { Player } from '../ui/audio/player.js';
import { Mixer } from '../ui/audio/mixer.js';
import { Bank } from '../ui/audio/bank.js';
import { FX } from '../ui/audio/fx.js';
import { VOICES } from '../ui/audio/voices.js';
import { LOOPS } from '../ui/audio/loops.js';

const wav = (chs, sr) => { // 16-bit stereo, base64
  const n = chs[0].length, v = new DataView(new ArrayBuffer(44 + n * 4)), s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 4, true);
  for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) v.setInt16(44 + i * 4 + c * 2, Math.max(-1, Math.min(1, (chs[c] || chs[0])[i])) * 32767, true);
  const u = new Uint8Array(v.buffer); let out = ''; for (let i = 0; i < u.length; i += 32768) out += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(out);
};

/** opts: { seconds, bar, tempo, transpose, layers, solo: [tracks], mute: [tracks], musicVol } -> { wav, voices, missed } */
window.renderSong = async (id, o = {}) => {
  const song = compile(o.def || SONGS[id], id), bar = typeof o.bar === 'string' ? song.sections[o.bar] : o.bar || 0;
  const sec = o.seconds || 30, ctx = new OfflineAudioContext(2, sec * 44100, 44100), bank = new Bank(), mix = new Mixer(ctx);
  bank.ctx = ctx; await bank.load(song.keys);
  mix.musicVol.gain.value = o.musicVol ?? 0.5;
  const p = new Player(ctx, bank, song, { out: mix.music, reverb: mix.musicReverb }, { at: 0.05, bar, tempo: o.tempo, transpose: o.transpose, layers: o.layers });
  for (const [n, t] of Object.entries(p.tracks)) if ((o.solo && !o.solo.includes(n)) || o.mute?.includes(n)) t.inn.disconnect();
  // scheduled a little at a time, as in a race, so the render time says something about the real cost
  let sched = 0; const step = () => { const t = performance.now(); p.schedule(Math.min(sec, ctx.currentTime + 0.6)); sched += performance.now() - t; };
  step(); for (let t = 0.25; t < sec; t += 0.25) ctx.suspend(t).then(() => { step(); ctx.resume(); });
  const t1 = performance.now(), b = await ctx.startRendering();
  return { wav: wav([b.getChannelData(0), b.getChannelData(1)], 44100), voices: p.voices, missed: p.missed, bars: song.bars.length, songSeconds: song.bars.length * 16 * p.stepDur, scheduleMs: sched, renderMs: performance.now() - t1 };
};
/** Any computed sound on its own ('fx:boost:0', 'loop:engine', 'inst:brass:60', 'drum:clap'); loops repeat. */
window.renderSample = async (key, sec = 2, rate = 1) => {
  const ctx = new OfflineAudioContext(2, sec * 44100, 44100), bank = new Bank(); bank.ctx = ctx; await bank.load([key]);
  const b = bank.get(key), s = ctx.createBufferSource(); s.buffer = b.audio; s.playbackRate.value = rate; if (b.loop) { s.loop = true; [s.loopStart, s.loopEnd] = b.loop; }
  s.connect(ctx.destination); s.start();
  const r = await ctx.startRendering(); return { wav: wav([r.getChannelData(0), r.getChannelData(1)], 44100) };
};
window.audioReady = true;

// ---- by hand
let ctx, mix, bank, player, timer;
const layers = { heat: 0, final: 0, rush: 0 };
const start = async () => { if (!ctx) { ctx = new AudioContext(); mix = new Mixer(ctx); bank = new Bank(); bank.ctx = ctx; mix.musicVol.gain.value = 0.8; mix.sfxVol.gain.value = 0.8; } await ctx.resume(); };
const ui = document.querySelector('#ui');
const group = (t) => { const f = document.createElement('fieldset'); f.innerHTML = `<legend>${t}</legend>`; ui.append(f); return f; };
const btn = (f, t, fn) => { const b = document.createElement('button'); b.textContent = t; b.onclick = async () => { await start(); fn(b); }; f.append(b); };
const play = async (id, opts = {}) => {
  const song = compile(SONGS[id], id); await bank.load(song.keys);
  player?.stop(); clearInterval(timer);
  player = new Player(ctx, bank, song, { out: mix.music, reverb: mix.musicReverb }, { ...opts, layers: { ...layers } });
  player.id = id; timer = setInterval(() => { player.catchUp(ctx.currentTime); player.schedule(ctx.currentTime + 0.4); }, 40);
};
const songs = group('Songs');
for (const id in SONGS) { btn(songs, id, () => play(id)); btn(songs, '↳ final lap', () => play(id, { bar: compile(SONGS[id]).finalBar, tempo: 1.08, transpose: 1 })); }
btn(songs, 'stop', () => { player?.stop(); clearInterval(timer); });
const lay = group('Layers');
for (const l in layers) btn(lay, `${l}: off`, (b) => { layers[l] = layers[l] ? 0 : 1; b.textContent = `${l}: ${layers[l] ? 'on' : 'off'}`; player?.setLayer(l, layers[l]); });
const one = async (key, loop) => { await bank.load([key]); const b = bank.get(key), s = ctx.createBufferSource(); s.buffer = b.audio; if (loop) { s.loop = true; [s.loopStart, s.loopEnd] = b.loop; setTimeout(() => s.stop(), 2500); } s.connect(mix.sfx); s.start(); };
for (const [title, set] of [['Effects', FX], ['Voices', VOICES]]) { const fx = group(title); for (const n in set) for (let v = 0; v < (set[n].n || 1); v++) btn(fx, n + (v ? ' ' + (v + 1) : ''), () => one(`fx:${n}:${v}`)); }
const lp = group('Loops'); for (const n in LOOPS) btn(lp, n, () => one('loop:' + n, true));
