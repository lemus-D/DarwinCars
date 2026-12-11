#!/usr/bin/env node
// Turn a playtest session into numbers and a watchable replay.
//   node tools/playtest/report.mjs <session-dir> [<out-dir>]
// Writes metrics.json and replay.html (top-down replay with the player's inputs on screen).
import fs from 'node:fs';
import path from 'node:path';
import { simulate, SPACING, angDiff, codeHash } from './sim.mjs';
import { CHARACTERS, KARTS, TRACKS, classById } from '../../src/shared/data.js';

const [dir, outDir = dir] = process.argv.slice(2);
if (!dir) { console.log('usage: report.mjs <session-dir> [out-dir]'); process.exit(1); }
const S = JSON.parse(fs.readFileSync(path.join(dir, 'session.json'), 'utf8'));
if (S.code && S.code !== codeHash()) console.error(`WARNING: game code changed since this race was played (${S.code} -> ${codeHash()}); these numbers replay it on the new code and may not match what the tester saw.`);
const sim = simulate(S.cfg, S.log, { record: true });
const { R, me, track, playerLog: L, events, frames } = sim;
const deg = (r) => (r * 180) / Math.PI;
const r2 = (v) => Math.round(v * 100) / 100;

// ---------------------------------------------------------------- metrics
const m = { cfg: S.cfg, setup: { ...me.stats }, steps: S.steps, segments: S.log.length };
m.result = {
  finished: me.finished, place: me.finished ? me.place : null, time: me.finished ? me.finishTime / 1000 : null,
  raceSeconds: r2(R.raceTick / 60), rankAtEnd: sim.room.rank(me),
  field: sim.room.standingsOrder().map((k) => ({ name: k.id === me.id ? 'PLAYER' : k.name, character: k.character, kart: k.kart, finished: k.finished, time: k.finished ? k.finishTime / 1000 : null, bot: k.isBot })),
};
// lap times
const laps = [];
let lastLapT = 0;
for (let i = 1; i < L.length; i++) {
  if (Math.floor(L[i].prog / track.N) > Math.floor(L[i - 1].prog / track.N) && L[i].prog >= track.N) { laps.push(r2(L[i].t - lastLapT)); lastLapT = L[i].t; }
}
m.result.lapTimes = laps;

// segment list for drift / offroad analysis
function runs(pred) {
  const out = [];
  let cur = null;
  L.forEach((r, i) => {
    if (pred(r, i)) { if (!cur) cur = { i0: i }; cur.i1 = i; }
    else if (cur) { out.push(cur); cur = null; }
  });
  if (cur) out.push(cur);
  return out;
}
const off = runs((r) => r.off === 1);
const drifts = runs((r) => r.dr === 1);
const nearDrift = (i, before = 30) => drifts.some((d) => i >= d.i0 && i <= d.i1 + before);
m.offroad = {
  seconds: r2(off.reduce((s, o) => s + (o.i1 - o.i0 + 1) / 60, 0)),
  shareOfRace: r2(L.filter((r) => r.off).length / Math.max(1, L.length)),
  excursions: off.length,
  afterDrift: off.filter((o) => nearDrift(o.i0)).length,
  list: off.map((o) => ({ t: L[o.i0].t, dur: r2((o.i1 - o.i0 + 1) / 60), duringOrJustAfterDrift: nearDrift(o.i0), maxLat: r2(Math.max(...L.slice(o.i0, o.i1 + 1).map((r) => Math.abs(r.lat)))) })),
};
m.drift = {
  count: drifts.length,
  list: drifts.map((d) => {
    const seg = L.slice(d.i0, d.i1 + 1);
    let turn = 0;
    for (let i = 1; i < seg.length; i++) turn += angDiff(seg[i].a, seg[i - 1].a);
    const rel = seg.map((r) => r.st * r.dd);
    const charge = seg[seg.length - 1].dc;
    const after = L.slice(d.i1 + 1, d.i1 + 46);
    const roadTurn = angDiff(track.tangents[seg[seg.length - 1].idx], track.tangents[seg[0].idx]);
    return {
      t: seg[0].t, dur: r2(seg.length / 60), dir: seg[0].dd > 0 ? 'R' : 'L',
      kartTurnDeg: Math.round(deg(turn)), roadTurnDeg: Math.round(deg(roadTurn)),
      overRotateDeg: Math.round(Math.abs(deg(turn)) - Math.abs(deg(roadTurn))),
      meanSteerInto: r2(rel.reduce((s, v) => s + v, 0) / rel.length),
      counterSteerShare: r2(rel.filter((v) => v < -0.3).length / rel.length),
      tier: charge > 1.3 ? 'orange' : charge > 0.7 ? 'blue' : 'none',
      endedBy: after.length && after[0].dbtn ? 'auto (speed/glide/hit)' : 'release',
      wentOffroad: seg.some((r) => r.off) || after.some((r) => r.off),
      maxLatOutside: r2(Math.max(...seg.concat(after).map((r) => -r.lat * seg[0].dd))), // + = toward the outside of the drift
    };
  }),
};
const dl = m.drift.list;
m.drift.summary = dl.length ? {
  tiers: { none: dl.filter((d) => d.tier === 'none').length, blue: dl.filter((d) => d.tier === 'blue').length, orange: dl.filter((d) => d.tier === 'orange').length },
  endedOffroad: dl.filter((d) => d.wentOffroad).length,
  meanDur: r2(dl.reduce((s, d) => s + d.dur, 0) / dl.length),
  meanOverRotateDeg: Math.round(dl.reduce((s, d) => s + d.overRotateDeg, 0) / dl.length),
  usedCounterSteer: dl.filter((d) => d.counterSteerShare > 0.2).length,
} : null;
// hops (drift tapped without a drift)
let hops = 0;
for (let i = 1; i < L.length; i++) if (L[i].dbtn && !L[i - 1].dbtn && L[i].mode !== 'air' && !L.slice(i, i + 20).some((r) => r.dr)) hops++;
m.hopsWithoutDrift = hops;

const mineEv = events.filter((e) => e.id === me.id);
const count = (f) => events.filter(f).length;
const bumpRuns = [];
events.filter((e) => e.e === 'bump' && (e.a === me.id || e.b === me.id)).forEach((e) => {
  const who = e.a === me.id ? e.b : e.a;
  const last = bumpRuns.findLast((b) => b.who === who);
  if (last && e.t - last.t1 <= 0.4) last.t1 = e.t; else bumpRuns.push({ who, t0: e.t, t1: e.t });
});
m.contact = {
  bumps: bumpRuns.length,
  bumpPartners: bumpRuns.map((b) => { const k = R.karts.get(b.who); return { t: b.t0, who: k?.name, character: k?.character, theirMass: r2(k?.stats.mass || 0), myMass: r2(me.stats.mass) }; }),
  hitsTaken: mineEv.filter((e) => e.e === 'hit').map((e) => ({ t: e.t, kind: e.kind, inAir: !!e.air })),
  blocked: mineEv.filter((e) => e.e === 'block').length,
};
// item usage from telemetry
const items = [];
for (let i = 1; i < L.length; i++) {
  if (L[i].item && L[i].item !== L[i - 1].item) items.push({ item: L[i].item, got: L[i].t, used: null });
  if (!L[i].item && L[i - 1].item) { const it = items.findLast((x) => x.used === null); if (it) it.used = L[i].t; }
}
m.items = { list: items.map((x) => ({ ...x, heldFor: x.used ? r2(x.used - x.got) : null })), boxes: count((e) => e.e === 'roll' && e.id === me.id) };
m.boosts = {
  pads: count((e) => e.e === 'boost' && e.id === me.id), rings: count((e) => e.e === 'ring' && e.id === me.id),
  slipstream: count((e) => e.e === 'draft' && e.id === me.id), glides: count((e) => e.e === 'glide' && e.id === me.id),
};
m.wrongWaySeconds = 0;
m.inputs = {
  meanSegmentSec: r2(S.log.reduce((s, x) => s + x.dur, 0) / Math.max(1, S.log.length)),
  steerValues: Object.entries(S.log.reduce((o, x) => ((o[x.steer] = (o[x.steer] || 0) + x.dur), o), {})).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => [Number(k), r2(v)]),
  brakeSeconds: r2(S.log.filter((x) => x.brake).reduce((s, x) => s + x.dur, 0)),
  noGasSeconds: r2(S.log.filter((x) => !x.gas && !x.brake).reduce((s, x) => s + x.dur, 0)),
};
m.speed = {
  meanOnRoad: Math.round(L.filter((r) => !r.off && r.mode === 'road').reduce((s, r, _, a) => s + r.spd / a.length, 0)),
  shareAtTopSpeed: r2(L.filter((r) => r.spd >= me.stats.maxSpeed * 0.98).length / Math.max(1, L.length)),
};
m.notes = S.notes;
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'metrics.json'), JSON.stringify(m, null, 1));

// ---------------------------------------------------------------- replay
const tr = TRACKS.find((t) => t.id === S.cfg.track);
const data = {
  title: `${CHARACTERS.find((c) => c.id === S.cfg.character).name} · ${KARTS.find((k) => k.id === S.cfg.kart).name} · ${tr.name} · ${classById(S.cfg.cc).name}`,
  pts: track.pts.map(([x, y]) => [Math.round(x), Math.round(y)]), half: track.half,
  zones: track.zones.map((z) => [z.kind, z.from, z.to]), pads: track.boostPads.map((p) => [Math.round(p.x), Math.round(p.y)]),
  boxes: track.itemBoxes.map((b) => [Math.round(b.x), Math.round(b.y)]), rings: track.glideRings.map((r) => [Math.round(r.x), Math.round(r.y)]),
  theme: tr.theme, karts: [...R.karts.values()].map((k) => ({ id: k.id, name: k.id === me.id ? 'PLAYER' : k.name, character: k.character, kart: k.kart, me: k.id === me.id })),
  frames,
  inputs: L.filter((_, i) => i % 3 === 2).map((r) => [r.t, r.st, r.gas, r.br, r.dbtn, r.ibtn, Math.round(r.spd), r.dr ? r.dc : -1, r.off, r.item || '', r.rank, r.lap]),
  events: events.filter((e) => e.id === me.id || e.a === me.id || e.b === me.id).map((e) => [e.t, e.e === 'hit' ? `hit by ${e.kind}` : e.e === 'bump' ? 'bump' : e.e]),
  notes: S.notes, laps: S.cfg.laps, top: Math.round(me.stats.maxSpeed),
};
const html = fs.readFileSync(new URL('./replay-template.html', import.meta.url), 'utf8').replace('/*DATA*/null', JSON.stringify(data));
fs.writeFileSync(path.join(outDir, 'replay.html'), html);
console.log(JSON.stringify({ result: m.result.place ?? 'DNF', time: m.result.time, laps: m.result.lapTimes, offroad: m.offroad.seconds, drifts: m.drift.summary }, null, 0));
