## Drift tuning exploration (DarwinCars)

**Bottom line:** the drift's arc at neutral steer is about 3x tighter than the roads need, and even full counter-steer turns harder than a typical corner. That is the owner's complaint. I recommend **set R0** (exact values below): neutral-hold drifts leaving the road at 100cc fall from 91% to 16%, a simulated reactive human goes from 88% to 4%, and a skilled drift line still beats not drifting by more (about 2.3 s/lap instead of 0.8 s/lap). R0 needs a 2-line code change. If you want TUNE values only, use **L2**.

Nothing under /home/user/DarwinCars was edited. All scripts are in `playtest/analysis/scripts/drift/`.

### Method
- **Physics copy.** `physx.js` is a copy of `src/shared/physics.js` with the drift block (physics.js:297-301) moved into a swappable function. I checked it against the original: 600 ticks with 385 drift ticks, state difference 0 (`verify.mjs`).
- **Bends.** `lib.mjs` finds 66 bends across the 6 tracks by curvature (at least 25 deg of total turn). The 10 that touch a glide gap are dropped, leaving **56 bends**.
- **Trials.** Each trial starts 50 samples before a bend, on the centerline, at the kart's top speed. The drift starts 4 samples before the point where curvature reaches 40% of the bend's peak.
- **Metrics** follow `tools/playtest/report.mjs:56-73`: off road = during the drift or within 0.75 s after it; over-rotation = |kart turn| − |road turn|.
- **Policies** (`lab.mjs makeDrift`):
  - **skill**: a model-predictive driver. Every 0.1 s it tries 9 analog steer values over a 0.6 s look-ahead, aims for the center, and releases when the road ahead straightens (under 0.1 rad of turn left in the next 0.35 s). It releases early ("bails") if every option would leave the road.
  - **key**: the same driver limited to steer −1/0/1 (keyboard, feathering allowed at 10 Hz).
  - **reactive human**: the same driver, but it decides only every 0.15 s and its decisions take effect 0.15 s late, with no prediction. It bails only when |lat| > 0.85.
  - **naive**: steer into the bend for 0.1 s, then neutral, release after 1.0 s.
  - **hold-through**: neutral for the whole bend.
  - **const**: one held steer value for the whole bend.
- **Laps.** Lap-2 time summed over all 6 tracks, compared with a pure-pursuit driver that does not drift. "Inside" means that driver also cuts to the inside of bends; it is the tougher baseline.
- **Karts.** Shelby+Zipper (the owner's kart), Ribbit+Zipper (light), Rumble+Tubby (heavy), each at 100cc and 200cc.

### 1. Why the drift feels harsh
Turn rate the road needs at 100cc top speed (354 u/s), measured over the 56 bends:

| | p10 | p25 | p50 | p75 | p90 | max |
|---|---|---|---|---|---|---|
| mean over the bend (deg/s) | 25 | 29 | 35 | 42 | 49 | 79 |
| sharpest point (deg/s) | 37 | 48 | 64 | 80 | 101 | 175 (Cloudtop hairpin) |

Current drift turn rates, steady state (`rates2.mjs`):
- Shelby+Zipper 100cc: full away 56, neutral 118, full into 181 deg/s. Normal full lock is 137. This matches your 57/116/175 figures.
- Full counter-steer is already about the median corner's sharpest point.
- Orange arrives at 1.52 s after turning 177 deg.
- Slip angle is 31 deg, so path speed is only 0.86 x speed: the drift itself costs about 14% speed.
- Every failed drift I logged ran off the **inside** of the bend (49/49 for the reactive human under current tuning; `lagdiag.mjs`). The kart over-rotates; it is not pushed outward.

### 2. Candidates, Shelby+Zipper 100cc (56 bends; lap times over 6 tracks)

| set | naive 1 s: off % / over-rot deg | hold-through off % | neutral held works (of 56) | skill: bail % / orange % / mean steer into | reactive human: off % / bail % / orange % | lap vs inside-line no-drift, s (skill / key / reactive / naive) |
|---|---|---|---|---|---|---|
| CUR | 91 / 75 | 96 | 2 | 55 / 2 / −0.77 | 88 / 86 / 0 | −4.8 / −3.6 / **+15.4** / **+10.4** |
| A (.50/.45, grip 4.5) | 63 / 41 | 88 | 10 | 0 / 34 / −0.51 | 29 / 48 / 7 | −11.8 / −11.3 / −1.8 / −10.3 |
| B (.45/.40, grip 4.5, charge .95) | 48 / 34 | 80 | 13 | 0 / 57 / −0.47 | 23 / 39 / 25 | −14.3 / −14.0 / −14.1 / −12.1 |
| C asym .42 +.55/−.32, grip 4.5 | 45 / 30 | 77 | 16 | 0 / 64 / −0.52 | 39 / 54 / 18 | −14.4 / −15.3 / −13.0 / −13.0 |
| D asym .40 +.55/−.30, grip 4.0 | 34 / 27 | 68 | 23 | 0 / 73 / −0.50 | 34 / 52 / 27 | −14.4 / −14.3 / −14.0 / −12.8 |
| E: road-relative cap (assist) | **0** / 16 | 45 | 34 | 0 / 64 / −0.29 | 2 / 45 / 20 | −14.3 / −14.4 / −14.0 / −14.0 |
| F: arc scaled by entry steer | 82 / 56 | 96 | 2 | 14 / 25 / −0.75 | 55 / 75 / 2 | −10.8 / −9.8 / +5.5 / −5.8 |
| L2 (TUNE only: .42/.40, charge .85) | 32 / 30 | 70 | 19 | 0 / 48 / −0.39 | 4 / 29 / 27 | −13.1 / −12.7 / −12.0 / −12.3 |
| **R0** (asym .35 +.50/−.35, grip 3.4, charge .85 time-based) | **16** / 20 | 54 | **27** | 0 / 54 / −0.28 | **4** / 29 / 32 | −13.7 / −15.0 / −14.1 / −12.6 |

- **Current tuning, skill driver:** it never leaves the road, but only by aborting 55% of drifts early while holding near-full counter-steer (mean −0.77). Even this perfect-model driver gains only 4.8 s over 6 laps against a non-drifter on the inside line.
- **Current tuning, reactive human and naive driver:** both are slower than not drifting at all. In full laps the naive driver spent 53.6 s off road.
- **E (road-relative cap)** is the most forgiving set, but it is a hidden assist: neutral follows the road on its own, and skill and naive end up equal (−14.3 vs −14.0).
- **F (entry-steer scaling)** does nothing for keyboard players, because they always enter at steer 1, which keeps the full 0.6 arc.
- **Raising driftGrip makes things worse.** Linear .40/.34 at grip 3.4 / 4.0 / 4.5 gives naive off 32 / 34 / 39% (`sweep2.mjs`). Because the kart over-rotates, a little outward slide helps. Keep 3.4, which means A's and B's grip change is counter-productive.
- **Strong "into" hurts reactive players.** It overshoots during their reaction time: with base .33 and floor 0, into .85 vs .95 gives reactive off 4% vs 9% at grip 3.4, and 5% vs 20% at grip 4.0 (`sweep3.mjs`). A full-away level near 0 helps them recover; at grip 3.4, into .85, floors 0 / .04 / .08 give reactive off 4 / 11 / 23%.

### 3. Across karts and classes

| set | combo | naive off % | hold-through off % | reactive off % | skill orange % | lap gain vs inside line, s (skill / reactive) |
|---|---|---|---|---|---|---|
| CUR | Shelby 200 | 95 | 96 | 93 | 2 | −2.0 / +24.8 |
| R0 | Shelby 200 | 38 | 52 | 20 | 36 | −9.4 / −7.9 |
| CUR | Ribbit 100 (light) | 95 | 98 | 93 | 0 | −4.0 / +23.5 |
| R0 | Ribbit 100 | 30 | 59 | 9 | 59 | −14.0 / −14.2 |
| CUR | Ribbit 200 | 98 | 98 | 95 | 0 | +0.2 / +30.4 |
| L2 | Ribbit 200 | 63 | 71 | 30 | 30 | −10.4 / −2.5 |
| R0 | Ribbit 200 | 46 | 52 | 30 | 36 | −9.7 / −4.9 |
| CUR | Rumble 100 (heavy) | 59 | 84 | 48 | 5 | −4.7 / +5.9 |
| R0 | Rumble 100 | 7 | 41 | 0 | 38 | −9.7 / −9.8 |
| CUR | Rumble 200 | 73 | 73 | 55 | 4 | −0.1 / +10.6 |
| R0 | Rumble 200 | 14 | 32 | 2 | 21 | −5.2 / −4.8 |

- **Light karts at 200cc are still the weak spot under R0** (46% naive off, 30% reactive off).
- **Optional class scaling:** multiplying the drift arc by cls^−0.35 (set R0c) brings Shelby 200 to 30 / 11% and Ribbit 200 to 36 / 27%. The cost is that full into at 200cc drops below normal lock.
- **I infer** the rest is general 200cc twitchiness rather than drift: normal full lock is 162-173 deg/s there. With a 0.2 s reaction delay, every set I swept still left the road on 21-40% of bends (lag12 column in `sweep2.mjs` / `sweep3.mjs`).
- **R0 per track, Shelby 100, naive off:** meadow 10, canyon 10, frosty 13, neon 11, lagoon 25, sky 27%. Current tuning: 82-100% on every track.

### 4. Recommendation: R0
In `src/shared/physics.js`, TUNE block (lines 22-29):
- `driftBase: 0.35`
- add `driftRangeIn: 0.50` and `driftRangeOut: 0.35`, replacing `driftRange`
- `driftChargeRate: 0.85`
- `driftGrip`, `driftEase`, `driftBlue` and `driftOrange` stay as they are (3.4 / 0.26 / 0.7 / 1.3).

Replace lines 298-299 with:
```js
k.driftCharge += dt * S.driftRate * TUNE.driftChargeRate * (0.4 + 0.6 * e); // charge by time, not by arc
const target = k.driftDir * (TUNE.driftBase + (rel >= 0 ? TUNE.driftRangeIn : TUNE.driftRangeOut) * rel);
```

What the player gets, Shelby+Zipper 100cc (CUR → R0):

| | CUR | R0 |
|---|---|---|
| full away (deg/s) | 56 | 0 (drift straightens, kart still slides) |
| neutral | 118 | 58 |
| full into | 181 | 140 (about normal lock, 137) |
| slip angle | 31 deg | 16 deg |
| path speed / speed | 0.86 | 0.96 |
| blue / orange arrive at | 0.85 / 1.52 s | 0.77 / 1.35 s |
| heading turned by orange | 177 deg | 83 deg |

Heavy Rumble+Tubby gets 0 / 44 / 106 deg/s, with orange at 1.62 s.

**Trade-offs:**
- **Drifting pays more.** Skill gain goes from 0.8 to about 2.3 s/lap (about 5% of a ~45 s lap). Orange goes from 2% to 54% of bends for a skilled driver.
- **If orange feels too common**, keep `driftChargeRate` at 0.75 with the old steer-weighted charge (set R75): orange 41%, gain −12.0 s per 6 laps, same control figures.
- **CPU racers get faster** (real `botInput`, 6 tracks x 3 karts): 150cc lap-2 sum 719.5 → 699.1 s (−2.8%), 200cc 620.3 → 613.2 s (−1.1%). CPU difficulty may need a re-check.
- **The drift entry kick** (heading after 0.25 s) only drops from 27 to 20 deg. It comes from your own full steer before the 0.26 s ease-in.
- **Fallback with no code change: L2** (`driftBase 0.42`, `driftRange 0.40`, `driftChargeRate 0.85`). It is better than A and B everywhere except slightly fewer orange drifts than B. Against R0 its naive off-road is about double (32% vs 16%) and neutral-hold works on 19 vs 27 bends.

**Keyboard vs analog:**
- **Keyboard** has three levels (main.js:637). Today they are 56 / 118 / 181 deg/s: neutral held works on 2/56 bends, so you must hold "away" (that works on 29/56). Under R0 they are 0 / 58 / 140: neutral, the natural input, works on 27/56, "away" straightens the kart up, and "into" handles hairpins. Tapping between away and neutral covers the gentle bends. The 10 Hz keyboard driver matched the analog one (−15.0 vs −13.7 s, 0 off road).
- **Analog** (stick with 0.2 deadzone at main.js:945, or touch) gets a smooth map. Half away is 29 deg/s under R0 vs 87 today, so the "tiny sweet spot" testers reported is gone. The into side is steeper (82 deg/s per full stick vs 58 on the away side). An optional expo curve on the into side would help analog players and leave keyboard unchanged; I did not test it.

### 5. Real problem or harness artifact
- **Real:** the excess turn rate (section 1) and inside exits are properties of the formula, measured without any AI in the loop. The playtester readings (65-120 deg/s, 72-81 deg mean over-rotation) are consistent with it.
- **Partly artifact:** the testers' 50-95% off-road share comes from coarse control. My perfect-model skill driver gets 0% under every set, but under current tuning only by aborting half its drifts and counter-steering constantly. The reactive human (0.15 s delay) gets 88%. Real players are somewhere in between, and that range is inferred.
- **Not modelled:** other karts, items, boost pads before bends (a boost before a drift will make things worse), and players taking an inside line instead of the center.

### Files
- `playtest/analysis/scripts/drift/physx.js` — patched physics copy
- `playtest/analysis/scripts/drift/lib.mjs` — bend finder
- `playtest/analysis/scripts/drift/lab.mjs` — drivers and metrics
- `playtest/analysis/scripts/drift/sets.mjs` — all candidate sets
- `run.mjs`, `agg.mjs`, `agg2.mjs`, `rates2.mjs`, `consttest.mjs`, `sweep2.mjs`, `sweep3.mjs`, `botlap.mjs`, `lagdiag.mjs` in the same folder; raw results in `out_<SET>.json`
- The folder also holds older files from an earlier run (`exp*.mjs`, `mini.mjs`, `sim2.mjs` and others) that are not part of this work.

These scripts could become a repeatable check that runs whenever TUNE changes. The missing piece is copying `lab.mjs` and `run.mjs` into `tools/` with a script entry that prints the section 2 table.