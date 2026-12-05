# Android Games Phase

10 original 3D mobile games for Android, built with **Babylon.js** and packaged as APKs with **Capacitor**. One new game is built every night from **Dec 6 to Dec 15, 2026**.

Full specs for every game: [GAMES_SPEC.md](GAMES_SPEC.md)

## Progress

| # | Game | Status | Built on | Folder | APK |
|---|------|--------|----------|--------|-----|
| 1 | Lava Escape 3D | ✅ Done | Dec 6, 2026 | [`games/01-lava-escape-3d/`](games/01-lava-escape-3d/) | [Download APK](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) |
| 2 | Ball Run 3D | ⏳ Planned (Dec 7) | — | `games/02-ball-run-3d/` | — |
| 3 | Floor Is Disappearing | ⏳ Planned (Dec 8) | — | `games/03-floor-is-disappearing/` | — |
| 4 | Mini Golf World | ⏳ Planned (Dec 9) | — | `games/04-mini-golf-world/` | — |
| 5 | Tower Climber | ⏳ Planned (Dec 10) | — | `games/05-tower-climber/` | — |
| 6 | Treasure Island | ⏳ Planned (Dec 11) | — | `games/06-treasure-island/` | — |
| 7 | Crazy Parking 3D | ⏳ Planned (Dec 12) | — | `games/07-crazy-parking-3d/` | — |
| 8 | Zombie Survival Arena | ⏳ Planned (Dec 13) | — | `games/08-zombie-survival-arena/` | — |
| 9 | Object Hunter | ⏳ Planned (Dec 14) | — | `games/09-object-hunter/` | — |
| 10 | Mini Supermarket Tycoon | ⏳ Planned (Dec 15) | — | `games/10-mini-supermarket-tycoon/` | — |

Status key: ⏳ planned · 🚧 in progress / partly done · ✅ done and playable

## Build log

_Each night's build adds an entry here: what was built, what works, what's left, and where to get the APK._

### Dec 6, 2026 — Game 1: Lava Escape 3D ✅

**APK:** [Release `01-lava-escape-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/01-lava-escape-3d) → `01-lava-escape-3d.apk` (debug APK, built by GitHub Actions with Gradle). App ID `com.ceoraynuc.games.lavaescape`.

| Main menu | Gameplay |
|---|---|
| ![Main menu](games/01-lava-escape-3d/media/01-main-menu.png) | ![Gameplay](games/01-lava-escape-3d/media/05-gameplay-3.png) |

Gameplay video (37 s, recorded by the automated test): [`media/gameplay.mp4`](games/01-lava-escape-3d/media/gameplay.mp4)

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
