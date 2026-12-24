// Leaf atlas: soft painted clusters used by billboard foliage (Builder.puff / tuft / card).
// Painted white-ish so vertex colours tint them; darker strokes inside give depth.
import * as THREE from 'three';

export const LEAF = { broad: 0, blossom: 1, needle: 2, grass: 3, frond: 4, fern: 5, cotton: 6, reed: 7 };
const COLS = 4, ROWS = 2, C = 256;
let _tex;

function mul(seed) { return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const g = (v) => `rgb(${v},${v},${v})`;

function leaf(c, x, y, a, l, w, tone) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.fillStyle = g(tone); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(l * 0.45, -w, l, 0); c.quadraticCurveTo(l * 0.45, w, 0, 0); c.fill();
  c.strokeStyle = g(Math.min(255, tone + 22)); c.lineWidth = 1.6; c.beginPath(); c.moveTo(l * 0.1, 0); c.lineTo(l * 0.82, 0); c.stroke();
  c.restore();
}
function blade(c, x, y, a, l, w, tone) { // tapering blade growing up from (x,y)
  const tx = x + Math.sin(a) * l, ty = y - Math.cos(a) * l, bx = x + Math.sin(a * 0.35) * l * 0.55, by = y - l * 0.6;
  const gr = c.createLinearGradient(0, y, 0, ty); gr.addColorStop(0, g(Math.round(tone * 0.72))); gr.addColorStop(1, g(tone));
  c.fillStyle = gr; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(bx - w * 0.8, by, tx, ty); c.quadraticCurveTo(bx + w * 0.8, by, x + w, y); c.fill();
}
const PAINT = [
  (c, r) => { // broad leaves, radiating cluster
    for (let k = 0; k < 74; k++) { const a = r() * 6.283, d = Math.pow(r(), 0.7) * 76, t = 178 + (k / 74) * 77; leaf(c, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, a + (r() - 0.5) * 1.3, 34 + r() * 14, 11 + r() * 5, t | 0); }
  },
  (c, r) => { // blossom: little five-petal flowers over soft petals
    for (let k = 0; k < 40; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 88, t = 200 + r() * 40; c.fillStyle = g(t | 0); c.beginPath(); c.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 15 + r() * 9, 0, 7); c.fill(); }
    for (let k = 0; k < 26; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 92, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, s = 8 + r() * 5, q = r() * 6; c.fillStyle = g(255); for (let p = 0; p < 5; p++) { c.beginPath(); c.arc(x + Math.cos(q + p * 1.257) * s, y + Math.sin(q + p * 1.257) * s, s * 0.72, 0, 7); c.fill(); } c.fillStyle = g(196); c.beginPath(); c.arc(x, y, s * 0.42, 0, 7); c.fill(); }
  },
  (c, r) => { // needle spray fanning down and out
    for (let b = 0; b < 9; b++) { const a = Math.PI * (0.08 + 0.84 * (b / 8)), L = 104 + r() * 16; for (let k = 0; k < 22; k++) { const u = 0.1 + 0.9 * (k / 22), x = 128 + Math.cos(a) * L * u, y = 22 + Math.sin(a) * L * 1.75 * u, l = 26 * (1.1 - u * 0.6), t = (190 + u * 60 + r() * 5) | 0; c.strokeStyle = g(t); c.lineCap = 'round'; c.lineWidth = 6; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a + s * 0.75) * l, y + Math.sin(a + s * 0.75) * l); c.stroke(); } } }
  },
  (c, r) => { for (let k = 0; k < 22; k++) { const x = 40 + r() * 176, e = (x - 128) / 90; blade(c, x, 254, e * 0.55 + (r() - 0.5) * 0.5, 110 + r() * 120 * (1.1 - Math.abs(e) * 0.5), 7 + r() * 5, (200 + r() * 55) | 0); } },
  (c, r) => { // palm frond lying along +x: stem from the left edge, leaflets drooping back
    for (const s of [-1, 1]) for (let k = 0; k < 17; k++) { const u = k / 16, x = 10 + u * 214, l = (Math.sin(Math.min(1, u * 1.25 + 0.16) * Math.PI) * 88 + 24) * (1 - u * 0.15); leaf(c, x, 128 + s * 2, s * (0.98 - u * 0.52), l * 1.12, 9.5, (196 + u * 40 + r() * 16) | 0); }
    c.strokeStyle = g(248); c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(4, 128); c.lineTo(236, 128); c.stroke();
  },
  (c, r) => { for (let f = 0; f < 7; f++) { const a = -Math.PI / 2 + (f - 3) * 0.36, L = 200 - Math.abs(f - 3) * 14; for (let k = 2; k < 15; k++) { const u = k / 15, x = 128 + Math.cos(a) * L * u + (f - 3) * u * u * 12, y = 252 + Math.sin(a) * L * u + Math.abs(f - 3) * u * u * 16; for (const s of [-1, 1]) leaf(c, x, y, a + s * 1.05, 34 * (1.15 - u), 7, (188 + u * 60) | 0); } } },
  (c, r) => { // cotton candy: overlapping soft scallops
    for (let k = 0; k < 46; k++) { const a = r() * 6.283, d = Math.sqrt(r()) * 82, x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, q = 20 + r() * 16, gr = c.createRadialGradient(x - q * 0.3, y - q * 0.4, q * 0.1, x, y, q); gr.addColorStop(0, g(255)); gr.addColorStop(1, g(214)); c.fillStyle = gr; c.beginPath(); c.arc(x, y, q, 0, 7); c.fill(); }
  },
  (c, r) => { for (let k = 0; k < 11; k++) { const x = 46 + r() * 164; blade(c, x, 254, (x - 128) / 330, 150 + r() * 70, 5, (190 + r() * 40) | 0); if (k % 2) { const h = 160 + r() * 60, a = (x - 128) / 330; c.fillStyle = g(240); c.beginPath(); c.ellipse(x + Math.sin(a) * h, 254 - h, 8, 24, a, 0, 7); c.fill(); } } },
];

export function leafTexture() {
  if (_tex) return _tex;
  const cv = document.createElement('canvas'); cv.width = C * COLS; cv.height = C * ROWS;
  const c = cv.getContext('2d');
  PAINT.forEach((fn, i) => { c.save(); c.translate((i % COLS) * C, Math.floor(i / COLS) * C); c.beginPath(); c.rect(1, 1, C - 2, C - 2); c.clip(); fn(c, mul(40 + i)); c.restore(); });
  // spread colour under the transparent pixels so mip levels don't get dark fringes
  const im = c.getImageData(0, 0, cv.width, cv.height), d = im.data;
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) d[i] = d[i + 1] = d[i + 2] = 226;
  _tex = new THREE.DataTexture(new Uint8Array(d.buffer), cv.width, cv.height, THREE.RGBAFormat);
  _tex.colorSpace = THREE.SRGBColorSpace; _tex.flipY = false;
  _tex.magFilter = THREE.LinearFilter; _tex.minFilter = THREE.LinearMipmapLinearFilter; _tex.generateMipmaps = true; _tex.anisotropy = 4; _tex.needsUpdate = true;
  return _tex;
}
/** uv rectangle of a cell: [u0, vTop, du, dv] with v growing downwards in the picture. */
export function leafCell(i) { const p = 2 / (C * COLS), q = 2 / (C * ROWS); return [(i % COLS) / COLS + p, Math.floor(i / COLS) / ROWS + q, 1 / COLS - 2 * p, 1 / ROWS - 2 * q]; }
