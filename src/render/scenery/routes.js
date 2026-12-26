// Shortcuts and alternate routes: raised decks on posts, dressed to suit each course. Shapes come straight from
// track.routes, so what you see is what the physics drives on (edges, holes, barrier and entrance gap).
import * as THREE from 'three';
import { Builder } from './kit.js';
import { mix } from './dressing.js';
import { DECK } from '../../shared/track.js';

// deck: two alternating plank colours; edge: side rails; post: legs [bottom, top]; foot: how deep the legs go
const STYLE = {
  meadow: { deck: ['#d9a566', '#cc9455'], edge: '#fff8ec', post: ['#8a5a38', '#b1804f'], foot: 0 },
  canyon: { deck: ['#b06f48', '#a0603d'], edge: '#ffe0a8', post: ['#6a3d2c', '#94583c'], foot: 0 },
  frosty: { deck: ['#a9dcf7', '#96cdf0'], edge: '#ffffff', post: ['#7fb4dc', '#d8f0ff'], foot: 0 },
  neon: { deck: ['#3d3480', '#352c72'], edge: '#7dffe0', post: ['#2b2358', '#51449a'], foot: 0, glow: true },
  lagoon: { deck: ['#e2c188', '#d3ae72'], edge: '#ff8f7a', post: ['#8a6a3c', '#c49c5c'], foot: -14 },
  sky: { deck: ['#fff1fa', '#f3dff2'], edge: '#ffd061', post: null, foot: 0 },
};
// what each kind means, the same on every course: red = shortcut, blue = alternate route
const SIGN = { short: '#ff5a5f', alt: '#4a9dff' };
const WARN = ['#ffd23f', '#4a2d5c'];

export function buildRoutes(ctx) {
  const st = STYLE[ctx.track.def.id] || STYLE.meadow, B = new Builder({ chunk: 700 }), glow = st.glow ? { glow: true } : undefined;
  for (const r of ctx.track.routes) {
    const W = r.half * 2;
    /** Runs fn in a frame at distance s along the deck (x forward, z to the right), tilted with its slope. */
    const on = (s, y, fn) => {
      const f = Math.max(0, Math.min(r.n, s / r.step)), j = Math.min(r.n - 1, Math.floor(f)), t = f - j, p = r.pts[j], q = r.pts[j + 1];
      const a = r.angles[j], over = s < 0 ? s : s > r.len ? s - r.len : 0;
      B.at(p[0] + (q[0] - p[0]) * t + Math.cos(a) * over, y, p[1] + (q[1] - p[1]) * t + Math.sin(a) * over, -a, 1, fn);
    };
    const slope = (s) => Math.atan2(r.height(Math.min(r.len, s + 5)) - r.height(Math.max(0, s - 5)), 10);

    // paved lead-in and run-out between the kerb and the deck, with arrows pointing the way
    const road = ctx.half + 7, cell = 12, across = Math.round(W / cell), off = (p) => ctx.near(p.x, p.z).d > road;
    for (const [end, dir] of [[0, -1], [r.len, 1]]) {
      const j = end ? r.n : 0, a = r.angles[j], cs = Math.cos(a), sn = Math.sin(a), at = (d, l) => ({ x: r.pts[j][0] + cs * d * dir - sn * l, z: r.pts[j][1] + sn * d * dir + cs * l });
      for (let d = cell / 2; d < DECK.apron; d += cell) {
        let l0 = null, l1 = null;
        for (let k = 0; k < across; k++) { const l = -r.half + ((k + 0.5) * W) / across; if (off(at(d, l))) { l0 ??= l; l1 = l; } }
        if (l0 === null) continue;
        const w = l1 - l0 + W / across, p = at(d, (l0 + l1) / 2);
        B.at(p.x, 0, p.z, -a, 1, () => B.box(mix(st.deck[0], '#4a2d5c', 0.12), cell, 1.6, w, 0, -0.6, 0, { b: 0 }));
      }
      for (const d of [30, 62, 94]) { const p = at(d, 0); if (ctx.near(p.x, p.z).d > road + 26) B.at(p.x, 0, p.z, -a, 1, () => { for (const z of [-1, 1]) B.box(SIGN[r.kind], 30, 0.5, 8, 0, 1, z * 9, { ry: z * 0.75, b: 0, ...glow }); }); }
    }

    // planks, leaving the holes open
    const L = 14, n = Math.round(r.len / L), len = r.len / n;
    for (let k = 0; k < n; k++) {
      const s0 = k * len, s1 = s0 + len;
      // trim planks at the lip of a hole so the open part is exactly as long as the physics says
      let a = s0, b = s1;
      for (const h of r.holes) { if (a >= h.from && a < h.to) a = Math.min(b, h.to); if (b > h.from && b <= h.to) b = Math.max(a, h.from); if (a < h.from && b > h.to) b = h.from; }
      if (b - a < 1) continue;
      const s = (a + b) / 2, rz = slope(s), w = (b - a) / Math.cos(rz);
      const lip = r.holes.find((h) => (s < h.from && h.from - s < 34) || (s > h.to && s - h.to < 16));
      on(s, r.height(s), () => {
        B.box(lip ? WARN[k % 2] : st.deck[k % 2], w - 0.8, 5, W + 8, 0, -4.8, 0, { rz, b: 0, ...(lip ? glow : null) });
        for (const z of [-1, 1]) B.box(st.edge, w + 1, 5, 4, 0, -1.5, z * (r.half + 6), { rz, b: 0, ...glow });
      });
    }

    // legs, in pairs with a cross beam; the sky decks hang from little clouds instead
    for (let s = 60; s < r.len - 40; s += 96) {
      const hole = r.hole(s), at = hole ? hole.to + 12 : s, h = r.height(at);
      if (h < 14) continue;
      on(at, 0, () => {
        if (!st.post) { for (const [x, z, q] of [[0, 0, 26], [-22, -26, 19], [20, 28, 21]]) B.sph(['#d9c8ee', '#ffffff'], q, x, h - 12 - q * 0.6, z, 1.25, 0.62, 1.2); return; }
        for (const z of [-1, 1]) B.cyl(st.post, 6, 5, h - 5 - st.foot, 0, st.foot, z * (r.half - 8));
        B.box(st.post[1], 7, 6, W - 6, 0, h - 11, 0);
      });
    }

    // the mouth: striped posts either side, and the barrier to hop or the lip of the gap to clear
    on(0, 0, () => {
      for (const z of [-1, 1]) {
        const Z = z * (r.half + 16);
        for (let k = 0; k < 5; k++) B.cyl(k % 2 ? '#ffffff' : SIGN[r.kind], 6, 6, 14, 0, k * 14, Z, glow);
        B.sph(SIGN[r.kind], 10, 0, 78, Z, 1, 1, 1, glow);
        // pictures of what to do: an up arrow for "hop", a double arrow for "boost"
        const up = r.gate === 'hop';
        B.box('#fff8fc', 4, 34, 27, -8, 34, Z);
        for (const y of up ? [52] : [44, 58]) for (const q of [-1, 1]) B.box(up ? '#3fb871' : '#ff8a2a', 2, 6, 14, -11, y - 3, Z + q * 4.3, { rx: q * 0.75, b: 0 });
      }
      if (r.gate === 'hop') for (let k = 0; k < 8; k++) B.box(WARN[k % 2], 7, 8, W / 8, 0, 0, -r.half + (k + 0.5) * (W / 8), glow);
    });
  }
  return B.build();
}

/** Is a spot on or right beside a route (or the ground its lead-ins cover)? Scenery there is left out. */
export function onRoute(track, x, z, margin) {
  for (const r of track.routes) {
    const w = r.where(x, z);
    if (w.s > -DECK.apron - 40 && w.s < r.len + DECK.apron + 40 && Math.abs(w.lat) < r.half + margin) return true;
  }
  return false;
}

/**
 * For Builder: tells whether scenery is in the way of a deck. (x, z) alone: is this spot on a deck or right beside it?
 * With a height: would this point be in the space karts and the camera need? A coarse grid keeps the many calls cheap.
 */
export function routeKeepOut(track) {
  const CELL = 60, near = new Set(), key = (x, z) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);
  for (const r of track.routes) for (let s = -DECK.apron - 40; s < r.len + DECK.apron + 40; s += 30) {
    const j = Math.max(0, Math.min(r.n, Math.round(s / r.step))), a = r.angles[j], o = s < 0 ? s : s > r.len ? s - r.len : 0;
    for (let l = -r.half - 60; l <= r.half + 60; l += 30) near.add(key(r.pts[j][0] + Math.cos(a) * o - Math.sin(a) * l, r.pts[j][1] + Math.sin(a) * o + Math.cos(a) * l));
  }
  return (x, z, y) => {
    if (!near.has(key(x, z))) return false;
    if (y === undefined) return onRoute(track, x, z, 25);
    if (y > 150) return false;
    return track.routes.some((r) => { const w = r.where(x, z); return w.s > -DECK.apron && w.s < r.len + DECK.apron && Math.abs(w.lat) < r.half + 14 && y > r.height(w.s) + 2 - (w.s > 0 && w.s < r.len ? 10 : 0); });
  };
}
