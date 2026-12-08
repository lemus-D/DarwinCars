# DarwinCars playtest triage: issues found across all 7 runs

I read all 7 feedback.md and metrics.json files plus summary.json. I also replayed every session.json with `simulate(cfg, log, {record:true})` to check the main claims against the per-tick playerLog.

Scripts are in playtest/analysis/scripts/triage/ (an.mjs through an5.mjs). Raw numbers are in playtest/analysis/scripts/triage/out.json. No repo files were edited.

**Harness changed during the playtest.** Two commits landed partway through:
- aa7ca3f changed the race-over text.
- 4c33497 added the trick state and a "nose is turning X deg/s" line to the readout.

So the testers did not all see the same readout. The *.start.txt files show the older Heading line, without the "(this changes on bends...)" hint.

**Results.** All 7 testers finished last or near-last:
- 6th: b, c, d
- 5th: g
- DNF: a, e, f

Share of race time spent off road: a 35%, b 13%, c 12%, d 26%, e 28%, f 30%, g 20%.

---

## Deduplicated issues

### 1. Drift arc is too tight for mild bends: no "soft drift", heavy over-rotation
- **Testers:** 6 of 7 (a, b, c, d, e, g). f never drifted.
- **What testers saw:**
  - a t=3.4: heading 6 to 127 deg in 0.8 s on a 5-12 deg bend.
  - b t=7.8: 15 to 117 deg in about 1 s, WRONG WAY.
  - e t=21.4: the kart turned 163 deg on a 9 deg bend.
  - Mean over-rotation (deg): a 72, b 81, c 43, d 61, e 154, g 46.
- **What I measured (kart yaw while drifting, on road, after the 0.3 s ease-in):**
  - Neutral stick: 96-117 deg/s (a 117, c 96, g 105).
  - Full counter-steer: still 46-61 deg/s (a 58, b 61, c 46, g 49).
  - Steering into the drift: 130-190 deg/s.
- **Why, from the code:** while drifting, steer is pulled to `dir*(0.72 + 0.38*rel)` (physics.js:25-26, 299-300). Full counter-steer still leaves 0.34 of full lock, multiplied by driftTurnMul 1.1-1.2.
- **Compared with the road:** at top speed, 47-67% of track samples turn at 10-46 deg/s. That is below the slowest possible drift yaw, so on most bends a drift held longer than a moment over-rotates.
- **Rate is not uneven.** a reported the rate as inconsistent, but the measured yaw falls steadily as counter-steer increases (a: -0.2 = 106, -0.5 = 87, -0.8 = 68, -1 = 58 deg/s). The 28 deg/s a saw at t=54 is most likely heading measured against a bending road. That is an inference.
- **Severity:** high.
- **Verdict:** real game issue. The tuning makes a gentle drift impossible whatever the input precision. Coarse control makes it worse, but the minimum yaw is the root cause.

### 2. Drifts end off road; the slide carries the kart outward
- **Testers:** 5 (a, b, c, d, g).
- **Evidence:** 46 of 86 drifts ended off road (a 14/24, b 4/5, c 7/28, d 7/8, e 1/1, g 13/20). c t=77.2: a left drift in a left bend slid to 136% right while boosting.
- **Why:** grip eases to driftGrip 3.4 (physics.js:335), against road grip 8.5-10.6.
- **Severity:** medium-high.
- **Verdict:** mostly real, a direct result of issue 1. Some share comes from late corrections by coarse AI control.

### 3. Orange mini-turbo is effectively unreachable
- **Testers:** 5 (a, b, d, g, plus c who got 0 orange).
- **Evidence:** 1 orange in 86 drifts (a t=49.2, which ended 101 deg off the road direction and off road).
- **Why:** charge to 1.30 at about 0.75 x driftRate (1.0-1.2) per second takes about 1.4-1.7 s. At a minimum of 46-117 deg/s, that means 70-190 deg of rotation.
- **Severity:** medium.
- **Verdict:** real. It follows from issue 1.

### 4. Steering is very sensitive at top speed
- **Testers:** 7 of 7. Steering ratings: a 4, b 4, c 3, d 4, e 3, f 2, g 3.
- **Evidence:**
  - c says full lock is about 200 deg/s.
  - f t=3.0: heading 8L to 138R and off road.
- **Measured full-lock yaw at 95% or more of top speed:** a 140, b 146, c 205 (150cc), d 128, e 123, f 134, g 128 deg/s.
- **Why:** the high-speed cut only removes 24% (physics.js:325).
- **Severity:** medium. I cannot judge it for a real player from this data.
- **Verdict:** mixed. The yaw rates are real. But the testers steered in 0.2-0.5 s chunks at full lock (30-100 deg per chunk) with about 1 s feedback, which overshoots almost by construction; f says so explicitly. This needs a 60 Hz human test before retuning. Speed-scaled steering is a reasonable candidate.

### 5. "Heading keeps rotating after I release the stick", "input lag", "heading drifts with no input"
- **Testers:** 5 (b, c, d, f, g).
- **Testers' examples:** f t=58.5 and 62.1, d t=10-11, c t=79.3.
- **Measured world yaw:** in all 176 windows of 0.5 s after steer went to 0 (on ground, not drifting), the kart angle changed by exactly 0.0 deg. The one exception was during a magnet pull (g t=68.2). Meanwhile the heading-vs-road readout changed by up to 63 deg (a), because the road bends under a kart that is going straight.
  - f t=58.3-59.1: world angle fixed at 236 deg while hdg went 11R to 10L.
  - f t=62.1: angle fixed at 281 deg while hdg went 16L to 37L.
- **No input lag:** steer changes the angle on the same tick (physics.js:328). c's "a 0.12 s tap shows nothing, then 20 deg later" fits the 0.25 s timeline sampling.
- **Real slip that remains:** velocity chases heading with a time constant of 1/grip, about 0.1 s on normal tracks. It is about 0.22 s on Frosty (grip 4.5) and about 0.2 s on water (waterGrip 0.5, physics.js:333).
- **Severity:** low.
- **Verdict:** harness readout artifact, not yaw inertia. Lateral slide on ice and water is real; see issues 10 and 11.

### 6. Off-road penalty is harsh, and recovering from grass is slow
- **Testers:** 7 of 7.
- **Evidence:**
  - f's first excursion at t=3.0 took about 12 s to rejoin.
  - c: 12 excursions cost about 10 s, which roughly matches the gap to the winner.
- **Cap and slowdown:** offroadMax is 37-44% of top speed (a 147/354, b 130/348, c 184/430, d 149/360, e 155/367, f 114/300, g 213/487). Speed drops to the cap at 416 x class factor u/s² (physics.js:258, then the gas branch), so about 0.5 s from 354 to 147.
- **Severity:** medium.
- **Verdict:** a real design and tuning choice, strongly amplified because coarse control produces many more excursions than a human would. The "speed pinned at exactly offroadMax, no acceleration" bug reports (a, f) describe the intended cap.

### 7. Boost keeps full boosted speed off road and launches the kart far out
- **Testers:** 4-5 (a, b, d, g; c mentions 136%).
- **Evidence:** a t=13.8: a blue mini-turbo fired off road and went to 549 speed, reaching lat 3.09 within 0.5 s.
- **Code:** physics.js:258-259. Boost max overrides the offroad cap.
- **Measured time off road at boosted speed:**

| Run | Seconds | Max lateral (edge = 1.0) |
|---|---|---|
| a | 7.42 | 3.9 |
| b | 1.55 | 2.6 |
| c | 2.65 | 3.0 |
| d | 2.90 | 2.3 |
| e | 0.70 | 3.4 |
| g | 3.38 | 3.8 |

- **Severity:** medium.
- **Verdict:** real. A human would trigger it less often, but any off-road drift release or pad hit can do it.

### 8. "Counter-steering hard cancels the drift" / "drift auto-ends just before blue"
- **Testers:** 2 (a t=13.77 and 42.77; g t=14.3, 21.3, 38.0, 51.3, 56.1).
- **Not a game behaviour.** All 19 drift ends at full counter-steer happened on a tick where the drift button was already released by the tester's next segment (a 8, b 2, c 3, g 6).
  - a 13.75: dbtn 1. At 13.83: dbtn 0, drift off, boost 0.63.
  - g 51.30: dbtn 1. At 51.38: dbtn 0.
  - Charges at the end of g's "auto-ended" drifts were 0.64-0.67: g released just before blue.
- **Only drift end with the button held:** c 68.43, caused by a rush hit and spin.
- **Code:** a drift ends only on release, speed below 120 x class factor, or going airborne (physics.js:287). There is no angle cap.
- **Severity:** none as a game issue.
- **Verdict:** harness or input artifact. See harness item H6.

### 9. Drift start threshold is hidden
- **Testers:** 3 (a, b, g).
- **Rule:** a drift starts only on a fresh press, while hopping (0.3 s), with |steer| strictly above 0.3 and speed above 160 x class factor (physics.js:284).
- **Measured failures:**
  - 6 fresh presses with |s| of 0.3 or less: a 22.87 (s=0.2), b 13.62 and 28.42 (0.3), d 23.17 (0.3), g 15.57 (0.3) and 22.62 (0.15).
  - 4 attempts with the button held over from the previous segment, so there was no fresh press: b 28.97 (-0.5) and 29.42 (-0.4), g 15.87 (-1) and 22.92 (0.4).
- **Testers' "needs about 0.5-0.6" claim** comes from those held-over presses, not a higher threshold.
- **Severity:** low-medium. A thumbstick player with light steer just gets a hop, with no explanation. Note that exactly 0.3 fails.
- **Verdict:** the rule is real and works as coded. The perceived threshold is inflated by the harness.

### 10. Boat and water steering is twitchy with little grip
- **Testers:** 1 (e, its top problem).
- **Evidence:** e t=4.9: full right left the kart 111 deg off the road direction. e t=41.9: 108 deg spin.
- **Code:** waterGrip 0.5, waterTurn 0.94 (physics.js:30-31).
- **Severity:** medium for Coral Lagoon.
- **Verdict:** real low grip, plus coarse-control overshoot and the "center moves between steps" readout problem e reported.

### 11. Boost plus ice gives exits that cannot be corrected
- **Testers:** 1 (d).
- **Evidence:** d at 8.2, 9.2, 42.9, 73.1, 85 and 91.4 s went 100-250% off the outside edge. At 73.1 a blue mini-turbo at 58R reached 213%.
- **Code:** Frosty grip 4.5 against 9-10 on other tracks (data.js:94). Boost max is 1.55 x top speed.
- **Severity:** medium.
- **Verdict:** likely real (low grip times boost speed). The tester's coarse inputs add to it.

### 12. Weight and character not felt; bumps barely matter
- **Testers:** 7 of 7 (b and f could not verify).
- **Evidence:** a: start bumps with no noticeable effect. g: bumped 3 CPUs at 1.95-2.2 s with no visible effect.
- **Code:** each contact costs speed x (1 - 0.1·ra), with ra = theirMass/(sum). Mass ranges 1.0-2.6, so the loss is 2.8-7.2% plus a 140·ra u/s push (physics.js collide). Bump counts were small (1-14, mostly at the start).
- **Severity:** low-medium.
- **Verdict:** real, in that the effect is small by design. Untestable here as well, because testers were alone after the first few seconds (see issue 15).

### 13. Oil spin-out is harsh and hard to avoid at boost speed
- **Testers:** 3 (b t=56.45 at 539 speed; e t=60.95 from about 569; g t=59.85).
- **Code:** hit radius 32 u from the kart centre (room.js:478). On hit: spin 1.1 s, speed x 0.35, boost cleared (room.js:494), then speed x 0.15 per second while spinning.
- **Visibility:** e saw the oil 252 u ahead at about 569 speed, which is about 0.44 s.
- **Severity:** low-medium.
- **Verdict:** the penalty size is real. "Couldn't react" is largely the 1 s readout. Visual telegraphing cannot be judged here.

### 14. Hairpins and sharp corners arrive with little warning
- **Testers:** 5 (a, b, c, f, g).
- **Evidence:** the 700 u text preview is 1.0-1.6 s at 430-666 speed.
- **Measured road turn rate at top speed:** samples above 100 deg/s are only 0-2% of each track. 46-100 deg/s is 5-22% (g/Neon 22%).
- **Severity:** low.
- **Verdict:** mostly a harness artifact (text preview, 1 s steps). A real player sees the track.

### 15. CPUs pull away and are never seen again; no rivalry
- **Testers:** 4 (a, b, e, f; c and g found the CPUs fair).
- **Evidence:** a, b and e started 6th on the grid. The CPUs finished within about 4 s of each other.
- **Severity:** low as a game issue.
- **Verdict:** mostly an artifact. The gaps come mainly from off-road time (c and g say so themselves). Rubber-banding is small (rubberMax 0.03-0.07). Whether a human feels the same cannot be judged here.

### 16. Race ends 20 s after the first finisher, producing DNFs
- **Testers:** 3 (a, e, f).
- **Code:** FINISH_GRACE = 20 (room.js:14). Race ends match exactly: a 95.05 + 20 = 115.02; e 85.2 + 20 = 105.18; f 123.25 + 20 = 143.25.
- **Correction:** e's "17 s after the last bot" is a misreading; the timer runs from the first finisher.
- **Severity:** low-medium. A novice can be cut off mid-lap 2; f's lap 1 took 76.5 s against a winner pace of about 61.6 s per lap.
- **Verdict:** real design behaviour.

### 17. Items are unclear: magnet, bee, cloud, spring, bomb
- **Testers:** 6 (a, c, d, e, f, g).
- **Harness side:** the readout gives no item descriptions.
- **Real issue found:** the magnet steers your kart toward the racer ahead at up to 1.6 rad/s, within 1400 u, ignoring the road (room.js:416-421).
  - g t=68.2-68.78: kart angle went 545 to 558 deg with steer 0 at 755 speed, then off road at lat 1.16. g reported "magnet sent me off road".
  - c t=21.0 also had the angle move during a magnet.
- **Severity:** medium for the magnet; low for the rest (mostly readout).
- **Verdict:** magnet auto-steer is a real issue. The other "unclear item" complaints are mostly harness readout; I did not check the real game UI.

---

## What testers consistently liked
- **Glides with boost rings (7 of 7).** Ring and trick boosts (465-755 speed), forgiving air steering, landings that put you back on the road.
- **Acceleration and quick recovery (7 of 7).** Top speed in about 1.2-1.6 s; recovery after spins and grass felt snappy.
- **Boost pads and the blue mini-turbo kick** (a, b, c, e, g). Triple mushrooms (b, d).
- **Trick landing boost** (a, b, d, g).
- **Drifting in sharp corners** (a t=94, c t=36 and 57.5, g t=64.3) and gentle small-input drifts (d).
- **Other single mentions:** river transition (a, b), shield/bubble (f), HUD flags OFF ROAD / WRONG WAY / BOAT (e).

## Harness problems testers reported (to improve the harness)
- **H1. Steps too coarse (7 of 7).** About 1 s observations and 0.2-0.5 s segments; constant stick within a segment; keyboard taps overshoot.
- **H2. Readout frame is confusing (a, b, c, e, g).** "Road N deg L/R" is relative to the nose, and "Heading vs road" changes on bends with no input. Several testers steered the wrong way; a lost about 10 s to it. Position % flips around curves (c), and the river centre jumps between steps (e). Partly addressed by the later "(this changes on bends...)" hint.
- **H3. Tricks invisible (c, e, f).** No trick event is emitted. room.js:273-274 pushes trick-land as a generic 'boost', the same as a pad, and nothing for the tap. sim.mjs:221 has no trick entry. In fact all 17 flights with an air tap paid the 0.98 landing boost, including e at 60.35 and f at 21.77, 54.45 and 85.67. Commit 4c33497 later added "TRICK DONE".
- **H4. No reason given when a drift fails to start (b, g).**
- **H5. Race flow not announced (d, e).** Lap changes are never announced. The race ends abruptly. e's message "RACE OVER. You finished did not finish." was a real harness string bug, fixed in aa7ca3f.
- **H6. Drift flag silently ends drifts (my finding from issue 8).** A new segment without `drift` releases the button and ends the drift, but the readout shows only "drift ended". The same mechanism causes held-over presses that cannot start a drift. Suggestion: report "drift released (button up)" and "drift button already held, no new hop".
- **H7. Short events hidden (c, f).** The 0.25 s timeline hides short events like taps.
- **H8. Turn rate not shown (e).** e wanted deg/s at the current speed; added later as "nose is turning".
- **H9. No item descriptions or targets (e, f, g).**
- **H10. No one to bump (b).** A back-marker has no one to test contact with; b suggests a shared pack or rubber-band test mode.
- **H11. Metrics gaps.** The drift list has no inside/outside-of-bend field (e). The `drifts` field is null when there are 0 drifts (f).

## One-off bug reports and how they held up
- **Glide launches from far off road (a t=78.5, b t=68.25, d t=3.67).** Confirmed, and f t=17.0 does it too. Launch lat was 2.27, 2.56, 2.27 and -1.70 while flagged off road. physics.js:208 checks only the track-index window, not off road or lateral position. Low severity; it is forgiving, but it looks wrong. I did not check whether it can be used as a shortcut.
- **Triple not consumed on a tap (c t=73.6).** Partly confirmed. The tap at 73.167 fired (boost to 1.1); the tap at 73.417, exactly 0.25 s later, did not. My guess is that it landed on the itemCooldown = 0.25 boundary (room.js:360). The 75.53 tap worked.
- **Drift while boosted wastes the boost (c t=50.4).** Not a bug. The boost had 0.07 s left when the drift started; speed then decayed normally.
- **"Counter-steer cancels drift" (a, g) and "drift angle cap" (g).** Refuted; see issue 8.
- **"Heading drifts left with no input" (f, d).** Refuted as physics; see issue 5.
- **g "my own dropped oil hit me".** Unverified; the hit event carries no owner. g's player log shows no oil-drop event (a quick check).
- **Bee spawned 14 u ahead at 286% right (f t=24.6).** Not checked.
- **Spin recovery has no acceleration penalty (b t=57.1, speed 2 to 236 in 1 s).** Matches the code; it is a design observation.
- **Slipstream shown only as BOOSTING (e).** The current sim.mjs labels 'draft' as "slipstream boost". e may have seen an older readout (inference).

---

Two things here are repeatable work for the harness owner, not one-offs. Each new playtest needs this same check of every claim against the replay, so the an.mjs checks could be added to tools/playtest/report.mjs. And H3 and H6 could be fixed in sim.mjs so the next round of testers is not misled the same way.