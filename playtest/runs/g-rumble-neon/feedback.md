# Playtest: Rumble (hippo) / Comet / Neon City / 200cc / 2 laps

Style: keyboard-ish steering (mostly -1/0/1, plus 0.2-0.8 values once full lock proved unusable). Result: 5th of 6, 73.55s (laps 38.98 / 34.57). Winner 65.7s. Off-road 14.7s (20% of race).

## Ratings (1-10)
- Steering/handling: 3. Yaw rate is huge at 487 speed and keeps rotating after releasing the stick (inertia). Full-lock tap for 0.5s = 72 deg off the road line.
- Drifting: 3. See problems 1-3. Powerful but unreadable.
- Speed/acceleration: 7. Feels fast, boosts to 755 are exciting. Off-road clamp to 213 is harsh.
- Character/kart: 5. Hippo mass hardly mattered (bumped Nitro/Zoomer/Wobble at 1.95-2.2s with no visible effect on me). Comet "wide turns" is real.
- Items: 6. Bee, oil, magnet (gives a boost), turbo all worked. Oil hit was unfair.
- Course: 5. Mix of true 90-degree corners and long bends, hard to tell apart at speed. Glide plus rings are fun.
- CPU racers: 6. Beat me by 3-8s; Turbo Tim won by 65.7s. Competitive, not oppressive.
- Overall fun: 4. 200cc is playable for a careful driver, but only with in-between steering values; keyboard players would be lost.

## Top problems
1. Drift entry over-rotates and caps out before blue. Drift start rotates ~90-100 deg/s; mean over-rotation 46 deg (metrics). Drift auto-ended at charge 0.60-0.65 (just under blue 0.70) at t=14.3, 21.3, 38.0, 51.3, 56.1: slip angle seems to hit a cap at ~45-55 deg. Metrics: 10 blue, 0 orange, 10 drifts with no tier, 13 of 20 drifts ended off road. Orange (1.30) was never reachable. Suggest slowing entry yaw, or removing the angle cap, or showing the angle limit in the HUD.
2. Counter-steer in drift is unreliable: steering away held heading roughly constant, but full away steer sometimes killed the drift (t=51.3) with no feedback. usedCounterSteer=13. Make "steer away" widen the arc predictably and never cancel the drift.
3. Drift needs |steer| >= ~0.5 to start (0.15, 0.3, 0.4 did nothing, t=22.9-23.7, 16.0-16.3) with no feedback. Add a lower threshold or a visible cue.
4. Drift slides outward: 13 drifts ended off road. Entering from the outside lane and drifting toward the outer edge (t=30.7, 44.4, 66.4) carries the kart off the road. Plus a drift boost still puts you 150%+ off road at 700+ speed.
5. 200cc steering lag vs corner spacing: tapping steer produces a delayed, overshooting heading (t=16.8, 57.3). Grass cut speed to 213 costs ~3s each time.
6. Oil hit at t=59.85 from the center lane with oil 18% off to the left: hit radius feels large, spin ~1s to 0 speed. Costs a place.
7. Course readout vs reality: some "90 degree" corners looked mild in the road-ahead data; hard to judge brake point. Brake+s=0.6 then drift (t=20, 46.9, 64.3) gave the cleanest corner entries, with a controlled drift at center at 64.3-65.2 reaching blue.

## Is 200cc playable?
Playable but twitchy: for a careful player with analog steering yes; with -1/0/1 it is chaotic. The 90-degree corners are takeable only by braking to ~350-400 and entering a drift with s=0.6 (hold with slight opposite steer), not by drifting at full speed.

## Heavy hippo vs CPUs
Weight did not help in bumps and acceleration was slow (accel 2). CPUs on lighter karts finished 3-8s ahead; the gap came mostly from my off-road time (14.7s), so skill, not stats.

## What felt good
Glide with rings and trick landing boost; blue mini-turbo kick; magnet/turbo items; passing Nitro with turbo at the end; the clean centered drift at t=64.3-65.3.

## Possible bugs
- Item readout said "oil 630u ahead at center" yet it spawned on me after I dropped it earlier; unclear whether dropped oil persists for the dropper. (Unverified.)
- Heading kept increasing with s=0 after a steer tap (yaw inertia) - maybe intended, but extreme.
- Magnet item used at t=68.2 gave a boost to 755 and sent me off road; unclear what it does.

## Harness notes
Steps of 0.5-1s are coarse for 200cc; state readout is good. "road N deg L/R" is relative to the nose, which took me several steps to read correctly. Drift state gives no hint why a drift did not start. No harness crashes.
