# Lava Escape 3D

Outrun a rising flood of lava across floating blocky islands. Jump between platforms, dodge spinning bars and pusher blocks, hit the glowing checkpoints, grab coins and gems, and reach the golden trophy island before the lava catches you.

Original game: blocky low-poly art, character, icon, splash, music and sound effects are all generated in code (Babylon.js meshes and canvas textures, plus Web Audio synthesis). No downloaded assets, no network needed.

- **App ID:** `com.ceoraynuc.games.lavaescape`
- **Engine:** Babylon.js 7 (bundled locally with Vite) · JavaScript ES modules · Capacitor 6 (Android)

## Controls (touch, landscape)

| Action | Touch | Keyboard (desktop testing) |
|---|---|---|
| Move | Drag anywhere on the **left side** (floating joystick) | WASD / arrows |
| Look around | Swipe on the **right side** | Q / E |
| Jump | Big green **JUMP** button | Space |
| Sprint | Blue **SPRINT** button (tap to toggle) | Shift (hold) |
| Pause | **❚❚** button top right, or the Android back button | Esc / P |

## Features

- 10 levels that get harder: longer courses, smaller platforms, faster lava, more hazards
  - crumbling platforms (orange) that fall a moment after you land
  - moving platforms (blue), side-to-side or up-and-down
  - spinning bars (from level 4), yellow pusher blocks (from level 5), sprint-only long jumps (from level 6)
- The lava keeps rising. Checkpoints save your spot, and respawning pushes the lava back below the checkpoint. You get 3 lives per run.
- Coins, and gems worth 5 coins each, with particle bursts
- 3-2-1 countdown, timer, coin and gem counters, a progress bar with the lava level and checkpoint marks, a "lava is X m below" warning and lives
- Main menu, level select (locked/unlocked, best times), settings (graphics Low/High, music, sound, camera speed, reset progress), how-to-play, pause menu, and victory and failure screens
- Saves unlocked levels, best times, best coins and settings in LocalStorage
- Android: landscape lock, fullscreen, back button (pauses, closes menus, exits from the main menu), auto-pause when the app goes to the background, resume
- Graphics: High has real-time shadows, glow, full resolution and more particles. Low has a lower resolution, no shadows, no glow and fewer particles, for weaker phones.
- Audio: synthesized jump, landing, coin, gem, lava bubbling (louder when the lava is close), falling, lava sizzle, checkpoint chime, crumble crack, bump, countdown beeps, victory and failure jingles, and looping menu and in-game music

## Run in a browser

```bash
npm install
npm run dev        # http://localhost:5173 (use your phone's browser on the same Wi-Fi, or desktop dev tools in landscape phone mode)
npm run build      # production bundle in dist/
```

## Build the Android APK

Requirements: Node 20+, Java 17, Android SDK (platform 34 + build tools).

```bash
npm install
npm run build
npx cap add android                      # first time only (creates android/)
npx cap sync android
python3 ../../tools/android-customize.py .   # icon + splash, landscape lock, fullscreen theme
cd android && ./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

GitHub Actions (`.github/workflows/build-apks.yml`) does the same on every push and attaches the APK to the release **01-lava-escape-3d**.

## Project layout

```
src/main.js      boot, engine, Android back button / app pause hooks
src/game.js      game state machine, camera, run logic (lava, deaths, checkpoints, victory)
src/levels.js    deterministic procedural generator for the 10 levels
src/world.js     level meshes, materials, lava, sky, mountains, clouds, hazards, pickups
src/player.js    blocky character, animations, custom collision physics
src/controls.js  virtual joystick, camera swipe, jump/sprint buttons, keyboard
src/ui.js        menus, HUD, result screens
src/audio.js     Web Audio sound effects + music sequencer
src/save.js      LocalStorage save data
assets/make_art.py   generates the launcher icon + splash (android-res/, public/icon.png)
media/           screenshots and gameplay video from the automated headless test
```
