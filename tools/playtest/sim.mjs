import crypto from 'node:crypto';
import fsx from 'node:fs';
// Headless playtest simulator. Runs the real race host (src/shared/room.js) with a seeded
// Math.random, so a session is just { config, input log } and can be replayed exactly.
import { Room, PROTOCOL } from '../../src/shared/room.js';
import { TICK } from '../../src/shared/physics.js';
import { CHARACTERS, KARTS, SKINS, BOT_NAMES, TRACKS, classById } from '../../src/shared/data.js';
import { mulberry32 } from '../../src/shared/track.js';

export const SPACING = 14;
const ME = 'me';
const deg = (r) => Math.round((r * 180) / Math.PI);
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Parse "0.8 s=-0.5 gas drift; 0.3 s=0 gas item" into segments. */
export function parseCommands(text) {
  const segs = [];
  for (const raw of String(text).split(/[;\n]/)) {
    const parts = raw.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) continue;
    const dur = Number(parts[0]);
    if (!Number.isFinite(dur) || dur <= 0 || dur > 5) throw new Error(`bad duration in "${raw.trim()}" (0 < seconds <= 5)`);
    const seg = { dur, steer: 0, gas: false, brake: false, drift: false, item: false };
    for (const p of parts.slice(1)) {
      const m = p.match(/^(?:s|steer)=(-?\d*\.?\d+)$/);
      if (m) { seg.steer = Math.max(-1, Math.min(1, Number(m[1]))); continue; }
      if (p === 'gas' || p === 'brake' || p === 'drift' || p === 'item') { seg[p] = true; continue; }
      if (p === 'left') { seg.steer = -1; continue; }
      if (p === 'right') { seg.steer = 1; continue; }
      throw new Error(`unknown token "${p}" in "${raw.trim()}"`);
    }
    segs.push(seg);
  }
  if (!segs.length) throw new Error('no commands');
  return segs;
}

function lateral(track, idx, x, y) {
  const ta = track.tangents[idx], p = track.pts[idx];
  // + = right side of the road (steer + turns right)
  return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half;
}

/**
 * Replay a session. Returns { room, me, track, frames, events, playerLog, done }.
 * record: keep per-tick telemetry and 20 Hz frames of every kart (for analysis / replays).
 */
export function codeHash() {
  const h = crypto.createHash('sha1'), d = new URL('../../src/shared/', import.meta.url);
  for (const f of fsx.readdirSync(d).filter((f) => f.endsWith('.js')).sort()) h.update(f).update(fsx.readFileSync(new URL(f, d)));
  return h.digest('hex').slice(0, 12);
}

export function simulate(cfg, log, { record = false } = {}) {
  Math.random = mulberry32(cfg.seed >>> 0);
  const events = [];
  let tickNow = 0;
  const room = new Room({
    send: () => {},
    broadcast: (d) => {
      if (!d.startsWith('{"t":"snap"')) return;
      const s = JSON.parse(d);
      for (const e of s.ev) events.push({ ...e, t: Math.round(Math.max(0, s.rt) / 10) / 100 });
    },
  });
  room.onConnect(ME);
  room.onMessage(ME, JSON.stringify({ t: 'hello', v: PROTOCOL, name: cfg.name || 'You', character: cfg.character, kart: cfg.kart, skin: cfg.skin || 'cherry' }));
  const rnd = mulberry32((cfg.seed >>> 0) ^ 0x9e3779b9);
  const pickR = (l) => l[Math.floor(rnd() * l.length)];
  for (let i = 0; i < (cfg.bots ?? 5); i++) {
    room.onMessage(ME, JSON.stringify({ t: 'add-bot', name: BOT_NAMES[i % BOT_NAMES.length], character: pickR(CHARACTERS).id, kart: pickR(KARTS).id, skin: pickR(SKINS).id }));
  }
  room.onMessage(ME, JSON.stringify({ t: 'config', trackId: cfg.track, laps: cfg.laps, cc: cfg.cc }));
  room.onMessage(ME, JSON.stringify({ t: 'start' }));
  room.stopLoop();
  const R = room.race, track = R.track;
  const me = R.karts.get('p1');
  let seq = 0;
  while (room.phase === 'countdown') room.step();

  const frames = [], playerLog = [];
  const recordTick = (inp) => {
    tickNow = R.raceTick;
    if (!record) return;
    const lat = lateral(track, me.idx, me.x, me.y);
    playerLog.push({
      t: +(R.raceTick * TICK).toFixed(3), x: +me.x.toFixed(1), y: +me.y.toFixed(1), a: +me.angle.toFixed(4),
      spd: +me.speed.toFixed(1), lat: +lat.toFixed(3), off: me.offroad ? 1 : 0, mode: me.mode,
      dr: me.drifting ? 1 : 0, dd: me.driftDir, dc: +me.driftCharge.toFixed(3), boost: +me.boost.toFixed(2), spin: +me.spin.toFixed(2),
      st: inp.steer, gas: inp.gas ? 1 : 0, br: inp.brake ? 1 : 0, dbtn: inp.drift ? 1 : 0, ibtn: inp.item ? 1 : 0,
      idx: me.idx, prog: me.prog, lap: me.lap, rank: room.rank(me), item: me.item || null, z: +(me.z || 0).toFixed(1),
      hdg: +angDiff(me.angle, track.tangents[me.idx]).toFixed(4),
    });
    if (R.raceTick % 3 === 0) {
      frames.push({
        t: +(R.raceTick * TICK).toFixed(2),
        k: [...R.karts.values()].map((k) => [k.id, Math.round(k.x), Math.round(k.y), +k.angle.toFixed(3), Math.round(k.z || 0), k.drifting ? k.driftDir : 0, k.spin > 0 ? 1 : 0, k.boost > 0 ? 1 : 0, k.mode === 'air' ? 2 : k.mode === 'water' ? 1 : 0, k.shield > 0 ? 1 : 0]),
        h: [...R.hazards.values()].map((h) => [h.kind, Math.round(h.x), Math.round(h.y)]),
        b: R.boxes.map((u, i) => (u > R.tick ? i : -1)).filter((i) => i >= 0),
      });
    }
  };

  const segStarts = [];
  for (const seg of log) {
    if (room.phase !== 'race') break;
    segStarts.push(R.raceTick * TICK);
    const n = Math.max(1, Math.round(seg.dur / TICK));
    for (let i = 0; i < n && room.phase === 'race'; i++) {
      const tap = seg.item && i < 3;
      const flags = (seg.gas ? 1 : 0) | (seg.brake ? 2 : 0) | (seg.drift ? 4 : 0) | (tap ? 8 : 0);
      room.inputs(room.players.get('p1'), [[++seq, seg.steer, flags]]);
      room.step();
      recordTick({ ...seg, item: tap });
    }
  }
  const timeLimit = (cfg.timeLimit || 120 * cfg.laps);
  const done = room.phase === 'results' || R.raceTick * TICK >= timeLimit;
  return { room, R, me, track, frames, events, playerLog, done, segStarts, timeLimit };
}

const side = (l) => (Math.abs(l) < 0.12 ? 'center' : `${Math.round(Math.abs(l) * 100)}% ${l > 0 ? 'right' : 'left'}`);
const dirTxt = (d) => (Math.abs(d) < 3 ? 'straight' : `${Math.abs(d)}° ${d > 0 ? 'R' : 'L'}`);

/** Text the playtester reads after each step (roughly what the screen + HUD would show). */
export function observe(sim, stepStart = null) {
  const { room, R, me, track } = sim;
  const N = track.N, S = me.stats;
  const t = R.raceTick * TICK;
  const lines = [];
  const lat = lateral(track, me.idx, me.x, me.y);
  const hdg = deg(angDiff(me.angle, track.tangents[me.idx]));
  const total = R.karts.size;
  const lapShown = Math.min(R.laps, Math.max(1, me.lap));
  if (room.phase === 'results' || me.finished) {
    lines.push(me.finished ? `RACE OVER. You finished #${me.place} of ${total} in ${(me.finishTime / 1000).toFixed(2)}s.` : `RACE OVER. You did not finish (the race ends ${20}s after the first finisher); you were #${room.rank(me)} of ${total}, on lap ${Math.min(R.laps, me.lap)}.`);
    const order = room.standingsOrder();
    lines.push('Standings: ' + order.map((k, i) => `${i + 1}. ${k.id === me.id ? 'YOU' : k.name}${k.finished ? ` ${(k.finishTime / 1000).toFixed(1)}s` : ''}`).join(', '));
    return lines.join('\n');
  }
  if (sim.done) lines.push('TIME LIMIT REACHED - race stopped.');
  lines.push(`t=${t.toFixed(2)}s | Lap ${lapShown}/${R.laps} | Place ${room.rank(me)}/${total} | Item: ${me.rolling > 0 ? '(rolling...)' : me.item ? me.item + (me.item === 'triple' ? ` x${me.tripleLeft}` : '') : 'none'}${me.shield > 0 ? ' | SHIELD up' : ''}`);
  const flags = [];
  if (me.mode !== 'road') flags.push(me.mode === 'air' ? `GLIDING (height ${Math.round(me.z)})` : 'BOAT (on water)');
  if (me.offroad) flags.push('OFF ROAD (grass, slow)');
  if (me.spin > 0) flags.push('SPINNING OUT');
  if (me.boost > 0) flags.push('BOOSTING');
  if (me.slow > 0) flags.push('RAIN CLOUD (slowed)');
  if (me.wrongWay) flags.push('WRONG WAY');
  if (me.mode === 'air' && me.trickDone) flags.push('TRICK DONE (boost on landing)');
  const pl = sim.playerLog, yaw = pl.length > 6 ? deg(angDiff(pl[pl.length - 1].a, pl[pl.length - 7].a) * 10) : 0;
  lines.push(`Speed ${Math.round(me.speed)} (your top speed ${Math.round(S.maxSpeed)}) | Position across road: ${side(lat)} (edges at 100%) | Heading: ${dirTxt(hdg)} of the road direction here (this changes on bends even when you don't steer) | Your nose is turning ${Math.abs(yaw) < 3 ? 'not at all' : `${Math.abs(yaw)}°/s ${yaw > 0 ? 'R' : 'L'}`}${flags.length ? ' | ' + flags.join(', ') : ''}`);
  if (me.drifting) {
    const c = me.driftCharge;
    lines.push(`DRIFTING ${me.driftDir > 0 ? 'RIGHT' : 'LEFT'} for ${me.driftT.toFixed(1)}s, spark: ${c > 1.3 ? 'ORANGE (big boost ready)' : c > 0.7 ? 'BLUE (small boost ready)' : 'none yet'} (charge ${c.toFixed(2)}; blue at 0.70, orange at 1.30)`);
  }
  // road ahead in the kart's own frame
  const ca = Math.cos(me.angle), sa = Math.sin(me.angle);
  const ahead = [100, 200, 350, 500, 700].map((d) => {
    const j = (me.idx + Math.round(d / SPACING)) % N;
    const dx = track.pts[j][0] - me.x, dy = track.pts[j][1] - me.y;
    const off = -dx * sa + dy * ca;
    return `${d}u: road ${dirTxt(deg(angDiff(track.tangents[j], me.angle)))}, center ${Math.abs(off) < 10 ? 'dead ahead' : `${Math.round(Math.abs(off))}u ${off > 0 ? 'R' : 'L'}`}`;
  });
  lines.push(`Road ahead (direction vs your heading; where the road center is vs straight ahead) [road width ${Math.round(track.half * 2)}u]:`);
  lines.push('  ' + ahead.join(' | '));
  // upcoming course features
  const feats = [];
  const along = (idx) => ((idx - me.idx + N) % N) * SPACING;
  for (const z of track.zones) {
    const d = along(z.from);
    const inside = me.idx >= z.from && me.idx < z.to;
    if (inside) feats.push(z.kind === 'glide' ? `over glide gap, lands in ${along(z.to)}u` : `in river, ends in ${along(z.to)}u`);
    else if (d < 1200) feats.push(z.kind === 'glide' ? `glide ramp in ${d}u (gap ${z.len}u long)` : `river starts in ${d}u`);
  }
  const pads = track.boostPads.map((p) => ({ d: along(p.idx), lat: lateral(track, p.idx, p.x, p.y) })).filter((p) => p.d < 900 && p.d > 0).sort((a, b) => a.d - b.d);
  if (pads.length) feats.push(`boost pad in ${pads[0].d}u (${side(pads[0].lat)})`);
  const rows = new Map();
  track.itemBoxes.forEach((b, i) => {
    const d = along(b.idx);
    if (d <= 0 || d > 900) return;
    if (!rows.has(b.idx)) rows.set(b.idx, []);
    if (R.boxes[i] <= R.tick) rows.get(b.idx).push(side(lateral(track, b.idx, b.x, b.y)));
  });
  const nextRow = [...rows.entries()].sort((a, b) => along(a[0]) - along(b[0]))[0];
  if (nextRow) feats.push(`item boxes in ${along(nextRow[0])}u (${nextRow[1].length ? 'boxes at ' + nextRow[1].join(', ') : 'all taken, respawning'})`);
  if (me.mode === 'air') {
    const rings = (track.glideRings || []).map((r) => ({ d: along(r.idx), lat: lateral(track, r.idx, r.x, r.y) })).filter((r) => r.d > 0 && r.d < 700).sort((a, b) => a.d - b.d);
    if (rings.length) feats.push(`boost ring in ${rings[0].d}u at ${side(rings[0].lat)}`);
    if (!me.trickDone) feats.push('trick available (tap drift)');
  }
  lines.push(`Course: ${feats.length ? feats.join(' | ') : 'nothing special within 900u'}`);
  // other racers
  const near = [];
  for (const k of R.karts.values()) {
    if (k === me || k.finished) continue;
    const gap = (k.prog - me.prog) * SPACING;
    if (gap > 700 || gap < -350) continue;
    near.push({ gap, txt: `${k.name} (#${room.rank(k)}, ${k.character}) ${Math.abs(Math.round(gap))}u ${gap >= 0 ? 'ahead' : 'behind'}, ${side(lateral(track, k.idx, k.x, k.y))}${k.spin > 0 ? ' spinning' : ''}` });
  }
  near.sort((a, b) => b.gap - a.gap);
  lines.push(`Racers near you: ${near.length ? near.map((n) => n.txt).join(' | ') : 'none close'}`);
  const haz = [];
  for (const h of R.hazards.values()) {
    const n = track.nearest(h.x, h.y, me.idx);
    const d = ((n.idx - me.idx + N) % N) * SPACING;
    const dd = d > N * SPACING / 2 ? d - N * SPACING : d;
    if (h.kind === 'cloud' && h.target === me.id) { haz.push('rain cloud over YOU'); continue; }
    if (h.kind === 'bee' && h.target === me.id) { haz.push(`bee chasing YOU, ${Math.round(Math.hypot(h.x - me.x, h.y - me.y))}u away`); continue; }
    if (dd < -150 || dd > 800) continue;
    haz.push(`${h.kind} ${Math.abs(dd)}u ${dd >= 0 ? 'ahead' : 'behind'} at ${side(lateral(track, n.idx, h.x, h.y))}`);
  }
  if (haz.length) lines.push(`Hazards: ${haz.join(' | ')}`);
  // what happened during the step
  if (stepStart !== null) {
    const evs = sim.events.filter((e) => e.t >= stepStart - 0.001);
    const mine = [];
    const bumps = {};
    const nm = (id) => (id === me.id ? 'you' : R.karts.get(id)?.name || id);
    for (const e of evs) {
      if (e.e === 'bump' && (e.a === me.id || e.b === me.id)) {
        const who = nm(e.a === me.id ? e.b : e.a);
        const last = bumps[who];
        if (last && e.t - last.t <= 0.4) { last.n++; last.t = e.t; last.ref.txt = `${last.t0}s bumped ${who} (${last.n} contacts)`; continue; }
        const ref = { txt: `${e.t}s bumped ${who}` };
        bumps[who] = { t: e.t, t0: e.t, n: 1, ref };
        mine.push(ref);
      }
      else if (e.id === me.id && ['hit', 'boost', 'roll', 'pad', 'ring', 'draft', 'glide', 'splash', 'block', 'shield', 'zap', 'bee', 'bomb', 'rush', 'spring', 'magnet'].includes(e.e)) mine.push(`${e.t}s ${e.e === 'hit' ? `HIT by ${e.kind}` : e.e === 'roll' ? 'picked up item box' : e.e === 'draft' ? 'slipstream boost' : e.e}`);
      else if (e.e === 'cloud' && e.id === me.id) mine.push(`${e.t}s rain cloud on you`);
      else if (e.e === 'finish' && e.id !== me.id) mine.push(`${e.t}s ${nm(e.id)} finished #${e.place}`);
    }
    // timeline from telemetry (record mode only)
    if (sim.playerLog.length) {
      const rows = sim.playerLog.filter((r) => r.t > stepStart + 0.001);
      let prevOff = null, prevDr = null, prevRow = null;
      for (const r of rows) {
        if (prevOff !== null && r.off !== prevOff) mine.push(`${r.t.toFixed(2)}s ${r.off ? 'went OFF ROAD' : 'back on road'} (at ${side(r.lat)})`);
        if (prevDr !== null && r.dr !== prevDr) {
          const why = r.spin > 0 ? 'spun out' : r.mode === 'air' ? 'took off' : !r.dbtn ? 'you released drift' : 'too slow';
          const tier = prevRow.off ? 'off road: no boost' : prevRow.dc > 1.3 ? 'ORANGE boost' : prevRow.dc > 0.7 ? 'blue boost' : 'no boost (charge too low)';
          mine.push(`${r.t.toFixed(2)}s ${r.dr ? `drift started ${r.dd > 0 ? 'right' : 'left'}` : `drift ended (${why}, charge ${prevRow.dc.toFixed(2)}: ${tier})`}`);
        }
        prevOff = r.off; prevDr = r.dr; prevRow = r;
      }
      const samples = rows.filter((r, i) => i % 15 === 14 || i === rows.length - 1);
      lines.push('Timeline (t: speed, across-road, heading vs road, state): ' + samples.map((r) => `${r.t.toFixed(2)}: ${Math.round(r.spd)}, ${side(r.lat)}, ${dirTxt(deg(r.hdg))}${r.dr ? `, drift ${r.dc.toFixed(2)}` : ''}${r.off ? ', OFF' : ''}${r.spin > 0 ? ', SPIN' : ''}${r.mode === 'air' ? ', AIR' : r.mode === 'water' ? ', WATER' : ''}`).join(' || '));
    }
    lines.push(`Events this step: ${mine.length ? mine.map((m) => (typeof m === 'string' ? m : m.txt)).sort((a, b) => parseFloat(a) - parseFloat(b)).join('; ') : 'none'}`);
  }
  return lines.join('\n');
}

export function describeSetup(cfg) {
  const ch = CHARACTERS.find((c) => c.id === cfg.character);
  const kt = KARTS.find((k) => k.id === cfg.kart);
  const tr = TRACKS.find((x) => x.id === cfg.track);
  return `Racer ${ch.name} (${ch.species}, ${ch.weight}) in ${kt.name} [${Object.entries(kt.stats).map(([k, v]) => `${k} ${v}`).join(', ')}] on ${tr.name} (${tr.blurb}) at ${classById(cfg.cc).name}, ${cfg.laps} laps, ${cfg.bots ?? 5} CPU racers.`;
}
