import { stepKart, makeKart, TICK, TUNE } from '/home/user/DarwinCars/src/shared/physics.js';
const D = (r) => r * 180 / Math.PI;
function straight(grip) {
  const N = 100000, pts = [], tangents = [];
  for (let i = 0; i < N; i++) { pts.push([i * 14, 0]); tangents.push(0); }
  return { N, pts, tangents, half: 1e6, grip, bounds: { minX: -1e9, maxX: 1e9, minY: -1e9, maxY: 1e9 }, zones: [], glideRings: [], boostPads: [],
    nearest: (x, y) => ({ idx: Math.max(0, Math.min(N - 1, Math.round(x / 14))), dist: Math.abs(y) }), zoneAt: () => null };
}
const setups = [
  ['light  ribbit+zipper', 'ribbit', 'zipper'],
  ['medium ziggy+buggy  ', 'ziggy', 'buggy'],
  ['heavy  rumble+comet ', 'rumble', 'comet'],
  ['heavy  rumble+tubby ', 'rumble', 'tubby'],
];
const ccs = [50, 100, 150, 200];
function fresh(ch, kt, cc, speed, grip = 10) {
  const tr = straight(grip);
  const k = makeKart({ id: 'p', character: ch, kart: kt, cc, x: 1000, y: 0, angle: 0 });
  k.speed = speed; k.vx = speed; k.vy = 0;
  return { k, tr };
}
console.log('== full-lock turn rate (deg/s) vs speed, measured with stepKart (1 tick), road, no drift');
const speeds = [100, 140, 200, 250, 300, 360, 420, 480];
console.log('setup                 cc   maxSpd  ' + speeds.map(s => String(s).padStart(5)).join(' ') + '   @top');
for (const cc of ccs) for (const [lbl, ch, kt] of setups) {
  const row = speeds.map(v => { const { k, tr } = fresh(ch, kt, cc, v); const a0 = k.angle; stepKart(k, { steer: 1, gas: false, brake: false, drift: false }, TICK, tr); return D(k.angle - a0) / TICK; });
  const { k: k0 } = fresh(ch, kt, cc, 0); const top = k0.stats.maxSpeed;
  const { k, tr } = fresh(ch, kt, cc, top); const a0 = k.angle; stepKart(k, { steer: 1, gas: true, brake: false, drift: false }, TICK, tr);
  console.log(`${lbl} ${String(cc).padStart(4)} ${top.toFixed(0).padStart(6)}   ` + row.map(r => r.toFixed(0).padStart(5)).join(' ') + `   ${(D(k.angle - a0) / TICK).toFixed(0).padStart(4)}  (turnRate stat ${k0.stats.turnRate.toFixed(2)} rad/s, gripMul ${k0.stats.gripMul.toFixed(2)})`);
}
console.log('\n== taps at top speed, gas held, full lock then steer 0 for 1 s (grip 10 = meadow/neon/sky; 4.5 = frosty)');
console.log('setup                 cc  grip tap(s)  dAngle@release  dAngle+1s  velDir@release  maxSlip  t(vel within 1deg)  lateral@+1s(u)');
for (const grip of [10, 4.5]) for (const cc of ccs) for (const [lbl, ch, kt] of setups) for (const tap of [0.1, 0.25, 0.5]) {
  if (grip !== 10 && cc !== 100) continue;
  const { k: k0 } = fresh(ch, kt, cc, 0);
  const { k, tr } = fresh(ch, kt, cc, k0.stats.maxSpeed, grip);
  const n = Math.round(tap / TICK); let aRel = 0, vRel = 0, maxSlip = 0, tSettle = null;
  for (let i = 0; i < n + 60; i++) {
    stepKart(k, { steer: i < n ? 1 : 0, gas: true, brake: false, drift: false }, TICK, tr);
    const slip = D(k.angle - Math.atan2(k.vy, k.vx)); maxSlip = Math.max(maxSlip, Math.abs(slip));
    if (i === n - 1) { aRel = D(k.angle); vRel = D(Math.atan2(k.vy, k.vx)); }
    if (i >= n - 1 && tSettle === null && Math.abs(slip) < 1) tSettle = (i - n + 1) * TICK;
  }
  console.log(`${lbl} ${String(cc).padStart(4)} ${String(grip).padStart(4)}  ${tap.toFixed(2)}  ${aRel.toFixed(1).padStart(10)}  ${D(k.angle).toFixed(1).padStart(10)}  ${vRel.toFixed(1).padStart(12)}  ${maxSlip.toFixed(1).padStart(7)}  ${(tSettle ?? NaN).toFixed(2).padStart(10)}  ${k.y.toFixed(0).padStart(10)}`);
}
