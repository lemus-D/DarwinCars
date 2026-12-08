import { TUNE, TICK, makeKart, stepKart } from '/home/user/DarwinCars/src/shared/physics.js';
const N = 20000, SP = 14;
export function straight(grip = 10, half = 125) {
  const pts = [], tangents = [];
  for (let i = 0; i < N; i++) { pts.push([i * SP, 0]); tangents.push(0); }
  return { pts, tangents, N, half, grip, bounds: { minX: -1e6, minY: -1e6, maxX: 1e7, maxY: 1e6 },
    nearest(x, y) { const idx = Math.max(0, Math.min(N - 1, Math.round(x / SP))); return { idx, dist: Math.abs(y) }; },
    zoneAt: () => null, zoneTf: () => 0, zoneT: () => 0 };
}
export function kartAt(character, kart, cc, speed) {
  const k = makeKart({ id: 'p', name: 'p', character, kart, cc, x: 0, y: 0, angle: 0, idx: 0 });
  k.speed = speed ?? k.stats.maxSpeed; k.vx = k.speed; k.vy = 0; return k;
}
// run segments [{dur|ticks, steer, drift, gas}] and return per-tick log
export function run(k, segs, track = straight()) {
  const L = []; let t = 0;
  for (const s of segs) {
    const n = s.ticks ?? Math.max(1, Math.round(s.dur / TICK));
    for (let i = 0; i < n; i++) {
      // keep the kart on the "road": ignore lateral (huge half width) 
      stepKart(k, { steer: s.steer, gas: s.gas ?? true, brake: !!s.brake, drift: !!s.drift }, TICK, track);
      t++; L.push({ tick: t, t: t * TICK, a: k.angle, spd: k.speed, dr: k.drifting, dc: k.driftCharge, dT: k.driftT, hop: k.hop, boost: k.boost, slip: Math.atan2(Math.sin(k.angle - Math.atan2(k.vy, k.vx)), Math.cos(k.angle - Math.atan2(k.vy, k.vx))) });
    }
  }
  return L;
}
