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

- Doubloons everywhere (some off the path), chests, crabs, campfire checkpoints, the tide sweeps you
  back if you wade into deep water, three life rings.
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

## Tested
See [`PLAN.md`](PLAN.md) for the loop log and performance numbers.
