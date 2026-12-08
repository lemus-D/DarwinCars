# Weight classes in DarwinCars: what happens now, and three options

I did not edit the repo. All scripts are in `playtest/analysis/scripts/weight/`:
- `common.mjs`: the stat models and the copy of `collide()` with settings I can change
- `spread.mjs` and `straight.mjs`: stats per racer and kart, time to top speed, cost of going off road
- `laps2.mjs`: clean laps
- `spin.mjs`: cost of a spin-out
- `bump.mjs` and `victim.mjs`: side bumps
- `pack.mjs`: 6-kart races
- `bumps_sessions.mjs` and `sess_stats.mjs`: counts from the 7 playtest replays

**How the tests were run.** The "clean driver" is the real `botInput` with a fixed skill-3 profile: skill 1.0, no rubber band, wobble 0, and 7 small lane/wobble variations averaged together (spread ±0.03–0.4 s). Lap times are the average of laps 2 and 3. Some proposed changes need small additions to `stepKart`, which I can't edit, so I copied their effect exactly inside my own loop each tick:
- The acceleration taper sets `stats.accel` every tick.
- The "stagger" lowers `stats.gripMul`.
- The nose-turn is done inside my copy of `collide`.

## 0. The main finding: a clean driver never uses acceleration
On the road, the clean driver spends **0.0–0.1% of each lap below 97% of top speed** and brakes 0% of the time. That holds on meadow, canyon and neon, at 100cc and 200cc (`speedprof.mjs`). Drifts don't scrub speed, and a mini-turbo follows every drift. Boosting takes up 9–22% of the lap, and boost speed is `maxSpeed*1.55` (physics.js:259), so a higher top speed counts again there.

**So clean lap time depends on top speed and almost nothing else.** Acceleration only helps after the start, a spin-out, a trip onto grass or a bump. Turn rate never limits the clean driver either.

This is why heavy racers win now, and why the Zipper's accel 5 is a trap pick for a good driver: Rumble/Tubby laps Meadow at 100cc **3.35 s per lap (7%) faster** than Ribbit/Zipper (43.48 s vs 46.83 s).

## 1. How it works now (physics.js:55-88, 431-447)
Combined weight `w` = (racer weight + kart weight) / 2. The current formulas:
- top speed: `+3.5*(w-3)`
- accel: `-20*(w-3)`
- mass: `0.6+0.4w`
- grass speed cap: `+10*(w-3)`

200cc multiplies speed and accel by 1.3, so the time to reach top speed is the same in every class.

| Kart (100cc) | Racer range Ribbit → Rumble: top speed | accel | 0→99% top | mass |
|---|---|---|---|---|
| Buggy | 356.5 → 363.1 (+1.9%) | 320 → 282 | 1.12 → 1.28 s | 1.40 → 2.16 |
| Zipper | 348.0 → 354.6 | 430 → 392 | 0.82 → 0.90 s | 1.00 → 1.76 |
| Comet | 368.3 → 374.9 | 265 → 227 | 1.38 → 1.65 s | 1.60 → 2.36 |
| Tubby | 365.0 → 371.6 | 255 → 217 | 1.43 → 1.70 s | 1.80 → 2.56 |
| 200cc | ×1.3 (Buggy 463 → 472) | ×1.3 | same times | same |

**Your example.** Shelby/Zipper has top speed 353.9 and accel 396. Ribbit/Zipper has 348.0 and 430. So yes, the heavy one is 1.7% faster at the top and 8% slower to accelerate. On clean laps Shelby/Zipper is about 0.8–1.2 s per lap faster.

**Bumps now do almost nothing.** The lightest combo (Ribbit/Zipper, mass 1.0) against the heaviest (Rumble/Tubby, 2.56):
- The light kart takes 72% of the shove: a sideways kick of 101 u/s and a 7.2% speed loss (−25 u/s at 100cc, −33 at 200cc).
- The heavy kart takes 28%: 39 u/s and −2.8%.
- In the measured side bump, the light kart moved sideways **4–5 u (4% of half the road width)** and lost **≤0.001 s**. It never left the road, from any lane, even if it waited 0.5 s before steering back.
- Why: grip 10 pulls the sideways kick back into line within about 0.1 s, and the speed loss comes back in under 0.1 s.

This matches the testers. Runs a, e, f and g all said weight or bumps were not noticeable.

**Where acceleration does pay now (100cc, averaged over 12 spin spots):**
- Spin-out: Ribbit/Buggy loses 1.57 s, Hoot 1.64, Rumble 1.73. Ribbit/Zipper loses 1.43, Rumble/Tubby 1.87.
- Standing start: 0.62 / 0.65 / 0.83 s, and 0.45 vs 0.99 s for the two extreme combos.
- One second on grass: about 0.58–0.62 s for every weight. Heavy's higher grass speed cancels out its slower acceleration.

**Break-even.** Light needs about **6 spin-outs per lap** to match heavy (0.92 s per lap gap ÷ 0.16 s per spin). The kart extremes need about 7.6. Neither happens.

## 2. The options I modelled (exact formulas)
| | top speed | accel | other `kartStats` | `collide` |
|---|---|---|---|---|
| now | +3.5(w-3) | −20(w-3) | mass 0.6+0.4w, grass +10(w-3) | share ∝ mass, kick 140, loss 0.10·share |
| A (linear) | +9(w-3) | −45(w-3) | mass 0.5+0.5w | as now |
| **A2** | +6(w-3) | −35(w-3), plus taper `accel *= 1 − 0.1(w−1)·(v/vmax)²` | grass **−8(w-3)** (light skims grass), mass 0.5+0.5w | share ∝ mass^1.5, kick 200, loss 0.15·share |
| **B** | **−5(w-3)** | −20(w-3) (light still quicker) | mass 0.5+0.5w | share ∝ mass², kick 260, loss 0.22·share, lighter kart's grip ×0.3 for up to 0.35 s |
| **B2** | as B | as B | as B | kick 320, loss 0.25, grip ×0.3 for up to 0.5 s, plus nose turned up to 0.25 rad away from the hit |
| **C** | no weight term (kart stat only) | −20(w-3) | as now, mass 0.5+0.5w | same as B |

**Clean laps, 100cc** (Light = Ribbit, Medium = Hoot, Heavy = Rumble, all in Buggy; average of laps 2–3):

| Track | now L / M / H | A2 | B | C |
|---|---|---|---|---|
| Meadow | 45.10 / 44.44 / 44.18 | 45.47 / 44.56 / 43.88 | 44.20 / 44.46 / 45.05 | 44.83 / 44.43 / 44.49 |
| Canyon | 48.23 / 47.73 / 47.35 | 48.59 / 47.75 / 47.18 | 46.91 / 47.95 / 48.61 | 47.66 / 47.74 / 47.85 |
| Neon | 42.65 / 42.32 / 41.91 | 43.10 / 42.37 / 41.86 | 42.11 / 42.12 / 42.70 | 42.64 / 42.35 / 42.22 |

- 200cc gives the same picture. Meadow: now 34.94 / 34.48 / 34.13; A2 35.28 / 34.54 / 34.05; B 33.95 / 34.55 / 35.00; C 34.55 / 34.49 / 34.53.
- Linear A at 100cc Meadow: 46.00 / 44.53 / 43.75, so heavy is 5% faster.

**Light vs heavy after incidents, 100cc (seconds lost):**

| | now | A | A2 | B | C |
|---|---|---|---|---|---|
| Spin-out, Ribbit/Buggy vs Rumble/Buggy | 1.57 / 1.73 | 1.48 / 1.72 | 1.59 / 1.82 | 1.58 / 1.65 | 1.65 / 1.62 |
| Spin-out, Ribbit/Zipper vs Rumble/Tubby | 1.43 / 1.87 | 1.28 / 2.17 | 1.39 / 2.13 | 1.45 / 1.82 | 1.46 / 1.78 |
| 1 s on grass, Ribbit/Zipper vs Rumble/Tubby | 0.58 / 0.62 | 0.55 / 0.72 | 0.46 / 0.89 | ≈ now | ≈ now |

**Side bumps.** The heavy kart angles 5° into the light kart at racing speed. The light kart starts in lane +0.3, +0.55 or +0.72 (1.0 is the road edge). It then waits 0.2, 0.35 or 0.5 s before steering back. That steering-back rule is my own simple controller, not game code. Results at 100cc:

| Model | Rumble/Tubby → Ribbit/Zipper | Rumble/Buggy → Ribbit/Buggy | Cost to the heavy kart |
|---|---|---|---|
| now / A2 | moves 4–6 u, stays on road, 0.00 s, any lane | stays on road, 0.00 s | ≤0.003 s |
| B (and C) | moves 42 u (37% of half-width). Off road only from lane 0.72: −0.49 / 0.58 / 0.65 s by reaction (200cc: 0.27–0.48 s) | moves 28 u, never off road, 0.00 s | ≤0.003 s |
| B2 | moves 75 u (65%). Off road from lane 0.55: −0.58 to 0.74 s. From lane 0.3 only at 0.5 s reaction | moves 50 u. Off road from lane 0.72: −0.63 to 0.68 s | ≤0.003 s |

A light kart that hits a heavy one in B loses 72–94 u/s, which costs it about 0.017 s.

**6-kart races with no items** (2 light, 2 medium, 2 heavy, all Buggy, skill-3 CPU profiles, 3 laps, 12 grid orders × 3 tracks = 36 races):

| Wins out of 36 | 100cc L / M / H | 200cc L / M / H | Average finishing place at 100cc (L / M / H) |
|---|---|---|---|
| now | 6 / 9 / 21 | 5 / 11 / 20 | 4.03 / 3.68 / 2.79 |
| A2 | 6 / 12 / 18 | 4 / 13 / 19 | 4.06 / 3.60 / 2.85 |
| B | 17 / 11 / 8 | 20 / 12 / 4 | 3.29 / 3.54 / 3.67 |
| B2 | 17 / 11 / 8 | 18 / 10 / 8 | 3.33 / 3.53 / 3.64 |
| **C** | **12 / 11 / 13** | **12 / 11 / 13** | 3.74 / 3.58 / 3.18 |

- Karts touched each other 27–53 times per kart per race. **Off-road time caused by bumps was about 0 s in every model**, because CPU drivers correct their steering 60 times a second.
- The 7 playtest replays: the player was bumped only 2–4 times per race, almost all in the first 5 s. The exception is Bao on Canyon at 150cc, with 13 bumps after t=10 s. Item spin-outs happened 0.3–1.5 times per kart per 2-lap race.

## 3. Balance risks
- **A / A2 (heavy faster):** the heavy edge counts on every straight and every boost, while light only gains in incidents.
  - Under A2, heavy is 2.9–3.5% faster on clean laps (1.2–1.6 s per lap).
  - Light gets back about 0.23 s per spin-out, 0.14 s per second on grass (0.43 s for the extreme combos) and about 0.3 s at the start.
  - Break-even is about 7 spin-outs or about 11 grass trips per lap. Heavy still wins about half the pack races.
  - It only balances if heavy's top-speed edge stays at about +1% or less, which may be too small to notice.
- **B / B2 (light faster, heavy bumps):** light is strictly better in time trials, when leading, and against CPUs (17–20 of 36 wins).
  - Heavy's payoff only comes from shoving a *human* who is already in the outer lanes and reacts slowly. That costs the victim 0.5–0.8 s, and heavy has to land it about 1.5 times per lap on that one rival to break even.
  - Getting shoved off the road by heavy CPUs could feel unfair, especially to kids. This is my inference; I didn't test it.
- **C (same top speed):** balanced on clean laps (within the ±0.3 s noise) and in packs.
  - It drops your "heavy = faster" idea. The weight feel comes only from bumps, grass and acceleration, and the acceleration difference is still subtle (0→top 1.08 vs 1.22 s for Buggy).
- **In every option**, Tubby and Comet beat Zipper on clean laps because the kart accel stat is nearly worthless. In C, Rumble/Tubby still laps 1.46 s faster than Ribbit/Zipper on Meadow. Kart balance needs its own fix.

## 4. Other ways to make weight matter
- **Make acceleration matter at all.** Lower base acceleration *multiplicatively*, so 0→top takes about 2–3 s.
  - With the current *additive* formula, TUNE.accel 150 drops Rumble/Tubby to accel 67 (7.3 s to top speed). That's absurd.
  - At TUNE.accel 150, the light/heavy spin-out difference grows to 0.36 s per spin.
- **Grass:** reverse the slope at physics.js:86 so light karts are faster on grass. A2 did this: one second on grass costs 0.46 s light vs 0.89 s heavy.
- **Boost:** `boostMul` multiplies top speed (physics.js:259) and gliding speed is tied to top speed too (physics.js:266), so any top-speed edge grows. A flat boost amount, or a weight-scaled one, would shrink it. Slipstream (room.js:535-549, DRAFT_TIME 1.1 s) could charge faster for light karts.
- **Item knockback:** the spin-out at room.js:494 is the same for every weight (1.1 s, speed ×0.35). It could be shorter for heavy (about 0.9 s) and longer for light, or blasts could push light karts further.
- **Drift charge by weight:** I tested ±10–15% per weight unit. It changed clean laps by ≤0.15 s per lap, so it's a weak lever.
- **CPU behaviour:** a short loss of control after a heavy hit is the only way CPUs feel shoves. Grip loss alone isn't enough.
- **If formulas change**, the stat bars in `src/main.js:205-211` (comboStats) and the light/heavy comments in data.js:7-8 need updating.

## Options to pick from
1. **C: same top speed, weight sets personality (the balanced choice).** No top-speed term for weight. Keep light = quicker acceleration. Give heavy strong bumps (mass² share, kick 260, light kart's grip ×0.3 for 0.35 s). Optionally reverse the grass slope. Measured: clean laps equal within noise, pack wins 12 / 11 / 13. Weight is felt in contact and recovery, not on straights.
2. **A2: heavy = faster, light = quicker, made noticeable.** Top speed +6/unit, accel −35/unit with a taper, light faster on grass, medium bumps. The difference is clearly noticeable, but heavy keeps a 3% clean-lap edge and about half the wins. Adding a multiplicative acceleration change (0→top about 2–3 s) would make light's recovery edge pay more.
3. **B/B2: light = faster and quicker, heavy = bully.** Top speed −5/unit plus big shoves (B2 knocks a light kart off the road from mid-lane, costing it 0.5–0.8 s). It's fun in close human races. But light dominates time trials, solo play and CPU races (17–20 of 36 wins vs 4–8 for heavy), and it can feel punishing.

Not measured: items, slipstream and rubber band in the pack races, and real human reaction (I used 0.2–0.5 s with my own steering-back rule). The CPU-only pack results probably understate how much B/B2 bumps hurt a human driver. That's an inference.

This comparison could be rerun on its own whenever the physics changes. The missing piece is a single command that runs `laps2`, `spin`, `victim` and `pack` for a list of models, kept under `tools/playtest/`.