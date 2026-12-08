import fs from 'node:fs';
import { simulate } from '/home/user/DarwinCars/tools/playtest/sim.mjs';
const s = JSON.parse(fs.readFileSync('/home/user/DarwinCars/playtest/runs/e-clover-lagoon/session.json'));
const sim = simulate(s.cfg, s.log, { record: true });
const L = sim.playerLog, track = sim.track;
const deg = (r) => Math.round(r * 1800 / Math.PI) / 10;
const ad = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
console.log('water zones idx:', track.zones.filter(z=>z.kind==='water').map(z=>[z.from,z.to]), 'N', track.N);
// water time
const wt = L.filter(r=>r.mode==='water').length/60, offw = L.filter(r=>r.mode==='road' && r.off && track.zoneAt(r.idx)?.kind==='water').length/60;
console.log(`time in boat mode ${wt.toFixed(1)}s; time offroad inside river zones (bank, road mode) ${offw.toFixed(1)}s; total off ${(L.filter(r=>r.off).length/60).toFixed(1)}s`);
// segments of the log
let t = 0; const segs = [];
for (let i = 0; i < s.log.length; i++) { const st = sim.segStarts[i]; if (st === undefined) break; segs.push({ i, st, ...s.log[i] }); }
const pathDir = (j) => Math.atan2(L[j+1].y - L[j-1].y, L[j+1].x - L[j-1].x);
console.log('Full-stick (|s|>=0.9) segments starting in a river zone:');
for (const g of segs) {
  if (Math.abs(g.steer) < 0.9) continue;
  const j0 = L.findIndex(r => r.t > g.st + 0.001); if (j0 < 1) continue;
  const z = track.zoneAt(L[j0].idx); if (!z || z.kind !== 'water') continue;
  const n = Math.round(g.dur * 60), j1 = Math.min(L.length - 2, j0 + n - 1), j2 = Math.min(L.length - 2, j1 + 30);
  const r0 = L[j0 - 1], r1 = L[j1], r2 = L[j2];
  const yaw = deg(ad(r1.a, r0.a)), road = deg(ad(track.tangents[r1.idx], track.tangents[r0.idx]));
  const modes = [...new Set(L.slice(j0, j1 + 1).map(r => r.mode + (r.off ? '/off' : '')))].join(',');
  const spins = L.slice(j0, j1+1).some(r=>r.spin>0);
  console.log(`t=${g.st.toFixed(2)} s=${g.steer} dur=${g.dur} ${g.drift?'DRIFT ':''}| spd ${r0.spd}->${r1.spd} | kart yaw ${yaw} deg (rate ${(Math.abs(yaw)/g.dur).toFixed(0)} deg/s) | road bend ${road} | hdg ${deg(r0.hdg)} -> ${deg(r1.hdg)} (+0.5s: ${deg(r2.hdg)}) | path dir change ${deg(ad(pathDir(j1), pathDir(j0)))} (+0.5s: ${deg(ad(pathDir(j2), pathDir(j0)))}) | lat ${r0.lat}->${r1.lat}->${r2.lat} | ${modes}${spins?' SPIN':''}`);
}
