# Playtest: Bao (heavy panda) + Comet, Dusty Canyon, 150cc, 2 laps. Focus: high-speed cornering

Setup: keyboard-style steering (-1/0/1, plus occasional 0.3-0.6 values). Result: 6th of 6, 87.4s (laps 42.2 / 45.2). Winner 81.9s. 168 steps.
Metrics: 10.2s off road (12% of race, 12 excursions, 7 right after a drift); drifts: 17 no-tier, 11 blue, 0 orange; mean drift 0.71s; mean over-rotation 43 deg; 7 drifts ended off road.

## Ratings
- Steering/handling: 3/10. At 430 u/s full lock turns ~200 deg/s with noticeable lag; 0.5s of s=1 = ~50 deg and off the road. I oscillated all race.
- Drifting: 4/10. Charges and boosts fine, but with neutral steer it keeps rotating ~80-90 deg/s, and the slide pushes you outward.
- Speed/accel feel: 7/10. 0 to top in ~1.6s; boosts (666) feel great, but the gap vs 430 is huge.
- Racer+kart character: 5/10. Comet's "wide turns" read as twitchy rather than wide; heavy weight showed only in bumps costing speed (~40 each).
- Items: 6/10. Bee, bomb, magnet, triple all worked but gave little visible effect; no clear feedback on whether hits landed.
- Course: 6/10. Switchbacks are fun in concept; glide gaps and rings are the highlight. Hairpins arrive faster than the readout updates.
- CPU racers: 6/10. Fair pace (they finish ~82s), no obvious cheating, but they run the lines cleanly and I got spun out by a "rush" with no counterplay.
- Overall fun: 6/10.

## Top problems
1. Steering too sensitive plus input lag at top speed (all race). Full lock rotates ~200 deg/s; a 0.12s tap often shows no heading change then lands ~20 deg later (79.3-79.5s: s=-1 for 0.12s moved heading 27R to 25R, next 0.25s swung it a further ~21 deg). The 0.1s-tap precision needed for keyboard play is unrealistic. Suggest speed-scaled steering authority (less lock at high speed), a smoothed ramp-up of steer input, and consider making keyboard steering ramp rather than snap.
2. Drift over-rotation and outward slide. s=0 drift at speed rotates 77 deg in 1.0s (10.4s: spat me off at 107% right); mean over-rotation 43 deg. While boosting (666), a left drift in a left bend slid me to 136% right (77.2s). Counter-steering (10 uses) only slows rotation to ~27 deg/s. Suggest lower base drift yaw at neutral, and an outward-slide cap so a drift in the right direction does not leave the road.
3. Off-road is brutal: speed falls to 184 floor (43% of top) and recovery with the lag in (1) takes 2-3s each time; 12 excursions cost about 10s, roughly my whole gap to the winner. Suggest a gentler grass penalty or wall-less soft edges at corner exits.
4. Hairpins have little warning. The road-ahead 700u preview at 430-666 u/s is 1-1.6s; 100 deg right/left hairpins (e.g. 22.9s, 79.5s) cannot be read in time. Need brake use (I never found it necessary or useful: braking was never needed because corners were solved by steering) so cornering feels like steer-only; suggest tuning corner radii or adding track-side arrows.
5. Rush hit at 68.4s: spun to 0 speed, 4th to 5th, with no warning. Add an incoming-hit cue.
6. Trick feedback: tapping drift in air gave landing boosts (19.1s, ~31s), but no event/indicator at the tap, so I could not tell when it counted.

## What felt good
- Glide gaps are excellent: rings chain boosts (666 u/s), and a trick plus rings took me 5th to 3rd at 19s. Rings alternate sides (46-50% L/R), which makes aiming interesting.
- Blue mini-turbos and boost pads feel punchy. Slipstream boost exists.
- Acceleration and bump feedback; lap 1 to 2 transition clean.
- Drift tight sweepers at 36.0s and 57.5s felt great when I got the heading right.

## Possible bugs
- Drifting while boosted seems to cancel or waste the boost speed (666 to 474 within 0.4s of starting a drift at 50.4s); unclear whether intended.
- Item taps while holding drift sometimes did not consume a triple (73.6s x2 stayed x2).
- "item boxes in 182u" passed without pickup when off-center; fine, just noting readout.

## Harness notes
- 0.25s timeline resolution plus step lag meant I often saw results after the fact; fine, but corrections lag in both game and harness. Position readout "% left/right" flips around curves, harder to read than heading. s partial values helped. Max 5s segments not a problem.
