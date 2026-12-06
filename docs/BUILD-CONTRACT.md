# DarwinCars v4 build contract

Four builders work at the same time in `/home/user/DarwinCars/.claude/worktrees/v2`. Each owns some files.
**Edit only the files you own.** If you need something from another area, code against the interface below and
note it in your final report. Never run `git commit`, `git stash`, `git checkout` or `git reset`: the lead commits.
The app may be briefly broken by someone else's half-finished work. Test your part with your own harness page (below).

The game: a browser kart racer (three.js, Vite, root `src/`). The host's browser runs the authoritative race
(`src/shared/room.js`), guests only send inputs, and each client predicts its own kart with the same physics.

## Ownership

| Builder | Owns |
|---|---|
| **A, gameplay** | `src/shared/physics.js`, `src/shared/room.js`, `src/shared/track.js`, `src/game/race.js`, `test/*`; in `src/shared/data.js`: the gameplay fields of `TRACKS` (points, width, grip, boostPads, itemRows, zones) and `ITEMS[*].odds` |
| **B, characters and karts** | `src/render/models.js`, `src/render/toon.js`, `src/render/showroom.js`, `src/render/view.js`; in `data.js`: visual fields of `CHARACTERS` (anything except id, name, species, weight) |
| **C, courses and scenery** | `src/render/world.js` and any new files under `src/render/scenery/`; in `data.js`: `TRACKS[*].theme` colors |
| **D, UI** | `src/index.html`, `src/style.css`, `src/main.js`, `src/ui/*`, `src/public/*` |

Everyone: read `src/shared/data.js` first. It defines 10 racers (weight classes), 4 kart bodies (stats), 10 paints,
8 items and 6 courses. When editing `data.js`, use small `Edit` calls on your section only; never rewrite the file.

Dev harness pages: you may add `src/dev/<your-letter>-*.html` (+ a matching `.js`) that render just your part. They are
served by the Vite dev server (`npx vite --port <port> --host 127.0.0.1` from the worktree; root is `src`) but are not part
of the production build. Ports: A 7800, B 7801, C 7802, D 7803.
Screenshots: Playwright is preinstalled (`require('playwright')` from any directory). Use
`chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })` for WebGL. Put scripts and
screenshots in your own scratch folder `/tmp/claude-0/s/263750611656/scratchpad/<letter>/`. Look at your screenshots.

## Interfaces

### Player profile and messages
- Profile is `{ name, character, kart, skin }`. `hello` and `profile` messages carry it. The room validates `kart` against
  `KARTS` (fallback `KARTS[0]`), includes `kart` in `publicPlayer` (lobby) and in the `race-start` grid. Bots get a random
  character, kart and paint. Bump `PROTOCOL` in room.js.

### Physics
- `kartStats(characterId, kartId)` exported from physics.js returns the numbers the physics uses (top speed, accel,
  turn rate, drift, weight/mass). `makeKart(opts)` takes `opts.kart` and stores the stats on the kart. Light racers
  accelerate faster with lower top speed; heavy racers the opposite and push lighter karts in bumps (use mass in `collide`).
- **Drifting must feel friendly**: entering a drift eases in (no instant snap), the default drift arc is moderate, and
  steering into the drift tightens it while steering away widens it, so the driver stays in control. A short hop on start
  is fine. Mini-turbo tiers stay (blue then orange).

### Track zones (track.js)
- `track.zones`: array of `{ kind: 'water' | 'glide', from, to }` in sample indices along the centerline (`from` < `to`, no wrap).
- `track.zoneAt(idx)` returns the zone object or `null`. `track.zoneT(idx, zone)` returns 0..1 progress through it.
- Water: the road surface is a river; karts float as boats (a bit floaty, slightly lower top speed; boost pads still work).
- Glide: a ramp at `from` launches the kart; it flies with height `z > 0`, steering still works, then lands at `to`.
  While airborne there is no off-road slowdown and items can't hit you. Between `from` and `to` there is **no road
  surface** (a gap the scenery fills with a gorge, chasm, water or clouds).

### Render state of a kart
`RaceClient.kartsForRender()` (and the menu backdrop in main.js) return objects with:
`id, name, character, kart, skin, isMe, x, y, z, angle, speed, spin, boost, drifting, driftDir, driftCharge, offroad,
mode ('road' | 'water' | 'air'), shield (bool)` and for my kart `steerInput`. World is x/y on the ground plane (three.js
x/z), `z` is height above the ground.

### Hazards
`hazards` is a list of `[id, kind, x, y, z]`. Kinds: `'oil'`, `'zap'`, `'bee'` (moving), `'cloud'` (floats above its target).

### HUD and events
`RaceClient.hud` is `{ rank, place, item, rolling, triple, finished, shield }`. `takeEvents()` returns objects with `e`:
existing `hit, boost, roll, zap, bump, finish, pad`, plus new `shield` (raised), `block` (shield absorbed a hit),
`bee` (launched), `magnet`, `cloud` (target id in `id`), `splash` (entered water), `glide` (launched). Each has `id`
(and `x`, `y` when it happens at a place).

### Models (models.js / showroom.js / view.js)
- `buildKart(characterId, kartId, skinId)` returns a `THREE.Group` with `userData.head` and `userData.body`.
- `poseKart(model, k, dt, time)` animates from the render state: wheels, steering, lean, drift; `mode === 'water'` shows a
  boat hull/propeller and bobbing, `mode === 'air'` unfolds a glider wing, `shield` shows a bubble.
- `Turntable.show(characterId, kartId, skinId)`, `portrait(characterId)`, `kartShot(characterId, kartId, skinId)`.
- `RaceView.render(dt, time, karts, me, hazards, inactiveBoxes)` as today; place karts at height `z`.

### World (world.js)
- `buildWorld(track, renderer)` returns `{ scene, update(time, inactiveBoxes) }`. It must draw the zones (river surface,
  ramp + gap + landing) consistently with `track.zones`.

## Look and feel
- Palette, **candy pastel**: white `#ffffff`, cream `#fff8fc`, plum ink `#4a2d5c` (outlines, text), bubblegum `#ff8fc7`,
  mint `#7fe0c0`, lilac `#b9a2ff`, lemon `#ffe36e`, sky `#8fd3ff`, peach `#ffb38a`. 3D outlines use plum `#3d2a4d`, not black.
- Whimsical, toy-like, rounded, soft. It must look designed by a person who cared: consistent proportions, no floating or
  disconnected parts, smooth (not faceted) shapes, nothing generic.
