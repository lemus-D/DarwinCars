#!/usr/bin/env node
// Drives real solo races in headless Chromium on a fixed 60 fps clock with seeded randomness and reports what each frame costs.
//   node tools/perf/profile.mjs [--tracks meadow,neon] [--seconds 30] [--touch] [--cpu 4] [--out file.json] [--cpuprofile dir] [--shots dir] [--url http://localhost:5173/]
// Drawing calls are counted but not rasterised (this machine has no graphics card), so `ms` is JavaScript time only.
// Compare two versions of the game on the same machine; the absolute numbers mean little. --shots draws for real.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const args = process.argv.slice(2), flag = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]?.startsWith('--') || args[i + 1] === undefined ? true : args[i + 1]; };
const { chromium } = createRequire(import.meta.url)('playwright');
const tracks = String(flag('tracks', 'meadow,canyon,frosty,neon,lagoon,sky')).split(','), seconds = Number(flag('seconds', 30)), touch = !!flag('touch', false), shots = flag('shots', null);

const server = flag('url', null) ? null : await createServer({ root: new URL('../../src', import.meta.url).pathname, configFile: false, base: './', server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server?.listen();
const base = flag('url', null) || server.resolvedUrls.local[0];

const setup = ({ real }) => {
  // a clock that only moves when step() says so
  let t = 1000, seed = 12345; const D0 = 1.8e12, raf = new Map(), timers = new Map(); let n = 0;
  const realNow = performance.now.bind(performance), OD = Date;
  window.__realNow = realNow;
  Math.random = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  window.__seed = (s) => { seed = s; };
  let virtual = false; const rRaf = window.requestAnimationFrame.bind(window), rSI = window.setInterval.bind(window), rCI = window.clearInterval.bind(window);
  performance.now = () => (virtual ? t : realNow());
  Date.now = () => (virtual ? Math.round(D0 + t) : OD.prototype.getTime.call(new OD()));
  window.requestAnimationFrame = (f) => { const id = ++n; raf.set(id, f); if (!virtual) rRaf((now) => { if (raf.delete(id)) f(now); }); return id; };
  window.cancelAnimationFrame = (id) => raf.delete(id);
  window.setInterval = (f, ms, ...a) => { const id = ++n + 1e6; timers.set(id, { f, ms: Math.max(1, ms), at: t + ms }); timers.get(id).real = rSI(() => { if (!virtual) f(...a); }, ms); return id; };
  window.clearInterval = (id) => { rCI(timers.get(id)?.real ?? id); timers.delete(id); };
  window.__virtual = () => { t = realNow(); virtual = true; for (const q of timers.values()) q.at = t + q.ms; };
  window.__fire = (ms) => { t += ms; for (const q of [...timers.values()]) while (q.at <= t) { q.at += q.ms; q.f(); } };
  window.__frame = () => { const list = [...raf.values()]; raf.clear(); for (const f of list) f(t); };
  // graphics calls: count, and skip the drawing itself
  const G = WebGL2RenderingContext.prototype, C = (window.__gl = { draws: 0, tris: 0, upload: 0, uniforms: 0, state: 0, shadowPass: 0 });
  window.__draw = real;
  const wrap = (name, fn) => { const o = G[name]; G[name] = function (...a) { fn(a, this); if (/^draw/.test(name) && !window.__draw) return; return o.apply(this, a); }; };
  wrap('drawElements', (a) => { C.draws++; C.tris += a[1] / 3; }); wrap('drawArrays', (a) => { C.draws++; C.tris += a[2] / 3; });
  wrap('drawElementsInstanced', (a) => { C.draws++; C.tris += (a[1] / 3) * a[4]; }); wrap('drawArraysInstanced', (a) => { C.draws++; C.tris += (a[2] / 3) * a[3]; });
  const size = (d) => d?.byteLength || 0;
  wrap('bufferSubData', (a) => { C.upload += a[4] ? a[4] * a[2].BYTES_PER_ELEMENT : size(a[2]); }); wrap('bufferData', (a) => { C.upload += size(a[1]); });
  for (const k of Object.getOwnPropertyNames(G)) if (/^uniform(Matrix)?\d/.test(k)) wrap(k, () => { C.uniforms++; });
  for (const k of ['useProgram', 'bindTexture', 'bindVertexArray', 'bindBufferBase', 'enable', 'disable', 'blendFunc', 'blendFuncSeparate']) wrap(k, () => { C.state++; });
};

const browser = await chromium.launch({ args: ['--enable-precise-memory-info', '--js-flags=--expose-gc', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))], out = {};
for (const track of tracks) {
  const ctx = await browser.newContext({ viewport: touch ? { width: 844, height: 390 } : { width: 1280, height: 720 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(setup, { real: false });
  await page.addInitScript((trackId) => { localStorage.setItem('darwincars.profile', JSON.stringify({ name: 'Perf', character: 'shelby', kart: 'zipper', skin: '', trackId, laps: 5, cpus: 7, cc: 150, type: 'single', cup: [] })); }, track);
  await page.goto(base + '?autopilot', { waitUntil: 'load' });
  await page.waitForFunction(() => window.__dc);
  await page.click('#btn-press'); await page.waitForTimeout(400);
  await page.evaluate(() => document.querySelector('[data-go="solo"]').click()); await page.waitForTimeout(300);
  await page.evaluate(() => { window.__seed(777); window.__t0 = window.__realNow(); document.querySelector('#course-ok').click(); });
  await page.waitForFunction(() => window.__dc.view.ready && window.__dc.S.race, null, { timeout: 120000 });
  const loadMs = await page.evaluate(() => window.__realNow() - window.__t0);
  const cdp = await ctx.newCDPSession(page);
  if (flag('cpu', null)) await cdp.send('Emulation.setCPUThrottlingRate', { rate: Number(flag('cpu')) });
  await page.evaluate(() => { window.__virtual(); window.__dc.view.pace.locked = true; });
  await cdp.send('Profiler.enable'); if (flag('cpuprofile', null)) { await cdp.send('Profiler.setSamplingInterval', { interval: 200 }); await cdp.send('Profiler.start'); }
  if (shots) fs.mkdirSync(shots, { recursive: true });
  const frames = [];
  const total = seconds * 60, slice = 60;
  for (let done = 0; done < total; done += slice) {
    frames.push(...await page.evaluate(async (n) => {
      const res = [], C = window.__gl, ch = new MessageChannel();
      for (let i = 0; i < n; i++) {
        // separate tasks, like in a real browser: host tick (timer) + messages, then the frame
        for (const k in C) C[k] = 0;
        const m0 = performance.memory.usedJSHeapSize, a = window.__realNow();
        window.__fire(1000 / 60); await 0; await 0; await 0;
        const b = window.__realNow(); window.__frame(); const c = window.__realNow();
        const m1 = performance.memory.usedJSHeapSize;
        res.push({ host: b - a, frame: c - b, heap: m1 - m0, ...C });
        await new Promise((d) => { ch.port1.onmessage = d; ch.port2.postMessage(0); });
      }
      return res;
    }, slice));
    if (shots && (done / slice) % 5 === 4) {
      await page.evaluate(() => { window.__draw = true; const v = window.__dc.view; v.renderer.shadowMap.needsUpdate = true; v.renderer.render(v.scene, v.camera); window.__shot = v.renderer.domElement.toDataURL('image/png'); window.__draw = false; });
      const data = await page.evaluate(() => window.__shot);
      fs.writeFileSync(path.join(shots, `${track}-${String(done / slice + 1).padStart(3, '0')}.png`), Buffer.from(data.split(',')[1], 'base64'));
    }
  }
  if (flag('cpuprofile', null)) { const { profile } = await cdp.send('Profiler.stop'); fs.mkdirSync(flag('cpuprofile'), { recursive: true }); fs.writeFileSync(path.join(flag('cpuprofile'), track + '.cpuprofile'), JSON.stringify(profile)); }
  const st = (k) => { const a = frames.map((f) => f[k]).sort((x, y) => x - y); return { avg: +(a.reduce((x, y) => x + y, 0) / a.length).toFixed(2), p50: +q(a, 0.5).toFixed(2), p95: +q(a, 0.95).toFixed(2), p99: +q(a, 0.99).toFixed(2), max: +a[a.length - 1].toFixed(2) }; };
  const alloc = frames.map((f) => f.heap).filter((h) => h >= 0), state = await page.evaluate(() => { const { S } = window.__dc, m = S.race?.client.me; return m && { x: Math.round(m.x), y: Math.round(m.y), prog: m.prog, phase: S.race.client.phase }; });
  out[track] = { loadMs: Math.round(loadMs), frame: st('frame'), host: st('host'), draws: st('draws'), tris: st('tris'), uploadKB: { avg: +(st('upload').avg / 1024).toFixed(1), max: +(st('upload').max / 1024).toFixed(1) }, uniforms: st('uniforms').avg, state: st('state').avg, allocKB: +(alloc.reduce((a, b) => a + b, 0) / alloc.length / 1024).toFixed(1), spikes: frames.filter((f) => f.draws > 1.25 * st('draws').p50).length, end: state, errors };
  const r = out[track];
  console.log(`${track.padEnd(7)} load ${r.loadMs} | frame ms avg ${r.frame.avg} p95 ${r.frame.p95} max ${r.frame.max} | host avg ${r.host.avg} p95 ${r.host.p95} max ${r.host.max} | draws ${r.draws.p50}/${r.draws.p95}/${r.draws.max} | ktris ${(r.tris.p50 / 1e3).toFixed(0)}/${(r.tris.p95 / 1e3).toFixed(0)}/${(r.tris.max / 1e3).toFixed(0)} | upload KB ${r.uploadKB.avg}/${r.uploadKB.max} | uniforms ${r.uniforms} state ${r.state} | alloc KB ${r.allocKB} | end ${JSON.stringify(r.end)}${errors.length ? ' ERRORS ' + errors.slice(0, 3).join(' | ') : ''}`);
  await ctx.close();
}
if (flag('out', null)) fs.writeFileSync(flag('out'), JSON.stringify(out, null, 1));
await browser.close(); await server?.close(); process.exit(0);
