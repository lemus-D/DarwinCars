#!/usr/bin/env node
// Playtest CLI: an AI (or a person) drives one kart, a few seconds at a time.
//   node tools/playtest/play.mjs new  <dir> --character shelby --kart zipper --track meadow --cc 100 --laps 2 --seed 7
//   node tools/playtest/play.mjs step <dir> "0.8 s=-0.5 gas; 0.6 s=-1 gas drift"
//   node tools/playtest/play.mjs note <dir> "the drift carried me wide even while countersteering"
//   node tools/playtest/play.mjs look <dir>
// Each step replays the whole race from the seed + input log, so the session folder is all the state.
import fs from 'node:fs';
import path from 'node:path';
import { simulate, observe, parseCommands, describeSetup, codeHash } from './sim.mjs';
import { CHARACTERS, KARTS, TRACKS, CLASSES } from '../../src/shared/data.js';

const [cmd, dir, ...rest] = process.argv.slice(2);
const usage = () => { console.log(fs.readFileSync(new URL(import.meta.url)).toString().split('\n').slice(1, 7).join('\n')); process.exit(1); };
if (!cmd || !dir) usage();
const file = path.join(dir, 'session.json');
const load = () => JSON.parse(fs.readFileSync(file, 'utf8'));
const save = (s) => fs.writeFileSync(file, JSON.stringify(s, null, 1));

// The race is re-simulated from the input log on every command, so it only reproduces on the game code it started
// on. Fingerprint that code; refuse to drive (and warn in reports) if it changed mid-race.
function checkCode(s) {
  if (s.code && s.code !== codeHash()) {
    console.log(`ERROR: the game code changed since this race started (${s.code} -> ${codeHash()}). The race cannot be replayed; stop and report this.`);
    process.exit(3);
  }
}

function flags(args) {
  const o = {};
  for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[i + 1], i++;
  return o;
}

if (cmd === 'new') {
  const f = flags(rest);
  const cfg = {
    character: f.character || 'ziggy', kart: f.kart || 'buggy', track: f.track || 'meadow',
    cc: Number(f.cc || 100), laps: Number(f.laps || 2), seed: Number(f.seed || 1), bots: Number(f.bots ?? 5), name: f.name || 'You',
  };
  if (!CHARACTERS.some((c) => c.id === cfg.character)) throw new Error('character: ' + CHARACTERS.map((c) => c.id).join(', '));
  if (!KARTS.some((c) => c.id === cfg.kart)) throw new Error('kart: ' + KARTS.map((c) => c.id).join(', '));
  if (!TRACKS.some((c) => c.id === cfg.track)) throw new Error('track: ' + TRACKS.map((c) => c.id).join(', '));
  if (!CLASSES.some((c) => c.id === cfg.cc)) throw new Error('cc: 50, 100, 150, 200');
  fs.mkdirSync(dir, { recursive: true });
  save({ cfg, code: codeHash(), log: [], notes: [], steps: 0 });
  const sim = simulate(cfg, [], { record: true });
  console.log(describeSetup(cfg));
  console.log('GO! The countdown is over.\n' + observe(sim));
} else if (cmd === 'step') {
  const s = load();
  checkCode(s);
  let segs;
  try { segs = parseCommands(rest.join(' ')); } catch (e) { console.log('ERROR: ' + e.message); process.exit(2); }
  const before = simulate(s.cfg, s.log);
  if (before.done || before.room.phase === 'results') { console.log('The race is already over.\n' + observe(before)); process.exit(0); }
  const t0 = before.R.raceTick / 60;
  s.log.push(...segs);
  s.steps++;
  save(s);
  const sim = simulate(s.cfg, s.log, { record: true });
  console.log(observe(sim, t0));
} else if (cmd === 'note') {
  const s = load();
  checkCode(s);
  const sim = simulate(s.cfg, s.log);
  s.notes.push({ t: +(sim.R.raceTick / 60).toFixed(2), lap: sim.me.lap, text: rest.join(' ') });
  save(s);
  console.log(`noted at t=${(sim.R.raceTick / 60).toFixed(2)}s`);
} else if (cmd === 'look') {
  const s = load();
  checkCode(s);
  console.log(describeSetup(s.cfg));
  console.log(observe(simulate(s.cfg, s.log, { record: true })));
} else usage();
