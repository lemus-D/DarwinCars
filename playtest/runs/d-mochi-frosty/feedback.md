# Playtest feedback: Mochi / Bumble Buggy / Frosty Peaks, 100cc, 2 laps (focus: low grip)

Steering style: mix of keyboard-style full lock (+-1, 0.6-0.8) and analog (0.1-0.5). Result: 6th of 6, 101.18s (laps 54.4 / 46.8; winner 88.0s). 26.8s spent off road. I am a mediocre driver; the numbers partly reflect that, but the pattern is consistent.

## Ratings (1-10)
- Steering/handling: 4. Heading changes fast and the path lags. Full lock for 0.5s at 360 speed went 14R to 59R and off the road. Small inputs (0.1-0.3) are fine. The ice is mostly slippery-but-fair at low input, but outside-of-bend slides after turn-in are too punishing.
- Drifting: 5. Gentle drifts (steer 0.3-0.6) hold a stable arc (e.g. ~42% right, heading 27R at 71s). Aggressive drifts over-rotate (mean over-rotation 61 deg) and 7 of 8 drifts ended off road.
- Speed/accel: 7. Reaches top speed in ~1.3s; boosts (557) feel great.
- Character/kart: 5. Weight/ice interaction not discernible.
- Items: 6. Rush, spring, triple x3 all gave boosts and were useful on ice; bomb was wasted.
- Course: 6. Two glides are fun; the S-bends and hairpin-rights after boost pads are brutal at 557 speed.
- CPU racers: 6. Cleanly faster than me, all finished 88-95s with no obvious interference.
- Overall fun: 5.

## Top problems
1. Boost + ice = uncorrectable exits. 8.2s, 9.2s, 42.9s, 73.1s, 85s, 91.4s: ring/pad/mini-turbo boosts of 557 into bends carried me 100-250% off the outside edge. At 73.1s a blue mini-turbo at heading 58R shot me to 213% right. Suggest: during boost, add grip or steering assist, or bias the boost direction toward the road; and keep boost pads away from bends on ice.
2. Off-road is a cliff. Speed collapses to 149 immediately and recovery takes 1-2s plus the kart drifts further out while I steer back. 26.8s off road total (26% of race). Suggest softer grass on this track or a stronger pull back toward the edge.
3. Heading/path decoupling with no visual cue available to me: after releasing steering the heading kept rotating (e.g. s~0 gave 3L to 38L over 1s at 10-11s) and lateral momentum persisted. Hard to learn the lag. Suggest damping yaw when steer input returns to 0.
4. Drift needs 0.6s hold to start rotating, then rotates fast; steering away mid-drift did not widen the arc usefully on ice. Orange (1.30) was never reached (0 orange, 5 blue, 3 none) because the road never allowed it.
5. Spring item: unclear what it did mechanically (burst to 558, left me 81 deg off heading at 64s). Bomb thrown forward with no one near landed 159% left, off road, useless.

## What felt good
- Glides: air steering is responsive and forgiving, rings give a clear boost, the trick tap gives a visible landing boost, landings are smooth (no ice slide on touchdown).
- Triple x3 as three boosts, rush, and the item pickup moment.
- Gentle drift arcs when kept to small steering.

## Possible bugs
- At ~3.67s "back on road" fired at 226% right, then glide began: the ramp seems to launch you even from far off the road/grass.
- Heading drifted left of road direction under s=0 / -0.1 several times (maybe a deadzone or residual yaw).

## Harness notes
- State text is clear. Lap 2 start/finish was not announced as an event. The race ended abruptly mid-glide approach (no line announcement). Position-across-road % is the main usable signal; 0.25s timeline was enough.
