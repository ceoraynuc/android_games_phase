# Ball Run 3D: Night Trials (v2)

Time-trial a chrome ball over rain-soaked mag-lev test tracks between the towers of a night
megacity. Boost, jump gaps, launch off ramps, dodge red machines, ride mag-lev sleds and beat the
par time. 15 hand-designed tracks, 8 ball skins, a 3-bar rating per track.

**APK:** [Release `02-ball-run-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/02-ball-run-3d) → `02-ball-run-3d.apk` (debug APK built by GitHub Actions). App ID `com.ceoraynuc.games.ballrun`.

## v2 (Dec 8, 2026): cyberpunk redesign

Rayyan rejected v1 because it shared Lava Escape's UI kit (chunky rounded font, purple panels,
icon-button row, green PLAY pill, pill HUD chips, card grid, stars result card). v2 replaces the
whole visual layer; game logic, levels, physics, saves (same save key) and controls are unchanged.
Full design doc: [ART_DIRECTION.md](ART_DIRECTION.md). Old v1 media: [`media/v1/`](media/v1/).

- **Look:** realistic futuristic cyberpunk. Night sky with light pollution and underlit clouds,
  towers with lit windows, holo signs, red roof beacons, the city grid far below, mag-lev pylons,
  rain, wet asphalt track with cyan (left) and red (right) edge lights.
- **Palette:** night `#07090F`, wet asphalt `#1C2230`, cyan holo `#29E1FF`, signal red `#FF2E4C`,
  sodium amber `#FFAA33`, chrome `#C9D3DE`. Fonts: **Chakra Petch** + **Barlow Condensed** (bundled).
- **UI:** race-broadcast overlay with skewed plates. Vertical menu list, track list with a
  mini-map of each real track, garage list, timing-tower HUD (time, live delta vs par pace, time
  left, shards), km/h readout, five-light start gantry, split banners with the delta, timing-board
  results with a 3-bar rating (no stars), a DNF screen with the map of where you stopped.
- **Quality:** Low / **Medium (default)** / High. Medium renders at 1× CSS pixels with glow and
  rain; High adds shadows and post effects at up to 1.5×. Never 2×. Old saves on High move to
  Medium once.
- Five districts (three tracks each): Harbour Loop, Neon Market, Overpass 9, Arcology, Spire Summit.

## How to play

- **Roll:** drag anywhere on the left half (floating joystick). Or turn on **Tilt steering** in Settings.
- **Jump:** the hexagonal **JUMP** plate. Tap for a hop, hold for a higher jump. Jumps still work a
  moment after leaving an edge, and a press just before landing is remembered.
- **Look:** swipe on the right half; the camera eases back behind the ball.
- **Pause:** ❚❚ (or the Android back button). The game pauses itself when the app goes to the background.
- Cyan arrow pads **boost** you, red launch pads throw you up to higher decks, cracked panels
  **drop away**, glass coolant lanes are **slippery**. Cyan gantries are **splits** (checkpoints:
  going off track puts you back there, the clock keeps running).
- **Rating (3 bars):** 1 finish · 2 beat the par time · 3 par time + 80% of the shards. Shards
  also buy balls in the garage.

## Levels (a new idea every level or two)

| # | Level | New idea | Par (2 bars) | Time limit |
|---|---|---|---|---|
| 1 | First Roll | Roll + boost, a ramp jump in the first seconds | 0:19 | 0:44 |
| 2 | Hop Skip | Jump gaps that keep growing | 0:21 | 0:46 |
| 3 | Skyway Ramps | Kicker ramps, climbs and big drops | 0:22 | 0:46 |
| 4 | Tightrope | Narrow bridges, down to 1.5 m wide | 0:25 | 0:51 |
| 5 | Boost Lane | Boost pads for 10–13 m gaps | 0:16 | 0:36 |
| 6 | Sweepers | Hinged arms swinging across the track | 0:23 | 0:46 |
| 7 | Drifters | Mag-lev sleds over the void | 0:24 | 0:47 |
| 8 | Launch Deck | Launch pads up to higher decks | 0:22 | 0:42 |
| 9 | Zigzag | Tight S-bends on narrow track | 0:25 | 0:47 |
| 10 | Crushers | Crushers sliding across the track | 0:25 | 0:44 |
| 11 | Coolant Run | Slippery glass lanes: steer early | 0:28 | 0:48 |
| 12 | Crumble Road | Cracked panels that drop away | 0:23 | 0:40 |
| 13 | Interchange | Arms, movers, sliders and crumbles mixed | 0:30 | 0:48 |
| 14 | Gauntlet | Narrow and fast, everything | 0:25 | 0:41 |
| 15 | Spire Finale | The long final climb | 0:30 | 0:46 |

The time limit gets tighter level by level (2.6× the test autopilot's time + 8 s on level 1, down to
1.6× + 8 s on level 15). Times come from `npm run sim`.

## Balls (garage)

Chrome (free) · Carbon 40 shards · Signal 80 · Black Ice 120 · Sodium 160 · Titanium 220 + rating 15 ·
Holo 300 + rating 25 · Champion 400 + rating 35. Each has its own code-drawn finish, PBR material
and trail colour. (Same ids as v1, so balls bought in v1 stay owned.)

## Tech

Babylon.js 7 · Vite · Capacitor 6 (App, Haptics, StatusBar). Pure-JS ball physics (`src/physics.js`:
sphere vs oriented boxes, momentum, slopes, coyote time, jump buffer, variable jump, boost/jump
pads, moving and spinning hazards, crumbling tiles, ice) shared with a Node simulation
(`scripts/sim.mjs`) that plays all 15 levels with the test autopilot. Music and SFX are synthesized
with Web Audio (music intensity and the rolling sound follow the ball's speed). Saves in LocalStorage.

## Build

```bash
npm install
npm run dev          # browser
npm run sim          # autopilot plays all 15 levels
npm run build && npx cap add android && npx cap sync android && python3 ../../tools/android-customize.py . && cd android && ./gradlew assembleDebug
```

## Screenshots and video

All in [`media/`](media/) (844×390 at 2×): menu, track list, garage, start lights, intro
lower-third, gameplay shots (boost, ramp air, sweeper, launch pad, mag-lev sleds, coolant lane,
crumble, finale), HUD close-up, pause, results board, DNF, plus [`gameplay.mp4`](media/gameplay.mp4).
Made with `node scripts/media.mjs media` (frame-stepped at 30 fps, ball driven through the
on-screen joystick and JUMP button, graphics High). v1 media is kept in [`media/v1/`](media/v1/).

## What was tested

- `npm run sim`: the test autopilot finishes all 15 levels with no falls, inside each time limit and par.
- `node tools/capture-02-ball-run-3d.mjs games/02-ball-run-3d <out>` (runs in the *Test games* CI
  workflow): every menu, the garage, setup and briefing; real touch moves, jumps and turns the
  camera; the autopilot driving the on-screen controls completes level 1; pause → setup → Low
  graphics → resume; a time-out shows the DNF screen; the save unlocks level 2; no console errors.
- CI *Build APKs*: `./gradlew assembleDebug` succeeds; the APK is attached to the release.

## Known issues

- Not played on a physical phone yet, so real FPS is unknown (CI uses software rendering). Medium
  is the default; use Setup → Graphics → Low on older phones.
- Tilt steering is implemented with the phone's orientation sensor but has not been tried on a device.
- Sound is still v1's synth set (no rain ambience yet); the proof video is silent.
- The Android launcher icon and splash image are still the v1 art.
- Debug APK only (not signed for the Play Store).
