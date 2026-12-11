# Playtest v2: after the handling changes (commit ae4b2ea)

Same 5 setups as v1 (A, B, E, F, G), same seeds and CPU fields, 2 laps each, AI testers sending real inputs.
Metrics in `runs-v2/*/metrics.json` were re-scored on the code each race was played on (ae4b2ea). The physics was
tuned again mid-run, which corrupted tester A's live view at about t=91 s. The harness now refuses to continue in that case.

| Run | Setup | v1 result | v2 result | Off road v1 → v2 | Drifts ending off road v1 → v2 | Mean over-rotation v1 → v2 |
|---|---|---|---|---|---|---|
| A | Shelby/Zipper, Meadow 100cc, keys | DNF | **1st**, 92.2 s | 35% → 13% | 14/24 → 4/33 | 72° → 28° |
| B | Ribbit/Zipper, Meadow 100cc, stick | 6th | 6th | 13% → 26% | 4/5 → 5/13 | 81° → 43° |
| E | Clover/Tubby, Lagoon 100cc, stick | DNF | 6th, finished | 28% → 26% | 1/1 → 4/8 | 154° → 45° |
| F | Pip/Zipper, Sky 50cc, keys | DNF | **1st**, 119.4 s | 30% → 14% | 0/0 → 6/9 | – → 29° |
| G | Rumble/Comet, Neon 200cc, stick | 5th | 6th | 20% → 33% | 13/20 → 10/14 | 46° → 33° |

Totals: finishes 2/5 → 5/5; wins 0 → 2; drifts ending off road 64% → 38%; orange mini-turbos 1 → 23.

## Still open
- 200cc drifting slid wide on hairpins (G). Since then, full-in drift has been restored to the old tightness
  (driftRangeIn 0.5 → 0.7). Neutral and away are unchanged.
- Mid-stick steering felt sharp (B, E, F). The real game now applies a response curve to stick and touch input,
  but the harness feeds raw values, so this needs a human check.
- Boosting into a hairpin throws you wide (A, E, G). Possibly a skill issue, possibly worth a softer boost exit.
- Heavy weight is hard to feel (A, G). Bumps were rare in these runs, so this is not well tested.
- Not a bug: a "drift kills my boost" report (B). The boost timer had simply run out.
- Harness: a tester at 1 s steps overstates off-road time; road-direction lines are easy to misread.
