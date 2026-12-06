# DarwinCars

Cartoony 3D kart racer that runs in the browser on phones and computers. Race the CPU, or race
friends anywhere with a 4-letter room code. No install, no accounts, no app store.

## Code layout

```
src/
  index.html, style.css, main.js   screens, menus, HUD, touch/keyboard/controller input
  shared/            game rules: tracks, kart physics, the race host (room.js)
  game/race.js       client side: sends inputs, predicts your kart, smooths other karts
  render/            3D (three.js): toon-shaded karts/characters, tracks, chase camera, menu turntable
  net/net.js         room codes, host / join connections (PeerJS / WebRTC)
  ui/                sound effects, item icons
  public/            icons and web-app manifest
server/peer-server.js  optional self-hosted matchmaking server (offline LAN parties, tests)
test/                race-host tests (npm test)
.github/workflows/pages.yml  build + deploy to GitHub Pages
```

## How online play works

The host's browser tab runs the race (`src/shared/room.js`). The free public PeerJS service only introduces
browsers to each other using the room code; race data then goes directly browser-to-browser over WebRTC.

- The host must keep the tab open and in front. Closing it ends the room. During online play the game asks the
  phone to keep the screen on, and the room code re-registers when the host's page comes back on screen.
- Some networks (many mobile carriers, some school/office Wi-Fi) block direct WebRTC connections. Those players
  need a relay (TURN) server. The game falls back to PeerJS's free public relay, which is often overloaded.
  For dependable play, add your own TURN server at build time:
  `VITE_TURN_URLS="turn:host:80,turns:host:443" VITE_TURN_USERNAME=… VITE_TURN_CREDENTIAL=…` (on GitHub Pages,
  as repository variables used by the build step).
- When a join fails, the message says which case it was: the host's page didn't answer (keep it on screen), or
  the two networks couldn't link up (needs a relay, or try the same Wi-Fi).
- For a LAN party without internet: `npm run peer` on one computer, then open the game with `?peer=<that-computer's-ip>:9000`.

### Cheat protection and keeping everyone in sync

Guests send **only button presses**. The host moves every kart, hands out and fires items, detects hits, counts laps and
decides results, then sends snapshots 20 times a second. So every screen shows the same race and results, and a guest can't
teleport, speed-hack, fake a lap or finish, or use an item they don't hold. Inputs are range-checked and rate-limited, old
inputs are ignored, cutting across the grass earns no lap progress, and only the host can change settings or start.
Your own kart is predicted locally so steering feels instant, then corrected to the host's answer.

Limit: the host's browser is trusted (it runs the rules).

## Build and run

Node 20+.

```
npm install
npm run dev        # dev server with hot reload
npm test           # race-host tests
npm run build      # -> dist/
npm run preview    # serve dist/ on your network
```

Add `?autopilot` to the URL to have your kart drive itself (testing aid).

### Publish on GitHub Pages

`.github/workflows/pages.yml` builds and deploys on every push to `main`. One-time setup: repo **Settings → Pages →
Source: GitHub Actions**. The site will be at `https://<owner>.github.io/<repo>/`.

## Controls

| Touch | Keyboard | Controller | |
|---|---|---|---|
| automatic | ↑ / W | A | Accelerate |
| drag on the left half | ← → / A D | stick / d-pad | Steer |
| DRIFT (hold through a turn) | Space / Shift | R / RT | Drift; release for a blue, then orange mini-turbo |
| item button | E / Q / X | L / LT | Use item |
| BRAKE | ↓ / S | B | Brake / reverse |
| ⏸ | Esc / P | Start | Pause |

Menus work with mouse, touch, arrow keys + Enter/Esc, or a controller.

Content: 10 racers in three weight classes, 4 kart bodies, 10 paints, 6 courses (Sunny Meadow, Dusty Canyon, Frosty Peaks,
Neon City, Coral Lagoon, Cloudtop Gardens) with river (boat) and glide sections, 8 items, boost pads.

Engine classes (picked on the course screen, by the host for online rooms):

| Class | Kart speed | CPU racers |
|---|---|---|
| 50cc | 86% | Relaxed: wander a little, never drift, slow to use items |
| 100cc | 100% | Standard: drift through the sharpest bends |
| 150cc | 115% | Take the inside line, drift most corners, quick with items |
| 200cc | 130% | Near-perfect lines, drift for mini-turbos, react fast |

Glides last about 3 to 5 seconds. You can steer the whole way; a light assist keeps the glider over the gap so it lands on the road.
