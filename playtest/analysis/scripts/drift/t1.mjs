import { TR, driftBend, applySet } from './lab.mjs';
applySet({});
const combo = ['shelby', 'zipper', 100];
for (const pol of ['skill', 'key', 'naive', 'naiveLong']) {
  const t0 = Date.now(); const res = [];
  for (const T of TR) for (const b of T.bends) { const r = driftBend(T, b, combo, pol); if (r) res.push({ ...r, tr: T.t.def.id, b: b.from, turn: b.turn }); else res.push(null); }
  const ok = res.filter(Boolean);
  const m = (f) => (ok.reduce((s, r) => s + f(r), 0) / ok.length);
  console.log(pol, 'n', ok.length, 'nostart', res.length - ok.length, 'off%', (100 * m((r) => r.off ? 1 : 0)).toFixed(0), 'over', m((r) => r.over).toFixed(0), 'tiers', [0, 1, 2].map((t) => ok.filter((r) => r.tier === t).length).join('/'), 'dur', m((r) => r.dur).toFixed(2), 'bail', ok.filter((r) => r.bail).length, 'meanRel', m((r) => r.meanRel).toFixed(2), 'ms', Date.now() - t0);
  if (pol === 'skill') for (const r of ok.slice(0, 12)) console.log('   ', r.tr, r.b, (r.turn * 57.3).toFixed(0), JSON.stringify(r, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v));
}
