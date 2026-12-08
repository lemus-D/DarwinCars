// Item icons: inline SVG, one family. Plum outline, soft pastel fills, a white glint on every piece.
// Drawn on a 64 grid, designed to read at 48px.
const INK = '#4a2d5c';
const wrap = (body) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="${INK}" stroke-width="3.6" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
const glint = (d, w = 3.4) => `<path d="${d}" fill="none" stroke="#fff" stroke-width="${w}"/>`;
const bolt = (fill = '#ffe36e', sw = 3) => `<path d="M35 8 18 35h11l-3 21 20-29H34z" fill="${fill}" stroke-width="${sw}"/>`;

export const ICONS = {
  // Turbo: a candy rocket flying up and to the right
  turbo: wrap(
    `<path d="M14 50c-2-6 0-9 4-10l6 6c-1 4-4 6-10 4z" fill="#ffe36e"/>` +
    `<path d="M26 40 20 26c-3 1-6 4-7 8l7 8zM38 44l14-10c-1-3-4-5-7-6l-8 8z" fill="#7fe0c0"/>` +
    `<path d="M22 44C20 30 30 12 52 10c-2 22-14 32-30 34z" fill="#ff8fc7"/>` +
    `<circle cx="39" cy="25" r="6.5" fill="#fff"/>` +
    glint('M30 34c1-4 3-7 6-10', 3)),
  // Triple: three little boost orbs
  triple: wrap(
    [[20, 20], [44, 20], [32, 43]].map(([x, y]) =>
      `<circle cx="${x}" cy="${y}" r="13" fill="#ffb38a"/>` +
      `<path d="M${x + 2} ${y - 8}l-7 9h5l-2 7 8-10h-5z" fill="#ffe36e" stroke-width="2.6"/>`).join('')),
  // Oil: a glossy puddle with a rainbow sheen
  oil: wrap(
    `<path d="M10 40c-2-9 6-14 12-13 2-8 14-11 20-5 7-1 14 4 12 12 5 4 3 14-7 15-6 4-14 3-20 0-9 2-19-2-17-9z" fill="#6b4887"/>` +
    `<path d="M22 38c4 4 10 5 16 3" fill="none" stroke="#7fe0c0" stroke-width="3.4"/>` +
    `<path d="M34 33c4 1 8 0 11-3" fill="none" stroke="#ff8fc7" stroke-width="3.4"/>` +
    glint('M19 31c1-3 4-5 7-6', 3.2)),
  // Zap: a crackling sky orb
  zap: wrap(
    `<path d="M32 3v6M32 55v6M3 32h6M55 32h6M11 11l4 4M49 49l4 4M53 11l-4 4M15 49l-4 4" fill="none" stroke-width="3.2"/>` +
    `<circle cx="32" cy="32" r="21" fill="#8fd3ff"/>` +
    bolt() +
    glint('M17 26c1-5 4-9 9-11')),
  // Bubble: a shiny soap bubble
  bubble: wrap(
    `<circle cx="32" cy="33" r="23" fill="#dff2ff"/>` +
    `<path d="M16 38c3 8 11 12 19 10" fill="none" stroke="#b9a2ff" stroke-width="3.4"/>` +
    glint('M17 27c1-6 5-10 11-12', 4) +
    `<circle cx="42" cy="22" r="2.6" fill="#fff" stroke="none"/>`),
  // Bee: a round, smiling bee
  bee: wrap(
    `<ellipse cx="22" cy="19" rx="9" ry="12" transform="rotate(-25 22 19)" fill="#fff"/>` +
    `<ellipse cx="42" cy="19" rx="9" ry="12" transform="rotate(25 42 19)" fill="#fff"/>` +
    `<ellipse cx="32" cy="37" rx="19" ry="17" fill="#ffe36e"/>` +
    `<path d="M24 22c-2 10-2 20 0 29M40 22c2 10 2 20 0 29" fill="none" stroke="${INK}" stroke-width="5.5"/>` +
    `<circle cx="26" cy="35" r="2.5" fill="${INK}" stroke="none"/><circle cx="38" cy="35" r="2.5" fill="${INK}" stroke="none"/>` +
    `<path d="M29 41c2 2 4 2 6 0" fill="none" stroke-width="2.6"/>` +
    `<path d="M32 54v5" stroke-width="3.4"/>`),
  // Magnet: a bubblegum horseshoe with white tips
  magnet: wrap(
    `<path d="M15 46V30a17 17 0 0 1 34 0v16" fill="none" stroke-width="22"/>` +
    `<path d="M15 46V30a17 17 0 0 1 34 0v16" fill="none" stroke="#ff8fc7" stroke-width="14.5"/>` +
    `<path d="M9.5 46h11v8h-11zM43.5 46h11v8h-11z" fill="#fff"/>` +
    glint('M21 36c0-6 4-11 10-12', 3.2) +
    `<path d="M7 18l4 3M57 18l-4 3M32 4v5" fill="none" stroke-width="3"/>`),
  // Rain cloud: a grumpy lilac cloud with drops
  cloud: wrap(
    `<path d="M18 40a10 10 0 0 1-1-20 13 13 0 0 1 25-3 11 11 0 0 1 6 23z" fill="#d9ccff"/>` +
    `<path d="M24 25c0-3 2-5 5-6" fill="none" stroke="#fff" stroke-width="3.2"/>` +
    `<path d="M26 31l5 2M44 31l-5 2" fill="none" stroke-width="2.8"/>` +
    `<circle cx="28" cy="35" r="1.8" fill="${INK}" stroke="none"/><circle cx="40" cy="35" r="1.8" fill="${INK}" stroke="none"/>` +
    `<path d="M16 48c-2 3-2 5 0 6 2-1 2-3 0-6zM30 50c-2 3-2 5 0 6 2-1 2-3 0-6zM44 48c-2 3-2 5 0 6 2-1 2-3 0-6z" fill="#8fd3ff" stroke-width="3"/>`),
  // Boom Bomb: a round plum bomb with a pink band and a sparkling fuse
  bomb: wrap(
    `<path d="M38 14c2-5 6-7 10-6" fill="none" stroke-width="3.2"/>` +
    `<path d="M50 4l1 4 4 1-4 1-1 4-1-4-4-1 4-1z" fill="#ffe36e" stroke-width="2.4"/>` +
    `<rect x="29" y="12" width="12" height="8" rx="2" fill="#ffe36e" transform="rotate(20 35 16)"/>` +
    `<circle cx="30" cy="38" r="20" fill="#6b4887"/>` +
    `<path d="M11 40c6 5 32 5 38 0" fill="none" stroke="#ff8fc7" stroke-width="4.5"/>` +
    `<circle cx="24" cy="34" r="2.6" fill="#fff" stroke="none"/><circle cx="35" cy="34" r="2.6" fill="#fff" stroke="none"/>` +
    glint('M17 30c1-4 4-7 8-8', 3.2)),
  // Sugar Rush: a swirly rainbow lollipop
  rush: wrap(
    `<path d="M32 40v20" stroke-width="5"/><path d="M32 40v20" stroke="#fff8fc" stroke-width="2"/>` +
    `<circle cx="32" cy="25" r="20" fill="#ffe36e"/>` +
    `<path d="M32 25m-14 0a14 14 0 0 1 28 0" fill="none" stroke="#ff8fc7" stroke-width="5"/>` +
    `<path d="M32 25m-8 0a8 8 0 0 0 16 0" fill="none" stroke="#7fe0c0" stroke-width="5"/>` +
    `<circle cx="32" cy="25" r="3" fill="#8fd3ff" stroke-width="2.4"/>` +
    glint('M17 18c2-4 5-7 9-8', 3.2)),
  // Boing Spring: a mint coil with a pink pad on top
  spring: wrap(
    `<rect x="14" y="50" width="36" height="8" rx="3" fill="#b9a2ff"/>` +
    `<path d="M18 48 46 42M18 40l28-6M18 32l28-6M18 24l28-6" fill="none" stroke-width="9"/>` +
    `<path d="M18 48 46 42M18 40l28-6M18 32l28-6M18 24l28-6" fill="none" stroke="#7fe0c0" stroke-width="4.5"/>` +
    `<rect x="12" y="8" width="40" height="10" rx="4" fill="#ff8fc7"/>` +
    glint('M17 12h12', 3)),
};

export const ITEM_ORDER = ['turbo', 'triple', 'oil', 'zap', 'bubble', 'bee', 'magnet', 'cloud', 'bomb', 'rush', 'spring'];
