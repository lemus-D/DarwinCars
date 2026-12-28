// Builds a playable track from control points: smooth centerline, lookup helpers, scenery.

const SPACING = 14; // px between centerline samples
export const RAMP_H = 22; // launch ramp lip height (the scenery builds the ramp to match)

/**
 * Height of a glider at progress t (0..1) through a glide zone: a quick climb off the ramp lip,
 * then a long, gentle descent that steepens only near the landing. Most of the gap is spent high up.
 */
export function glideHeight(zone, t) {
  const L = 0.14, peak = zone.peak || 150;
  t = Math.max(0, Math.min(1, t));
  if (t < L) return RAMP_H + (peak - RAMP_H) * Math.sin((t / L) * Math.PI / 2);
  const u = (t - L) / (1 - L);
  return peak * (1 - Math.pow(u, 2.2));
}

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Routes (raised decks): deck height, length of the ramps, the paved lead-in / run-out at either end, a hop gap and the entrance gap. */
export const DECK = { h: 34, ramp: 100, apron: 240, gap: 44, leap: 110 };
const STEP = 10; // units between samples of a route

/** One route off the main road (def.routes): its centreline, holes and pads, in distance s along the deck. */
export function buildRoute(r, i, track) {
  const { pts, tangents, N, half } = track;
  // a mouth sits just off the kerb and points away from the road (dir 1) or back into it (dir -1), at an angle to it
  const mouth = (f, dir, turn) => {
    const j = Math.round(f * N) % N, a = tangents[j], lat = r.side * (half + 100);
    return { j, x: pts[j][0] - Math.sin(a) * lat, y: pts[j][1] + Math.cos(a) * lat, a: a + r.side * dir * turn };
  };
  const A = mouth(r.from, 1, r.turn[0]), B = mouth(r.to, -1, r.turn[1]);
  const off = (m, d) => [m.x + Math.cos(m.a) * d, m.y + Math.sin(m.a) * d];
  // straight for a while at the start (so the entrance can be lined up) and a little at the end, one smooth curve in between
  const p0 = off(A, 230), p3 = off(B, -80), p1 = off(A, 230 + r.pull[0]), p2 = off(B, -80 - r.pull[1]);
  const dense = [];
  for (let q = 0; q < 24; q++) dense.push(off(A, (230 * q) / 24));
  for (let q = 0; q < 240; q++) {
    const t = q / 240, u = 1 - t, w = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    dense.push([0, 1].map((c) => w[0] * p0[c] + w[1] * p1[c] + w[2] * p2[c] + w[3] * p3[c]));
  }
  for (let q = 0; q < 8; q++) dense.push(off(B, -80 + 10 * q));
  dense.push([B.x, B.y]);
  const at = [0];
  for (let k = 1; k < dense.length; k++) at.push(at[k - 1] + Math.hypot(dense[k][0] - dense[k - 1][0], dense[k][1] - dense[k - 1][1]));
  const len = at[at.length - 1], n = Math.round(len / STEP), step = len / n, line = [];
  for (let k = 0, j = 1; k <= n; k++) {
    while (j < at.length - 1 && at[j] < k * step) j++;
    const t = Math.min(1, (k * step - at[j - 1]) / (at[j] - at[j - 1] || 1));
    line.push([dense[j - 1][0] + (dense[j][0] - dense[j - 1][0]) * t, dense[j - 1][1] + (dense[j][1] - dense[j - 1][1]) * t]);
  }
  const angles = line.map((_, k) => { const a = line[Math.max(0, k - 1)], b = line[Math.min(n, k + 1)]; return Math.atan2(b[1] - a[1], b[0] - a[0]); });
  const holes = r.gaps.map((f) => ({ from: f * len - DECK.gap / 2, to: f * len + DECK.gap / 2, leap: false }));
  if (r.gate === 'boost') holes.unshift({ from: DECK.ramp, to: DECK.ramp + DECK.leap, leap: true });
  const route = {
    i, id: i + 1, kind: r.kind, gate: r.gate, half: r.half, pts: line, angles, len, step, n, holes, from: A.j, to: B.j,
    /** deck height at distance s: a ramp up at the start, down at the end */
    height: (s) => DECK.h * Math.max(0, Math.min(1, s / DECK.ramp, (len - s) / DECK.ramp)),
    hole: (s) => holes.find((h) => s > h.from && s < h.to) || null,
    /** where (x, y) is on the deck: nearest sample j (searched around a hint), distance along s, sideways lat (units, + = right) */
    where(x, y, hint = -1) {
      let j = 0, bd = Infinity;
      for (let k = hint < 0 ? 0 : Math.max(0, hint - 8), e = hint < 0 ? n : Math.min(n, hint + 8); k <= e; k++) {
        const d = (line[k][0] - x) ** 2 + (line[k][1] - y) ** 2;
        if (d < bd) { bd = d; j = k; }
      }
      const a = angles[j], dx = x - line[j][0], dy = y - line[j][1];
      return { j, s: j * step + dx * Math.cos(a) + dy * Math.sin(a), lat: -dx * Math.sin(a) + dy * Math.cos(a), a };
    },
  };
  route.pads = r.pads.map((f) => { const j = Math.round(f * n); return { x: line[j][0], y: line[j][1], angle: angles[j], w: 0.2, z: DECK.h, route: route.id }; });
  return route;
}

export function buildTrack(def) {
  const P = def.points;
  const n = P.length;
  // dense spline
  const dense = [];
  for (let i = 0; i < n; i++) {
    const p0 = P[(i - 1 + n) % n], p1 = P[i], p2 = P[(i + 1) % n], p3 = P[(i + 2) % n];
    for (let k = 0; k < 40; k++) dense.push(catmull(p0, p1, p2, p3, k / 40));
  }
  // resample to even spacing
  const pts = [dense[0]];
  let acc = 0;
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1], b = dense[i % dense.length];
    let segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let start = 0;
    while (acc + (segLen - start) >= SPACING) {
      const need = SPACING - acc;
      start += need;
      const t = start / segLen;
      pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      acc = 0;
    }
    acc += segLen - start;
  }
  if (Math.hypot(pts[pts.length - 1][0] - pts[0][0], pts[pts.length - 1][1] - pts[0][1]) < SPACING * 0.6) pts.pop();

  const N = pts.length;
  const tangents = pts.map((p, i) => {
    const a = pts[(i - 1 + N) % N], b = pts[(i + 1) % N];
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    return ang;
  });

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of pts) { minX = Math.min(minX, x); minY = Math.min(minY, y); maxX = Math.max(maxX, x); maxY = Math.max(maxY, y); }
  const pad = def.width + 450;
  const bounds = { minX: minX - pad, minY: minY - pad, maxX: maxX + pad, maxY: maxY + pad };

  const half = def.width / 2;

  const track = {
    def, pts, N, tangents, half, bounds, grip: def.grip,
    length: N * SPACING,

    // nearest sample index, searching around a hint for speed
    nearest(x, y, hint = -1) {
      let best = -1, bd = Infinity;
      if (hint >= 0) {
        for (let o = -45; o <= 45; o++) {
          const i = (hint + o + N) % N;
          const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
          if (d < bd) { bd = d; best = i; }
        }
        if (bd < (half * 2.5) ** 2) return { idx: best, dist: Math.sqrt(bd) };
      }
      for (let i = 0; i < N; i++) {
        const d = (pts[i][0] - x) ** 2 + (pts[i][1] - y) ** 2;
        if (d < bd) { bd = d; best = i; }
      }
      return { idx: best, dist: Math.sqrt(bd) };
    },

    // point at fraction f along the loop with lateral offset (-1..1 of half width)
    at(f, lateral = 0) {
      const i = ((Math.round(f * N) % N) + N) % N;
      const a = tangents[i];
      return {
        x: pts[i][0] - Math.sin(a) * lateral * half,
        y: pts[i][1] + Math.cos(a) * lateral * half,
        angle: a, idx: i,
      };
    },
  };

  // starting grid: two columns behind the start line
  track.gridSlot = (slot) => {
    const row = Math.floor(slot / 2), col = slot % 2;
    const back = 4 + row * 5; // samples behind the line
    const i = (N - back) % N;
    const a = tangents[i];
    const lat = col === 0 ? -0.4 : 0.4;
    return { x: pts[i][0] - Math.sin(a) * lat * half, y: pts[i][1] + Math.cos(a) * lat * half, angle: a, idx: i };
  };

  // zones: def.zones holds lap fractions; here they become sample indices.
  // water: the road is a river (karts become boats). glide: a ramp at `from`, no road until `to`.
  const zones = [];
  for (const kind of ['water', 'glide']) {
    for (const [f0, f1] of (def.zones && def.zones[kind]) || []) {
      const from = Math.round(f0 * N), to = Math.round(f1 * N);
      const z = { kind, from, to, len: (to - from) * SPACING };
      // peak height ~130..190 units, scaled with the length of the gap
      if (kind === 'glide') z.peak = 130 + 60 * Math.max(0, Math.min(1, (z.len - 600) / 900));
      zones.push(z);
    }
  }
  zones.sort((a, b) => a.from - b.from);
  track.zones = zones;
  track.zoneAt = (idx) => {
    for (const z of zones) if (idx >= z.from && idx < z.to) return z;
    return null;
  };
  track.zoneT = (idx, zone) => Math.max(0, Math.min(1, (idx - zone.from) / (zone.to - zone.from)));
  // like zoneT but continuous: the position between samples is projected onto the centerline
  track.zoneTf = (x, y, idx, zone) => {
    const a = tangents[idx];
    const f = Math.max(-0.5, Math.min(0.5, ((x - pts[idx][0]) * Math.cos(a) + (y - pts[idx][1]) * Math.sin(a)) / SPACING));
    return Math.max(0, Math.min(1, (idx + f - zone.from) / (zone.to - zone.from)));
  };
  // is this sample index inside (or right next to) a glide gap?
  const inGap = (idx, margin = 3) => zones.some((z) => z.kind === 'glide' && idx >= z.from - margin && idx <= z.to + margin);

  // boost pads and item boxes (never inside a glide gap: they slide to just past the landing)
  const place = (f, lat) => {
    let p = track.at(f, lat);
    if (inGap(p.idx, 4)) {
      const z = zones.find((q) => q.kind === 'glide' && p.idx >= q.from - 4 && p.idx <= q.to + 4);
      p = track.at((z.to + 8) / N, lat);
    }
    return p;
  };
  // A pad is a lap fraction (full-width pad across the middle) or [fraction, side]: a narrow pad on one
  // side of the road. side 'in' / 'out' puts it on the inside / outside of the bend there, so the fast line
  // is a choice (a tight inside line, or a wide one) instead of one queue everyone follows.
  track.bendAt = (i) => {
    const d = tangents[(i + 25) % N] - tangents[(i - 5 + N) % N];
    return Math.atan2(Math.sin(d), Math.cos(d)); // + = bends left
  };
  track.boostPads = (def.boostPads || []).map((e) => {
    if (!Array.isArray(e)) return { ...place(e, 0), w: 0.42 };
    const [f, side] = e;
    let lat = side;
    if (side === 'in' || side === 'out') {
      const s = Math.sign(track.bendAt(Math.round(f * N) % N)) || 1;
      lat = (side === 'in' ? s : -s) * 0.56;
    }
    return { ...place(f, lat), w: 0.26 };
  });
  // boost rings hanging in each glide gap, staggered left and right: steer through them to pull ahead
  track.glideRings = [];
  zones.filter((z) => z.kind === 'glide').forEach((z, zi) => {
    const lats = zi % 2 ? [0.48, -0.45, 0.5, -0.46] : [-0.48, 0.45, -0.5, 0.46];
    [0.24, 0.43, 0.62, 0.8].forEach((t, k) => {
      const p = track.at((z.from + (z.to - z.from) * t) / N, lats[k]);
      track.glideRings.push({ x: p.x, y: p.y, z: glideHeight(z, t), angle: p.angle, idx: p.idx });
    });
  });
  track.itemBoxes = [];
  (def.itemRows || []).forEach((f) => {
    for (const lat of [-0.55, 0, 0.55]) track.itemBoxes.push({ ...place(f, lat), i: track.itemBoxes.length });
  });

  track.routes = (def.routes || []).map((r, i) => buildRoute(r, i, track));
  for (const r of track.routes) track.boostPads.push(...r.pads);
  /** The paved strip leading onto (or off) a deck at this point, if any. */
  track.apronAt = (x, y) => track.routes.some((r) => {
    if (Math.hypot(x - r.pts[0][0], y - r.pts[0][1]) < 320) { const w = r.where(x, y, 0); if (w.s <= 0 && w.s > -DECK.apron && Math.abs(w.lat) < r.half) return true; }
    if (Math.hypot(x - r.pts[r.n][0], y - r.pts[r.n][1]) < 320) { const w = r.where(x, y, r.n); if (w.s >= r.len && w.s < r.len + DECK.apron && Math.abs(w.lat) < r.half) return true; }
    return false;
  });
  /** Deck height under a point (0 = no deck there). */
  track.deckAt = (x, y) => {
    for (const r of track.routes) { const w = r.where(x, y); if (w.s > 0 && w.s < r.len && Math.abs(w.lat) <= r.half + 8) return r.height(w.s); }
    return 0;
  };

  // scenery: seeded so every phone sees the same world
  const rnd = mulberry32(def.id.split('').reduce((s, c) => s * 31 + c.charCodeAt(0), 7));
  const decor = [];
  const types = def.theme.decor || ['tree'];
  for (let tries = 0; tries < 3600 && decor.length < 460; tries++) {
    const x = bounds.minX + rnd() * (bounds.maxX - bounds.minX);
    const y = bounds.minY + rnd() * (bounds.maxY - bounds.minY);
    const { dist } = track.nearest(x, y);
    if (dist < half + 60) continue;
    decor.push({ x, y, type: types[Math.floor(rnd() * types.length)], s: 0.7 + rnd() * 0.7, r: rnd() * Math.PI * 2, seed: rnd() });
  }
  track.decor = decor;
  return track;
}
