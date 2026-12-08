import { tracks, bends, deg, SP } from './lib.mjs';
import { kartStats } from './physx.js';
const S = kartStats('shelby', 'zipper', 100);
let all = [];
for (const t of tracks) {
  const b = bends(t);
  console.log(t.def.id, 'N', t.N, 'half', t.half, 'grip', t.grip, 'bends', b.length);
  for (const x of b) {
    const yaw = S.maxSpeed * x.kmax / SP; // rad/s needed at top speed at sharpest point
    const yawMean = S.maxSpeed * Math.abs(x.turn) / (x.len * SP);
    console.log(`  ${x.sign > 0 ? 'R' : 'L'} from ${x.from} len ${x.len} turn ${deg(x.turn).toFixed(0)} Rmin ${x.radiusMin.toFixed(0)} yawPeak ${deg(yaw).toFixed(0)} yawMean ${deg(yawMean).toFixed(0)} deg/s ${x.glide ? 'GLIDE' : ''}${x.water ? 'WATER' : ''}`);
    all.push({ ...x, track: t.def.id, yaw: deg(yaw), yawMean: deg(yawMean) });
  }
}
const ok = all.filter((x) => !x.glide);
const q = (a, p) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))]; };
console.log('bends total', all.length, 'non-glide', ok.length);
for (const key of ['yaw', 'yawMean']) console.log(key, 'p10', q(ok.map((x) => x[key]), 0.1).toFixed(0), 'p25', q(ok.map((x) => x[key]), 0.25).toFixed(0), 'p50', q(ok.map((x) => x[key]), 0.5).toFixed(0), 'p75', q(ok.map((x) => x[key]), 0.75).toFixed(0), 'p90', q(ok.map((x) => x[key]), 0.9).toFixed(0), 'max', Math.max(...ok.map((x) => x[key])).toFixed(0));
console.log('turn deg p25/50/75', [0.25, 0.5, 0.75].map((p) => q(ok.map((x) => Math.abs(deg(x.turn))), p).toFixed(0)).join('/'));
console.log('dur at top speed s p25/50/75', [0.25, 0.5, 0.75].map((p) => q(ok.map((x) => x.len * SP / S.maxSpeed), p).toFixed(2)).join('/'));
console.log('Shelby zipper 100cc maxSpeed', S.maxSpeed, 'turnRate', S.turnRate);
