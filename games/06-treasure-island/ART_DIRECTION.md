# Treasure Island — art direction ("Gullwing Isle")

Row 6 of the repo `ART_DIRECTION.md`: **Roblox-inspired / stylised tropical cartoon adventure.**
Written before any code. Everything in the game follows this page.

## 1. Visual identity
A sunny, chunky, toy-like island adventure that feels like a beach holiday with a mystery in it.
Rounded, soft-edged shapes (no raw cubes), saturated but warm colours, big readable silhouettes,
bright water that is the star of every shot. The sun really moves: each expedition starts in
late morning and ends at sunset, and the sky, water and light change with it.

## 2. World and setting
**Gullwing Isle**: one small open-world island (about 130 × 120 m) with four areas you visit in
four expeditions:

| Area | Landmarks | Puzzle / challenge |
|---|---|---|
| Gull Cove (south beach) | palm grove, beach hut, driftwood lookout on a rock stack | three **tide plates** that each raise a tiki post for a few seconds: hold all three up at once to open the bamboo gate |
| Wreck Reef (east) | stepping rocks in turquoise shallows, rope bridges, the wreck of the *Salty Gull* tilted on the reef | carry two **cannonballs** onto two weight plates to drop the gangplank into the hull |
| Skull Rock (west) | sea cliff with a skull-shaped cave mouth, waterfall, torch-lit cave, spike traps | light four **braziers** in the order painted on the cave mural; secret grotto behind the waterfall |
| Lookout Hill (centre) | ruined jungle shrine with a three-lock door, ravine bridge, rolling coconuts | use the bronze, silver and gold keys, dig at the X, raise the treasure |

## 3. Palette
| Name | Hex | Use |
|---|---|---|
| Lagoon | `#1FC8C8` | shallow water, primary UI paint |
| Sand | `#F3D9A4` | beaches, UI board text background |
| Palm | `#2E9E5B` | jungle, success |
| Coral | `#FF7A59` | primary action, the X, hero's bandana |
| Deep sea | `#0E4D73` | deep water, UI ink and outlines |
| Driftwood | `#7A5634` | signposts, planks, rope frames (support colour) |

Sunset shifts the key light to `#FFB37A` and the sky to coral/violet; the water deepens.

## 4. Environment architecture
- Terrain is one smooth heightfield coloured by height and slope: wet sand → dry sand → grass →
  rock. No floating platforms: everything stands on the ground or in the water.
- Rock stacks, sea cliffs and boulders are lumpy noise-displaced spheres (rounded, chunky).
- Built things are hand-made wood: bamboo, rope lashings, planks with rounded ends, iron bands.
- Palms with curved segmented trunks and drooping leaf fronds that sway in the wind.

## 5. Characters and key objects
- **Kai**, a young island explorer: round head, big eyes, coral bandana with knot tails, striped
  sailor shirt, rolled teal shorts, satchel, bare feet. Chunky toy proportions (head ≈ 1/3 height).
  Animation set: idle (breathing, looks around), walk/run phase-locked to speed, wade (slower,
  splashes), jump/fall/land squash, carry (arms up holding the ball), interact (reach), hurt
  (knock-back + flash), dig, celebrate (jump with fist up), swept by the tide (fail).
- **Pip**, his parrot (lagoon-green with coral wings): perches on his shoulder, flaps when he
  jumps, flies ahead to point at the next goal, lands on the treasure at the end.
- Treasure chests (wood + iron bands, glowing seam), keys in three metals, doubloons with a
  stamped gull and a rim, tiki posts, cannonballs, braziers, the final big chest.
- Hazards: sideways-walking crabs (knock back, cost a life ring), spike traps (timed), rolling
  coconuts, deep water (the tide sweeps you back to the last campfire checkpoint).

## 6. Lighting and camera
- Bright tropical sun (warm directional) + sky-blue hemisphere fill; soft shadows on High only.
- Water shader: two layers of moving waves (vertex), depth colour from the real island
  heightmap (lagoon over sand, deep sea further out), shoreline foam, animated caustic glints.
- Time of day: each expedition runs from late morning to sunset (the timer *is* the sun).
- Inside Skull Rock the sun is replaced by torch light and Kai carries a lantern.
- Adventure camera: over-the-shoulder at ~7 m, swipe to orbit, gentle look-ahead, the parrot
  intro flyover of the area at the start of each expedition.

## 7. UI and typography
- Fonts: **Pirata One** (titles, signs) + **Fredoka** (everything else). Neither is used by any
  other game.
- UI language = **beach-shack signage and sailing kit**, not paper: painted driftwood planks
  with rope lashings, a brass compass, a canvas satchel, life rings, a clam shell.
- Main menu: an **arrow signpost** on the right side of the screen; each plank points a
  different way ("Set sail", "Island map", "Satchel", "Settings"). The game name is painted on
  a hanging board at the top left. Kai and Pip stand on the beach behind it.
- Level select: a **hand-drawn chart of the real island** (drawn from the game's own heightmap)
  filling the screen, with a dotted route and an X for each expedition.
- HUD: brass **compass** (top left) whose needle points at the current goal, with the quest
  written on a **luggage tag** tied to it; **sun arc** (top centre) shows time to sunset;
  **life rings** and a doubloon **pouch** (top right).
- Controls: joystick = **rope ring with a painted float**; Jump = **coral round float**;
  Grab = **turquoise hand plank** that only lights up near something; Satchel button.
- Rating: three **pearls in an open clam shell** (1 = found the treasure piece, 2 = every
  doubloon in the area, 3 = before golden hour).
- Results: the clam opens at the top centre and pearls drop in one by one; a wide driftwood
  plank below holds the log and two tag buttons. Failure: the tide washes over the plank
  ("Swept away" / "Sunset").

## 8. Animation language
Bouncy and springy: things pop in with overshoot (scale 0 → 1.12 → 1), planks swing on their
ropes, chests burst open with a lid flip and a doubloon fountain, the compass needle wobbles
before settling. UI never fades in flatly; it swings, drops or unrolls.

## 9. Sound identity
Ukulele (plucked-string synthesis) and soft steel-drum melody over a shaker groove; waves and
gulls ambience; footsteps that change on sand, wood, water and stone; chest creak + coin
shower; puzzle "tiki" marimba chime; the music thins and adds a low drum when the sun is low.

## 10. Unique mechanics
Open world with quests instead of a linear course; carrying objects; pressure plates (timed,
weighted); torch-order puzzle; keys and locked gates; digging; day-to-sunset timer; the tide.

## Wireframes (844 × 390)
```
Main menu                                   Island map (level select)
+------------------------------------------+ +------------------------------------------+
| [TREASURE ISLAND board]        (pouch)   | |   ~ ~  chart of Gullwing Isle  ~ ~   [x] |
|  sub line                                | |      X3 .......  X4                      |
|                              |\ Set sail | |     .   (hill)   .        X2  .. wreck   |
|     Kai + Pip on the beach   |/ Map      | |    X1 ..cove..                           |
|                              |\ Satchel  | |  [tag: Gull Cove · pearls · best · Sail] |
|                              |/ Settings | +------------------------------------------+
+------------------------------------------+
HUD                                          Result
+------------------------------------------+ +------------------------------------------+
| (compass)[tag: quest]  ---sun---  OO (12)| |              ( clam: o o o )             |
|                                          | |   Kai celebrating                         |
|                                          | |  [====== plank: log lines ======]        |
| (rope ring)                  [hand] (JMP)| |     [tag Next]      [tag Again] [Map]    |
+------------------------------------------+ +------------------------------------------+
```

## How it differs from Games 1–5
| | Game 1 Lava | Game 2 Ball Run | Game 3 Floor | Game 4 Golf | Game 5 Tower | **Game 6 Treasure** |
|---|---|---|---|---|---|---|
| World | volcano ruins | night megacity | TV studio | enchanted course | castle tower | open tropical island, water |
| Light | lava under-light | neon + rain | studio rigs | golden hour magic | clear day | moving sun, day → sunset |
| Menu layout | left list on stone | left skewed list | bottom bar + big Play | left book page | left banner | **right arrow signpost** |
| Level select | chapter cards | mini-map list | episode guide | course book | tower elevation | **chart of the real island** |
| Rating | embers | bar graphic | cheer meter | clovers | wax seals | **pearls in a clam** |
| Fonts | Cinzel / Source Sans 3 | Chakra Petch / Barlow Cond. | Titan One / Baloo 2 | Fraunces / Quicksand | Cinzel Deco / Alegreya Sans | **Pirata One / Fredoka** |
| Primary UI colour | ember orange | cyan | pink | ink on cream | royal blue | **lagoon turquoise + coral** |
| Gameplay | lava platformer | rolling race | survival party | golf | vertical climb | **exploration + puzzles** |
| Sound | rumbles, percussion | synth bass, rain | crowd, boings | harp, flute | lute, horn | **ukulele, steel drum, waves** |
