import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { makeKart, stepKart, kartStats, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
import { CHARACTERS, KARTS } from '/home/user/DarwinCars/src/shared/data.js';
// a huge circle so the kart never leaves the road
const pts = []; for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2; pts.push([Math.cos(a) * 60000, Math.sin(a) * 60000]); }
const track = buildTrack({ id: 'flat', points: pts, width: 40000, grip: 10, theme: {}, zones: {} });
const deg = (r) => Math.round(r * 180 / Math.PI);
function fresh(ch, kt, cc = 100) { const k = makeKart({ id: 'a', character: ch, kart: kt, cc, x: 60000, y: 0, angle: Math.PI / 2, idx: 0 }); return k; }
function run(k, inp, sec) { for (let i = 0; i < Math.round(sec / TICK); i++) stepKart(k, inp, TICK, track); }

console.log('== Weight / stat table at 100cc (top speed, accel, time 0->95% top, mass)');
const rows = [];
for (const c of CHARACTERS) for (const kt of KARTS) {
  const s = kartStats(c.id, kt.id, 100); const k = fresh(c.id, kt.id); let t = 0;
  while (k.speed < s.maxSpeed * 0.95 && t < 10) { stepKart(k, { steer: 0, gas: true }, TICK, track); t += TICK; }
  rows.push({ c: c.id, w: c.weight, kt: kt.id, top: s.maxSpeed.toFixed(1), acc: s.accel.toFixed(0), t95: t.toFixed(2), mass: s.mass.toFixed(2), turn: s.turnRate.toFixed(2) });
}
for (const kt of KARTS) console.log(kt.id.padEnd(7), rows.filter((r) => r.kt === kt.id).map((r) => `${r.c}:${r.top}/${r.acc}/${r.t95}s/m${r.mass}`).join('  '));

console.log('\n== Drift arcs (100cc, Shelby+Zipper). Enter at top speed, hop+drift with full steer for 0.1s, then hold steer "rel" (into=+1, neutral=0, counter=-1)');
for (const [ch, kt] of [['shelby', 'zipper'], ['ribbit', 'zipper'], ['bao', 'comet']]) for (const cc of [100, 150]) {
  const out = [];
  for (const rel of [1, 0.5, 0, -0.5, -1]) {
    const k = fresh(ch, kt, cc); run(k, { steer: 0, gas: true }, 3);
    const a0 = k.angle, x0 = k.x, y0 = k.y;
    run(k, { steer: 1, gas: true, drift: true }, 0.1);
    const marks = [];
    let blueT = null, orangeT = null, t = 0.1;
    for (let i = 0; i < 2.4 / TICK; i++) { stepKart(k, { steer: rel, gas: true, drift: true }, TICK, track); t += TICK; if (blueT === null && k.driftCharge > TUNE.driftBlue) blueT = t; if (orangeT === null && k.driftCharge > TUNE.driftOrange) orangeT = t; if ([0.5, 1.0, 1.5, 2.0].some((m) => Math.abs(t - m) < TICK / 2)) marks.push(deg(k.angle - a0)); }
    out.push(`rel ${String(rel).padStart(4)}: heading turned ${marks.join('/')}° at 0.5/1/1.5/2s; blue@${blueT?.toFixed(2)}s orange@${orangeT?.toFixed(2)}s; drifting=${k.drifting}`);
  }
  // comparison: normal turning (no drift)
  const cmp = [1, 0.5, 0.3].map((st) => { const k = fresh(ch, kt, cc); run(k, { steer: 0, gas: true }, 3); const a0 = k.angle; run(k, { steer: st, gas: true }, 1); return `steer ${st}: ${deg(k.angle - a0)}°/s`; });
  console.log(`-- ${ch}+${kt} ${cc}cc  (no-drift turn: ${cmp.join(', ')})`); out.forEach((o) => console.log('   ' + o));
}

console.log('\n== Bump: knockback speed into each kart (collide pushes 140*share u/s sideways)');
for (const [a, b] of [['ribbit', 'zipper', 'shelby', 'tubby'], ['ziggy', 'buggy', 'ziggy', 'buggy'], ['shelby', 'zipper', 'ribbit', 'zipper']].map((x) => [[x[0], x[1]], [x[2], x[3]]])) {
  const ma = kartStats(a[0], a[1]).mass, mb = kartStats(b[0], b[1]).mass;
  console.log(`${a.join('+')} (m${ma.toFixed(2)}) vs ${b.join('+')} (m${mb.toFixed(2)}): ${a[0]} gets ${(140 * mb / (ma + mb)).toFixed(0)} u/s + ${(10 * mb / (ma + mb)).toFixed(1)}% speed loss, ${b[0]} gets ${(140 * ma / (ma + mb)).toFixed(0)} u/s + ${(10 * ma / (ma + mb)).toFixed(1)}%`);
}
