// Neon City: a small, friendly city at night. Indigo and plum walls, teal water, warm windows, pink signs.
// Lap (sample numbers): 1170-86 Main Street, 86-180 canal basin, 200-335 harbour, 340-465 Noodle Lane,
// 470-600 arcade corner, 600-770 night park, 770-935 canal houses, 940-1165 the night fair.
import { onRoute } from '../routes.js';
import * as THREE from 'three';
import { LEAF, SIGN_FONT, tex, paint, proto, swarm, mulberry, glowMat } from '../kit.js';
import { ribbonGeo } from '../base.js';
import { waterMaterial } from '../shade.js';
import { holePoly } from '../zones.js';

const TAU = Math.PI * 2;
const WARM = '#ffd27a',
  PINK = '#ff6fb5',
  TEAL = '#63dcd6',
  CREAM = '#fff0dc';
const WALL = { indigo: '#4f4a98', plum: '#6f4288', blue: '#3f5a92', teal: '#377488', mauve: '#7a60a4', rose: '#964e80' };
const TRIM = { lilac: '#9c90d2', blush: '#cf9dbd', mint: '#83bcc0' };
const STEEL = '#6f69ad',
  DARK = '#3a3273',
  WOOD = '#8a5f74';
const mix = (a, b, k) => `#${new THREE.Color(a).lerp(new THREE.Color(b), k).getHexString()}`;

export const look = {
  theme: { road: '#4f498a', roadLine: '#ffe3f1', curbA: '#efe9ff', curbB: '#f0709f' },
  trim: { a: '#ff5fae', b: '#efe6ff', c: '#63dcd6', post: '#6a5cb4', ink: '#241c50' }, // gates, fences, stands and signs: main, light, accent, posts, dark line
  motes: { color: '#ffe2a8', tint2: '#ffb7dc', n: 380, size: 3, fall: 9, rise: true, sway: 20 }, // drifting specks in the air
  sky: {
    top: '#171548',
    mid: '#46358f',
    bot: '#d07aa8',
    glow: '#ffc4c9',
    wisps: 0.35,
    wisp: '#8a63b8',
    stars: true,
    moon: true,
    sunSize: 1.75,
    sunCol: '#fff0cf',
    sunDir: [0.985, 0.078, 0.1],
  },
  fog: ['#5f4a9c', 900, 5600],
  hemi: ['#d9d0ff', '#8a74c4', 1.75],
  sunCol: '#efe6ff',
  sunK: 1.75,
  shade: '#8478c8',
  rim: '#ffb9dd',
  rimK: 0.35,
  ground: { a: '#322d68', b: '#383272', c: '#2c285e', detail: 'pave', tile: 300, k: 0.7 },
  verge: null,
  water: { deep: '#27347f', light: '#4079b2', foam: '#c4e2ff' },
  pit: { top: '#6a5fae', mid: '#4b3f8c', low: '#3a4a94' },
  bank: '#383168',
  bankTop: '#5a4f98',
  clouds: { n: 9, lit: '#a582c8', under: '#7a56a6', y: [0.05, 0.24], hazeK: 0.3 },
  horizon: [
    {
      R: 5600,
      height: 760,
      px: [4096, 256],
      seed: 11,
      paint: (c, w, h, r) => skyline(c, w, h, r, { wall: '#7a5aa6', foot: '#a86aa8', lit: '#f3b7a0', a: 0.5, lo: 0.3, hi: 0.86, step: 46 }),
    },
    {
      R: 5000,
      height: 620,
      px: [4096, 256],
      seed: 23,
      paint: (c, w, h, r) => skyline(c, w, h, r, { wall: '#4d3d8c', foot: '#6a4f9e', lit: WARM, a: 0.75, lo: 0.16, hi: 0.62, step: 34 }),
    },
  ],
  terrain: null,
};

/** One horizon strip: a city silhouette with stepped tops and small lit windows. */
function skyline(c, w, h, r, { wall, foot, lit, a, lo, hi, step }) {
  const g = c.createLinearGradient(0, h * (1 - hi), 0, h);
  g.addColorStop(0, wall);
  g.addColorStop(1, foot);
  for (let x = 0; x < w;) {
    const bw = Math.min(w - x, (step * (0.5 + r())) | 0),
      district = 0.5 + 0.5 * Math.sin((x / w) * TAU * 3 + 1) * Math.sin((x / w) * TAU * 5),
      bh = h * (lo + (hi - lo) * (0.25 + 0.75 * district) * (0.45 + 0.55 * r()));
    const top = h - bh,
      kind = r();
    c.fillStyle = g;
    c.fillRect(x, top, bw + 1, bh);
    if (kind < 0.3) c.fillRect(x + bw * 0.22, top - 9, bw * 0.56, 10);
    else if (kind < 0.45) {
      c.beginPath();
      c.moveTo(x + bw * 0.1, top + 1);
      c.lineTo(x + bw / 2, top - 18);
      c.lineTo(x + bw * 0.9, top + 1);
      c.fill();
    } else if (kind < 0.6) {
      c.beginPath();
      c.arc(x + bw / 2, top + 1, bw * 0.36, Math.PI, 0);
      c.fill();
    } else if (kind < 0.72) c.fillRect(x + bw / 2 - 1, top - 22, 2, 24);
    c.fillStyle = lit;
    for (let y = top + 6; y < h - 22; y += 7)
      for (let q = x + 4; q < x + bw - 5; q += 6)
        if (r() < 0.24) {
          c.globalAlpha = a * (0.45 + 0.55 * r());
          c.fillRect(q, y, 3, 3);
        }
    c.globalAlpha = 1;
    x += bw;
  }
}

// ------------------------------------------------------------------ the city atlas: windows, shop fronts and signs
// Painted twice with the same strokes: once as wall colour (tinted by vertex colours), once as the light it gives off.
const S = 2048;
const SASH = 0,
  ARCH = 1,
  ROUND = 2,
  WIDE = 3,
  FRENCH = 4,
  OFFICE = 5,
  FAR = 6,
  ODD = 7;
const win = (style, v) => [(style % 2) * 1024 + v * 128, (style >> 1) * 128, 128, 128];
const shopCell = (k) => [(k % 4) * 512, 512 + (k >> 2) * 256, 512, 256];
const fascia = (k) => [(k % 4) * 512, 1024 + (k >> 2) * 128, 512, 128];
const board = (k) => [k * 512, 1408, 512, 320];
const blade = (k) => [k * 128, 1728, 128, 320];
const CLOCK = [1024, 1728, 256, 256],
  VEND = [1280, 1728, 128, 256],
  LOBBY = [1536, 1728, 512, 160],
  TRAIN = [1536, 1888, 512, 80],
  POSTER = [1408, 1728, 128, 192];
const SHOPS = { ramen: 0, arcade: 1, bakery: 2, flowers: 3, records: 4, tea: 5, books: 6, laundry: 7 };
const NAMES = [
  ['NOODLES', PINK, 'bowl'], ['ARCADE', TEAL, 'star'], ['HOT BUNS', WARM, 'bun'], ['FLOWERS', PINK, 'flower'], ['RECORDS', WARM, 'disc'],
  ['BUBBLE TEA', TEAL, 'cup'], ['BOOKS', WARM, 'moon'], ['SUDS', TEAL, 'drop'], ['KARAOKE', PINK, 'note'], ['MEOW MART', WARM, 'cat'],
  ['DONUTS', PINK, 'donut'], ['HOTEL LUNA', WARM, 'moon'],
];
const BLADES = [['bowl', PINK], ['star', TEAL], ['cat', WARM], ['cup', TEAL], ['note', PINK], ['moon', WARM], ['donut', PINK], ['fish', TEAL]];

const ICON = {
  cat(c, q) {
    c.beginPath();
    c.moveTo(-q, -q * 0.1);
    c.lineTo(-q * 0.82, -q);
    c.lineTo(-q * 0.3, -q * 0.62);
    c.lineTo(q * 0.3, -q * 0.62);
    c.lineTo(q * 0.82, -q);
    c.lineTo(q, -q * 0.1);
    c.bezierCurveTo(q * 1.1, q * 0.95, -q * 1.1, q * 0.95, -q, -q * 0.1);
    c.fill();
  },
  bowl(c, q) {
    c.beginPath();
    c.moveTo(-q, 0);
    c.lineTo(q, 0);
    c.quadraticCurveTo(q * 0.8, q * 0.8, q * 0.35, q * 0.85);
    c.lineTo(-q * 0.35, q * 0.85);
    c.quadraticCurveTo(-q * 0.8, q * 0.8, -q, 0);
    c.fill();
    c.lineWidth = q * 0.13;
    for (const x of [-0.45, 0, 0.45]) {
      c.beginPath();
      c.moveTo(x * q, -q * 0.2);
      c.bezierCurveTo((x + 0.2) * q, -q * 0.45, (x - 0.2) * q, -q * 0.6, x * q, -q * 0.9);
      c.stroke();
    }
  },
  star(c, q) {
    c.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU - Math.PI / 2,
        d = k % 2 ? q * 0.5 : q;
      c.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    c.closePath();
    c.lineJoin = 'round';
    c.lineWidth = q * 0.2;
    c.stroke();
    c.fill();
  },
  bun(c, q) {
    c.beginPath();
    c.moveTo(-q, q * 0.6);
    c.bezierCurveTo(-q * 1.1, -q * 0.3, -q * 0.4, -q * 0.6, 0, -q * 0.85);
    c.bezierCurveTo(q * 0.4, -q * 0.6, q * 1.1, -q * 0.3, q, q * 0.6);
    c.closePath();
    c.fill();
  },
  flower(c, q) {
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * TAU - 1.57;
      c.beginPath();
      c.arc(Math.cos(a) * q * 0.55, Math.sin(a) * q * 0.55, q * 0.42, 0, 7);
      c.fill();
    }
  },
  disc(c, q) {
    ICON.donut(c, q, 0.28);
  },
  donut(c, q, hole = 0.4) {
    const w = q * (1 - hole);
    c.lineWidth = w;
    c.beginPath();
    c.arc(0, 0, q - w / 2, 0, 7);
    c.stroke();
  },
  cup(c, q) {
    c.beginPath();
    c.moveTo(-q * 0.6, -q * 0.4);
    c.lineTo(q * 0.6, -q * 0.4);
    c.lineTo(q * 0.42, q);
    c.lineTo(-q * 0.42, q);
    c.closePath();
    c.fill();
    c.beginPath();
    c.arc(0, -q * 0.42, q * 0.56, Math.PI, 0);
    c.fill();
    c.lineWidth = q * 0.16;
    c.beginPath();
    c.moveTo(q * 0.05, -q * 0.6);
    c.lineTo(q * 0.35, -q * 1.25);
    c.stroke();
  },
  drop(c, q) {
    for (const [x, y, k] of [[-0.35, 0.2, 0.55], [0.45, -0.25, 0.4], [0.35, 0.6, 0.25]]) {
      c.beginPath();
      c.arc(x * q, y * q, k * q, 0, 7);
      c.fill();
    }
  },
  moon(c, q) {
    c.beginPath();
    c.arc(0, 0, q, 0.6, 5.0);
    c.bezierCurveTo(-q * 0.5, -q * 0.5, -q * 0.2, q * 0.5, q * 0.82, q * 0.56);
    c.fill();
  },
  note(c, q) {
    c.lineWidth = q * 0.2;
    c.beginPath();
    c.ellipse(-q * 0.5, q * 0.6, q * 0.36, q * 0.27, -0.3, 0, 7);
    c.fill();
    c.beginPath();
    c.ellipse(q * 0.5, q * 0.42, q * 0.36, q * 0.27, -0.3, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(-q * 0.22, q * 0.55);
    c.lineTo(-q * 0.22, -q * 0.7);
    c.lineTo(q * 0.78, -q * 0.9);
    c.lineTo(q * 0.78, q * 0.38);
    c.stroke();
  },
  fish(c, q) {
    c.beginPath();
    c.ellipse(-q * 0.2, 0, q * 0.75, q * 0.45, 0, 0, 7);
    c.fill();
    c.beginPath();
    c.moveTo(q * 0.4, 0);
    c.lineTo(q, -q * 0.5);
    c.lineTo(q, q * 0.5);
    c.fill();
  },
};

/** light = false paints the walls, light = true paints what glows. */
function paintAtlas(c, light) {
  const k = (a, e) => (light ? e : a),
    box = (x, y, w, h, q, col) => {
      c.fillStyle = col;
      c.beginPath();
      c.roundRect(x, y, w, h, q);
      c.fill();
    };
  const cell = ([x, y, w, h], fn) => {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    fn(w, h);
    c.restore();
  };
  const fade = (y0, y1, a, b) => {
    const g = c.createLinearGradient(0, y0, 0, y1);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  };
  const icon = (name, x, y, q, col, ink = '#241c50') => {
    c.save();
    c.translate(x, y);
    c.fillStyle = c.strokeStyle = col;
    ICON[name](c, q);
    if (name === 'cat') {
      c.fillStyle = ink;
      for (const s of [-1, 1]) {
        c.beginPath();
        c.ellipse(s * q * 0.4, q * 0.02, q * 0.1, q * 0.16, 0, 0, 7);
        c.fill();
      }
      c.strokeStyle = ink;
      c.lineWidth = q * 0.07;
      c.lineCap = 'round';
      c.beginPath();
      c.arc(-q * 0.13, q * 0.24, q * 0.13, 0.1, 3.0);
      c.stroke();
      c.beginPath();
      c.arc(q * 0.13, q * 0.24, q * 0.13, 0.1, 3.0);
      c.stroke();
    }
    c.restore();
  };
  /** lettering like a bent neon tube: soft halo, coloured tube, pale core */
  const neon = (text, x, y, size, maxW, col, align = 'center') => {
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.lineJoin = 'round';
    let s = size;
    c.font = `700 ${s}px ${SIGN_FONT}`;
    while (c.measureText(text).width > maxW) {
      s -= 3;
      c.font = `700 ${s}px ${SIGN_FONT}`;
    }
    c.strokeStyle = col;
    for (const [lw, a] of [[s * 0.42, 0.1], [s * 0.26, 0.16], [s * 0.13, 0.35]]) {
      c.lineWidth = lw;
      c.globalAlpha = a;
      c.strokeText(text, x, y);
    }
    c.globalAlpha = 1;
    c.fillStyle = col;
    c.fillText(text, x, y);
    c.globalAlpha = 0.45;
    c.fillStyle = '#ffffff';
    c.fillText(text, x, y);
    c.globalAlpha = 1;
  };
  c.fillStyle = k('#e6e2f0', '#000');
  c.fillRect(0, 0, S, S);

  // --- windows: 6 shapes, 8 stories each (dark, dark with blind, lit, curtains, plant, cat, lamp, telly)
  const GLASS = [
    () => c.roundRect(36, 24, 56, 76, 3),
    () => c.roundRect(34, 18, 60, 84, [30, 30, 3, 3]),
    () => c.arc(64, 62, 33, 0, 7),
    () => c.roundRect(8, 30, 112, 62, 5),
    () => c.roundRect(34, 10, 60, 106, 4),
  ];
  const lit = [fade(16, 108, '#ffeab0', '#ffb765'), fade(16, 108, '#ffdf9c', '#f79f62'), fade(16, 108, '#a9f0e6', '#4fa7b8')];
  for (let st = 0; st < 5; st++)
    for (let v = 0; v < 8; v++)
      cell(win(st, v), () => {
        const on = v > 1,
          shape = (d) => {
            c.save();
            c.translate(64, 62);
            c.scale(1 + d / 32, 1 + d / 42);
            c.translate(-64, -62);
            c.beginPath();
            GLASS[st]();
            c.restore();
          };
        if (light && on) {
          const g = c.createRadialGradient(64, 66, 20, 64, 66, 64);
          g.addColorStop(0, v === 7 ? 'rgba(90,200,200,0.30)' : 'rgba(255,170,100,0.34)');
          g.addColorStop(1, 'rgba(255,150,110,0)');
          c.fillStyle = g;
          c.fillRect(0, 0, 128, 128);
        }
        c.fillStyle = k('#ffffff', '#000');
        shape(4);
        c.fill(); // frame
        c.save();
        shape(0);
        c.clip();
        c.fillStyle = k(on ? '#3a2c50' : fade(16, 108, '#5a6cb4', '#39407f'), on ? lit[v === 7 ? 2 : v === 6 ? 1 : 0] : fade(16, 108, '#0c1030', '#181a44'));
        c.fillRect(0, 0, 128, 128);
        if (v === 0 && !light) {
          c.fillStyle = 'rgba(255,255,255,0.20)';
          c.beginPath();
          c.moveTo(34, 104);
          c.lineTo(82, 10);
          c.lineTo(98, 10);
          c.lineTo(50, 104);
          c.fill();
        }
        if (v === 1) {
          c.fillStyle = k('#8d86c0', '#1b1a40');
          for (let y = 12; y < 74; y += 8) c.fillRect(0, y, 128, 5);
        }
        const ink = '#7c3f58';
        if (v === 3) {
          c.fillStyle = k('#a0607c', '#ff9c92');
          for (const s of [-1, 1]) {
            c.beginPath();
            c.moveTo(64 + s * 60, 0);
            c.lineTo(64 + s * 4, 0);
            c.quadraticCurveTo(64 + s * 10, 62, 64 + s * 26, 118);
            c.lineTo(64 + s * 60, 118);
            c.fill();
          }
        }
        if (v === 4) {
          c.fillStyle = k('#3a2c50', '#4d6a5c');
          for (const [x, a] of [[60, -0.7], [62, -0.2], [66, 0.25], [68, 0.75]]) {
            c.beginPath();
            c.ellipse(x + a * 18, 74, 6, 17, a, 0, 7);
            c.fill();
          }
          c.fillStyle = k('#3a2c50', ink);
          c.fillRect(54, 86, 20, 16);
        }
        if (v === 5) {
          c.fillStyle = k('#3a2c50', '#3b2450');
          c.save();
          c.translate(64, 78);
          ICON.cat(c, 14);
          c.beginPath();
          c.ellipse(0, 26, 15, 20, 0, 0, 7);
          c.fill();
          c.restore();
        }
        if (v === 6) {
          c.fillStyle = k('#3a2c50', ink);
          c.fillRect(63, 0, 2, 40);
          c.beginPath();
          c.moveTo(50, 52);
          c.lineTo(78, 52);
          c.lineTo(69, 36);
          c.lineTo(59, 36);
          c.fill();
          c.fillStyle = k('#3a2c50', '#fff6d8');
          c.fillRect(55, 52, 18, 4);
        }
        c.fillStyle = k('#d8d0ea', '#000'); // glazing bars
        if (st !== WIDE) c.fillRect(62, 0, 4, 128);
        if (st === SASH || st === ARCH) c.fillRect(0, 56, 128, 4);
        if (st === ROUND) c.fillRect(0, 60, 128, 4);
        if (st === WIDE) for (const x of [44, 82]) c.fillRect(x, 0, 4, 128);
        c.restore();
        if (st === FRENCH) {
          c.fillStyle = k('#b7aede', '#000');
          c.fillRect(20, 74, 88, 4);
          for (let x = 22; x < 108; x += 9) c.fillRect(x, 74, 3, 40);
          c.fillRect(18, 112, 92, 8);
        } else if (st !== ROUND) {
          c.fillStyle = k('#ffffff', '#000');
          c.fillRect(st === WIDE ? 2 : 24, st === WIDE ? 95 : 103, st === WIDE ? 124 : 80, 8);
          c.fillStyle = k('#a79fc4', '#000');
          c.fillRect(st === WIDE ? 6 : 28, st === WIDE ? 103 : 111, st === WIDE ? 116 : 72, 4);
        }
      });
  const r = mulberry(8);
  for (let v = 0; v < 8; v++)
    cell(win(OFFICE, v), () => {
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 2; i++) {
          const q = r(),
            on = q < 0.24 + v * 0.05;
          box(10 + i * 60, 9 + j * 62, 48, 44, 5, k('#ffffff', '#000'));
          box(13 + i * 60, 12 + j * 62, 42, 38, 3, k(on ? '#3a2c50' : '#4c5a9e', on ? (q < 0.05 ? '#7fd8d2' : q < 0.2 ? '#ffd98f' : '#f0a868') : '#12143a'));
        }
    });
  for (let v = 0; v < 8; v++)
    cell(win(FAR, v), () => {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const q = r(),
            on = q < 0.16 + v * 0.045;
          box(6 + i * 31, 7 + j * 31, 22, 17, 3, k(on ? '#3a2c50' : '#5562a6', on ? (q < 0.03 ? '#79cfcd' : q < 0.15 ? '#ffd48a' : '#e89a70') : '#141640'));
        }
    });
  // odd wall pieces: two house doors, garage shutter, vent, posters, plain wall
  for (let v = 0; v < 8; v++)
    cell(win(ODD, v), () => {
      if (v < 2) {
        box(30, 14, 68, 114, v ? [34, 34, 0, 0] : 5, k('#ffffff', '#000'));
        box(37, 22, 54, 106, v ? [27, 27, 0, 0] : 3, k(v ? '#9a5f86' : '#4f8c98', '#000'));
        box(44, v ? 34 : 30, 40, 24, v ? [20, 20, 3, 3] : 3, k('#3a2c50', '#ffd58a'));
        box(44, 70, 40, 44, 3, k(v ? '#814b72' : '#3f7480', '#000'));
        box(82, 74, 5, 9, 2, k('#ffe6b0', '#5a3a20'));
      } else if (v === 2) {
        box(8, 18, 112, 110, 4, k('#ffffff', '#000'));
        for (let y = 24; y < 128; y += 11) box(13, y, 102, 9, 2, k('#a8a0cc', '#000'));
      } else if (v === 3) for (let y = 40; y < 88; y += 10) box(38, y, 52, 6, 3, k('#9a92c0', '#000'));
      else if (v < 6) {
        box(26, 24, 76, 92, 3, k(v === 4 ? '#ff9fc4' : '#8fd6d2', '#000'));
        icon(v === 4 ? 'cat' : 'note', 64, 66, 24, k('#fff4e4', '#000'), k('#5a3a6a', '#000'));
      }
    });

  // --- shop fronts: big window on the left, glazed door on the right
  const GOODS = {
    ramen(c1) {
      // counter, stools and a split curtain
      c.fillStyle = k('#3a2c50', c1[2]);
      c.fillRect(24, 168, 340, 14);
      for (let i = 0; i < 6; i++) {
        box(48 + i * 56, 186, 26, 7, 3, k('#3a2c50', '#b04a5c'));
        c.fillRect(59 + i * 56, 192, 4, 26);
      }
      for (const x of [90, 190, 290]) icon('bowl', x, 150, 19, k('#3a2c50', '#fff4e0'));
      for (let i = 0; i < 6; i++) {
        box(26 + i * 57, 40, 53, 56, [0, 0, 5, 5], k('#c84f78', '#e0507f'));
        icon('bowl', 52 + i * 57, 68, 13, k('#ffe6ea', '#ffe6d8'));
      }
    },
    arcade() {
      for (let i = 0; i < 5; i++) {
        const x = 34 + i * 66;
        box(x, 92, 50, 132, 6, k('#3a2c50', ['#a03c88', '#2f7f96', '#6a48a8'][i % 3]));
        box(x + 7, 102, 36, 30, 4, k('#3a2c50', ['#8ff0e4', '#ffd98a', '#ff9fce'][i % 3]));
        box(x + 4, 140, 42, 9, 3, k('#3a2c50', '#f4e4ff'));
        c.fillStyle = k('#3a2c50', '#ffffff');
        c.fillRect(x + 14, 110, 8, 8);
        c.fillRect(x + 28, 118, 6, 6);
      }
      for (let i = 0; i < 9; i++) {
        c.fillStyle = k('#3a2c50', i % 2 ? '#ffd27a' : '#ff8cc6');
        c.beginPath();
        c.arc(44 + i * 38, 58, 7, 0, 7);
        c.fill();
      }
    },
    bakery() {
      for (const y of [104, 156, 208]) {
        box(28, y, 332, 7, 2, k('#3a2c50', '#a8583c'));
        for (let i = 0; i < 7; i++) {
          const x = 50 + i * 46;
          c.fillStyle = k('#3a2c50', ['#e08a46', '#f2b25e', '#c86f44'][(i + y) % 3]);
          c.beginPath();
          if ((i + (y >> 2)) % 3) c.ellipse(x, y - 9, 17, 10, 0, 0, 7);
          else c.arc(x, y - 12, 13, 0, 7);
          c.fill();
        }
      }
    },
    flowers() {
      for (let i = 0; i < 22; i++) {
        const x = 40 + (i % 8) * 43 + (i >> 3) * 12,
          y = 90 + (i >> 3) * 48;
        c.strokeStyle = k('#3a2c50', '#3f8f70');
        c.lineWidth = 5;
        c.beginPath();
        c.moveTo(x, y + 40);
        c.lineTo(x, y);
        c.stroke();
        icon('flower', x, y, 15, k('#3a2c50', ['#ff7db4', '#fff0f4', '#ffb45e', '#c58cf0'][i % 4]));
        box(x - 13, y + 28, 26, 18, 4, k('#3a2c50', '#c0605a'));
      }
    },
    records() {
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 5; i++) {
          const x = 60 + i * 67,
            y = 92 + j * 78;
          box(x - 27, y - 27, 54, 54, 3, k('#3a2c50', ['#e85a94', '#3f9aa6', '#f0b050', '#7a5ac0'][(i + j * 3) % 4]));
          icon('disc', x, y, 19, k('#3a2c50', '#3a2450'));
        }
    },
    tea() {
      for (let i = 0; i < 7; i++) {
        const x = 52 + i * 48;
        icon('cup', x, 128, 24, k('#3a2c50', ['#ff9cc0', '#fff2dc', '#9fe0b8', '#d9a5ff'][i % 4]));
        c.fillStyle = k('#3a2c50', '#4a2c40');
        for (const [a, b] of [[-6, 20], [3, 21], [-1, 14], [8, 15]]) {
          c.beginPath();
          c.arc(x + a, 126 + b - 2, 3, 0, 7);
          c.fill();
        }
      }
      box(24, 154, 340, 12, 2, k('#3a2c50', '#8a5a70'));
      box(24, 166, 340, 60, 0, k('#3a2c50', '#5a9c9c'));
    },
    books() {
      const q = mulberry(3);
      for (const y of [92, 140, 188]) {
        let x = 32;
        while (x < 350) {
          const w = 7 + q() * 8,
            h = 28 + q() * 11;
          box(x, y - h, w, h, 1, k('#3a2c50', ['#d85a78', '#3f8c9c', '#f2c070', '#8060b8', '#f6e6d0'][(q() * 5) | 0]));
          x += w + 1.5;
        }
        box(26, y, 336, 7, 1, k('#3a2c50', '#8a4a40'));
      }
    },
    laundry() {
      for (let j = 0; j < 2; j++)
        for (let i = 0; i < 5; i++) {
          const x = 34 + i * 66,
            y = 62 + j * 82;
          box(x, y, 58, 76, 5, k('#3a2c50', '#e8f6f8'));
          c.fillStyle = k('#3a2c50', '#2f6f8c');
          c.beginPath();
          c.arc(x + 29, y + 44, 21, 0, 7);
          c.fill();
          c.fillStyle = k('#3a2c50', ['#ff9cc4', '#ffd27a', '#9fe8e0'][(i + j) % 3]);
          c.beginPath();
          c.arc(x + 25 + (i % 2) * 8, y + 50, 11, 0, 7);
          c.fill();
          box(x + 8, y + 7, 26, 8, 2, k('#3a2c50', '#5aa8b8'));
        }
    },
  };
  const ROOM = {
    ramen: ['#ffe2a0', '#ffa85c', '#a04a48'],
    arcade: ['#7a4ab8', '#3a2a80'],
    bakery: ['#fff0c0', '#ffc070'],
    flowers: ['#fff0d8', '#ffc4b0'],
    records: ['#ffd8a8', '#e88a80'],
    tea: ['#d4fbf0', '#8fdcd0'],
    books: ['#ffe4a8', '#f0a060'],
    laundry: ['#c4f4f4', '#6cc4d0'],
  };
  for (const [name, n] of Object.entries(SHOPS))
    cell(shopCell(n), () => {
      const c1 = ROOM[name];
      box(14, 26, 484, 232, 6, k('#ffffff', '#000'));
      c.fillStyle = k('#c2badc', '#000');
      c.fillRect(0, 238, 512, 18);
      c.save();
      c.beginPath();
      c.roundRect(24, 38, 340, 188, 6);
      c.clip();
      c.fillStyle = k('#3a2c50', fade(38, 226, c1[0], c1[1]));
      c.fillRect(0, 0, 400, 256);
      GOODS[name](c1);
      c.restore();
      c.fillStyle = k('#f4efff', '#000');
      for (const x of [135, 250]) c.fillRect(x, 38, 5, 188);
      box(384, 38, 102, 218, 6, k('#d8cff0', '#000'));
      box(396, 52, 78, 190, 4, k('#3a2c50', fade(50, 240, c1[0], c1[1])));
      box(464, 140, 6, 26, 3, k('#fff', '#5a3a50'));
      box(410, 92, 50, 26, 6, k('#3a2c50', '#fff6ea'));
      icon('cat', 435, 107, 10, k('#3a2c50', PINK), '#fff6ea');
    });

  // --- name boards
  NAMES.forEach(([name, col, ic], n) =>
    cell(fascia(n), (w, h) => {
      box(0, 0, w, h, 0, k('#6a5cb4', '#000'));
      box(8, 8, w - 16, h - 16, 26, k('#2c2358', '#1d1642'));
      c.strokeStyle = k('#2c2358', col);
      c.globalAlpha = 0.75;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(18, 18, w - 36, h - 36, 19);
      c.stroke();
      c.globalAlpha = 1;
      if (!light) return;
      icon(ic, 72, h / 2, 27, CREAM, '#1d1642');
      neon(name, 112, h / 2 + 5, 74, w - 150, col, 'left');
    }),
  );
  BLADES.forEach(([ic, col], n) =>
    cell(blade(n), (w, h) => {
      box(0, 0, w, h, 0, k('#6a5cb4', '#000'));
      box(8, 8, w - 16, h - 16, 24, k('#2c2358', '#1d1642'));
      if (!light) return;
      c.strokeStyle = col;
      c.globalAlpha = 0.8;
      c.lineWidth = 5;
      c.beginPath();
      c.roundRect(18, 18, w - 36, h - 36, 17);
      c.stroke();
      c.globalAlpha = 1;
      icon(ic, w / 2, 78, 33, CREAM, '#1d1642');
      for (let j = 0; j < 3; j++) icon(['star', 'moon', 'flower'][(n + j) % 3], w / 2, 152 + j * 54, 17, col);
    }),
  );
  // --- billboards
  const ART = [
    (w, h) => {
      c.fillStyle = fade(0, h, '#3a2a86', '#b0528e');
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffeab8';
      c.beginPath();
      c.arc(140, 150, 92, 0, 7);
      c.fill();
      box(108, 78, 66, 150, 14, PINK);
      box(108, 118, 66, 62, 0, CREAM);
      icon('moon', 141, 149, 22, PINK);
      neon('MOON', 360, 112, 92, 240, CREAM);
      neon('SODA', 360, 208, 92, 240, WARM);
    },
    (w, h) => {
      c.fillStyle = fade(0, h, '#ff8fa8', '#ffc27a');
      c.fillRect(0, 0, w, h);
      icon('cat', 256, 150, 104, '#fff6ea', '#5a3058');
      c.strokeStyle = '#f6b24e';
      c.lineWidth = 9;
      for (const x of [-18, 0, 18]) {
        c.beginPath();
        c.moveTo(256 + x, 196);
        c.quadraticCurveTo(256 + x * 1.7, 250, 256 + x, 320);
        c.stroke();
      }
      c.fillStyle = '#c8406a';
      c.beginPath();
      c.ellipse(256, 330, 190, 48, 0, 0, 7);
      c.fill();
      c.font = `700 84px ${SIGN_FONT}`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      c.lineWidth = 16;
      for (const [t, x, y] of [['YUM', 88, 78], ['YUM', 424, 78]]) {
        c.strokeStyle = '#fff6ea';
        c.strokeText(t, x, y);
        c.fillStyle = '#b02a5e';
        c.fillText(t, x, y);
      }
    },
    (w, h) => {
      c.fillStyle = fade(0, h, '#1f2a72', '#5a3a94');
      c.fillRect(0, 0, w, h);
      c.strokeStyle = WARM;
      c.lineWidth = 7;
      c.beginPath();
      c.arc(130, 160, 96, 0, 7);
      c.stroke();
      for (let q = 0; q < 8; q++) {
        const a = (q / 8) * TAU,
          x = 130 + Math.cos(a) * 96,
          y = 160 + Math.sin(a) * 96;
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(130, 160);
        c.lineTo(x, y);
        c.stroke();
        c.fillStyle = q % 2 ? PINK : TEAL;
        c.beginPath();
        c.arc(x, y, 17, 0, 7);
        c.fill();
      }
      neon('NIGHT', 366, 110, 88, 250, PINK);
      neon('FAIR', 366, 206, 88, 250, WARM);
    },
    (w, h) => {
      c.fillStyle = fade(0, h, '#2f8f9c', '#234a86');
      c.fillRect(0, 0, w, h);
      icon('disc', 128, 160, 104, '#241c50');
      icon('cat', 128, 160, 30, PINK, '#fff6ea');
      neon('CAT FM', 366, 116, 80, 250, CREAM);
      neon('88.8', 366, 206, 88, 250, WARM);
    },
  ];
  ART.forEach((fn, n) =>
    cell(board(n), (w, h) => {
      if (light) {
        fn(w, h);
        c.fillStyle = 'rgba(20,12,50,0.14)';
        c.fillRect(0, 0, w, h);
      } else {
        c.fillStyle = '#2c2358';
        c.fillRect(0, 0, w, h);
      }
    }),
  );
  // --- clock face, vending machine, hotel lobby, train side, wall poster
  cell(CLOCK, () => {
    c.fillStyle = k('#5a55a6', '#000');
    c.fillRect(0, 0, 256, 256);
    c.fillStyle = k('#3a2c50', '#ffe6ad');
    c.beginPath();
    c.arc(128, 128, 122, 0, 7);
    c.fill();
    c.strokeStyle = k('#3a2c50', '#c0603c');
    for (let q = 0; q < 12; q++) {
      const a = (q / 12) * TAU;
      c.lineWidth = q % 3 ? 6 : 12;
      c.beginPath();
      c.moveTo(128 + Math.cos(a) * 94, 128 + Math.sin(a) * 94);
      c.lineTo(128 + Math.cos(a) * 110, 128 + Math.sin(a) * 110);
      c.stroke();
    }
  });
  cell(VEND, (w, h) => {
    box(0, 0, w, h, 0, k('#ffffff', '#000'));
    box(12, 14, 104, 150, 6, k('#3a2c50', fade(14, 164, '#dffaf6', '#9fe0dc')));
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 5; i++) box(18 + i * 20, 26 + j * 46, 14, 30, 4, k('#3a2c50', ['#e8568e', '#3f98a8', '#f2a94e', '#8a5ac8'][(i + j) % 4]));
    box(18, 206, 92, 26, 4, k('#6a5cb4', '#000'));
    box(84, 176, 24, 18, 3, k('#3a2c50', WARM));
  });
  cell(LOBBY, (w, h) => {
    for (let q = 0; q < 6; q++) {
      box(8 + q * 85, 14, 72, 150, [30, 30, 0, 0], k('#ffffff', '#000'));
      box(15 + q * 85, 22, 58, 142, [25, 25, 0, 0], k('#3a2c50', fade(20, 160, '#ffe9b4', '#f5a462')));
      c.fillStyle = k('#f4efff', '#000');
      c.fillRect(42 + q * 85, 22, 4, 140);
    }
  });
  cell(TRAIN, (w, h) => {
    c.fillStyle = k('#ffffff', '#000');
    c.fillRect(0, 0, w, h);
    for (let q = 0; q < 6; q++) {
      box(16 + q * 82, 12, 66, 46, 12, k('#3a2c50', fade(10, 60, '#fff0c4', '#ffc67c')));
      if (q % 3 !== 1) {
        c.fillStyle = k('#3a2c50', '#7c3f58');
        c.save();
        c.translate(48 + q * 82, 44);
        (q % 2 ? ICON.cat : ICON.bun)(c, 13);
        c.restore();
      }
    }
  });
  cell(POSTER, (w, h) => {
    c.fillStyle = k('#f0a8c0', '#000');
    c.fillRect(0, 0, w, h);
  });
}

/** Lit material for the atlas plus a collector of quads that share it (few draw calls, any number of windows). */
function facades(B, shared) {
  const map = tex(S / 2, S / 2, (c) => {
    c.save();
    c.scale(0.5, 0.5);
    paintAtlas(c, false);
    c.restore();
  });
  const glow = tex(S, S, (c) => paintAtlas(c, true), false, { text: true });
  const mat = paint({ map, emissiveMap: glow, emissive: '#ffffff', vertexColors: true }, { grain: 0.1, rim: 0 });
  const chunks = new Map(),
    col = new THREE.Color(),
    v = new THREE.Vector3(),
    n = new THREE.Vector3();
  /** quad w x h standing on (x, y, z), facing local +z turned by ry; flip mirrors the picture */
  const add = ([u, t, cw, ch], tint, w, h, x, y, z, ry = 0, out = null) => {
    const E = B.M.elements,
      key = `${Math.floor(E[12] / 2300)}|${Math.floor(E[14] / 2300)}`,
      ca = Math.cos(ry),
      sa = Math.sin(ry);
    let b = out || chunks.get(key);
    if (!b) chunks.set(key, (b = { p: [], n: [], c: [], u: [], i: [] }));
    const o = b.p.length / 3;
    col.set(tint);
    n.set(sa, 0, ca).transformDirection(B.M);
    for (const [i, j] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) {
      v.set(x + ca * i * w, y + j * h, z - sa * i * w).applyMatrix4(B.M);
      b.p.push(v.x, v.y, v.z);
      b.n.push(n.x, n.y, n.z);
      const k = 0.86 + 0.34 * Math.max(0, 1 - v.y / 150);
      b.c.push(col.r * k * 1.03, col.g * k * 0.97, col.b * k); // street light warms the lower floors
      b.u.push((u + 1.5 + (i + 0.5) * (cw - 3)) / S, 1 - (t + 1.5 + (1 - j) * (ch - 3)) / S);
    }
    b.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };
  const geo = (b) => {
    const g = new THREE.BufferGeometry(),
      F = (a, k) => new THREE.Float32BufferAttribute(a, k);
    g.setAttribute('position', F(b.p, 3));
    g.setAttribute('normal', F(b.n, 3));
    g.setAttribute('color', F(b.c, 3));
    g.setAttribute('uv', F(b.u, 2));
    g.setIndex(b.i);
    return g;
  };
  return {
    add,
    geo,
    mat,
    build() {
      const grp = new THREE.Group();
      for (const b of chunks.values()) {
        const m = new THREE.Mesh(geo(b), mat);
        m.receiveShadow = true;
        grp.add(m);
      }
      return grp;
    },
  };
}

// ------------------------------------------------------------------ shapes the kit does not have
const GL = { glow: true },
  SHARP = { b: 0 }; // glowing; plain box edges for small or repeated parts
const rawGeo = (tris) => {
  // flat-shaded triangles, one [a, b, c] each
  const p = [],
    n = [],
    i = [],
    a = new THREE.Vector3(),
    b = new THREE.Vector3();
  for (const t of tris) {
    a.set(...t[1]).sub(b.set(...t[0]));
    const e = new THREE.Vector3(...t[2]).sub(b);
    a.cross(e).normalize();
    for (const q of t) {
      i.push(p.length / 3);
      p.push(...q);
      n.push(a.x, a.y, a.z);
    }
  }
  return { p, n, i, y0: 0, y1: 1 };
};
const quad = (a, b, c, d) => [[a, b, c], [a, c, d]];
/** gable roof: ridge along z, 1 x 1 x 1 */
const PRISM = rawGeo([
  [[-0.5, 0, 0.5], [0.5, 0, 0.5], [0, 1, 0.5]],
  [[0.5, 0, -0.5], [-0.5, 0, -0.5], [0, 1, -0.5]],
  ...quad([0.5, 0, 0.5], [0.5, 0, -0.5], [0, 1, -0.5], [0, 1, 0.5]),
  ...quad([-0.5, 0, -0.5], [-0.5, 0, 0.5], [0, 1, 0.5], [0, 1, -0.5]),
]);
/** sloped block (mansard, tapered crown): top is k times the bottom */
const frustum = (k) => {
  const a = 0.5,
    b = k / 2,
    B0 = [[-a, 0, a], [a, 0, a], [a, 0, -a], [-a, 0, -a]],
    T0 = [[-b, 1, b], [b, 1, b], [b, 1, -b], [-b, 1, -b]];
  return rawGeo([...[0, 1, 2, 3].flatMap((i) => quad(B0[i], B0[(i + 1) % 4], T0[(i + 1) % 4], T0[i])), ...quad(...T0)]);
};
/** round (barrel) roof along z, 1 wide, 1 high, 1 deep, with closed ends */
const BARREL = (() => {
  const p = [],
    n = [],
    i = [],
    K = 12;
  for (let k = 0; k <= K; k++) {
    const a = Math.PI * (k / K),
      c = Math.cos(a) / 2,
      s = Math.sin(a);
    for (const z of [0.5, -0.5]) {
      p.push(c, s, z);
      n.push(c * 2, s, 0);
    }
    if (k < K) {
      const q = k * 2;
      i.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    }
  }
  for (const z of [0.5, -0.5]) {
    const o = p.length / 3;
    for (let k = 0; k <= K; k++) {
      const a = Math.PI * (k / K);
      p.push(Math.cos(a) / 2, Math.sin(a), z);
      n.push(0, 0, z * 2);
      if (k > 1) z > 0 ? i.push(o, o + k - 1, o + k) : i.push(o, o + k, o + k - 1);
    }
  }
  return { p, n, i, y0: 0, y1: 1 };
})();
const MANSARD = frustum(0.8),
  TAPER = frustum(0.45);
const wedges = new Map();
/** striped surface of revolution: awning umbrellas, tent and carousel roofs. profile [[radius, y], ...] bottom to top */
function striped(B, cols, profile, n, x = 0, y = 0, z = 0, o) {
  const key = `${n}|${profile}`;
  if (!wedges.has(key)) {
    const p = [],
      nor = [],
      idx = [],
      K = 3;
    profile.forEach(([rad, h], j) => {
      const a = profile[Math.max(0, j - 1)],
        b = profile[Math.min(profile.length - 1, j + 1)],
        L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      for (let i = 0; i <= K; i++) {
        const t = (i / K) * (TAU / n),
          c = Math.cos(t),
          s = Math.sin(t);
        p.push(c * rad, h, s * rad);
        nor.push((c * (b[1] - a[1])) / L, -(b[0] - a[0]) / L, (s * (b[1] - a[1])) / L);
      }
    });
    for (let j = 0; j < profile.length - 1; j++)
      for (let i = 0; i < K; i++) {
        const a = j * (K + 1) + i,
          b = a + K + 1;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
    wedges.set(key, { p, n: nor, i: idx, y0: profile[0][1], y1: profile[profile.length - 1][1] });
  }
  for (let k = 0; k < n; k++) B._prim(wedges.get(key), cols[k % cols.length], x, y, z, 1, 1, 1, { ry: (k / n) * TAU, ...o });
}
/** straight rod between two points */
function rod(B, col, t, [x0, y0, z0], [x1, y1, z1], o) {
  const dx = x1 - x0,
    dy = y1 - y0,
    dz = z1 - z0,
    f = Math.hypot(dx, dz);
  B.at((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, Math.atan2(dx, dz), 1, () =>
    B.box(col, t, t, Math.hypot(f, dy), 0, -t / 2, 0, { rx: -Math.atan2(dy, f), b: 0, ...o }),
  );
}

// ------------------------------------------------------------------ working tools for one build
const NEAR = 900; // size of the squares in which small things come and go
function tools(ctx, B, scene, anim) {
  const Q = facades(B),
    G = new B.constructor({ chunk: 2300, ao: false }),
    r = mulberry(874545175),
    halos = { p: [], c: [], s: [] },
    pools = { p: [], c: [], u: [], i: [] },
    col = new THREE.Color(),
    v = new THREE.Vector3();
  G.M = B.M;
  B.also = [G];
  G.lo = true; // the glow builder follows the main builder's local frame
  /** What fn draws is small: it is left out when it is far away. */
  const near = new B.constructor({ chunk: NEAR });
  const small = (fn) => {
    const keep = [B, G].map((b) => [b.buckets, b.chunk]);
    for (const b of [B, G]) [b.buckets, b.chunk] = [near.buckets, NEAR];
    fn();
    [B, G].forEach((b, k) => ([b.buckets, b.chunk] = keep[k]));
  };
  /** soft bloom round a lamp */
  const halo = (hex, size, x, y, z, a = 0.5) => {
    v.set(x, y, z).applyMatrix4(B.M);
    col.set(hex).multiplyScalar(a);
    halos.p.push(v.x, v.y, v.z);
    halos.c.push(col.r, col.g, col.b);
    halos.s.push(size);
  };
  /** light lying on the ground: w x d ellipse */
  const pool = (hex, w, d, x = 0, z = 0, a = 0.35, y = 1) => {
    const o = pools.p.length / 3;
    col.set(hex).multiplyScalar(a);
    for (const [i, j] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) {
      v.set(x + (i * w) / 2, y, z + (j * d) / 2).applyMatrix4(B.M);
      pools.p.push(v.x, v.y, v.z);
      pools.c.push(col.r, col.g, col.b);
      pools.u.push(i * 0.5 + 0.5, j * 0.5 + 0.5);
    }
    pools.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
  };

  // footprints: nothing may stand on the road, in the basin or inside another building
  const placed = [];
  const hit = (p, q) => {
    for (const [s, t] of [[p, q], [q, p]])
      for (const [ax, az, H] of [[s.c, -s.s, s.w], [s.s, s.c, s.d]]) {
        const D = Math.abs((t.x - s.x) * ax + (t.z - s.z) * az),
          R = t.w * Math.abs(t.c * ax - t.s * az) + t.d * Math.abs(t.s * ax + t.c * az);
        if (D >= H + R - 1) return false;
      }
    return true;
  };
  const claim = (x, z, ry, w, d, { gap = 60, force = false } = {}) => {
    const b = { x, z, c: Math.cos(ry), s: Math.sin(ry), w: w / 2, d: d / 2 };
    if (!force) {
      const nx = Math.ceil(w / 70),
        nz = Math.ceil(d / 70);
      for (let i = 0; i <= nx; i++)
        for (let j = 0; j <= nz; j++) {
          const lx = (i / nx - 0.5) * w,
            lz = (j / nz - 0.5) * d,
            px = x + b.c * lx + b.s * lz,
            pz = z - b.s * lx + b.c * lz;
          if (ctx.track.routes.length && onRoute(ctx.track, px, pz, 38)) return false; // a shortcut runs here
          if (ctx.dist(px, pz) > 520) continue;
          const near = ctx.near(px, pz);
          if (near.d < ctx.half + (ctx.inZone(near.i, 'glide', 3) ? 140 : gap)) return false;
        }
      for (const [qx, qz, qr] of ctx.reserved) if (hit(b, { x: qx, z: qz, c: 1, s: 0, w: qr * 0.8, d: qr * 0.8 })) return false;
      for (const q of placed) if (hit(b, q)) return false;
    }
    placed.push(b);
    return true;
  };
  /** position beside the road at a fractional sample, looking at the road (local +z) */
  const side = (i, lat) => {
    const a = ctx.frame(Math.floor(i), lat),
      b = ctx.frame(Math.floor(i) + 1, lat),
      k = i - Math.floor(i),
      s = Math.sign(lat);
    return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, ry: Math.atan2(s * Math.sin(a.a), -s * Math.cos(a.a)), a: a.a };
  };
  /** a street wall: buildings shoulder to shoulder along the road from sample i0 to i1, fronts at lateral distance lat */
  const row = (i0, i1, s, lat, make) => {
    let i = i0;
    for (let k = 0; i < i1 && k < 60; k++) {
      const o = make(k);
      let j = i,
        L = 0,
        a = side(i, s * lat);
      const W = o.w + (o.gap ?? 6);
      while (L < W && j < i1 + 14) {
        j += 0.25;
        const b = side(j, s * lat);
        L += Math.hypot(b.x - a.x, b.z - a.z);
        a = b;
      }
      const m = side((i + j) / 2, s * (lat + o.d / 2));
      if (o.build && claim(m.x, m.z, m.ry, o.w, o.d)) B.at(m.x, 0, m.z, m.ry, 1, () => o.build(o));
      i = j;
    }
  };
  const finish = () => {
    scene.add(G.build(), Q.build());
    // small things: each square hides its own beyond 1800
    const cells = new Map(),
      keys = [...near.buckets.keys()];
    near.build().children.slice().forEach((m, k) => {
      const [, i, j] = keys[k].split('|').map(Number),
        key = `${i}|${j}`;
      if (!cells.has(key)) {
        const l = new THREE.LOD();
        l.position.set((i + 0.5) * NEAR, 0, (j + 0.5) * NEAR);
        l.addLevel(new THREE.Group(), 0);
        l.addLevel(new THREE.Group(), 1800);
        cells.set(key, l);
        scene.add(l);
      }
      const l = cells.get(key);
      m.position.copy(l.position).negate();
      l.levels[0].object.add(m);
    });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pools.p, 3));
    pg.setAttribute('color', new THREE.Float32BufferAttribute(pools.c, 3));
    pg.setAttribute('uv', new THREE.Float32BufferAttribute(pools.u, 2));
    pg.setIndex(pools.i);
    const soft = tex(128, 128, (c, w) => {
      const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
      g.addColorStop(0.7, 'rgba(255,255,255,0.14)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    const pm = new THREE.Mesh(
      pg,
      new THREE.MeshBasicMaterial({
        map: soft,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -2,
      }),
    );
    pm.renderOrder = 1;
    scene.add(pm);
    const hg = new THREE.BufferGeometry();
    hg.setAttribute('position', new THREE.Float32BufferAttribute(halos.p, 3));
    hg.setAttribute('color', new THREE.Float32BufferAttribute(halos.c, 3));
    hg.setAttribute('size', new THREE.Float32BufferAttribute(halos.s, 1));
    const hp = new THREE.Points(
      hg,
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { px: { value: 620 } },
        vertexShader:
          'attribute vec3 color; attribute float size; varying vec3 vC; uniform float px; void main(){ vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); mv.xyz *= 1.0 - min(0.5, size * 0.35 / max(1.0, -mv.z)); gl_Position = projectionMatrix * mv; gl_PointSize = min(420.0, size * px / max(1.0, -mv.z)); vC *= smoothstep(30.0, 160.0, -mv.z) * (1.0 - smoothstep(2200.0, 4200.0, -mv.z)); }',
        fragmentShader:
          'varying vec3 vC; void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; float a = max(0.0, 1.0 - d); gl_FragColor = vec4(vC * a * a, 1.0); }',
      }),
    );
    hp.onBeforeRender = (gl) => {
      hp.material.uniforms.px.value = gl.domElement.height * 0.87;
    };
    hp.renderOrder = 5;
    hp.frustumCulled = false;
    scene.add(hp);
  };
  return { ctx, B, G, Q, r, small, halo, pool, claim, side, row, finish, scene, anim, half: ctx.half };
}

// ------------------------------------------------------------------ buildings (local frame: centred, front towards +z)
const pickLit = (r, lit) => {
  if (r() > lit) return r() < 0.7 ? 0 : 1;
  const q = r();
  return q < 0.34 ? 2 : q < 0.6 ? 3 : q < 0.74 ? 4 : q < 0.79 ? 5 : q < 0.93 ? 6 : 7;
};
const shade = (wall) => [mix(wall, '#d98aa8', 0.16), wall];

const tank = (T, x, y, z, s = 1, col = '#a06a86') => {
  const { B } = T;
  for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
    B.cyl(DARK, 1.8 * s, 1.8 * s, 20 * s, x + i * 9 * s, y, z + j * 9 * s, { seg: 5 });
  B.lathe(
    col,
    [[0, 19 * s], [15 * s, 19 * s], [14 * s, 43 * s]],
    x,
    y,
    z,
    { seg: 12 },
  );
  for (const q of [25, 36])
    B.lathe(
      DARK,
      [[15.2 * s, q * s], [15 * s, (q + 2) * s]],
      x,
      y,
      z,
      { seg: 12 },
    );
  B.lathe(
    mix(col, DARK, 0.45),
    [[17 * s, 43 * s], [0, 56 * s]],
    x,
    y,
    z,
    { seg: 12 },
  );
};
const acBox = (T, x, y, z) => {
  const { B } = T;
  B.box('#a59ccc', 17, 12, 13, x, y, z);
  B.cyl('#5a5290', 4.6, 4.6, 1, x, y + 6, z + 6.2, { rx: Math.PI / 2, seg: 10 });
};
const aerial = (T, x, y, z, h = 42) => {
  const { B, G } = T;
  B.cyl(STEEL, 1.5, 0.8, h, x, y, z, { seg: 5 });
  for (const [q, w] of [[0.55, 14], [0.72, 10], [0.86, 6]])
    B.box(STEEL, w, 1.2, 1.2, x, y + h * q, z);
  G.sph(PINK, 2.4, x, y + h + 1, z, 1, 1, 1, GL);
};
const dish = (T, x, y, z, ry) => {
  const { B } = T;
  B.cyl(STEEL, 1.4, 1.4, 12, x, y, z, { seg: 5 });
  B.hemi('#cfc6ec', 9, x, y + 14, z, 1, -0.45, 1, { rx: -0.9, ry });
};
const roofGarden = (T, w, d, y) => {
  const { B, G, r } = T;
  B.box('#7a5f86', w - 16, 5, 13, 0, y, d / 2 - 12);
  for (let k = 0; k < Math.round(w / 24); k++)
    B.puff(
      k % 2 ? ['#2f6472', '#58a59a'] : ['#8a4a86', '#e58ac0'],
      8 + r() * 3,
      -w / 2 + 18 + k * 24,
      y + 10,
      d / 2 - 12,
      1.1,
      0.85,
      0.9,
      k % 2 ? {} : { cell: LEAF.blossom },
    );
  for (const s of [-1, 1]) B.cyl(STEEL, 1.4, 1.2, 38, s * (w / 2 - 8), y, 0, { seg: 5 });
  for (let k = 0; k <= 7; k++) {
    const u = k / 7;
    G.sph(WARM, 2.1, (u - 0.5) * (w - 16), y + 37 - 26 * u * (1 - u), 0, 1, 1, 1, GL);
  }
};
const washing = (T, w, y, z) => {
  const { B, r } = T;
  for (const s of [-1, 1]) B.cyl(STEEL, 1.4, 1.2, 28, (s * w) / 2, y, z, { seg: 5 });
  rod(B, STEEL, 0.9, [-w / 2, y + 26, z], [w / 2, y + 26, z]);
  const C = ['#f0a8c4', '#efe6ff', '#8fcfd0', '#f5d9a8'];
  for (let x = -w / 2 + 10, k = 0; x < w / 2 - 8; x += 14, k++) B.box(C[(k + ((r() * 4) | 0)) % 4], 10, 13 + (k % 3) * 3, 1.2, x, y + 26 - 13 - (k % 3) * 3, z);
};
const sitCat = (B, col, x, y, z, ry = 0, s = 1) => {
  const c = Math.cos(ry),
    n = Math.sin(ry),
    at = (lx, ly, lz) => [x + (c * lx + n * lz) * s, y + ly * s, z + (-n * lx + c * lz) * s];
  B.sph(col, 6 * s, ...at(0, 5.5, 0), 0.85, 1.1, 0.95);
  B.sph(col, 5 * s, ...at(0, 14, 2), 1.1, 0.9, 0.95);
  for (const q of [-1, 1]) B.cone(col, 2 * s, 4.4 * s, ...at(q * 3.1, 17, 2), { seg: 4 });
  B.tor(col, 5 * s, 1.2 * s, ...at(5, 3, -3), { arc: 3.4, rx: Math.PI / 2, seg: 12 });
};

/** Windows on one wall. y0: foot of the first storey. */
function windows(T, wall, style, lit, w, y0, floors, fh, x, z, ry, bay = 27) {
  const n = Math.max(1, Math.round((w - 6) / bay)),
    bw = (w - 6) / n,
    c = Math.cos(ry),
    s = Math.sin(ry);
  for (let f = 0; f < floors; f++)
    for (let k = 0; k < n; k++) {
      const l = (k - (n - 1) / 2) * bw;
      T.Q.add(
        win(style, style < OFFICE ? pickLit(T.r, lit) : Math.min(7, (T.r() * 10 * (0.35 + lit)) | 0)),
        wall,
        bw,
        fh,
        x + c * l,
        y0 + f * fh,
        z - s * l,
        ry,
      );
    }
}
function awning(B, w, y, z, [a, b], out = 25) {
  const n = Math.ceil(w / 19) | 1,
    q = w / n;
  for (let k = 0; k < n; k++) {
    const c = k % 2 ? b : a,
      x = (k - (n - 1) / 2) * q;
    B.box(c, q, 2.2, out, x, y, z + out / 2 - 1, { rx: 0.42, b: 0 });
    B.lathe(c, [[q / 2, 0], [q / 2, 1.8], [0, 1.8]], x, y - out * 0.2 - 1, z + out - 3.4, { rx: Math.PI / 2, seg: 8 });
  }
}
/** Sign sticking out of a front: seen by drivers coming down the street. */
function bladeSign(T, n, x, y, z, w = 26, h = 65) {
  const { B, Q, halo } = T;
  B.box(STEEL, 3, h + 5, w + 5, x, y - 2.5, z + w / 2 + 8);
  for (const q of [0.15, 0.85]) B.box(STEEL, 2, 2, 12, x, y + h * q, z + 3);
  for (const s of [-1, 1]) Q.add(blade(n), '#ffffff', w, h, x + s * 1.9, y, z + w / 2 + 8, (s * Math.PI) / 2);
  halo(BLADES[n][1], h * 1.7, x, y + h / 2, z + w / 2 + 8, 0.16);
}
function signBox(T, n, w, x, y, z) {
  const { B, Q, halo } = T,
    h = w / 4;
  B.box(STEEL, w + 5, h + 5, 6, x, y - 2.5, z + 2.5);
  Q.add(fascia(n), '#ffffff', w, h, x, y, z + 5.9);
  halo(NAMES[n][1], w * 0.95, x, y + h / 2, z + 12, 0.14);
}

/**
 * Town house or shop. o: {w, d, floors, wall, trim, style, lit, shops: [name | 'door' | 'garage'], signs: [index], awn: [c1, c2],
 *   roof: 'flat' | 'gable' | 'step' | 'mansard' | 'barrel', roofCol, top: (T, w, d, y) => roof things, blade: index}
 */
function house(T, o) {
  const { B, Q, G, r, pool } = T,
    { w, d, floors = 2, wall, trim = TRIM.lilac, style = SASH, lit = 0.5, shops = [], roof = 'flat', roofCol = '#4a3f86' } = o;
  const fh = 30,
    isShop = shops.some((s) => s in SHOPS),
    h0 = isShop ? 80 : 42,
    h = h0 + floors * fh + 4,
    zf = d / 2;
  B.box(shade(wall), w, h, d);
  B.box(mix(wall, DARK, 0.45), w + 3, 6, d + 3, 0, 0, 0, SHARP);
  const each = w / Math.max(1, shops.length);
  shops.forEach((s, k) => {
    const x = (k - (shops.length - 1) / 2) * each;
    if (s in SHOPS) {
      const n = SHOPS[s];
      Q.add(shopCell(n), trim, each - 8, 54, x, 0, zf + 0.5);
      T.small(() => awning(B, each - 14, 53, zf, o.awn || ['#e2608f', '#f7e6ee']));
      signBox(T, o.signs ? o.signs[k] : n, Math.min(98, each - 14), x, 57, zf);
      pool(s === 'arcade' ? '#b060e0' : s === 'laundry' || s === 'tea' ? '#5fd0d0' : '#ff9a58', each * 1.2, 130, x, zf + 44, 0.3);
    } else {
      // house door with steps and a porch lamp, or a garage shutter
      Q.add(win(ODD, s === 'garage' ? 2 : r() < 0.5 ? 0 : 1), wall, 36, 38, x, 4, zf + 0.5);
      if (s === 'door') {
        B.box('#8a80bc', 30, 4, 12, x, 0, zf + 5, SHARP);
        B.box('#746ba8', 38, 2, 20, x, 0, zf + 9, SHARP);
        B.box(trim, 32, 3, 9, x, 43, zf + 4, SHARP);
        G.sph(WARM, 2.6, x + 20, 32, zf + 4, 1, 1, 1, GL);
        T.halo(WARM, 60, x + 20, 32, zf + 6, 0.3);
        pool('#ff9a58', 80, 76, x, zf + 28, 0.24);
      } else windows(T, wall, style, lit, each * 0.5, 8, 1, fh, x, zf + 0.4, 0);
    }
  });
  if (!isShop && shops.length === 1) for (const s of [-1, 1]) if (w > 78) windows(T, wall, style, lit, w * 0.28, 9, 1, fh, s * w * 0.34, zf + 0.5, 0); // ground floor either side of the door
  B.box(trim, w + 4, 3.5, d + 4, 0, h0 - 3, 0, SHARP);
  windows(T, wall, style, lit, w, h0, floors, fh, 0, zf + 0.4, 0);
  for (const s of [-1, 1]) {
    windows(T, wall, style, lit * 0.7, d, h0, floors, fh, s * (w / 2 + 0.4), 0, (s * Math.PI) / 2);
    windows(T, wall, style, lit * 0.6, d, h0 - 38, 1, fh, s * (w / 2 + 0.4), 0, (s * Math.PI) / 2);
  }
  windows(T, wall, style, lit * 0.6, w, h0, floors, fh, 0, -zf - 0.4, Math.PI);
  if (o.blade !== undefined) bladeSign(T, o.blade, w / 2 - 12, h0 + 6, zf, 25, Math.min(63, floors * fh + 2));
  // roofs
  if (roof === 'gable' || roof === 'step') {
    const rh = w * 0.62;
    if (roof === 'gable') {
      B._prim(PRISM, [roofCol, mix(roofCol, '#a58ad0', 0.35)], 0, h - 1, 0, w + 10, rh, d + 8);
      B._prim(PRISM, shade(wall), 0, h - 1, 0, w - 4, rh - 8, d + 9);
    } else {
      B._prim(PRISM, roofCol, 0, h - 1, -2, w + 4, rh - 4, d - 4);
      for (let k = 0; k < 4; k++) {
        const sw = w * (1 - k * 0.24),
          y = h + k * rh * 0.25;
        B.box(wall, sw, rh * 0.25 + 0.5, 9, 0, y, zf - 4.4, SHARP);
        B.box(mix(wall, trim, 0.6), sw + 4, 3, 12, 0, y + rh * 0.25 - 1, zf - 4.4, SHARP);
      }
    }
    const z = zf + (roof === 'step' ? 0 : 4.4);
    B.lathe(
      trim,
      [[10, 0], [10, 1.6], [0, 1.6]],
      0,
      h + 13,
      z,
      { rx: Math.PI / 2, seg: 14 },
    );
    G.lathe(
      ['#ffb765', '#ffe0a0'],
      [[7.6, 0], [7.6, 2.2], [0, 2.2]],
      0,
      h + 13,
      z,
      { rx: Math.PI / 2, seg: 14, glow: true },
    );
    B.box(trim, 1.6, 15, 3, 0, h + 5.5, z + 1.4, SHARP);
    B.box(trim, 15, 1.6, 3, 0, h + 12.2, z + 1.4, SHARP); // attic window
    B.box('#8f5f80', 9, 26, 9, w * 0.26, h + rh * 0.3, -d * 0.2);
    B.box(trim, 12, 3, 12, w * 0.26, h + rh * 0.3 + 25, -d * 0.2);
  } else if (roof === 'mansard') {
    B.box(trim, w + 8, 4, d + 8, 0, h - 2, 0);
    B._prim(MANSARD, [roofCol, mix(roofCol, '#a58ad0', 0.35)], 0, h + 2, 0, w + 2, 32, d + 2);
    B.box(trim, w * 0.82, 3, d * 0.82, 0, h + 33, 0);
    const n = Math.max(2, Math.round(w / 40));
    for (let k = 0; k < n; k++) {
      const x = (k - (n - 1) / 2) * (w / n) * 0.86;
      B.box(wall, 22, 23, 14, x, h + 3, zf - 6);
      B._prim(PRISM, trim, x, h + 26, zf - 6, 28, 11, 18);
      Q.add(win(ARCH, pickLit(r, 0.8)), wall, 20, 22, x, h + 3, zf + 1.5);
    }
  } else if (roof === 'barrel') {
    const rh = w * 0.34;
    B._prim(BARREL, [roofCol, mix(roofCol, '#a58ad0', 0.35)], 0, h - 1, 0, w + 8, rh, d + 10);
    B._prim(BARREL, trim, 0, h - 1, 0, w + 2, rh - 5, d + 12);
    B._prim(BARREL, shade(wall), 0, h - 1, 0, w - 8, rh - 10, d + 13);
    for (const s of [-1, 1])
      for (const k of [-1, 0, 1]) Q.add(win(ROUND, pickLit(r, 0.8)), wall, 25, 26, k * w * 0.2, h + 1 + (k ? 0 : 5), s * (zf + 7), s > 0 ? 0 : Math.PI);
  } else {
    B.box(trim, w + 7, 5, d + 7, 0, h - 3, 0, SHARP);
    for (const s of [-1, 1]) {
      B.box(wall, w + 2, 9, 5, 0, h + 1, s * (zf - 1), SHARP);
      B.box(wall, 5, 9, d, s * (w / 2 - 1), h + 1, 0, SHARP);
    }
  }
  if (o.top) o.top(T, w, d, h + (roof === 'mansard' ? 35 : 1));
}
const TOPS = {
  tank: (T, w, d, y) => {
    tank(T, -w * 0.2, y, -d * 0.1, 1);
    acBox(T, w * 0.25, y, 4);
  },
  garden: (T, w, d, y) => roofGarden(T, w, d, y + 2),
  washing: (T, w, d, y) => {
    washing(T, w * 0.7, y, 6);
    acBox(T, -w * 0.3, y, -d * 0.25);
  },
  hut: (T, w, d, y) => {
    const { B, Q } = T;
    B.box(shade('#7a68ac'), 36, 30, 32, -w * 0.18, y, -d * 0.1);
    B.box(TRIM.lilac, 41, 4, 37, -w * 0.18, y + 29, -d * 0.1);
    Q.add(win(SASH, 6), '#7a68ac', 26, 26, -w * 0.18, y + 1, -d * 0.1 + 16.5);
    dish(T, w * 0.25, y, 0, 0.4);
    aerial(T, w * 0.32, y, -d * 0.25, 40);
  },
  cat: (T, w, d, y) => {
    sitCat(T.B, '#f4e4ec', w * 0.18, y + 9, d / 2 - 2, 0.3, 1.2);
    aerial(T, -w * 0.3, y, -d * 0.2, 36);
    acBox(T, -w * 0.1, y, -4);
  },
  board: (n) => (T, w, d, y) => {
    const { B, Q, G } = T,
      bw = Math.min(118, w - 4),
      bh = bw * 0.625;
    for (const s of [-1, 1]) {
      rod(B, STEEL, 3, [s * bw * 0.36, y, d * 0.1], [s * bw * 0.36, y + 18, d * 0.28]);
      rod(B, STEEL, 2.6, [s * bw * 0.36, y, -d * 0.22], [s * bw * 0.36, y + 40, d * 0.24]);
    }
    B.box(STEEL, bw + 7, bh + 7, 5, 0, y + 14.5, d * 0.28);
    Q.add(board(n), '#ffffff', bw, bh, 0, y + 18, d * 0.28 + 2.9);
    for (let k = 0; k < 4; k++) G.sph(WARM, 1.9, (k - 1.5) * bw * 0.27, y + 12, d * 0.28 + 7, 1, 1, 1, GL);
  },
};

/** Tall building: arcaded podium, shaft in tiers with corner piers, and a crown. o.far: cheap version for the skyline. */
function tower(T, o) {
  const { B, G, Q, r } = T,
    {
      w,
      d = w,
      h,
      wall,
      trim = TRIM.lilac,
      style = OFFICE,
      lit = 0.45,
      tiers = [[1, 0.62], [0.78, 0.26], [0.54, 0.12]],
      crown = 'spire',
      far = false,
    } = o;
  B.lo = true;
  let y = 0;
  if (!far) {
    const pw = w * 1.16,
      pd = d * 1.16;
    B.box(shade(wall), pw, 52, pd);
    B.box(trim, pw + 6, 4, pd + 6, 0, 50, 0);
    for (let k = 0; k < 4; k++) {
      const L = k % 2 ? pd : pw,
        D = (k % 2 ? pw : pd) / 2 + 0.5,
        a = (k * Math.PI) / 2;
      Q.add(LOBBY, trim, L - 6, 44, Math.sin(a) * D, 0, Math.cos(a) * D, a);
    }
    y = 52;
  }
  const H = h - y,
    fh = far ? 54 : style === OFFICE ? 40 : 31;
  tiers.forEach(([k, f], n) => {
    const tw = w * k,
      td = d * k,
      fl = Math.max(1, Math.round((H * f) / fh)),
      th = fl * fh + 5;
    B.box(n ? wall : shade(wall), tw, th, td, 0, y, 0, SHARP);
    for (let q = 0; q < 4; q++) {
      const a = (q * Math.PI) / 2,
        L = q % 2 ? td : tw,
        D = (q % 2 ? tw : td) / 2 + (far ? 1.2 : 0.5);
      windows(T, wall, far ? FAR : style, lit, L, y + 3, fl, fh, Math.sin(a) * D, Math.cos(a) * D, a, far ? 54 : style === OFFICE ? 40 : 28);
    }
    if (!far)
      for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
        B.box(trim, 5, th + 6, 5, i * (tw / 2 - 0.5), y, j * (td / 2 - 0.5));
    B.box(trim, tw + (far ? 7 : 5), 4, td + (far ? 7 : 5), 0, y + th - 2, 0);
    y += th;
  });
  const k = tiers[tiers.length - 1][0],
    tw = w * k,
    td = d * k;
  if (crown === 'spire') {
    B._prim(TAPER, [wall, trim], 0, y, 0, tw * 0.9, tw * 0.8, td * 0.9);
    B.cyl(trim, 2.6, 1.2, tw * 0.9, 0, y + tw * 0.7, 0, { seg: 6 });
    G.sph(WARM, 5, 0, y + tw * 1.62, 0, 1, 1, 1, GL);
    T.halo(WARM, 110, 0, y + tw * 1.62, 0, 0.35);
  } else if (crown === 'dome') {
    B.lathe(
      [mix(wall, trim, 0.25), trim],
      [
        [tw * 0.46, 0], [tw * 0.48, tw * 0.14], [tw * 0.42, tw * 0.34], [tw * 0.26, tw * 0.5], [tw * 0.07, tw * 0.58],
        [tw * 0.05, tw * 0.8], [0, tw * 0.86],
      ],
      0,
      y,
      0,
    );
    G.tor(WARM, tw * 0.49, 2.2, 0, y + 5, 0, { rx: Math.PI / 2, glow: true });
  } else if (crown === 'ears') {
    for (const s of [-1, 1]) {
      B._prim(PRISM, wall, s * tw * 0.28, y, 0, tw * 0.4, tw * 0.44, td * 0.5);
      B._prim(PRISM, '#f08cb8', s * tw * 0.28, y + 2, td * 0.02, tw * 0.24, tw * 0.28, td * 0.5);
    }
    for (const s of [-1, 1]) G.sph(WARM, 6, s * tw * 0.2, y - 24, td / 2 + 1, 1, 1.3, 0.3, GL);
  } else if (crown === 'halo') {
    B.cyl(trim, 4, 3, 26, 0, y, 0, { seg: 8 });
    G.tor(PINK, tw * 0.5, 3.4, 0, y + 24, 0, { rx: Math.PI / 2, glow: true });
    T.halo(PINK, 150, 0, y + 24, 0, 0.22);
  } else if (crown === 'garden') {
    for (let q = 0; q < 5; q++)
      B.puff(
        q % 2 ? ['#2f6472', '#58a59a'] : ['#8a4a86', '#e58ac0'],
        tw * 0.17,
        Math.cos(q * 1.257) * tw * 0.3,
        y + 10,
        Math.sin(q * 1.257) * td * 0.3,
        1.1,
        0.9,
        1.1,
        q % 2 ? {} : { cell: LEAF.blossom },
      );
  } else if (crown === 'tank') {
    tank(T, -tw * 0.12, y, 0, Math.min(1.5, tw / 46));
    if (!far) aerial(T, tw * 0.3, y, -td * 0.2, 46);
  } else if (crown === 'slope') B._prim(PRISM, [wall, trim], 0, y, 0, tw, tw * 0.5, td);
  B.lo = false;
}

// ------------------------------------------------------------------ street furniture (local +z faces the road)
const lamp = (T, h = 88) => {
  T.B.lathe(
    STEEL,
    [[7, 0], [6, 4], [3.2, 9], [2.4, h * 0.6], [2, h]],
    0,
    0,
    0,
    { seg: 8 },
  );
  lampArm(T, h);
};
/** The bent arm with the light, for a post of its own or one that also carries a cable. */
const lampArm = (T, h = 88) => {
  const { B, G, halo, pool } = T;
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI,
      b = ((k + 1) / 6) * Math.PI;
    rod(B, STEEL, 2.8, [0, h + 11 * Math.sin(a), 14 - 14 * Math.cos(a)], [0, h + 11 * Math.sin(b), 14 - 14 * Math.cos(b)]);
  }
  B.cone(TRIM.lilac, 9, 8, 0, h - 5, 28, { seg: 12 });
  G.sph('#ffe0a0', 6, 0, h - 5, 28, 1, 0.7, 1, GL);
  halo('#ffcf8a', 150, 0, h - 7, 29, 0.34);
  pool('#ff9a5c', 230, 190, 0, 44, 0.2);
};
const globeLamp = (T, col = WARM) => {
  const { B, G, halo, pool } = T;
  B.lathe(
    STEEL,
    [[6, 0], [5, 4], [2.2, 8], [1.8, 40], [4, 43]],
    0,
    0,
    0,
    { seg: 8 },
  );
  G.sph(['#ffb866', '#fff0c4'], 9.2, 0, 50, 0, 1, 1, 1, GL);
  B.cone(STEEL, 6, 5, 0, 57.5, 0, { seg: 10 });
  halo(col, 110, 0, 49, 0, 0.32);
  pool('#ff9a5c', 170, 170, 0, 0, 0.22);
};
const bench = ({ B }) => {
  for (const z of [-4, 0, 4]) B.box(WOOD, 40, 1.8, 3.2, 0, 11, z);
  for (const y of [16, 21]) B.box(WOOD, 40, 3.4, 1.6, 0, y, -7, { rx: -0.15 });
  for (const s of [-1, 1]) {
    B.box(DARK, 2.4, 11, 12, s * 15, 0, 0);
    B.box(DARK, 2.4, 14, 2, s * 15, 11, -6.5);
  }
};
const planter = ({ B }, s = 1, pink = false) => {
  B.lathe(
    ['#6d62ae', '#9086cc'],
    [[12 * s, 0], [13 * s, 2 * s], [16 * s, 14 * s], [17.5 * s, 15 * s], [17.5 * s, 18 * s], [14 * s, 18 * s]],
    0,
    0,
    0,
    { seg: 14 },
  );
  if (pink) B.puff(['#8a4a86', '#ee92c6'], 15 * s, 0, 27 * s, 0, 1.05, 0.85, 1.05, { cell: LEAF.blossom });
  else B.puff(['#2c5f70', '#5cae9e'], 15 * s, 0, 28 * s, 0, 1, 0.95, 1);
};
const vending = (T, tint) => {
  const { B, Q, pool } = T;
  B.box(tint, 26, 48, 20);
  Q.add(VEND, tint, 23, 46, 0, 1.2, 10.4);
  B.box(TRIM.lilac, 28, 3, 22, 0, 47, 0);
  pool('#5fd0d0', 90, 80, 0, 34, 0.3);
};
const hydrant = ({ B }) => {
  B.lathe(
    '#e2608f',
    [[5, 0], [5, 2], [3.6, 3], [3.6, 12], [5, 13], [4.4, 16], [2, 19], [0, 19.6]],
    0,
    0,
    0,
    { seg: 10 },
  );
  for (const s of [-1, 1]) B.cyl('#f7b8cc', 2, 2, 3, s * 3, 9, 0, { rz: (-s * Math.PI) / 2, seg: 8 });
};
const bollards = ({ B, G }, n) => {
  for (let k = 0; k < n; k++) {
    const x = (k - (n - 1) / 2) * 26;
    B.cyl('#8f86cc', 3.6, 3.2, 17, x, 0, 0, { seg: 9 });
    G.cyl(WARM, 3.3, 3.3, 2.4, x, 13, 0, { seg: 9, glow: true });
  }
};
/** little round delivery van, parked along the road */
const van = ({ B, G, Q, pool }, col, k = 0) => {
  B.box([mix(col, DARK, 0.25), col], 58, 30, 30, 0, 7, 0, { b: 6 });
  B.box([col, mix(col, '#ffffff', 0.25)], 46, 12, 27, -4, 34, 0, { b: 5 });
  for (const s of [-1, 1]) {
    B.box('#2c2358', 34, 9, 1.2, -6, 24, s * 15);
    B.box('#f7e6ee', 58.6, 3, 30.6, 0, 18, 0, { b: 1 });
    for (const x of [-18, 18]) {
      B.cyl('#2c2358', 7, 7, 5, x, 7, s * 15 - (s > 0 ? 3 : 2), { rx: Math.PI / 2, seg: 14 });
      B.cyl('#d9d0f0', 3.4, 3.4, 6, x, 7, s * 15 - (s > 0 ? 3 : 3), { rx: Math.PI / 2, seg: 10 });
    }
  }
  B.box('#2c2358', 1.2, 12, 23, 29, 23, 0);
  for (const s of [-1, 1]) {
    G.sph('#fff0c4', 3.2, 29.4, 14, s * 9, 0.4, 1, 1, GL);
    G.sph('#ff6a7c', 2.4, -29.4, 14, s * 10, 0.4, 1, 1, GL);
  }
  Q.add(blade(k), '#ffffff', 12, 14, -14, 9, 15.6, 0);
  pool('#ffe0a0', 90, 60, 66, 0, 0.25);
};
/** umbrella stall with a glowing counter */
const stall = (T, cols, icon = 0) => {
  const { B, G, Q, halo, pool } = T;
  B.box(['#7d4b74', '#a5688a'], 62, 24, 30);
  B.box(TRIM.blush, 68, 3, 36, 0, 23, 0);
  for (const [x, z] of [[-28, -13], [28, -13], [28, 13], [-28, 13]])
    B.cyl(TRIM.blush, 1.6, 1.6, 36, x, 24, z, { seg: 6 });
  striped(
    B,
    cols,
    [[46, 54], [47, 57], [30, 68], [12, 77], [0, 80]],
    12,
  );
  G.sph(WARM, 4, 0, 82, 0, 1, 1, 1, GL);
  G.box(['#ffb765', '#ffe6ae'], 54, 26, 2, 0, 26, -12, GL);
  for (let k = 0; k < 4; k++) {
    B.lathe(
      ['#c8587c', '#ff9cba', '#f3cfe0', '#8fcfd0'][k],
      [[4, 0], [5, 8], [3, 9]],
      -21 + k * 14,
      26,
      6,
      { seg: 8 },
    );
  }
  Q.add(blade(icon), '#ffffff', 13, 20, 0, 2, 15.6);
  halo(WARM, 130, 0, 42, 6, 0.3);
  pool('#ff9a58', 170, 140, 0, 30, 0.28);
};
/** paper lantern hanging from (x, y, z) */
const paperLantern = (T, col, x, y, z, s = 1) => {
  const { G, halo } = T,
    cap = { seg: 8, glow: true };
  G.cyl('#4a2c56', 3.4 * s, 3 * s, 2 * s, x, y - 3 * s, z, cap);
  G.lathe(
    [mix(col, '#fff0b0', 0.55), mix(col, '#b0284c', 0.4)],
    [[3 * s, -18 * s], [7 * s, -16 * s], [9 * s, -11 * s], [9 * s, -9 * s], [7 * s, -4.5 * s], [3 * s, -2.5 * s]],
    x,
    y,
    z,
    { seg: 10, glow: true },
  );
  G.cyl('#4a2c56', 3 * s, 3.4 * s, 2 * s, x, y - 19.5 * s, z, cap);
  G.cyl(WARM, 0.8 * s, 0.8 * s, 6 * s, x, y - 25 * s, z, { seg: 5, glow: true });
  halo(col, 70 * s, x, y - 10 * s, z, 0.22);
};
/** where the garlands hang: over Noodle Lane and along the fair; the street lamps keep clear of their posts */
const LANE_STRINGS = [350, 378, 419, 436],
  FAIR_STRINGS = [998, 1040, 1080, 1125, 1156];
/** cable with lanterns or bulbs over the road; everything stays above 130. Its posts carry street lamps too. */
function garland(T, i, { cols, n = 7, bulbs = false } = {}) {
  const { B, G, ctx } = T,
    f = ctx.frame(i, 0),
    R = T.half + 64;
  B.at(f.x, 0, f.z, -f.a, 1, () => {
    for (const s of [-1, 1]) {
      B.lathe(
        STEEL,
        [[8, 0], [7, 5], [3.6, 10], [2.8, 188]],
        0,
        0,
        s * R,
        { seg: 8 },
      );
      B.sph(TRIM.blush, 5, 0, 190, s * R);
      B.at(0, 0, s * R, s > 0 ? Math.PI : 0, 1, () => lampArm(T));
    }
    let p = null;
    for (let k = 0; k <= n + 1; k++) {
      const u = k / (n + 1),
        z = (u * 2 - 1) * R,
        y = 186 - 30 * 4 * u * (1 - u),
        q = [0, y, z];
      if (p) rod(G, '#3a2c62', 1.8, p, q, GL);
      p = q;
      if (k && k <= n) bulbs ? G.sph(cols[k % cols.length], 3.6, 0, y - 4, z, 1, 1, 1, GL) : paperLantern(T, cols[k % cols.length], 0, y, z, 1.2);
    }
  });
}
/** round planting bed with a stone edge */
const bed = (B, r) => {
  B.lathe(
    ['#5f57a4', '#a59ce0'],
    [[r + 5, -1], [r + 4, 6], [r, 6.4], [r - 1, 4]],
    0,
    0,
    0,
    { seg: 14 },
  );
  B.lathe(
    '#2f5a6c',
    [[r, 5], [0, 7.5]],
    0,
    0,
    0,
    { seg: 14 },
  );
};
const blossomTree = ({ B, pool }, s = 1, cols = ['#8c4a8c', '#ff9fd0'], wild = false) => {
  if (!wild) bed(B, 27 * s);
  B.lathe(
    '#6a4a72',
    [[13 * s, -2], [8 * s, 8 * s], [6 * s, 30 * s], [8 * s, 56 * s]],
    0,
    0,
    0,
    { seg: 9 },
  );
  for (const [r, x, y, z] of [[38, 0, 78, 0], [27, 30, 64, 8], [25, -29, 68, -6], [22, 4, 104, 2]])
    B.puff(cols, r * s, x * s, y * s, z * s, 1.08, 0.82, 1.08, { cell: LEAF.blossom });
  pool('#d9629f', 150 * s, 150 * s, 0, 0, 0.18);
};
const darkTree = ({ B }, s = 1, wild = false) => {
  if (!wild) bed(B, 26 * s);
  B.lathe(
    '#5a4a78',
    [[12 * s, -2], [7 * s, 8 * s], [6 * s, 40 * s]],
    0,
    0,
    0,
    { seg: 9 },
  );
  for (const [r, x, y, z] of [[36, 0, 72, 0], [24, 27, 58, 6], [22, -26, 62, -6], [22, 3, 100, 2]])
    B.puff(['#25556e', '#4f9f98'], r * s, x * s, y * s, z * s, 1.05, 0.9, 1.05);
};

// ------------------------------------------------------------------ landmarks
/** Moving things that stay in one spot can be skipped when that spot is out of view. */
const inPlace = (mesh, x, y, z, R) => {
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, z), R);
  mesh.frustumCulled = true;
  return mesh;
};
/** The cat clock at the end of Main Street: eyes look about, the tail swings with the seconds. */
function catClock(T, x, z, ry) {
  const { B, G, Q, halo, anim, scene } = T,
    S0 = 0.88,
    fur = '#574f9e',
    furL = '#7d74c8';
  T.claim(x, z, ry, 330, 290, { force: true });
  B.at(x, 0, z, ry, S0, () => {
    B.box(['#4f4794', '#8a80c8'], 340, 12, 300, 0, -10, 0);
    for (const s of [-1, 1]) B.at(s * 140, 2, 118, 0, 1.1, () => globeLamp(T));
    B.box(['#8d6aa8', '#7058a4'], 230, 58, 190);
    B.box(TRIM.blush, 238, 5, 198, 0, 56, 0);
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2,
        D = k % 2 ? 115.5 : 95.5;
      Q.add(LOBBY, TRIM.blush, k % 2 ? 184 : 224, 50, Math.sin(a) * D, 0, Math.cos(a) * D, a);
    }
    T.pool('#ffb878', 380, 200, 0, 170, 0.45);
    B.lathe(
      [fur, furL],
      [[82, 60], [84, 72], [74, 120], [62, 180], [58, 214], [50, 226]],
      0,
      0,
      0,
      { seg: 24 },
    ); // body
    for (const s of [-1, 1]) B.sph(furL, 26, s * 48, 74, 52, 1, 0.8, 1.2); // paws
    Q.add(CLOCK, '#ffffff', 84, 84, 0, 98, 76);
    B.tor(TRIM.blush, 43, 4.5, 0, 140, 76);
    halo(WARM, 210, 0, 140, 90, 0.35);
    G.box('#7c3f58', 5, 34, 2, 0, 139, 78, { rz: 0.5, glow: true });
    G.box('#7c3f58', 5, 25, 2, 0, 139, 78, { rz: -1.0, glow: true });
    G.sph(PINK, 5, 0, 140, 79, 1, 1, 0.5, GL);
    B.sph(furL, 74, 0, 262, 0, 1.18, 0.82, 0.96); // head
    for (const s of [-1, 1]) {
      B.cone(furL, 33, 58, s * 52, 296, 0, { seg: 4, ry: Math.PI / 4, rz: -s * 0.24 });
      B.cone('#f08cb8', 21, 40, s * 52, 300, 9, { seg: 4, ry: Math.PI / 4, rz: -s * 0.24 });
      G.sph('#fff2cf', 19, s * 33, 270, 60, 1, 1.12, 0.5, GL);
      halo(WARM, 110, s * 33, 270, 74, 0.3);
      for (const q of [-1, 0, 1]) rod(B, TRIM.blush, 2, [s * 52, 246 + q * 5, 56], [s * 106, 248 + q * 15, 46]);
      B.tor(DARK, 8, 1.8, s * 8, 246, 72, { arc: Math.PI, rz: Math.PI, seg: 12 });
    }
    B.sph('#f08cb8', 6, 0, 252, 72, 1.3, 0.8, 0.6);
    B.box(PINK, 74, 8, 74, 0, 212, 0, { ry: Math.PI / 4 });
    B.sph('#ffd27a', 9, 0, 212, 56); // collar and bell
  });
  const c = Math.cos(ry),
    n = Math.sin(ry),
    w = (lx, ly, lz) => ({ x: x + (c * lx + n * lz) * S0, y: ly * S0, z: z - (n * lx - c * lz) * S0, ry, s: S0 });
  const eyes = swarm(
    proto((b) => b.sph('#2c2358', 9, 0, 0, 0, 0.8, 1.1, 0.4)),
    [w(-33, 270, 70), w(33, 270, 70)],
    (it, t, o) => {
      const q = Math.sin(t * 1.6) * 8;
      o.x += c * q;
      o.z -= n * q;
    },
  );
  const tail = swarm(
    proto((b) => {
      for (let k = 0; k < 9; k++) b.sph(k > 6 ? '#f08cb8' : furL, 10.5 - k * 0.45, Math.sin(k * 0.42) * 15, -k * 8.4, 0);
    }),
    [w(0, 98, 90)],
    (it, t, o) => {
      o.rz = Math.sin(t * 1.6) * 0.42;
    },
  );
  anim.push(eyes.update, tail.update);
  for (const m of [eyes.mesh, tail.mesh]) scene.add(inPlace(m, x, 170, z, 260));
}

/** Noodle bar with a steaming bowl on the roof. */
function ramenHouse(T, x, z, ry) {
  if (!T.claim(x, z, ry, 190, 130)) return;
  T.B.at(x, 0, z, ry, 1, (B) => {
    house(T, {
      w: 186,
      d: 126,
      floors: 0,
      wall: WALL.rose,
      trim: TRIM.blush,
      style: ROUND,
      lit: 0.9,
      shops: ['ramen', 'ramen'],
      signs: [0, 0],
      awn: ['#e2608f', '#f7e6ee'],
    });
    const y = 86;
    B.cyl(TRIM.blush, 40, 34, 8, 0, y, 0);
    B.lathe(
      ['#c8406e', '#ff7fae'],
      [[30, y + 6], [38, y + 12], [66, y + 34], [80, y + 60], [83, y + 62], [83, y + 66], [76, y + 66]],
      0,
      0,
      0,
      { seg: 30 },
    );
    B.tor('#fff0e4', 81, 2.4, 0, y + 52, 0, { rx: Math.PI / 2, seg: 30 });
    B.cyl(['#c9683c', '#f0a860'], 77, 77, 3, 0, y + 59, 0, { seg: 28 });
    for (let k = 0; k < 7; k++) B.tor('#ffe2a0', 20 + (k % 3) * 9, 3.4, Math.cos(k * 0.9) * 26, y + 62, Math.sin(k * 0.9) * 26, { rx: Math.PI / 2, seg: 16 });
    for (const [px, pz] of [[38, 34], [-46, 26]]) {
      B.sph('#fff6ea', 17, px, y + 63, pz, 1, 0.5, 0.8);
      B.sph('#ffb347', 9, px, y + 69, pz, 1, 0.45, 0.8);
    }
    B.cyl('#fff6ea', 18, 18, 5, 4, y + 60, 44, { rx: 0.25, seg: 12 });
    B.tor(PINK, 8, 2.4, 4, y + 66, 45, { rx: Math.PI / 2 + 0.25, seg: 14 });
    for (let k = 0; k < 6; k++) rod(B, '#ffe2a0', 4, [-34 + k * 8, y + 60, -12 + (k % 2) * 6], [-6 + k * 4, y + 108, -10 + (k % 2) * 5]); // noodles lifted by chopsticks
    for (const q of [-5, 5]) rod(B, '#b0605a', 6, [-22, y + 100, -8 + q], [112, y + 142, -4 + q * 2.4]);
    for (const [px, py, s] of [[-26, 100, 13], [-34, 124, 17], [-20, 150, 13]])
      B.puff(['#b49ad6', '#ecdcf6'], s, px, y + py, -34, 1.1, 0.9, 1, { cell: LEAF.cotton, sway: 2.5 });
    T.halo(WARM, 260, 0, y + 80, 0, 0.25);
  });
}

/** Giant capsule-toy machine outside the arcade. */
function capsuleMachine(T, x, z, ry) {
  if (!T.claim(x, z, ry, 180, 170)) return;
  const { G, Q, scene, r } = T;
  T.B.at(x, 0, z, ry, 0.84, (B) => {
    B.cyl(DARK, 92, 92, 7, 0, 0, 0);
    B.lathe(
      ['#c23a78', '#ff72ae'],
      [[82, 6], [84, 12], [76, 88], [80, 96], [80, 104], [70, 104]],
      0,
      0,
      0,
      { seg: 30 },
    );
    B.tor(TRIM.blush, 79, 4, 0, 100, 0, { rx: Math.PI / 2, seg: 30 });
    B.box(TRIM.blush, 66, 66, 12, 0, 22, 74);
    B.cyl('#ffd27a', 20, 20, 6, 0, 62, 80, { rx: Math.PI / 2 });
    B.box('#e09a4a', 34, 8, 6, 0, 58, 86);
    B.box('#2c2358', 34, 18, 4, 0, 24, 80);
    G.box('#8ff0e4', 40, 3, 2, 0, 44, 81, GL);
    Q.add(fascia(1), '#ffffff', 120, 30, 0, 108, 74);
    B.box(STEEL, 126, 36, 8, 0, 105, 69);
    const C = ['#ff7fb4', '#63dcd6', '#ffd27a', '#b79cf0', '#fff0dc'];
    B.lo = true;
    for (let ring = 0, n = 0; ring < 5; ring++) {
      const y = 122 + ring * 21,
        R = Math.sqrt(Math.max(0, 74 * 74 - (y - 160) ** 2)) - 14,
        m = Math.max(1, Math.floor((TAU * R) / 31));
      for (let k = 0; k < m; k++, n++) {
        const a = (k / m) * TAU + ring * 0.4,
          px = Math.cos(a) * R,
          pz = Math.sin(a) * R,
          q = r() * 3;
        // a coloured half and a white half
        B.lathe(C[n % 5], [[14, 0], [11.5, 8], [5.5, 13], [0, 14]], px, y, pz, { seg: 9, rx: q, rz: q * 0.7 });
        B.lathe('#fff6ee', [[0, -14], [5.5, -13], [11.5, -8], [14, 0]], px, y, pz, { seg: 9, rx: q, rz: q * 0.7 });
      }
    }
    B.lo = false;
    B.cyl(['#ff72ae', '#c23a78'], 42, 34, 14, 0, 230, 0);
    B.sph('#ffd27a', 12, 0, 252, 0);
    T.halo('#ffd0e8', 300, 0, 165, 20, 0.22);
    T.pool('#e07fc8', 380, 300, 0, 110, 0.4);
  });
  const glass = new THREE.Mesh(
    new THREE.SphereGeometry(65.5, 30, 18, 0, TAU, 0, 2.3),
    paint({ color: '#cfe6ff', transparent: true, opacity: 0.2, depthWrite: false }, { grain: 0, rim: 3 }),
  );
  glass.position.set(x, 134.4, z);
  glass.renderOrder = 4;
  scene.add(glass);
}

/** Domed planetarium with a slowly turning ringed planet. */
function planetarium(T, x, z, ry) {
  if (!T.claim(x, z, ry, 300, 240)) return;
  const { G, Q, scene, anim } = T;
  T.B.at(x, 0, z, ry, 1, (B) => {
    B.box(shade(WALL.blue), 296, 60, 170);
    B.box(TRIM.mint, 304, 5, 178, 0, 58, 0);
    for (const s of [-1, 0, 1]) Q.add(LOBBY, TRIM.mint, 94, 46, s * 98, 4, 85.6);
    B.box('#8f86cc', 150, 4, 40, 0, 0, 100);
    B.box('#a59ccc', 130, 8, 24, 0, 0, 96);
    B.lathe(
      ['#3f6f94', '#8fc4d4'],
      [[104, 60], [106, 70], [98, 100], [76, 130], [44, 150], [16, 158], [0, 159]],
      0,
      0,
      0,
      { seg: 30 },
    );
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * TAU;
      for (let j = 0; j < 4; j++) {
        const P = [[107, 68], [100, 100], [78, 130], [46, 150], [16, 159]];
        rod(B, TRIM.mint, 3, [Math.cos(a) * P[j][0], P[j][1], Math.sin(a) * P[j][0]], [Math.cos(a) * P[j + 1][0], P[j + 1][1], Math.sin(a) * P[j + 1][0]]);
      }
    }
    G.tor(WARM, 107, 2.2, 0, 66, 0, { rx: Math.PI / 2, seg: 36, glow: true });
    B.cyl(STEEL, 5, 3, 22, 0, 156, 0);
    T.pool('#ffc48a', 420, 220, 0, 150, 0.4);
    T.halo('#ffb0d4', 220, 0, 204, 0, 0.3);
  });
  const planet = swarm(
    proto((b) => {
      b.sph(['#d8743f', '#ffd98a'], 30, 0, 0, 0);
      b.tor('#ff86ba', 48, 4, 0, 0, 0, { rx: Math.PI / 2, seg: 32 });
      b.tor('#ffe8c0', 29.4, 2, 0, 8, 0, { rx: Math.PI / 2, seg: 24 });
      b.tor('#c8602f', 29, 1.8, 0, -9, 0, { rx: Math.PI / 2, seg: 24 });
    }),
    [{ x, y: 204, z }],
    (it, t, o) => {
      o.ry = t * 0.3;
      o.rx = 0.4;
      o.y = it.y + Math.sin(t * 0.8) * 3;
    },
  );
  anim.push(planet.update);
  scene.add(inPlace(planet.mesh, x, 204, z, 70));
}

function ferrisWheel(T, x, z, yaw, R = 128, hy = 158) {
  const { scene, anim, claim } = T;
  if (!claim(x, z, yaw, R * 2 + 60, 130)) return;
  const W = new T.B.constructor({ chunk: 1e9, ao: false }),
    N = 12;
  for (const dz of [-9, 9]) {
    W.tor('#ff8cc0', R, 3.4, 0, 0, dz, { seg: 44 });
    W.tor(TRIM.lilac, R * 0.62, 2.2, 0, 0, dz, { seg: 32 });
    for (let k = 0; k < N; k++) W.box(TRIM.lilac, 2.4, R, 2.4, 0, 0, dz, { rz: (k / N) * TAU, b: 0 });
  }
  for (let k = 0; k < N * 2; k++) {
    const a = (k / N / 2) * TAU;
    W.sph(k % 2 ? WARM : '#ff9ccb', 3.6, -Math.sin(a) * R, Math.cos(a) * R, 12, 1, 1, 1, GL);
    if (k % 2) W.sph('#fff0c4', 2.6, -Math.sin(a) * R * 0.62, Math.cos(a) * R * 0.62, 12, 1, 1, 1, GL);
  }
  W.cyl('#ffd27a', 16, 16, 30, 0, 0, -15, { rx: Math.PI / 2 });
  W.sph(PINK, 9, 0, 0, 16, 1, 1, 0.5, GL);
  const wheel = new THREE.Group(),
    spin = W.build();
  wheel.add(spin);
  wheel.position.set(x, hy, z);
  wheel.rotation.y = yaw;
  scene.add(wheel);
  T.B.at(x, 0, z, yaw, 1, (B) => {
    B.box(['#5a4f98', '#7a6fc0'], R * 1.5, 10, 100, 0, 0, 0);
    for (const zz of [-26, 26])
      for (const s of [-1, 1]) {
        rod(B, '#8f86d8', 9, [s * 78, 8, zz * 1.5], [0, hy, zz * 0.7]);
        rod(B, '#8f86d8', 5, [s * 42, 84, zz * 1.1], [0, 84, zz * 1.1]);
      }
    B.cyl('#8f86d8', 7, 7, 48, 0, hy, -24, { rx: Math.PI / 2 });
    B.box(shade(WALL.rose), 40, 40, 30, R * 0.62, 10, 34);
    B._prim(PRISM, '#f3cfe0', R * 0.62, 50, 34, 50, 16, 40);
    T.Q.add(win(WIDE, 2), WALL.rose, 34, 32, R * 0.62, 15, 49.4);
    T.pool('#ff9ccb', 460, 300, 0, 40, 0.32);
    T.halo('#ffb0d8', 420, 0, hy, 30, 0.1);
  });
  const cabin = proto((b) => {
    b.box('#ffffff', 1.6, 12, 1.6, 0, -12, 0);
    b.lathe(
      '#ffffff',
      [[6, -36], [12, -34], [14, -28], [14, -24], [12, -24]],
      0,
      0,
      0,
      { seg: 12 },
    );
    for (const s of [-1, 1]) b.box('#fff0e4', 1.6, 14, 1.6, s * 12, -26, 0);
    striped(
      b,
      ['#ffffff', '#f7dfe8'],
      [[15, -13], [16, -12], [8, -6], [0, -4]],
      8,
    );
  });
  const C = ['#ff8cc0', '#ffd27a', '#7fd8d2', '#b9a4f4'],
    cabs = Array.from({ length: N }, (_, k) => ({ x, y: 0, z, ph: (k / N) * TAU, color: C[k % 4], ry: yaw, s: 1.25 }));
  const s = swarm(cabin, cabs, (it, t, o) => {
    const a = it.ph + t * 0.1;
    o.x = x - Math.cos(yaw) * Math.sin(a) * R;
    o.z = z + Math.sin(yaw) * Math.sin(a) * R;
    o.y = hy + Math.cos(a) * R + 6;
    o.rz = Math.sin(t * 1.3 + it.ph) * 0.05;
  });
  spin.userData.moves = true;
  anim.push(s.update, (t) => {
    spin.rotation.z = t * 0.1;
  });
  scene.add(inPlace(s.mesh, x, hy, z, R + 60));
}

/** Night fair: carousel, striped tents, a small roller coaster and stalls. */
function carousel(T, x, z) {
  if (!T.claim(x, z, 0, 170, 170)) return;
  const { G, scene, anim } = T;
  T.B.at(x, 0, z, 0, 1, (B) => {
    B.cyl(['#6a5cb4', '#a59ce0'], 80, 80, 9, 0, 0, 0);
    B.cyl(TRIM.blush, 82, 82, 3, 0, 8, 0);
    B.cyl(['#c8587c', '#f7b8cc'], 22, 20, 72, 0, 10, 0, { seg: 12 });
    striped(
      B,
      ['#ff72ae', '#fff0e6'],
      [[84, 74], [86, 78], [60, 96], [30, 110], [8, 122], [0, 130]],
      16,
    );
    G.tor(WARM, 85, 2.4, 0, 75, 0, { rx: Math.PI / 2, seg: 40, glow: true });
    B.sph('#ffd27a', 7, 0, 134, 0);
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * TAU;
      G.sph(k % 2 ? '#fff0c4' : '#ff9ccb', 3, Math.cos(a) * 85, 70, Math.sin(a) * 85, 1, 1, 1, GL);
    }
    G.cyl(['#ffb765', '#ffe6ae'], 23, 21, 40, 0, 22, 0, { seg: 12, glow: true });
    T.pool('#ffb878', 330, 330, 0, 0, 0.5);
    T.halo(WARM, 260, 0, 52, 0, 0.25);
  });
  const pony = proto((b) => {
    b.cyl('#ffe2a8', 1.4, 1.4, 62, 0, -26, 0, { seg: 6 });
    b.sph('#ffffff', 9, 0, 0, 0, 1.45, 0.85, 0.8);
    b.sph('#ffffff', 6.5, 14, 9, 0);
    for (const s of [-1, 1]) {
      b.cone('#ffffff', 2.4, 6, 14, 14, s * 3.4, { seg: 4 });
      b.cyl('#ffffff', 2, 2, 11, 7, -14, s * 4, { rz: 0.5, seg: 6 });
      b.cyl('#ffffff', 2, 2, 11, -8, -14, s * 4, { rz: -0.5, seg: 6 });
    }
    b.box('#fff0c4', 9, 3, 14, -1, 6, 0);
  });
  const items = Array.from({ length: 9 }, (_, k) => ({ x, y: 36, z, ph: (k / 9) * TAU, color: ['#ffb0cc', '#fff0dc', '#a9d8f0'][k % 3], s: 1 }));
  const s = swarm(pony, items, (it, t, o) => {
    const a = it.ph + t * 0.4;
    o.x = x + Math.cos(a) * 58;
    o.z = z + Math.sin(a) * 58;
    o.ry = -a - Math.PI / 2;
    o.y = 36 + Math.sin(t * 2 + it.ph * 3) * 6;
  });
  anim.push(s.update);
  scene.add(inPlace(s.mesh, x, 40, z, 120));
}
const bigTop = (T, x, z, s, cols, h = 1) => {
  if (!T.claim(x, z, 0, 150 * s, 150 * s)) return;
  T.B.at(x, 0, z, 0.3, s, (B) => {
    striped(
      B,
      cols,
      [[66, 0], [66, 44 * h]],
      14,
    );
    striped(
      B,
      cols,
      [[76, 40 * h], [74, 46 * h], [44, 70 * h], [16, 98 * h], [4, 116 * h]],
      14,
    );
    B.cyl(STEEL, 1.6, 1.4, 26, 0, 114 * h, 0, { seg: 6 });
    B._prim(PRISM, '#ffd27a', 8, 134 * h, 0, 16, 11, 1.4, { rz: -Math.PI / 2 });
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * TAU;
      T.G.sph('#ffe6ae', 2.6, Math.cos(a) * 76, 38 * h, Math.sin(a) * 76, 1, 1, 1, GL);
    }
    T.pool('#ffb878', 260, 260, 0, 0, 0.35);
  });
};

/** Extrude a cross-section [[side, up], ...] along points; used by the monorail beam and the coaster rails. */
function sweep(pts, prof, col, closed = true) {
  const p = [],
    c = [],
    i = [],
    n = pts.length,
    K = prof.length,
    a = new THREE.Color(col[0]),
    b = new THREE.Color(col[1]),
    t = new THREE.Vector3(),
    s = new THREE.Vector3(),
    at = (k) => (closed ? pts[(k + n) % n] : pts[Math.min(n - 1, Math.max(0, k))]);
  for (let k = 0; k <= (closed ? n : n - 1); k++) {
    const q = at(k);
    t.subVectors(at(k + 1), at(k - 1))
      .setY(0)
      .normalize();
    s.set(-t.z, 0, t.x);
    prof.forEach(([l, u], j) => {
      p.push(q.x + s.x * l, q.y + u, q.z + s.z * l);
      const m = u > 0 ? b : a;
      c.push(m.r, m.g, m.b);
    });
  }
  for (let k = 0; k < (closed ? n : n - 1); k++)
    for (let j = 0; j < K; j++) {
      const A = k * K + j,
        B0 = k * K + ((j + 1) % K);
      i.push(A, B0, A + K, B0, B0 + K, A + K);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.setIndex(i);
  g.computeVertexNormals();
  return g;
}
const swept = (scene, geo, mat = paint({ vertexColors: true, side: THREE.DoubleSide })) => {
  const m = new THREE.Mesh(geo, mat);
  m.receiveShadow = true;
  scene.add(m);
};
const follow = (curve, u) => {
  const p = curve.getPointAt(((u % 1) + 1) % 1),
    t = curve.getTangentAt(((u % 1) + 1) % 1);
  return { p, ry: Math.atan2(-t.z, t.x), rz: Math.asin(t.y) };
};

function coaster(T, cx, cz) {
  const { B, scene, anim } = T,
    P = [[-250, 40, -60], [-120, 120, -120], [40, 34, -130], [160, 92, -110], [250, 36, 0], [150, 74, 110], [0, 30, 120], [-150, 66, 110]].map(([x, y, z]) => new THREE.Vector3(cx + x, y, cz + z));
  T.claim(cx, cz, 0, 540, 300, { force: true });
  const curve = new THREE.CatmullRomCurve3(P, true, 'catmullrom', 0.6),
    pts = curve.getSpacedPoints(110).slice(0, -1);
  for (const s of [-9, 9])
    swept(
      scene,
      sweep(
        pts,
        [[s - 2, 0], [s + 2, 0], [s + 2, 4], [s - 2, 4]],
        ['#c23a78', '#ff86ba'],
      ),
    );
  pts.forEach((q, k) => {
    const f = follow(curve, k / pts.length);
    B.at(q.x, 0, q.z, f.ry, 1, () => {
      B.box(TRIM.lilac, 3, 2, 22, 0, q.y - 2, 0);
      if (k % 6 === 0) {
        for (const s of [-1, 1]) rod(B, '#8f86d8', 3.4, [0, 0, s * 17], [0, q.y - 2, s * 6]);
        if (q.y > 60) rod(B, '#8f86d8', 2.4, [0, q.y * 0.45, -12], [0, q.y * 0.45, 12]);
      }
    });
  });
  const car = proto((b) => {
    b.box('#ffffff', 25, 13, 19, 0, 4, 0, { b: 5 });
    b.box('#fff0e4', 22, 3, 21, 0, 9, 0);
    b.sph('#f6c3a0', 4.4, 2, 21, -4);
    b.sph('#e9a982', 4.4, 2, 21, 4);
    b.sph('#5a3a6a', 4.6, 1, 22.6, -4, 1, 0.8, 1);
    b.sph('#f0b060', 4.6, 1, 22.6, 4, 1, 0.8, 1);
  });
  const L = curve.getLength(),
    s = swarm(
      car,
      Array.from({ length: 5 }, (_, k) => ({ x: 0, y: 0, z: 0, k, color: k ? ['#ffd27a', '#7fd8d2'][k % 2] : '#ff8cc0' })),
      (it, t, o) => {
        const f = follow(curve, t * 0.075 - (it.k * 29) / L);
        o.x = f.p.x;
        o.y = f.p.y + 4;
        o.z = f.p.z;
        o.ry = f.ry;
        o.rz = f.rz;
      },
    );
  anim.push(s.update);
  scene.add(inPlace(s.mesh, cx, 70, cz, 340));
}

/** Elevated railway through downtown, over the harbour and across the park. Beam underside stays above 130. */
function monorail(T) {
  const { B, G, Q, ctx, scene, anim } = T,
    Y = 146;
  const P = [
    [1450, 620], [2050, 480], [2700, 640], [3300, 760], [3900, 1080], [4120, 1700], [3700, 2330], [3060, 2640], [2560, 3130], [2060, 3330],
    [1560, 3130], [1240, 2640], [1210, 2050], [1080, 1500], [1120, 950],
  ].map(([x, z]) => new THREE.Vector3(x, Y, z));
  const curve = new THREE.CatmullRomCurve3(P, true),
    pts = curve.getSpacedPoints(300).slice(0, -1),
    L = curve.getLength();
  swept(
    scene,
    sweep(
      pts,
      [[-9, -12], [9, -12], [9, -3], [6, 0], [-6, 0], [-9, -3]],
      ['#6f66b4', '#c3baf0'],
    ),
  );
  const strip = sweep(
    pts,
    [[-9.6, -7], [9.6, -7], [9.6, -5.4], [-9.6, -5.4]],
    [TEAL, TEAL],
  );
  const sm = new THREE.Mesh(strip, glowMat());
  scene.add(sm);
  let last = -9;
  pts.forEach((q, k) => {
    if (k - last < 7 || ctx.near(q.x, q.z).d < T.half + 44) return;
    last = k;
    const f = follow(curve, k / pts.length);
    T.claim(q.x, q.z, f.ry, 34, 60, { force: true });
    B.at(q.x, 0, q.z, f.ry, 1, () => {
      B.lathe(
        ['#5f57a4', '#9c93d8'],
        [[17, 0], [15, 7], [9, 14], [8, 96], [11, 116]],
        0,
        0,
        0,
        { seg: 12 },
      );
      if (q.x < 3480 || q.z > 2480) bed(B, 30); // not where it stands in the bay
      B._prim(TAPER, '#9c93d8', 0, 134, 0, 16, -20, 42);
    });
  });
  pts.forEach((q, k) => {
    if (k % 5 === 0) T.claim(q.x, q.z, follow(curve, k / pts.length).ry, 90, 34, { force: true });
  }); // keep houses out from under the beam
  const n = 5,
    carL = 92,
    half = carL / 2,
    side = { p: [], n: [], c: [], u: [], i: [] };
  for (const s of [-1, 1]) Q.add(TRAIN, '#ffffff', carL - 10, 17, 0, 9, s * 15.6, s > 0 ? 0 : Math.PI, side);
  const body = proto((b) => {
    b.box(['#e8cfe4', '#ffffff'], carL - 4, 34, 30, 0, -4, 0, { b: 6 });
    b.box('#ff72ae', carL - 3.4, 4, 30.8, 0, 2, 0, { b: 1 });
    b.box('#8f86d8', carL - 26, 4, 18, 0, 29, 0);
  });
  const nose = proto((b) => {
    b.lathe(
      ['#e8cfe4', '#ffffff'],
      [[15, 0], [14.6, 10], [11, 20], [5, 26], [0, 27]],
      0,
      0,
      0,
      { seg: 16, sx: 1.05 },
    );
  });
  const items = Array.from({ length: n * 2 }, (_, k) => ({ x: 0, y: 0, z: 0, u: ((k % n) * carL) / L + (k < n ? 0 : 0.5) }));
  const move = (dx) => (it, t, o) => {
    const f = follow(curve, t * 0.021 + it.u + dx / L);
    o.x = f.p.x;
    o.y = Y + 3;
    o.z = f.p.z;
    o.ry = f.ry;
  };
  const cars = swarm(body, items, move(0)),
    sides = swarm(Q.geo(side), items, move(0), { material: Q.mat });
  const ends = swarm(
    nose,
    items.filter((_, k) => k % n === n - 1 || k % n === 0),
    (it, t, o) => {
      const head = Math.round(((it.u % 0.5) * L) / carL) === n - 1,
        f = follow(curve, t * 0.021 + it.u + (head ? half - 3 : 3 - half) / L);
      o.x = f.p.x;
      o.y = Y + 15;
      o.z = f.p.z;
      o.ry = f.ry;
      o.rz = head ? -Math.PI / 2 : Math.PI / 2;
    },
  );
  for (const s of [cars, sides, ends]) {
    anim.push(s.update);
    scene.add(s.mesh);
  }
}

// ------------------------------------------------------------------ ground shapes
/** flat patch from [x, z] corners */
function patch(scene, pts, mat, y) {
  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
  const m = new THREE.Mesh(new THREE.ShapeGeometry(s, 16).rotateX(-Math.PI / 2), mat);
  m.position.y = y;
  m.receiveShadow = true;
  scene.add(m);
  return m;
}
const pavement = () =>
  tex(
    256,
    256,
    (c, w, h) => {
      const r = mulberry(4);
      c.fillStyle = '#4c4584';
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < 4; j++)
        for (let i = 0; i < 4; i++) {
          const o = i % 2 ? 32 : 0,
            v = r();
          for (const dy of [0, -h]) {
            c.fillStyle = mix('#5c5598', '#6a62a8', v);
            c.beginPath();
            c.roundRect(i * 60 + 18, j * 64 + o + dy + 2, 56, 60, 6);
            c.fill();
          }
        }
      c.fillStyle = '#8d84c6';
      c.fillRect(0, 0, 14, h);
      c.fillStyle = '#453e7c';
      c.fillRect(14, 0, 4, h);
      c.fillStyle = '#453e7c';
      c.fillRect(w - 5, 0, 5, h);
    },
    true,
  );

/** Paving that covers any shape: painted once and laid by position on the map. size: world units for one repeat. */
const paving = (size, base, tones, rows, round) => {
  const map = tex(
    512,
    512,
    (c, w, h) => {
      const r = mulberry(rows * 7 + 1),
        q = h / rows;
      c.fillStyle = base;
      c.fillRect(0, 0, w, h);
      for (let j = 0; j < rows; j++)
        for (let i = 0, x = (j % 2) * q * 0.7; i < rows / 1.6; i++) {
          const L = w / (rows / 1.6);
          c.fillStyle = mix(tones[0], tones[1], r());
          for (const dx of [0, -w]) {
            c.beginPath();
            c.roundRect(x + i * L + dx + 2, j * q + 2, L - 4, q - 4, round);
            c.fill();
          }
        }
    },
    true,
  );
  map.repeat.set(1 / size, 1 / size);
  return paint({ map }, { grain: 0.16, rim: 0 });
};
const v3 = ([x, z]) => new THREE.Vector3(x, 0, z);
const ellipse = (x, z, a, b, n = 36) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * a, z + Math.sin((k / n) * TAU) * b]);
/** raised kerb stone along a line of [x, z] points */
const kerb = (B, pts, closed = false, h = 5) => {
  const [x, z] = pts[0],
    col = ['#5f57a4', '#a59ce0'],
    g = sweep(
      pts.map((p) => v3([p[0] - x, p[1] - z])),
      [[-4.5, -1], [-4.5, h], [4.5, h], [4.5, -1]],
      col,
      closed,
    );
  B._prim({ p: g.attributes.position.array, n: g.attributes.normal.array, i: g.index.array, y0: -1, y1: h }, col, x, 0, z, 1, 1, 1);
};
/** footpath w wide that winds through a few points */
const footpath = (scene, pts, w, mat, y) => {
  const line = new THREE.CatmullRomCurve3(pts.map((p) => v3(p)), false, 'centripetal').getSpacedPoints(pts.length * 7),
    edge = (s) =>
      line.map((p, k) => {
        const a = line[Math.max(0, k - 1)],
          b = line[Math.min(line.length - 1, k + 1)],
          L = Math.hypot(b.x - a.x, b.z - a.z);
        return [p.x - ((b.z - a.z) / L) * s * (w / 2), p.z + ((b.x - a.x) / L) * s * (w / 2)];
      });
  patch(scene, [...edge(1), ...edge(-1).reverse()], mat, y);
};
/** low fence through [x, z] points */
const fence = ({ B, G }, pts) => {
  const col = '#f3cfe2';
  pts.forEach(([x, z], k) => {
    B.at(x, 0, z, 0, 1, () => {
      B.box(col, 4, 21, 4, 0, 0, 0, SHARP);
      G.sph('#ffe6ae', 2.6, 0, 23, 0, 1, 1, 1, GL);
    });
    const q = pts[k + 1];
    if (!q) return;
    for (const y of [9, 17]) rod(B, col, 2, [x, y, z], [q[0], y, q[1]]);
  });
};
/** poles with a string of bulbs from each one to the next */
const bulbLine = ({ B, G, pool }, pts, cols) => {
  pts.forEach(([x, z], k) => {
    B.at(x, 0, z, 0, 1, () => {
      B.lathe(
        STEEL,
        [[6, 0], [5, 4], [2.4, 8], [2, 92]],
        0,
        0,
        0,
        { seg: 7 },
      );
      B.sph(TRIM.blush, 3.6, 0, 93, 0);
      pool('#ff9a5c', 190, 190, 0, 0, 0.24, 2);
    });
    if (!k) return;
    const [a, b] = pts[k - 1],
      n = Math.max(4, Math.round(Math.hypot(x - a, z - b) / 26));
    let p = null;
    for (let j = 0; j <= n; j++) {
      const u = j / n,
        q = [a + (x - a) * u, 91 - 17 * 4 * u * (1 - u), b + (z - b) * u];
      if (p) rod(G, '#3a2c62', 1.4, p, q, GL);
      if (j && j < n) G.sph(cols[j % cols.length], 3.2, q[0], q[1] - 3.6, q[2], 1, 1, 1, GL);
      p = q;
    }
  });
};

/** All the ground behind the kerbs: cobbled yards along the whole lap, the pavements and their edging, the plaza by the planetarium. */
function ground(T) {
  const { ctx, B, scene, side, half } = T,
    N = ctx.N;
  const show = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.receiveShadow = true;
    scene.add(m);
  };
  const setts = paving(150, '#322b66', ['#3f3779', '#4a4189'], 11, 9),
    slab = paint({ map: pavement() }, { grain: 0.12, rim: 0 });
  const RIGHT = [[0, 86], [166, 604], [772, N]],
    LEFT = [[0, 86], [166, N]];
  for (const [s, ranges] of [[1, RIGHT], [-1, LEFT]]) {
    const prof = (a, b, y) => [{ l: half + a, y, u: 0 }, { l: half + b, y, u: 1 }].map((q) => ({ ...q, l: q.l * s })).sort((p, q) => p.l - q.l);
    show(ribbonGeo(ctx, ranges, prof(16, 118, 0.5), { vLen: 110 }), slab);
    const yard = ribbonGeo(ctx, ranges, prof(112, 330, 0.3)),
      P = yard.attributes.position;
    for (let k = 0; k < P.count; k++) yard.attributes.uv.setXY(k, P.getX(k), -P.getZ(k));
    show(yard, setts);
    for (const [from, to] of ranges)
      for (let i = from; i < to; i += 60) {
        const end = Math.min(to, i + 60),
          line = [];
        for (let j = i; j <= end; j = j < end ? Math.min(end, j + 3) : end + 1) {
          const f = ctx.frame(j, s * (half + 118));
          line.push([f.x, f.z]);
        }
        kerb(B, line, false, 3.6);
      }
  }

  // the pavement on the park side ends in a rounded corner, and a kerb runs from it along the lawn
  const flags = paving(130, '#453e7c', ['#5c5598', '#6a62a8'], 5, 8),
    turn = (i0, dir) =>
      Array.from({ length: 9 }, (_, k) => {
        const a = (k / 8) * (Math.PI / 2),
          p = side(i0 + dir * 7 * Math.sin(a), half + 19 + 99 * Math.cos(a));
        return [p.x, p.z];
      });
  const start = turn(604, 1),
    end = turn(772, -1),
    along = [];
  for (let i = 613; i <= 763; i += 3) {
    const p = side(i, half + 19);
    along.push([p.x, p.z]);
  }
  for (const [i, arc] of [[604, start], [772, end]]) {
    const p = side(i, half + 16);
    patch(scene, [...arc, [p.x, p.z]], flags, 0.55);
  }
  kerb(B, [...start, ...along, ...end.reverse()], false, 4);

  // plaza round the planetarium: pale slabs with a kerb, open towards the street
  const edge = [],
    back = [];
  for (let i = 592; i <= 712; i += 4) {
    const f = ctx.frame(i, -(half + 121)),
      d = 330 + 330 * Math.min(1, Math.max(0, (i - 604) / 16)) * Math.min(1, (712 - i) / 24),
      q = ctx.frame(i, -(half + d));
    edge.push([f.x, f.z]);
    if (i % 8 === 0) back.push([q.x, q.z]);
  }
  patch(scene, [...edge, ...back.slice().reverse()], paving(210, '#4b437f', ['#5a5296', '#665da4'], 6, 5), 0.4);
  kerb(B, back);
}

/** The night fair: paved ground inside its own kerb, lit paths from ride to ride, visitors, and a second field round the big wheel. */
function fairGround(T) {
  const { ctx, B, G, Q, scene, anim, side, claim, half, pool, halo } = T;
  const field = paving(170, '#4a3672', ['#5a4584', '#644c8e'], 9, 14),
    walk = paving(120, '#8a6a9c', ['#a27fae', '#b18cb8'], 6, 9),
    base = paving(120, '#6b5794', ['#7f6aa8', '#8d77b4'], 7, 12);
  const back = [[-560, 560], [-330, 600], [-60, 690], [230, 760], [420, 960], [470, 1250], [420, 1560], [300, 1800]],
    front = [];
  for (let i = 985; i <= 1168; i += 4) {
    const f = side(i, half + 116);
    front.push([f.x, f.z]);
  }
  const outer = new THREE.CatmullRomCurve3([front[front.length - 1], ...back, front[0]].map((p) => v3(p)), false, 'centripetal').getPoints(54).map((p) => [p.x, p.z]);
  patch(scene, [...front, ...outer.slice(1, -1)], field, 0.4);
  kerb(B, outer);
  const posts = [];
  for (const p of outer) if (ctx.near(...p).d > half + 150 && (!posts.length || Math.hypot(p[0] - posts[posts.length - 1][0], p[1] - posts[posts.length - 1][1]) > 40)) posts.push(p);
  T.small(() => fence(T, posts));
  // field round the big wheel, behind the entrance arch
  const gate = [];
  for (let i = 990; i <= 1054; i += 4) {
    const f = side(i, -(half + 116));
    gate.push([f.x, f.z]);
  }
  const rim = new THREE.CatmullRomCurve3([gate[gate.length - 1], [-1130, 1880], [-1400, 1840], [-1620, 1980], [-1660, 2330], [-1480, 2620], [-1060, 2720], [-560, 2650], gate[0]].map((p) => v3(p)), false, 'centripetal').getPoints(44).map((p) => [p.x, p.z]);
  patch(scene, [...gate, ...rim.slice(1, -1)], field, 0.4);
  kerb(B, rim);
  footpath(scene, [[-870, 2080], [-960, 2130], [-1080, 2110], [-1200, 2085]], 84, walk, 0.6);
  footpath(scene, [[-960, 2130], [-980, 2270], [-1080, 2380]], 64, walk, 0.6);

  // round paved floors with a fence, open where the path arrives
  const floor = (x, z, a, b, gap) => {
    const rail = ellipse(x, z, a, b, Math.round((a + b) / 13)),
      n = rail.length,
      k0 = Math.round((gap / TAU) * n);
    patch(scene, ellipse(x, z, a, b), base, 0.7);
    kerb(B, ellipse(x, z, a, b), true, 4);
    T.small(() => fence(T, Array.from({ length: n - 2 }, (_, k) => rail[(k0 + 2 + k) % n])));
  };
  floor(-420, 1000, 318, 196, 1.0);
  floor(-330, 1500, 132, 132, 4.2);
  floor(-1290, 2070, 90, 150, 0);
  for (const [x, z, q] of [[40, 1560, 126], [300, 1420, 100], [150, 860, 100], [-1180, 2420, 112], [-800, 2480, 88]]) {
    patch(scene, ellipse(x, z, q, q, 28), base, 0.7);
    kerb(B, ellipse(x, z, q, q, 28), true, 4);
  }
  coaster(T, -420, 1000);
  carousel(T, -330, 1500);
  bigTop(T, 40, 1560, 1.25, ['#ff72ae', '#fff0e6']);
  bigTop(T, 300, 1420, 0.9, ['#5fb8b8', '#fff0e6'], 0.85);
  bigTop(T, 150, 860, 0.9, ['#9a7ae0', '#fff0e6'], 1.1);
  slideTower(T, 190, 1130);

  // paths from the street and between the rides
  const paths = [
    [[-455, 1740], [-500, 1610], [-500, 1440], [-400, 1310], [-190, 1270], [20, 1290], [190, 1260]],
    [[-850, 1235], [-690, 1265], [-540, 1290], [-400, 1310]],
    [[-190, 1270], [-40, 1160], [-20, 1000], [-30, 840], [-160, 740], [-380, 740], [-620, 780], [-860, 830]],
    [[-190, 1270], [-140, 1400], [-130, 1560], [-60, 1700], [-20, 1790]],
  ];
  paths.forEach((p, k) => footpath(scene, p, 74 - k * 4, walk, 0.55 + k * 0.03));
  const bulbs = [WARM, '#ff9ccb', '#fff0c4', '#9fe8e0'];
  const strings = [
    [[-405, 1700], [-560, 1560], [-430, 1420], [-450, 1260], [-250, 1330], [-120, 1215], [70, 1345], [130, 1215]],
    [[-800, 1290], [-650, 1220], [-540, 1345]],
    [[-90, 1060], [30, 960], [-90, 840], [-60, 700], [-240, 790], [-420, 700], [-560, 820], [-760, 750]],
    [[-200, 1480], [-80, 1620], [-120, 1740]],
    [[-905, 2170], [-1000, 2050], [-1070, 2180], [-1170, 2010]],
  ];
  T.small(() => strings.forEach((p) => bulbLine(T, p, bulbs)));

  // ticket booth where the path comes in from the street, food stalls along the way
  claim(-585, 1385, 0, 70, 70, { force: true });
  B.at(-585, 0, 1385, -0.5, 1.25, () => {
    striped(
      B,
      ['#d8507f', '#f7e6ee'],
      [[23, 0], [23, 28], [27, 29], [27, 32], [18, 32]],
      12,
    );
    G.cyl(['#ffc27a', '#ffe9b4'], 17, 17, 22, 0, 32, 0, { seg: 12, glow: true });
    for (let k = 0; k < 6; k++) B.cyl('#f7e6ee', 1.8, 1.8, 24, Math.cos(k * 1.047) * 23, 31, Math.sin(k * 1.047) * 23, { seg: 6 });
    striped(
      B,
      ['#d8507f', '#f7e6ee'],
      [[33, 54], [32, 58], [16, 74], [0, 92]],
      12,
    );
    Q.add(board(2), '#ffffff', 42, 26, 0, 55, 32);
    pool('#ffb878', 200, 200, 0, 0, 0.4);
    halo(WARM, 110, 0, 42, 0, 0.3);
  });
  for (const [x, z, ry, cols, n] of [
    [-300, 1210, 0.2, ['#e8a856', '#fff2e0'], 6], [75, 1000, -1.5, ['#4f9fa8', '#eef6f4'], 3], [-250, 640, 0.1, ['#e2608f', '#f7e6ee'], 2],
    [-215, 1640, -1.4, ['#8a6fd0', '#f1eafc'], 5], [-950, 2010, 2.4, ['#e2608f', '#f7e6ee'], 6],
  ])
    if (claim(x, z, ry, 90, 90)) T.small(() => B.at(x, 0, z, ry, 1, () => stall(T, cols, n)));
  for (const [x, z] of [[-555, 1450], [-250, 1250], [40, 1240], [-75, 930], [-330, 695], [-95, 1500], [-925, 2240]])
    B.at(x, 0, z, 0, 1, () => {
      B.lathe(
        ['#3f7f92', '#7fd0cc'],
        [[7, 0], [8.5, 2], [9, 20], [10, 21], [8, 23], [0, 27]],
        0,
        0,
        0,
        { seg: 10 },
      );
    });

  // visitors in twos and threes along the paths
  const r = mulberry(61),
    guests = [];
  const walks = [...paths, [[-920, 2110], [-1010, 2130], [-1120, 2100]]].map((p) => new THREE.CatmullRomCurve3(p.map((q) => v3(q)), false, 'centripetal'));
  for (let k = 0; k < 30; k++) {
    const c = walks[k % walks.length],
      u = 0.04 + 0.92 * r(),
      p = c.getPointAt(u),
      n = 1 + Math.floor(r() * 3),
      turn = r() * TAU;
    for (let q = 0; q < n; q++) {
      const a = turn + (q / n) * TAU;
      guests.push({ x: p.x + Math.cos(a) * 17 + (r() - 0.5) * 34, y: 0.6, z: p.z + Math.sin(a) * 17 + (r() - 0.5) * 34, ry: Math.PI - a, ph: r() * 6, s: 1.05 + r() * 0.35, kind: guests.length % 3 });
    }
  }
  [['#f2d6c4', '#e8588e', 'bunny'], ['#b9a6e0', '#e8a856', 'cat'], ['#d9a07e', '#4f9fa8', 'bear']].forEach(([fur, coat, ears], kind) => {
    const s = swarm(
      proto((b) => visitor(b, fur, coat, ears)),
      guests.filter((g) => g.kind === kind),
      (it, t, o) => {
        o.y = it.y + Math.max(0, Math.sin(t * 4 + it.ph)) * 2.4;
        o.rz = Math.sin(t * 2 + it.ph) * 0.05;
      },
    );
    anim.push(s.update);
    // too small to see from across the city
    const l = new THREE.LOD();
    l.position.set(-300, 0, 1300);
    s.mesh.position.copy(l.position).negate();
    l.addLevel(s.mesh, 0);
    l.addLevel(new THREE.Group(), 1900);
    scene.add(l);
  });
}
/** Small animal in a coat, facing +x, about 34 tall. */
function visitor(b, fur, coat, ears) {
  b.lathe(
    [mix(coat, DARK, 0.25), coat],
    [[7, 0], [8, 3], [6.6, 13], [3.4, 18]],
    0,
    0,
    0,
    { seg: 9 },
  );
  b.sph(fur, 7.8, 0, 24, 0, 0.95, 0.9, 1);
  b.lo = true;
  b.sph('#fff4ea', 3.4, 5.6, 22, 0, 0.7, 0.7, 1);
  b.sph('#3a2450', 1.2, 8.4, 23, 0);
  for (const s of [-1, 1]) {
    b.sph('#3a2450', 1.1, 6.6, 26, s * 3.2);
    b.sph(coat, 2.8, 1.5, 12, s * 7.4, 1, 1.7, 1);
    if (ears === 'cat') b.cone(fur, 3, 6.5, 0, 28.5, s * 4.6, { seg: 5 });
    else if (ears === 'bunny') b.sph(fur, 2.6, 0, 35, s * 3.2, 0.7, 2.4, 1);
    else b.sph(fur, 2.9, 0, 30, s * 5.6, 0.7, 1, 1);
  }
}
/** Lighthouse-shaped slide: a striped tower with a chute winding down round it. */
function slideTower(T, x, z) {
  if (!T.claim(x, z, 0, 150, 150)) return;
  const { G, pool, halo, scene } = T;
  T.B.at(x, 0, z, 0, 1, (B) => {
    for (let k = 0; k < 6; k++)
      B.lathe(
        k % 2 ? '#fff0e6' : '#ff72ae',
        [[38 - k * 3, k * 26], [35 - k * 3, k * 26 + 26]],
        0,
        0,
        0,
        { seg: 16 },
      );
    B.cyl(TRIM.lilac, 27, 27, 4, 0, 156, 0);
    for (let k = 0; k < 6; k++) B.cyl('#fff0e6', 1.8, 1.8, 26, Math.cos(k * 1.047) * 21, 160, Math.sin(k * 1.047) * 21, { seg: 5 });
    G.cyl(['#ffc27a', '#ffe9b4'], 13, 13, 22, 0, 160, 0, { seg: 10, glow: true });
    striped(
      B,
      ['#8a6fd0', '#fff0e6'],
      [[31, 184], [30, 188], [14, 206], [0, 230]],
      10,
    );
    G.sph(WARM, 5, 0, 232, 0, 1, 1, 1, GL);
    halo(WARM, 170, 0, 170, 0, 0.35);
    pool('#ffb878', 300, 300, 0, 0, 0.4);
  });
  const chute = Array.from({ length: 74 }, (_, k) => {
    const u = k / 73,
      a = u * TAU * 2.6,
      d = 46 + u * 26;
    return new THREE.Vector3(x + Math.cos(a) * d, 150 * (1 - u) + 5, z + Math.sin(a) * d);
  });
  swept(
    scene,
    sweep(
      chute,
      [[-11, 0], [11, 0], [11, 9], [9, 9], [8, 2.5], [-8, 2.5], [-9, 9], [-11, 9]],
      ['#c23a78', '#ffd27a'],
      false,
    ),
  );
  chute.forEach((q, k) => {
    if (k % 9 === 0 && q.y > 14) T.B.cyl('#8f86d8', 2, 1.8, q.y, q.x, 0, q.z, { seg: 6 });
  });
  patch(scene, ellipse(x, z, 104, 104, 28), paving(120, '#6b5794', ['#7f6aa8', '#8d77b4'], 7, 12), 0.5);
}

/** The working side of the harbour, behind the pavement: painted bays, crates, pallets and containers. */
function harbourYard(T) {
  const { B, side, half, claim, pool, r } = T;
  const put = (i, l, turn, w, d, fn) => {
    const p = side(i, half + l);
    if (claim(p.x, p.z, p.ry + turn, w, d, { gap: 20 })) B.at(p.x, 0, p.z, p.ry + turn, 1, fn);
  };
  const pallet = (x, y, z) => {
    for (const q of [-12, 0, 12]) B.box('#7c5478', 34, 2.4, 6, x, y + 2.6, z + q, SHARP);
    for (const q of [-13, 0, 13]) B.box('#64426a', 4, 2.6, 30, x + q, y, z, SHARP);
  };
  const crates = () => {
    pallet(0, 0, 0);
    pallet(44, 0, 6);
    pallet(44, 5, 6);
    pallet(44, 10, 6);
    for (const [x, y, z, q] of [[-8, 5, -6, 17], [9, 5, 5, 15], [-3, 22, -2, 14]]) {
      B.box(['#8a5f84', '#b98aa0'], q, q, q, x, y, z);
      B.box('#6f4a70', q + 1, 2, q + 1, x, y + q * 0.45, z, SHARP);
    }
  };
  const container = (col) => {
    B.box([mix(col, DARK, 0.35), col], 118, 44, 46, 0, 2, 0, { b: 2 });
    for (let k = -6; k <= 6; k++) for (const s of [-1, 1]) B.box(mix(col, '#ffffff', 0.12), 3.4, 36, 1.6, k * 8.6, 6, s * 23.4, SHARP);
    for (const s of [-1, 1]) for (const z of [-14, 14]) B.box(TRIM.lilac, 1.4, 36, 2, s * 59.6, 6, z, SHARP);
  };
  // two marked bays, each with a parked van
  put(244, 285, 0, 176, 110, () => {
    for (const x of [-80, 0, 80]) B.box('#d9cdf4', 3, 0.7, 96, x, 0.3, 0, SHARP);
    B.box('#d9cdf4', 163, 0.7, 3, 0, 0.3, -47, SHARP);
    B.at(-40, 0, -4, Math.PI / 2, 1, () => van(T, '#4f9fa8', 7));
    B.at(40, 0, -2, Math.PI / 2, 1, () => van(T, '#e8a856', 2));
    pool('#ff9a5c', 260, 150, 0, 0, 0.16);
  });
  put(275, 212, 0, 124, 54, () => {
    container('#4f97a4');
    B.at(8, 46, 0, 0.06, 1, () => container('#c8587c'));
  });
  put(274, 290, 0, 124, 54, () => container('#8a6fd0'));
  put(254, 172, 0, 110, 60, crates);
  put(289, 280, 0, 110, 60, crates);
  for (const [i, l] of [[232, 150], [256, 262], [264, 180], [236, 215]]) put(i, l, 0, 20, 20, () => globeLamp(T));
  // yards behind the arcade corner: planting, benches and lamps between the back doors
  for (const [i, l, q] of [[500, 285, 0.95], [528, 300, 1.05], [552, 290, 0.9], [566, 220, 1], [577, 175, 0.85], [585, 250, 1.1], [594, 180, 0.8]]) {
    const p = side(i, -(half + l));
    if (claim(p.x, p.z, 0, 76 * q, 76 * q, { gap: 20 })) B.at(p.x, 0, p.z, i, 1, () => (r() < 0.6 ? darkTree : blossomTree)(T, q));
  }
  for (const [i, l] of [[562, 165], [572, 260], [589, 200], [520, 250]]) {
    const p = side(i, -(half + l));
    if (claim(p.x, p.z, p.ry, 100, 30, { gap: 20 }))
      B.at(p.x, 0, p.z, p.ry, 1, () => {
        globeLamp(T);
        B.at(-46, 0, 0, 0, 1, () => bench(T));
      });
  }
}

/** Plaza outside the bend by the planetarium: a hedge along the street, trees, lamps, and a quiet second street behind it. */
function plaza(T, H) {
  const { B, side, half, claim, row } = T;
  const at = (i, l, w, fn, turn = 0) => {
    const p = side(i, -(half + l));
    if (claim(p.x, p.z, p.ry, w, w, { gap: 20 })) B.at(p.x, 0, p.z, p.ry + turn, 1, fn);
  };
  const steps = (i) => i > 634 && i < 646; // way in to the planetarium
  for (let i = 611; i < 656; i += 3.2) {
    if (steps(i)) continue;
    const p = side(i, -(half + 142)),
      q = side(i + 3.2, -(half + 142)),
      L = Math.hypot(q.x - p.x, q.z - p.z);
    B.at((p.x + q.x) / 2, 0, (p.z + q.z) / 2, Math.atan2(-(q.z - p.z), q.x - p.x), 1, () => {
      B.box(['#5f57a4', '#a59ce0'], L + 1, 11, 24, 0, 0, 0, SHARP);
      B.box(['#2a5a6c', '#4f9f98'], L + 3, 17, 18, 0, 9, 0, { b: 5 });
    });
  }
  for (const [i, l, q, pink] of [
    [609, 250, 1.1], [613, 330, 0.8], [605, 320, 0.75], [622, 230, 0.8, 1], [626, 300, 1.15, 1], [631, 240, 0.7, 1],
    [650, 240, 1.15], [655, 310, 0.8], [647, 180, 0.65, 1], [664, 330, 1.05, 1], [676, 300, 0.85],
  ])
    at(i, l, 78 * q, () => (pink ? blossomTree : darkTree)(T, q));
  for (const [i, l] of [[634, 200], [646, 200], [617, 180], [640, 160], [628, 370], [656, 400], [608, 400], [672, 390]]) at(i, l, 20, () => globeLamp(T));
  for (const [i, l] of [[619, 250], [643, 260], [636, 260], [660, 250]]) at(i, l, 40, () => bench(T));
  const homes = [
    H(120, 96, 2, 'plum', ARCH, { trim: TRIM.blush, shops: ['door'], roof: 'mansard' }),
    H(104, 96, 3, 'blue', SASH, { shops: ['door'], roof: 'gable' }),
    H(130, 96, 2, 'teal', FRENCH, { trim: TRIM.mint, shops: ['door'], top: TOPS.garden }),
    H(110, 96, 3, 'mauve', ROUND, { shops: ['door'], top: TOPS.washing }),
    H(126, 96, 2, 'rose', SASH, { trim: TRIM.blush, shops: ['door'], roof: 'barrel', roofCol: '#4f3a78' }),
  ];
  row(597, 629, -1, half + 440, (k) => homes[k % 5]);
  row(653, 706, -1, half + 440, (k) => homes[(k * 2 + 1) % 5]);
}

/** Stone lining of the canal basin: a coping, big courses with a wet foot, a ledge at the waterline, and what hangs on it. */
function canalWalls(T) {
  const { B, G, ctx, scene, side, half, pool, halo } = T,
    gap = ctx.glide[0];
  let P = holePoly(ctx, gap, half + 130);
  const area = P.reduce((sum, p, k) => sum + p[0] * P[(k + 1) % P.length][1] - P[(k + 1) % P.length][0] * p[1], 0);
  if (area < 0) P = P.reverse();
  const n = P.length,
    run = [0];
  P.forEach((p, k) => run.push(run[k] + Math.hypot(P[(k + 1) % n][0] - p[0], P[(k + 1) % n][1] - p[1])));
  const inward = P.map((_, k) => {
    const a = P[(k + n - 1) % n],
      b = P[(k + 1) % n],
      L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / L, (b[0] - a[0]) / L];
  });
  /** skin along the whole wall; prof lists [height, how far it leans in, v] from the top down */
  const skin = (prof, mat, wave = () => 0) => {
    const pos = [],
      uv = [],
      idx = [],
      K = prof.length;
    for (let e = 0; e <= n; e++) {
      const [x, z] = P[e % n],
        [nx, nz] = inward[e % n];
      prof.forEach(([y, d, v = 0], k) => {
        const l = d + (k === K - 1 ? wave(run[e]) : 0);
        pos.push(x + nx * l, y, z + nz * l);
        uv.push(run[e] / 330, v);
        if (e < n && k < K - 1) idx.push(e * K + k, (e + 1) * K + k, e * K + k + 1, (e + 1) * K + k, (e + 1) * K + k + 1, e * K + k + 1);
      });
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    scene.add(m);
  };
  const plain = (color) => paint({ color, side: THREE.DoubleSide }, { grain: 0.2, rim: 0.2 }),
    light = (color) => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
  const stone = tex(1024, 512, paintCourses, true);
  stone.wrapT = THREE.ClampToEdgeWrapping;
  skin([[-8, 10, 1], [-158, 27, 0]], paint({ map: stone, side: THREE.DoubleSide }, { grain: 0.1, rim: 0 }));
  skin([[0.35, -8], [0.35, 17], [-9, 17], [-9, 8]], plain('#8f85cc'));
  skin([[-40, 15.5], [-40, 18], [-44, 18]], light('#ff6fb5'));
  skin([[-82, 20], [-82, 22.6], [-86, 22.6]], light('#63dcd6'));
  skin([[-157, 24], [-158, 47], [-163, 49], [-176, 49]], plain('#5b61ae'));
  skin([[-169.1, 46], [-169.1, 55]], light('#a9c6ee'), (s) => 3 * Math.sin(s * 0.05) + 2 * Math.sin(s * 0.13)); // soft line of foam

  for (const s of [-1, 1])
    for (let i = gap.from + 5, k = 0; i < gap.to - 3; i += 6, k++) {
      const p = side(i, s * (half + 130)),
        what = ['drain', 'ring', 'ladder', 'ring'][(k + (s > 0 ? 2 : 0)) % 4];
      B.at(p.x, 0, p.z, p.ry, 1, () => {
        // light of the two strips lying on the water
        pool('#ff6fb5', 96, 34, 0, 62, 0.22, -168.4);
        pool(TEAL, 110, 60, 0, 92, 0.2, -168.4);
        if (what === 'drain') {
          B.tor(TRIM.lilac, 21, 4.5, 0, -132, 27, { arc: Math.PI, seg: 14 });
          for (const x of [-21, 21]) B.box(TRIM.lilac, 9, 26, 9, x, -158, 27, SHARP);
          G.cyl(['#ff9a5c', '#ffd892'], 19, 19, 1, 0, -132, 26.4, { rx: Math.PI / 2, seg: 16, glow: true });
          G.box(['#e8744e', '#ff9a5c'], 38, 26, 1, 0, -158, 26.8, GL);
          for (const x of [-10, 0, 10]) B.box('#4a4088', 2.2, 46, 2.2, x, -158, 28, SHARP);
          B.box('#8f85cc', 60, 4, 16, 0, -158.5, 33, SHARP);
          halo('#ffb070', 130, 0, -136, 34, 0.32);
          pool('#ffa866', 120, 130, 0, 82, 0.5, -168.2);
        } else if (what === 'ladder') {
          for (const x of [-8, 8]) rod(B, '#a59ce0', 2.6, [x, 6, 14], [x, -160, 33]);
          for (let y = -4; y > -156; y -= 13) B.box('#a59ce0', 16, 2, 2, 0, y, 15.2 - y * 0.114, SHARP);
          for (const x of [-8, 8]) B.box('#a59ce0', 2.6, 2.6, 16, x, 5, 8, SHARP);
        } else {
          B.box('#8f85cc', 15, 15, 4, 0, -66, 16, SHARP);
          B.tor('#d9cdf4', 8, 1.8, 0, -66, 20, { seg: 12 });
          // plants trailing over the coping
          const pink = k % 8 === 1;
          for (const [x, y, q] of [[34, -8, 13], [47, -17, 10], [23, -15, 9], [36, -27, 8]])
            B.puff(pink ? ['#8a4a86', '#ee92c6'] : ['#2c5f70', '#5cae9e'], q, x, y, 18 - y * 0.1, 1.15, 0.95, 0.7, pink ? { cell: LEAF.blossom, n: 14 } : { n: 14 });
        }
      });
    }
}
/** Wall of big stones in courses, unrolled along the basin; the lowest quarter is wet. */
function paintCourses(c, w, h) {
  const r = mulberry(23),
    rows = 7,
    q = h / rows;
  c.fillStyle = '#3f3880';
  c.fillRect(0, 0, w, h);
  for (let j = 0; j < rows; j++)
    for (let i = 0, n = 7 + (j % 2); i < n; i++) {
      const L = w / n,
        x = i * L + (j % 2) * L * 0.4,
        lum = r();
      for (const dx of [0, -w]) {
        c.fillStyle = mix('#5c549f', '#7168b4', lum * (1 - j * 0.06));
        c.beginPath();
        c.roundRect(x + dx + 2.5, j * q + 2.5, L - 5, q - 5, 7);
        c.fill();
        c.fillStyle = 'rgba(190,178,240,0.28)'; // worn upper edge
        c.beginPath();
        c.roundRect(x + dx + 6, j * q + 4, L - 12, 4, 2);
        c.fill();
        if (lum > 0.72) {
          c.fillStyle = 'rgba(48,40,104,0.22)';
          c.beginPath();
          c.ellipse(x + dx + L * 0.6, j * q + q * 0.55, L * 0.2, q * 0.2, 0.2, 0, 7);
          c.fill();
        }
      }
    }
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, 'rgba(36,28,84,0.35)');
  shade.addColorStop(0.12, 'rgba(36,28,84,0)');
  shade.addColorStop(0.5, 'rgba(34,40,104,0.05)');
  shade.addColorStop(1, 'rgba(34,40,104,0.5)');
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  c.fillStyle = 'rgba(26,52,98,0.5)'; // wet stone, with an uneven upper line and a few streaks
  c.beginPath();
  c.moveTo(0, h);
  for (let x = 0; x <= w; x += 16) c.lineTo(x, h * 0.78 + 8 * Math.sin((x / w) * TAU * 3) + 5 * Math.sin((x / w) * TAU * 8 + 1));
  c.lineTo(w, h);
  c.fill();
  for (let k = 0; k < 16; k++) {
    const x = r() * w,
      y = r() * h * 0.45,
      g = c.createLinearGradient(0, y, 0, y + h * 0.4);
    g.addColorStop(0, 'rgba(40,34,92,0.32)');
    g.addColorStop(1, 'rgba(40,34,92,0)');
    c.fillStyle = g;
    c.fillRect(x, y, 5 + r() * 10, h * 0.4);
  }
}

function harbour(T, look) {
  const { B, G, Q, ctx, scene, anim, half, side, halo, pool } = T,
    shore = [];
  for (let i = 228; i <= 322; i += 4) {
    const f = ctx.frame(i, -(half + 150));
    shore.push([f.x, f.z]);
  }
  const [a, b] = [shore[0], shore[shore.length - 1]];
  patch(scene, [...shore, [b[0] + 700, b[1] + 760], [5600, 3000], [5600, -700], [a[0] + 520, a[1] - 420]], waterMaterial(look.water, { scale: 1.7 }), 1.4);
  for (let k = 0; k < shore.length - 1; k++) {
    const [x0, z0] = shore[k],
      [x1, z1] = shore[k + 1];
    B.at((x0 + x1) / 2, 0, (z0 + z1) / 2, Math.atan2(-(z1 - z0), x1 - x0), 1, () => {
      const L = Math.hypot(x1 - x0, z1 - z0) + 2;
      B.box(['#5f57a4', '#a59ce0'], L, 9, 16);
      for (const s of [-0.5, 0.5]) B.cyl('#8f86d0', 2, 1.8, 26, s * L, 8, 2, { seg: 6 });
      for (const y of [20, 31]) B.box('#8f86d0', L, 2, 2, 0, y, 2);
      if (k % 3 === 1) {
        B.cyl(DARK, 5, 4, 9, 0, 9, -4, { seg: 10 });
        B.cyl(DARK, 6.5, 6.5, 3, 0, 16, -4, { seg: 10 });
      }
    });
  }
  // suspension bridge across the bay
  const bx = 4760,
    z0 = -560,
    z1 = 2500,
    tw = [350, 1650],
    deck = 74,
    top = 236;
  B.lo = true;
  B.at(bx, 0, 0, 0, 1, () => {
    B.box(['#5a4f98', '#9c93d8'], 44, 12, z1 - z0, 0, deck, (z0 + z1) / 2);
    for (const s of [-1, 1]) G.box(TEAL, 1.6, 2, z1 - z0, s * 22.6, deck + 6, (z0 + z1) / 2, GL);
    for (const z of tw) {
      for (const s of [-1, 1]) B.box(['#6a5cb4', '#e88ab8'], 13, top, 18, s * 27, 0, z);
      for (const y of [deck + 50, top - 18]) B.box('#e88ab8', 56, 11, 12, 0, y, z);
      B.cyl('#5a5298', 44, 38, 14, 0, 0, z);
      for (const s of [-1, 1]) {
        G.sph('#ffd9a0', 5, s * 27, top + 5, z, 1, 1, 1, GL);
        halo('#ffb0c8', 130, s * 27, top + 5, z, 0.35);
      }
    }
    const span = tw[1] - tw[0],
      sag = (z) => {
        const u = (z - tw[0]) / span;
        return u < 0
          ? top + (deck + 10 - top) * Math.min(1, (tw[0] - z) / (tw[0] - z0)) ** 0.8
          : u > 1
            ? top + (deck + 10 - top) * Math.min(1, (z - tw[1]) / (z1 - tw[1])) ** 0.8
            : deck + 16 + (top - deck - 16) * (2 * u - 1) ** 2;
      };
    for (let z = z0; z < z1; z += 85) {
      const e = Math.min(z1, z + 85);
      for (const s of [-1, 1]) {
        rod(B, '#e88ab8', 4, [s * 25, sag(z), z], [s * 25, sag(e), e]);
        B.box('#b0a6e4', 1.8, Math.max(1, sag(z) - deck - 8), 1.8, s * 25, deck + 8, z);
      }
      G.sph('#ffe0a0', 4, -25, sag(z) + 4, z, 1, 1, 1, GL);
    }
    for (let z = z0 + 150; z < z1; z += 420) if (tw.every((q) => Math.abs(q - z) > 160)) B.box(shade('#5a5298'), 30, deck, 26, 0, 0, z);
  });
  B.lo = false;
  // light from the far shore stretches towards the quay
  const r = mulberry(77);
  for (let k = 0; k < 46; k++) {
    const near = k % 3 === 0;
    pool(['#ffc27a', '#ff8fc0', '#ffc27a', '#7fd8d2'][k % 4], 420 + r() * 520, 30 + r() * 26, (near ? 4300 : 4950) + r() * 420, -350 + r() * 2900, 0.34, 3);
  }
  // lighthouse on its own rock
  B.at(4180, 0, 1340, 0, 1, () => {
    B.blob(['#4a4086', '#8a80c4'], 74, 0, 2, 0, 1.25, 0.32, 1, { seed: 3 });
    for (let k = 0; k < 5; k++) {
      const q = 30 - k * 3.2,
        w = 30 - (k + 1) * 3.2;
      B.lathe(
        k % 2 ? '#fff0e6' : '#e8588e',
        [[q, 18 + k * 27], [w, 45 + k * 27]],
        0,
        0,
        0,
        { seg: 18 },
      );
    }
    B.cyl(TRIM.lilac, 21, 21, 5, 0, 152, 0);
    G.cyl(['#ffcf80', '#fff4cf'], 10, 10, 20, 0, 157, 0, { seg: 12, glow: true });
    B.cone('#e8588e', 16, 16, 0, 177, 0);
    B.sph('#ffd27a', 4, 0, 195, 0);
    halo('#ffe0a0', 300, 0, 167, 0, 0.5);
    pool('#ffd9a0', 700, 110, -330, 40, 0.3, 3);
  });
  const beamG = new THREE.CylinderGeometry(52, 5, 1300, 14, 5, true).translate(0, 650, 0).rotateZ(-Math.PI / 2 + 0.02),
    bc = [];
  for (let i = 0; i < beamG.attributes.position.count; i++) {
    const q = 0.007 * (1 - beamG.attributes.position.getX(i) / 1310) ** 1.5;
    bc.push(q, q * 0.86, q * 0.6);
  }
  beamG.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  const beam = new THREE.Mesh(
    beamG,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    }),
  );
  beam.position.set(4180, 167, 1340);
  beam.userData.moves = true;
  beam.renderOrder = 3;
  scene.add(beam);
  anim.push((t) => {
    beam.rotation.y = t * 0.35 + 2.2;
  });
  // night ferry and small lantern boats
  ferry(T, 4050, 760, 1.35);
  [[3640, 640, 0.6], [3720, 980, 2.2], [3560, 1390, 0.3], [3900, 380, 1.2]].forEach(([x, z, ry], k) => lanternBoat(T, x, 2, z, ry, k));
  // promenade
  for (let i = 236; i < 320; i += 11) {
    const p = side(i, -(half + 122));
    B.at(p.x, 0, p.z, p.ry, 1, () => (((i - 236) / 11) % 2 ? globeLamp(T) : (bench(T), B.at(44, 0, 0, 0, 0.8, () => planter(T, 1)))));
  }
}
function ferry(T, x, z, ry) {
  const { G, Q, pool } = T;
  T.B.at(x, 0, z, ry, 1, (B) => {
    B.lathe(
      ['#34508a', '#5474b8'],
      [[64, 0], [73, 12], [77, 24]],
      0,
      0,
      0,
      { sx: 2.05, sz: 0.52, seg: 32 },
    );
    B.lathe(
      '#f4dde6',
      [[77, 23], [79, 25], [79, 30], [74, 30], [0, 29]],
      0,
      0,
      0,
      { sx: 2.05, sz: 0.52, seg: 32 },
    );
    B.box(['#d8c4e4', '#fff4ee'], 230, 28, 58, 0, 28, 0);
    B.box(['#d8c4e4', '#fff4ee'], 160, 26, 48, -8, 56, 0);
    B.box('#e8588e', 236, 3, 64, 0, 55, 0);
    B.box('#e8588e', 166, 3, 54, -8, 81, 0);
    for (const s of [-1, 1]) {
      for (let k = 0; k < 8; k++) Q.add(win(WIDE, k % 5 === 3 ? 7 : 2), '#efdfea', 28, 27, -98 + k * 28, 27, s * 29.6, s > 0 ? 0 : Math.PI);
      for (let k = 0; k < 6; k++) Q.add(win(ROUND, 2), '#efdfea', 25, 24, -70 + k * 25, 57, s * 24.6, s > 0 ? 0 : Math.PI);
    }
    B.cyl(['#e8588e', '#ff9cc0'], 13, 12, 34, -40, 82, 0);
    B.cyl('#fff0ea', 13, 12.6, 7, -40, 98, 0);
    B.box('#fff4ee', 34, 22, 40, 48, 82, 0);
    Q.add(win(WIDE, 2), '#efdfea', 38, 22, 65.6, 82, 0, Math.PI / 2);
    for (const q of [-1, 1])
      for (let k = 0; k <= 10; k++) {
        const u = k / 10;
        G.sph(k % 2 ? WARM : '#ff9ccb', 2.2, q * (20 + u * 112), 126 - 78 * u ** 0.7, 0, 1, 1, 1, GL);
      }
    B.cyl(STEEL, 2, 1.6, 40, 20, 84, 0, { seg: 6 });
    for (const s of [-1, 1]) pool('#ffc27a', 300, 120, 0, s * 78, 0.4, 3);
  });
}
function lanternBoat(T, x, y, z, ry, k) {
  T.B.at(x, y, z, ry, 1, (B) => {
    const roof = [['#a8446c', '#f088b0'], ['#3a7f90', '#80cccb']][k % 2];
    B.lathe(
      ['#5a3460', '#94587e'],
      [[26, 0], [32, 8], [35, 15], [32, 15], [30, 11], [0, 11]],
      0,
      0,
      0,
      { sx: 1.45, sz: 0.55, seg: 20 },
    ); // round toy hull
    B.box(shade(k % 2 ? WALL.teal : WALL.rose), 48, 16, 22, -4, 11, 0);
    B.at(-4, 26, 0, Math.PI / 2, 1, () => B._prim(BARREL, roof, 0, 0, 0, 27, 9, 54));
    for (const s of [-1, 1])
      for (const q of [-1, 0, 1]) T.Q.add(win(WIDE, 2 + ((q + k + 5) % 3)), WALL.mauve, 15, 14, -4 + q * 15.5, 12, s * 11.4, s > 0 ? 0 : Math.PI);
    for (const s of [-1, 1]) {
      B.cyl(TRIM.blush, 1.2, 1, 34, s * 36, 12, 0, { seg: 5 });
      paperLantern(T, k % 2 ? '#ffb45e' : '#ff7a96', s * 36, 47, 0, 0.7);
    }
    T.pool('#ffb878', 170, 120, 0, 0, 0.5, 2.5);
  });
}

// ------------------------------------------------------------------ the lap
export function build(ctx, B, anim, scene, look) {
  B.chunk = 700; // streets are dense: fewer, bigger pieces
  const T = tools(ctx, B, scene, anim),
    { claim, side, row, r, half } = T,
    N = ctx.N,
    at = (x, z, ry, fn, s = 1) => B.at(x, 0, z, ry, s, fn);
  const H = (w, d, floors, wall, style, o = {}) => ({ w, d, floors, wall: WALL[wall], style, ...o, build: (q) => house(T, q) });
  const gap = (w, fn) => ({ w, d: 60, gap: 0, build: fn && (() => fn(T)) });
  // when a row starts over, its shops trade under another name
  const OTHER = { ramen: 9, arcade: 8, bakery: 10, tea: 9, records: 8 };
  const list = (a) => (k) => {
    const o = a[k % a.length];
    return k < a.length || o.signs || !o.shops ? o : { ...o, signs: o.shops.map((n) => OTHER[n] ?? SHOPS[n]) };
  };
  const FRONT = half + 122,
    RED = ['#e2608f', '#f7e6ee'],
    BLUE = ['#4f9fa8', '#eef6f4'],
    GOLD = ['#e8a856', '#fff2e0'],
    VIOLET = ['#8a6fd0', '#f1eafc'];

  // --- ground: pavements and yards, grass in the park
  ground(T);
  const lawn = [];
  for (let i = 566; i <= 800; i += 4) {
    const f = ctx.frame(i, half + (i < 604 || i > 772 ? 118 : 17));
    lawn.push([f.x, f.z]);
  }
  const far = [lawn[lawn.length - 1], [1900, 3190], [2300, 3080], lawn[0]]; // the side away from the road, behind the houses
  kerb(B, far);
  lawn.push(far[1], far[2]);
  patch(scene, lawn, paint({ color: '#3d7a80' }, { grain: 0.35, rim: 0 }), 0.45);
  fairGround(T);

  // --- landmarks first, so that streets are laid out around them
  catClock(T, 3960, -50, -Math.PI / 2);
  const bar = side(403, FRONT + 63);
  ramenHouse(T, bar.x, bar.z, bar.ry);
  capsuleMachine(T, 1560, 3060, -0.25 + Math.PI);
  planetarium(T, 3850, 3330, -Math.PI / 2 - 0.1);
  ferrisWheel(T, -1290, 2070, Math.PI / 2 - 0.15);
  monorail(T);
  harbour(T, look);

  // --- Main Street: tall shops either side of the start straight
  row(
    1172,
    N + 82,
    1,
    FRONT,
    list([
      H(132, 100, 3, 'plum', ARCH, { shops: ['bakery'], awn: RED, roof: 'mansard' }),
      H(118, 96, 4, 'indigo', SASH, { shops: ['records'], awn: VIOLET, blade: 4, top: TOPS.tank }),
      H(176, 110, 3, 'rose', FRENCH, { trim: TRIM.blush, shops: ['tea', 'books'], awn: BLUE, top: TOPS.garden }),
      gap(46),
      H(120, 96, 2, 'blue', WIDE, { shops: ['ramen'], awn: RED, blade: 0, top: TOPS.board(0) }),
      H(140, 104, 4, 'mauve', ARCH, { shops: ['flowers'], awn: GOLD, roof: 'mansard' }),
    ]),
  );
  row(
    1172,
    N + 82,
    -1,
    FRONT,
    list([
      H(190, 110, 4, 'mauve', ARCH, { trim: TRIM.blush, shops: ['bakery', 'tea'], signs: [10, 5], awn: GOLD, roof: 'mansard', lit: 0.65 }),
      H(122, 96, 2, 'plum', SASH, { shops: ['arcade'], awn: VIOLET, blade: 1, top: TOPS.board(2) }),
      gap(50),
      H(130, 100, 3, 'indigo', FRENCH, { shops: ['flowers'], awn: RED, top: TOPS.washing }),
      H(118, 96, 3, 'rose', SASH, { trim: TRIM.blush, shops: ['laundry'], awn: BLUE, blade: 5, top: TOPS.tank }),
      H(150, 100, 2, 'blue', ROUND, { shops: ['ramen'], signs: [9], awn: RED, roof: 'barrel' }),
    ]),
  );
  for (const s of [-1, 1])
    row(
      N - 32,
      N + 26,
      s,
      480,
      list([
        H(150, 110, 5, s > 0 ? 'indigo' : 'plum', SASH, { shops: ['door'], top: TOPS.hut }),
        H(130, 110, 4, 'mauve', ARCH, { shops: ['door'], roof: 'mansard' }),
        H(140, 110, 5, 'blue', FRENCH, { shops: ['door'], top: TOPS.tank }),
      ]),
    );

  // --- canal basin: merchant houses along both quays, lantern boats below
  canalWalls(T);
  const quay = [
    H(74, 90, 2, 'rose', ARCH, { trim: TRIM.blush, shops: ['door'], roof: 'step' }),
    H(82, 90, 3, 'blue', SASH, { shops: ['door'], roof: 'gable' }),
    H(70, 90, 2, 'mauve', ROUND, { shops: ['door'], roof: 'step' }),
    H(88, 90, 2, 'teal', FRENCH, { trim: TRIM.mint, shops: ['door'], roof: 'gable', roofCol: '#5a3f7c' }),
    H(76, 90, 3, 'plum', ARCH, { trim: TRIM.blush, shops: ['door'], roof: 'step' }),
  ];
  row(90, 164, 1, half + 196, list(quay));
  row(90, 164, -1, half + 196, (k) => quay[(k * 2 + 1) % 5]);
  for (const s of [-1, 1]) {
    for (let i = 88; i < 165; i += 7) {
      const p = side(i, s * (half + 146));
      at(p.x, p.z, p.ry, () => {
        B.box(['#6a5fae', '#a59ce0'], 101, 8, 12);
        for (const y of [20, 30]) B.box('#8f86d0', 100, 2, 2, 0, y, 0);
        for (const x of [-49, 0]) B.cyl('#8f86d0', 2, 1.8, 26, x, 7, 0, { seg: 6 });
        if (i % 2) {
          B.at(20, 0, -16, 0, 1, () => globeLamp(T));
        }
      });
    }
    [[98, 90], [121, 150], [148, 70]].forEach(([i, l], k) => {
      const p = side(i, s * l);
      lanternBoat(T, p.x, -169, p.z, p.ry + 0.4 + k * 0.7, k + (s > 0 ? 1 : 0));
    });
  }

  // --- harbour side: warehouses, fish market, calm water across the road
  row(
    196,
    334,
    1,
    FRONT,
    list([
      H(150, 110, 1, 'teal', WIDE, { trim: TRIM.mint, shops: ['garage', 'garage'], roof: 'barrel', roofCol: '#3f5f8c' }),
      H(118, 96, 1, 'blue', SASH, { shops: ['ramen'], signs: [9], awn: BLUE, blade: 7, top: TOPS.cat }),
      gap(80, (q) => planter(q, 1.6)),
      H(92, 96, 2, 'teal', ARCH, { trim: TRIM.mint, shops: ['door'], roof: 'gable', roofCol: '#5a3f7c' }),
      H(150, 110, 1, 'indigo', WIDE, { shops: ['garage', 'garage'], roof: 'barrel', roofCol: '#6a4a8c' }),
      H(124, 96, 2, 'mauve', SASH, { shops: ['tea'], awn: BLUE, top: TOPS.washing }),
      gap(70),
    ]),
  );

  row(
    172,
    212,
    -1,
    FRONT + 14,
    list([
      gap(96, (q) => darkTree(q, 0.85)),
      H(112, 96, 1, 'mauve', ARCH, { shops: ['flowers'], awn: RED, roof: 'gable' }),
      gap(90, (q) => blossomTree(q, 0.8)),
      H(84, 90, 2, 'blue', SASH, { shops: ['door'], roof: 'step' }),
      gap(90, (q) => blossomTree(q, 0.7)),
      gap(70, (q) => planter(q, 1.6)),
    ]),
  );
  row(322, 332, -1, FRONT + 6, list([gap(90, (q) => blossomTree(q, 0.85)), gap(80, (q) => darkTree(q, 0.75))]));

  T.small(() => harbourYard(T));
  // a few trees fill the open yard behind the harbour street
  for (const [i, l, q] of [[236, 150, 0.9], [246, 215, 1.05], [254, 120, 0.8], [262, 190, 1.1], [274, 230, 0.95], [286, 170, 0.85]]) {
    const p = side(i, half + l);
    if (claim(p.x, p.z, 0, 80 * q, 80 * q, { gap: 20 })) at(p.x, p.z, i, () => (i % 4 ? darkTree : blossomTree)(T, q));
  }

  // --- Noodle Lane: low, narrow shops under red lanterns
  const lane = [
    H(106, 90, 1, 'rose', ROUND, { trim: TRIM.blush, shops: ['ramen'], awn: RED, roof: 'gable', roofCol: '#4f3a78' }),
    H(112, 90, 2, 'plum', SASH, { shops: ['bakery'], awn: GOLD, blade: 0, top: TOPS.washing }),
    H(104, 90, 1, 'indigo', ARCH, { shops: ['tea'], awn: BLUE, top: TOPS.cat }),
    gap(44),
    H(110, 90, 2, 'mauve', FRENCH, { shops: ['ramen'], signs: [8], awn: RED, blade: 4, roof: 'mansard' }),
    H(104, 90, 1, 'plum', ROUND, { trim: TRIM.blush, shops: ['bakery'], signs: [10], awn: RED, blade: 6, top: TOPS.board(1) }),
    H(108, 90, 2, 'rose', SASH, { trim: TRIM.blush, shops: ['books'], awn: GOLD, roof: 'gable', roofCol: '#4f3a78' }),
  ];
  row(337, 470, 1, FRONT, list(lane));
  row(332, 472, -1, FRONT, (k) => lane[(k * 3 + 5) % lane.length]);
  for (const i of LANE_STRINGS) T.small(() => garland(T, i, { cols: ['#ff5a6e', '#ff8a4c'] }));

  // --- arcade corner: louder, teal and violet
  const pop = [
    H(180, 110, 1, 'indigo', WIDE, { shops: ['arcade', 'arcade'], signs: [1, 8], awn: VIOLET, top: TOPS.board(3), lit: 0.7 }),
    H(116, 96, 2, 'teal', ROUND, { trim: TRIM.mint, shops: ['records'], awn: BLUE, blade: 1, top: TOPS.tank }),
    gap(70),
    H(122, 96, 1, 'plum', WIDE, { shops: ['tea'], awn: RED, roof: 'barrel', roofCol: '#8a4a8c' }),
    H(118, 96, 3, 'blue', SASH, { shops: ['laundry'], awn: BLUE, blade: 3, top: TOPS.hut }),
    H(128, 96, 1, 'mauve', ARCH, { shops: ['arcade'], signs: [10], awn: VIOLET, top: TOPS.garden }),
    gap(90, (q) => planter(q, 1.7, true)),
  ];
  row(476, 604, -1, FRONT, list(pop));
  row(474, 562, 1, FRONT, (k) => pop[(k * 3 + 1) % pop.length]);

  // --- night park: lawn, pond and pavilion inside the long bend; calm houses and trees outside
  park(T, look);
  plaza(T, H);
  row(
    652,
    694,
    -1,
    FRONT + 20,
    list([
      gap(100, (q) => darkTree(q, 1)),
      H(104, 96, 1, 'rose', ARCH, { trim: TRIM.blush, shops: ['bakery'], signs: [10], awn: BLUE, roof: 'gable' }),
      gap(84, (q) => blossomTree(q, 0.85)),
      H(92, 96, 2, 'blue', SASH, { shops: ['door'], roof: 'mansard' }),
      H(86, 96, 2, 'mauve', ARCH, { shops: ['door'], roof: 'gable' }),
    ]),
  );
  row(
    694,
    768,
    -1,
    FRONT + 10,
    list([
      H(98, 96, 2, 'indigo', ARCH, { shops: ['door'], roof: 'mansard', top: TOPS.cat }),
      gap(110, (q) => darkTree(q, 0.95)),
      H(120, 96, 1, 'teal', FRENCH, { trim: TRIM.mint, shops: ['books'], awn: GOLD, top: TOPS.garden }),
      gap(90, (q) => darkTree(q, 0.8)),
      H(88, 92, 2, 'rose', SASH, { trim: TRIM.blush, shops: ['door'], roof: 'gable' }),
      H(112, 96, 1, 'blue', ROUND, { shops: ['flowers'], awn: RED, roof: 'barrel', roofCol: '#4f3a78' }),
      gap(100, (q) => blossomTree(q, 0.8)),
      H(110, 96, 2, 'plum', SASH, { shops: ['records'], signs: [9], awn: VIOLET, top: TOPS.tank }),
    ]),
  );

  // --- canal houses: tall thin gables in three colours, quiet windows
  const homes = [
    H(76, 88, 2, 'plum', SASH, { trim: TRIM.blush, shops: ['door'], roof: 'step' }),
    H(84, 88, 2, 'blue', ARCH, { shops: ['door'], roof: 'gable' }),
    H(72, 88, 3, 'teal', SASH, { trim: TRIM.mint, shops: ['door'], roof: 'step' }),
    gap(64, (q) => darkTree(q, 0.62)),
    H(88, 88, 1, 'rose', FRENCH, { trim: TRIM.blush, shops: ['door'], roof: 'mansard' }),
    H(74, 88, 2, 'mauve', ROUND, { shops: ['door'], roof: 'gable', roofCol: '#5a3f7c' }),
    H(80, 88, 2, 'plum', ARCH, { trim: TRIM.blush, shops: ['door'], roof: 'gable' }),
  ];
  row(774, 940, -1, FRONT, list(homes));
  row(780, 965, 1, FRONT, (k) => homes[(k * 4 + 2) % homes.length]);

  // --- night fair on the inside, a low shopping street opposite
  for (const [i, l, c, n] of [
    [1000, 60, RED, 6], [1013, 60, BLUE, 7], [1030, 62, GOLD, 0], [1052, 66, RED, 3], [1074, 66, VIOLET, 6], [1098, 62, BLUE, 2],
    [1126, 62, RED, 1], [1144, 62, GOLD, 6],
  ]) {
    const p = side(i, half + l + 64);
    if (claim(p.x, p.z, p.ry, 96, 96)) T.small(() => at(p.x, p.z, p.ry, () => stall(T, c, n)));
  }
  for (const i of FAIR_STRINGS) T.small(() => garland(T, i, { cols: [WARM, '#ff9ccb', '#fff0c4'], n: 13, bulbs: true }));
  const fairSide = list([
    H(118, 96, 2, 'indigo', SASH, { shops: ['bakery'], signs: [10], awn: RED, blade: 6, top: TOPS.washing }),
    H(108, 96, 1, 'plum', ROUND, { shops: ['flowers'], awn: GOLD, roof: 'gable' }),
    gap(80, (q) => blossomTree(q, 0.7)),
    H(130, 100, 2, 'blue', WIDE, { shops: ['records'], signs: [8], awn: VIOLET, top: TOPS.board(0) }),
    H(98, 92, 2, 'mauve', ARCH, { trim: TRIM.blush, shops: ['door'], roof: 'mansard' }),
    gap(56),
    H(116, 96, 1, 'rose', FRENCH, { trim: TRIM.blush, shops: ['tea'], awn: BLUE, top: TOPS.garden }),
    H(122, 96, 3, 'plum', SASH, { shops: ['books'], awn: GOLD, top: TOPS.tank }),
  ]);
  fairGate(T);
  row(945, 992, -1, FRONT, fairSide);
  row(1052, 1168, -1, FRONT, (k) => fairSide(k + 4));

  city(T);
  street(T);
  T.finish();
}

/** Entrance to the fair on the outside of the bend, with the big wheel behind it. */
function fairGate(T) {
  const { B, G, Q, side, half, claim } = T,
    g = side(1019, -(half + 190));
  claim(g.x, g.z, g.ry, 320, 60, { force: true });
  B.at(g.x, 0, g.z, g.ry, 1, () => {
    for (const s of [-1, 1]) {
      for (let k = 0; k < 5; k++) B.cyl(k % 2 ? '#f7e6ee' : '#d8507f', 13, 13, 17, s * 78, 6 + k * 17, 0, { seg: 14 });
      B.cyl(DARK, 19, 17, 7, s * 78, 0, 0);
      striped(
        B,
        ['#d8507f', '#f7e6ee'],
        [[21, 0], [20, 3], [8, 18], [0, 34]],
        10,
        s * 78,
        91,
        0,
      );
      G.sph(WARM, 4.5, s * 78, 127, 0, 1, 1, 1, GL);
      T.halo(WARM, 120, s * 78, 127, 0, 0.3);
    }
    B.box(STEEL, 122, 78, 7, 0, 76, 0);
    for (const y of [92, 140]) B.box(STEEL, 150, 5, 5, 0, y, -1);
    Q.add(board(2), '#ffffff', 112, 70, 0, 80, 3.8);
    for (let k = 0; k <= 12; k++) {
      const a = Math.PI * (k / 12);
      G.sph(k % 2 ? '#ff9ccb' : WARM, 3, Math.cos(a) * 64, 156 + Math.sin(a) * 18, 2, 1, 1, 1, GL);
    }
    B._prim(BARREL, '#d8507f', 0, 153, 0, 126, 18, 7);
    T.pool('#ff9a58', 340, 200, 0, 50, 0.32);
  });
  for (const [i, l, c, n] of [
    [996, 70, ['#e8a856', '#fff2e0'], 6],
    [1007, 74, ['#e2608f', '#f7e6ee'], 2],
    [1033, 74, ['#4f9fa8', '#eef6f4'], 3],
    [1045, 70, ['#8a6fd0', '#f1eafc'], 5],
  ]) {
    const p = side(i, -(half + l + 64));
    if (claim(p.x, p.z, p.ry, 96, 96)) B.at(p.x, 0, p.z, p.ry, 1, () => stall(T, c, n));
  }
  for (const [x, z, s] of [[-1180, 2420, 1], [-800, 2480, 0.75]])
    bigTop(T, x, z, s, s > 0.9 ? ['#f0a850', '#fff0e6'] : ['#5fb8b8', '#fff0e6']);
}

function park(T, look) {
  const { B, G, ctx, scene, side, claim, half, pool, halo } = T,
    cx = 2760,
    cz = 3420;
  const pond = Array.from({ length: 40 }, (_, k) => {
    const a = (k / 40) * TAU,
      q = 1 + 0.16 * Math.sin(a * 2 + 0.6) + 0.07 * Math.sin(a * 3);
    return [cx + Math.cos(a) * 230 * q, cz + Math.sin(a) * 150 * q];
  });
  patch(scene, pond, waterMaterial(look.water, { scale: 1.1 }), 1.2);
  claim(cx, cz, 0, 520, 350, { force: true });
  pond.forEach(([x, z], k) => {
    const s = 0.6 + 0.5 * T.r();
    B.at(x, 0, z, k * 1.7, s, () => {
      B.lo = true;
      B.blob(['#4f488f', '#8a81c2'], 17, 0, 2, 0, 1.25, 0.55, 1, { seed: k % 4 });
      B.lo = false;
      if (k % 5 < 2) B.tuft(['#2f6472', '#6fc0a8'], 2.1, 14, 0, -12, { cell: LEAF.reed, n: 2, h: 1.5 });
    });
  });
  // moon-viewing pavilion on the water with a curved bridge
  B.at(cx + 30, 0, cz - 10, -0.5, 1, () => {
    B.cyl(['#5a4f98', '#a59ce0'], 62, 60, 14, 0, 0, 0, { seg: 8 });
    B.cyl('#c98aa8', 56, 56, 3, 0, 13, 0, { seg: 8 });
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * TAU,
        x = Math.cos(a) * 48,
        z = Math.sin(a) * 48;
      B.cyl('#d8587c', 3.4, 3.2, 54, x, 15, z, { seg: 8 });
      if (k % 2) paperLantern(T, '#ffb45e', x * 1.18, 66, z * 1.18, 0.9);
    }
    B.lathe(
      ['#4f4494', '#7f76c8'],
      [[80, 68], [76, 71], [48, 82], [26, 98], [16, 112]],
      0,
      0,
      0,
      { seg: 8 },
    );
    B.cyl('#d8587c', 16, 16, 12, 0, 111, 0, { seg: 8 });
    B.lathe(
      ['#4f4494', '#7f76c8'],
      [[36, 121], [32, 124], [16, 136], [4, 154], [0, 156]],
      0,
      0,
      0,
      { seg: 8 },
    );
    G.sph(WARM, 5, 0, 159, 0, 1, 1, 1, GL);
    G.cyl(['#ffb765', '#ffe6ae'], 14, 12, 26, 0, 16, 0, { seg: 8, glow: true });
    halo(WARM, 300, 0, 40, 0, 0.35);
    pool('#ffb878', 420, 330, 0, 0, 0.45, 3);
    for (let k = -5; k <= 5; k++) {
      const x = 150 + k * 17,
        y = 26 - k * k * 0.75;
      B.box('#c98aa8', 18, 4, 34, x, y, 0, { rz: -k * 0.085, b: 0.6 });
      for (const s of [-1, 1]) {
        B.box('#d8587c', 3, 17, 3, x, y + 3, s * 16);
        B.box('#d8587c', 18, 3, 3, x, y + 19, s * 16, { rz: -k * 0.085, b: 0 });
      }
    }
  });
  for (const [dx, dz, ry] of [[-120, 40, 0.3], [-60, 92, 1.1], [130, 70, 2.4]])
    B.at(cx + dx, 0, cz + dz, ry, 1, () => {
      for (let k = 0; k < 4; k++) B.cyl(['#2f6472', '#5cae9e'], 13 - k, 14 - k, 1.4, Math.cos(k * 1.9) * 22, 1.6, Math.sin(k * 1.9) * 20, { seg: 11 });
      B.lathe(
        ['#e07fb4', '#ffd6e8'],
        [[3, 3], [9, 7], [10, 13], [7, 12]],
        6,
        0,
        3,
        { seg: 8 },
      );
    });
  // copses: a tall tree with smaller ones round it, blossoms by the water, dark trees behind
  const copse = (i, l, s, dark, q = 0) => {
    for (const [di, dl, k] of [[0, 0, 1], [6, 62, 0.72], [-6, 46, 0.62], [3, -52, 0.5]].slice(0, 4 - q)) {
      const p = side(i + di, half + l + dl);
      if (claim(p.x, p.z, 0, 80 * k * s, 80 * k * s, { gap: 34 })) B.at(p.x, 0, p.z, i, 1, () => (dark ? darkTree(T, s * k, true) : blossomTree(T, s * k, undefined, true)));
    }
  };
  copse(612, 130, 1.15, false);
  copse(636, 150, 1.0, true);
  copse(664, 120, 1.1, false, 1);
  copse(692, 160, 1.2, true);
  copse(716, 130, 1.05, false);
  copse(742, 160, 1.15, true);
  copse(764, 120, 0.95, false);
  copse(600, 300, 1.2, true);
  copse(780, 300, 1.2, true);
  copse(730, 330, 1.1, false, 1);
  for (let i = 608; i < 772; i += 13) {
    const p = side(i, half + 62);
    B.at(p.x, 0, p.z, p.ry, 1, () => {
      if ((i - 608) % 2) {
        globeLamp(T);
        B.at(-46, 0, -4, 0, 1, () => bench(T));
      } else globeLamp(T);
    });
  }
  for (const [i, l, c] of [[622, 100, '#ff9fd0'], [650, 90, '#ffe0a0'], [678, 96, '#c9a8ff'], [704, 90, '#ff9fd0'], [752, 92, '#ffe0a0']])
    for (let k = 0; k < 9; k++) {
      const p = side(i + (k % 5) * 1.6, half + l + (k % 3) * 13 + (k % 2) * 6);
      B.at(p.x, 0, p.z, k, 1, () => {
        B.tuft(['#2f6472', '#5cae9e'], 0.95, 0, 0, 0);
        for (let q = 0; q < 3; q++) B.sph(c, 3.4, Math.cos(q * 2.1 + k) * 7, 13 + q * 2, Math.sin(q * 2.1 + k) * 7, 1, 0.8, 1);
      });
    }
  for (let i = 606; i < 772; i += 3) {
    const p = side(i, half + 30);
    if (i % 9) B.at(p.x, 0, p.z, i, 1, () => B.tuft(['#2c5f70', '#58a59a'], 0.8 + (i % 4) * 0.12, 0, 0, 0));
  }
}

/** Districts behind the street fronts: each one a small group round one tallest tower. */
function city(T) {
  const { claim, B, r } = T,
    W = Object.values(WALL);
  const put = (x, z, w, h, wall, crown, o = {}) => {
    if (claim(x, z, o.ry || 0, w * 1.18, w * 1.18, { gap: 120 }))
      B.at(x, 0, z, o.ry || 0, 1, () => tower(T, { w, h, wall: WALL[wall], crown, trim: o.trim, style: o.style, tiers: o.tiers, lit: o.lit }));
  };
  const TWO = [[1, 0.72], [0.74, 0.28]],
    ONE = [[1, 1]];
  // downtown, inside the lap
  put(1720, 760, 150, 430, 'indigo', 'spire');
  put(1500, 900, 120, 300, 'plum', 'dome', { tiers: TWO, trim: TRIM.blush, style: ARCH });
  put(1930, 900, 130, 330, 'teal', 'halo', { tiers: TWO, trim: TRIM.mint });
  put(1700, 1040, 110, 230, 'rose', 'garden', { tiers: ONE, trim: TRIM.blush, style: FRENCH });
  put(1540, 640, 110, 250, 'blue', 'tank', { tiers: ONE });
  put(2220, 800, 120, 270, 'mauve', 'ears', { tiers: TWO });
  put(2440, 960, 110, 215, 'indigo', 'tank', { tiers: ONE, style: SASH });
  put(2360, 560, 120, 240, 'plum', 'garden', { tiers: ONE, trim: TRIM.blush });
  put(900, 620, 120, 260, 'blue', 'dome', { tiers: TWO });
  put(1140, 520, 110, 225, 'rose', 'tank', { tiers: ONE, trim: TRIM.blush, style: ARCH });
  put(700, 420, 110, 210, 'mauve', 'slope', { tiers: ONE, style: SASH });
  put(2760, 1080, 120, 230, 'teal', 'slope', { tiers: ONE, trim: TRIM.mint });
  put(2860, 420, 110, 200, 'indigo', 'garden', { tiers: ONE });
  // round the cat clock, seen all the way down Main Street
  put(4080, -380, 140, 390, 'plum', 'spire');
  put(4180, 210, 130, 310, 'indigo', 'dome', { tiers: TWO });
  put(3820, -470, 120, 250, 'blue', 'tank', { tiers: ONE });
  put(4400, -160, 130, 440, 'teal', 'halo', { trim: TRIM.mint });
  put(3560, -330, 110, 200, 'mauve', 'garden', { tiers: ONE });
  // between Noodle Lane and the canal houses
  put(1180, 2330, 110, 235, 'indigo', 'ears', { tiers: TWO });
  put(1330, 2680, 110, 200, 'plum', 'garden', { tiers: ONE, trim: TRIM.blush });
  put(1120, 1830, 110, 215, 'teal', 'tank', { tiers: ONE, trim: TRIM.mint });
  // beyond the planetarium
  put(4400, 2960, 130, 300, 'plum', 'dome', { tiers: TWO, trim: TRIM.blush });
  put(4560, 3330, 120, 230, 'blue', 'garden', { tiers: ONE });
  put(4400, 3700, 130, 340, 'indigo', 'spire', { tiers: TWO });
  put(3980, 4260, 120, 240, 'mauve', 'tank', { tiers: ONE, style: SASH });
  // behind the arcade corner
  put(2350, 2230, 130, 330, 'plum', 'halo', { tiers: TWO, trim: TRIM.blush });
  put(2620, 2080, 120, 270, 'blue', 'spire', { tiers: TWO });
  put(2140, 2030, 110, 220, 'mauve', 'tank', { tiers: ONE, style: SASH });
  put(2860, 2320, 110, 210, 'indigo', 'garden', { tiers: ONE });
  put(2080, 1860, 100, 190, 'rose', 'slope', { tiers: ONE, trim: TRIM.blush, style: ARCH });
  // skyline districts all round, open towards the bay
  B.lo = true;
  const far = [
    [-300, -900, 1.0], [700, -1000, 1.25], [1700, -950, 0.95], [2700, -900, 1.2], [5900, 0, 1.3], [5950, 900, 1.0], [5900, 1800, 1.35],
    [5500, 2900, 1.1], [4500, 3000, 0.95], [4700, 4000, 1.2], [3700, 4700, 1.0], [2500, 4900, 1.25], [1300, 4600, 1.0], [300, 4000, 1.2],
    [-300, 3000, 1.0], [-1200, 2700, 1.25], [-1900, 1900, 1.0], [-2100, 900, 1.3], [-1700, -100, 1.0],
  ];
  const crowns = ['spire', 'tank', 'dome', 'slope', 'halo', 'tank', 'garden'];
  far.forEach(([x, z, k], n) => {
    for (let q = 0; q < 6; q++) {
      const a = q * 2.4 + n,
        d = q ? 120 + q * 46 : 0,
        w = 118 + r() * 40,
        h = (q ? 380 - q * 38 : 470) * k * (0.85 + r() * 0.3),
        px = x + Math.cos(a) * d * 1.5,
        pz = z + Math.sin(a) * d * 1.5;
      if (claim(px, pz, 0.2 * (n % 3), w * 1.05, w * 1.05, { gap: 260 }))
        B.at(px, 0, pz, 0.2 * (n % 3), 1, () =>
          tower(T, {
            w,
            h,
            wall: mix(W[(n + (q > 2 ? 2 : 0)) % 6], '#5a4a98', 0.35),
            trim: '#9a8cd0',
            crown: crowns[(n * 3 + q) % 7],
            far: true,
            lit: 0.5,
            tiers:
              q % 3 === 0
                ? [[1, 0.7], [0.72, 0.3]]
                : [[1, 1]],
          }),
        );
    }
  });
  B.lo = false;
}

/** Lamps, planters, benches, parked vans and other small things on the pavements. */
function street(T) {
  const { B, ctx, side, half, r } = T,
    N = ctx.N,
    C = ['#e8588e', '#4f9fa8', '#e8a856', '#8a6fd0'];
  const busy = (i) => ctx.inZone(i, null, 13),
    put = (i, l, fn, turn = 0) => {
      if (busy(i)) return;
      const p = side(i, l);
      T.small(() => B.at(p.x, 0, p.z, p.ry + turn, 1, () => fn(T)));
    };
  // turn arrows on the outside of the bends [first sample, side], with a clear view on the way up to them; posts of item gates
  const arrows = [[216, -1], [323, -1], [394, 1], [508, 1], [616, -1], [852, -1], [908, 1], [1016, -1], [1101, -1]],
    gates = [221, 441, 638, 834, 1054, ...LANE_STRINGS, ...FAIR_STRINGS];
  const free = (i, s) => gates.every((g) => Math.abs(g - i) > 11) && arrows.every(([a, side]) => side !== s || i < a - 12 || i > a + 18);
  for (let i0 = 40, k = 0; i0 < N - 40; i0 += 13, k++) {
    const s = k % 2 ? 1 : -1,
      i = [0, 3, -3, 5, -5].map((d) => i0 + d).find((q) => free(q, s));
    if (!i || (s > 0 && i > 598 && i < 776) || (s < 0 && i > 226 && i < 326)) continue;
    put(i, s * (half + 48), (q) => lamp(q));
  }
  // [sample, lateral beyond the road edge, what]
  const things = [
    [48, -84, (q) => van(q, C[0], 6)],
    [62, 88, (q) => planter(q, 1.1, true)],
    [66, 88, bench],
    [70, 88, (q) => planter(q, 1.1, true)],
    [204, 86, (q) => van(q, C[1], 7)],
    [
      232,
      92,
      (q) => {
        for (let k = 0; k < 3; k++) {
          q.B.box('#8a5f84', 24, 20, 20, k * 27 - 30, 0, (k % 2) * 6);
        }
        q.B.box('#a5728e', 22, 18, 18, -16, 20, 2);
        sitCat(q.B, '#f4e4ec', -16, 38, 2, 0.4, 1.1);
      },
    ],
    [262, 88, hydrant],
    [288, 86, (q) => van(q, C[3], 0)],
    [312, 88, (q) => vending(q, '#4f9fa8')],
    [314, 88, (q) => vending(q, '#e8588e')],
    [350, 88, bench],
    [366, 84, (q) => stall(q, ['#e2608f', '#f7e6ee'], 0)],
    [380, -90, (q) => vending(q, '#e8588e')],
    [395, 88, (q) => planter(q, 1)],
    [398, 88, hydrant],
    [412, -84, (q) => stall(q, ['#e8a856', '#fff2e0'], 0)],
    [432, 86, (q) => van(q, C[2], 0)],
    [452, -90, bench],
    [484, 90, (q) => vending(q, '#8a6fd0')],
    [486, 90, (q) => vending(q, '#4f9fa8')],
    [508, -86, (q) => van(q, C[0], 1)],
    [530, 88, (q) => bollards(q, 5)],
    [556, -90, (q) => planter(q, 1.2, true)],
    [560, -90, bench],
    [586, -84, (q) => van(q, C[1], 3)],
    [712, -90, bench],
    [716, -90, (q) => planter(q, 1)],
    [748, -86, (q) => van(q, C[3], 2)],
    [800, -92, (q) => planter(q, 1, true)],
    [812, 90, bench],
    [815, 90, hydrant],
    [846, -86, (q) => van(q, C[2], 5)],
    [872, 90, (q) => planter(q, 1.1)],
    [896, -90, bench],
    [918, 86, (q) => van(q, C[1], 7)],
    [936, -92, (q) => planter(q, 1, true)],
    [956, -88, (q) => vending(q, '#e8588e')],
    [984, -86, (q) => van(q, C[0], 6)],
    [1022, -90, bench],
    [1026, -90, (q) => planter(q, 1)],
    [1058, -90, (q) => bollards(q, 5)],
    [1092, -86, (q) => stall(q, ['#4f9fa8', '#eef6f4'], 3)],
    [1124, -90, (q) => vending(q, '#8a6fd0')],
    [1150, -86, (q) => van(q, C[3], 4)],
  ];
  for (const [i, l, fn] of things) put(i, Math.sign(l) * (half + Math.abs(l)), fn);
}
