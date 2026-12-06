# DarwinCars

Cartoony 3D kart racer for iPhone and Android, played over local Wi‑Fi.
One phone hosts, everyone else on the same Wi‑Fi joins. No internet or accounts needed.

## One codebase, two apps

```
src/                 the whole game (JavaScript) — used by iOS, Android and the web build
  shared/            game rules: tracks, kart physics, the race host (room.js)
  game/race.js       client side: sends inputs, predicts your kart, smooths other karts
  render/            3D (three.js): toon-shaded karts/characters, tracks, chase camera
  net/net.js         host / join / practice connections
plugins/lan-race/    Capacitor plugin — the ONLY platform-specific code
  ios/               Swift  (Network.framework: WebSocket server/client, Bonjour)
  android/           Java   (Java-WebSocket + NsdManager)
android/, ios/       generated native shells (Capacitor); open in Android Studio / Xcode
server/dev-server.js desktop host running the same race host, for development
test/                race-host tests (npm test)
```

Capacitor wraps the same web build into both apps. The plugin gives JavaScript one API on both platforms:
`startServer`, `broadcast`, `sendTo`, `startDiscovery` (`hostFound` events), `connect`, `send`, `getLocalAddresses`.

## Cheat protection and keeping phones in sync

The hosting phone runs the official simulation (`src/shared/room.js`). Guests send **only button presses**; the host
moves every kart, hands out and fires items, detects hits, counts laps and decides the results, then sends snapshots
to every phone 20 times a second. So:

- every phone shows the same race and the same results;
- a guest can't teleport, speed-hack, fake a lap or finish, or use an item they don't hold;
- inputs are range-checked and rate-limited; old/replayed inputs are ignored;
- cutting across the grass between two parts of the track earns no lap progress;
- only the host can change settings or start races.

Your own kart is predicted locally so steering feels instant, then corrected to the host's answer.
Other karts are drawn ~0.1 s in the past, smoothly interpolated between snapshots.

Limits: the hosting phone itself is trusted (it runs the rules). If the host leaves, the session ends.

## Build and run

Needs Node 24+ (Capacitor CLI requirement).

```
npm install
npm test                 # race-host tests
npm run build            # web build -> dist/
```

**Android:** install Android Studio, then `npm run android` (builds, syncs, opens Android Studio) and press Run.
Command line: `npm run sync && cd android && ./gradlew assembleDebug`.

**iOS:** on a Mac with Xcode 16+, `npm run ios`, pick your Team under Signing & Capabilities, press Run.
iOS will ask for **Local Network** permission the first time you host or join — it is required.

**Browser / desktop (development):** `npm start` builds and runs a host on port 7777; open the printed
address in phone browsers on the same Wi‑Fi and tap **Join race**. Add `?autopilot` to the URL to have your kart drive itself.

## Playing

- **Host race** — your phone becomes the host. Pick track, laps (1–5), bots, then Start.
- **Join race** — races on your Wi‑Fi are listed automatically; or type the address shown on the host's lobby screen.
- **Practice vs bots** — offline race on your own phone.

| Phone | Keyboard | |
|---|---|---|
| automatic | ↑ / W | Accelerate |
| ◀ ▶ | ← → / A D | Steer |
| DRIFT (hold through a turn) | Space | Drift; release for a blue, then orange mini-turbo |
| ITEM | E / Enter | Use item |
| BRAKE | ↓ / S | Brake / reverse |

Content: 8 original racers (fox, panda, frog, robot, penguin, dino, cat, owl), 10 kart paints, 4 tracks
(Sunny Meadow, Dusty Canyon, Frosty Peaks, Neon City), items (Turbo, Triple Turbo, Oil Slick, Zap Orb), boost pads.
