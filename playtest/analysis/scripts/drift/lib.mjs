import { TRACKS, classById } from '/home/user/DarwinCars/src/shared/data.js';
import { buildTrack } from '/home/user/DarwinCars/src/shared/track.js';
export const SP = 14;
export const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
export const deg = (r) => r * 180 / Math.PI;
export const tracks = TRACKS.map((d) => buildTrack(d));
export function lateral(track, idx, x, y) {
  const ta = track.tangents[idx], p = track.pts[idx];
  return (-(x - p[0]) * Math.sin(ta) + (y - p[1]) * Math.cos(ta)) / track.half;
}
// curvature per sample (rad per sample), smoothed, + = road turns right (toward +lat)
export function curv(track, w = 3) {
  const N = track.N, t = track.tangents;
  const raw = t.map((_, i) => angDiff(t[(i + 1) % N], t[i]));
  return raw.map((_, i) => { let s = 0; for (let o = -w; o <= w; o++) s += raw[(i + o + N) % N]; return s / (2 * w + 1); });
}
export function inGlide(track, i, m = 0) { return track.zones.some((z) => z.kind === 'glide' && i >= z.from - m && i < z.to + m); }
export function inWater(track, i) { return track.zones.some((z) => z.kind === 'water' && i >= z.from && i < z.to); }
// bends: runs of same-sign curvature above kmin (rad/sample), merged across short gaps; total turn >= minTurn
export function bends(track, { kmin = 0.012, minTurn = 25 * Math.PI / 180, gap = 4 } = {}) {
  const N = track.N, k = curv(track);
  // rotate so we start at a straight sample
  let s0 = 0; while (Math.abs(k[s0]) > kmin) s0++;
  const runs = []; let cur = null;
  for (let j = 0; j < N; j++) {
    const i = (s0 + j) % N, sg = Math.abs(k[i]) > kmin ? Math.sign(k[i]) : 0;
    if (sg && cur && cur.sign === sg && j - cur.jEnd <= gap) { cur.jEnd = j; continue; }
    if (sg) { cur = { sign: sg, j0: j, jEnd: j }; runs.push(cur); }
  }
  const out = [];
  for (const r of runs) {
    const from = (s0 + r.j0) % N, len = r.jEnd - r.j0 + 1;
    let turn = 0, kmax = 0; for (let o = 0; o < len; o++) { turn += k[(from + o) % N]; kmax = Math.max(kmax, Math.abs(k[(from + o) % N])); }
    if (Math.abs(turn) < minTurn) continue;
    let glide = false, water = false; for (let o = -10; o < len + 10; o++) { const i = (from + o + N) % N; if (inGlide(track, i, 6)) glide = true; if (inWater(track, i)) water = true; }
    out.push({ from, len, to: (from + len) % N, sign: r.sign, turn, kmax, radiusMin: SP / kmax, glide, water });
  }
  return out;
}
