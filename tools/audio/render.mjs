// Records songs and sounds to WAV and measures them, so the audio can be checked without a pair of ears at the desk.
//   node tools/audio/render.mjs song meadow [--seconds 60] [--bar A2] [--layers heat,final] [--tempo 1.08] [--transpose 1] [--solo bass,drums] [--out dir]
//   node tools/audio/render.mjs sample fx:boost:0 loop:engine [--seconds 2] [--rate 1]
//   node tools/audio/render.mjs lint            checks every song on paper (no browser needed)
// Needs Playwright with Chromium, and ffmpeg for loudness and spectrograms.
import { writeFileSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { join } from 'node:path';

const argv = process.argv.slice(2), opt = {}, names = [];
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) opt[argv[i].slice(2)] = argv[++i]; else names.push(argv[i]);
const mode = names.shift();

if (mode === 'lint') {
  const { SONGS } = await import('../../src/ui/audio/songs/index.js'), { lint } = await import('./lint.mjs');
  for (const id of names.length ? names : Object.keys(SONGS)) console.log(lint(SONGS[id], id));
  process.exit(0);
}

const out = opt.out || 'audio-out'; mkdirSync(out, { recursive: true });
const { createServer } = await import('vite');
const server = await createServer({ root: 'src', logLevel: 'error', server: { port: 0, host: '127.0.0.1', hmr: false }, cacheDir: join(out, '.vite') });
await server.listen();
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), page = await browser.newPage();
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text()); });
await page.goto(`http://127.0.0.1:${server.httpServer.address().port}/dev/audio.html`);
await page.waitForFunction(() => window.audioReady, null, { timeout: 20000 });
const num = (k) => (opt[k] === undefined ? undefined : +opt[k]), list = (k) => opt[k]?.split(',');

for (const n of names) {
  const r = mode === 'song'
    ? await page.evaluate(([id, o]) => window.renderSong(id, o), [n, { seconds: num('seconds') || 40, bar: isNaN(opt.bar) ? opt.bar : num('bar'), tempo: num('tempo'), transpose: num('transpose'), solo: list('solo'), mute: list('mute'), layers: Object.fromEntries((list('layers') || []).map((l) => [l, 1])) }])
    : await page.evaluate(([k, s, rate]) => window.renderSample(k, s, rate), [n, num('seconds') || 2, num('rate') || 1]);
  const file = join(out, (opt.name || n.replace(/:/g, '-')) + '.wav'), { wav, ...info } = r;
  writeFileSync(file, Buffer.from(wav, 'base64'));
  const ff = (args) => spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-y', '-i', file, ...args]).stderr.toString();
  const e = ff(['-af', 'ebur128=peak=true', '-f', 'null', '-']).split('Summary:')[1] || '', g = (re) => re.exec(e)?.[1];
  // loudness per band, to spot a muddy or harsh mix
  const band = (lo, hi) => /mean_volume: (\S+)/.exec(ff(['-af', `highpass=f=${lo}:p=2,highpass=f=${lo}:p=2,lowpass=f=${hi}:p=2,lowpass=f=${hi}:p=2,volumedetect`, '-f', 'null', '-']))?.[1];
  ff(['-lavfi', 'showspectrumpic=s=1200x500:legend=1:scale=log:stop=10000', file.replace('.wav', '.png')]);
  console.log(JSON.stringify({ file, ...info, LUFS: g(/I:\s+(\S+) LUFS/), LRA: g(/LRA:\s+(\S+) LU/), peak: g(/Peak:\s+(\S+) dBFS/), bands: { sub: band(25, 80), bass: band(80, 250), lowmid: band(250, 700), mid: band(700, 2500), high: band(2500, 7000), air: band(7000, 16000) } }));
}
await browser.close(); await server.close();
