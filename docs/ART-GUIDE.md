# Art guide

Everything you see is built in code (three.js geometry and canvas-painted textures); there are no image or model files.
The look: a hand-made toy world. Rounded, soft, warm sunlight, coloured shade, a clear palette per course.

## What makes a course look designed (and what makes it look generated)

1. **A course is a sequence of places, not a scatter.** Split the lap into 5 to 7 stretches, each with its own idea
   ("orchard lane", "windmill hill", "the bridge over the creek"). A player should know where they are from one glance.
   Never sprinkle every prop type evenly along the road.
2. **Group things.** Trees stand in copses of 3 to 7 with one tall one, flowers in drifts of one colour, rocks in families
   that lean the same way. Leave calm empty ground between groups; the eye needs it.
3. **Few colours.** Pick a dominant hue family, a secondary, and one accent used sparingly for the things you should look at.
   Do not use all six candy colours (`PASTELS`) in one view. Natural things get natural colours, pushed a bit brighter.
4. **Big, medium, small.** Every view wants one big shape (hill, mesa, tower), a few medium ones and small detail at the
   kerb. Vary scale and proportion; avoid rows of same-size objects.
5. **Depth.** Foreground detail at the kerb, a readable middle distance, hero landmarks, terrain, then `look.horizon`
   silhouettes paling into the haze, then sky and painted clouds.
6. **Things are built.** Houses have eaves, sills, steps, chimneys; bridges have piers; signs have feet. Nothing floats,
   nothing pokes through anything else, nothing is a bare sphere, cone or box.
7. **Light does the work.** The sun casts shadows and `look.shade` colours them. Use [bottom, top] colour pairs for soft
   gradients. No black, no pure grey, no unlit pastel slabs.

## Rules that keep it playable

- The road, its edges, item boxes and the racers must be the clearest things on screen. Keep scenery contrast lower near the road surface.
- Nothing solid inside the road (|lateral| < half + 20) below 118 units. Structures that span the road have their underside
  at 125 or higher: the camera rides at 100 and would otherwise fly through them or be blinded by them.
- Off-road ground is flat out to about `half + 200`; terrain rises only beyond that.
- Island courses (lagoon, sky) have land only to `half + 274`, and none in glide gaps.
- Rendering never touches gameplay: `src/shared/*` positions, sizes and random numbers are off limits. Use `ctx.rnd` for scenery.

## Budget (it runs on phones)

- Chase views: 350k triangles drawn or fewer in most places, never above 420k; 230 draw calls or fewer.
- Whole course: 900k triangles of merged geometry or fewer. Course build under about twice what `main` took.
- Static things go through `Builder` (merged per map chunk). Repeated moving things go through `swarm` (instanced). No per-prop meshes.
- Scenery is frozen in place once built. An object that moves by its own position, rotation or scale needs `userData.moves = true`.
- Use `B.lo = true` for things more than about 250 units from the road.

## Toolkit

`Builder` (`src/render/scenery/kit.js`): `at` (local frame, sits on the terrain by itself), `sph hemi box cyl cone tor lathe blob`
(any colour can be `[bottom, top]`), foliage `puff tuft card frond` with pictures from `foliage.js` (`LEAF.*`).
`paint(params, {grain, rim})` makes a lit material with the shared shading. `waterMaterial`, `shoreMaterial` in `shade.js`.
`look` in each `themes/<course>.js` sets sky, sun, shade colour, fog, land colours, terrain, clouds and horizon.
`tex(w, h, draw, repeat, {text: true})` paints a texture; lettering uses `SIGN_FONT` and is redrawn once the font has loaded.

## Checking

`npm run dev`, then `/dev/c-world.html?id=<course>&zones=real` (`&fly=1` flies along). In its console: `shot({mode:'chase', idx})`,
`cam(pos, target, fov)`, `spot(idx, lateral)`, `stats()` for the budget and `blockers()` for solid things in the road (must be empty).
`deckBlockers()` does the same for the shortcut and side-route decks. Props that would poke through a deck are left out when the scenery is built
(`setKeepOut` in `kit.js`), but water or other meshes added outside a `Builder` are not, so keep landmarks clear of them. `&routes=0` hides the decks.
`/dev/b-view.html?track=<course>` shows the real race view with karts.
