# Playtest feedback: f-pip-sky

## Setup and result

- Racer: Pip (penguin, light). Kart: Zipper (speed 2, accel 5, handling 4, drift 4, weight 1).
- Course: Cloudtop Gardens (Sky course). Class: 50cc. Laps: 2. 5 CPU racers.
- Steering style: keyboard. Note: I was asked to use -1/0/1 only, but I used many fractional values (0.1 to 0.6). See "Harness notes". Findings about steering sensitivity come from those mixed inputs, so they need a keyboard-strict retest.
- Result: 1st of 6, 119.38 s. Lap times 59.53 s and 59.85 s. Started 4th.
- Off road: 16.7 s total (14% of the race), 10 excursions.
- Drifts: 9 total. 7 blue, 0 orange, 2 with no boost. 6 of 9 ended off road. Mean over-rotation 26 degrees.
- Contact: 15 bumps, mostly with Turbo Tim, Zoomer and Nitro.
- Items: 4 boxes. Bee (hit Nitro), magnet (hit the pack), turbo (used on a bend, see problems). Bubble was held and never used before the race ended.
- Boosts: 8 pads, 6 rings, 7 slipstream, 4 glides.

## Ratings (1-10)

- Steering and handling: 4. Heading changes are far too fast for the input size. Small taps swing the nose 30 to 40 degrees, and I spent a lot of the race correcting overshoots.
- Drifting: 5. The mechanic is readable and the blue boost is satisfying when it works (about 307 to 475 speed). But the drift rotates much faster than mild and hairpin bends, and most drifts ended on grass.
- Speed and acceleration feel: 8. Top speed is high and the boost pads, rings and slipstream make the kart feel fast.
- Character (Pip/Zipper): 5. I could not tell weight mattered. Pip is light and bumps moved me a lot, but I could not tell whether that was Pip or the course.
- Items: 6. Item boxes are easy to see and the roll-then-reveal is a fun tease. Items were hard to collect because I missed several boxes, and the bubble never got used.
- Course (Sky): 7. Glide ramps, rings and tricks are the best part. The road itself has many tight alternating bends that punish the steering.
- CPU racers: 6. They bump a lot, and they did not feel unfair. I finished 1st against them.
- Overall fun: 6. The glide and boost loop is fun. The steering and off-road recoveries made the middle of the race frustrating.

## Top problems (most important first)

1. Steering overshoot at speed. The nose responds very quickly. In steps 1 to 7 and again around 70 to 72 s and 114 to 116 s, a 0.3 to 0.5 s input swung the heading 30 to 70 degrees. The same thing happens on straights with no racers close (70 to 72 s). A beginner will zig-zag and go off road. Suggestion: lower the steer gain at high speed, or add a dead zone so light taps give small changes. This was the biggest single source of frustration.
   - Caveat: my inputs were mostly fractional, not strict -1/0/1. Retest with keyboard-strict input before tuning.

2. Drift over-rotation and off-road exits. Metrics: 9 drifts, 6 ended off road, mean over-rotation 26 degrees.
   - 14.0 s: right drift on a mild right bend (road 15 degrees). Kart turned 84 degrees, over-rotated 70 degrees, ran off road at 105% right. About 8 seconds of recovery followed (15.5 to 23.9 s).
   - 26.0 s: left drift into a mild left bend (road 17 degrees). Kart turned 65 degrees, over-rotated 48 degrees, went off road.
   - 80.4 s: left drift, over-rotated 55 degrees, went off road.
   - 86.3 s: right hairpin drift, kart turned 68 degrees, went off road on the outside (104 to 111% right). Charge only 0.69, so no boost.
   - Suggestion: cap the drift rotation rate, or scale drift turn to the road curve. Make the 'neutral is a moderate arc' promise true on mild bends. Also consider that drifts started mid-bend tend to end on the outside.
   - Good counter-example: 46.2 s, right drift on a 25 degree bend. Kart turned 47 degrees, over-rotated 21 degrees, charged to blue, no off-road. Shows the mechanic works when the bend matches.

3. Post-drift heading is hard to recover. After the left hairpin drift at 108 s, the release left me 47 degrees right of the road. The state line does not say how far the boost will carry me or which way to turn. The post-drift direction should be easier to read.

4. Turbo used into a bend. At 55 to 57 s I used turbo while the road switched to a 40 to 58 degree right bend within a second. The turbo carried me to 94% left and then off road. Suggestion: warn about upcoming bends in the state line, or restrict the turbo on sharp turns.

5. The state line is hard to read when off road. Values like "position across road 244% right" and "heading 70 degrees R of the road direction" are hard to act on. A beginner needs a single cue: "turn left" or "turn right, road is behind you".

6. Rain cloud. At 81.4 s and 113 s a rain cloud slowed me to about 215 speed. The state line says "RAIN CLOUD (slowed)" with no hint of how long it lasts or how to escape. It also appeared right after a blue boost, which felt unlucky.

7. Item boxes are easy to miss. Boxes were reported "at 55% left/right" and I missed several of them while trying to line up. Item stayed "none" for the first 11 seconds. This matters less than the steering issues, but beginners rely on items to catch up.

8. Air trick is discoverable only through a hint. The "trick available (tap drift)" line in the glide state worked, and a tap gave TRICK DONE and a landing boost. But a beginner will not know what the trick does unless told. Suggest a short tutorial line or an on-screen hint the first time.

## What felt good

- Glide ramps and gliding. Holding gas in the air kept speed around 350 to 475. Air trick plus landing boost felt rewarding and chained well into a boost ring.
- The blue drift boost on a right bend at 46 s (307 to 475 speed, clean exit). The best single moment of the run.
- Item roll tease ("(rolling...)") and clear item-use feedback. The bee hit on Nitro was clear and immediate.
- Racers bumping me felt like a normal kart-racer collision, not a freeze.
- Lap 2 felt calmer once I stopped over-correcting. Glide, ring and trick loops gave clear rhythm.

## Anything that seemed like a bug

- Nothing I would call a hard bug. Possible issues to check:
  - The drift at 31.6 s slid outward to the left edge of a right bend. The state line shows the drift direction was right, so either the drift direction or the outward slide looks wrong. Worth checking with a strict keyboard run.
  - Drift rotation (up to 84 degrees in about 1 second) looks high compared with the road curve. Could be a tuning issue or a bug in the drift-to-road-curve scaling.
  - The bubble item was held from 70 s to the end of the race and never shown as used, with no way to use it by the finish. That is expected behavior for a held item, but I want to confirm the bubble item has an intended use trigger.

## Harness notes

- Steering style: the brief says keyboard players use only -1, 0 and 1. I did not follow that. My metrics show many fractional steer values (0.1 to 0.6 and -0.2 to -0.5). Any steering complaints should be retested with strictly -1/0/1 before acting on them.
- The brief's example for a mild corner (`s=0.5` then `s=0.3` for about 1 s) produced an over-rotation of 70 degrees, not a moderate arc. The brief's description of "neutral is a moderate arc" may not match what the game does at high speed.
- The state line reports position across road beyond 100% (for example "244% right"). This is useful for data but hard to act on; it may be worth a plain-language version.
- The step output format was easy to use. Timelines every 0.25 s made overshoot diagnosis possible.
- Report generation worked and metrics.json was complete (drifts, off-road excursions, contacts, items, boosts).
