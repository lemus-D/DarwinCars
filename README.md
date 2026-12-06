# DarwinCars

Cartoony kart racer for iPhone and Android, played over local Wi‑Fi. First draft.

## How to play

1. On a computer connected to the Wi‑Fi (Mac, Windows or Linux, Node.js 18+):
   ```
   npm install
   npm start
   ```
   It prints an address like `http://192.168.1.23:3000`.
2. Everyone on the same Wi‑Fi opens that address in Safari / Chrome on their phone.
3. Pick a name, racer and kart paint, tap **Join the race**.
4. The first player in is the host: picks the track, laps (1–5), adds bots, and starts.

Tip: hold the phone in landscape. "Add to Home Screen" gives a full‑screen app icon.

## Controls

| Phone | Keyboard | Action |
|---|---|---|
| (automatic) | ↑ / W | Accelerate |
| ◀ ▶ | ← → / A D | Steer |
| DRIFT (hold while turning) | Space / Shift | Drift — hold longer for a blue, then orange mini‑turbo on release |
| ITEM | E / Enter | Use item |
| BRAKE | ↓ / S | Brake / reverse |

## Content

- **Racers (8):** Ziggy the Fox, Bao the Panda, Ribbit the Frog, Bolt the Robot, Pip the Penguin, Rexy the Dino, Mochi the Cat, Hoot the Owl
- **Kart paints (10):** Cherry, Ocean, Lime Zest, Sunset, Hot Rod, Checkers, Galaxy, Gold Rush, Bubblegum, Jungle
- **Tracks (4):** Sunny Meadow, Dusty Canyon, Frosty Peaks (icy, low grip), Neon City (night)
- **Items:** Turbo, Triple Turbo, Oil Slick (drop behind), Zap Orb (fire forward). Boost pads on every track.
- Up to 8 racers (people + bots).

## How it works

- `server.js` — serves the game and runs one lobby for the whole Wi‑Fi over WebSockets. Each phone simulates its own kart and shares its position 20×/sec; the server relays positions, items and finishes and decides the results.
- `public/js/` — `data.js` (racers, paints, tracks), `track.js` (track geometry), `physics.js` (handling + bots), `draw.js` (all art, drawn in code — no image files), `main.js` (menus, race loop, HUD), `sound.js` (synthesized sounds).
- Add `?autopilot` to the URL to have your kart drive itself (testing aid).

## Known limits of this draft

- A computer has to host; phones can't host on their own yet (that needs a native app wrapper).
- Each phone trusts its own position (fine among friends, not cheat‑proof).
- No 3D — it's a top‑down view that rotates with your kart.
