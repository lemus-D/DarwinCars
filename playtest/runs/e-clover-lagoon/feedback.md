# Playtest feedback: Clover / Tubby Tub / Coral Lagoon (100cc, 2 laps)

Tester persona: casual player who has played a couple of kart games, not an expert.
Steering: started with keyboard-style -1/0/1, but in corrections I used intermediate values (0.2 to 0.6 and -0.2 to -0.5) often. Metrics show these in `inputs.steerValues`, so this is not a pure keyboard run.

## Setup and result

- Racer: Clover (Bunny, light). Kart: Tubby Tub (speed 4, accel 2, handling 3, drift 2, weight 5).
- Course: Coral Lagoon. Class: 100cc. Laps: 2. 5 CPU racers.
- Result: **DNF**, 6th of 6, at 105.2s race time. I was still in lap 2 when the harness ended the race. Four bots had finished (Nitro and Wobble at 85.2s, Skid 85.8s, Zoomer 87.3s, Turbo Tim 87.9s), and the harness ended the race about 17s after the last one.
- Steps used: 104 (of 200). Off-road time: 29.6s (28% of the race, 18 excursions). Boat/river time was large and most of it felt bad.

## Ratings (1 to 10)

- Steering/handling: **3**. Small inputs produced large heading changes (0.5 for 0.4s turned me 30 to 60 degrees). I overshot almost every correction. Full stick (-1 or 1) for 0.3s could turn the kart about 100 degrees. Two of my biggest losses came from this.
- Drifting: **2**. One drift (21.4s) rotated 163 degrees against a 9-degree road bend and put me on grass facing backwards. Details below.
- Speed/acceleration feel: **7**. Top speed 367 is reached quickly; boost pads and rings give a satisfying jump (569 speed). Grass cuts you to 155 and it feels very slow.
- Character and kart weight: **4**. I could not feel that the heavy Tubby Tub was different. The kart was just as twitchy as anything else, and nothing read as "bruiser". I cannot tell from text alone whether the weight stat affects bumps; bumps with bots were small (3 contacts, no visible effect).
- Items: **3**. I got one box (Magnet) at 13.1s, by accident while driving to the left box. I never used it. The HUD shows "magnet" with no description and no visible effect, and I never had a racer in range to test it on. Item boxes are easy to see ("rolling..." is clear), but the item itself is unclear.
- Course: **6**. Good land sections, clear glide gap with a boost ring. The river sections are long, and the road inside them is hard to read in the text output.
- CPU racers: **5**. They were fairly tame: they finished in a tight bunch and I never got close enough to be blocked or to block anyone. A casual player would see them as far ahead, not as rivals.
- Overall fun: **3**. The first 20 seconds and the glide felt good; the next 80 seconds were mostly fighting the steering.

## Top problems (most important first)

1. **Boat/river steering is too sensitive and has little grip.** Time: about 4.5s to 19.5s, then 36s to 52s, 60s, 79s to 83s, 95s to 104s.
   - What happened: in the river, a 0.4s input of -1 or 1 turned the kart 40 to 110 degrees. At 4.9s a full right input left me at 111 degrees off the road direction, facing the wrong way. At 40.9s I was steering right while the road curved left and went off the road. At 41.9s full left spun me 108 degrees.
   - Why it matters: a casual player cannot make the small corrections the road needs. The HUD helps (WRONG WAY, BOAT, OFF ROAD) but it cannot tell me the right input.
   - Metrics: I spent about 29.6s off road, and the river/grass time alone is about 20s of the race. Mean speed on road was 342.
   - Suggestion: lower the steer rate and add more lateral grip in boat mode (or ease turn rate at speed); make full-stick input a smaller heading change at high speed; give boat sections a visible wake or current cue so the road direction reads better.

2. **Drift over-rotation with no visible way to control it.** Time 21.4s to 22.8s.
   - What happened: a right drift (s=0.5, then 0.4, drift held about 1.6s) on a 9-degree right bend. Drift charge reached blue (0.70) at 1.4s, but the kart turned 163 degrees in that drift (over-rotation 154 degrees, per `drift.list[0]`). I went off road and ended facing backwards.
   - Why it matters: steering into or away from the drift did not visibly change the arc, and I did not know which way to steer. Casual players will likely see this as "the drift takes over".
   - Metrics: drifts 1 (blue), mean over-rotation 154 degrees, counter-steer used 0 times, ended off road 1 time.
   - Suggestion: cap drift rotation to the road's curvature plus a small margin; show a clear "steer into the drift to tighten" hint or a visual arc; test drift on a mild bend without speed-dependent over-rotation.

3. **Oil hazard hit at full speed right after a boost, with no time to react.** Time 60.95s.
   - What happened: I was at 569 speed after a ring boost. The HUD said "oil 252u ahead at 12% left" and I swerved right. I was still hit and went from 569 to 16 in about 0.7s, then recovered in about 1.5s.
   - Why it matters: it feels unfair. The text says the oil was clear, but the swerve came too late, and the penalty is near-total speed loss.
   - Metrics: hitsTaken 1 (oil, on ground). Hazard was seen 2 times before (630u and 252u ahead). I saw it twice more later and avoided it the second time, which suggests it is avoidable with earlier steering.
   - Suggestion: make the oil easier to see (larger, brighter, or a telegraph in the last 100u), and cut the spin time when speed is near-total. Maybe show a "hazard ahead" icon in the HUD.

4. **Magnet item is unclear and unused.** Time 13.1s onward.
   - What happened: I held it the whole race. There were no racers close enough for me to see its effect, and I was never sure if it was "magnet vs items" or "magnet vs racers".
   - Suggestion: add a short description on pickup, or add a visual pulse when the magnet activates; hold items should show what they target.

5. **Race-end timing and result text.** At 105.2s the race was called "RACE OVER. You finished did not finish." with me at 6th and lap 2 unfinished. The harness ended the race once all five bots had finished, and recorded a DNF. The wording "You finished did not finish" reads as a bug. (Likely harness, not game; see below.)

6. **Trick feedback is missing.** At 58.6s I tapped drift in the air (0.2s) and saw no trick event, no "trick" message, and no landing boost. `metrics.json` has no trick field. Either it did not register or it does not report. A casual player would not know whether the trick worked.

## What felt good

- The glide: the state text said "GLIDING (height 153)" and "lands in 924u", which made the gap easy to read.
- The boost ring in the air (ring at 59.4s, 569 speed) was a clear reward.
- Boost pads: they gave a satisfying jump to 569 speed.
- Item box visuals ("rolling...") were clear, and the item was added to the HUD immediately.
- The HUD text (OFF ROAD, WRONG WAY, BOAT, SPIN) was clear and well placed in the output.

## Anything that seemed like a bug

- A tap drift in the air (trick) showed no event (see problem 6).
- Race end: DNF at 105.2s with the player in lap 2. The harness ended the race about 17s after the last bot finished. This may be a harness rule ("race ends when the field is done"), not a game bug, but the message "You finished did not finish" should be fixed.
- A slipstream boost was reported at 1.7s and 2.8s but I did not see the slipstream labelled anywhere; the first time it reads as "BOOSTING" only.

## Harness notes (what got in the way)

- Steering authority in the text state is hard to read: a heading change per step is reported as a value but not as a rate, so I could not tell how much input to send. A "degrees per second at current speed" value would help testers.
- The 1s-ish step granularity and the 5-second segment cap made fast corrections hard. Corrections of 0.2 to 0.3 for 0.3 to 0.4s were the smallest I could usefully send. This may be partly why I overshot.
- The road-ahead line (center offset per distance) was the most useful signal, but in the river the "center" moved a lot between steps, and I misread it at least twice (steering the wrong way at 40.9s and 79s).
- The text does not say what items do when used. I could not test the magnet's effect.
- The race-end message is confusing (see Bugs).
- Metrics are useful (drift over-rotation, off-road list, steer histogram). The drift list does not record whether the drift was on the inside or outside of the bend, which would help with problem 2.
