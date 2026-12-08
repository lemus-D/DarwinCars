import { makeKart, stepKart, collide, TICK } from '/home/user/DarwinCars/src/shared/physics.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
import { TRACKS } from '/home/user/DarwinCars/src/shared/data.js';
const track = buildTrack(TRACKS.find(t=>t.id==='meadow'));
const idx0=1284;
const lat=(k)=>{const ta=track.tangents[k.idx],p=track.pts[k.idx];return (-(k.x-p[0])*Math.sin(ta)+(k.y-p[1])*Math.cos(ta));};
function place(ch,kart,idx,latU,speed){const ta=track.tangents[idx],p=track.pts[idx];
 const k=makeKart({id:ch+kart,character:ch,kart,cc:100,x:p[0]-Math.sin(ta)*latU,y:p[1]+Math.cos(ta)*latU,angle:ta,idx});
 k.speed=speed;k.vx=Math.cos(ta)*speed;k.vy=Math.sin(ta)*speed;return k;}
// symmetric brief tap: both karts steer toward each other for 0.2s, then steer back for 0.2s, then 0
function run(a,ak,b,bk,on){
 const A=place(a,ak,idx0,-24,330),B=place(b,bk,idx0,24,330);
 let c=0,minA=1e9,minB=1e9,maxVa=0,maxVb=0;
 for(let t=0;t<120;t++){
  const s = t<12?0.5:t<24?-0.5:0;
  stepKart(A,{steer:s,gas:true},TICK,track); stepKart(B,{steer:-s,gas:true},TICK,track);
  if(on&&collide(A,B))c++;
  minA=Math.min(minA,A.speed);minB=Math.min(minB,B.speed);
 }
 return {c,A,B,minA,minB,la:lat(A),lb:lat(B)};
}
const P=[['ribbit','zipper','rumble','tubby'],['ribbit','zipper','shelby','zipper'],['ribbit','zipper','ribbit','zipper'],['rumble','tubby','rumble','tubby']];
for(const [a,ak,b,bk] of P){const r=run(a,ak,b,bk,true),z=run(a,ak,b,bk,false);
 const ra=r.B.stats.mass/(r.A.stats.mass+r.B.stats.mass);
 console.log(`${a}/${ak}(m${r.A.stats.mass.toFixed(2)}) vs ${b}/${bk}(m${r.B.stats.mass.toFixed(2)}) ra=${ra.toFixed(2)}: contacts ${r.c}; lateral displacement after 2s A ${(r.la-z.la).toFixed(1)}u  B ${(r.lb-z.lb).toFixed(1)}u (half-width 125); min speed A ${r.minA.toFixed(0)} (no-bump ${z.minA.toFixed(0)}) B ${r.minB.toFixed(0)} (${z.minB.toFixed(0)}); dist lost A ${((z.A.prog-r.A.prog)*14).toFixed(0)}u B ${((z.B.prog-r.B.prog)*14).toFixed(0)}u`);}
