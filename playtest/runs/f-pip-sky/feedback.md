# Playtest feedback: Pip / Zipper / Cloudtop Gardens (sky), 50cc, 2 laps

Tester profile: beginner, first race, keyboard-style steering only (s = -1, 0, 1). I never used a thumbstick or in-between values.

## Setup and result

- Racer: Pip (Penguin, light). Kart: Zipper (speed 2, accel 5, handling 4, drift 4, weight 1). Course: Cloudtop Gardens. Class: 50cc. Laps: 2. 5 CPU racers.
- Result: DNF. I was 6 of 6 and on lap 2 when the race ended (the race closes 20 s after the first finisher). Final standings: 1. Turbo Tim 123.2 s, 2. Skid 126.1 s, 3. Wobble 128.0 s, 4. Zoomer 133.1 s, 5. Nitro 133.3 s, 6. me.
- Lap 1 took 76.5 s. Race clock at the end: 143.3 s. Steps used: 130 (segments: 264).
- Off-road: 43.4 s total, about 30% of the race, across 22 excursions. Wrong-way: 0 s.
- Drifts on the ground: 0 (see harness notes; I did not attempt them because steering was unpredictable).
- Items: 4 boxes. Bee (used at 24.6 s, once), Bubble/shield (used at 40.8 s, worked), Cloud (used at 56.3 s), second Bee (never used).
- Boosts: 7 pads, 8 glide rings, 4 glides.

## Ratings (1 to 10)

- Steering/handling: 2. At 300 speed, a single 0.2 to 0.3 s pulse at full lock turned the heading 30 to 50 degrees, and the heading kept rotating after I released the stick. I could not hold a straight line or a gentle bend.
- Drifting: not rated. I never drifted on the ground, so I have no evidence either way.
- Speed/acceleration feel: 7. Reaching 300 was fast and satisfying. Glide rings took me to 465, which felt good.
- Racer and kart character (did weight matter?): 3. I could not feel any difference between Pip and the other racers. Everything I felt came from steering, which I could not isolate from the weight stat.
- Items: 6. The shield and the bee each did something visible. The cloud and the second bee gave no readable effect, and I could not tell who the bee was aimed at.
- Course: 6. The glides and glide rings were the best part. The ground sections were long, curvy and unforgiving, and the sharp hairpins came without much warning.
- CPU racers: 5. They were fast and I never met them in a way I could read. I was never close enough to bump them except once (Turbo Tim, 0.65 s). They finished well ahead.
- Overall fun: 3. The glides were fun. The ground driving was frustrating enough that I stopped enjoying the race before the first lap ended.

## Top problems (most important first)

1. **Steering is too sensitive at top speed, and the kart keeps rotating after the stick is released.**
   - When: from the first second (3.0 s, full right at 300 speed: heading went from 8 degrees left to 138 degrees right and I went off road facing the wrong way). Repeatedly after that, for example at 62.1 s (a 0.15 s left pulse gave 16 to 39 degrees of left heading with no further input).
   - Why it matters: a beginner cannot hold a line on a gentle bend. The result is a loop of overcorrection, grass, and recovery. Of the 22 off-road excursions, most began with an overcorrection, not a deliberate line change.
   - Suggestion: lower turn rate at high speed (speed-sensitive steering), add a small amount of yaw damping so the heading settles when steer is released, and possibly reduce steering authority for the 50cc class specifically. Weight 1 on a light penguin should not feel this twitchy. Numbers to check: setup.turnRate 2.81 and gripMul 1.06 from metrics.json.

2. **Recovering from the grass is very slow, and the grass speed cap is punishing.**
   - When: the first spin-out at 3.0 s took until about 15 s to get back on road (12 s). Later excursions took 2 to 6 s each. The longest run was 6.9 s, from 2.25 s, and 6.8 s from 10.25 s.
   - Why it matters: speed is pinned at 114 on grass (metrics offroadMax 113.95), so a single mistake costs 300 units of progress per second for several seconds. A beginner has no good way to get back once they lose the road.
   - Suggestion: a steering assist or a gentler grass-to-road rejoin (for example, a "snap back toward the road" when far off road and heading away), or let the kart rejoin the road at the nearest point after a few seconds.

3. **Long sections of ground road with hairpins that give little warning.**
   - When: around 60 to 66 s, 88 to 94 s, 116 to 120 s, 133 to 142 s. The road ahead changed from about 10 degrees to 80 to 130 degrees within 200 to 350 units, and the readout gave me roughly one second to react.
   - Suggestion: for 50cc, widen the road or reduce the bend angle on the sharp sections. Or add a visual warning on the course (a boost pad or arrow before a hairpin).

4. **Gliding is fun but it is also the only place I was not fighting the steering.**
   - When: glides at 17 s, 49 s, 82 s, 122 s, 124 s.
   - Why it matters: this is good, but it makes ground driving feel like the chore and glides like the reward. That is fine if the ground driving is fair. Right now it is not.
   - Suggestion: keep the glides as they are, and make the ground sections easier to hold a line on for 50cc so the two feel like one race.

5. **I could not tell whether my air tricks registered.**
   - When: tapped drift in the air at 50.45 s and 83.6 s. No trick message or landing boost appeared in the readout. The state line said "trick available (tap drift)" both before and after the tap.
   - Suggestion: show a trick name or a "trick" event in the readout and on screen, so a player can see the reward.

6. **Items: the bee was unreadable.**
   - When: at 24.6 s the bee showed up as a hazard 14 units ahead of me. I did not see it hit anyone, and there was no racer near me. Later, at 62 s, I picked up a second bee and never used it.
   - Suggestion: say who a bee is targeting, or make it obvious when it hits.

## What felt good

- Glide rings give a clear, satisfying speed jump (312 to 465 at 18.75 s and again at 50.8 s, 52.7 s, 83.5 s, 84.9 s, 125.8 s).
- The shield (bubble) was clear and useful. It made the oil ahead a non-issue.
- Glides are calm and easy to steer in the air, and the view of the next island is pleasant.
- Top speed of 300 on road feels fast, and boost pads are easy to hit.
- Glide landings often put me back on the road, which is a nice "catch" moment.

## Anything that seemed like a bug or odd behavior

- **Heading drifts left with no steering input.** At 58.5 s to 59.85 s, with s=0 on a straight road, my heading moved from 4 degrees right to 23 degrees left and I slid from centre to 83% left. Again at 79.2 s, s=0 gave 8 to 11 degrees of left drift over 0.75 s. This happened in several places, not just once. It may be a real kart pull, or a harness integration artifact (see below), but a beginner would experience it as the kart not going straight.
- **Heading keeps rotating after the stick is released.** At 62.1 s to 62.85 s, a 0.15 s left pulse at full speed was followed by about 50 degrees/s of continued rotation with s=0.
- **Off-road speed is pinned at 114** regardless of heading or time spent, which felt like a hard stop.
- **Bee hazard placement.** It appeared 14 units ahead at 286% right, with no racer near it.

## Notes on the test harness (so we can separate game problems from harness problems)

- Keyboard steering only gives -1, 0 or 1. At speed, a 0.15 to 0.3 s pulse at full lock produces a 25 to 50 degree heading change, so every correction overshoots. A thumbstick or a finer steer would likely feel very different. I could not test that, so please do not read my steering ratings as a verdict on the game's steering curve in general, only as what a keyboard beginner experiences.
- Short segments are the only way to make fine corrections. Segments below 0.1 s did not seem to help, and I did not test whether the harness timestep (0.25 s timeline) hides the actual yaw behavior. The heading-drift-with-no-input observations could partly be a timestep artifact. Worth checking with a finer timestep before treating them as physics bugs.
- The `drifts` metric is null in report output, and the drift count is 0. I did not drift on the ground, so this is me, not the tool.
- The "step" output reports only 0.25 s timeline points, so events shorter than that (for example the trick tap) may not be visible in the readout. This made it hard to confirm air tricks.
- The race ended at 143 s, about 20 s after the first finisher. That is by design, but it meant I was still racing when it cut off.
- I used about 130 of the 200 allowed steps. Most of the steps were spent recovering from grass, so the step budget was not the limit. The race was.
