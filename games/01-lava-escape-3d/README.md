# Lava Escape 3D (v2)

The volcano is waking up and the floor is lava. Run, jump and bounce across floating islands, beat
the rising lava to the golden trophy, and earn three stars on every level.

## Art direction — "Volcano Toybox"

Stylised toy / soft-clay look: rounded, bevelled islands with chunky rock undersides lit orange from
below by the lava, a dusk sky, chunky rounded UI.

| Role | Colour |
|---|---|
| Night plum — sky top, UI panels, outlines | `#2A1745` |
| Magma orange — lava, danger, level badges | `#FF6B1F` |
| Sun gold — coins, titles, stars | `#FFC93C` |
| Mint — safe ground, PLAY / primary buttons | `#3FE0A8` |
| Sky blue — hero, drifting islands, secondary buttons | `#3FA9FF` |
| Cream — rock, text | `#FFF4E0` |

Fonts: **Lilita One** (titles, numbers, buttons) and **Nunito** (body), both OFL and bundled.

| Menu | Gameplay | Victory |
|---|---|---|
| ![Menu](media/01-main-menu.png) | ![Gameplay](media/05-gameplay-spinner-gardens.png) | ![Victory](media/10-victory.png) |

- **App ID:** `com.ceoraynuc.games.lavaescape`
- **Engine:** Babylon.js 7.54 (bundled with Vite) · JavaScript ES modules · Capacitor 6 (Android)
- **Credits:** see [CREDITS.md](CREDITS.md) (CC0 Quaternius hero, OFL fonts; everything else made in code)

## How to play

| Action | Touch | Keyboard (desktop testing) |
|---|---|---|
| Move | Drag on the **left side** (floating joystick) | WASD / arrows |
| Look around | Swipe on the **right side** | Q / E |
| Jump | Big mint **JUMP** button (hold for a higher jump) | Space |
| Sprint | Blue **SPRINT** button (tap to toggle; glows gold when on, pulses before long gaps) | Shift |
| Pause | Round pause button top right, or the Android back button | Esc / P |

Reach the trophy island before the lava catches you. Checkpoints (cyan rings) save your spot and push
the lava back when you respawn. You have 3 lives per run.

**Stars:** ★ escape · ★ finish under the par time · ★ collect at least 80% of the coins.

## Levels (hand-designed, a new idea every level)

| # | Level | New idea |
|---|---|---|
| 1 | Ember Steps | Run and jump; coin arcs show each jump |
| 2 | Crumble Bridge | Orange tiles crack and fall a moment after you land |
| 3 | Drifting Isles | Blue islands drift side to side; purple lifts go up and down |
| 4 | Spinner Gardens | Striped spinning bars to hop over |
| 5 | Pusher Pass | Angry stone pushers shove you sideways |
| 6 | Bounce Caldera | Pink bounce pads launch you up the cliffs |
| 7 | Sprint Canyon | Long gaps that need SPRINT |
| 8 | Molten Maze | Everything combined |
| 9 | Inferno Run | Faster lava |
| 10 | Volcano Summit | The final gauntlet (22 platforms, 3 checkpoints) |

The lava speed of each level is tuned from a simulation of the course (`tools/sim-levels.mjs`), so
the chase gets tighter level by level.

## What's in it

- **Look:** rounded-box islands with baked vertex AO and bevel highlights, noisy rock undersides with
  glowing crystals, round bushes and pebbles; flowing lava shader (dark crust plates drifting on
  molten rock, glowing seams, waves, heat pulse when the lava is close); gradient sky shader with
  clouds and stars and a code-made reflection probe for the gold; three background layers (mountain
  rings, smoking volcanoes with glowing craters, distant floating islands); five sky moods across the
  levels.
- **Lighting:** hemispheric light (cool sky / warm lava bounce), warm key light with PCF soft shadows,
  cool rim light; ACES tone mapping; on High: FXAA, bloom with a high threshold (only the lava seams
  glow), vignette and colour grading.
- **Hero:** CC0 Quaternius robot, recoloured in code, with blended idle / walk / run, jump with a held
  apex pose, landing squash and jump stretch (spring), lean and banking, waving in the menu, dancing on
  victory, a death sizzle, and a sad head-shake on the fail screen. Face morphs (surprised on bounce
  pads, sad on death). Warm fresnel rim light.
- **Juice:** look-ahead follow camera with auto-assist, trauma-based shake, FOV kick when sprinting or
  falling fast, slow-mo on checkpoints, hits, deaths and victory; particles for jumps, landings,
  sprint trail, coins, gems, bounce pads, checkpoints, lava splash and confetti; "+1" / "+5" popups;
  coyote time, jump buffering and variable jump height; Capacitor Haptics on jump, land, hit,
  collect, checkpoint and death.
- **UI:** splash with loading bar; main menu over the live 3D scene (tilted title, big PLAY, icon
  row, stars and coins); level select cards with stars, best times and locks; settings (music, sound,
  vibration, graphics Low/High, camera speed, control size and opacity, reset with confirm); how to
  play; first-play intro flyover with subtitles and SKIP, area banner and a sticky-note goals card;
  first-play touch tutorial; HUD with level progress (you, the lava and the checkpoints), timer
  (turns red after par), coins, gems, lives and one-line hints; lava danger vignette; pause with
  goals; results with counters rolling up, stars stamping in one by one and a NEW BEST stamp;
  fail card with how far you got and a tip. All panels pop in, buttons squish.
- **Audio (Web Audio, no samples):** layered music (pad, bass, drums, arpeggio) that speeds up and
  gets busier as the lava gets close, lava rumble and bubbles, pitch-varied jumps and landings, coin
  pitch that climbs while you chain coins, bounce, crack, hit, sizzle, checkpoint chime, star stamps,
  countdown, victory and failure jingles.
- **Saving:** LocalStorage, same key as v1 (old progress carries over): unlocked levels, best times,
  stars, coins, settings.
- **Android:** landscape, fullscreen, back button (pause / back out of menus / exit), auto-pause when
  the app goes to the background, Low graphics for weaker phones (no shadows/post, lower resolution).

## Run in a browser

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
node ../../tools/sim-levels.mjs .      # simulate all 10 levels with the test autopilot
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
src/levels.js     the 10 hand-designed levels, par times, star rules
src/course.js     pure course state: collision boxes, movers, crumble, spinners, pushers (no Babylon)
src/physics.js    pure player physics: coyote time, jump buffer, variable jump, bounce pads
src/autopilot.js  test-only autopilot used by the headless test and the level simulation
src/world.js      level visuals: islands, hazards, pickups, checkpoints, finish, lava, sky, scenery
src/meshes.js     procedural geometry: rounded boxes, rock undersides, coins, gems, crystals, mountains
src/shaders.js    lava and sky GLSL, sky moods per level
src/player.js     hero model, animation blending, squash & stretch, contact shadow
src/controls.js   virtual joystick, camera swipe, JUMP / SPRINT buttons, keyboard
src/ui.js         all screens, HUD, popups, banners, intro, tutorial, results
src/audio.js      Web Audio music sequencer + sound effects
src/save.js       LocalStorage save data
scripts/media.mjs renders the store-style screenshots and the gameplay video (frame-stepped)
PLAN.md           remake plan and loop log
```
