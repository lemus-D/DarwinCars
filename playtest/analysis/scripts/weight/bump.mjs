import { P, tracks, mkKart, COLLIDE, preStep, lateral, angDiff } from './common.mjs';
const { TICK, stepKart } = P;
const track = tracks.neon, N = track.N;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function place(k, idx, lat, dAng = 0, back = 0) {
  const a = track.tangents[idx], p = track.pts[idx];
  k.x = p[0] - Math.sin(a) * lat * track.half + Math.cos(a) * back; // lat + = right: right is (sin a, -cos a)?? computed below
  k.y = p[1] + Math.cos(a) * lat * track.half + Math.sin(a) * back;
  k.idx = idx; k.angle = a + dAng; k.speed = k.stats.maxSpeed; k.vx = Math.cos(k.angle) * k.speed; k.vy = Math.sin(k.angle) * k.speed;
}
// scenario: attacker at lane a0 angled `ang` toward victim (lane v0, to its right), victim holds line then corrects
export function bumpTest(model, att, vic, cc, { a0 = 0.1, v0 = 0.55, ang = 5 * Math.PI / 180, react = 0.35, T = 2.0, withAtt = true, noCollide = false } = {}) {
  const A = mkKart(model, att[0], att[1], cc, track, { id: 'A' });
  const V = mkKart(model, vic[0], vic[1], cc, track, { id: 'V' });
  const idx0 = 30;
  // time to contact ~ gap / (vA sin ang); align longitudinally at that moment
  const gap = (v0 - a0) * track.half - 40, tc = gap / (A.stats.maxSpeed * Math.sin(ang));
  place(V, idx0, v0); place(A, idx0, a0, ang, -(A.stats.maxSpeed * Math.cos(ang) - V.stats.maxSpeed) * tc);
  if (!withAtt) { A.x += 5000; }
  let t = 0, contact = null, maxDev = 0, minSpdV = Infinity, off = false, spdV0 = V.stats.maxSpeed, spdA0 = A.stats.maxSpeed, minSpdA = Infinity, nTicks = 0, dV0 = 0, dA0 = 0;
  const along = (k) => { const a = track.tangents[k.idx], p = track.pts[k.idx]; return k.idx * 14 + (k.x - p[0]) * Math.cos(a) + (k.y - p[1]) * Math.sin(a); };
  const latOf = (k) => lateral(track, k.idx, k.x, k.y);
  while (t < T) {
    let sa = 0, sv = 0;
    const la = latOf(A), lv = latOf(V), ha = angDiff(A.angle, track.tangents[A.idx]), hv = angDiff(V.angle, track.tangents[V.idx]);
    if (contact !== null) sa = clamp(-ha * 4 - (la - a0) * 0.8, -1, 1); // attacker straightens and drifts back toward its lane
    if (contact !== null && t - contact > react) sv = clamp(-hv * 4 - (lv - v0) * 1.2, -1, 1);
    preStep(A); preStep(V);
    if (withAtt) stepKart(A, { steer: sa, gas: true }, TICK, track);
    stepKart(V, { steer: sv, gas: true }, TICK, track);
    if (noCollide) { if (contact === null && Math.hypot(A.x - V.x, A.y - V.y) < 40) contact = t; }
    else if (withAtt && COLLIDE[model](A, V)) { nTicks++; if (contact === null) contact = t; }
    t += TICK;
    if (contact !== null || !withAtt) {
      const l = latOf(V); maxDev = Math.max(maxDev, l - v0); if (V.offroad) off = true;
      minSpdV = Math.min(minSpdV, V.speed); minSpdA = Math.min(minSpdA, A.speed);
    }
  }
  return { contact, nTicks, maxDevU: maxDev * track.half, maxDevLat: maxDev, off, spdLossV: spdV0 - minSpdV, spdLossA: spdA0 - minSpdA, progV: along(V), progA: along(A), V, A };
}
if (process.argv[1].endsWith('bump.mjs')) {
  const pairs = [
    ['heavy combo hits light combo', ['rumble', 'tubby'], ['ribbit', 'zipper']],
    ['light combo hits heavy combo', ['ribbit', 'zipper'], ['rumble', 'tubby']],
    ['heavy racer hits light racer (Buggy)', ['rumble', 'buggy'], ['ribbit', 'buggy']],
    ['light racer hits heavy racer (Buggy)', ['ribbit', 'buggy'], ['rumble', 'buggy']],
    ['equal (Ziggy Buggy x2)', ['ziggy', 'buggy'], ['ziggy', 'buggy']],
  ];
  const models = process.argv[2] ? process.argv[2].split(',') : ['current', 'A', 'B'];
  const opt = JSON.parse(process.argv[3] || '{}'); const rows = [];
  for (const cc of [100, 200]) for (const m of models) for (const [name, a, v] of pairs) {
    const r = bumpTest(m, a, v, cc, opt);
    const c = bumpTest(m, a, v, cc, { ...opt, noCollide: true }); // same manoeuvre, karts pass through each other
    const lostV = (c.progV - r.progV) / r.V.stats.maxSpeed, lostA = (c.progA - r.progA) / r.A.stats.maxSpeed;
    rows.push({ cc, m, name, ticks: r.nTicks, pushU: +r.maxDevU.toFixed(1), pushPct: Math.round(r.maxDevLat * 100), off: r.off, vLoss: Math.round(r.spdLossV), vLost: +lostV.toFixed(3), aLoss: Math.round(r.spdLossA), aLost: +lostA.toFixed(3) });
    console.log([cc + 'cc', m.padEnd(7), name.padEnd(38), `contactTicks ${r.nTicks}`, `victim push ${r.maxDevU.toFixed(0)}u (${(r.maxDevLat * 100).toFixed(0)}% halfwidth)`, `off=${r.off ? 'YES' : 'no'}`, `victim minus ${r.spdLossV.toFixed(0)} u/s, time lost ${lostV.toFixed(3)}s`, `attacker minus ${r.spdLossA.toFixed(0)} u/s, lost ${lostA.toFixed(3)}s`].join(' | '));
  }
  if (process.argv[4]) console.log(JSON.stringify(rows));
}
