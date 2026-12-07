# Mini Golf World

Enchanted storybook mini golf for Android (Babylon.js + Capacitor). Two courses of nine holes,
Mushroom Hollow at golden hour and Crystal Mere by moonlight, played on the pages of an old book
that keeps your score in ink. Pip, a firefly-sized sprite caddie, flies beside your ball.

- Art direction ("The Hollow Storybook"): [ART_DIRECTION.md](ART_DIRECTION.md)
- Plan and loop log: [PLAN.md](PLAN.md) · credits: [CREDITS.md](CREDITS.md)
- APK: [release `04-mini-golf-world`](https://github.com/ceoraynuc/android_games_phase/releases/tag/04-mini-golf-world) (debug APK built by GitHub Actions) · app ID `com.ceoraynuc.games.minigolfworld`

## How to play
- **Putt:** put a finger down anywhere on the lower part of the screen and pull back like a
  slingshot. The dotted line shows the direction, the violet vial shows the strength. Let go to putt.
- **Look:** drag along the top band of the screen (or with two fingers) to turn; pinch or tap the
  lens stamp to zoom; the eye stamp shows the whole hole from above.
- **Score:** strokes are kept as ink tally marks. Water costs one stroke and the ball comes back.
  At par + 4 the ink runs dry and the ball is picked up (it counts as par + 5 on the card).
- **Clover leaves (the 3-step rating):** one leaf for holing out, two for par, three for under par.
- After hole 9 the **final card** shows your round like a real scorecard (circles for birdies,
  squares for bogeys) and ranks you against three fairy rivals in the Hollow Cup.
  Finishing Mushroom Hollow opens Crystal Mere.

## The holes
| Course | # | Hole | Par | New idea |
|---|---|---|---|---|
| I Mushroom Hollow | 1 | First Putt | 2 | straight lane |
| | 2 | Around the Oak | 3 | dog-leg with a bank shot past an oak |
| | 3 | Toadstool Steps | 3 | slope up to a raised green (rolls back if soft) |
| | 4 | Bumper Patch | 3 | springy mushroom bumpers |
| | 5 | The Turning Tree | 3 | tree mill: branches turn across the hollow |
| | 6 | Lily Pond | 3 | one-plank bridge over water |
| | 7 | Root Ledge | 3 | drop off a ledge, stump guarding the cup |
| | 8 | Rolling Logs | 3 | two logs rolling across the lane |
| | 9 | The Old Mill | 4 | pond, slope and mill together |
| II Crystal Mere | 1 | Glass Lane | 2 | crystal glass (very fast) |
| | 2 | Fairy Ring | 3 | fairy ring pushes the ball up a long slope |
| | 3 | Bog Moss | 3 | bog moss (very slow) around the cup |
| | 4 | Moon Gate | 3 | stone gate that sinks and rises |
| | 5 | Crystal Arms | 3 | two turning crystal arms |
| | 6 | Island Green | 3 | glass causeway to an island in the lake |
| | 7 | Moonstone Stairs | 3 | three ledges down, pillars split the way |
| | 8 | Twin Rings | 3 | fairy rings turn the ball round a corner |
| | 9 | Starfall Ruins | 4 | gate, slope, crystal arm and a high green |

## What's inside
- **Physics** (`src/sim/`): 240 Hz fixed step, rolling friction per surface (turf, bog moss,
  crystal glass), slopes, ledges the ball drops off, rails, bumpers, moving obstacles (mill,
  logs, arms, gate), fairy-ring boosts, cup capture with lip-outs, water penalties. The same code
  runs the game, the Node level simulation and the test autopilot.
- **World** (`src/world/`): velvet fairway with mowing stripes and soft shading at the rails,
  lathed wooden rails (I) or chamfered moonstone kerbs (II), plank or stone sides, plank bridges,
  water shader with ripples and sky reflection, sky shader (sun haze and clouds, or moon and
  stars), hills, instanced trees/toadstools/ferns/flowers/rocks/lanterns, glowing crystal
  clusters and ruins on the lake, lily pads and a frog that hops when you splash, a waving
  pennant that lifts as the ball comes near, Pip, fireflies or pollen, petal bursts.
- **UI** (`src/ui.js`, `styles.css`): storybook pages (Fraunces + Quicksand), contents page and
  ribbon bookmark, course book with an ink map of each hole, settings with circled choices,
  luggage-tag HUD, tally marks, power vial, ink-stamp buttons, leather pause cover, scorecard
  results page, tournament card. No component shared with Games 1–3.
- **Audio** (`src/audio.js`): harp/flute/pad score (day) or celesta (night), birdsong or crickets
  and chimes, wooden putt, rolling hush, splash and bubbles, cup rattle, harp glissando.
- **Quality:** starts on Medium (CSS pixels, never 2×); Low renders at 1/1.4 resolution with no
  shadows; High adds 2048 shadows, FXAA, gentle bloom, soft depth of field and glow on crystals.
  Drops one level once if a phone stays under 28 FPS.

## Tests
- `npm run sim` — the autopilot holes every hole with the real physics; `npm run sim -- --noise`
  adds human-like aim/strength error.
- `node tools/capture-04-mini-golf-world.mjs games/04-mini-golf-world <out>` — headless Chromium
  at 844×390 with touch (part of the *Test games* workflow).
- `node scripts/media.mjs media all` — proof stills and the gameplay video.
