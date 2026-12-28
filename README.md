# Kartero

Cartoony 3D kart racer that runs in the browser on phones and computers. Race the CPU, or race
friends anywhere with a 4-letter room code, invite link or QR code. No install, no accounts, no app store.

## Code layout

```
src/
  index.html, style.css, main.js   screens, menus, HUD, touch/keyboard/controller input
  shared/            game rules: tracks, kart physics, the race host (room.js)
  game/race.js       client side: sends inputs, predicts your kart, smooths other karts
  game/trials.js     time trial records and ghosts, kept in the browser's localStorage
  game/savecode.js   packs name, racer, settings and records into a code to carry to another device
  render/            3D (three.js): toon-shaded karts/characters, tracks, chase camera, menu turntable
    scenery/         shared toolkit (shading, foliage, terrain, sky) and one file per course in themes/; see docs/ART-GUIDE.md
  net/net.js         room codes, host / join connections (PeerJS / WebRTC)
  ui/                item icons, tutorial (coach.js), sound.js: the game's door to all audio
    audio/           synthesized band, songs, effects, engines; see docs/AUDIO-GUIDE.md
  public/            icons and web-app manifest
  sw.js              offline copy of the game (service worker); vite.config.js fills in its file list at build time
worker/            Cloudflare Worker that hands out relay (TURN) credentials
server/peer-server.js  optional self-hosted matchmaking server (offline LAN parties, tests)
test/                race-host tests (npm test)
.github/workflows/pages.yml  build + deploy to GitHub Pages
```

## How online play works

The host's browser runs the race (`src/shared/room.js`). The free public PeerJS service only introduces
browsers to each other using the room code; race data then goes directly browser-to-browser over WebRTC.

- In the lobby, **Copy link** and **QR code** give friends a link that fills in the code and joins.
- If the host closes the tab, quits, or switches apps during a race, the race stops for a few seconds and carries on with a new
  host: the first other player to have joined (someone who has the game on screen goes before someone who doesn't). The room code
  stays the same. The old host's kart waits for them for a minute; when they come back they race on as a guest.
- Between races a host may be away for a while (60 s in the lobby, 20 s on the results) before the room moves on. The others see
  a "host is away" notice.
- If the host vanishes without a word (crash, dead battery, lost signal), the others notice after about 6 s, make sure it isn't
  their own connection that dropped, and take over (about 15 s in all) from a copy of the race that is at most about a second older. To allow this, the
  host sends every player that copy each second.
- A guest whose connection drops keeps their seat, kart and Grand Prix points for 30 seconds (`HOLD_TIME` in `room.js`) while the
  game reconnects by itself. The kart rolls to a stop meanwhile. Reloading the page and joining with the same code works too, unless
  the host changed meanwhile. Pressing Leave or Quit gives the seat up at once.
- Some networks (most cell data, some school/office Wi-Fi) block direct WebRTC connections. Those players
  connect through a relay (TURN) server that forwards the race data. Without your own relay set up (below),
  PeerJS's free public relay is used, which is often slow or full.
- Playing in the same room? One phone's hotspot puts everyone on one local network, so no relay is needed.
- For a LAN party without internet: `npm run peer` on one computer, then open the game with `?peer=<that-computer's-ip>:9000`.

### Relay for cell data (Cloudflare TURN)

`worker/` is a small Cloudflare Worker. It keeps your TURN API token secret and gives each player temporary
relay credentials (valid 24 h). One-time setup:

1. Cloudflare dashboard → **Realtime → TURN Server → Create**. Note the **Key ID** and **API token**.
2. In `worker/wrangler.toml`, add your game's site to `ALLOWED_ORIGINS`, e.g.
   `"https://<owner>.github.io,http://localhost:5173"`.
3. Deploy:
   ```
   cd worker
   npm install
   npx wrangler login
   npx wrangler secret put TURN_KEY_ID
   npx wrangler secret put TURN_KEY_API_TOKEN
   npx wrangler deploy        # prints https://darwincars-turn.<you>.workers.dev
   ```
4. GitHub repo → **Settings → Secrets and variables → Actions → Variables** → add `TURN_URL` =
   `https://darwincars-turn.<you>.workers.dev/ice`, then push to `main` (or re-run the Pages workflow).

Check it: open the `/ice` URL from the game's page console with `fetch(...)`; it should list `turn:` servers.
To try it locally without rebuilding: `npm run dev`, then open the game with `?turn=<that /ice URL>`.
If the Worker can't be reached, the game falls back to PeerJS's defaults.

Cost (Cloudflare pricing, checked Dec 2026): the first 1,000 GB each month are free (shared with Cloudflare's
Realtime SFU), then $0.05 per GB sent from Cloudflare to players. Only blocked players use the relay, and a race
sends small snapshots, so a few friends should stay well inside the free allowance.

### Cheat protection and keeping everyone in sync

Guests send **only button presses**. The host moves every kart, hands out and fires items, detects hits, counts laps and
decides results, then sends snapshots 20 times a second. So every screen shows the same race and results, and a guest can't
teleport, speed-hack, fake a lap or finish, or use an item they don't hold. Inputs are range-checked and rate-limited, old
inputs are ignored, cutting across the grass earns no lap progress (only the built routes below do), and only the host can change settings or start.
A start boost is the one thing a guest times itself (against the countdown it sees, so lag doesn't spoil it); the host accepts it once, right after the start.
Your own kart is predicted locally so steering feels instant, then corrected to the host's answer.
Other karts are carried forward to that same moment and contacts with yours are predicted too, so karts bump where you see them touch.

Limit: the host's browser is trusted (it runs the rules), and so is whoever takes over from it.

## Shortcuts and side routes

Every course has two raised decks off the main road, drawn on the minimap: a **shortcut** (red) and a **side route** (blue).

- **Getting in:** some have a barrier you must hop; others have a gap only a boost carries you over.
- **On the deck:** no guard rails. Tap drift to hop the holes (yellow and purple edges), and ease off the gas in tight bends.
  Near the side you are nudged back along the deck in every class, unless you steer outward.
- **Falling off** puts you back at the fork, stopped, which costs a couple of seconds or more.
- CPU racers stay on the road.

Routes are set per course in `routes` in `src/shared/data.js`.

## Offline play

After one visit online, the published game keeps a copy of itself on the device, so it opens and solo races run without a
connection. Online play still needs internet. With a connection it always loads the newest version. This needs HTTPS (or
localhost) and only exists in builds, not in `npm run dev`.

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
| turn the wheel (bottom left), slide or tilt: pick one in the tutorial, or later in Settings | ← → / A D | stick / d-pad | Steer |
| DRIFT | Space / Shift | R / RT | Tap to hop (clears oil); hold and steer to drift. Steer in to tighten, away to widen; release for a blue, then orange mini-turbo; tap mid-glide for a trick |
| item button | E / Q / X | L / LT | Use item |
| BRAKE | ↓ / S | B | Brake / reverse |
| ⏸ | Esc / P | Start | Pause |

**Start boost:** press and hold Accelerate (DRIFT on touch) just before "Go!". The last 0.3 s gives a big boost, the last 0.65 s a
smaller one, and any earlier stalls the engine for a second. Not holding it at "Go!" is a normal start. From 100cc up, CPU racers
sometimes get one too. Timings are `launch*` in `src/shared/physics.js`.

The first time the game opens, a short practice drive lets phone players pick their steering (wheel, slide or tilt), then teaches steering, drifting, items and braking. **Skip tutorial** (Esc / Start) ends it;
it won't come back on its own, but **Tutorial** on the main menu replays it. Phones go full screen on the first tap where the browser allows it
(on iPhone, use Share → Add to Home Screen), and every screen has an upright layout.

Menus work with mouse, touch, arrow keys + Enter/Esc, or a controller.

50cc and 100cc have a light **steering assist** (stronger at 50cc): it nudges your steering along the road and gives way when you steer hard, so
you still drive. Each player can turn it off in Settings (main menu or pause). There is none at 150cc and 200cc. Strengths are `assist` in `src/shared/data.js`.

Weight never changes top speed (that comes from the kart). Light racers accelerate faster and lose less on the grass;
heavy racers shove lighter karts aside in bumps and barely budge.

Content: 10 racers in three weight classes, 4 kart bodies, 10 paints, 6 courses (Sunny Meadow, Dusty Canyon, Frosty Peaks,
Neon City, Coral Lagoon, Cloudtop Gardens) with river (boat) and glide sections, 11 items, boost pads and slipstream boosts.

Music and sound are computed in the browser (no audio files): each course has its own arranged song, plus one for the menu and one for the
results. The band adds layers when you're in a scrap, near the front or boosting, thins out while you glide, and comes back faster and a
semitone higher for the final lap. To write or change songs and effects, see [docs/AUDIO-GUIDE.md](docs/AUDIO-GUIDE.md).

Grand Prix: on the course screen pick **Grand Prix**, then tap two or more courses in the order you want to race them
(solo or online). Points carry over between races (15, 12, 10, 8, 6, 4, 2, 1 by place; no finish, no points), the cup leader
starts each later race at the back of the grid, and the results screen shows this race and the cup standings. After the last
course, **New Grand Prix** starts the same cup again from zero. Changing settings or going back to the lobby ends the cup.

Time trial: three laps alone, with no items. Your best time, its laps and your best single lap are kept per course and engine class,
and your best run drives with you as a see-through ghost (**Ghost: Off** on the course screen hides it). Pause → **Restart** starts over.
Records live in this browser's localStorage only, and clearing site data erases them; a save code (below) moves them to another device.
Redrawing a course retires its old records; after a handling change that makes old times unfair, raise `RULES` in `src/game/trials.js`.

Save code: main menu → **Save code** turns your name, racer, kart, paint, settings and time trial records into a short code (about
30 characters without records, 100 with six, 250 to 330 with all 24) to copy as text or as a link. Loading one on another device asks first; it can replace
everything or only add records, and the faster time always stays. Ghosts are too big for a code and don't travel. The code isn't a
secret and isn't tamper-proof, so don't trust its times for a shared leaderboard. It stores racers, karts, paints, courses and classes by
their position in `src/shared/data.js`: add new ones at the end of their list.

Passing: roads are wide enough for three karts side by side, narrow boost pads sit on the inside of some bends (a second,
tighter line), the slipstream charges faster and from further back, and CPU racers steer round slower karts instead of
queueing behind them.

Engine classes (picked on the course screen, by the host for online rooms):

| Class | Kart speed | CPU racers |
|---|---|---|
| 50cc | 86% | Relaxed: wander a little, never drift, slow to use items |
| 100cc | 100% | Standard: drift through the sharpest bends |
| 150cc | 115% | Take the inside line, drift most corners, quick with items |
| 200cc | 130% | Near-perfect lines, drift for mini-turbos, react fast |

Glides last about 3 to 5 seconds. You can steer the whole way; a light assist keeps the glider over the gap so it lands on the road.
Hold gas to tuck (faster), fly through the staggered boost rings, and tap drift for a trick that boosts you on landing. Gliders can be hit by items and bump each other.
