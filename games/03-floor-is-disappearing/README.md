# Floor Is Disappearing

You are a contestant on a loud, happy TV game show. The floor is made of foam tiles, the tiles
flash pink and drop into a giant ball pit, and the last bean standing wins the episode. 12 episodes
across three sets of the show, up to 12 contestants, rounds with elimination quotas, a wardrobe of
costumes and an applause meter instead of stars.

**APK:** [Release `03-floor-is-disappearing`](https://github.com/ceoraynuc/android_games_phase/releases/tag/03-floor-is-disappearing) → `03-floor-is-disappearing.apk` (debug APK built by GitHub Actions). App ID `com.ceoraynuc.games.floordisappearing`.

Full design doc: [ART_DIRECTION.md](ART_DIRECTION.md) · loop log: [PLAN.md](PLAN.md) · credits: [CREDITS.md](CREDITS.md)

| Menu (the buzzer) | Episode guide (tickets) | Wardrobe |
|---|---|---|
| ![menu](media/01-main-menu.png) | ![guide](media/02-episode-guide.png) | ![wardrobe](media/03-wardrobe.png) |
| ![studio a](media/05-gameplay-studio-a.png) | ![noodle](media/07-gameplay-noodle-sweep.png) | ![rooftop](media/09-gameplay-rooftop.png) |
| ![round over](media/11-round-over.png) | ![victory](media/15-victory.png) | ![fail](media/17-fail.png) |

More: intro crane shot, countdown, crack tiles, double-decker floors, gusts, pause ("commercial
break"), settings ("control room"), rules, slow-motion replay — all in [`media/`](media/). Video:
[`media/gameplay.mp4`](media/gameplay.mp4).

## Art direction — "Saturday-night party show" (Roblox-inspired / party tier)

Soft toy plastic and rubber: rounded foam tiles, squishy bean contestants with googly eyes and
costumes, inflatable striped pillars, a ball pit of hundreds of balls under the floor, tiered stands
of bean fans that bob and do a wave, a lighting truss with sweeping light cones, a curved LED wall
that counts the contestants left, and the host **Benny Buzz** on his podium. Every screen is a
broadcast graphic: LIVE bug, contestant strip, studio clock, host lower-thirds, a "commercial
break" pause card and a podium ceremony.

| Token | Hex | Use |
|---|---|---|
| Studio pink | `#FF6FB5` | brand, buzzer, warnings |
| Show yellow | `#FFD43B` | highlights, coins, jump button |
| Toy blue | `#4C8DFF` | Studio B, accents |
| Grass | `#6BD36B` | bounce tiles, success |
| Cream | `#FFF7E8` | caption cards |
| TV navy | `#16306E` | all text + the thick cartoon outline |

Fonts: **Titan One** (display) + **Baloo 2** (text) — not used by any other game.

Three sets: **Studio A "Square Dance"** (pink daytime studio, square tiles), **Studio B "Hex Factor"**
(blue evening studio, hexagons, the noodle sweeper, two floors) and the **Rooftop "Cloud Nine"**
special (golden-hour sky, clouds, a toy skyline, wind gusts).

## How to play

- **Move:** drag on the left half (the pink rubber pad). **Look:** swipe on the right half.
- **Jump:** the yellow spring button. Tap for a hop, hold for a higher jump; a jump still works a
  moment after you run off an edge, and a press just before landing is remembered.
- **Tiles that flash pink and white are about to drop.** Step off them.
- From episode 2 a tile **cracks if you stand on it** for half a second. Keep moving.
- **Bump** rivals by running into them — the harder mover wins and the other one staggers.
- **Sudden death:** when a round runs long, anyone who stands still has the floor pulled away.
- Each round ends when enough contestants fall; the last round is last-bean-standing.
- **Applause meter:** *Clap* = you won, *Cheer* = won with the coin goal, *Standing ovation* = won
  with the big coin goal. Coins also buy costumes in the Wardrobe.
- **Pause:** the navy remote button (or the Android back button). The show pauses itself when the
  app goes to the background.

## Episodes (a new idea every episode or two)

| # | Set | Episode | New idea | Beans | Rounds |
|---|---|---|---|---|---|
| 1 | Studio A | First Steps | tiles flash, then drop | 4 | 1 |
| 2 | Studio A | Cracking Up | tiles crack when you stand still | 6 | 2 |
| 3 | Studio A | Shrink Ray | the floor shrinks ring by ring | 7 | 2 |
| 4 | Studio A | Boing Boing | green bounce tiles | 7 | 3 |
| 5 | Studio B | Hex Factor | hexagons, faster cracks | 8 | 2 |
| 6 | Studio B | Noodle Sweep | a spinning pool noodle to jump | 8 | 2 |
| 7 | Studio B | Double Decker | a second floor below | 9 | 2 |
| 8 | Studio B | Spin Cycle | two floors + bounce + noodle | 9 | 3 |
| 9 | Rooftop | Cloud Nine | wind gusts | 10 | 2 |
| 10 | Rooftop | Gusty Gauntlet | wind + shrinking + two floors | 10 | 2 |
| 11 | Rooftop | Sky Sweep | noodle in the wind | 11 | 2 |
| 12 | Rooftop | Grand Finale | everything | 12 | 3 |

Early sets regrow dropped tiles after a few seconds; regrowth stops in sudden death.

## Tech

Babylon.js + Vite + Capacitor (shared tech only). The show runs on a pure, fixed-step simulation
(`src/sim/`: arena, contestants, floor director, rounds and the contestant AI — tile-graph path
planning with running jumps, skill-based reactions, showboating and panic), used both by the game
and by `npm run sim`. The 3D layer is all procedural: thin-instanced tiles (one draw call per tile
type), merged vertex-coloured faces and hats, one shared instanced blob shadow, an instanced ball pit
and audience. Quality: **Medium (default)** renders at 1× CSS pixels with blob shadows; **High** adds
up to 1.5× resolution, shadow maps, FXAA, light bloom and a vignette; **Low** renders at 0.75× with a
smaller pit and crowd. A phone that stays under 30 FPS for 5 s on Medium is moved to Low once.

## Tests

- `npm run sim` (Node, the real game logic): the test autopilot plays every episode over several
  seeds; it must win episode 1 in ≥ 85% of seeds and every other episode sometimes.
  `AI_EVERY=2.5` makes the autopilot act only once per rendered frame like in the browser test.
- `node tools/capture-03-floor-is-disappearing.mjs games/03-floor-is-disappearing <out>` (also in the
  *Test games* workflow): every screen, real touch (pad, JUMP, swipe), the autopilot driving the
  on-screen controls wins episode 1, pause → settings → Low → resume, the fail screen, the save.
- `node scripts/media.mjs <out> [stills|video]`: store stills at 844×390 @2x and the gameplay video.

## Movement and physics fix (Dec 15)

Movement (Dec 15): feet now follow the shared gait solver (`src/gait.js`): phase and step length from real ground speed (the old waddle advanced with time, so feet slid), planted foot moves in a straight line, swing foot lifts, feet in their own lanes (±0.17 m); calm walk below ~1.6 m/s, run above with hysteresis; stick tiers; arms opposite to feet; stagger wobble + lean back when bumped.

Before/after close-ups: `media/movement/before-after.mp4` and the contact sheets next to it. Research behind it: [`docs/MOVEMENT_RESEARCH.md`](../../docs/MOVEMENT_RESEARCH.md).

## Movement fix (Dec 15)

What changed (second pass, after Rayyan's 14 Dec review):
- **Turn-rate limit** (`src/beanView.js`): the bean's body used to snap to its new heading; it now eases round at most 11 rad/s on the ground (7 in the air), so a 180° turn takes ~0.3 s. Scripted poses (podium, intro) still turn freely.
- Unchanged and re-checked: the gait solver (`src/gait.js`: step length from ground speed, walk/run hysteresis, feet in their own lanes at x = ±0.17 so the legs can never cross), momentum in the sim (accel 48 m/s², stop 36 m/s², air 22 m/s²), landing is swept against every floor (no tunnelling), the ball pit is never ground (falling in eliminates).

How it was tested:
- `npm run sim` → SIM OK (the autopilot wins episode 1 in ≥ 85 % of seeds and every other episode in ≥ 25 %); the sim is unchanged by this pass (view-only fix).
- `node tools/capture-03-floor-is-disappearing.mjs games/03-floor-is-disappearing <out>` → ok:true, episode 1 won by the touch autopilot (25.6 s, 1st place), 0 errors.
- Close-up frames at 844×390: `media/movement/dec15-walk-a.png`, `dec15-walk-b.png` (walk, feet in their lanes), `dec15-run-next-to-rival.png`, `dec15-run-off-edge-falls.png` (running off the rim drops into the pit: the rim is not ground).
