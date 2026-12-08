#!/usr/bin/env node
// Summarize every session under a runs folder: one table of the numbers that matter.
//   node tools/playtest/aggregate.mjs playtest/runs
import fs from 'node:fs';
import path from 'node:path';

const root = process.argv[2] || 'playtest/runs';
const rows = [];
for (const name of fs.readdirSync(root).sort()) {
  const f = path.join(root, name, 'metrics.json');
  if (!fs.existsSync(f)) continue;
  const m = JSON.parse(fs.readFileSync(f, 'utf8'));
  const d = m.drift.list;
  const bots = m.result.field.filter((x) => x.bot && x.time);
  rows.push({
    run: name,
    place: m.result.place ?? 'DNF',
    time: m.result.time,
    bestBot: bots.length ? Math.min(...bots.map((b) => b.time)) : null,
    laps: m.result.lapTimes.join(' / '),
    offroadS: m.offroad.seconds,
    offroadN: m.offroad.excursions,
    offAfterDrift: m.offroad.afterDrift,
    drifts: d.length,
    driftOff: d.filter((x) => x.wentOffroad).length,
    tiers: m.drift.summary ? `${m.drift.summary.tiers.none}/${m.drift.summary.tiers.blue}/${m.drift.summary.tiers.orange}` : '-',
    overRot: m.drift.summary ? m.drift.summary.meanOverRotateDeg : null,
    counter: m.drift.summary ? m.drift.summary.usedCounterSteer : 0,
    bumps: m.contact.bumps, hits: m.contact.hitsTaken.length,
    items: `${m.items.list.filter((x) => x.used).length}/${m.items.list.length}`,
    pads: m.boosts.pads, rings: m.boosts.rings, drafts: m.boosts.slipstream,
    steps: m.steps, seg: m.inputs.meanSegmentSec, notes: m.notes.length,
  });
}
const cols = Object.keys(rows[0] || {});
console.log(cols.join('\t'));
for (const r of rows) console.log(cols.map((c) => r[c]).join('\t'));
fs.writeFileSync(path.join(root, 'summary.json'), JSON.stringify(rows, null, 1));
