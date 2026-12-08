# Playtest: Shelby + Zipper, Sunny Meadow, 100cc, 2 laps (focus: drift control)

## Setup and result
Shelby (heavy turtle) in Zipper (speed 2, accel 5, handling 4, drift 4, weight 1), Sunny Meadow, 100cc, 2 laps, 5 CPUs.
Result: DNF, 6th of 6. The race ended 20s after Wobble finished (95.0s). Lap 1 took 66.6s; I was on lap 2 at the end.
Mostly keyboard-style steering (-1/0/1) plus analog values (0.2-0.8) for drift tests.
Metrics: 35% of the race off road (39.9s, 19 excursions, 12 right after or during a drift). 24 drifts: 18 blue, 1 orange, 5 none.
14 of 24 drifts ended off road. Mean over-rotation 72 deg.

## Ratings (1-10)
- Steering/handling: 4. Normal steering is very sharp. A 0.3s tap of full lock turns 35-45 deg at speed, so I overshot constantly.
- Drifting: 3. See problems below.
- Speed/acceleration: 8. 0 to 354 in about 1.2s, and it recovers from grass fast. Fun.
- Racer+kart character: 4. Shelby's weight did not read as heavy. Bumps barely changed anything (bumped Zoomer and Tim at the start with no noticeable effect), and turning is twitchy rather than weighty.
- Items: 5. Got bee, turbo and cloud in lap 2. They were not very noticeable.
- Course: 6. Nice variety (glide, rings, river). The road has a lot of sharp bends with little warning.
- CPU racers: 7. They finished 95-102s and I never saw them after the first seconds.
- Overall fun: 5. The speed is fun, the drift frustrates.

## Top problems (drift focus)
1. **No soft drift. The drift arc is far too tight for mild bends.** Several attempts:
   - t=3.4: right drift, s=1 (0.2s), then s=0.3, into a 5-12 deg bend. Heading 6 to 127 deg off road in 0.8s. Off road at 103%, ended 430% right.
   - t=69.6: 20 deg right bend, s=1 (0.1s), then -0.6 counter-steer. Heading 5L to 68R in 1.1s (about 65 deg/s). Hit the edge at 98%.
   - t=45.5: left drift with s=0, about 65 deg/s. At the edge in 0.6s.
   - Measured rates: neutral stick about 65 deg/s, into the drift about 120 deg/s, 0.5-0.6 away about 28-70 deg/s (inconsistent). Full away about 10 deg/s. A 20 deg bend needs about 20 deg/s.
   Suggestion: lower the base drift rotation, or make the neutral stick hold roughly the car's current heading. Counter-steer should give a clearly lower rate than neutral, not just slightly. Cap rotation relative to the road.
2. **The soft-drift sweet spot is tiny and inconsistent.** At t=54 a +0.6 counter-steer left drift gave a clean 28 deg/s arc (heading 6 to 31 over 0.9s, stayed on road). The same stick values at t=58 (+0.4/+0.5) gave about 70 deg/s and went off road. At t=106 -0.5 gave about 90 deg/s. A 0.1 stick change doubles the rate. On keyboard (-1/0/1) it is unreachable: 0 gives about 65 deg/s, full away about 10 deg/s. Suggestion: smooth the steer-to-turn curve inside a drift, and check why identical inputs gave different rates (it may depend on boost state or drift age). Keyboard players need a medium option, e.g. a softer ramp on counter-steer.
3. **The drift start kicks the heading.** Pressing drift with s=1 for 0.1-0.15s gave 15-20 deg of heading in the first 0.25s (e.g. t=76.7 to 76.9). It is an instant rotation that cannot be softened, so even a "short drift" commits a big angle. Suggestion: ramp the drift turn in over about 0.3s, or scale the kick by steer value (s=0.2 did not start a drift at all at t=23 and s=0.5 did).
4. **Counter-steering hard cancels the drift unannounced.** At t=13.77 and t=42.77, holding full steer away ended the drift after about 0.2s, paid a blue mini-turbo (often while off road), and left me mid-bend. Players expect "away" to widen, not cancel. Suggestion: show it in the UI, or let full away hold a minimum drift.
5. **The orange spark is basically unreachable on a bend without leaving the road.** At t=49.2 I held a right drift for 1.7s (charge 1.37) in a long right bend. Heading ended 101 deg off the road direction, sideways at 62% right, then off road at 107%. Only 1 of 24 drifts reached orange. Suggestion: with fix 1, a long mild bend should be able to fill orange.
6. **Mini-turbo off road carries you far.** The boost keeps full speed (549) on grass, so a bad drift exit launches you 300-430% off road (t=4-6, t=14, t=50, t=59). Then you spend 3-6s crawling back at 147 speed (grass cap, no acceleration). Suggestion: drop the boost when off road, or make the grass penalty apply to the boost.
7. **Sharp bends work with the drift.** At t=94 (about 90 deg left, -1 start, -0.3 hold, +0.3 end) the drift tracked the road and held the center. So tight corners are fine and mild ones are the problem. This matches the owner's complaint.

## Shelby weight and feel
Top speed 354 reached in about 1.2s (accel 5 shows). Bumps were barely noticeable. Normal steering is much sharper than a heavy character should be (100+ deg/s at full lock, about 90 deg in 0.4s). Shelby does not feel heavy. Metrics show Shelby's racerWeight 4.4, mass 1.68, turnRate 2.95, driftRate 1.2, driftTurnMul 1.2. Grass is a hard 147 cap (offroadMax) for everyone, with no weight effect.

## What felt good
Acceleration, glide with rings (landed at 549 with boosts), tricks and landing boosts, the boat section, blue mini-turbo kick, drift pays off in sharp bends.

## Possible bugs
- Off road speed stays pinned at exactly 147 even while accelerating (no acceleration on grass at all).
- Boost kept speed at 549 off road for several seconds (see problem 6).
- Pressing drift with s=0.2 at 549 speed during boost did not start a drift (t=23). I could not tell if that is intended.
- Landed the ramp at t=78.5 at 197-228% right ("back on road" at 228% right) while gliding, so the ramp or road bounds look odd when you launch sideways.

## Harness notes
- A segment is held with constant stick, so keyboard-style 0.3s taps are coarse, and I overshot. That is partly my steering in 0.3-0.5s steps (about 0.25s resolution), not only the game.
- "Road 54 deg R" readouts are relative to my nose, which I misread twice (steered the wrong way). A sign confusion cost about 10s.
- The harness runs fine otherwise. Per-0.25s timeline is helpful for measuring turn rates.
