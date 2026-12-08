import { simulate, load } from './sim2.mjs';
const run = process.argv[2];
const s = load(run); const { L } = simulate(s.cfg, s.log);
// each rising edge of drift button
for (let j = 0; j < L.length; j++) {
  const r = L[j], prev = L[j-1];
  if (!(r.db && !(prev && prev.db))) continue;
  // hop window: ticks while hop>0 after this press
  let k = j, started = -1; const win = [];
  while (k < L.length && L[k].db && (k===j || L[k].hop > 0 || (L[k-1] && L[k-1].hop>0))) { win.push(L[k]); if (L[k].dr && !L[k].pre.dr && started<0) started = k; if (L[k].hop<=0 && k>j) break; k++; }
  const steers = [...new Set(win.map(w => w.st))];
  const minSpd = Math.min(...win.map(w=>w.spd)), maxSpd=Math.max(...win.map(w=>w.spd));
  // held length
  let h = j; while (h < L.length && L[h].db) h++;
  const holdDur = (h - j) / 60;
  let reason = '';
  if (started >= 0) reason = `STARTED at +${((started-j)/60).toFixed(3)}s steer=${L[started].st}`;
  else {
    const rs = [];
    if (r.hop <= 0) rs.push(`no hop (mode=${r.mode} spin=${r.spin.toFixed(2)} prevDrifting=${r.pre.dr} prevHop=${r.pre.hop.toFixed(3)})`);
    if (win.every(w => Math.abs(w.st) <= 0.3)) rs.push(`|steer|<=0.3 in hop window (${steers.join(',')})`);
    if (win.every(w => w.spd <= 160*w.cls)) rs.push(`speed<=${160*r.cls} (${minSpd.toFixed(0)}-${maxSpd.toFixed(0)})`);
    if (win.some(w=>w.mode==='air')) rs.push('air');
    if (!rs.length) rs.push('??');
    reason = 'FAILED: ' + rs.join('; ');
  }
  // steer after window while still held
  const later = [...new Set(L.slice(j, h).map(w => w.st))];
  console.log(`t=${(r.t-1/60).toFixed(2)} seg#${r.si} spd=${r.spd.toFixed(0)} cls=${r.cls} hold=${holdDur.toFixed(2)}s hopWinSteers=[${steers}] steersWhileHeld=[${later}] off=${r.off} boost=${r.boost.toFixed(2)} -> ${reason}`);
}
