// Racing furniture shared by every course: start gate, grandstands and their crowd, fences, sponsor boards, tyre walls,
// corner boards, flags, bunting and item markers. Colours come from look.trim; the building style (painted timber, logs,
// snowy timber, neon tubes, bamboo, marble) comes from look.furniture or the course id, so each course has its own set.
// Everything that spans the road has its underside at 125 or higher (the camera rides at 100).
import * as THREE from 'three';
import { Builder, SIGN_FONT, tex, mulberry, paint, proto, swarm } from './kit.js';

const TAU = Math.PI * 2;
export const CLEAR = 127; // lowest edge of anything hanging over the road

export const mix = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();

// ------------------------------------------------------------------ styles
const STYLE = { meadow: 'painted', canyon: 'log', frosty: 'snowy', neon: 'neon', lagoon: 'bamboo', sky: 'marble' };
const WOOD = { painted: ['#b1804f', '#dcb27c'], log: ['#7c4a35', '#b87a50'], snowy: ['#6d4838', '#96684e'], neon: ['#2b2358', '#51449a'], bamboo: ['#b48a4a', '#e4c280'], marble: ['#d6cbe2', '#fff8ec'] };
// masonry: plinths, stand steps, low walls
const STONE = { painted: ['#d3b184', '#f7e6c4'], log: ['#c08a5e', '#efca97'], snowy: ['#a9bbe0', '#edf3ff'], neon: ['#241d4c', '#453a86'], bamboo: ['#d6b57e', '#fbebc6'], marble: ['#c6b5dc', '#fff6e8'] };

function makeKit(ctx) {
  const t = ctx.look.trim, style = ctx.look.furniture || STYLE[ctx.track.def.id] || 'painted', dark = style === 'neon';
  const pale = dark ? '#f3e6ff' : t.b; // light partner colour: cloth, frames, lettering
  return {
    style, dark, a: t.a, b: t.b, c: t.c, ink: t.ink, pale,
    deep: mix(t.a, t.ink, 0.4), shadeC: mix(t.c, t.ink, 0.45), stone: STONE[style],
    wood: WOOD[style], post: style === 'painted' || style === 'marble' ? [mix(t.post, t.ink, 0.16), t.post] : WOOD[style],
    snow: style === 'snowy', gold: '#ffc857', rubber: [mix(t.ink, '#2a2436', 0.4), mix(t.ink, '#8a80a0', 0.45)],
    cloth: [t.a, pale, t.c],
  };
}

// ------------------------------------------------------------------ small shapes the builder has no word for
const SHAPES = {};
/** Flat cut-out standing in the x-y plane, centred on z = 0. draw(shape) traces the outline. Cached by key. */
export function cut(key, depth, bevel, draw, curveSegments = 5) {
  return (SHAPES[key] ||= (() => {
    const s = new THREE.Shape(); draw(s);
    const g = new THREE.ExtrudeGeometry(s, { depth: depth - 2 * bevel, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments, steps: 1 }).translate(0, 0, bevel - depth / 2);
    const p = g.attributes.position.array; let y0 = Infinity, y1 = -Infinity; for (let i = 1; i < p.length; i += 3) { y0 = Math.min(y0, p[i]); y1 = Math.max(y1, p[i]); }
    return { p, n: g.attributes.normal.array, i: Array.from({ length: p.length / 3 }, (_, k) => k), y0, y1 };
  })());
}
export const put = (B, shape, col, x, y, z, o = {}) => B._prim(shape, col, x, y, z, o.sx || 1, o.sy || 1, o.sz || 1, o);
/** Rounded board w x h, centred on the origin. */
export const board = (w, h, d = 4, r = 6) => cut(`board${w}|${h}|${d}|${r}`, d, 1, (s) => {
  const a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b);
}, 3);
const chevron = () => cut('chevron', 3, 0.7, (s) => { s.moveTo(-11, 12); s.lineTo(-1, 12); s.lineTo(11, 0); s.lineTo(-1, -12); s.lineTo(-11, -12); s.lineTo(1, 0); s.closePath(); });
const scallop = () => cut('scallop', 1.6, 0, (s) => { s.moveTo(-10, 0); s.lineTo(-10, -4); s.quadraticCurveTo(-9, -13, 0, -13); s.quadraticCurveTo(9, -13, 10, -4); s.lineTo(10, 0); s.closePath(); }, 3);
const pennant = () => cut('pennant', 0.9, 0, (s) => { s.moveTo(-6, 0); s.lineTo(6, 0); s.quadraticCurveTo(3.2, -8, 0, -17); s.quadraticCurveTo(-3.2, -8, -6, 0); }, 2);
const streamer = () => cut('streamer', 0.9, 0, (s) => { s.moveTo(0, 0); s.quadraticCurveTo(10, -3, 24, -5); s.quadraticCurveTo(12, -8, 0, -13); s.closePath(); }, 3); // little flag flying from a pole top
const feather = () => cut('feather', 1, 0, (s) => { s.moveTo(1.5, 14); s.lineTo(1.5, 64); s.quadraticCurveTo(3, 72, 10, 73); s.quadraticCurveTo(19, 71, 19, 60); s.quadraticCurveTo(16, 40, 13, 14); s.quadraticCurveTo(7, 17, 1.5, 14); }, 4);
const hanging = () => cut('hanging', 1.4, 0, (s) => { s.moveTo(-10, 0); s.lineTo(10, 0); s.lineTo(10, -52); s.lineTo(0, -44); s.lineTo(-10, -52); s.closePath(); });
export const wing = () => cut('wing', 4, 1, (s) => { s.moveTo(0, -8); s.quadraticCurveTo(20, -8, 30, 4); s.quadraticCurveTo(26, 5, 24, 5); s.quadraticCurveTo(32, 9, 38, 17); s.quadraticCurveTo(32, 17, 29, 16); s.quadraticCurveTo(36, 22, 40, 30); s.quadraticCurveTo(18, 28, 0, 10); s.closePath(); }, 3);
/** Flat paw print facing +z, about 2 s wide. */
function paw(B, col, s, x, y, z, ry = 0) {
  SHAPES.paw ||= (() => { const p = [], n = [], i = []; for (const [cx, cy, rx, ry2] of [[0, -0.38, 0.54, 0.42], [-0.72, 0.16, 0.19, 0.27], [-0.27, 0.52, 0.2, 0.29], [0.27, 0.52, 0.2, 0.29], [0.72, 0.16, 0.19, 0.27]]) { const b = p.length / 3; for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; p.push(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry2, 0); n.push(0, 0, 1); if (k > 1) i.push(b, b + k - 1, b + k); } } return { p, n, i, y0: -1, y1: 1 }; })();
  B._prim(SHAPES.paw, col, x, y, z, s, s, 1, { ry });
}

// ------------------------------------------------------------------ pictures: one sheet per course, in the course's colours
const SHEET = [1024, 896], CELL = 128;
const RECT = { gate: [0, 0, 1024, 128], glide: [0, 640, 512, 128], splash: [512, 640, 512, 128], ask: [0, 768, 128, 128], check: [256, 768, 512, 128] };
for (let k = 0; k < 8; k++) RECT['ad' + k] = [(k % 2) * 512, 128 + (k >> 1) * CELL, 512, 128];

const pawPath = (c, x, y, s) => { const e = (dx, dy, rx, ry, a) => { c.beginPath(); c.ellipse(x + dx * s, y + dy * s, rx * s, ry * s, a, 0, 7); c.fill(); }; e(0, 0.34, 0.5, 0.4, 0); e(-0.6, -0.16, 0.17, 0.25, -0.4); e(-0.23, -0.5, 0.18, 0.27, -0.12); e(0.23, -0.5, 0.18, 0.27, 0.12); e(0.6, -0.16, 0.17, 0.25, 0.4); };
// sponsor logos, drawn round the origin about 40 px in radius. c: canvas, K: colours, f: main colour, g: second colour
const LOGO = [
  ['GUMDROP GAS', (c, f, g, ink) => { c.fillStyle = f; c.beginPath(); c.moveTo(-30, 26); c.bezierCurveTo(-34, -6, -18, -36, 0, -36); c.bezierCurveTo(18, -36, 34, -6, 30, 26); c.quadraticCurveTo(0, 38, -30, 26); c.fill(); c.stroke(); c.fillStyle = g; for (const [x, y] of [[-12, -8], [8, -16], [12, 8], [-6, 14]]) { c.beginPath(); c.arc(x, y, 3.6, 0, 7); c.fill(); } }],
  ['PIP’S PICKLES', (c, f, g) => { c.rotate(0.6); c.fillStyle = f; c.beginPath(); c.roundRect(-17, -38, 34, 76, 17); c.fill(); c.stroke(); c.fillStyle = g; for (const [x, y] of [[-5, -20], [7, -6], [-6, 8], [5, 22]]) { c.beginPath(); c.ellipse(x, y, 3, 4.6, 0, 0, 7); c.fill(); } }],
  ['NIMBUS NOODLES', (c, f, g, ink) => { c.lineWidth = 5; for (const x of [-14, 0, 14]) { c.beginPath(); c.moveTo(x, -10); c.quadraticCurveTo(x - 9, -20, x, -28); c.quadraticCurveTo(x + 8, -35, x + 2, -42); c.stroke(); } c.fillStyle = f; c.beginPath(); c.moveTo(-36, -4); c.lineTo(36, -4); c.quadraticCurveTo(32, 34, 0, 34); c.quadraticCurveTo(-32, 34, -36, -4); c.fill(); c.stroke(); c.fillStyle = g; c.fillRect(-26, 6, 52, 7); }],
  ['SQUEAKY TYRES', (c, f, g, ink) => { c.fillStyle = ink; c.beginPath(); c.arc(0, 0, 37, 0, 7); c.fill(); c.fillStyle = f; c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 8, 0, 7); c.fill(); c.strokeStyle = g; c.lineWidth = 4; c.beginPath(); c.arc(0, 0, 29, 3.5, 4.8); c.stroke(); }],
  ['BUBBLY BATH CO.', (c, f, g) => { for (const [x, y, r, k] of [[-10, 10, 25, f], [20, -8, 17, g], [-4, -27, 10, f]]) { c.fillStyle = k; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,255,255,0.8)'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.38, r * 0.2, 0, 7); c.fill(); } }],
  ['MOO JUICE', (c, f, g, ink) => { c.fillStyle = g; c.beginPath(); c.roundRect(-20, -14, 40, 50, 9); c.fill(); c.stroke(); c.fillStyle = ink; c.beginPath(); c.ellipse(-7, 8, 9, 12, 0.5, 0, 7); c.fill(); c.beginPath(); c.ellipse(12, 26, 6, 7, 0, 0, 7); c.fill(); c.fillStyle = f; c.beginPath(); c.roundRect(-12, -38, 24, 24, 5); c.fill(); c.stroke(); }],
  ['TURBO TOAST', (c, f, g) => { c.fillStyle = f; c.beginPath(); c.moveTo(-28, -8); c.bezierCurveTo(-46, -38, 46, -38, 28, -8); c.lineTo(28, 30); c.quadraticCurveTo(0, 36, -28, 30); c.closePath(); c.fill(); c.stroke(); c.fillStyle = g; c.beginPath(); c.moveTo(6, -20); c.lineTo(-14, 6); c.lineTo(-1, 6); c.lineTo(-7, 24); c.lineTo(14, -3); c.lineTo(2, -3); c.closePath(); c.fill(); }],
  ['CLOUD NINE CONES', (c, f, g) => { c.fillStyle = g; c.beginPath(); c.moveTo(-17, -2); c.lineTo(17, -2); c.lineTo(0, 40); c.closePath(); c.fill(); c.stroke(); c.fillStyle = f; c.beginPath(); c.arc(-13, -10, 15, 0, 7); c.arc(13, -10, 15, 0, 7); c.arc(0, -24, 16, 0, 7); c.fill(); }],
];

function sheet(K) {
  const map = tex(...SHEET, (c) => {
    const at = (name, fn) => { const [x, y, w, h] = RECT[name]; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.translate(x, y); c.lineJoin = 'round'; c.textBaseline = 'middle'; fn(w, h); c.restore(); };
    const word = (s, x, y, max, size, fill, line, lw = 0.16) => { do { c.font = `700 ${size}px ${SIGN_FONT}`; size -= 2; } while (c.measureText(s).width > max); if (line) { c.strokeStyle = line; c.lineWidth = size * lw; c.strokeText(s, x, y); } c.fillStyle = fill; c.fillText(s, x, y); return c.measureText(s).width; };
    const { a, c: C, pale, ink } = K;
    // three board liveries, so neighbours differ but stay in the family
    const LIVERY = [[a, pale, pale, C], [pale, ink, a, C], [C, new THREE.Color(C).getHSL({}, THREE.SRGBColorSpace).l > 0.55 ? ink : pale, pale, a]];
    LOGO.forEach(([name, draw], k) => at('ad' + k, (w, h) => {
      const [bg, text, f, g] = LIVERY[k % 3];
      c.fillStyle = bg; c.fillRect(0, 0, w, h);
      c.fillStyle = k % 3 === 1 ? a : mix(bg, ink, 0.16); // one diagonal sweep behind the logo
      if (k % 3 === 1) c.fillRect(0, h - 13, w, 13); else { c.beginPath(); c.moveTo(0, 0); c.lineTo(150, 0); c.lineTo(104, h); c.lineTo(0, h); c.fill(); }
      c.save(); c.translate(62, h / 2 - (k % 3 === 1 ? 5 : 0)); c.scale(1.08, 1.08); c.strokeStyle = ink; c.lineWidth = 6; draw(c, f, g === bg ? pale : g, ink); c.restore();
      c.textAlign = 'center'; word(name, 312, h / 2 + (k % 3 === 1 ? 0 : 5), 350, 62, text, null);
    }));
    at('gate', (w, h) => {
      c.fillStyle = K.dark ? ink : a; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 64; i++) { c.fillStyle = (i + (i >> 5)) % 2 ? ink : pale; c.fillRect((i % 32) * 32, i < 32 ? h - 20 : h - 10, 32, 10); }
      const s = 'DARWINCARS'; c.textAlign = 'left'; c.font = `700 112px ${SIGN_FONT}`; let tw = 0; for (const ch of s) tw += c.measureText(ch).width + 7;
      let x = (w - tw) / 2; for (const ch of s) { c.lineWidth = 17; c.strokeStyle = K.dark ? a : ink; c.strokeText(ch, x, 59); c.fillStyle = K.dark ? ink : mix(ink, a, 0.2); c.fillText(ch, x, 63); c.fillStyle = K.dark ? pale : '#fffaf0'; c.fillText(ch, x, 56); x += c.measureText(ch).width + 7; }
      c.fillStyle = K.dark ? K.c : pale; pawPath(c, 76, 56, 44); pawPath(c, w - 76, 56, 44);
    });
    const zone = (name, text) => at(name, (w, h) => { c.fillStyle = K.dark ? ink : C; c.fillRect(0, 0, w, h); c.textAlign = 'center'; word(text, w / 2, h / 2 + 7, w - 90, 104, K.dark ? pale : '#fffdf6', K.dark ? C : ink, 0.17); });
    zone('glide', 'GLIDE!'); zone('splash', 'SPLASH!');
    at('ask', (w, h) => { c.fillStyle = K.dark ? ink : C; c.fillRect(0, 0, w, h); c.textAlign = 'center'; word('?', w / 2, h / 2 + 9, w, 116, '#fffaf0', K.dark ? C : ink, 0.2); });
    at('check', (w, h) => { for (let i = 0; i < 16; i++) for (let j = 0; j < 4; j++) { c.fillStyle = (i + j) % 2 ? mix(ink, pale, 0.12) : pale; c.fillRect(i * 32, j * 32, 32, 32); } });
  }, false, { text: true });
  return paint({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: K.dark ? 0.75 : 0.34 }, { grain: 0.05, rim: 0 });
}
const QUAD = { p: [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], n: [0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], uv: [0, 0, 1, 0, 1, 1, 0, 1], i: [0, 1, 2, 0, 2, 3], y0: 0, y1: 1 };

// ------------------------------------------------------------------ the toolbox handed to every piece below
/** One per course (cached on ctx): builder B for solids, S for picture boards and things that throw no shadow, K the course's colours and style. arrows lists the bend signs [sample, side]. */
export function furniture(ctx, B) {
  if (ctx.furniture) return ctx.furniture;
  const K = makeKit(ctx), S = new Builder({ chunk: 900, atlas: { material: sheet(K) }, cast: false });
  S.heightAt = B.heightAt;
  const place = (x, y, z, ry, fn) => B.at(x, y, z, ry, 1, () => S.at(x, y, z, ry, 1, fn));
  return (ctx.furniture = {
    ctx, B, S, K, rnd: mulberry(771), place, arrows: [],
    /** frame on the road: +x forwards, +z to the driver's right */
    road(i, lat, fn, yaw = 0) { const f = ctx.frame(i, lat); place(f.x, 0, f.z, -f.a + yaw, fn); },
    /** frame beside the road with +z facing it; toe turns it to meet the oncoming racers */
    verge(i, side, lat, fn, toe = 0) { const f = ctx.frame(i, side * (ctx.half + lat)); place(f.x, 0, f.z, -f.a + (side > 0 ? Math.PI + toe : -toe), fn); },
    /** picture from the course's sheet, facing +z before ry */
    pic(name, w, h, x, y, z, ry = 0) { const [px, py, pw, ph] = RECT[name], [W, H] = SHEET; S._emit(QUAD, 'sign', null, x, y, z, w, h, 1, { ry, u0: (px + 1) / W, v0: 1 - (py + ph - 1) / H, du: (pw - 2) / W, dv: (ph - 2) / H }); },
  });
}

/** Upright post in the course's style. */
export function post(F, h, r, x = 0, y = 0, z = 0, { cap = true } = {}) {
  const { B, K } = F;
  if (K.style === 'log') { B.lathe(K.wood, [[r * 1.2, 0], [r * 1.02, h * 0.3], [r * 1.08, h * 0.62], [r * 0.94, h - r * 0.2], [r * 0.7, h]], x, y, z, { seg: 9 }); if (cap) B.cyl('#e9c391', r * 0.72, r * 0.72, 0.8, x, y + h - 0.2, z, { seg: 9 }); return; }
  if (K.style === 'snowy') { B.box(K.wood, r * 1.9, h, r * 1.9, x, y, z); if (cap) B.hemi(['#dbe8fb', '#ffffff'], r * 1.55, x, y + h - 0.5, z, 1, 0.8, 1); return; }
  if (K.style === 'neon') { B.box(K.wood, r * 1.8, h, r * 1.8, x, y, z); if (h > 18) B.box(K.a, r * 0.5, h - 10, r * 2, x, y + 6, z, { glow: true, b: 0 }); if (cap) B.box(K.c, r * 2.1, r * 0.7, r * 2.1, x, y + h, z, { glow: true, b: 0 }); return; }
  if (K.style === 'bamboo') { const n = Math.max(1, Math.round(h / 24)), s = h / n; for (let k = 0; k < n; k++) B.lathe(K.wood, [[r * 1.12, k * s], [r * 0.94, k * s + s * 0.14], [r * 0.92, k * s + s * 0.86], [r * 1.12, k * s + s]], x, y, z, { seg: 8 }); if (cap) B.cyl('#f0d79a', r * 0.95, r * 0.95, 1, x, y + h, z, { seg: 8 }); return; }
  if (K.style === 'marble') { B.lathe(K.post, [[r * 1.7, 0], [r * 1.7, r * 0.8], [r * 1.15, r * 1.3], [r, r * 2.4], [r * 0.9, h - r * 1.6], [r * 1.35, h - r * 0.6], [r * 1.35, h]], x, y, z, { seg: 12 }); if (cap) B.sph(K.gold, r * 1.05, x, y + h + r * 0.8, z); return; }
  B.cyl(K.post, r * 1.12, r, h, x, y, z); if (cap) B.sph([K.deep, K.a], r * 1.3, x, y + h + r * 0.45, z);
}
/** Straight pole between two points of the local frame. */
export function pole(B, col, r, p, q, o) {
  const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], L = Math.hypot(...d);
  B.cyl(col, r, r, L, ...p, { rx: Math.acos(d[1] / L), ry: 0, ...aim(d), ...o });
}
// Euler angles (XYZ order) that turn +y onto direction d
const _q = new THREE.Quaternion(), _e = new THREE.Euler(), _up = new THREE.Vector3(0, 1, 0), _d = new THREE.Vector3();
function aim(d) { _e.setFromQuaternion(_q.setFromUnitVectors(_up, _d.set(...d).normalize())); return { rx: _e.x, ry: _e.y, rz: _e.z }; }

/** Crossbeam over the road (along z), underside at y. */
function beam(F, half, y) {
  const { B, K } = F, L = half * 2;
  if (K.style === 'log') { pole(B, K.wood, 5, [0, y + 5, -half - 14], [0, y + 5, half + 14]); for (const s of [-1, 1]) B.cyl(K.pale, 6, 6, 9, 0, y + 5, s * half - 4.5, { rx: Math.PI / 2, seg: 10 }); return 10; }
  if (K.style === 'bamboo') { for (const e of [0, 8]) pole(B, K.wood, 3.4, [e ? 2 : -1, y + 3.6 + e, -half - 10], [e ? -1 : 2, y + 3.6 + e, half + 10]); for (const s of [-1, 1]) B.cyl('#f3e4bd', 8, 8, 6, 0, y + 7, s * half - 3, { rx: Math.PI / 2, seg: 10 }); return 13; }
  if (K.style === 'neon') { B.box(K.wood, 7, 9, L, 0, y, 0); for (const x of [-3.9, 3.9]) B.box(K.c, 0.9, 1.6, L - 10, x, y + 3.6, 0, { glow: true, b: 0 }); return 9; }
  if (K.style === 'marble') { B.box(K.post, 9, 9, L + 10, 0, y, 0); B.box(K.gold, 11, 2.4, L + 14, 0, y + 9, 0); return 11; }
  B.box(K.style === 'snowy' ? K.wood : K.post, 8, 10, L + 12, 0, y, 0);
  if (K.snow) { B.box(['#dfeafb', '#ffffff'], 10.5, 4.5, L + 15, 0, y + 9, 0, { b: 2 }); for (let k = 0; k < 9; k++) B.cone('#eef6ff', 1.7, 5 + (k * 7) % 5, -5, y + 10, (k / 8 - 0.5) * L * 0.94, { rx: Math.PI, seg: 5 }); }
  return 10;
}

/** Two posts, short braces and a beam over the road. Returns the y just above the beam. */
export function gantry(F, W, r = 6.5) {
  const { B, K } = F, up = K.style === 'marble' ? CLEAR : CLEAR + 6;
  for (const s of [-1, 1]) {
    B.cyl(K.stone, r * 2.3, r * 2, 9, 0, 0, s * W); post(F, up - 9, r, 0, 9, s * W);
    if (K.style !== 'marble') pole(B, K.wood, r * 0.45, [0, CLEAR - 14, s * W], [0, CLEAR + 5, s * (W - 13)]);
  }
  return CLEAR + beam(F, W, CLEAR);
}

const flagpole = (F, h, col, x, y, z, ry = 0) => { F.B.cyl(F.K.post, 1.2, 0.9, h, x, y, z); F.B.sph(F.K.gold, 1.9, x, y + h, z); put(F.B, streamer(), col, x, y + h - 1.5, z, { ry }); };

// ------------------------------------------------------------------ start gate
function startGate(F) {
  const { ctx, B, K } = F, W = ctx.half + 46, grp = new THREE.Group();
  F.road(0, 0, () => {
    for (const s of [-1, 1]) {
      const z = s * W;
      B.box(K.stone, 42, 11, 38, 0, 0, z); B.box([mix(K.stone[1], K.ink, 0.1), K.stone[1]], 34, 5, 30, 0, 11, z);
      B.box(K.style === 'log' || K.snow ? K.wood : K.dark ? ['#2b2358', '#3a2f74'] : K.stone, 24, 116, 22, 0, 14, z);
      for (const x of [-12, 12]) for (const e of [-11, 11]) post(F, 116, 2.8, x, 14, z + e, { cap: false }); // corner posts
      for (const f of [-1, 1]) { put(B, hanging(), [K.deep, K.a], f * 14.6, 112, z, { ry: (f * Math.PI) / 2, sx: 0.9 }); paw(B, K.pale, 6.2, f * 15.5, 92, z, (f * Math.PI) / 2); pole(B, K.wood, 1.1, [f * 14.6, 112.5, z - 11], [f * 14.6, 112.5, z + 11]); }
      B.box(K.dark ? K.wood : [K.deep, K.a], 36, 8, 34, 0, 130, z); // cornice
      if (K.dark) B.box(K.a, 37, 1.6, 35, 0, 133, z, { glow: true, b: 0 });
      if (K.style === 'marble') { B.lathe([K.gold, '#ffe39a'], [[15, 138], [16, 142], [13, 152], [6, 160], [2, 165], [0, 169]], 0, 0, z); flagpole(F, 20, K.a, 0, 168, z, Math.PI); }
      else {
        const roof = K.style === 'bamboo' ? ['#b98a4c', '#e9cd8c'] : K.dark ? ['#33296a', K.a] : [K.deep, K.a];
        B.cone(roof, 26, 26, 0, 138, z, { seg: 4, ry: Math.PI / 4 }); if (K.snow) B.cone(['#dfeafb', '#ffffff'], 20, 20.5, 0, 146, z, { seg: 4, ry: Math.PI / 4 });
        flagpole(F, 26, K.c, 0, 160, z, Math.PI);
      }
    }
    // header: framed board across the road, a row of lamps under its lid, paw medallion on top
    const L = W * 2 - 36;
    B.box(K.dark || K.style === 'log' || K.snow ? K.wood : K.stone, 12, 36, L, 0, CLEAR, 0, { b: 3 });
    for (const f of [-1, 1]) F.pic('gate', L - 14, 28, f * 6.3, CLEAR + 18, 0, (f * Math.PI) / 2);
    B.box(K.dark ? K.c : K.snow ? ['#dfeafb', '#ffffff'] : [K.deep, K.a], 17, 5, L + 4, 0, CLEAR + 36, 0, { glow: K.dark });
    for (const f of [-1, 1]) put(B, board(46, 34, 5, 17), K.dark ? K.wood : K.stone[1], f * 2.4, CLEAR + 50, 0, { ry: (f * Math.PI) / 2 });
    for (const f of [-1, 1]) { put(B, board(38, 27, 4, 13), [K.deep, K.a], f * 4, CLEAR + 50, 0, { ry: (f * Math.PI) / 2 }); paw(B, K.pale, 11, f * 6.2, CLEAR + 51, 0, (f * Math.PI) / 2); }
    for (const s of [-1, 1]) put(B, wing(), K.dark ? K.c : K.stone[1], 0, CLEAR + 48, s * 21, { ry: s > 0 ? -Math.PI / 2 : Math.PI / 2, glow: K.dark });
  });
  // chequered line and grid boxes painted on the road
  const f = ctx.frame(0, 0), w = ctx.track.def.width, n = Math.round(w / 9.5), cell = w / n;
  const flat = new Builder({ ao: false }), light = K.dark ? '#ffd9f4' : '#fffaf0', dk = mix(K.ink, '#6a6080', 0.25);
  flat.at(f.x, 0.95, f.z, -f.a, 1, () => { for (let j = 0; j < 3; j++) for (let i = 0; i < n; i++) tile(flat, (i + j) % 2 ? dk : light, (j - 1) * cell, (i + 0.5) * cell - w / 2, cell, cell); });
  for (let k = 0; k < 8; k++) { const g = ctx.track.gridSlot(k); flat.at(g.x, 0.9, g.y, -g.angle, 1, () => { tile(flat, light, 27, 0, 4.5, 50); for (const s of [-1, 1]) tile(flat, light, 17, s * 22.7, 16, 4.5); }); }
  const m = new THREE.Mesh(flat.geometry(), paint({ vertexColors: true }, { grain: 0.12, rim: 0 })); m.receiveShadow = true; grp.add(m);
  return grp;
}
const FLOOR = { p: [-0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, 0.5, -0.5, 0, 0.5], n: [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], i: [0, 2, 1, 0, 3, 2], y0: 0, y1: 1 };
const tile = (B, col, x, z, w, d) => B._prim(FLOOR, col, x, 0, z, w, 1, d);

// ------------------------------------------------------------------ grandstands
/** Tiered stand facing the road. Adds its spectators to `people`. */
function grandstand(F, i, side, L, tiers, people, { roof = false, parasols = false } = {}) {
  const { ctx, B, K, rnd } = F, D = 30, RISE = 17, H0 = 12;
  // slide back until the whole front edge clears the kerb, however the road bends
  let lat = 62; for (let ok = false; !ok && lat < 110; lat += ok ? 0 : 6) ok = [-0.5, -0.25, 0, 0.25, 0.5].every((u) => { const g = ctx.frame(i, side * (ctx.half + lat)), x = g.x + Math.cos(g.a) * u * L, z = g.z + Math.sin(g.a) * u * L; return ctx.near(x, z).d > ctx.half + 44; });
  const f = ctx.frame(i, side * (ctx.half + lat)), ry = -f.a + (side > 0 ? Math.PI : 0), ca = Math.cos(ry), sa = Math.sin(ry);
  const back = 14 + tiers * D, topY = H0 + (tiers - 1) * RISE;
  F.place(f.x, 0, f.z, ry, () => {
    // front wall with a scalloped drape
    B.box(K.stone, L + 8, 17, 6, 0, 0, 0); B.box(K.wood, L + 12, 3.4, 9, 0, 17, 0);
    for (let k = 0, n = Math.round(L / 20); k < n; k++) put(B, scallop(), k % 2 ? K.pale : [K.deep, K.a], (k - (n - 1) / 2) * 20, 16.6, 4.2);
    for (let t = 0; t < tiers; t++) {
      const h = H0 + t * RISE, z = -14 - (t + 0.5) * D;
      B.box([mix(K.stone[0], K.ink, 0.25), K.stone[1]], L, h, D, 0, 0, z, { b: 0 });
      B.box(K.wood, L - 2, 2.6, 11, 0, h, z + D / 2 - 6); // bench board
      B.box(K.dark ? K.wood : [K.deep, K.a], 17, 1.2, D + 0.6, 0, h - 0.4, z, { b: 0 }); // aisle carpet
      if (t) B.box(K.dark ? K.wood : [K.deep, K.a], 17, RISE * 0.5, 9, 0, h - RISE, z + D / 2 + 4.5, { b: 0 });
      for (let x = -L / 2 + 13; x < L / 2 - 8; x += 19) {
        if (Math.abs(x) < 17 || rnd() < 0.05) continue;
        const lx = x + (rnd() - 0.5) * 5, lz = z + 3 + (rnd() - 0.5) * 4;
        people.push({ x: f.x + ca * lx + sa * lz, y: h + 1.4, z: f.z - sa * lx + ca * lz, ry: ry + (rnd() - 0.5) * 0.5, ph: lx * 0.02 + t * 0.35 + rnd() * 0.6, s: 0.94 + rnd() * 0.2 });
      }
    }
    // closed sides
    for (const s of [-1, 1]) { // painted boards rising with the tiers, a handrail on top
      const m = Math.round(back / 13), h = (u) => H0 + 8 + u * (topY + 18 - H0);
      for (let k = 0; k < m; k++) B.box(K.dark ? ['#241d4c', '#40357e'] : k % 2 ? K.pale : [K.deep, K.a], 4, h((k + 0.5) / m), back / m - 0.6, s * (L / 2 + 2), 0, -((k + 0.5) / m) * back, { b: 0 });
      pole(B, K.dark ? K.a : K.wood, 2.2, [s * (L / 2 + 2), h(0) + 2, 2], [s * (L / 2 + 2), h(1) + 4, -back - 2], { glow: K.dark, seg: 7 });
    }
    B.box([mix(K.shadeC, K.ink, 0.3), K.shadeC], L + 8, topY + 34, 5, 0, 0, -back - 2);
    if (roof) {
      const y0 = 105, y1 = 124, z0 = 12, z1 = -back - 8, len = Math.hypot(z0 - z1, y1 - y0), ang = Math.atan2(y1 - y0, z0 - z1), n = Math.round((L + 24) / 22), w = (L + 24) / n;
      for (let k = 0; k < n; k++) { const x = (k - (n - 1) / 2) * w; B.box(k % 2 ? K.pale : [K.deep, K.a], w, 2.6, len, x, (y0 + y1) / 2, (z0 + z1) / 2, { rx: ang, b: 0 }); put(B, scallop(), k % 2 ? [K.deep, K.a] : K.pale, x, y0 + 2, z0 + 0.6, { sx: w / 20 }); }
      B.box(K.dark ? K.c : K.wood, L + 28, 3.4, 4, 0, y0 + 0.6, z0, { glow: K.dark });
      for (const x of [-1, 0, 1]) { post(F, y0 + 1, 4, x * (L / 2 + 2), 0, z0 - 4, { cap: false }); flagpole(F, 22, K.cloth[x + 1], x * (L / 2 - 6), y1, z1 + 4, Math.PI * (side < 0 ? 1 : 0)); }
      if (K.snow) { B.box(['#dfeafb', '#ffffff'], L + 26, 5, len * 0.62, 0, y0 + 14.5, z1 + len * 0.36, { rx: ang, b: 2.4 }); for (let k = 0; k < 9; k++) B.sph(['#dfeafb', '#ffffff'], 17, (k / 8 - 0.5) * L, y0 + 9.5 + (k % 3), z0 - len * 0.36 - (k * 5) % 9, 1.5, 0.24, 1); }
    }
    if (parasols) for (let k = 0; k < 4; k++) { const x = (k - 1.5) * (L / 4), y = topY + 54 + (k % 2) * 7; B.cyl(K.post, 1.5, 1.5, y, x, 0, -back + 9); parasol(B, k % 2 ? K.pale : [K.deep, K.a], 27, x, y - 4, -back + 9); if (K.snow) B.lathe('#ffffff', [[20, 7.4], [12, 11], [0, 14]], x, y - 4, -back + 9, { seg: 10 }); }
  });
}
const parasol = (B, col, r, x, y, z) => B.lathe(col, [[r * 0.9, -1.5], [r, 0], [r * 0.62, r * 0.3], [r * 0.2, r * 0.47], [0, r * 0.5]], x, y, z, { seg: 10 });

/** Pit crew tents before the line: pop-up roofs over crates and a stack of spare tyres. */
function paddock(F, i, side, people) {
  const { ctx, B, K } = F;
  for (let k = 0; k < 3; k++) {
    const lat = 78, f = ctx.frame(i + k * 5, side * (ctx.half + lat)), ry = -f.a + (side > 0 ? Math.PI : 0);
    F.verge(i + k * 5, side, lat, () => {
      const col = k % 2 ? K.pale : [K.deep, K.a], R = 24;
      B.box(K.wood, 56, 2, 52, 0, 0, 0);
      for (const x of [-R, R]) for (const z of [-R + 2, R - 2]) post(F, 46, 1.9, x, 0, z, { cap: false });
      B.cone(col, 39, 25, 0, 49, 0, { seg: 4, ry: Math.PI / 4 }); if (K.snow) B.cone(['#dfeafb', '#ffffff'], 27, 17.5, 0, 57.4, 0, { seg: 4, ry: Math.PI / 4 });
      B.box(k % 2 ? [K.deep, K.a] : K.pale, 55, 7, 55, 0, 43, 0, { b: 0 }); flagpole(F, 14, K.c, 0, 72, 0, Math.PI);
      B.box(K.wood, 17, 13, 13, -13, 2, -9, { ry: 0.2 }); B.box([K.shadeC, K.c], 11, 8, 9, -13, 15, -9, { ry: -0.3 });
      for (let t = 0; t < 3; t++) tyre(B, K.rubber, 8, 15 + (t % 2) * 0.8, 2 + t * 6, -10);
      if (k === 1) F.pic('check', 44, 11, 0, 30, -22.5);
    });
    for (const lx of [-6, 12]) people.push({ x: f.x + Math.cos(ry) * lx + Math.sin(ry) * 14, y: 1.5, z: f.z - Math.sin(ry) * lx + Math.cos(ry) * 14, ry: ry + lx * 0.03, ph: lx + k, s: 1.05 });
  }
}
const tyre = (B, col, r, x, y, z) => B.lathe(col, [[r * 0.5, 0.6], [r * 0.9, 0], [r, 1.8], [r, 4.4], [r * 0.9, 6.2], [r * 0.5, 5.6]], x, y, z, { seg: 10 });

// ------------------------------------------------------------------ the crowd: little animals in the course colours
const FUR = ['#fbe3c4', '#d79b6a', '#f4eef6', '#b98563', '#f7b678', '#c3cbe0'];
const DARK = '#33243f';
function critterHead(kind) {
  return proto((b) => {
    const F1 = '#e2e2e2', F2 = '#ffffff', y = 21;
    b.sph([F1, F2], 7.2, 0, y, 0, 1.08, 0.94, 0.98);
    for (const s of [-1, 1]) {
      b.cone(DARK, 1.25, 0.7, s * 2.9, y + 0.9, 6.55, { rx: Math.PI / 2, seg: 7 });
      b.cyl(F1, 1.9, 1.6, 9.5, s * 4.6, 10, 0.6, { rz: -s * 0.62, rx: 0.15, seg: 5 }); // arms in the air
      if (kind === 'bear') b.sph(F1, 2.7, s * 5.4, y + 5.6, -0.4, 1, 1, 0.6);
      if (kind === 'bunny') b.sph(F2, 2.5, s * 3, y + 11, -0.6, 0.85, 2.5, 0.6, { rz: -s * 0.16 });
      if (kind === 'cat') b.cone(F1, 3.1, 6, s * 4.6, y + 4.2, -0.2, { rz: -s * 0.3, seg: 4 });
    }
    if (kind === 'chick') { b.cone('#ff9d3c', 2.3, 4.4, 0, y - 1.2, 6.2, { rx: Math.PI / 2, seg: 4, sq: 1.3 }); b.cone(F2, 1.7, 6, 0, y + 5.6, 0, { seg: 4, rz: 0.4 }); }
    else { b.sph(F2, 2.9, 0, y - 1.7, 5.5, 1.15, 0.8, 0.7); b.cone(DARK, 1.1, 0.8, 0, y - 0.8, 7.4, { rx: Math.PI / 2, seg: 4 }); }
  });
}
function crowd(F, people, anim) {
  const { K, rnd } = F, grp = new THREE.Group(), kinds = ['bear', 'bunny', 'cat', 'chick'], tops = K.dark ? [K.a, K.c, '#8f7bff'] : [K.a, K.pale, K.c, K.a, K.c];
  for (const p of people) { p.kind = Math.min(3, Math.floor(rnd() * 3.5)); p.fur = p.kind === 3 ? '#ffeaa0' : FUR[Math.floor(rnd() * 6)]; p.top = tops[Math.floor(rnd() * tops.length)]; }
  // a cheer that rolls along the stand, with a little bounce of their own
  const hop = (it, t, o) => { const w = Math.max(0, Math.sin(t * 2.6 - it.ph * 2.4)), b = Math.abs(Math.sin(t * 5.2 + it.ph * 9)); o.y = it.y + w * 6 + b * 1.1; o.rz = Math.sin(t * 2.6 + it.ph * 7) * 0.09; o.sy = 1 + (w - b * 0.5) * 0.07; };
  const add = (geo, items, move = hop) => { if (!items.length) return; const s = swarm(geo, items, move, { rooted: true }); anim.push(s.update); grp.add(s.mesh); };
  kinds.forEach((k, i) => add(critterHead(k), people.filter((p) => p.kind === i).map((p) => ({ ...p, color: p.fur }))));
  // jersey and scarf
  add(proto((b) => { b.lathe(['#c4c4c4', '#dedede'], [[5.4, 0], [6.7, 4], [5.6, 10], [3, 14.4]], 0, 0, 0, { seg: 8 }); b.lathe('#ffffff', [[4.6, 11.6], [6.5, 12.6], [6.3, 14.8], [4, 15.6]], 0, 0, 0, { seg: 8 }); b.box('#ffffff', 2.8, 7, 1.4, 2.6, 6.4, 5.4, { rz: 0.15, b: 0 }); }), people.map((p) => ({ ...p, color: p.top })));
  // some wave a pennant
  add(proto((b) => { b.cyl('#e9dcc8', 0.5, 0.5, 19, 0, 0, 0, { seg: 5 }); put(b, streamer(), '#ffffff', 0, 19, 0); }), people.filter((p, i) => i % 4 === 1).map((p, i) => ({ ...p, x: p.x + Math.cos(p.ry) * 8, z: p.z - Math.sin(p.ry) * 8, color: K.cloth[i % 3] })), (it, t, o) => { hop(it, t, o); o.y += 17; o.rz = -0.35 + Math.sin(t * 5 + it.ph * 5) * 0.45; });
  return grp;
}

// ------------------------------------------------------------------ roadside pieces
/** Fence in the course's style, following the road from sample i0 to i1. */
function fence(F, i0, i1, side, lat = 40) {
  const { ctx, B, K } = F, step = 3, r = K.style === 'marble' ? 3 : 2.6;
  for (let i = i0; i <= i1; i += step) {
    const f = ctx.frame(i, side * (ctx.half + lat)), g = ctx.frame(i + step, side * (ctx.half + lat)), L = Math.hypot(g.x - f.x, g.z - f.z), last = i + step > i1;
    F.place(f.x, 0, f.z, -Math.atan2(g.z - f.z, g.x - f.x), () => {
      const n = K.style;
      post(F, n === 'marble' ? 23 : 27 + ((i * 7) % 3), r, 0, 0, 0, { cap: n !== 'marble' });
      if (last) return;
      const rail = (y0, y1, q, col = K.wood) => pole(B, col, q, [0, y0, 0], [L, y1, 0]);
      const rope = (y, sag, q, col) => { let p = [0, y, 0]; for (let k = 1; k <= 4; k++) { const u = k / 4, e = [L * u, y - sag * (1 - (2 * u - 1) ** 2), 0]; pole(B, col, q, p, e); p = e; } };
      if (n === 'log') { rail(12, 9, 1.9); rail(19, 22, 1.9); }
      else if (n === 'snowy') { for (const y of [9, 19]) { B.box(K.wood, L, 4, 2.2, L / 2, y, 0, { b: 0 }); B.box('#ffffff', L - 4, 1.8, 3.4, L / 2, y + 3.8, 0); } }
      else if (n === 'neon') { B.box(K.a, L, 1.4, 1.4, L / 2, 10, 0, { glow: true, b: 0 }); B.box(K.c, L, 1.4, 1.4, L / 2, 21, 0, { glow: true, b: 0 }); }
      else if (n === 'bamboo') { rope(23, 6, 1.1, '#f3e4bd'); rope(14, 5, 1.1, '#f3e4bd'); }
      else if (n === 'marble') { B.box(K.post, L, 3.4, 6.5, L / 2, 22, 0); B.box(K.stone, L, 4, 7, L / 2, 0, 0); for (let k = 1; k < 4; k++) B.lathe(K.post, [[2, 4], [2.9, 9], [1.5, 14], [2.2, 22]], (L * k) / 4, 0, 0, { seg: 7 }); }
      else { for (const y of [8, 18]) B.box(K.post, L, 3, 1.6, L / 2, y, -1.2, { b: 0 }); for (let k = 1; k < 4; k++) put(B, cut('picket', 1.7, 0, (s) => { s.moveTo(-2.7, 1); s.lineTo(2.7, 1); s.lineTo(2.7, 21); s.quadraticCurveTo(2.4, 24.6, 0, 26); s.quadraticCurveTo(-2.4, 24.6, -2.7, 21); s.closePath(); }, 2), K.post, (L * k) / 4, 0, 0.5); }
    });
  }
}
/** Trackside sponsor boards: a short group of framed boards on feet, each turned a little to meet the racers. */
function boards(F, i, n, side, first, lat = 46) {
  const { B, K } = F;
  for (let k = 0; k < n; k++) if (!F.arrows.some(([a, s]) => s === side && Math.abs(F.ctx.wrap(i + k * 5) - a + 5) < 14)) F.verge(i + k * 5, side, lat, () => { // never in front of a bend sign
    for (const x of [-21, 21]) { B.box(K.wood, 4, 25, 4, x, 0, -3.4); B.box(K.wood, 4.5, 3, 15, x, 0, -4); }
    put(B, board(66, 21, 4, 4), K.dark ? K.wood : [mix(K.pale, K.ink, 0.14), K.pale], 0, 17, 0);
    F.pic('ad' + ((first + k) % 8), 61, 15.6, 0, 17, 2.15);
    if (K.snow) B.box(['#e3edfc', '#ffffff'], 64, 3.4, 6.4, 0, 26.4, 0, { b: 1.6 });
    if (K.dark) B.box(K.a, 64, 1.2, 1.2, 0, 28, 0.6, { glow: true, b: 0 });
  }, 0.24);
}
/** Feather flags in a rising row. */
export function flagRow(F, i, n, side, { lat = 46, step = 4, rise = 0.06 } = {}) {
  const { B, K } = F;
  for (let k = 0; k < n; k++) F.verge(i + k * step, side, lat, () => {
    const s = 0.86 + k * rise, col = K.cloth[k % 3];
    B.cyl(K.stone, 6, 5, 4, 0, 0, 0, { seg: 10 }); B.cyl(K.post, 1.3, 0.9, 74 * s, 0, 3, 0);
    put(B, feather(), k % 3 === 1 ? [mix(K.pale, K.ink, 0.14), K.pale] : [mix(col, K.ink, 0.35), col], 0, 4, 0, { sx: s, sy: s });
    paw(B, k % 3 === 1 ? K.a : K.pale, 5 * s, 9.4 * s, 4 + 55 * s, 0.7);
  }, 1.0);
}
/** Soft barrier on the outside of a bend: tyres, or what this course uses instead. */
function barrier(F, i, n, side, lat = 44) {
  const { ctx, B, K } = F;
  for (let k = 0; k < n; k++) {
    if (ctx.inZone(Math.round(i + k * 1.25), null, 15)) continue; // landing pads have their own cushions
    const f = ctx.frame(i + k * 1.25, side * (ctx.half + lat)), band = Math.floor(k / 3) % 2;
    F.place(f.x, 0, f.z, -f.a + k, () => {
      if (K.style === 'marble') { // a clipped hedge with a group of flower bowls at each end, one colour to a bend
        const e = Math.min(k, n - 1 - k), ry = -k;
        if (e > 4) { const g = ctx.frame(i + (k + 1) * 1.25, side * (ctx.half + lat)), h = ctx.frame(i + (k - 1) * 1.25, side * (ctx.half + lat)); B.box(['#4f9a5e', '#93cf86'], Math.max(Math.hypot(g.x - f.x, g.z - f.z), Math.hypot(h.x - f.x, h.z - f.z)) + 5, 15, 11, 0, 0, 0, { ry, b: 3.5 }); return; }
        if (e % 2) return;
        const s = [0.82, 1.14, 0.92][e / 2];
        B.lathe(K.post, [[11, 0], [9, 3], [15, 15], [17.4, 17], [17.4, 19], [14.6, 19.4], [13.6, 17]].map(([r, y]) => [r * s, y * s]), 0, 0, 0, { seg: 24 }); B.puff(i % 2 ? ['#d596de', '#ffe6f6'] : ['#f6b48c', '#fff0cc'], 11 * s, 0, 21.5 * s, 0, 1, 0.62, 1, { cell: 1, n: 14 });
        return;
      }
      if (K.dark) { if (k % 2) return; const ry = -k, col = Math.floor(k / 2) % 2 ? K.a : K.c; B.box(['#2b2358', '#4b3f92'], 31, 5, 18, 0, 0, 0, { ry }); B.box(['#33296a', '#5a4ca8'], 30, 17, 9, 0, 4, 0, { ry }); B.box(col, 30.5, 2.4, 10, 0, 13, 0, { ry, glow: true, b: 0 }); return; }
      const col = band ? [K.deep, K.a] : k % 3 === 1 && K.style !== 'bamboo' ? K.rubber : [mix(K.pale, K.ink, 0.25), K.pale];
      for (let t = 0; t < 2; t++) tyre(B, col, 9.4, Math.sin(k * 5 + t) * 0.9, t * 6.6, Math.cos(k * 3 + t) * 0.9);
      if (K.snow) B.hemi(['#dfeafb', '#ffffff'], 9.6, 0, 11.6, 0, 1, 0.45, 1);
    });
  }
}
/** Big arrow boards round the outside of a bend. dir: +1 the road turns right. */
function arrowBoards(F, i, n, dir, lat = 70) {
  const { B, K } = F, y = K.style === 'marble' ? 46 : 34; // clear of the flower tubs in front
  for (let k = 0; k < n; k++) F.arrows.push([i + k * 6, -dir]);
  for (let k = 0; k < n; k++) F.verge(i + k * 6, -dir, lat, () => {
    for (const x of [-14, 14]) post(F, y - 14, 2.4, x, 0, -3, { cap: false });
    put(B, board(50, 38, 5, 8), K.dark ? K.wood : [mix(K.pale, K.ink, 0.12), K.pale], 0, y, 0);
    put(B, board(44, 32, 3, 6), K.dark ? '#2a2156' : [K.deep, K.a], 0, y, 1.8);
    put(B, chevron(), K.dark ? K.a : K.pale, 0, y, 4, { rz: dir > 0 ? 0 : Math.PI, sy: 0.98, glow: K.dark });
    if (K.snow) B.box(['#e3edfc', '#ffffff'], 47, 4.5, 8, 0, y + 17.5, 0, { b: 2 });
  }, 0.75);
}
/** Pennants (or lamps, in the city) on a line across the road. */
function bunting(F, i) {
  const { ctx, B, K } = F, R = ctx.half + 36, h = 168, sag = 17, n = 16;
  F.road(i, 0, () => {
    for (const s of [-1, 1]) { B.cyl(K.stone, 11, 9, 7, 0, 0, s * R); post(F, h - 4, 4.2, 0, 6, s * R); }
    let p = [0, h, -R];
    for (let k = 1; k <= n; k++) {
      const u = k / n, q = [0, h - sag * (1 - (2 * u - 1) ** 2), -R + 2 * R * u]; pole(B, K.ink, 0.7, p, q, { seg: 4 });
      if (k < n) { if (K.dark) B.sph(k % 2 ? K.a : K.c, 4, 0, q[1] - 4.6, q[2], 1, 1.15, 1, { glow: true }); else { const col = K.cloth[k % 3]; put(B, pennant(), k % 3 === 1 ? col : [mix(col, K.ink, 0.2), col], 0, q[1], q[2], { ry: -Math.PI / 2, rz: 0, sx: 1.25, sy: 1.1 }); } }
      p = q;
    }
  });
}
/** Item rows: every other one gets lanterns hung over the three lanes, the rest a pair of "?" posts. In the accent colour, so they never pass for bend signs. */
function itemMarkers(F) {
  const { ctx, B, S, K } = F, half = ctx.half, seen = new Set(), slim = K.dark ? K.wood : [K.wood[1], mix(K.wood[1], K.pale, 0.45)];
  const lantern = (b, y, z, s) => { b.box(K.dark ? ['#2a2156', '#4b3f92'] : [K.shadeC, K.c], 17 * s, 17 * s, 17 * s, 0, y, z, { b: 3 }); for (const f of [-1, 1]) F.pic('ask', 13.5 * s, 13.5 * s, f * 8.7 * s, y + 8.5 * s, z, (f * Math.PI) / 2); b.box(K.dark ? K.c : K.gold, 10 * s, 2.6 * s, 10 * s, 0, y + 17 * s, z, { glow: K.dark }); };
  ctx.track.itemBoxes.filter((_, k) => k % 3 === 1).forEach((b, n) => {
    const i = ctx.near(b.x, b.y).i; if (seen.has(i)) return; seen.add(i);
    // no lanterns over the road where they would cover the sign of the next swim or glide
    if (n % 2 === 0 && !ctx.inZone(i, 'glide', 12) && !ctx.zones.some((z) => z.from >= i && z.from - i < 62)) F.road(i, 0, () => {
      const W = half + 66;
      for (const s of [-1, 1]) { B.cyl(K.stone, 6.5, 5.5, 5, 0, 0, s * W); B.cyl(slim, 3, 2.3, 158, 0, 4, s * W, { seg: 8 }); B.sph(K.gold, 3.4, 0, 164, s * W); }
      let p = [0, 160, -W]; for (let k = 1; k <= 10; k++) { const u = k / 10, q = [0, 160 - 8 * (1 - (2 * u - 1) ** 2), -W + 2 * W * u]; pole(S, K.ink, 0.6, p, q, { seg: 4 }); p = q; }
      for (const l of [-0.55, 0, 0.55]) { const z = l * half, y = 160 - 8 * (1 - (z / W) ** 2); S.cyl(K.ink, 0.6, 0.6, y - CLEAR - 18, 0, CLEAR + 18, z, { seg: 4 }); lantern(S, CLEAR, z, 1); }
    });
    // a post would hide the bend signs it stands in front of
    else for (const s of [-1, 1]) if (!F.arrows.some(([a, side]) => side === s && a > i - 4 && a < i + 18)) F.road(i, s * (half + 38), () => { B.cyl(K.stone, 10, 8, 7, 0, 0, 0); post(F, 30, 3.6, 0, 6, 0, { cap: false }); lantern(B, 35, 0, 1.25); }, s * 0.3);
  });
}
/** Bunches of balloons tied down beside the road; they sway on their strings. */
function balloons(F, anim, spots) {
  const { K } = F, rnd = mulberry(55), g = proto((b) => { b.lathe(['#cfcfcf', '#ffffff'], [[1.6, 47], [1.2, 49], [7, 54], [11.6, 63], [11.4, 70], [7.4, 77], [0, 79.6]], 0, 0, 0, { seg: 12 }); b.cyl('#fff6ea', 0.35, 0.35, 47, 0, 0, 0, { seg: 4 }); });
  const items = [];
  for (const p of spots) { for (let k = 0; k < 5; k++) { const a = k * 1.257 + p.x, d = k ? 0.27 : 0; items.push({ x: p.x, y: 4, z: p.z, tx: Math.cos(a) * d, tz: Math.sin(a) * d, ph: rnd() * 6, s: 0.86 + (k % 3) * 0.14, color: K.dark ? [K.a, K.c, '#8f7bff'][k % 3] : [K.a, K.pale, K.c][k % 3] }); } F.place(p.x, 0, p.z, 0, () => F.B.cyl(K.stone, 5, 4, 5, 0, 0, 0)); }
  const s = swarm(g, items, (it, t, o) => { o.rx = it.tx + Math.sin(t * 1.1 + it.ph) * 0.05; o.rz = it.tz + Math.sin(t * 0.8 + it.ph) * 0.05; });
  anim.push(s.update);
  return s.mesh;
}

// ------------------------------------------------------------------ where it all goes
/** Bends sharp enough to need marking: [{from, to, mid, turn}], turn in radians, + = right. */
function bends(ctx) {
  const out = []; let run = null;
  for (let i = 30; i < ctx.N - 30; i++) {
    const c = ctx.curv(i, 9), on = Math.abs(c) > 0.42 && !ctx.inZone(i, null, 9);
    if (run && (!on || Math.sign(c) !== run.s)) { out.push(run); run = null; }
    if (on) { run ||= { from: i, s: Math.sign(c), peak: 0, mid: i }; run.to = i; if (Math.abs(c) > run.peak) { run.peak = Math.abs(c); run.mid = i; } }
  }
  if (run) out.push(run);
  return out.filter((b) => b.to - b.from > 5);
}
/** Straight stretches away from the start and the zones: [[from, to], ...]. */
function straights(ctx) {
  const out = []; let from = -1;
  for (let i = 48; i <= ctx.N - 62; i++) { const ok = i < ctx.N - 62 && Math.abs(ctx.curv(i, 8)) < 0.12 && !ctx.inZone(i, null, 16); if (ok && from < 0) from = i; if (!ok && from >= 0) { if (i - from > 20) out.push([from, i]); from = -1; } }
  return out;
}

/** Places all the racing furniture round a course. look.trim holds the course colours, look.furniture (optional) the style. */
export function dressCourse(ctx, B, anim, look, th) {
  const grp = new THREE.Group(), N = ctx.N, F = furniture(ctx, B), { rnd } = F, people = [];
  const keep = B.rnd; B.rnd = mulberry(4321);
  for (const [i, r] of [[10, 204.6], [-22, 136.4]]) for (const s of [-1, 1]) { const f = ctx.frame(i, s * (ctx.half + 140)); ctx.reserve(f.x, f.z, r); } // keep scenery out of the stands

  // the start: one grand stand, an open terrace across from it, crew tents and boards before the line
  grp.add(startGate(F));
  grandstand(F, 13, -1, 300, 4, people, { roof: true });
  grandstand(F, 13, 1, 240, 3, people, { parasols: true });
  grandstand(F, N - 23, -1, 200, 3, people);
  paddock(F, N - 27, 1, people);
  bunting(F, N - 44);
  const spot = (i, s, lat) => { const f = ctx.frame(i, s * (ctx.half + lat)); return { x: f.x, z: f.z }; };
  grp.add(balloons(F, anim, [spot(-3, -1, 78), spot(-3, 1, 78), spot(28, -1, 52), spot(26, 1, 52)]));

  // sharp bends: arrow boards on the outside, with a soft barrier in front on the hardest ones
  const turns = bends(ctx), hard = [...turns].sort((p, q) => q.peak - p.peak).slice(0, 5);
  for (const t of turns) {
    const n = Math.min(4, Math.max(2, Math.round((t.to - t.from) / 9))), i = t.mid - Math.round((n - 1) * 3), soft = hard.includes(t);
    arrowBoards(F, i, n, t.s);
    if (soft) barrier(F, i - 3, Math.min(24, n * 5 + 4), -t.s);
  }
  boards(F, N - 58, 3, -1, 0); boards(F, N - 58, 4, 1, 3);
  // straights: one idea each, with open verge in between
  const ideas = [(i, s) => { flagRow(F, i, 5, s); }, (i, s) => { fence(F, i, i + 24, s); }, (i, s) => { boards(F, i, 3, s, 5); bunting(F, i - 7); }, (i, s) => { fence(F, i, i + 15, s); flagRow(F, i + 20, 3, s); }, (i, s) => { boards(F, i, 4, s, 2); }];
  let last = -200, k = 0;
  for (const [a, b] of straights(ctx)) {
    if (a - last < 70 || k >= 6) continue;
    const i = Math.round(a + (b - a) * 0.3), side = rnd() < 0.5 ? -1 : 1; last = i;
    ideas[k++ % ideas.length](i, side);
  }
  itemMarkers(F);
  grp.add(crowd(F, people, anim), F.S.build());
  B.rnd = keep;
  return grp;
}
