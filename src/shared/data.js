// Racers, kart bodies, paints, items and courses.
// This file is shared by several builders. Edit only the section you own, with small edits
// (never rewrite the whole file). Ids, names and `weight`/`stats` are the gameplay contract.

// ---------------------------------------------------------------- RACERS
// weight: 'light' | 'medium' | 'heavy'
//   light  = quick to accelerate, gets bumped around, lower top speed
//   heavy  = high top speed, pushes others, slow to get going
// Visual fields (colors, flags) belong to the character models and may be changed freely.
export const CHARACTERS = [
  { id: 'ribbit', name: 'Ribbit', species: 'Frog', weight: 'light', body: '#6cc95a', belly: '#e9ffd9', accent: '#ff8fb1' },
  { id: 'pip', name: 'Pip', species: 'Penguin', weight: 'light', body: '#2f3650', belly: '#ffffff', accent: '#ffb23f' },
  { id: 'clover', name: 'Clover', species: 'Bunny', weight: 'light', body: '#f4ece4', belly: '#ffffff', accent: '#ff9ec4' },
  { id: 'ziggy', name: 'Ziggy', species: 'Fox', weight: 'medium', body: '#ff8a3d', belly: '#fff3e6', accent: '#3fb6a8' },
  { id: 'mochi', name: 'Mochi', species: 'Cat', weight: 'medium', body: '#ffc2d1', belly: '#ffffff', accent: '#8f7bff' },
  { id: 'hoot', name: 'Hoot', species: 'Owl', weight: 'medium', body: '#a27c5b', belly: '#f5deb3', accent: '#ffcf3f' },
  { id: 'bandit', name: 'Bandit', species: 'Raccoon', weight: 'medium', body: '#9aa0ab', belly: '#e9e6e1', accent: '#ff6f61' },
  { id: 'bao', name: 'Bao', species: 'Panda', weight: 'heavy', body: '#ffffff', belly: '#ffffff', accent: '#7ed957' },
  { id: 'rumble', name: 'Rumble', species: 'Hippo', weight: 'heavy', body: '#b49ad6', belly: '#f2d9f0', accent: '#5cc8ff' },
  { id: 'shelby', name: 'Shelby', species: 'Turtle', weight: 'heavy', body: '#8fd16a', belly: '#f3e7a6', accent: '#c57b3d' },
];

// ---------------------------------------------------------------- KART BODIES
// stats are 1..5 (higher is better, except weight which is just heavier).
// The physics combines racer weight class + kart stats (see physics.js kartStats()).
export const KARTS = [
  { id: 'buggy', name: 'Bumble Buggy', blurb: 'Even all-rounder.', stats: { speed: 3, accel: 3, handling: 3, drift: 3, weight: 3 } },
  { id: 'zipper', name: 'Zipper', blurb: 'Light and nimble. Quick off the line.', stats: { speed: 2, accel: 5, handling: 4, drift: 4, weight: 1 } },
  { id: 'comet', name: 'Comet', blurb: 'Blazing top speed, wide turns.', stats: { speed: 5, accel: 2, handling: 2, drift: 3, weight: 4 } },
  { id: 'tubby', name: 'Tubby Tub', blurb: 'Heavy bruiser. Shrugs off bumps.', stats: { speed: 4, accel: 2, handling: 3, drift: 2, weight: 5 } },
];

// ---------------------------------------------------------------- PAINTS (any racer, any kart)
export const SKINS = [
  { id: 'cherry', name: 'Cherry', base: '#ff5d73', trim: '#ffffff', pattern: 'solid' },
  { id: 'ocean', name: 'Lagoon', base: '#4fb3f2', trim: '#d9f2ff', pattern: 'stripes' },
  { id: 'lime', name: 'Lime Fizz', base: '#8fdc4a', trim: '#ffffff', pattern: 'polka' },
  { id: 'sunset', name: 'Peach Sunset', base: '#ffa45c', trim: '#ff7eb6', pattern: 'gradient' },
  { id: 'flames', name: 'Hot Rod', base: '#4a3a5c', trim: '#ff9a3c', pattern: 'flames' },
  { id: 'checker', name: 'Checkers', base: '#ffffff', trim: '#4a3a5c', pattern: 'checker' },
  { id: 'galaxy', name: 'Stardust', base: '#7a5cff', trim: '#ffe36e', pattern: 'galaxy' },
  { id: 'gold', name: 'Honey', base: '#ffd23f', trim: '#fff6c8', pattern: 'shine' },
  { id: 'bubblegum', name: 'Bubblegum', base: '#ff8fd0', trim: '#7ff3ff', pattern: 'stripes' },
  { id: 'camo', name: 'Mint Leaf', base: '#7fe0c0', trim: '#3f9d86', pattern: 'camo' },
];

// ---------------------------------------------------------------- ITEMS
// Logic lives in room.js; icons in ui/icons.js; hazard visuals in render/view.js.
// odds: relative weight by race position bucket [front, middle, back].
export const ITEMS = {
  turbo: { name: 'Turbo', desc: 'A quick burst of speed.', odds: [3, 4, 3] },
  triple: { name: 'Triple Turbo', desc: 'Three bursts, use them one at a time.', odds: [0, 2, 4] },
  oil: { name: 'Oil Slick', desc: 'Drop behind you. Spins out whoever drives through.', odds: [5, 3, 1] },
  zap: { name: 'Zap Orb', desc: 'Fires straight ahead and spins out the first racer it hits.', odds: [3, 4, 2] },
  bubble: { name: 'Bubble Shield', desc: 'Blocks the next hit for 8 seconds.', odds: [4, 3, 1] },
  bee: { name: 'Buzzy Bee', desc: 'Flies after the racer just ahead of you.', odds: [0, 3, 4] },
  magnet: { name: 'Magnet', desc: 'Pulls you toward the racer ahead with a speed boost.', odds: [0, 2, 4] },
  cloud: { name: 'Rain Cloud', desc: 'Rains on the leader and slows them down.', odds: [0, 1, 3] },
};

// ---------------------------------------------------------------- COURSES
// Gameplay geometry (points, width, pads, item rows, zones) belongs to the physics builder.
// zones: fractions of the lap where the kart transforms.
//   water: [[from, to], ...]  the road becomes a river; karts turn into boats
//   glide: [[from, to], ...]  a ramp at `from` launches karts over a gap; they glide and land at `to`
// Scenery (what's around the track) lives in render/world.js, keyed by course id.
export const TRACKS = [
  {
    id: 'meadow', name: 'Sunny Meadow', blurb: 'Wide and friendly, with a creek crossing. Great first race.',
    width: 210, grip: 10,
    points: [[0, 0], [800, -60], [1500, 0], [1900, 300], [1900, 800], [1500, 1100], [1000, 1000], [700, 1220], [200, 1150], [-200, 800], [-260, 300]],
    boostPads: [0.12, 0.62],
    itemRows: [0.3, 0.55, 0.85],
    zones: { water: [], glide: [] },
    theme: { bg: '#8fdc6a', road: '#7d7f8f', roadLine: '#ffffff', curbA: '#ff6f8f', curbB: '#ffffff' },
  },
  {
    id: 'canyon', name: 'Dusty Canyon', blurb: 'Twisty desert switchbacks and a big jump over the gorge.',
    width: 180, grip: 9,
    points: [[0, 0], [600, -100], [1100, 100], [1450, -200], [1950, -150], [2250, 250], [1950, 650], [1450, 620], [1220, 920], [1520, 1230], [1050, 1560], [450, 1460], [220, 1000], [-200, 820], [-320, 320]],
    boostPads: [0.08, 0.47, 0.78],
    itemRows: [0.22, 0.5, 0.72, 0.92],
    zones: { water: [], glide: [] },
    theme: { bg: '#f3c98b', road: '#b08a68', roadLine: '#fff1d6', curbA: '#ff8f5c', curbB: '#fff3dc' },
  },
  {
    id: 'frosty', name: 'Frosty Peaks', blurb: 'Slippery ice and a ski-jump glide. Drift early!',
    width: 190, grip: 4.5,
    points: [[0, 0], [700, 0], [1100, -300], [1600, -300], [1850, 100], [1560, 450], [1800, 820], [1420, 1180], [900, 1120], [760, 760], [470, 760], [300, 1060], [-120, 920], [-320, 420]],
    boostPads: [0.1, 0.56],
    itemRows: [0.25, 0.48, 0.8],
    zones: { water: [], glide: [] },
    theme: { bg: '#eef6ff', road: '#b9cfe6', roadLine: '#ffffff', curbA: '#8fb8ff', curbB: '#ffffff' },
  },
  {
    id: 'neon', name: 'Neon City', blurb: 'Night circuit through glowing streets.',
    width: 190, grip: 10,
    points: [[0, 0], [1000, 0], [1300, 100], [1420, 400], [1420, 1000], [1260, 1300], [960, 1380], [840, 1060], [560, 1060], [440, 1380], [100, 1360], [-160, 1100], [-160, 300]],
    boostPads: [0.05, 0.36, 0.7],
    itemRows: [0.2, 0.47, 0.83],
    zones: { water: [], glide: [] },
    theme: { bg: '#2a2346', road: '#3b3360', roadLine: '#ff8fd0', curbA: '#7ff3ff', curbB: '#ff8fd0' },
    dark: true,
  },
  {
    id: 'lagoon', name: 'Coral Lagoon', blurb: 'Beaches, boardwalks and a long splash through the lagoon.',
    width: 210, grip: 9,
    points: [[0, 0], [900, 0], [1500, 200], [1800, 700], [1500, 1200], [900, 1300], [300, 1200], [-200, 800], [-250, 300]],
    boostPads: [0.15, 0.6],
    itemRows: [0.3, 0.55, 0.85],
    zones: { water: [], glide: [] },
    theme: { bg: '#ffe3a8', road: '#9c8f86', roadLine: '#ffffff', curbA: '#4fd1c5', curbB: '#ffffff' },
  },
  {
    id: 'sky', name: 'Cloudtop Gardens', blurb: 'Floating islands linked by bridges and long glides.',
    width: 200, grip: 10,
    points: [[0, 0], [800, -200], [1500, 0], [1700, 600], [1300, 1100], [600, 1000], [100, 1300], [-400, 900], [-300, 300]],
    boostPads: [0.1, 0.5],
    itemRows: [0.25, 0.55, 0.8],
    zones: { water: [], glide: [] },
    theme: { bg: '#cfe9ff', road: '#c9b8e8', roadLine: '#ffffff', curbA: '#ff9ec4', curbB: '#ffffff' },
  },
];

export const BOT_NAMES = ['Zoomer', 'Skid', 'Nitro', 'Wobble', 'Turbo Tim', 'Drifty', 'Bumper', 'Sprout', 'Biscuit'];

export const byId = (list, id) => list.find((x) => x.id === id) || list[0];
