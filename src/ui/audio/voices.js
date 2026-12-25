// What the ten racers "say": tiny made-up words, sung by a buzzing throat (source) through a moving mouth (formants).
// Each animal has its own size of mouth, pitch and manner, so you can tell who just got hit without looking.
import { SR, buf, filter, rng, fadeOut } from './synth.js';

// mouth shapes for a grown-up human: the three resonances in Hz; small animals scale them up, big ones down
const V = { i: [300, 2250, 3000], e: [470, 1900, 2600], a: [800, 1280, 2600], o: [480, 850, 2500], u: [330, 740, 2300], m: [250, 950, 2100], r: [420, 1200, 1600] };
const LV = { m: [0.45, 0.6, 0.3], u: [1, 0.6, 0.16], o: [1, 0.9, 0.3] }; // closed mouths let less treble out
const OPEN = [1, 1.6, 1.1];
/** Smooth curve through equally spaced points; u runs 0..1. */
const along = (p, u) => { const x = Math.min(0.99999, Math.max(0, u)) * (p.length - 1), i = x | 0, k = x - i, s = k * k * (3 - 2 * k); return p[i] + ((p[i + 1] ?? p[i]) - p[i]) * s; };

/**
 * One syllable added to `out`. f: pitches in Hz, v: mouth shapes ('miau'), both spread evenly over dur.
 * breath: air noise; rough: [Hz, depth] croak; vib: [Hz, depth]; pure: 0-1 how flute-like (owls); atk, rel in seconds.
 */
function syllable(out, size, { at = 0, dur, f, v, a = 1, breath = 0.05, rough, vib, pure = 0, atk = 0.018, rel = 0.07, seed = 1 }) {
  const n = Math.round(dur * SR), i0 = Math.round(at * SR), r = rng(seed * 31 + n), m = [...v];
  const fs = [0, 1, 2].map((k) => ({ hz: m.map((c) => V[c][k] * size), lv: m.map((c) => (LV[c] || OPEN)[k]), bp: filter('bp', 900, 4), g: 0 }));
  const bed = filter('lp', 900, 0.6);
  let ph = 0, soft = 0, jit = 0, hz = f[0], cr = 0, cg = 1, cs = 1;
  for (let i = 0; i < n && i + i0 < out.length; i++) {
    const t = i / SR, u = i / n;
    if (i % 16 === 0) {
      jit = jit * 0.9 + (r() - 0.5) * 0.004; // no throat is perfectly steady
      hz = along(f, u) * (1 + jit + (vib ? vib[1] * u * Math.sin(6.283 * vib[0] * t) : 0));
      for (const x of fs) { const c = along(x.hz, u); x.bp.set(c, c / Math.max(80 + 0.07 * c, hz * 0.32)); x.g = along(x.lv, u); }
      bed.set(hz * 1.6, 0.6);
    }
    const d = hz / SR;
    ph += d; if (ph >= 1) ph -= 1;
    // band-limited saw, softened into a glottal buzz
    let s = 2 * ph - 1;
    if (ph < d) { const x = ph / d; s -= x + x - x * x - 1; } else if (ph > 1 - d) { const x = (ph - 1) / d; s -= x * x + x + x + 1; }
    soft += (s - soft) * Math.min(1, (6.283 * (hz * 2.2 + 500)) / SR);
    if (rough) { cr += rough[0] / SR; if (cr >= 1) { cr -= 1; cg = 0.75 + 0.5 * r(); } cs += ((1 - rough[1] + rough[1] * 1.6 * cg * Math.exp(-cr * 4)) - cs) * 0.02; }
    const air = (r() * 2 - 1) * breath, src = soft * cs + air * (0.5 + 0.5 * cs);
    let y = bed(soft * cs) * (0.35 + pure) + Math.sin(6.283 * ph) * pure;
    for (const x of fs) y += x.bp(src) * x.g * (1.3 - pure);
    const e = Math.min(1, t / atk) * Math.min(1, (dur - t) / rel);
    out[i + i0] += y * a * e * e * (3 - 2 * e);
  }
}
/** A word: syllables one after another, evened out so all racers speak equally loud. */
function say(size, ...parts) {
  const x = buf(Math.max(...parts.map((p) => (p.at || 0) + p.dur)) + 0.03);
  parts.forEach((p, i) => syllable(x, size, { seed: i + 1, ...p }));
  // loudest 50 ms, with the ear's lower sensitivity to bass taken into account
  const ear = filter('hp', 280, 0.6); let e = 0, top = 0;
  for (let i = 0; i < x.length; i++) { const y = ear(x[i]); e += (y * y - e) / (0.05 * SR); if (e > top) top = e; }
  const k = 0.3 / Math.sqrt(top || 1);
  for (let i = 0; i < x.length; i++) x[i] = Math.tanh(x[i] * k * 1.1) * 0.9;
  return { ch: [fadeOut(x, 0.02)] };
}
const word = (vol, size, ...takes) => ({ vol, n: takes.length, vary: 0.7, rev: 0.12, make: (v) => say(size, ...takes[v % takes.length]) });
/** Raccoon chatter: quick little barks, each a bit higher (or lower) than the last. */
const chitter = (n, from, to, gap = 0.062) => Array.from({ length: n }, (_, i) => { const f = from * (to / from) ** (i / (n - 1)); return { at: i * gap, dur: 0.052, f: [f * 0.8, f * 1.3, f * 0.75], v: i % 2 ? 'ae' : 'ea', atk: 0.005, rel: 0.024, breath: 0.25, rough: [130, 0.45], a: i % 2 ? 0.8 : 1 }; });

export const VOICES = {
  // frog: "rib-BIT!", a croak that turns into a chirp
  ribbit_yay: word(0.58, 1.2,
    [{ dur: 0.14, f: [185, 235], v: 'uo', rough: [58, 0.95], rel: 0.04 }, { at: 0.16, dur: 0.22, f: [250, 430, 700], v: 'oae', rough: [74, 0.7], atk: 0.008 }],
    [{ dur: 0.09, f: [230, 280], v: 'oa', rough: [66, 0.95], rel: 0.03 }, { at: 0.11, dur: 0.09, f: [270, 330], v: 'oa', rough: [70, 0.9], rel: 0.03 }, { at: 0.22, dur: 0.2, f: [330, 560, 880], v: 'oei', rough: [84, 0.5], a: 0.5 }]),
  ribbit_ow: word(0.58, 1.2,
    [{ dur: 0.36, f: [520, 430, 210, 130], v: 'aaou', rough: [64, 0.8], atk: 0.006 }],
    [{ dur: 0.12, f: [600, 420], v: 'ea', atk: 0.006, rel: 0.03, a: 0.45 }, { at: 0.12, dur: 0.26, f: [240, 200, 120], v: 'oou', rough: [44, 0.97] }]),
  // penguin: a nasal toot that breaks into a squeak
  pip_yay: word(0.54, 1.4,
    [{ dur: 0.15, f: [400, 510, 470], v: 'aea', rel: 0.04, rough: [95, 0.35] }, { at: 0.17, dur: 0.2, f: [760, 1120, 1020], v: 'eei', atk: 0.01, a: 0.6 }],
    [{ dur: 0.11, f: [470, 560], v: 'ae', rel: 0.03, rough: [95, 0.35] }, { at: 0.13, dur: 0.11, f: [540, 640], v: 'ae', rel: 0.03, rough: [95, 0.35] }, { at: 0.26, dur: 0.17, f: [700, 1250, 1150], v: 'aei', a: 0.6 }]),
  pip_ow: word(0.54, 1.4,
    [{ dur: 0.36, f: [860, 900, 560, 380], v: 'eeaa', rough: [88, 0.45], atk: 0.008 }],
    [{ dur: 0.1, f: [980, 760], v: 'ie', rel: 0.03, atk: 0.006, a: 0.6 }, { at: 0.12, dur: 0.24, f: [470, 440, 330], v: 'aao', rough: [80, 0.6] }]),
  // bunny: a high "wee!"
  clover_yay: word(0.49, 1.65,
    [{ dur: 0.32, f: [760, 1240, 1170, 1400], v: 'uiii', breath: 0.05, vib: [13, 0.03] }],
    [{ dur: 0.1, f: [820, 1180], v: 'ui', rel: 0.04 }, { at: 0.13, dur: 0.23, f: [980, 1460, 1330], v: 'uii', breath: 0.05 }]),
  clover_ow: word(0.49, 1.65,
    [{ dur: 0.2, f: [1300, 1430, 800], v: 'iiu', atk: 0.005, breath: 0.07 }],
    [{ dur: 0.38, f: [1250, 1450, 1050, 680], v: 'eieu', vib: [16, 0.05], breath: 0.1 }]),
  // fox: "yip-yap!"
  ziggy_yay: word(0.56, 1.28,
    [{ dur: 0.13, f: [480, 940, 600], v: 'iaa', atk: 0.007, rel: 0.045, breath: 0.16 }, { at: 0.16, dur: 0.17, f: [560, 1080, 700], v: 'iae', atk: 0.007, breath: 0.16 }],
    [{ dur: 0.34, f: [450, 720, 980, 620], v: 'iaau', breath: 0.12, rough: [120, 0.25] }]),
  ziggy_ow: word(0.56, 1.28,
    [{ dur: 0.34, f: [860, 960, 660, 400], v: 'aaou', atk: 0.006, breath: 0.14 }],
    [{ dur: 0.09, f: [900, 1050, 800], v: 'iai', rel: 0.03, atk: 0.005 }, { at: 0.105, dur: 0.09, f: [800, 930, 700], v: 'iai', rel: 0.03, atk: 0.005 }, { at: 0.21, dur: 0.2, f: [720, 800, 430], v: 'iau', atk: 0.006 }]),
  // cat: "mew!"
  mochi_yay: word(0.53, 1.4,
    [{ dur: 0.4, f: [540, 740, 860, 680], v: 'miaau', atk: 0.03 }],
    [{ dur: 0.17, f: [420, 500], v: 'mr', rough: [31, 0.85], rel: 0.03 }, { at: 0.17, dur: 0.24, f: [620, 960, 900], v: 'mie' }]),
  mochi_ow: word(0.53, 1.4,
    [{ dur: 0.42, f: [820, 900, 620, 420], v: 'maaou', rough: [60, 0.3], atk: 0.012 }],
    [{ dur: 0.24, f: [980, 1080, 600], v: 'iau', atk: 0.006, breath: 0.12 }]),
  // owl: "hoo-HOO!", nearly a flute
  hoot_yay: word(0.66, 1,
    [{ dur: 0.15, f: [370, 400, 385], v: 'uu', pure: 0.7, breath: 0.22, atk: 0.03 }, { at: 0.2, dur: 0.3, f: [440, 530, 510, 470], v: 'uouu', pure: 0.7, breath: 0.22, atk: 0.03, rel: 0.1 }],
    [{ dur: 0.1, f: [380, 400], v: 'uu', pure: 0.7, breath: 0.2, rel: 0.04 }, { at: 0.13, dur: 0.1, f: [430, 460], v: 'uu', pure: 0.7, breath: 0.2, rel: 0.04 }, { at: 0.26, dur: 0.26, f: [500, 620, 580], v: 'uou', pure: 0.7, breath: 0.2 }]),
  hoot_ow: word(0.66, 1,
    [{ dur: 0.45, f: [600, 560, 420, 310], v: 'uoou', pure: 0.6, breath: 0.25, vib: [11, 0.08] }],
    [{ dur: 0.26, f: [430, 760, 360], v: 'uou', pure: 0.6, breath: 0.25, atk: 0.01 }]),
  // raccoon: chitter-chatter
  bandit_yay: word(0.55, 1.3, chitter(5, 520, 860), [...chitter(3, 560, 700), { at: 0.2, dur: 0.18, f: [620, 1000, 860], v: 'eai', breath: 0.2, rough: [130, 0.35] }]),
  bandit_ow: word(0.55, 1.3, [...chitter(4, 860, 560), { at: 0.25, dur: 0.17, f: [480, 420, 260], v: 'aou', rough: [70, 0.7], breath: 0.2 }], [{ dur: 0.3, f: [780, 860, 520, 330], v: 'eaao', rough: [110, 0.6], breath: 0.25, atk: 0.006 }]),
  // panda: cuddly, mouth mostly closed
  bao_yay: word(0.68, 0.95,
    [{ dur: 0.42, f: [160, 190, 275, 225], v: 'mmaao', atk: 0.03, rel: 0.1 }],
    [{ dur: 0.17, f: [185, 240], v: 'mum', atk: 0.025 }, { at: 0.2, dur: 0.24, f: [225, 310, 260], v: 'mom', atk: 0.02 }]),
  bao_ow: word(0.68, 0.95,
    [{ dur: 0.27, f: [255, 210, 130], v: 'uom', breath: 0.16, atk: 0.008 }],
    [{ dur: 0.42, f: [270, 250, 190, 145], v: 'momu', atk: 0.02, vib: [7, 0.05], breath: 0.1 }]),
  // hippo: "bwoh-hoh", a tuba with a tummy
  rumble_yay: word(0.74, 0.66,
    [{ dur: 0.28, f: [68, 118, 104], v: 'uoo', atk: 0.012, rough: [34, 0.25] }, { at: 0.3, dur: 0.26, f: [105, 150, 112], v: 'oao', rough: [34, 0.25] }],
    [{ dur: 0.46, f: [72, 105, 165, 125], v: 'uooa', atk: 0.015, rough: [30, 0.3] }]),
  rumble_ow: word(0.74, 0.66,
    [{ dur: 0.46, f: [150, 128, 88, 58], v: 'aoou', rough: [26, 0.5], atk: 0.008 }],
    [{ dur: 0.3, f: [86, 135, 70], v: 'uau', rough: [30, 0.4], atk: 0.008, breath: 0.12 }]),
  // turtle: in no hurry at all
  shelby_yay: word(0.66, 0.98,
    [{ dur: 0.58, f: [150, 175, 235, 215], v: 'uoou', atk: 0.05, rel: 0.14, vib: [5.5, 0.03], breath: 0.07 }],
    [{ dur: 0.54, f: [165, 225, 200, 170], v: 'ieaa', atk: 0.04, rel: 0.14, breath: 0.07 }]),
  shelby_ow: word(0.66, 0.98,
    [{ dur: 0.58, f: [225, 215, 165, 118], v: 'oouu', atk: 0.02, rel: 0.14, vib: [6, 0.05], breath: 0.07 }],
    [{ dur: 0.2, f: [195, 185], v: 'uo', atk: 0.02 }, { at: 0.26, dur: 0.3, f: [160, 135, 115], v: 'oou', rel: 0.12 }]),
};
