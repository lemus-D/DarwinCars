# Playtest feedback: Ribbit (light) / Zipper / Sunny Meadow / 100cc / 2 laps

Style: thumbstick (in-between steering values). Focus: re-test after handling changes (weight feel, grass recovery, bump shoves, gentle drifts).
Result: 6th of 6, 113.5s (laps 54.8 / 58.7). CPUs finished 95.7-98.7s. 29.5s (26%) of the race off road, 22 excursions.
Much of the gap is my own driving, not just the kart (see harness notes). Treat my times as low-skill-ceiling data.

## Ratings (1-10)
- Steering/handling: 5. Very quick yaw: ~25-40 deg/s at s=0.2-0.4 and ~100 deg/s at full lock at 357 speed. A 0.4s input at s=0.5 swings the nose ~40 deg. Hard to do fine corrections with a stick, so I zigzagged a lot.
- Drifting: 5. Starts and charges reliably, mini-turbos feel good, but the arc is not gentle (see problem 1).
- Speed/acceleration: 8. 0 to top speed (357) in about 1.25s (113 at 0.25s, 225 at 0.5s, 317 at 1.0s). Punchy. Boosts (553) are very noticeable.
- Racer+kart character: 6. Light acceleration and fast recovery are noticeable, but I could not confirm any "lightness" in bumps (problem 3).
- Items: 5. Only got oil, magnet and triple (never used the triple). No chance to judge them since nobody was near me.
- Course: 7. Readable, friendly, river is fun. Some bends reverse quickly (right bend then sharp left) which punishes drift over-rotation.
- CPU racers: 6. They ran away from me from the start; no rubber-banding toward a last-place player.
- Overall fun: 6.

## Light-kart feel (the focus)
- Acceleration: clearly quick. From a standstill I reached top speed in 1.25s; after grass (speed 191) I was back to 357 in ~0.7-0.8s on road, e.g. t=61-62, t=103-104. That is a strong light-kart advantage and feels good.
- Grass recovery: grass caps speed at 191 and you decelerate hard going in (357 to 191 in about 0.5s), but exit is fast. Net: grass costs about 1s per excursion, which is forgiving. I spent 26% of the race off road and was still only ~18s behind. If the goal is "light = punished by grass less", it works; if not, grass may now be too cheap. Also, at speed 191 yaw on grass is very sharp (nose swung 60 deg in 0.5s at s=-1/+1), which makes it easy to turn back but also easy to overshoot into the other side (t=17-19, 47-49).
- Bumps / shoves: only got contacts at the start (4-5 contacts with Zoomer and Turbo Tim between t=0.6 and 3.15, while in a pack, in the first 3s). I never saw a speed loss in the timeline from a bump: speed stayed 357 through them. At t=1.5 I was at s=0, 59% right and moving right, so I may have been nudged sideways ~19% of road width over 1s, but I can't separate that from the road curving. After t=3 the CPUs were out of reach (hundreds of units ahead) so I could not do deliberate bump tests. Honest verdict: I could not confirm that a light kart gets shoved noticeably; the contacts that did occur were not very visible. NOT enough data, needs a retest where I can stay in the pack (e.g. a CPU-only-ahead start with brake-free driving, or a lower field).

## Gentle drifts
- Not truly gentle: with the drift started at s=0.25-0.4 and held at s=0.25-0.35, the nose still rotates ~70-83 deg/s (e.g. t=57.6-58.6: 77 deg R in 1.05s; t=98.97-100: 77 deg in 1.0s). Steering "neutral" gave similar arcs, so the thumbstick value barely changes turn rate once the drift is going.
- Metrics: 13 drifts; 6 blue, 6 orange, 1 none. Mean duration 1.23s. Mean over-rotation 43 deg (worst 79). 5 of 13 ended off road, and 4 off-road excursions began during/just after a drift.
- A drift of the length needed for blue (0.7s) alone turns ~45-60 deg, so it fits only 40-60 deg bends. On the long mild bends (10-25 deg) a drift over-rotates badly and I had to release and counter-steer.
- Counter-steer away mid-drift works: s=-0.6 to -1 straightens quickly (t=58.65 to 59.65 maybe too quickly: I ended 181% right, but that was my release at 77 deg R).
- Positive: when the bend matches (e.g. t=41.5-43, right bend ~50 deg) a gentle drift gave an orange boost with no road departure. Boost on release is satisfying.
- Boost exits launch you wide: after an orange boost at 553, steering authority felt too low to hold the line (t=47.0: 40% off the left edge even with s=0.6-0.8; t=86-88, 105). Suggest more turn rate during a boost, or a shorter wide-exit.

## Top problems (most important first)
1. Gentle drift is not gentle (t=57.6, 98.9, 52.7, 78.4). Drift yaw ~70-83 deg/s even at s=0.25, mean over-rotation 43 deg, 5/13 drifts ended off road. Suggest: lower driftRate/the minimum turn in drift so s~0.2-0.3 gives ~35-45 deg/s, keep full-in for tight turns.
2. Normal steering feels over-sensitive with a thumbstick at high speed (everywhere). 0.4s at s=0.5 = ~40 deg swing, causing repeated zigzags and 22 off-road excursions, 18 of which had nothing to do with drifting. Suggest: soften the response curve near center or reduce turnRate (3.12) at top speed.
3. Light weight not evident in bumps (t=0.6-3.2). Speed stayed 357 through 4-5 contacts; no visible shove. Needs a dedicated retest. If the weight change was meant to show up here, it is not visible at CPU pack bumps.
4. Boost exit pushes you wide. After a boost at 553 the kart goes off the outside (t=47.2, 86.97, 105.3). Suggest more turn authority at boost speed.
5. Wrong-way on the first lap by t=17.9 (120 deg L of road) after a grass recovery, because grass yaw is very high. Suggest a softer yaw on grass or an auto-recenter.
6. CPUs never come back to a last-place player; I was alone from t~5s on, so items and bump tests are impossible. 

## What felt good
- Launch acceleration and quick grass recovery: light kart definitely gets going fast.
- Mini-turbo tiers (blue/orange) and the boost on release are clear and rewarding.
- Slipstream boost (t=2.95), boost pads, glide rings and the trick landing boost: all worked and felt great.
- Glide section over the gap and the river boat section are fun and clear.
- Readout of "road ahead" was accurate.

## Possible bugs / oddities
- After releasing a drift with charge 1.20 on grass: "off road: no boost". Fine, but no feedback besides event text. Not a bug, per the brief.
- Position across road numbers up to 204% right with speed 191 and no cap; kart can wander very far away from the road with no reset. Not a bug but unfriendly (t=100-102).
- Drifting did not change the speed: during drift, speed shows 357 even while holding gas through a mid-boost (t=22.85 drop from 553 to 490 at drift start). A drift starting during a boost cancels the boost (553 to 357 in 0.5s). That looks like a bug or surprising: drifting during a boost removes the boost (t=7.6-8.3, 22.0-22.9, 74.4-75.0 showed 553 dropping to 357 as drift began, except at 75.0 where it held). Not consistent.

## Harness notes
- The state is relative to the road, which flips meaning in S-bends; I misread "road N deg R/L" several times and steered the wrong way (my error, not game). A compact "steer toward" hint would help.
- Each step is a blind open loop of 0.5-1.5s, so with this yaw rate small corrections are hard; this inflates off-road time versus a real-time player.
- No way to know CPU speed or whether bumps pushed me; a "velocity change from contact" in the events would let us judge the weight effect.
- Hit 100 steps (244 segments), under the 200-step cap.
