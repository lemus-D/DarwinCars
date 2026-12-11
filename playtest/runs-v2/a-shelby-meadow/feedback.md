# Playtest feedback: Shelby (heavy turtle) / Zipper / Sunny Meadow / 100cc / 2 laps (keyboard steering, -1/0/1 only)

## Setup and result
Shelby in Zipper (top speed 357, accel 399, turnRate 2.95), Sunny Meadow, 100cc, 2 laps, 5 CPUs, seed 11. Keyboard style: only -1/0/1 steering, taps of 0.12-0.3 s.
Result: DNF, "#6 of 6, lap 1". Standings: Zoomer 93.8, Skid 94.7, Wobble 96.5, Turbo Tim 102.4, Nitro 106.4.
That result is NOT a true reflection of my driving. At t=52.4 I was 1st on lap 2 (300+u clear at t=89) and ~40 s into lap 2 when the game reported "Lap 1/2, Place 6/6" at t=91.4 instead of finishing (see Bug 1). First lap took 49.9 s (incl. ~12 s lost to my own off-road mistakes in the opening seconds); lap 2 about 41 s.

## Ratings (1-10)
- Steering/handling (keyboard): 6. Full lock is very strong at speed: a 0.12 s tap turns ~25-30 degrees, 0.3 s turns ~40+ degrees at boosted speed. Controllable with 0.1-0.15 s taps, but a keyboard player has no gentle option except drift-neutral. On grass the nose spins up to 169 deg/s.
- Drifting: 7. Soft drift into a mild corner works: tap 0.12 s into drift, then s=0 (neutral arc ~50-70 deg/s) kept me within ~35% of center for the whole drift many times (t=16, 22, 63, 68-70, 78 etc.) and paid blue/orange mini-turbos. But see Problems 1 and 2.
- Speed/acceleration: 8. 0 to 357 in ~1.1 s, back to top speed from grass in ~0.5 s once on tarmac. Boosts (553) feel great; they chain easily.
- Character/weight: 5. Shelby (weight 2.7, "heavy") hardly felt heavy: accel is instant and I could out-boost the CPUs. Bumps with CPUs (7+ contacts with Zoomer) cost little speed.
- Items: 6. Got turbo/"magnet" (acts as a boost), zap (used, fine), oil, cloud. Magnet behavior is unclear: I could not tell it was a magnet vs. a plain boost. Got hit by a zap at t=54 (fair).
- Course: 7. Wide, friendly, readable. The river section with tight 60-90 degree bends right after boost is where I lost the most.
- CPU racers: 6. Beatable (4th to 1st in ~3 s with boosts), pace fair. They finished 93-106 s.
- Overall fun: 6 (would be 8 without the lap bug and the boost-drift slide).

## Top problems (most important first)
1. BUG: lap counter dropped a lap at the finish and the race never ended for me (t~91.4). I was in lap 2, 1st, near the end; state suddenly read "Lap 1/2 | Place 6/6", racers none near. Race result: DNF. Afterwards the "road ahead" matched the lap-1 start area (glide ramp, item boxes in the same places), i.e. I was replaying lap 1. Between t=96.5 and 104 I was reported at 604% left of road with speed 7 (stuck at/near world bounds, needed ~7 s to get back). Likely nearest-segment / prog wrap at the start/finish line (k.lap = floor(prog/N)+1 in physics.js dropped; the "consistent" anti-shortcut check may have discarded a legit finish-line step, or a nearest() jump put me on the other branch of the track). Suggest: log prog/idx when lap decreases, and make lap never decrease.
2. Drift while boosted (553 u/s) slides outward badly and often off road. Examples: t=25.2 (right drift, left edge, 121% left), t=71.5 (left drift in river, 122% right), t=46.2 (121% left), t=44 (97% right), t=88 (91% left). In several I was steering fully INTO the drift. Cause: the kart keeps its pre-drift velocity heading, so a drift started at 553 behind a boost goes wide. Suggest: scale outward slip with boost speed, or give the drift a stronger grip ramp in the first 0.3 s, or cap boosted speed while drifting. Mild drifts at 357 are fine.
3. Drift started with heading already off the road direction carries you off (t=94-95: started a drift at 29 degrees R of the road, ended 128% right; t=116, t=121 sliding 67% to 97% right while drifting "left"). In these cases my input was wrong, but the penalty (3-4 s lost) is steep. A visible/readable "slip angle" or slightly faster grip recovery would help.
4. Over-rotation: mean over-rotate 63 degrees per drift (metrics). Anything over ~1.5 s overshoots the road direction by 35-45 degrees and bleeds speed from 553 to ~330 over the drift. Steering INTO the drift at 0.3-0.5 over-rotates; neutral is the right default. Suggest documenting that or lowering the into-drift turn multiplier (driftTurnMul 1.2).
5. Keyboard full-lock too twitchy at boosted speed: a 0.1 s tap at 553 u/s changes heading ~15-25 degrees, so correcting after a boost often over-corrects (I zigzagged ~15 times after boosts: t=10.8, 11.1, 24, 36, 45, 88). Suggest reducing high-speed turn rate further for boost speed or smoothing digital steering (ramp s to +-1 over ~0.1 s) for keyboard.
6. The 0.5 s grass recovery is generous but off-road still costs ~12 s over the race; at 177 u/s on grass with nose spinning to 169 deg/s it is easy to spin in grass (t=2.5 I turned 180 degrees from a single 1.5 s full-left hold; my own error but unforgiving).

## What felt good
- Soft drift into mild corner: stay-on-road works with neutral steering; mini-turbo blue/orange feedback is clear (spark state in state line).
- Boost chaining, glide ramp + rings + trick landing boost.
- Wide road, friendly first lap. Rubber-banding feeling is fair: I was 1st for most of lap 2.
- Zero accel lag and quick recovery from grass.

## Possible bugs
- Lap decrement + 604%-off-road stuck state described in Problem 1.
- metrics.json off-road excursions list shows 50.8 s "off road" starting at t=53.2 with maxLat 6.06, and 9.4/9.8 s excursions at t=30 and t=42 with maxLat ~6.1. Those do not match what the state lines said (I was mostly on road/boat/river), so they look like the same nearest-index/lat glitch, or river/glide sections being counted as off road. "endedOffroad 17/24 drifts" in report.mjs is therefore inflated; my real count of drifts carrying me off road is about 7 of ~45.
- "Magnet" item: no visible difference from a boost in the state events; unclear.
- Zapped at t=54.0 while in 1st (expected).

## Harness notes
- State line gives enough info; "road X deg L/R, center N L/R" is easy to misread: I repeatedly steered the wrong way (t=2, 11.5, 76) because "Heading: N deg L of road" and "road N deg R" use different frames. A single "steer left/right" hint would help.
- The race ends 20 s after the first finisher, so the DNF came from the lap bug, not from time.
- Step output after RACE OVER does not print a finishing summary other than standings; metrics.json laps/lapTimes are empty because of the bug.
