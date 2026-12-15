# Lava Escape 3D (v4 — Cinematic volcanic)

**The Volcano Trip.** Zain, Noor and Bilal went camping on Mount Ember. Then it woke up. Play as
Zain, a young volcano guide: climb out of the waking volcano through the ruins of the temple that
once worshipped it, find your friends, and escape in the old balloon on the summit. 30 levels in
3 chapters, story mode, one hidden ember idol on every level.

**v4 (Dec 7–8) is a full visual, gameplay-presentation and UI overhaul**, made to Rayyan's
[TRANSFORMATION_BRIEF.md](TRANSFORMATION_BRIEF.md). Its own art direction, written before the code:
[ART_DIRECTION.md](ART_DIRECTION.md). Loop log: [PLAN.md](PLAN.md).

| Menu | Gameplay, chapter I | Gameplay, chapter II |
|---|---|---|
| ![Menu](media/01-main-menu.png) | ![Ember Shore](media/03-gameplay-ember-steps.png) | ![Ash Canyons](media/04-gameplay-ch2-twin-blades.png) |

**Before / after (v3 → v4):** [`media/before-after.jpg`](media/before-after.jpg) · v3 media kept in [`media/v3/`](media/v3/)
· v4 gameplay video: [`media/gameplay.mp4`](media/gameplay.mp4)

- **App ID:** `com.ceoraynuc.games.lavaescape` (installs over v1–v3 and keeps progress)
- **APK:** [release `01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) (rebuilt by GitHub Actions on every push)
- **Engine:** Babylon.js 7.54 + Vite, Capacitor 6 (Android)
- **Credits:** [CREDITS.md](CREDITS.md) — CC0 Quaternius base characters + animation library (used by this game only), OFL fonts; everything else is made in code

## Art direction in one line

An explorer climbs out of a waking volcano through the ruins of its temple. Semi-realistic and
warm-dark like a film still: black basalt and obsidian lit from below by the lava, ash in the air;
the only bright things are molten rock, fire and the hero's teal jacket.

| Role | Colour |
|---|---|
| Obsidian — darkest values, UI ground | `#14100F` |
| Basalt — platforms, canyon walls, UI panels | `#3A3330` |
| Molten — lava, danger, the crack on the primary button | `#FF5A1F` |
| Ember — fire, braziers, focus, ember marks | `#FFB347` |
| Ash — fog, smoke, secondary text, dusted stone tops | `#B9B0A8` |
| Sulphur — idols, vents, rune glow, Zain's scarf | `#E8D35C` |
| Hero teal — Zain's jacket and the heartstones only | `#2B676C` |

Fonts: **Cinzel** (inscriptions: titles, level names, numbers) + **Source Sans 3** (everything you
read while playing). No other game in the set uses them.

## What changed from v3

| Area | v3 "Volcano Toybox" | v4 "Cinematic volcanic" |
|---|---|---|
| World | rounded mint islands on a plum dusk sky | hexagonal basalt column stacks (ash-dusted tops, a broken skirt of lower columns so no platform is a rectangle), chapter environments: basalt coast + Mount Ember with lava fountain (I), lava-lit canyon with lava falls and an obsidian gate (II), temple colonnades, guardian statues and the crater rim (III) |
| Lava | glowing seams on orange | crust-dominant shader: cooled black plates drifting on molten rock, glowing cracks of varying width, heat bleeding into plate rims, open churning pools, hot pulses; lava light on every rock material (strength and fall-off per chapter); rising embers, smoke, ash fall |
| Mechanics' look | coloured tiles (orange/blue/pink/teal/grey) | each mechanic has a material: glowing crust cracks (crumble), carved rune stones with glyph glow (drift/lift/slide), pumice that turns red-hot while sinking, sulphur steam vents (bounce), bronze sweepers with a hot leading edge (spinner telegraph), carved rams (pushers), waystones whose braziers ignite (checkpoints), chapter shrines whose beacon lights when you arrive (finish) |
| Hero | recoloured CC0 robot | Zain: semi-realistic explorer (teal field jacket, cargo trousers, boots, gloves, sulphur scarf, canvas pack with bedroll and brass lantern, goggles), skinned with the full Universal Animation Library set: idle, walk, jog, sprint (phase-locked to real speed, no foot sliding), jump start/air/land, roll on hard landings, hit, death, cheer, dance, call, sit, talk. Noor and Bilal are re-dressed from the same bodies |
| Secrets | none | a hidden side route on every level: two basalt ledges with sun coins lead to the level's ember idol and rejoin the path further on (30 idols, counted on the menu and level select) |
| Camera | follow camera | low cinematic chase with look-ahead, jump framing (frames take-off to landing, no bobbing), pushed in front of rock it would clip, stays above the lava, shake only on hard landings and hits; menu vista towards the chapter landmark; first-play flyover from the beacon back to Zain; result screens orbit Zain on the left third |
| UI | chunky Lilita One pills | carved basalt steles with bronze hairlines, hexagon buttons from the basalt columns, a lava crack along the primary button that flares when pressed, three ember marks instead of stars, heat gauge (you vs the lava) on the HUD, shader-ready loading veil |
| Sound | arcade music | low and physical (all synthesised): sub-bass rumble, lava crackle and blorps, drone in D Phrygian, frame drum + low toms that speed up as the lava closes in, temple bells for idols and waystones, bronze tinks for coins, steam hiss, gravel footsteps |

## Performance (Rayyan: "it lags on my phone")

New quality tiers in Settings: **Auto** (default: starts on Medium and drops to Low by itself if the
frame rate stays under 38 FPS for 6 s while playing), **Low**, **Medium**, **High**.

| Tier | Render scale | Shadows | Post | Particles |
|---|---|---|---|---|
| Low | 0.85 × device pixels, max 900 px wide | none | FXAA only | half |
| Medium (default) | up to 1.25 × device pixels, max 1280 px wide | 512 px map, Poisson filter, only Zain casts | FXAA only | full |
| High | up to 1.6 ×, max 1700 px | 1024 px PCF, moving pieces cast too | FXAA + bloom + colour grading | full |

How the cost came down: all static rock of a level is merged into one mesh per material; coins
are one thin-instanced mesh (no per-coin outline pass); materials are shared between levels and
frozen; static meshes have frozen world matrices; only dynamic objects cast shadows; the canvas has
no MSAA (one FXAA pass instead); Medium uses Poisson-filtered shadows (PCF measured ~5× slower when
drawing straight to the canvas).

Measured with `scripts/perf.mjs` (SceneInstrumentation draw calls; frame time = 12 stepped frames,
each forced to finish with a GPU readback, in the same headless software renderer as CI — compare
the numbers with each other, not with a phone):

| Build / tier | Level 1 | Level 15 | Level 25 |
|---|---|---|---|
| v3 Low (649×300): draw calls · active meshes · ms/frame | 91 · 133 · 110 | 116 · 177 · 166 | 127 · 197 · 134 |
| v3 High (844×390) | 148 · 133 · 165 | 187 · 177 · 197 | 204 · 197 · 189 |
| **v4 Low** (717×331) | **24 · 23 · 128** | **41 · 40 · 142** | **46 · 45 · 120** |
| **v4 Medium** (844×390) | **34 · 23 · 157** | **51 · 40 · 222** | **56 · 45 · 179** |
| v4 High (844×390) | 38 · 23 · 203 | 63 · 40 · 297 | 71 · 45 · 200 |

v4 draws 3–5× fewer calls and 4–6× fewer active meshes than v3 on every tier, while showing far more
detail. **On a phone, use Auto (or Medium); if it still stutters, pick Low.** Real-device FPS could
not be measured here.

## How to play

| Action | Touch | Keyboard (desktop testing) |
|---|---|---|
| Move | Drag on the left half (floating joystick) | WASD / arrows |
| Look around | Swipe on the right half | Q / E |
| Jump | Hexagon **Jump** button (hold for a higher jump) | Space |
| Sprint | Hexagon **Sprint** button (tap to toggle; pulses before long gaps) | Shift |
| Pause | Hexagon pause button, or the Android back button | Esc / P |

Reach the chapter shrine and light its beacon before the lava catches you. Waystones save your
place and push the lava back when you return. Three lives per run.

**Ember marks:** 1 escape · 2 under the par time · 3 at least 80% of the sun coins. Heartstones are
worth 5 coins; the ember idol on the secret route is counted separately.

## Story

| When | Scene |
|---|---|
| First PLAY | **Opening cutscene** (about 26 s, SKIP or tap to advance): the camp, Noor's selfie, the ground shakes, Mount Ember erupts (lava fountain + ash column), the friends are thrown across the islands, Zain promises to find them ("ہم سب مل کر یہاں سے نکلیں گے!") |
| Before levels 1, 11, 21 | **Chapter card**: I Ember Shore, II Ash Canyons, III Inferno Peak |
| Level 10 | Noor waits and waves on the finish island → **rescue scene** after the first win |
| Level 20 | Bilal waits on the far ledge → **rescue scene** (Noor joins in) |
| Level 30 | The balloon (with Noor and Bilal in the basket) waits on the summit → **ending**: everyone climbs in and the balloon lifts off over the lava → THE END |
| Menu | Rescued friends hang out next to Zain; the **Story** button replays the opening |

All scenes are played in the live 3D scene (camera moves, character animation, letterbox, speaker
portraits, simple-English subtitles, an optional Urdu line). Every scene can be skipped. The
characters are original explorers built on CC0 Quaternius base bodies (see CREDITS.md).

## Levels — 30 levels in 3 chapters, each one harder than the last

| Chapter | Levels | New ideas |
|---|---|---|
| 1 · Ember Shore | 1–10 (hand-designed) | run and jump, glowing crust, drifting and rising rune stones, sweepers, rams, steam vents, sprint gaps, mixes, **rescue Noor** |
| 2 · Ash Canyons | 11–20 | **twin sweepers** (L12, two beams at 90°), **sliding rune stones** (L15), faster sweepers, smaller stacks, **rescue Bilal** |
| 3 · Inferno Peak | 21–30 | **pumice rafts** that sink while you stand on them (L22), remixes of everything, **balloon escape** |

Levels 11–30 are built from a short brief per level (name, focus ideas) by a seeded level designer
in `src/levels.js`, with pacing rules (a breather island between blade/pusher islands, never the
same idea twice in a row, no sliding stone straight after a crumbling one). A difficulty dial
D = (n−1)/29 widens gaps (2.0 → 2.9 m), shrinks islands (3.6 → 2.8 m) and speeds hazards up.

**Difficulty curve:** the lava speed comes from one pressure curve. Each level's lava reaches the
finish in `autopilot time ÷ pressure`, and pressure rises every level (0.36 at L1 → 0.72 at L30), so
L1 gives you 2.8× the autopilot's time and L30 only 1.4×. `node ../../tools/sim-levels.mjs .`
checks that every level can be finished with the test autopilot (3 lives) and that the curve rises.
Par times are about 1.4× the autopilot time.

| | L1 | L10 | L20 | L30 |
|---|---|---|---|---|
| Islands | 12 | 22 | 32 | 43 |
| Autopilot time | 11.7 s | 33.2 s | 49.2 s | 50.0 s |
| Lava time to finish | 32.5 s | 70.4 s | 82.6 s | 69.4 s |
| Closest the lava gets to the autopilot | 6.0 m | (1 fall) | 4.6 m | 2.1 m |

## v4 test results (Dec 8)

- `node ../../tools/sim-levels.mjs .` → **ALL LEVELS OK** (30/30 with 3 lives) and **DIFFICULTY CURVE OK**.
- Headless touch test (`node ../../tools/capture.mjs . <out>`, run locally and in CI): level 1 cleared by touch in 14.0 s, 3 ember marks, no lives lost, fail screen after 3 lava hits, **ok:true, 0 console errors**. CI results: `ci-results/games/01-lava-escape-3d/result.json`.
- Visual review at 844×390 on Low/Medium/High: menu, level select, settings, pause, every chapter, victory, fail, story scenes (stills in `media/`).

## Known issues (v4)

- Not played on a real phone yet: real FPS, touch feel and the audio mix are unknown. Start on Auto; tell me the phone model and what the Settings screen says next to Graphics ("now medium" / "now low").
- The canyon walls in chapter II read as dark silhouettes; the chapter's light comes from the lava and the falls.
- Noor's and Bilal's outfits are re-paints of the same base bodies as Zain (different hair, colours and gear); their faces are similar.
- The Urdu story lines use the phone's own Urdu font.
- Videos are silent (captured frame by frame); the music and sound effects only play in the game.

## Run in a browser

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
node ../../tools/sim-levels.mjs .      # simulate all 30 levels with the test autopilot (+ difficulty curve check)
node ../../tools/sim-levels.mjs . --times   # autopilot times with the lava asleep (fills AUTO_TIMES)
node scripts/perf.mjs out.json --levels=1,15,25 --q=low,medium,high   # draw calls, meshes, frame time per tier
node scripts/media.mjs out all --dsf=2   # proof stills + frame-stepped gameplay video
```

## Build the Android APK

Requirements: Node 20+, Java 17, Android SDK (platform 34 + build tools).

```bash
npm install
npm run build
npx cap sync android
python3 ../../tools/android-customize.py .   # icon + splash, landscape lock, fullscreen theme
cd android && ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`. GitHub Actions
(`.github/workflows/build-apks.yml`) does the same on every push and attaches it to the release
**01-lava-escape-3d**.

## Project layout

```
src/main.js       boot (fonts, hero model), engine, Android back button / app pause hooks
src/game.js       state machine, lights/shadows/post, camera + juice, run logic, stars
src/levels.js     chapters, 10 hand-designed levels + the level designer for 11-30, lava pressure curve, stars
src/course.js     pure course state: collision boxes, movers, sliders, crumble, sinking stones, spinners, pushers (no Babylon)
src/physics.js    pure player physics: coyote time, jump buffer, variable jump, bounce pads
src/autopilot.js  test-only autopilot used by the headless test and the level simulation
src/world.js      level visuals: basalt stacks, crust, rune stones, pumice, vents, sweepers, rams, waystones, shrines, idols, chapter scenery
src/meshes.js     procedural geometry: hexagonal basalt columns, slabs, carved blocks, lathed props, crystals
src/textures.js   code-made albedo + normal maps (basalt, crust + glow, pumice, temple stone, rune glyphs, coin)
src/shaders.js    lava, lava-fall and ash-sky GLSL, the lava under-light plugin, chapter looks
src/rig.js        skinned explorers: code-made gear, phase-locked locomotion, jump/land/one-shot layers
src/player.js     hero = physics body + rig + contact shadow + render interpolation
src/story.js      story mode: friends, campsite, balloon, cutscene scripts and player
src/controls.js   virtual joystick, camera swipe, JUMP / SPRINT buttons, keyboard
src/ui.js         all screens, HUD, popups, banners, intro, tutorial, results
src/audio.js      Web Audio music sequencer + sound effects
src/save.js       LocalStorage save data
scripts/media.mjs renders the store-style screenshots and the gameplay video (frame-stepped)
scripts/anim-clip.mjs close-up hero movement clip (idle, walk, run, turns, stop, jumps) + foot-slide check
PLAN.md           remake plan and loop log
```

## Movement and physics fix (Dec 15)

Movement (Dec 15): one gait at a time with hysteresis (Walk → Jog from 2.2 m/s, back below 1.8; Sprint from 5.2, back below 4.6) instead of 50/50 walk+jog blends that scissored the legs; playback rate locked to ground speed (0.4–2.0×, was clamped 0.75–1.4 so the feet slid); stick tiers (light touch = calm walk); colliders for every prop drawn on a platform (waystones, level-1 crates, chapter shrines) — the runner used to pass through them; swept sub-steps (≤0.2 m) so fast falls/bounces cannot tunnel through slabs.

Before/after close-ups: `media/movement/before-after.mp4` and the contact sheets next to it. Research behind it: [`docs/MOVEMENT_RESEARCH.md`](../../docs/MOVEMENT_RESEARCH.md).

## Movement fix (Dec 15)

What changed (second pass, after Rayyan's 14 Dec review):
- **Weight and momentum** (`src/physics.js`): the run speed is no longer reached almost instantly. The velocity vector eases towards the stick target at a limited rate: speeding up 40 m/s² (~0.16 s to a full run), slowing down 30 m/s² (~0.22 s), a hard direction change brakes at 55 m/s², less control in the air (22 m/s²).
- **Turn-rate limit** (`src/physics.js`): the body turns smoothly and at most 10 rad/s on the ground (7 in the air), so a 180° turn takes ~0.3 s instead of snapping.
- **Gait cross-fades** (`src/rig.js`): idle / walk / jog / sprint switches (with the existing speed hysteresis and stride-locked playback rate = ground speed ÷ clip stride) now cross-fade over ~0.25 s instead of ~0.15 s.
- Unchanged and re-checked: side collisions against every platform, pillar and prop box (swept sub-steps ≤ 0.2 m, step-up only below 0.3 m), lava is never ground (touching the lava surface is a fall; platforms that sink below it stop being solid).

How it was tested:
- `node tools/sim-levels.mjs games/01-lava-escape-3d` → ALL LEVELS OK (30/30 with 3 lives), DIFFICULTY CURVE OK.
- `node tools/capture.mjs games/01-lava-escape-3d <out>` → ok:true, level 1 cleared by touch in 13.95 s, 3 stars, 0 errors.
- Foot probe (headless, walk/jog/run/sprint, 60 frames each): the feet never swapped sides (≥ 0.30 m apart laterally in every frame, measured on the `foot_l`/`foot_r` bones in the hero's own frame).
- Wall probe: holding the stick into a level-1 crate, the hero stops at the crate face (z constant to 1 mm for 20 frames), speed reads 0 and the rig fades to Idle in ~0.3 s (no running on the spot).
- Close-up frames at 844×390: `media/movement/dec15-walk-a.png`, `dec15-walk-b.png` (calm walk, crates behind), `dec15-blocked-by-crate.png`.
