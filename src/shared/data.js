// Characters, kart skins and tracks.

export const CHARACTERS = [
  { id: 'ziggy', name: 'Ziggy', species: 'Fox', face: '#ff8a3d', accent: '#fff3e6', dark: '#3b2416', ears: 'pointy', earInner: '#ffd2b0', muzzle: true },
  { id: 'bao', name: 'Bao', species: 'Panda', face: '#ffffff', accent: '#ffffff', dark: '#222222', ears: 'round', earColor: '#222222', patches: true },
  { id: 'ribbit', name: 'Ribbit', species: 'Frog', face: '#5cc85a', accent: '#e9ffd9', dark: '#1d4d1c', ears: 'frog', bigSmile: true },
  { id: 'bolt', name: 'Bolt', species: 'Robot', face: '#9fb3c8', accent: '#ffd23f', dark: '#26323f', ears: 'antenna', square: true },
  { id: 'pip', name: 'Pip', species: 'Penguin', face: '#2b2f3a', accent: '#ffffff', dark: '#111111', ears: 'none', beak: true, whiteFace: true },
  { id: 'rexy', name: 'Rexy', species: 'Dino', face: '#9b6bff', accent: '#ffd6f0', dark: '#2a1650', ears: 'spikes', spikeColor: '#ffcf3f', snout: true },
  { id: 'mochi', name: 'Mochi', species: 'Cat', face: '#ffb3c7', accent: '#ffffff', dark: '#4a2030', ears: 'pointy', earInner: '#ff7fa0', whiskers: true },
  { id: 'hoot', name: 'Hoot', species: 'Owl', face: '#8d6e4f', accent: '#f5deb3', dark: '#2e2216', ears: 'tufts', bigEyes: true, beak: true },
];

export const SKINS = [
  { id: 'cherry', name: 'Cherry', base: '#e63946', trim: '#ffffff', pattern: 'solid' },
  { id: 'ocean', name: 'Ocean', base: '#1d7fe0', trim: '#bde0ff', pattern: 'stripes' },
  { id: 'lime', name: 'Lime Zest', base: '#7ed321', trim: '#ffffff', pattern: 'polka' },
  { id: 'sunset', name: 'Sunset', base: '#ff7a00', trim: '#ff2d95', pattern: 'gradient' },
  { id: 'flames', name: 'Hot Rod', base: '#1b1b1f', trim: '#ff8c00', pattern: 'flames' },
  { id: 'checker', name: 'Checkers', base: '#ffffff', trim: '#111111', pattern: 'checker' },
  { id: 'galaxy', name: 'Galaxy', base: '#2a1155', trim: '#8f6bff', pattern: 'galaxy' },
  { id: 'gold', name: 'Gold Rush', base: '#f2c230', trim: '#fff6c8', pattern: 'shine' },
  { id: 'bubblegum', name: 'Bubblegum', base: '#ff8fd0', trim: '#7ff3ff', pattern: 'stripes' },
  { id: 'camo', name: 'Jungle', base: '#4f6b3a', trim: '#2f4224', pattern: 'camo' },
];

// Tracks: closed loop of control points (smoothed into a spline), road width, theme.
export const TRACKS = [
  {
    id: 'meadow', name: 'Sunny Meadow', blurb: 'Wide and friendly. Great first race.',
    width: 210, grip: 10,
    points: [[0, 0], [800, -60], [1500, 0], [1900, 300], [1900, 800], [1500, 1100], [1000, 1000], [700, 1220], [200, 1150], [-200, 800], [-260, 300]],
    boostPads: [0.12, 0.62],
    itemRows: [0.3, 0.55, 0.85],
    theme: {
      bg: '#6cc24a', bgDot: '#5db23c', road: '#5b5f66', roadLine: '#f4f4f4', curbA: '#e63946', curbB: '#ffffff',
      decor: ['tree', 'tree', 'flower', 'bush'],
    },
  },
  {
    id: 'canyon', name: 'Dusty Canyon', blurb: 'Twisty desert switchbacks.',
    width: 180, grip: 9,
    points: [[0, 0], [600, -100], [1100, 100], [1450, -200], [1950, -150], [2250, 250], [1950, 650], [1450, 620], [1220, 920], [1520, 1230], [1050, 1560], [450, 1460], [220, 1000], [-200, 820], [-320, 320]],
    boostPads: [0.08, 0.47, 0.78],
    itemRows: [0.22, 0.5, 0.72, 0.92],
    theme: {
      bg: '#e8b86d', bgDot: '#d9a65a', road: '#9a7552', roadLine: '#ffe9c2', curbA: '#ff7f2a', curbB: '#fff3dc',
      decor: ['cactus', 'rock', 'cactus', 'skull'],
    },
  },
  {
    id: 'frosty', name: 'Frosty Peaks', blurb: 'Slippery ice. Drift early!',
    width: 190, grip: 4.5,
    points: [[0, 0], [700, 0], [1100, -300], [1600, -300], [1850, 100], [1560, 450], [1800, 820], [1420, 1180], [900, 1120], [760, 760], [470, 760], [300, 1060], [-120, 920], [-320, 420]],
    boostPads: [0.1, 0.56],
    itemRows: [0.25, 0.48, 0.8],
    theme: {
      bg: '#eef6ff', bgDot: '#d8e8f7', road: '#a9c3da', roadLine: '#ffffff', curbA: '#2f7fd1', curbB: '#ffffff',
      decor: ['pine', 'pine', 'snowman', 'rock'],
    },
  },
  {
    id: 'neon', name: 'Neon City', blurb: 'Night circuit with tight corners.',
    width: 190, grip: 10,
    points: [[0, 0], [1000, 0], [1300, 100], [1420, 400], [1420, 1000], [1260, 1300], [960, 1380], [840, 1060], [560, 1060], [440, 1380], [100, 1360], [-160, 1100], [-160, 300]],
    boostPads: [0.05, 0.36, 0.7],
    itemRows: [0.2, 0.47, 0.83],
    theme: {
      bg: '#141428', bgDot: '#1f1f3d', road: '#2b2b45', roadLine: '#ff3df2', curbA: '#00e5ff', curbB: '#ff3df2',
      decor: ['building', 'building', 'lamp', 'building'], dark: true,
    },
  },
];

export const ITEMS = {
  turbo: { name: 'Turbo', icon: '🚀' },
  oil: { name: 'Oil Slick', icon: '🛢️' },
  zap: { name: 'Zap Orb', icon: '⚡' },
  triple: { name: 'Triple Turbo', icon: '🔥' },
};

export const BOT_NAMES = ['Zoomer', 'Skid', 'Nitro', 'Wobble', 'Turbo Tim', 'Drifty', 'Bumper'];

export const byId = (list, id) => list.find((x) => x.id === id) || list[0];
