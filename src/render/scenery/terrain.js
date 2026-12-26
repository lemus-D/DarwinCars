// Rolling land beyond the verges. Close to the road the ground is flat (that is where the physics lives);
// from `start` units out it rises into hills. Rendering only: karts that wander out there simply ride it.
import * as THREE from 'three';
import { noiseTexture, paint } from './shade.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth tileable noise 0..1 sampled on the CPU (same picture the shaders use). */
let _n;
export function noiseAt(u, v) {
  if (!_n) { const d = noiseTexture().image.data; _n = new Float32Array(65536); for (let i = 0; i < 65536; i++) _n[i] = d[i * 4] / 255; } // 256 x 256
  const x = u * 256, y = v * 256, x0 = Math.floor(x), y0 = Math.floor(y), a = x - x0, b = y - y0;
  const i = x0 & 255, k = (x0 + 1) & 255, j = (y0 & 255) << 8, l = ((y0 + 1) & 255) << 8;
  return (_n[j + i] * (1 - a) + _n[j + k] * a) * (1 - b) + (_n[l + i] * (1 - a) + _n[l + k] * a) * b;
}

const MARGIN = 2700, CELL = 100;
/** Adds ctx.dist(x, z) (distance to the centreline, cheap) and ctx.heightAt(x, z) to the track context. */
export function shapeLand(ctx, terrain) {
  const b = ctx.track.bounds, x0 = b.minX - MARGIN, z0 = b.minY - MARGIN;
  const nx = Math.ceil((b.maxX - b.minX + 2 * MARGIN) / CELL) + 1, nz = Math.ceil((b.maxY - b.minY + 2 * MARGIN) / CELL) + 1;
  const D = new Float32Array(nx * nz), P = [];
  for (let i = 0; i < ctx.N; i += 3) { const f = ctx.frame(i, 0); P.push(f.x, f.z); }
  // the ground stays flat round a deck too, though not as far out as beside the road
  const Q = []; for (const r of ctx.track.routes || []) for (let k = 0; k <= r.n; k += 6) Q.push(r.pts[k][0], r.pts[k][1]);
  for (let j = 0, o = 0; j < nz; j++) for (let i = 0; i < nx; i++, o++) {
    const x = x0 + i * CELL, z = z0 + j * CELL; let m = Infinity;
    for (let k = 0; k < P.length; k += 2) { const dx = P[k] - x, dz = P[k + 1] - z, q = dx * dx + dz * dz; if (q < m) m = q; }
    let e = Infinity;
    for (let k = 0; k < Q.length; k += 2) { const dx = Q[k] - x, dz = Q[k + 1] - z, q = dx * dx + dz * dz; if (q < e) e = q; }
    D[o] = Math.min(Math.sqrt(m), Math.sqrt(e) + 130);
  }
  ctx.dist = (x, z) => {
    const u = Math.min(nx - 1.001, Math.max(0, (x - x0) / CELL)), v = Math.min(nz - 1.001, Math.max(0, (z - z0) / CELL)), i = u | 0, j = v | 0, a = u - i, c = v - j, o = j * nx + i;
    return D[o] * (1 - a) * (1 - c) + D[o + 1] * a * (1 - c) + D[o + nx] * (1 - a) * c + D[o + nx + 1] * a * c;
  };
  ctx.land = { x0, z0, w: (nx - 1) * CELL, d: (nz - 1) * CELL };
  if (!terrain) { ctx.heightAt = () => 0; return; }
  const { start = 430, ramp = 700, amp = 150, size = 2400, rim = 260, shape } = terrain;
  const safe = Math.max(start, ctx.half + 200);
  ctx.heightAt = (x, z) => {
    const d = ctx.dist(x, z);
    if (d <= safe) return 0;
    const k = ss(safe, safe + ramp, d), n = noiseAt(x / size + 0.13, z / size + 0.71), n2 = noiseAt(z / (size * 0.42) + 0.4, x / (size * 0.42) + 0.2);
    // shape(n, n2, d, x, z) may return a height in units; the default is soft rolling hills that grow towards the horizon
    const h = shape ? shape(n, n2, d, x, z) : (0.25 + 0.75 * ss(0.3, 0.75, n) + 0.22 * (n2 - 0.5)) * amp + rim * ss(900, 2600, d) * (0.4 + 0.6 * n);
    return Math.max(0, k * h);
  };
}

/** The hill mesh, in frustum-cullable tiles. terrain.tint(h, slope, d, x, z) -> hex multiplies the ground colour. */
export function makeTerrain(ctx, terrain, groundDef) {
  const grp = new THREE.Group();
  if (!terrain) return grp;
  const step = terrain.step || 62, T = 26, { x0, z0, w, d } = ctx.land, nx = Math.floor(w / step), nz = Math.floor(d / step);
  const H = new Float32Array((nx + 3) * (nz + 3)), W = nx + 3;
  for (let j = -1; j <= nz + 1; j++) for (let i = -1; i <= nx + 1; i++) H[(j + 1) * W + i + 1] = ctx.heightAt(x0 + i * step, z0 + j * step);
  const h = (i, j) => H[(j + 1) * W + i + 1];
  const mat = paint({ vertexColors: true }, { ground: groundDef, rim: 0.35 }), c = new THREE.Color(), n = new THREE.Vector3();
  for (let tj = 0; tj < nz; tj += T) for (let ti = 0; ti < nx; ti += T) {
    const pos = [], nor = [], col = [], idx = [], id = new Map();
    const vert = (i, j) => {
      const k = j * 4096 + i; let e = id.get(k); if (e !== undefined) return e;
      e = pos.length / 3; id.set(k, e);
      const x = x0 + i * step, z = z0 + j * step, y = h(i, j);
      n.set(h(i - 1, j) - h(i + 1, j), 2 * step, h(i, j - 1) - h(i, j + 1)).normalize();
      pos.push(x, y - 0.9, z); nor.push(n.x, n.y, n.z);
      c.set(terrain.tint ? terrain.tint(y, 1 - n.y, ctx.dist(x, z), x, z) : '#ffffff'); col.push(c.r, c.g, c.b);
      return e;
    };
    for (let j = tj; j < Math.min(nz, tj + T); j++) for (let i = ti; i < Math.min(nx, ti + T); i++) {
      if (h(i, j) + h(i + 1, j) + h(i, j + 1) + h(i + 1, j + 1) < 0.5) continue; // the flat ground plane shows here
      const a = vert(i, j), b = vert(i + 1, j), e = vert(i, j + 1), f = vert(i + 1, j + 1);
      if ((i + j) & 1) idx.push(a, e, b, b, e, f); else idx.push(a, e, f, a, f, b);
    }
    if (!idx.length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; grp.add(m);
  }
  return grp;
}
