# Android Games Phase

10 original 3D mobile games for Android, built with **Babylon.js** and packaged as APKs with **Capacitor**. One new game is built every night from **Dec 6 to Dec 15, 2026**.

Full specs for every game: [GAMES_SPEC.md](GAMES_SPEC.md)

## Progress

| # | Game | Status | Built on | Folder | APK |
|---|------|--------|----------|--------|-----|
| 1 | Lava Escape 3D | ✅ v4 Dec 8: cinematic volcanic redesign (story mode, 30 levels) | Dec 6, 2026 | [`games/01-lava-escape-3d/`](games/01-lava-escape-3d/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) |
| 2 | Ball Run 3D | ✅ v2 Dec 8: cyberpunk redesign "Night Trials", 15 levels, 8 balls | Dec 6, 2026 | [`games/02-ball-run-3d/`](games/02-ball-run-3d/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/02-ball-run-3d) |
| 3 | Floor Is Disappearing | ✅ built Dec 7: 12 episodes, 3 sets, 8 costumes | Dec 7, 2026 | [`games/03-floor-is-disappearing/`](games/03-floor-is-disappearing/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/03-floor-is-disappearing) |
| 4 | Mini Golf World | ✅ built Dec 8: 18 holes in 2 courses | Dec 8, 2026 | [`games/04-mini-golf-world/`](games/04-mini-golf-world/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/04-mini-golf-world) |
| 5 | Tower Climber | ✅ built Dec 9 (a day early): 10 floors, 5 tabards | Dec 9, 2026 | [`games/05-tower-climber/`](games/05-tower-climber/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/05-tower-climber) |
| 6 | Treasure Island | ✅ done Dec 15: open-world island, 4 expeditions, realistic walk/run, camera avoids palms | Dec 14, 2026 | [`games/06-treasure-island/`](games/06-treasure-island/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/06-treasure-island) |
| 7 | Crazy Parking 3D | ⏳ Planned (Dec 12) | — | `games/07-crazy-parking-3d/` | — |
| 8 | Zombie Survival Arena | ⏳ Planned (Dec 13) | — | `games/08-zombie-survival-arena/` | — |
| 9 | Object Hunter | ⏳ Planned (Dec 14) | — | `games/09-object-hunter/` | — |
| 10 | Mini Supermarket Tycoon | ⏳ Planned (Dec 15) | — | `games/10-mini-supermarket-tycoon/` | — |

Status key: ⏳ planned · 🚧 in progress / partly done · ✅ done and playable

## Build log

### Dec 15, 2026 — Movement + physics fix (games 1, 3, 5, 6)

Rayyan (Dec 14): characters ran oddly, walked through blocks, ran on the sea, walked like they were running, and legs hit each other. Fixed in every game with a walking character:
- **Walk vs run:** calm walk at low speed, run only above a threshold with hysteresis; stride × cadence matches ground speed (Treasure Island planted-foot slide 1–5 % of body speed, was ~100 %); acceleration/braking, lean into turns.
- **Legs:** two-bone leg IK, each foot in its own lane (feet ≥ 0.2 m apart in every clip), arms opposite legs, feet placed on slopes.
- **Collisions:** colliders for every solid prop (Treasure Island's bridge/hut colliders were mirrored), swept sub-steps, push-out; penetration 0 m in every clip.
- **Water:** Treasure Island's sea is real water: wading slows Kai and sinks him to the right depth, deep water sweeps him back to the last campfire.
- **Tested:** every game builds, its level simulation passes (Lava 30/30, Tower 10/10, Floor 12 episodes, Treasure 4/4) and the headless test reports ok:true. Frames: [`games/06-treasure-island/media/movement/`](games/06-treasure-island/media/movement/). Frame-step scripts: `scripts/movement*.mjs` in each game.
- Games 2 (ball) and 4 (golf ball) have no walking character; unchanged.

_Each night's build adds an entry here: what was built, what works, what's left, and where to get the APK._

### Dec 15, 2026 — Movement and physics pass (all games) + Game 6: Treasure Island ✅

Rayyan (Dec 14): movement looked unrealistic in every game (walk looked like a run, legs hitting, walking
through blocks, running on the sea). Research on how Rockstar (GTA IV/V, RDR 1/2), NaturalMotion
Euphoria, Ubisoft motion matching and others do it is in [`docs/MOVEMENT_RESEARCH.md`](docs/MOVEMENT_RESEARCH.md).
What changed:
- **Shared gait solver** (`tools/shared/gait.js`, technology only; each game maps it onto its own rig):
  separate walk and run with hysteresis, stride × cadence = ground speed (no foot sliding), arms opposite
  to legs, legs in their own lanes, lean with speed/acceleration, bank into turns, slope foot IK, wading gait.
  Used by Games 3, 5 and 6. Game 1 (skeletal clips) now plays one gait at a time with hysteresis and
  stride-locked playback.
- **Stick tiers** (Games 1, 3, 5, 6): a light touch is a calm walk; pushing further jogs, then runs.
- **Collisions:** Game 1 props (waystones, crates, shrines) got colliders (the runner passed through
  them); swept sub-steps in Games 1, 5 and 6; Games 2 and 4 audited (fixed small steps, no change needed).
- **Water (Game 6):** slower the deeper Kai wades (down to 32 % at waist depth); deep water sweeps him back.
- **Camera (Game 6):** spring arm slides in front of palm trunks and rocks; palm crowns between the camera
  and Kai fade out. Before/after: `games/06-treasure-island/media/movement/camera-palm-before-after.jpg`.
- **Test tool:** `tools/movement-lab.mjs` records frame-stepped side-on close-ups (walk, run, turn, stop,
  jump, wall bump, slope, shore); before/after clips are in each game's `media/movement/`.
- Tests: Game 1 sim 30/30, Game 5 sim 10/10, Game 6 sim 4/4, Game 6 headless test ok:true; CI on push.

Game 6 is now ✅: diversity contact sheet row 6 + review answers (`docs/diversity/`), 64 s gameplay video,
APK release `06-treasure-island`.

### Dec 9, 2026 — Game 5: Tower Climber ✅ (built a day early)

**APK:** [Release `05-tower-climber`](https://github.com/ceoraynuc/android_games_phase/releases/tag/05-tower-climber) → `05-tower-climber.apk` (debug APK, 5.6 MB, built by GitHub Actions). App ID `com.ceoraynuc.games.towerclimber`.

**Art direction — its own identity ("The Skyward Keep", stylised medieval fantasy):** Wren, a blocky chibi squire with a plumed kettle helmet and a cloth cape, climbs the *outside* of one giant round castle tower in clear daylight: ten floors, each one lap of the tower, from a green valley up through a cloud sea to the Sun Cup on the battlements. Ledges are real curved stone slabs on corbels (granite low down, sandstone in the gallery, marble with gilt edges above the clouds), oak bridges on iron brackets, scaffolds and ladders, armoury beams, bronze gear lifts and wall shuttles, banners that snap in the wind. The UI is heraldry: a royal-blue **swallowtail banner on a gilded rod** as the menu, a **red wax seal** as the one main button, a **tower elevation** as level select, tabards on a **wardrobe rail**, a ribbon + shield-lives + vertical tower-rail HUD, an **iron buckler** joystick, a **shield** Jump and a **pennant** Sprint, results on a banner with **wax seals stamped in** (a torn grey banner on failure). Fonts Cinzel Decorative + Alegreya Sans; palette castle stone, royal blue, banner red, gold, sky. Lute, frame drum, horn calls and wind. Nothing shared with Games 1–4 except the tech. Design doc: [`ART_DIRECTION.md`](games/05-tower-climber/ART_DIRECTION.md).

| Menu | Floors | Wardrobe |
|---|---|---|
| ![menu](games/05-tower-climber/media/01-main-menu.png) | ![floors](games/05-tower-climber/media/02-floors.png) | ![wardrobe](games/05-tower-climber/media/03-wardrobe.png) |
| ![ladder](games/05-tower-climber/media/06-gameplay-ladder.png) | ![lift](games/05-tower-climber/media/08-gameplay-gear-lift.png) | ![clouds](games/05-tower-climber/media/10-gameplay-cloud-bridge.png) |
| ![sun cup](games/05-tower-climber/media/13-sun-cup.png) | ![victory](games/05-tower-climber/media/14-victory.png) | ![fail](games/05-tower-climber/media/15-fail.png) |

Video (57 s): [`media/gameplay.mp4`](games/05-tower-climber/media/gameplay.mp4) · loop log: [PLAN.md](games/05-tower-climber/PLAN.md) · how to play: [game README](games/05-tower-climber/README.md).

- **How to play:** drag on the left to run around the tower (push up to step to the wall and climb ladders), tap the shield to jump (hold for higher), toggle the winged boot to sprint, swipe on the right to swing the camera. Touch pennants to save your place; falls cost one of three shields. Seals: one for the climb, one for par, one for no falls. Crowns buy tabards.
- **Floors:** gate steps → narrow bridges → ladders → rotating beams → crumbling slabs → gear lifts and shuttles → wind gusts → mix → above the clouds → the Crown and the Sun Cup.
- **Tech:** physics in "unwrapped" tower space (shared Game 1 body/autopilot tech) with every mesh bent around the tower in code. Graphics Auto (starts Medium, drops to Low by itself) / Low / Medium / High, never 2×; Medium measured at 72–93 draw calls on busy floors (blob shadow, static meshes merged per material).
- **Tested:** `npm run sim` climbs all 10 floors (0 falls); headless test ok:true locally and in CI (joystick drag, camera swipe and jump by real touch, pause → Low → resume, floor 1 climbed by the autopilot through the on-screen controls in 13–16 s with all 18 crowns, the fail banner after three falls, save unlocks floor 2, no console errors); CI *Build APKs* and *Test games* green. Diversity sheet and review updated ([docs/diversity/REVIEW.md](docs/diversity/REVIEW.md)).
- **Known issues:** not tried on a real phone (FPS unknown); the grey tower wall fills much of the gameplay frame and Wren is small on screen; the floor gate interior is a plain warm void; stills are at High; the video is silent.

### Dec 8, 2026 — Game 1: Lava Escape 3D v4 "Cinematic volcanic" ✅ (full redesign)

**APK:** same release [`01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) (rebuilt by GitHub Actions; installs over v1–v3 and keeps progress, settings move to Auto once).

A complete visual, presentation and UI overhaul to Rayyan's [TRANSFORMATION_BRIEF.md](games/01-lava-escape-3d/TRANSFORMATION_BRIEF.md), with its own art direction ([ART_DIRECTION.md](games/01-lava-escape-3d/ART_DIRECTION.md)): an explorer climbs out of a waking volcano through the ruins of its temple. Semi-realistic, warm-dark, lit by the lava.

![v3 vs v4](games/01-lava-escape-3d/media/before-after.jpg)

- **World:** hexagonal basalt column stacks instead of boxes; each mechanic has its own material (glowing crust, carved rune stones, sinking pumice, steam vents, bronze sweepers with a hot leading edge, carved rams, waystones, chapter shrines); three chapter environments (basalt coast + erupting Mount Ember, lava-lit canyon with lava falls, temple summit); a hidden side route with an ember idol on every level.
- **Lava:** crust-dominant shader (black plates, glowing cracks, open molten pools, heat pulses) and lava light on every rock; ash-cloud sky.
- **Hero:** Zain, a semi-realistic explorer (teal jacket, pack, lantern, goggles, scarf) on CC0 Quaternius bodies with the full Universal Animation Library set, phase-locked to real speed (no foot sliding); Noor and Bilal re-dressed from the same bodies.
- **UI:** carved basalt steles, bronze hairlines, hexagon stones, Cinzel + Source Sans 3, ember marks instead of stars, heat-gauge HUD, a lava crack on the primary button; no pop-in (shader-ready loading).
- **Performance (Rayyan's lag report):** Auto/Low/Medium/High (default Auto → Medium, drops to Low by itself); 3–5× fewer draw calls than v3 on every tier (L1 Medium 34 vs v3 Low 91); no canvas MSAA (one FXAA pass), Poisson shadows on Medium, only moving things cast shadows. Numbers: [game README](games/01-lava-escape-3d/README.md#performance-rayyan-it-lags-on-my-phone).
- **Tested:** all 30 levels pass `tools/sim-levels.mjs`; headless touch test ok:true (level 1 cleared by touch, 3 marks, 0 console errors) locally and in CI; diversity sheet + review updated ([docs/diversity/REVIEW.md](docs/diversity/REVIEW.md)).
- **Media:** stills in [`media/`](games/01-lava-escape-3d/media/), video [`media/gameplay.mp4`](games/01-lava-escape-3d/media/gameplay.mp4), v3 media kept in [`media/v3/`](games/01-lava-escape-3d/media/v3/).
- **Known issues:** not tested on a real phone; dark scenes can be hard to read on a dim screen; videos are silent.

### Dec 8, 2026 — Game 2: Ball Run 3D v2 "Night Trials" ✅ (cyberpunk redesign)

Rayyan called Games 1 and 2 "almost same… AI slop" (shared UI kit). Ball Run 3D now has its own
identity per [ART_DIRECTION.md](ART_DIRECTION.md) row 2: a rain-soaked megacity at night, wet
asphalt mag-lev tracks with cyan/red edge lights, towers, holo signs, rain, and a race-broadcast
UI (Chakra Petch + Barlow Condensed): vertical skewed menu, track list with mini-maps, garage,
timing-tower HUD with live delta vs par and km/h, five-light start gantry, timing-board results
with a 3-bar rating (no stars), DNF screen. Same 15 levels, physics, saves and controls. Graphics
start on Medium (never 2×). Design doc: [games/02-ball-run-3d/ART_DIRECTION.md](games/02-ball-run-3d/ART_DIRECTION.md).

**APK:** same release [`02-ball-run-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/02-ball-run-3d) (rebuilt by GitHub Actions; installs over v1 and keeps progress and bought balls).

| Menu | Track list | Garage |
|---|---|---|
| ![menu](games/02-ball-run-3d/media/01-main-menu.png) | ![tracks](games/02-ball-run-3d/media/02-track-list.png) | ![garage](games/02-ball-run-3d/media/03-garage.png) |
| ![lights](games/02-ball-run-3d/media/04b-start-lights.png) | ![sweeper](games/02-ball-run-3d/media/07-gameplay-sweeper.png) | ![ice](games/02-ball-run-3d/media/10-gameplay-ice.png) |
| ![movers](games/02-ball-run-3d/media/09-gameplay-moving-platforms.png) | ![victory](games/02-ball-run-3d/media/14-victory.png) | ![dnf](games/02-ball-run-3d/media/15-fail.png) |

Video (51 s): [`media/gameplay.mp4`](games/02-ball-run-3d/media/gameplay.mp4) · Game 1 vs Game 2: [docs/diversity/game1-vs-game2.jpg](docs/diversity/game1-vs-game2.jpg) · loop log: [PLAN.md](games/02-ball-run-3d/PLAN.md) · v1 media: [media/v1/](games/02-ball-run-3d/media/v1/).

**Tested:** `npm run sim` 15/15 levels, 0 falls; headless touch test ok:true (CI: level 1 cleared 15.7 s, 0 falls, rating 3; touch move/jump/look, pause → Low → resume, DNF on time-out, save unlocks level 2, no console errors); CI *Build APKs* and *Test games* green.

**Known issues:** not tried on a real phone (FPS unknown); the game is dark, so towers can merge on a dim screen; the chrome ball reads dark in the menu; sound is still v1's synth set (no rain ambience); stills are at High; Game 1 still uses the old shared UI kit (its own redesign is separate).

### Dec 8, 2026 (night) — Game 4: Mini Golf World ✅ (built a day early)

**APK:** [Release `04-mini-golf-world`](https://github.com/ceoraynuc/android_games_phase/releases/tag/04-mini-golf-world) → `04-mini-golf-world.apk` (debug APK, 6.6 MB, built by GitHub Actions). App ID `com.ceoraynuc.games.minigolfworld`.

**Art direction — its own identity ("The Hollow Storybook", stylised fantasy):** you putt on the pages of an old book. Course I, *Mushroom Hollow*, is a forest clearing at golden hour (velvet fairways, lathed wooden rails, giant toadstools, a tree whose branches turn like a mill, a lily pond with a frog). Course II, *Crystal Mere*, is moonlit fairy ruins on a still lake (moonstone kerbs, glowing violet crystals, fast crystal-glass lanes, bog moss, a stone gate, crystal arms). Pip, a firefly-sized sprite caddie, flies beside the ball. The UI is the book itself: vellum pages with ink, a **contents page** as the menu, a **honey ribbon bookmark** as the Play button, a **course book** (ink map of each hole + scorecard rows) as level select, a **luggage-tag HUD** with strokes as **tally marks**, a **power vial**, ink-stamp buttons, a **leather book cover** as pause, a **scorecard page** that turns in as the result, **pressed clover leaves** as the 3-step rating and a **tournament card** after hole 9. Fonts Fraunces + Quicksand; palette moss, fairy violet, petal, moonstone, honey. Harp/flute/birdsong by day, celesta/crickets/chimes by night. Nothing shared with Games 1–3 except the tech. Design doc: [`ART_DIRECTION.md`](games/04-mini-golf-world/ART_DIRECTION.md).

| Menu | Course book | Aiming |
|---|---|---|
| ![menu](games/04-mini-golf-world/media/01-main-menu.png) | ![book](games/04-mini-golf-world/media/02-course-book.png) | ![aim](games/04-mini-golf-world/media/05-gameplay-aiming-toadstool-steps.png) |
| ![lily pond](games/04-mini-golf-world/media/07-gameplay-lily-pond.png) | ![crystal arms](games/04-mini-golf-world/media/09-gameplay-crystal-arms.png) | ![island](games/04-mini-golf-world/media/10-gameplay-island-green.png) |
| ![victory](games/04-mini-golf-world/media/15-victory.png) | ![fail](games/04-mini-golf-world/media/16-fail.png) | ![tournament](games/04-mini-golf-world/media/17-tournament.png) |

Video (58 s, autopilot putting through the touch layer with human-like misses): [`media/gameplay.mp4`](games/04-mini-golf-world/media/gameplay.mp4) · game README (holes table): [README](games/04-mini-golf-world/README.md) · loop log: [PLAN.md](games/04-mini-golf-world/PLAN.md) · diversity: [contact sheet](docs/diversity/contact-sheet.jpg), [REVIEW.md](docs/diversity/REVIEW.md).

**What's in it**
- **18 hand-designed holes in 2 courses of 9** (spec: nine holes, course selection, scorecard, final tournament results), a new idea every hole: bank shots, slopes up to raised greens, springy mushroom bumpers, a tree mill, a one-plank bridge, ledges, rolling logs, crystal glass, fairy rings that push the ball, bog moss, a sinking stone gate, crystal arms, an island green, stairs of ledges. Finishing Course I opens Course II.
- **Putting physics** (240 Hz fixed step): rolling friction per surface, slopes, drops off ledges, rails, moving obstacles, cup capture with lip-outs, water = +1 stroke and the ball comes back; at par + 4 "the ink runs dry".
- **Controls:** drag back anywhere low on the screen and let go (dotted aim line + power vial); drag the top band or two fingers to turn, pinch or the lens to zoom, the eye for a view of the whole hole.
- **Feel:** intro flyover with a title card, camera that follows the roll, slow-motion sink with petals and sparkles, the flag lifts as the ball comes near, bumpers squash, the frog hops when you splash, wall taps, haptics, music that grows a drum when you are over par.
- **Screens:** splash, contents menu, course book, settings (Low/Medium/High, music, sounds, vibration, aim dots, camera speed, button size and ink), how to putt, first-play tutorial from Pip, intro, HUD, pause, win/lose pages, tournament card. Android: landscape, fullscreen, back button, auto-pause.
- **Performance:** starts on **Medium** (CSS pixels, never 2×); ~49 active meshes per frame (scenery thin-instanced); Low = lower resolution, no shadows/post; drops one level once if a phone stays under 28 FPS.

**How to play:** pull back from the ball like a slingshot and let go; get the ball in the cup in as few strokes as you can. One clover leaf for holing out, two for par, three for under par.

**What was tested**
- `npm run sim`: the autopilot (real physics) holes every one of the 18 holes; with human-like aim/strength error (6 seeds) every hole is still holed, par-3 holes average 1.2–3.2 strokes and the course finales are the hardest.
- Headless touch test (`tools/capture-04-mini-golf-world.mjs`, part of *Test games*): every screen; a real touch swipe turned the camera, a real drag-back putt moved the ball 3.7 m; pause → settings → Low → resume; the autopilot **holed out hole 1** through pointer drags (2 strokes, par, 2 leaves); "ink ran dry" fail page; save shows the next holes open; **no console errors**. CI: *Build APKs* and *Test games* green.
- Screens checked at 844×390 on Low, Medium and High. Diversity test: Game 4 passes (see REVIEW.md).

**Known issues:** not played on a real phone yet (FPS unknown; CI uses software rendering); the video is silent (all sound is synthesised live in the game); Games 1 and 2 still look alike (their Dec 7 redesign runs left no commits).

### Dec 7, 2026 (night) — Game 3: Floor Is Disappearing ✅ (built a day early)

**APK:** [Release `03-floor-is-disappearing`](https://github.com/ceoraynuc/android_games_phase/releases/tag/03-floor-is-disappearing) → `03-floor-is-disappearing.apk` (debug APK built by GitHub Actions). App ID `com.ceoraynuc.games.floordisappearing`.

**Art direction — its own identity ("Saturday-night party show", Roblox-inspired/party tier):** a TV game-show studio with a ball pit under the floor, squishy bean contestants in costumes, inflatable striped pillars, stands full of bobbing bean fans, sweeping light cones, an LED wall that counts who is left, and the host Benny Buzz. Every screen is broadcast graphics: LIVE bug, contestant strip, studio clock, host lower-thirds, a rubber **buzzer** as the Play button, **audience tickets** as the level select, a **"commercial break"** pause card, an **applause meter** instead of stars and a **3D podium** results screen. Fonts Titan One + Baloo 2, palette studio pink / show yellow / toy blue / grass / cream / TV navy. Nothing reused from Games 1–2 except the tech (Vite, Capacitor, save, touch plumbing, CI). Design doc: [`ART_DIRECTION.md`](games/03-floor-is-disappearing/ART_DIRECTION.md).

| Menu | Episode guide | Wardrobe |
|---|---|---|
| ![menu](games/03-floor-is-disappearing/media/01-main-menu.png) | ![guide](games/03-floor-is-disappearing/media/02-episode-guide.png) | ![wardrobe](games/03-floor-is-disappearing/media/03-wardrobe.png) |
| ![studio a](games/03-floor-is-disappearing/media/05-gameplay-studio-a.png) | ![noodle](games/03-floor-is-disappearing/media/07-gameplay-noodle-sweep.png) | ![rooftop](games/03-floor-is-disappearing/media/09-gameplay-rooftop.png) |
| ![round over](games/03-floor-is-disappearing/media/11-round-over.png) | ![victory](games/03-floor-is-disappearing/media/15-victory.png) | ![replay](games/03-floor-is-disappearing/media/16-fail-replay.png) |

Video: [`media/gameplay.mp4`](games/03-floor-is-disappearing/media/gameplay.mp4) · game README: [README](games/03-floor-is-disappearing/README.md) · loop log: [PLAN.md](games/03-floor-is-disappearing/PLAN.md) · diversity: [contact sheet](docs/diversity/contact-sheet.jpg), [REVIEW.md](docs/diversity/REVIEW.md).

**What's in it**
- **12 episodes in 3 sets** (Studio A squares, Studio B hexagons, Rooftop special), 4–12 contestants, 1–3 rounds with elimination quotas. A new idea every episode or two: flashing tiles, tiles that crack when you stand still, a shrinking floor, bounce tiles, hexagons, a spinning pool-noodle sweeper, a second floor below, wind gusts, then mixes.
- **AI contestants** that plan routes over the tiles (walking + running jumps), bump each other, showboat to the crowd and panic as the floor runs out. Sudden death pulls the floor from anyone standing still.
- **Feel:** coyote time, jump buffer, variable jump, bumps with stagger, camera shake, slow-motion eliminations and a slow-mo replay when you fall, confetti cannons, crowd cheers/"oooh", haptics, a show band that gets faster in sudden death.
- **Wardrobe:** 8 original costumes bought with coins (two also need applause). **Applause meter:** Clap = win, Cheer = coin goal, Standing ovation = big coin goal.
- **Screens:** test-card splash, menu, episode guide, wardrobe, settings (Low/Medium/High, music, sound, vibration, camera speed, button size/opacity), rules, first-play tutorial, intro crane shot, countdown, pause, win and lose results. Android: landscape, fullscreen, back button, auto-pause.
- **Performance:** starts on **Medium** (1× CSS pixels, never 2×), thin-instanced tiles/pit/crowd, merged faces; drops to Low once if a phone stays under 30 FPS.

**How to play:** drag on the left to move, swipe on the right to look, yellow button to jump. Step off pink flashing tiles, keep moving, bump rivals, be the last bean standing.

**What was tested**
- `npm run sim` (real game logic, autopilot acting at browser pace): wins episode 1 in 12/12 seeds; every episode is winnable (Noodle Sweep is the hardest, 7/12).
- Headless touch test (`tools/capture-03-floor-is-disappearing.mjs`, part of *Test games*): every screen; real touch moved the bean 6.3 m, jumped 1.57 m and turned the camera; the autopilot driving the on-screen pad and JUMP **won episode 1** (CI: 22.8 s, Cheer); pause → settings → Low → resume; fail screen; save shows episode 2 unlocked; **no console errors**. CI: *Build APKs* and *Test games* green.
- Screens checked at 844×390 (stills at 2×). Diversity test: Game 3 passes (see REVIEW.md).

**Known issues:** not played on a real phone yet (FPS unknown; CI uses software rendering); the video is silent (sound is synthesized live in the game); the Rooftop set can look a bit washed out from the high camera; Games 1 and 2 still look alike — their redesigns are scheduled today.

### Dec 6, 2026 (night) — Game 2: Ball Run 3D ✅ (built a day early; v1, replaced by v2 on Dec 8)

**APK:** [Release `02-ball-run-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/02-ball-run-3d) → `02-ball-run-3d.apk` (debug APK, 6.4 MB, built by GitHub Actions). App ID `com.ceoraynuc.games.ballrun`.

Built to [QUALITY_BAR.md](QUALITY_BAR.md) from the start, on the same proven setup as Lava Escape (Babylon.js, Vite, Capacitor, CI, save, touch controls, synth audio) but with its own look: **"Neon Sky Arcade"** — a synthwave dusk with a striped sun, glossy neon tracks floating over a cloud sea, Luckiest Guy + Fredoka fonts and a cyan / magenta / lime palette.

| Menu | Level select | Ball shop |
|---|---|---|
| ![menu](games/02-ball-run-3d/media/v1/01-main-menu.png) | ![levels](games/02-ball-run-3d/media/v1/02-level-select.png) | ![shop](games/02-ball-run-3d/media/v1/03-ball-shop.png) |
| ![boost](games/02-ball-run-3d/media/v1/05-gameplay-boost.png) | ![sweeper](games/02-ball-run-3d/media/v1/07-gameplay-sweeper.png) | ![bounce](games/02-ball-run-3d/media/v1/08-gameplay-bounce-pad.png) |
| ![movers](games/02-ball-run-3d/media/v1/09-gameplay-moving-platforms.png) | ![victory](games/02-ball-run-3d/media/v1/14-victory.png) | ![fail](games/02-ball-run-3d/media/v1/15-fail.png) |

Video (47 s, frame-stepped, driven through the on-screen joystick and JUMP button): [`media/gameplay.mp4`](games/02-ball-run-3d/media/v1/gameplay.mp4) · details, palette and the level table: [game README](games/02-ball-run-3d/README.md) · loop log: [PLAN.md](games/02-ball-run-3d/PLAN.md).

**What's in it**
- **15 hand-designed levels**, a new idea every level or two: boost pads, jump gaps, kicker ramps, narrow bridges, hinged sweeper arms, moving platforms, bounce pads, tight S-bends, sliding blocks, ice, crumbling tiles, then mixes. Level 1 hits a boost pad and a ramp jump in the first 5 seconds. Each level has a time limit that tightens level by level and a par time for stars (★ finish · ★★ par · ★★★ par + 80% gems).
- **Ball physics with real feel:** momentum, rolling down slopes, ramps that launch you, air control, coyote time, jump buffering, variable jump height, boosts that carry speed, knock-backs from hazards, slippery ice, riding moving platforms.
- **8 balls** in a shop (Comet, Bubblegum, Lime Zap, Lucky 8, Melon, Chrome, Galaxy, Gold Rush): code-drawn patterns, glossy PBR clear-coat (Chrome and Gold are metallic), own trail colour; bought with gems, top balls also need stars.
- **World:** bevelled track slabs with a tapered hull, glowing edge strips, hover pods with light beams, checkpoint arches, a FINISH gate, floating neon rings and toy cubes, ridged mountains with glowing crests, a ringed planet, an animated sky shader (striped sun, stars, aurora ribbons) and a moving cloud sea; five sky moods.
- **Juice:** chase camera with look-ahead, speed-based FOV and a kick on boost, screen shake, slow-mo at checkpoints and the finish, squash & stretch, trail, speed streaks, sparks, gem pops with combo pitch, confetti, victory hops, haptics, music that speeds up with you, rolling sound tied to speed.
- **UI:** splash, menu over the live scene (the ball rolls the next level behind it), level select, ball shop with a 3D preview, settings (graphics, sound, vibration, camera speed, button size/opacity, **tilt steering**), help, first-play tutorial, intro flyover with a level banner + SKIP, HUD (progress bar with checkpoints, countdown timer that turns red, par time, gems, speed meter), hint bar, pause with a goals note, animated results (counters roll, stars stamp, NEW BEST).
- **Android:** landscape, fullscreen, back button, auto-pause in the background, launcher icon and splash.

**What was tested**
- `npm run sim` (Node, real physics): the test autopilot finishes **all 15 levels with no falls**, inside each time limit and par.
- Headless touch test (`tools/capture-02-ball-run-3d.mjs`, now part of the *Test games* workflow, which fails if a game's test fails): every menu, the shop, settings, help; real touch moves the ball (6.5 m), jumps it (1.3 m) and turns the camera; the autopilot driving the on-screen joystick and JUMP **completes level 1** (CI: 13.9 s, 0 falls, 35/45 gems, 2★); pause → settings → Low graphics → resume; time-out shows the fail screen; save shows level 2 unlocked. **No console errors.**
- CI: *Build APKs* and *Test games* both green. Screens checked at 844×390 (and 1280×576), High and Low.

**Known issues:** not yet played on a real phone (FPS unknown; Low graphics exists for weaker phones); the video is silent (music and sound only play in the game); tilt steering is untested on a device; debug APK only.

### Dec 6, 2026 (evening) — Lava Escape 3D v3: story mode, 30 levels, new movement ✅

Rayyan's review of v2 asked for four things; all four are in v3.

**APK:** same release [`01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) (rebuilt by GitHub Actions from v3; installs over v1/v2 and keeps progress — clearing level 10 in v2 opens chapter 2).

| Request | What changed |
|---|---|
| "The legs look like a panic attack" | Cause found with a weight trace + close-up clip: on every landing the robot blended towards its bind pose for a few frames, take-off snapped the jump pose in, and the robot's leaping Running clip could not match the run speed (it slid; matching it needs 2.75× speed). New rig: procedural planted-foot run cycle (2-bone leg IK, stride from real speed), arms at the sides with a counter-swing, air pose driven by vertical speed, layer weights that always add up to 1, calmer squash/lean, interpolated rendering. Before/after clip: [`media/movement-before-after.mp4`](games/01-lava-escape-3d/media/movement-before-after.mp4) |
| Story | "The Volcano Trip": Zain, Noor and Bilal camp on Mount Ember, it erupts, they are thrown apart. Opening cutscene, chapter cards, Noor's rescue (L10), Bilal's rescue (L20), balloon ending (L30), friends on the menu, Story button. Simple English + an optional Urdu line, every scene skippable |
| 30 levels, each harder | 3 chapters × 10 (Ember Shore, Ash Canyons, Inferno Peak). New ideas: twin spinners (L12), sliding stones (L15), sinking stones (L22). Lava pressure rises every level (L1 2.8× the autopilot's time → L30 1.4×). All 30 pass the simulation |
| Better colours | Coins: lemon-gold + navy outline + cyan rim (no longer orange on lava). Zain: cobalt with a pink scarf and yellow backpack; Noor pink with a beanie; Bilal violet with a cap |

| Menu | Story | Level select |
|---|---|---|
| ![menu](games/01-lava-escape-3d/media/01-main-menu.png) | ![eruption](games/01-lava-escape-3d/media/16-story-opening-eruption.png) | ![levels](games/01-lava-escape-3d/media/02-level-select-chapter3.png) |
| ![twin blades](games/01-lava-escape-3d/media/04-gameplay-ch2-twin-blades.png) | ![rescue](games/01-lava-escape-3d/media/18-story-rescue-noor.png) | ![balloon](games/01-lava-escape-3d/media/20-story-ending-liftoff.png) |

Details, palette and the difficulty table: [game README](games/01-lava-escape-3d/README.md) · loop log: [PLAN.md](games/01-lava-escape-3d/PLAN.md) · video: [`media/gameplay.mp4`](games/01-lava-escape-3d/media/gameplay.mp4).

**Tested:** `node tools/sim-levels.mjs games/01-lava-escape-3d` → all 30 levels finish with 3 lives, difficulty curve rises every level · headless touch test (`tools/capture.mjs`) clears level 1, ok:true, no console errors · every story scene checked frame by frame · CI: see the game README.

**Known issues:** not yet played on a real phone (FPS unknown); the Urdu line uses the phone's own Urdu font; spinners still have no warning glow; the video is silent.

### Dec 6, 2026 — Game 1 remade: Lava Escape 3D v2 ✅

**APK:** [Release `01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) → `01-lava-escape-3d.apk` (debug APK, rebuilt by GitHub Actions from the v2 code). Same app ID `com.ceoraynuc.games.lavaescape`, so it installs over v1 and keeps your progress.

| | Before (v1) | After (v2) |
|---|---|---|
| Menu | ![v1 menu](games/01-lava-escape-3d/media/v1/01-main-menu.png) | ![v2 menu](games/01-lava-escape-3d/media/v2/01-main-menu.png) |
| Gameplay | ![v1 gameplay](games/01-lava-escape-3d/media/v1/02-gameplay.png) | ![v2 gameplay](games/01-lava-escape-3d/media/v2/05-gameplay-spinner-gardens.png) |
| Result | ![v1 victory](games/01-lava-escape-3d/media/v1/03-victory.png) | ![v2 victory](games/01-lava-escape-3d/media/10-victory.png) |

More screenshots (level select, intro, four more gameplay shots, pause, lava splash, fail) are in [`games/01-lava-escape-3d/media/`](games/01-lava-escape-3d/media/). Gameplay video (frame-stepped capture, 1280×592, no sound): [`media/gameplay.mp4`](games/01-lava-escape-3d/media/gameplay.mp4).

**What changed (rebuilt to [QUALITY_BAR.md](QUALITY_BAR.md))**
- **Art direction** "Volcano Toybox" with a 6-colour palette (written at the top of the [game README](games/01-lava-escape-3d/README.md)).
- **World:** rounded bevelled islands with baked vertex AO and rock undersides (no raw cubes), crystals and bushes; flowing lava shader with crust plates and glowing seams; sky shader with clouds/stars; mountain rings, smoking volcanoes and distant floating islands; five sky moods across the levels.
- **Lighting & post:** cool/warm hemispheric light, warm key light with PCF soft shadows, rim light, code-made reflection probe, ACES; High adds FXAA, high-threshold bloom (coins stay readable), vignette and grading.
- **Hero:** CC0 Quaternius robot (credited in [CREDITS.md](games/01-lava-escape-3d/CREDITS.md)) with blended idle/walk/run/jump/fall, squash & stretch, lean, wave, victory dance, death sizzle, sad face on fail.
- **Pickups:** real coins (rim + embossed star, outline, sparkle) and faceted gems; "+1/+5" popups.
- **Juice:** look-ahead camera, trauma shake, FOV kick, slow-mo moments, many particle effects, Capacitor Haptics, coyote time, jump buffer, variable jump.
- **Levels:** 10 hand-designed levels, one new idea per level (crumble, drifting islands + lifts, spinners, pushers, bounce pads, sprint gaps, mixes), lava speed tuned from a simulation; 3-star rating (escape, par time, 80% coins).
- **UI:** bundled Lilita One + Nunito, palette tokens, chunky buttons with a lip and press animation; menu over the live scene, level cards with stars, settings (incl. vibration, control size/opacity), intro flyover with subtitles + SKIP, sticky-note goals, tutorial, HUD with progress/lava/checkpoints, hint bar, pause with goals, animated results (counters roll, stars stamp, NEW BEST), fail scene.
- **Audio:** layered music that intensifies as the lava nears, pitch-varied SFX, coin combo pitch.
- **Kept:** save data (same key, v1 progress carries over), controls, Android packaging; added the Haptics plugin.

**What was tested**
- Node level simulation (`node tools/sim-levels.mjs games/01-lava-escape-3d`): the test autopilot finishes all 10 levels (L1 11.7 s … L10 37.8 s).
- Headless Chromium at 844×390 with touch emulation (`tools/capture.mjs`), locally and on GitHub Actions: every menu works, real touch moves/jumps/turns the camera, the touch-driven autopilot **completes level 1** (final CI run [47627520779](https://github.com/ceoraynuc/android_games_phase/actions/runs/47627520779): 13.5 s, no lives lost, 25/25 coins, 2/2 gems, 3 stars; results on the `ci-results` branch), pause → settings → Low graphics → resume works, 3 lava hits give the fail screen, the save shows level 2 unlocked. **No console errors.**
- Screens checked at 844×390 and 1280×576, on High and Low graphics.
- APK: `./gradlew assembleDebug` succeeded in CI.

**Known issues**
- Not tested on a physical phone yet; performance on real devices is unknown (CI and this session use software rendering). If a phone struggles, use Settings → Graphics → Low.
- The video is silent (captured frame by frame); the music and SFX only play in the game.
- Debug APK only (not signed for the Play Store).
- The hero is a CC0 model recoloured in code, not a custom-made character.

### Dec 6, 2026 (morning) — Game 1: Lava Escape 3D v1 (replaced by v2 above)

**APK:** [Release `01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) → `01-lava-escape-3d.apk` (debug APK, built by GitHub Actions with Gradle). App ID `com.ceoraynuc.games.lavaescape`.

v1 frames are kept in [`media/v1/`](games/01-lava-escape-3d/media/v1/) for comparison. Rayyan rated this build "disgusting" (flat look, blown-out bloom, box character, no juice), which led to `QUALITY_BAR.md` and the v2 remake.

**What's included**
- 10 procedurally laid-out levels that get harder: crumbling platforms, moving platforms (from level 3), spinning bars (level 4+), pusher blocks (level 5+) and sprint-only long jumps (level 6+). The lava speeds up and platforms shrink as you go.
- The lava keeps rising. Glowing checkpoints save your spot, and you get 3 lives per run. Respawning pushes the lava back below the checkpoint.
- Coins and gems with particle bursts. A 3-2-1 countdown, timer, coin and gem counters, a progress bar showing the lava and checkpoints, a lava-distance warning and lives.
- Main menu, level select (locks and best times), settings (graphics Low/High, music, sound, camera speed, reset progress), how-to-play, pause, and victory and failure screens. Unlocks, best times, coins and settings are saved in LocalStorage.
- Original blocky character (run, jump and fall animations), floating grass islands, animated two-layer lava, a sunset sky, volcanoes, drifting clouds, embers, shadows and glow on High. Everything is generated in code.
- All sound is synthesized live with Web Audio: jump, landing, coins, gems, lava bubbling (louder when it's close), falling, sizzle, checkpoint, crumble, bump, countdown, victory and failure jingles, plus menu and in-game music.
- Android: landscape lock, fullscreen theme, back button (pause, back out of menus, exit from the main menu), auto-pause when the app goes to the background, resume. Original launcher icon and splash.

**How to play:** drag on the left half to move (floating joystick), swipe on the right half to turn the camera, use the green **JUMP** button to jump and tap blue **SPRINT** to toggle sprint (needed for the long gaps). Reach the golden trophy island before the lava does. **❚❚** or the back button pauses.

**What was tested**
- `npm run build` (Vite + Babylon.js 7.54, fully bundled, no CDN).
- Headless Chromium at 844×390 with touch emulation, run on GitHub Actions (`.github/workflows/test-games.yml`):
  - Every menu works: Levels, Settings, How to play, Back, Pause, Resume, the Settings toggles, Next level, Try again, Menu.
  - Real touch events move the player with the joystick (+4.5 m), make him jump (+0.5 m) and turn the camera with a swipe.
  - A frame-synced autopilot pressing the on-screen joystick and buttons **completed level 1** in 14.9 s with 29/29 coins and 2/2 gems.
  - The failure screen appears after 3 lava deaths. The save shows level 2 unlocked with the best time stored.
  - **No console errors.**
- Logic simulation in Node: the autopilot completes all 10 levels, so every gap and hazard can be cleared.
- APK: `./gradlew assembleDebug` succeeded in CI. The APK is 5.3 MB, has the Capacitor App and StatusBar plugins, and is landscape-locked and fullscreen.

**Known issues / notes**
- This session had no npm registry access, so the game couldn't be installed or run locally. All browser testing and APK builds ran on GitHub Actions, and the results (screenshots, video, log) are on the `ci-results` branch.
- Not tested on a physical phone. Performance on real devices is untested: CI uses software rendering (about 5 FPS on High, 15 on Low). Try Low graphics on older phones.
- The APK is a debug build (unsigned for Play Store). Install it by allowing "unknown apps".

## How to install a game on your phone

1. Open this repo on GitHub → **Releases** (or the **Actions** tab → latest "Build APKs" run → Artifacts).
2. Download the game's `.apk` file on your Android phone.
3. Open it and allow "Install unknown apps" for your browser/file manager when Android asks.

## CI

- **Build APKs** (`.github/workflows/build-apks.yml`): on every push to `main` it builds the games that changed (a manual run builds all of them). Each game gets an APK artifact and a GitHub Release tagged with its folder name.
- **Test games** (`.github/workflows/test-games.yml`): builds the changed games, plays them in headless Chromium at 844×390 with touch emulation, and pushes screenshots, video and a log to the `ci-results` branch.

## Tech

Babylon.js · JavaScript ES modules · HTML5/CSS3 · Capacitor (Android) · WebGL · LocalStorage saves · fully offline, no backend.
