// Racers, kart bodies, paints, items and courses.
// This file is shared by several builders. Edit only the section you own, with small edits
// (never rewrite the whole file). Add new racers, karts, paints, courses and classes at the END of their list:
// save codes (game/savecode.js) store them by position. Ids, names and `weight`/`stats` are the gameplay contract.

// ---------------------------------------------------------------- RACERS
// weight: 'light' | 'medium' | 'heavy'
//   light  = quick to accelerate (and to recover from spins), better on grass, gets bumped around
//   heavy  = shoves lighter karts aside and shrugs off bumps, slower to get going
//   (top speed comes from the kart, not the racer)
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
  bomb: { name: 'Boom Bomb', desc: 'Lob it ahead. It bursts where it lands and spins out everyone nearby.', odds: [2, 3, 2] },
  rush: { name: 'Sugar Rush', desc: 'Six seconds of top speed. Hits bounce off you and you barge anyone you touch out of the way.', odds: [0, 1, 3] },
  spring: { name: 'Boing Spring', desc: 'A huge jump over karts, oil and grass, with a boost on landing.', odds: [3, 3, 2] },
};

// ---------------------------------------------------------------- COURSES
// Gameplay geometry (points, width, pads, item rows, zones) belongs to the physics builder.
// width: road width. Roads are wide enough for three karts side by side, so there is room to pass.
// boostPads: lap fractions for full-width pads; [fraction, 'in' | 'out'] puts a narrow pad on the inside
//   (or outside) of the bend there, which rewards a different line than the racing line.
// zones: fractions of the lap where the kart transforms.
//   water: [[from, to], ...]  the road becomes a river; karts turn into boats
//   glide: [[from, to], ...]  a ramp at `from` launches karts over a gap; they glide and land at `to`
// routes: raised decks off the main road (see track.js buildRoute). Falling off one puts you back at its fork.
//   kind: 'short' cuts a corner off; 'alt' is about as long as the road but has boost pads.
//   gate: how you get in. 'hop' = a barrier to hop over; 'boost' = a wide gap only a boosting kart clears.
//   from / to: lap fractions of the fork and the merge; side: 1 = right of the road, -1 = left;
//   turn: angle to the road at the fork and the merge (radians); pull: how far the curve in between runs on from each end;
//   half: half the deck's width; gaps: holes to hop, and pads: boost pads, both as fractions of the deck's length.
// Scenery (what's around the track) lives in render/world.js, keyed by course id.
// Layouts are drawn on a smaller grid and scaled up to race size.
const TRACK_SCALE = 1.3;
const S = (pts) => pts.map(([x, y]) => [Math.round(x * TRACK_SCALE), Math.round(y * TRACK_SCALE)]);
export const TRACKS = [
  {
    id: 'meadow', name: 'Sunny Meadow', blurb: 'Wide and friendly, with a creek crossing. Great first race.',
    width: 290, grip: 10,
    points: S([[0, 0], [920, -140], [1720, 70], [2470, -110], [3050, 340], [3200, 1000], [3150, 1700], [2700, 2050], [2150, 1800], [1850, 1250], [1350, 1150], [1100, 1600], [1500, 2150], [1250, 2700], [460, 2550], [-110, 2800], [-690, 2300], [-520, 1600], [-850, 1050], [-560, 520], [-420, 150]]),
    boostPads: [0.1, 0.38, 0.58, 0.86, [0.74, 'in'], [0.897, 'in']],
    itemRows: [0.17, 0.33, 0.5, 0.7, 0.93],
    zones: { water: [[0.53, 0.63]], glide: [[0.205, 0.285]] },
    routes: [
      { kind: 'short', gate: 'boost', from: 0.3487, to: 0.4570, side: 1, turn: [0.68, 0.75], pull: [363, 317], half: 56, gaps: [0.45, 0.7], pads: [0.57, 0.84] },
      { kind: 'alt', gate: 'hop', from: 0.7012, to: 0.7780, side: 1, turn: [0.73, 0.80], pull: [334, 186], half: 62, gaps: [0.5], pads: [0.25, 0.64, 0.86] },
    ],
    theme: { bg: '#a9e49c', road: '#a39db8', roadLine: '#fff8fc', curbA: '#ff8fc7', curbB: '#ffffff' },
  },
  {
    id: 'canyon', name: 'Dusty Canyon', blurb: 'Twisty desert switchbacks and a big jump over the gorge.',
    width: 265, grip: 9,
    points: S([[0, 0], [920, -170], [1720, 170], [2240, -290], [3050, -230], [3510, 340], [3300, 900], [2650, 1000], [2200, 820], [1750, 1100], [1950, 1550], [2550, 1700], [2900, 2200], [2420, 2700], [1720, 2620], [1100, 2900], [500, 2500], [400, 1850], [-50, 1500], [-500, 1650], [-850, 1100], [-520, 420]]),
    boostPads: [0.06, 0.3, 0.52, 0.8, [0.125, 'in'], [0.552, 'in'], [0.861, 'in']],
    itemRows: [0.15, 0.28, 0.45, 0.64, 0.88],
    zones: { water: [], glide: [[0.355, 0.43], [0.69, 0.76]] },
    routes: [
      { kind: 'short', gate: 'boost', from: 0.1420, to: 0.2718, side: 1, turn: [0.87, 0.78], pull: [264, 241], half: 56, gaps: [0.42, 0.72], pads: [] },
      { kind: 'alt', gate: 'hop', from: 0.7772, to: 0.9474, side: 1, turn: [0.74, 0.79], pull: [871, 559], half: 60, gaps: [0.55], pads: [0.2, 0.42, 0.74] },
    ],
    theme: { bg: '#f5d2a2', road: '#c4a08a', roadLine: '#fff8ec', curbA: '#ffa27c', curbB: '#fff8fc' },
  },
  {
    id: 'frosty', name: 'Frosty Peaks', blurb: 'Slippery ice and a ski-jump glide. Drift early!',
    width: 270, grip: 4.5,
    points: S([[0, 0], [1040, 0], [1720, -460], [2530, -460], [3100, 0], [2700, 600], [3000, 1150], [3400, 1600], [2900, 2200], [2240, 2150], [1700, 1900], [1440, 1350], [1000, 1150], [600, 1450], [460, 2000], [-170, 2050], [-450, 1450], [-700, 900], [-520, 350]]),
    boostPads: [0.14, 0.45, 0.66, [0.269, 'in'], [0.753, 'in']],
    itemRows: [0.22, 0.38, 0.55, 0.72, 0.9],
    zones: { water: [], glide: [[0.035, 0.12], [0.6, 0.67]] },
    routes: [
      { kind: 'short', gate: 'boost', from: 0.7295, to: 0.8189, side: 1, turn: [0.78, 0.74], pull: [151, 152], half: 76, gaps: [0.45, 0.78], pads: [] },
      { kind: 'alt', gate: 'hop', from: 0.2705, to: 0.4040, side: -1, turn: [0.52, 0.78], pull: [649, 477], half: 72, gaps: [0.5], pads: [0.3, 0.68] },
    ],
    theme: { bg: '#f4f9ff', road: '#bccbe8', roadLine: '#ffffff', curbA: '#8fd3ff', curbB: '#ffffff' },
  },
  {
    id: 'neon', name: 'Neon City', blurb: 'Night circuit through glowing streets.',
    width: 275, grip: 10,
    points: S([[0, 0], [1260, 0], [2180, 0], [2470, 290], [2470, 860], [2180, 1150], [1550, 1150], [1260, 1440], [1260, 1900], [1550, 2180], [2180, 2180], [2600, 2470], [2470, 2900], [1700, 3050], [1150, 2760], [630, 2470], [630, 1900], [230, 1610], [-400, 1610], [-630, 1260], [-900, 800], [-630, 340]]),
    boostPads: [0.05, 0.4, 0.72, [0.516, 'in'], [0.834, 'in']],
    itemRows: [0.18, 0.36, 0.52, 0.68, 0.86],
    zones: { water: [], glide: [[0.07, 0.135]] },
    routes: [
      { kind: 'short', gate: 'boost', from: 0.3385, to: 0.4347, side: -1, turn: [0.79, 0.76], pull: [150, 150], half: 56, gaps: [0.45, 0.7], pads: [] },
      { kind: 'alt', gate: 'hop', from: 0.7007, to: 0.8328, side: -1, turn: [0.75, 0.56], pull: [150, 388], half: 60, gaps: [0.55], pads: [0.18, 0.38, 0.66, 0.85] },
    ],
    theme: { bg: '#352e66', road: '#4a4380', roadLine: '#ffa8dc', curbA: '#8fe9ff', curbB: '#ff9fd6' },
    dark: true,
  },
  {
    id: 'lagoon', name: 'Coral Lagoon', blurb: 'Beaches, boardwalks and a long splash through the lagoon.',
    width: 290, island: true, grip: 9,
    points: S([[0, 0], [1150, 0], [2180, 170], [2760, 690], [2640, 1380], [1950, 1670], [2180, 2300], [1900, 2900], [1100, 3000], [800, 2470], [1040, 1840], [460, 1440], [-340, 1720], [-900, 1500], [-1000, 900], [-580, 400]]),
    boostPads: [0.1, 0.35, 0.7, [0.305, 'in'], [0.371, 'in']],
    itemRows: [0.2, 0.33, 0.43, 0.66, 0.78, 0.92],
    zones: { water: [[0.09, 0.24], [0.46, 0.6]], glide: [[0.8, 0.865]] },
    routes: [
      { kind: 'short', gate: 'boost', from: 0.4300, to: 0.6088, side: 1, turn: [0.70, 0.54], pull: [848, 511], half: 50, gaps: [0.32, 0.54, 0.76], pads: [] },
      { kind: 'alt', gate: 'hop', from: 0.6722, to: 0.7718, side: -1, turn: [0.78, 0.66], pull: [201, 507], half: 62, gaps: [0.5], pads: [0.3, 0.7] },
    ],
    theme: { bg: '#fbe7bd', road: '#b9aaae', roadLine: '#fff8fc', curbA: '#7fe0c0', curbB: '#ffffff' },
  },
  {
    id: 'sky', name: 'Cloudtop Gardens', blurb: 'Floating islands linked by bridges and long glides.',
    width: 280, island: true, grip: 10,
    points: S([[0, 0], [800, 0], [1720, 0], [2640, 0], [3450, 170], [3910, 750], [3620, 1320], [2990, 1440], [2640, 1950], [3100, 2470], [2530, 2880], [1720, 2700], [920, 2700], [110, 2700], [-580, 2420], [-690, 1720], [-230, 1260], [-800, 800], [-580, 230]]),
    boostPads: [0.08, 0.36, 0.7, [0.437, 'in'], [0.86, 'in']],
    itemRows: [0.2, 0.4, 0.5, 0.58, 0.8, 0.92],
    zones: { water: [], glide: [[0.09, 0.18], [0.57, 0.68]] },
    routes: [
      { kind: 'short', gate: 'hop', from: 0.7991, to: 0.9124, side: -1, turn: [0.62, 0.77], pull: [206, 291], half: 56, gaps: [0.35, 0.65], pads: [0.5, 0.82] },
      { kind: 'alt', gate: 'boost', from: 0.3399, to: 0.4955, side: -1, turn: [0.75, 0.79], pull: [681, 923], half: 62, gaps: [0.55], pads: [0.4, 0.72] },
    ],
    theme: { bg: '#e6f2ff', road: '#cfc2ec', roadLine: '#ffffff', curbA: '#ff8fc7', curbB: '#ffffff' },
  },
];

// ---------------------------------------------------------------- ENGINE CLASSES (difficulty)
// speed: multiplier on every kart's top speed / acceleration (and the hazards that chase them).
// assist: how strongly steering assist helps a player who has it on (see physics.js assistSteer()); 0 = none in this class.
// cpu: CPU skill level 0..3 (top-speed share, racing line, drifting, item timing; see physics.js botProfile()).
export const CLASSES = [
  { id: 50, name: '50cc', blurb: 'Relaxed speed, easygoing CPU racers, a little steering help.', speed: 0.86, cpu: 0, assist: 0.2 },
  { id: 100, name: '100cc', blurb: 'The standard race, with a touch of steering help.', speed: 1.0, cpu: 1, assist: 0.12 },
  { id: 150, name: '150cc', blurb: 'Faster karts, CPU racers drift and take the inside line.', speed: 1.15, cpu: 2, assist: 0 },
  { id: 200, name: '200cc', blurb: 'Blistering speed and sharp CPU racers. Brake into corners!', speed: 1.3, cpu: 3, assist: 0 },
];
export const DEFAULT_CC = 100;
export const classById = (id) => CLASSES.find((c) => c.id === id) || CLASSES.find((c) => c.id === DEFAULT_CC);

export const byId = (list, id) => list.find((x) => x.id === id) || list[0];
