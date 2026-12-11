# Playtest: Rumble (Hippo, heavy) / Comet / Neon City / 200cc / 2 laps
Steering style: thumbstick (analog values 0.1-1.0). Focus: expert play, mini-turbos, glides/tricks, drift control, weight.

## Result
Finished 6th of 6 in 92.1s (laps 49.6 / 42.5; winner 65.4s). 33% of the race (30.2s, 18 excursions) was off road; 9 of the 18 excursions were during or just after a drift. Drifts: 14 total (7 none-tier, 3 blue, 4 orange), 10 ended off road, mean 1.13s, mean over-rotation 33 deg. I am an imperfect driver and this is a text-only harness, so part of the poor result is mine; the points below are things I think are game-side regardless.

## Ratings (1-10)
- Steering/handling: 4. Turn response is very strong (full lock ~95 deg/s, 0.5 ~ 50-60 deg/s) yet the kart still slides wide at 477. Overshoots and understeer both happen.
- Drifting: 4. Orange mini-turbo is great, but the arc is hard to hold on the road at 200cc.
- Speed/acceleration: 7. 0-370 in ~1.5s is punchy; 477 cruise and 740 boost feel fast.
- Racer+kart character: 4. I could not feel Rumble's weight in any useful way (see below).
- Items: 5. Only one item box (triple x3), used once, nothing to aim at. Cannot judge.
- Course: 5. Hairpins arrive too quickly at boost speed; glide section with rings is the highlight.
- CPU racers: 6. They finish ~25s ahead; they pull away from the start (I dropped to 3rd by 2s) and never bunched up.
- Overall fun: 5.

## Top problems
1. Drifts slide to the OUTSIDE and leave the road (the headline issue). E.g. t=8.3s, 12.1s, 31.4s, 38.8s, 49.75s: drift right/left at 477 with steering s=0.5-1.0 into the drift and the kart still crossed the 230u road to 104-110% on the outside, then 1-5s lost on grass. 10 of 14 drifts ended off road; mean over-rotation is 33 deg, meaning the nose points well past the road direction while the position still slides outward (heading 30-60 deg off road yet kart still drifting out). Nose rotation and velocity are decoupled enough that a drift is not a tool for taking a bend, it is a coin flip. Suggest: reduce lateral slide in drift (higher drift grip), or make the drift trajectory follow the nose more, or scale drift turn radius so a 60-90 deg bend fits within 230u road at 477.
2. Boosts into corners are a trap. t=8.2s (740 after ring+trick into a 74 deg right at ~300u), t=19.2s (orange boost then 90 deg left), t=65.2s (orange then left hairpin): in each case I left the road at 740 and lost 3-4s (excursions of 3.9s, 2.2s, 2.75s). Lookahead of 700u is <1s at 740. Suggest: fewer hairpins right after boost pads/rings/glide landings, or visible/arrow signposting, or a faster-recovering grip while boosting. The sharp left (~90 deg, around t=17-19s and 64-66s) and sharp right (~80 deg, around t=2.5s, 8s, 26s, 56s, 84s) are the main offenders.
3. Heavy weight does not read. Mass 2.7, weight 4.4, but: bumps against the pack at t=1.4-2.3s (Zoomer, Nitro, Turbo Tim, Wobble, up to 11 contacts) cost me speed (369 -> 231) and a 82 deg spin and 5 places. Contacts happened in a pack start; being heavy did not let me shove them or hold my line, I was the one who got deflected (nose swung 82 deg L in 0.9s). Suggest: heavier karts should lose less speed/heading on bump and push lighter karts more; the trade-off (slower turn) is currently paid without the benefit. I could not test bumps against a lighter kart later in the race since I was alone.
4. Low-speed/post-bump steering is over-sensitive. After the first bump, s=-1 for 0.4s then -0.6 rotated 82 deg; at stick 0.5-0.7 on grass I rotate ~50-95 deg/s. Hard to fine-tune with an analog stick. Suggest a steering curve flatter around 0.2-0.6 or lower max turn rate at high speed.
5. Off road recovery is slow (213 u/s floor, 30s total). Boost carries speed on grass (orange boost at 77.0s kept 450 on grass), which is nice, but normal recovery takes 2-4s of 0.5 s steering with a very large run-up to rejoin (up to 300% lateral). The course has no walls, so a 3s shortcut/penalty is the only punishment; fine, but consider guard rails at hairpins.

## What felt good
- Orange mini-turbo: hold ~1.3s drift, release for 477 -> 740 for ~0.8s. Obvious sparks messaging (BLUE at 0.70, ORANGE at 1.30), clear payoff, and 4 achieved. Charge on a long gentle drift with away-steering (t=63-64s) was clean: counter-steering did straighten the kart as documented.
- Glide section: ring + tuck + trick gives a big, satisfying boost (506 -> 740) at t=5.7-6.3s and t=54-55s, plus a trick boost on landing. Tapping drift in the air is easy.
- Start: acceleration from 0 to 370 in 1.5s feels good; first boost pad on the straight is well placed.
- Lap 2 was 7s faster than lap 1, so the track is learnable.

## Possible bugs / oddities
- "Heading vs road direction" jumps by 30-50 deg between consecutive steps on bends even with small steering (e.g. 17 deg R -> 18 deg L in 0.6s at s=0.1/0.35), so it reads as the road direction rotating under you; it is hard to tell whether I turned too much or too little. Probably expected but confusing for tuning.
- Boosting overrides grass slowdown (450 on grass during orange boost): fine, maybe intentional.
- Only one item box was reachable on the route I took, so items were barely tested; the triple fired at nothing.

## Harness notes
- Step output is great, but the road-ahead "center Nu R/L" fields were more useful than "road X deg"; the latter flips sign relative to heading and is confusing for S-bends. A compact "steer suggestion" would help novices, but would defeat the test.
- Segments of 0.4-0.5s are too coarse at 740 speed; I had no way to react within a boost. Part of my off-road time is harness latency, not game design. Thumbstick values are sensitive enough that 0.05 granularity would help.
- Drift needs 0.5s of steering within press; first segment of drift often began with heading already behind the road, which I interpret as my planning, not the game.
