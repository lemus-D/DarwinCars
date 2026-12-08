import fs from 'node:fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync('/home/user/DarwinCars/playtest/runs/c-bao-canyon/session.json'));
const sim = simulate(s.cfg, s.log, { record: true });
const { frames, events, R } = sim;
console.log('rush events:', events.filter(e=>e.e==='rush').map(e=>`${e.t}:${e.id}/${R.karts.get(e.id).name}`).join(' '));
console.log('hit events at ~68:', events.filter(e=>e.t>67&&e.t<70&&(e.e==='hit'||e.e==='bump')).map(e=>JSON.stringify(e)).join(' '));
const CAMBACK = 165;
for (const f of frames.filter(f => f.t >= 65.5 && f.t <= 68.6)) {
  const me = f.k.find(k=>k[0]==='p1'), z = f.k.find(k=>k[0]==='b2');
  const a = me[3], dx = z[1]-me[1], dy = z[2]-me[2];
  const fwd = dx*Math.cos(a)+dy*Math.sin(a), right = -dx*Math.sin(a)+dy*Math.cos(a);
  // approx camera: CAMBACK behind along kart heading (actual cam heading smoothed)
  const camDist = Math.hypot(fwd + CAMBACK, right);
  const inFront = fwd + CAMBACK > 0;
  console.log(`${f.t} zoomer rel fwd=${fwd.toFixed(0)} right=${right.toFixed(0)} dist=${Math.hypot(dx,dy).toFixed(0)} camDist~${camDist.toFixed(0)} ${!inFront?'BEHIND CAMERA':camDist<95?'HIDDEN(<95 from cam)':'visible'} zBoost=${z[7]}`);
}
