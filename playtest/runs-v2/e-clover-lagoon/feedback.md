# Playtest feedback: e-clover-lagoon (re-test of items and hazards)

## Setup and result
Clover (Bunny, light) in Tubby Tub (speed 4, accel 2, handling 3, drift 2, weight 5), Coral Lagoon, 100cc, 2 laps, 5 CPUs.
Thumbstick style (analog values 0.05-1.0). Finished 6th of 6, 106.7s (laps 52.2 / 54.5). CPUs finished 83.6-84.6s.
metrics: 27.65s off road (about 26% of the race), drifts: 4 none-tier, 3 blue, 1 orange, 4 ended off road, mean over-rotation 45 deg, 1 counter-steer.

## IMPORTANT: what I could NOT test
I was last from about t=3s and never within about 500u of any CPU after t=10s. So:
- Getting hit by an item (spin length, speed lost): NOT observed. No hit event ever happened to me.
- Oil hop: NOT tested. I saw oil in the world twice (t=40s "oil 630u ahead at 25% left", then "oil 224u ahead at 34% left" while gliding, and it was behind me after the glide), but I was airborne/boosting over it and never drove into it or tried a short drift tap before it. Unknown whether it can be hopped.
- Sugar Rush CPU karts (warning, touch effect): NOT observed. No CPU was near me, and no "Sugar Rush kart" was ever listed in "Racers near you" or "Hazards".
- Only bump events I had were kart-to-kart bumps at the start (Skid t=1.15, Zoomer t=2.85, 3.55), no hit/spin.
Treat this as a weak re-test of hazards; the item pickup/use side and boosts on grass are covered.

## Items I got and used (all used immediately)
- Zap (t=11.7, used 11.75): event just says "zap". A hazard "zap 616u ahead at 311% left" appeared in the Hazards list and then drifted off far to the left (1232% left later). No message on who it hit, nothing near me. Confusing for a tester; unclear what it does or whether it hit anyone.
- Turbo (t=41.5, used 44.05 on the grass at 175% left): speed held flat 348 for about 1.2s, versus 171 normal grass speed. Boost on grass works as a rescue and feels right: not full speed but clearly better than the 171 grass crawl.
- Sugar Rush "rush" (t=61.8, used 61.85): gave me a long boost (BOOSTING for 4+ s, up to 563 on road, 348 on grass). Feels strong and good, but it carried me off the road (102% left at 62.85) because I could not steer at that speed with thumbstick values.
- Triple x3 (t=75.8): three separate turbo boosts, counter went x3 -> x1 after two taps, each kicked speed to 563. Clear counter, clean. Used 2 on grass/water, last at 76.85.
- Item boxes: picked up 4 times; the 55% left / center / 55% right layout is easy to read.

## Boosts on grass (focus item)
- Turbo at 175% left: held 348 flat while boosting, then fell to 171 after it ended. Good rescue.
- Boost pad / orange drift / ring boosts (563) hitting at an edge of road carried me straight off: t=35.2 went 563 -> 459 -> 355 -> 251 -> 171 in 0.8s once on grass. The drag when a boost hits grass is harsh (looks like boost gets cut quickly, not 348-held like the item boost). Inconsistent: item boost holds 348 on grass, pad/drift boost seems to bleed off in 0.8s. Worth confirming whether that is intended.
- Back on road after grass boost, speed recovers smoothly (e.g. 348 -> 432 at 67.6s).

## Ratings (1-10)
- Steering/handling: 5. Thumbstick is touchy: 0.6-0.8 caused 50-58 deg swings on the boat (t=7-9s); heading keeps turning about 0.3s after release so I overcorrected constantly. s=0 holds the nose, so on curving road you must hold a small steady value.
- Drifting: 5. Mini-turbos work (blue 3, orange 1, boosts clear). But drifting left from a right-pointing heading slid me out to 104% right (t=87s), and drifts at 563 speed after a boost sent me off the road 4 times.
- Speed/acceleration: 6. Boost speed of 563 vs top speed 364 is a big jump; boats at 338 feel slow vs road 364.
- Character/weight: 5. Light Bunny in Tubby Tub: I could not feel weight difference; bumps at the start did not push me noticeably.
- Items: 6. Boost-type items feel great and readable; zap gives no feedback; could not judge hit feel.
- Course: 6. Boat section and glide with rings are fun. Two sharp corners (hairpin at ~17s and ~67s) came into view very late; "road 143 deg L" after a boost surprised me.
- CPU racers: 5. I never saw them after t=10s; they finished at ~84s so they are far faster than me at this class. No rubber banding toward me visible.
- Overall fun: 6 (hurt by being alone and off road a lot, partly my own thumbstick overcorrection).

## Top problems
1. Hazards untestable when last: the CPU pack ran away within 10s (I was 6th at t=0.0 and 6th all race). Suggest a test option to start at the back of a pack, or spawn hazards on my racing line near the start. Numbers: nearest CPU >500u after t=10s.
2. Zap has no feedback (t=11.75): only an event string "zap". Suggest an event listing target(s) hit or "no target".
3. Boost carries kart off road at 563 speed with thumbstick (t=35.2, 62.9, 65.2, 77.8, 99.9): speed too high to correct, 5 of my 9 off-road trips began right after a boost. Suggest lowering steering lag / raising boost steering authority, or keeping boost pads away from corner entries.
4. Hairpins: the road ahead lists only show them 100-700u out; at 364 speed that is about 2s. Consider earlier visual warning (course feature line did not list "sharp left" corners).
5. Off road is very forgiving in position but costly in time: I could drive 335% off road with no wall or respawn (t=45.2), 27.65s off road total. Suggest a wall/respawn beyond about 150% so thumbstick overcorrection is not punished for 6+ s.

## What felt good
Triple / turbo / rush items feel rewarding and have a clear effect. Glide ring + trick gave a 563 boost that made the landing feel great. Mini-turbo blue/orange charge readout is helpful.

## Possible bugs
- Zap hazard shows position "311% left" then "1232% left" as I drive on: seems to be a projectile that flies off, but its coordinates looked odd.
- Boost duration after Sugar Rush used by me (BOOSTING at 66.3 from 61.85, about 4.5s) is much longer than other boosts. Check it is intended.
- Heading line sometimes jumped 10 deg R -> 127 deg R in 0.25s at the hairpin near 67s; this is the road direction changing, not a kart spin, but "WRONG WAY" flagged briefly.

## Harness notes
- play.mjs step stops at the finish of any CPU without ending; fine. Steps are 1.1-1.5s so the whole race took about 95 steps.
- No info on whether oil was hit; hazards list shows oil only by distance/lane. A "hit oil" event would help.
- The state does not list item boxes' lane picked or which lane I should be in beyond the Course line; ok.
