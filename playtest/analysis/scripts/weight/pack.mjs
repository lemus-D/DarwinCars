import { P, D, T, tracks, MODELS, COLLIDE, preStep } from './common.mjs';
const { TICK, makeKart, stepKart, botInput, botProfile, trackEffects } = P;
const models = (process.argv[2] || 'current,A2,B,B2').split(',');
const cc = +(process.argv[3] || 100), level = +(process.argv[4] || 3);
const trks = (process.argv[5] || 'meadow,canyon,neon').split(',');
const SEEDS = +(process.env.SEEDS || 12);
const roster = [['ribbit', 'light'], ['pip', 'light'], ['hoot', 'medium'], ['ziggy', 'medium'], ['rumble', 'heavy'], ['shelby', 'heavy']];
const kartId = process.env.KART || 'buggy';
for (const m of models) {
  const agg = {}; let bumpsTotal = 0, races = 0;
  for (const tr of trks) for (let seed = 1; seed <= SEEDS; seed++) {
    const track = tracks[tr], N = track.N, rnd = T.mulberry32(seed * 7919 + tr.length);
    const order = roster.map((r, i) => roster[(i + seed) % roster.length]);
    const karts = order.map(([ch, cls], slot) => {
      const g = track.gridSlot(slot);
      const k = makeKart({ id: ch, character: ch, kart: kartId, cc, x: g.x, y: g.y, angle: g.angle, idx: g.idx, isBot: true });
      k.prog = g.idx - N; k.cls = cls;
      k.stats = MODELS[m](ch, kartId, cc); k.stats0 = { ...k.stats };
      k.ai = botProfile(level, rnd); k.ai.rubber = 1;
      k.bumps = 0; k.off = 0; k.offAfterBump = 0; k.lastBump = -9;
      return k;
    });
    let t = 0;
    while (karts.some((k) => !k.finished) && t < 400) {
      for (const k of karts) {
        if (k.finished) continue;
        const inp = botInput(k, track, t); preStep(k); stepKart(k, inp, TICK, track); trackEffects(k, track);
        if (k.offroad) { k.off += TICK; if (t - k.lastBump < 1.5) k.offAfterBump += TICK; }
      }
      for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
        const a = karts[i], b = karts[j]; if (a.finished || b.finished) continue;
        const last = (a.touch ||= {})[b.id] ?? -9;
        const hit = COLLIDE[m](a, b);
        if (hit) a.touch[b.id] = t;
        if (hit && t - last > 0.3) { a.bumps++; b.bumps++; a.lastBump = b.lastBump = t; bumpsTotal++; }
      }
      t += TICK;
      for (const k of karts) if (!k.finished && k.prog >= 3 * N) { k.finished = true; k.time = t; }
    }
    races++;
    const sorted = [...karts].sort((a, b) => a.time - b.time);
    sorted.forEach((k, i) => { const A = (agg[k.cls] ||= { n: 0, place: 0, time: 0, bumps: 0, off: 0, offB: 0, wins: 0 }); A.n++; A.place += i + 1; A.time += k.time - sorted[0].time; A.bumps += k.bumps; A.off += k.off; A.offB += k.offAfterBump; if (i === 0) A.wins++; });
  }
  console.log(`${cc}cc lvl${level} ${m.padEnd(7)} bumps/race ${(bumpsTotal / races).toFixed(1)} |`, Object.entries(agg).map(([c, A]) => `${c}: avg place ${(A.place / A.n).toFixed(2)}, wins ${A.wins}/${races}, gap to winner ${(A.time / A.n).toFixed(2)}s, bumps ${(A.bumps / A.n).toFixed(1)}, off-road ${(A.off / A.n).toFixed(2)}s (${(A.offB / A.n).toFixed(2)}s right after a bump)`).join(' | '));
}
