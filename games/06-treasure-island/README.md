# Treasure Island (Game 6)

Explore **Gullwing Isle** with Kai and his parrot Pip. Four expeditions, three keys, one buried
treasure, and every trip has to be finished before the sun goes down.

**APK:** [Release `06-treasure-island`](https://github.com/ceoraynuc/android_games_phase/releases/tag/06-treasure-island) (debug APK built by GitHub Actions).
App ID `com.ceoraynuc.games.treasureisland`.

## What it is
A small open-world island adventure (Babylon.js + Capacitor, landscape Android):

| # | Expedition | What you do |
|---|---|---|
| 1 | Gull Cove | find the rusty key, open the sea chest, stand on three tide plates fast enough to raise all three tiki posts at once, climb the lookout for the **Bronze Key** |
| 2 | Wreck Reef | jump the stepping stones, cross the rope bridge, carry two cannonballs onto the weight plates to drop the gangplank, board the *Salty Gull* for the **Silver Key** |
| 3 | Skull Rock | time your way past three spike traps, light the four braziers in the order painted on the cave mural, take the **Gold Key** from the altar |
| 4 | Lookout Hill | dodge rolling coconuts up the hill, open the three-lock door with your keys, dig at the X and raise the treasure |

- Doubloons everywhere (some off the path), chests, crabs, campfire checkpoints, three life rings.
  The sea is real water: you wade (slower, splashing, sunk to the right depth), the surf holds you
  back at waist depth, and if you jump or fall into deep water the tide sweeps you back to the last campfire.
- The sun really moves: each expedition starts late morning and ends at sunset (the timer is the sun).
- Rating: three **pearls** (finish · every doubloon · before golden hour).
- Saves: expeditions unlocked, best time, pearls, doubloons, keys.

## Art direction
Its own identity, nothing shared with Games 1–5 except the technology. Full doc:
[`ART_DIRECTION.md`](ART_DIRECTION.md).
- Tropical cartoon: chunky rounded shapes, turquoise water as the star (custom shader with depth
  from the island heightmap, shoreline foam, caustics, sun glint), moving sun from late morning to
  sunset, torch-lit cave.
- Kai (bandana, striped shirt, satchel) and Pip the parrot, procedural animation.
- UI = beach-shack signage and sailing kit: driftwood **arrow signpost** menu, a hand-drawn **chart
  of the real island** as level select, brass compass + luggage-tag quest tracker, sun arc, life
  rings, woven palm-mat satchel, clothesline tutorial, clam shell with pearls for results.
- Fonts **Pirata One** + **Fredoka**. Palette lagoon `#1FC8C8`, sand `#F3D9A4`, palm `#2E9E5B`,
  coral `#FF7A59`, deep sea `#0E4D73`, driftwood `#7A5634`.
- Sound: ukulele strum + steel drum + shaker, surf and gulls, marimba SFX (all synthesised).

## How to play
- **Walk:** drag on the left half. **Look:** swipe on the right half.
- **Jump:** the coral float. **Grab:** the turquoise hand plank (it lights up near chests, cannonballs,
  braziers, the door and the X). **Satchel:** keys, doubloons and a live chart.
- The compass needle points at the current goal; the tag next to it says what to do.

## Run it
```
npm install
npm run dev        # browser
npm run sim        # plays all 4 expeditions with the test autopilot (no rendering)
npm run build && npx cap sync android && cd android && ./gradlew assembleDebug
```
Headless test: `node tools/capture-06-treasure-island.mjs games/06-treasure-island <out>` (from the repo root).

## Movement (loop 2, Dec 15)
Rayyan (Dec 14) on every game: "running in weird way, crossing different blocks without colliding,
running on the sea, it is walking but it looks like it is running, when it is running it looks like
their legs colliding". What was wrong here and what changed:
- **Walk vs run:** one leg swing for every speed, scaled up, so a slow walk had the run pose. Now the
  first 60% of the stick is a calm walk (up to 2 m/s), the rest a run; the gait switches at 2.7 m/s
  and back at 2.25 m/s (hysteresis, no flicker) with a 0.15 s blend. Acceleration 20 m/s², braking
  28 m/s² (weight and momentum), a turn-rate limit, lean into acceleration and into turns.
- **Feet:** legs were rotated by a sine with no idea where the ground was (feet slid ~100% of the body
  speed). Now each foot follows a stride path whose planted part moves back at exactly the ground
  speed (stride × cadence = speed), legs are two-bone IK (thigh/shin 0.33 m, hips raised to match),
  each foot is placed on the ground under it (slopes, steps), the pelvis vaults over the planted leg
  in a walk and floats in the run's flight phase, the swing foot finishes its step when you stop, and
  footstep sounds/splashes come from the actual foot contacts. Measured: planted-foot slide median
  1–3% of body speed (was 90–105%).
- **Legs never cross:** each foot stays in its own lane under its hip (gap between feet ≥ 0.18 m in
  every clip, was negative while being swept); arms swing opposite to the legs and out from the body.
- **Solid world:** the rope bridge and the beach hut colliders were mirrored against their meshes
  (physics and Babylon used opposite yaw signs), so Kai walked on invisible planks over the sea next
  to the real bridge. One rotation convention now. Added colliders for the lookout railing, bridge
  hand ropes, wreck cabin/barrels/cannons/gunwale, cave torches, shrine pillars, the signpost,
  driftwood (step-over height), campfires and the rising tiki posts; boulders got their real
  footprint and a domed top. Movement is swept in sub-steps (≤ 0.12 m) with two collision passes,
  plus a head-bump check. Penetration 0 m in every clip.
- **Water:** ankle-deep surf slows you a little and splashes; wading speed drops with depth
  (2.4 → 1.1 m/s), a runner is dragged down to a wade at once, ripples ring the legs, jumps are
  weaker from water, the surf holds you back before the deep (you can still wade along the shore).
- **Camera:** palm crowns between the camera and Kai fade to a see-through ghost and back.
- Proof: [`media/movement-before-after.mp4`](media/movement-before-after.mp4) (frame-stepped
  close-ups, before left / after right) and `media/movement-*.png`; `node scripts/movement.mjs <out>`
  renders the clips and prints the metrics.

## Known issues
- Turning on the spot uses small in-place steps without rotating each planted foot, so a very fast
  spin can show a little foot twist.
- Rocks are cylinders with a domed top, so on the most irregular boulders a foot can sit a few cm
  above or into the visible surface.

## Tested
See [`PLAN.md`](PLAN.md) for the loop log and performance numbers.
