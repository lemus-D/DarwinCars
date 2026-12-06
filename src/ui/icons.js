// Item icons as inline SVG: thick ink outline, flat fills, same language as the rest of the UI.
const INK = '#161a2e';
const wrap = (body) => `<svg viewBox="0 0 64 64" aria-hidden="true" stroke="${INK}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

const flame = (dx = 0, dy = 0, s = 1) =>
  `<g transform="translate(${dx} ${dy}) scale(${s})"><path d="M32 6c10 12 18 20 18 32a18 18 0 0 1-36 0c0-7 4-12 8-16 0 6 3 9 6 9-2-9 0-17 4-25z" fill="#ff7a1a"/>` +
  `<path d="M32 30c5 6 8 9 8 14a8 8 0 0 1-16 0c0-4 3-7 4-9 1 3 2 4 4 4-1-4-1-6 0-9z" fill="#ffd23f" stroke-width="3"/></g>`;

export const ICONS = {
  // mushroom-free turbo: a chunky rocket
  turbo: wrap(
    `<path d="M20 44l-8 10 14-4z" fill="#ffd23f"/><path d="M44 20l10-8-4 14z" fill="#ffd23f"/>` +
    `<path d="M14 50c4-14 14-30 38-38-4 24-24 34-38 38z" fill="#ef4136"/>` +
    `<circle cx="38" cy="26" r="6" fill="#bfe6ff"/><path d="M14 50l8-8" stroke-width="3"/>`),
  oil: wrap(
    `<ellipse cx="32" cy="50" rx="24" ry="8" fill="#3a3550"/>` +
    `<path d="M32 6c8 12 16 20 16 30a16 16 0 0 1-32 0c0-10 8-18 16-30z" fill="#2b2740"/>` +
    `<path d="M24 34c0-5 3-9 6-13" stroke="#8f86c9" stroke-width="4" fill="none"/>`),
  zap: wrap(
    `<circle cx="32" cy="32" r="26" fill="#7fe0ff"/>` +
    `<path d="M36 8L18 36h12l-4 20 20-30H34z" fill="#ffd23f"/>`),
  triple: wrap(flame(-14, 10, 0.7) + flame(14, 10, 0.7) + flame(0, -2, 0.8)),
};

export const ITEM_ORDER = Object.keys(ICONS);
