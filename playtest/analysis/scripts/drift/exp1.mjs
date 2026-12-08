import { TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { straight, kartAt, run } from './mini.mjs';
const T = straight(10, 1e5);
// A. hop window length
{ const k = kartAt('ribbit','zipper',100); const L = run(k, [{ ticks: 30, steer: 0, drift: true }], T);
  const n = L.filter(r => r.hop > 0).length; console.log(`A. hop>0 ticks after press: ${n} (= ${(n*TICK).toFixed(3)} s); hop at tick 18 = ${L[17].hop}`); }
// B. steer threshold at full speed (press with constant steer)
{ const out = [];
  for (const s of [0.2,0.25,0.3,0.30001,0.31,0.35,0.4,0.5]) { const k = kartAt('ribbit','zipper',100); const L = run(k,[{ticks:30,steer:s,drift:true}],T); out.push(`${s}:${L.some(r=>r.dr)?'Y':'n'}`); }
  console.log('B. constant steer, drift held 0.5s, 100cc full speed:', out.join(' ')); }
// C. delayed steer: press with s=0.15 for n ticks then s=0.6
{ const out = [];
  for (const n of [5,10,15,16,17,18,19,20,24]) { const k = kartAt('ribbit','zipper',100); const L = run(k,[{ticks:n,steer:0.15,drift:true},{ticks:30,steer:0.6,drift:true}],T); const st = L.findIndex(r=>r.dr); out.push(`${n}t(${(n/60).toFixed(3)}s):${st>=0?'start@tick'+(st+1):'NO'}`); }
  console.log('C. s=0.15 for n ticks, then s=0.6 (drift held):', out.join(' ')); }
// D. speed minimum per class
for (const cc of [50,100,150,200]) { const out = [];
  for (const v of [100,140,150,160,161,180,200,208,209,240]) { const k = kartAt('ribbit','zipper',cc,v); const L = run(k,[{ticks:5,steer:1,drift:true, gas:false}],T); out.push(`${v}:${L.some(r=>r.dr)?'Y':'n'}`); }
  console.log(`D. ${cc}cc (min ${160*{50:.86,100:1,150:1.15,200:1.3}[cc]}): `, out.join(' ')); }
// E. re-press while hop still running does not re-hop; drift held from previous segment doesn't hop
{ const k = kartAt('ribbit','zipper',100); const L = run(k,[{ticks:30,steer:0,drift:true},{ticks:20,steer:0.8,drift:true}],T);
  console.log('E. held drift through s=0 (0.5s) then s=0.8 still held: started?', L.some(r=>r.dr)); }
{ const k = kartAt('ribbit','zipper',100); const L = run(k,[{ticks:30,steer:0,drift:true},{ticks:1,steer:0,drift:false},{ticks:20,steer:0.8,drift:true}],T);
  console.log('E2. same but 1-tick release before s=0.8: started?', L.some(r=>r.dr)); }
// F. hop timing vs fresh press on press tick: drift on press tick?
{ const k = kartAt('ribbit','zipper',100); const L = run(k,[{ticks:3,steer:0.5,drift:true}],T); console.log('F. drift starts on press tick:', L[0].dr); }
