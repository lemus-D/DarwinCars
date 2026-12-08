# Playtest: Ribbit (Frog, light) + Zipper, Sunny Meadow, 100cc, 2 laps (thumbstick-style analog steering)

Result: 6th of 6, 109.68s (laps 58.33 / 51.35). CPUs: Zoomer 91.6, Nitro 91.7, Wobble 94.6, Skid 95.0, Turbo Tim 95.1.
Metrics: 14.4s off road (13% of race), 5 drift attempts (4 blue, 0 orange, 4 ended off road, mean over-rotation 81 deg, 5 counter-steer uses). 140 steps.

## Ratings (1-10)
- Steering/handling: 4. Very high turn rate (~50-90 deg/s at s=0.3-0.4) plus input lag: heading keeps rotating ~10 deg after I release, so I overshot nearly every corner. Hard to hold a line on a 250u road at 348 speed; I wobbled edge to edge on straights.
- Drifting: 3. Over-rotates (81 deg mean). See problems.
- Speed/acceleration: 7. Recovery is very snappy (0 -> 237 in 0.75s after spinout; grass 130 -> 348 in ~0.7s). Top speed 348 is the same as nearly everyone, boosts (539) are exciting.
- Racer+kart character: 4 (could not verify weight). Light felt fine for acceleration, but I could not test shoving because I was alone from t~5s onward.
- Items: 5. Only got "triple" (mushroom x3, worked well, 539 speed). Walked straight into oil with it.
- Course: 6. Pretty, good variety (glide gap with rings, river). Some of the bends (hard right near start of lap and ~lap 1 t=50s, 70-80 deg left) are very tight for the speed.
- CPU racers: 5. They pulled away within seconds and were never seen again; all within 4s of each other, 15-18s ahead of me.
- Overall fun: 5.

## Top problems (most important first)
1. Drift arcs are far too tight / uncontrollable. Drifting left at s=-0.5 at t=7.8-8.8s: heading went 15 -> 117 deg off road direction in ~1s (WRONG WAY shown) on a ~40 deg bend. At t=66.4-67.2 (right) heading 6 -> 59 deg in 0.8s with counter-steer -0.4 applied; counter-steering barely slows rotation (t=31: s=+1 into a left drift held heading at ~78 deg rather than reducing it). Result: 4 of 5 drifts ended off road. Zero reached orange. Suggest: lower drift turn rate (driftTurnMul 1.2 x turnRate 3.12 is large, specifically for light/high-grip karts) and make counter-steer strongly widen the arc.
2. Drift start threshold is hidden. Pressing drift with s of +-0.2 to -0.5 at full speed often did not start a drift (4 failures at t=28-30s, 14s); it started with s ~0.55-0.6 sustained. Suggest a clear threshold (or start on hop + any steer) and tell the player.
3. Steering lag/over-rotation makes controlled corners difficult. e.g. t=81-83: s=-0.2 for 0.4s still added 15 deg of heading after release. Suggest reducing steering smoothing at speed or lowering turnRate; a thumbstick player cannot make fine corrections.
4. Off-road penalty is harsh: speed collapses 348 -> 130 (offroadMax) almost instantly, and with no self-centering a small mistake costs ~2-3s each time (I lost ~14s off road). Suggest softer slow-down for light karts or the first ~10% of grass.
5. Oil puddle: at 539 speed it dropped me to 0 and spun out for ~0.8s (t=56.45), costing ~3 seconds; harsh and hard to see approaching at boost speed.
6. Weight-class result is inconclusive: I never got to shove heavier racers in a meaningful way. Only start-line contacts (5-10 contacts with Zoomer/Turbo Tim in the first 5s, t=0.65-4.1) happened; I lost ~1 place worth of speed in each (e.g. 348 -> 264 at t=4.25 on bumping Wobble) but I also was still steering badly at the time, so I can't separate weight from handling. CPU field never let me catch up to try more.
7. Heading/"road ahead" readout can mislead: when road curves, "Heading: straight of road direction" while the nose actually moves off the road; with no self-centering, s=0 on a bend drives you off (t=19-20s).
8. Slipstream/boost pads and boost on grass: boost keeps 539 speed when off road (t=31.5, t=67.7) - good but it also sends you far off the road (up to 255% off) and still glides: odd glide start while far off road (t=68.25).

## What felt good
- Snappy acceleration after hits/off-road/spinouts; recovery never felt sluggish.
- Slipstream boosts early (speed to 539) and glide rings / landing trick boost were fun.
- River section transition felt good (BOAT speed 324 vs 348 land).
- Mushroom (triple) boosts are satisfying.

## Possible bugs
- Glide started at t=68.25 while 255% off road to the right (should the ramp trigger from there?).
- Drift "charge" accumulated slowly (0.5 in 0.4s) while counter-steering but drift ended automatically at 0.80 when off road; ok.
- Spin-out: speed readout 2 at t=57.10 then 236 in 1s: no accel penalty for spin recovery.

## Harness notes
- Steps are only ~1s each, and CPUs vanish quickly at the start so bump testing as a back-marker is impossible; a tester who starts last has no one to bump. The two testers' comparison would be better with a longer shared pack or bots that rubber-band.
- Heading-vs-road readout is relative to road at my position, easy to misread when road is bending; I steered the wrong way a few times because of confusion.
- No drift-state readout when drift fails to start; it simply doesn't say so.
