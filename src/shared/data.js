// Racers, kart bodies, paints, items and courses.
// This file is shared by several builders. Edit only the section you own, with small edits
// (never rewrite the whole file). Ids, names and `weight`/`stats` are the gameplay contract.

// ---------------------------------------------------------------- RACERS
// weight: 'light' | 'medium' | 'heavy'
//   light  = quick to accelerate, gets bumped around, lower top speed
//   heavy  = high top speed, pushes others, slow to get going
// Visual fields (colors, flags) belong to the character models and may be changed freely.
export const CHARACTERS = [
  { id: 'ribbit', name: 'Ribbit', species: 'Frog', weight: 'light', body: '#86e07a', belly: '#f6ffdc', accent: '#ff8fc7', mark: '#5fc46c' },
  { id: 'pip', name: 'Pip', species: 'Penguin', weight: 'light', body: '#6272b0', belly: '#ffffff', accent: '#ffb38a', mark: '#ffb347' },
  { id: 'clover', name: 'Clover', species: 'Bunny', weight: 'light', body: '#fbf1ea', belly: '#ffffff', accent: '#ff9ec4', mark: '#ffbcd6' },
  { id: 'ziggy', name: 'Ziggy', species: 'Fox', weight: 'medium', body: '#ffa45e', belly: '#fff6e8', accent: '#7fe0c0', mark: '#7a5266' },
  { id: 'mochi', name: 'Mochi', species: 'Cat', weight: 'medium', body: '#ffc6d8', belly: '#ffffff', accent: '#b9a2ff', mark: '#c4a6f4' },
  { id: 'hoot', name: 'Hoot', species: 'Owl', weight: 'medium', body: '#c39d7a', belly: '#f9e8c8', accent: '#ffe36e', mark: '#8d6c55' },
  { id: 'bandit', name: 'Bandit', species: 'Raccoon', weight: 'medium', body: '#bcc1d3', belly: '#f4f0f3', accent: '#ff8a7a', mark: '#5b5373' },
  { id: 'bao', name: 'Bao', species: 'Panda', weight: 'heavy', body: '#ffffff', belly: '#ffffff', accent: '#8be08a', mark: '#4a3d58' },
  { id: 'rumble', name: 'Rumble', species: 'Hippo', weight: 'heavy', body: '#c9aef2', belly: '#f8dcef', accent: '#8fd3ff', mark: '#f3a9cb' },
  { id: 'shelby', name: 'Shelby', species: 'Turtle', weight: 'heavy', body: '#a2e48c', belly: '#fcedb4', accent: '#ff8fc7', mark: '#dca468' },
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
    width: 250, grip: 10,
    points: [[0, 0], [920, -140], [1720, 70], [2470, -110], [3050, 340], [3050, 1040], [2530, 1320], [1950, 1090], [1440, 1440], [1720, 2070], [1150, 2470], [460, 2180], [-110, 2470], [-690, 1950], [-520, 1260], [-800, 690], [-460, 230]],
    boostPads: [0.1, 0.5, 0.8],
    itemRows: [0.2, 0.4, 0.62, 0.9],
    zones: { water: [[0.25, 0.37]], glide: [] },
    theme: { bg: '#a9e49c', road: '#a39db8', roadLine: '#fff8fc', curbA: '#ff8fc7', curbB: '#ffffff' },
  },
  {
    id: 'canyon', name: 'Dusty Canyon', blurb: 'Twisty desert switchbacks and a big jump over the gorge.',
    width: 220, grip: 9,
    points: [[0, 0], [920, -170], [1720, 170], [2240, -290], [3050, -230], [3510, 340], [3050, 980], [2300, 920], [1950, 1380], [2420, 1900], [1720, 2420], [800, 2240], [400, 1550], [-290, 1320], [-520, 520]],
    boostPads: [0.06, 0.52, 0.8],
    itemRows: [0.18, 0.36, 0.64, 0.88],
    zones: { water: [], glide: [[0.4, 0.5]] },
    theme: { bg: '#f5d2a2', road: '#c4a08a', roadLine: '#fff8ec', curbA: '#ffa27c', curbB: '#fff8fc' },
  },
  {
    id: 'frosty', name: 'Frosty Peaks', blurb: 'Slippery ice and a ski-jump glide. Drift early!',
    width: 230, grip: 4.5,
    points: [[0, 0], [1040, 0], [1720, -460], [2530, -460], [2930, 170], [2420, 690], [2820, 1320], [2240, 1840], [1440, 1720], [1210, 1150], [750, 1150], [460, 1670], [-170, 1440], [-520, 630]],
    boostPads: [0.14, 0.6],
    itemRows: [0.22, 0.4, 0.7, 0.9],
    zones: { water: [], glide: [[0.035, 0.145]] },
    theme: { bg: '#f4f9ff', road: '#bccbe8', roadLine: '#ffffff', curbA: '#8fd3ff', curbB: '#ffffff' },
  },
  {
    id: 'neon', name: 'Neon City', blurb: 'Night circuit through glowing streets.',
    width: 230, grip: 10,
    points: [[0, 0], [1260, 0], [2180, 0], [2470, 290], [2470, 860], [2180, 1150], [1550, 1150], [1260, 1440], [1260, 1900], [1550, 2180], [2180, 2180], [2470, 2470], [2180, 2760], [1150, 2760], [630, 2470], [630, 1900], [230, 1610], [-400, 1610], [-630, 1260], [-630, 340]],
    boostPads: [0.05, 0.4, 0.72],
    itemRows: [0.2, 0.47, 0.8],
    zones: { water: [], glide: [] },
    theme: { bg: '#352e66', road: '#4a4380', roadLine: '#ffa8dc', curbA: '#8fe9ff', curbB: '#ff9fd6' },
    dark: true,
  },
  {
    id: 'lagoon', name: 'Coral Lagoon', blurb: 'Beaches, boardwalks and a long splash through the lagoon.',
    width: 250, grip: 9,
    points: [[0, 0], [1150, 0], [2180, 170], [2760, 690], [2640, 1380], [1950, 1670], [2180, 2300], [1490, 2700], [800, 2470], [1040, 1840], [460, 1440], [-340, 1720], [-750, 1150], [-580, 460]],
    boostPads: [0.1, 0.6],
    itemRows: [0.2, 0.4, 0.7, 0.9],
    zones: { water: [[0.09, 0.24], [0.46, 0.62]], glide: [] },
    theme: { bg: '#fbe7bd', road: '#b9aaae', roadLine: '#fff8fc', curbA: '#7fe0c0', curbB: '#ffffff' },
  },
  {
    id: 'sky', name: 'Cloudtop Gardens', blurb: 'Floating islands linked by bridges and long glides.',
    width: 240, grip: 10,
    points: [[0, 0], [800, 0], [1720, 0], [2640, 0], [3450, 170], [3910, 750], [3620, 1320], [2990, 1440], [2640, 1950], [3100, 2470], [2530, 2880], [1720, 2700], [920, 2700], [110, 2700], [-580, 2420], [-690, 1720], [-230, 1260], [-800, 800], [-580, 230]],
    boostPads: [0.08, 0.7],
    itemRows: [0.2, 0.4, 0.58, 0.9],
    zones: { water: [], glide: [[0.09, 0.18], [0.57, 0.68]] },
    theme: { bg: '#e6f2ff', road: '#cfc2ec', roadLine: '#ffffff', curbA: '#ff8fc7', curbB: '#ffffff' },
  },
];

// ---------------------------------------------------------------- ENGINE CLASSES (difficulty)
// speed: multiplier on every kart's top speed / acceleration (and the hazards that chase them).
// cpu: CPU skill level 0..3 (top-speed share, racing line, drifting, item timing; see physics.js botProfile()).
export const CLASSES = [
  { id: 50, name: '50cc', blurb: 'Relaxed speed, easygoing CPU racers.', speed: 0.86, cpu: 0 },
  { id: 100, name: '100cc', blurb: 'The standard race.', speed: 1.0, cpu: 1 },
  { id: 150, name: '150cc', blurb: 'Faster karts, CPU racers drift and take the inside line.', speed: 1.15, cpu: 2 },
  { id: 200, name: '200cc', blurb: 'Blistering speed and sharp CPU racers. Brake into corners!', speed: 1.3, cpu: 3 },
];
export const DEFAULT_CC = 100;
export const classById = (id) => CLASSES.find((c) => c.id === id) || CLASSES.find((c) => c.id === DEFAULT_CC);

export const BOT_NAMES = ['Zoomer', 'Skid', 'Nitro', 'Wobble', 'Turbo Tim', 'Drifty', 'Bumper', 'Sprout', 'Biscuit'];

export const byId = (list, id) => list.find((x) => x.id === id) || list[0];
