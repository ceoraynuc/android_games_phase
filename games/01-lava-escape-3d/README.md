# Lava Escape 3D (v3 — Story mode, 30 levels)

**The Volcano Trip.** Zain, Noor and Bilal went camping on Mount Ember, a sleepy old volcano. Then it
woke up. The ground cracked, the friends were thrown across the islands, and the lava started to
rise. Play as Zain: climb 30 levels in 3 chapters, find your friends, and escape together in the old
hot-air balloon on the summit.

## Art direction — "Volcano Toybox"

Stylised toy / soft-clay look: rounded, bevelled islands with chunky rock undersides lit orange from
below by the lava, a dusk sky, chunky rounded UI.

| Role | Colour |
|---|---|
| Night plum — sky top, UI panels, outlines | `#2A1745` |
| Magma orange — lava, danger, level badges | `#FF6B1F` |
| Sun gold — titles, stars, Zain's backpack | `#FFC93C` |
| Mint — safe ground, PLAY / primary buttons | `#3FE0A8` |
| Sky blue — drifting islands, secondary buttons | `#3FA9FF` |
| Cream — rock, text, robot joints | `#FFF4E0` |
| **Coin lemon-gold** (v3) — coin face; cool cyan rim glint `#5FD8FF`; navy outline `#16245C` | `#FFDC3A` |
| **Zain cobalt** (v3) — hero shell; hot-pink scarf `#FF4F8B`; sun-gold backpack with cobalt flap | `#3B7BFF` |
| **Noor pink** (v3) — friend; violet beanie `#8A5CFF` with cream pom-pom | `#FF6FB0` |
| **Bilal violet** (v3) — friend; sun-gold cap with pink brim | `#8A5CFF` |
| Teal sliding stones / lilac sinking stones (v3) | `#4FE0E0` / `#A88FD6` |

Why the v3 colours: v2 coins were warm gold (`#F5B324`) with a brown outline and read as orange dots
on the orange lava. Coins are now a lighter, cooler lemon-gold with a navy outline and a cyan rim, so
they stay readable on lava, mint islands and the plum sky. The hero keeps blue (the strongest
contrast against lava) but gets a pink scarf and a yellow backpack, which is what you see most from
the follow camera.

Fonts: **Lilita One** (titles, numbers, buttons) and **Nunito** (body), both OFL and bundled.

| Menu | Gameplay | Victory |
|---|---|---|
| ![Menu](media/01-main-menu.png) | ![Gameplay](media/04-gameplay-ch2-twin-blades.png) | ![Victory](media/10-victory.png) |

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

## Story

| When | Scene |
|---|---|
| First PLAY | **Opening cutscene** (about 26 s, SKIP or tap to advance): the camp, Noor's selfie, the ground shakes, Mount Ember erupts (lava fountain + ash column), the friends are thrown across the islands, Zain promises to find them ("ہم سب مل کر یہاں سے نکلیں گے!") |
| Before levels 1, 11, 21 | **Chapter card**: 1 Ember Shore · 2 Ash Canyons · 3 Inferno Peak |
| Level 10 | Noor waits and waves on the finish island → **rescue scene** after the first win |
| Level 20 | Bilal waits on the far ledge → **rescue scene** (Noor joins in) |
| Level 30 | The balloon (with Noor and Bilal in the basket) waits on the summit → **ending**: everyone climbs in and the balloon lifts off over the lava → THE END |
| Menu | Rescued friends hang out next to Zain; the **Story** button replays the opening |

All scenes are played in the live 3D scene (camera moves, character animation, letterbox, speaker
portraits, simple-English subtitles, an optional Urdu line). Every scene can be skipped. The
characters are original: the CC0 robot body recoloured, with code-made accessories.

## Levels — 30 levels in 3 chapters, each one harder than the last

| Chapter | Levels | New ideas |
|---|---|---|
| 1 · Ember Shore | 1–10 (hand-designed) | run & jump · crumbling tiles · drifting islands & lifts · spinners · pushers · bounce pads · sprint gaps · mixes · **rescue Noor** |
| 2 · Ash Canyons | 11–20 | **twin spinners** (L12, two bars at 90°) · **sliding stones** (L15, slide towards/away from you) · faster blades, smaller islands · **rescue Bilal** |
| 3 · Inferno Peak | 21–30 | **sinking stones** (L22, sink into the lava while you stand on them) · remixes of everything · **balloon escape** |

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
- **Hero (v3 animation):** CC0 Quaternius robot, recoloured in code, with a scarf and backpack.
  The robot's own Running clip is a huge leaping cartoon sprint; at the game's 6.5 m/s it either
  slid (v2) or would have to play 2.75× faster. v3 replaces the legs with a **procedural run cycle**:
  2-bone leg IK with feet planted on the ground while they touch it (stride and cadence follow the
  real speed: 3.7 steps/s at run speed), arms hanging at the sides and counter-swinging, a small
  body bob in the flight phase. The Idle clip is the base layer and the Jump clip is the air layer,
  whose frame follows the vertical speed (no restarting, no pausing); layer weights always add up to
  1, so the robot never snaps towards its bind pose (the v2 "panic" on every landing). Calmer
  squash spring, smoothed lean and banking, and rendering is interpolated between physics steps.
  Measured with `scripts/anim-clip.mjs`: foot slide while planted ≈ 0.02 m/s when running steadily
  (v2: the feet slid at nearly the full run speed).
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
- **Saving:** LocalStorage, same key as v1/v2 (old progress carries over): unlocked levels, best
  times, stars, coins, settings, seen story scenes. A v2 save that cleared level 10 opens chapter 2.
- **Android:** landscape, fullscreen, back button (pause / back out of menus / exit), auto-pause when
  the app goes to the background, Low graphics for weaker phones (no shadows/post, lower resolution).

## v3 test results (Dec 6)

- `node ../../tools/sim-levels.mjs .` → **ALL LEVELS OK** (30/30 with 3 lives; 3 autopilot falls in total, on spinner islands) and **DIFFICULTY CURVE OK**.
- Headless touch test (`tools/capture.mjs`) on GitHub Actions run [47646165656](https://github.com/ceoraynuc/android_games_phase/actions/runs/47646165656): level 1 cleared by touch in 13.7 s, 3 stars, no lives lost, real-touch move 3.7 m and jump 1.5 m, **ok:true, 0 console errors**. APK built in run 47646165525 and attached to the release.
- Movement: `media/movement-before-after.mp4` (same camera and moves, v2 left / v3 right); planted-foot slide at steady run ≈0.02 m/s.
- Frame rate (local software renderer, same as CI): v2 High 6.5–6.7 / Low 8.5–9.9 FPS, v3 High 6.5–7.0 / Low 8.7–9.9 FPS — no regression.

## Known issues (v3)

- Not played on a real phone yet: real FPS, touch feel and the audio mix are unknown.
- Spinners still have no warning glow (the knockback is gentler now). Distant coins at the far end of long levels were not checked one by one.
- The Urdu lines use the phone's own Urdu font (no Nastaliq font is bundled), so they will look different on different phones.
- Levels 11–30 come from the level designer; they are all beatable, but a human playtest may still find spots that feel unfair.
- The videos are silent (captured frame by frame).

## Run in a browser

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # production bundle in dist/
node ../../tools/sim-levels.mjs .      # simulate all 30 levels with the test autopilot (+ difficulty curve check)
node ../../tools/sim-levels.mjs . --times   # autopilot times with the lava asleep (fills AUTO_TIMES)
node scripts/anim-clip.mjs out --name=after --fov=0.45   # close-up movement test clip + foot-slide number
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
src/world.js      level visuals: islands, hazards, pickups, checkpoints, finish, lava, sky, scenery
src/meshes.js     procedural geometry: rounded boxes, rock undersides, coins, gems, crystals, mountains
src/shaders.js    lava and sky GLSL, sky moods per level
src/rig.js        robot rig: palette + accessories, layered animation, procedural legs (IK) and arms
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
