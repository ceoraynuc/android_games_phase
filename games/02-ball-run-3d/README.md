# Ball Run 3D

Roll a glossy ball across neon tracks floating above a sea of pink clouds. Boost, jump gaps, launch
off ramps, dodge swinging arms and sliding blocks, ride moving platforms, and reach the finish
before the clock runs out. 15 hand-designed levels, 8 unlockable balls, three stars per level.

**APK:** [Release `02-ball-run-3d`](https://github.com/ceoraynuc/android_games_phase/releases/tag/02-ball-run-3d) → `02-ball-run-3d.apk` (debug APK built by GitHub Actions). App ID `com.ceoraynuc.games.ballrun`.

## Art direction — "Neon Sky Arcade"

A dusk synthwave skyway: a striped sunset sun, glowing mountain ridges, a ringed planet, floating
neon rings and toy cubes, and a cloud sea far below. Tracks are glossy toy slabs (bevelled tops, a
tapered hull underneath, hover pods with light beams) with glowing edge strips. Only the neon
strips, gems and hazard lights glow, so shapes stay readable. Fonts: **Luckiest Guy** (titles,
numbers) + **Fredoka** (body). Its own look, nothing like Lava Escape's warm volcano.

| Token | Hex | Use |
|---|---|---|
| Midnight | `#1B1446` | track tops, panels, outlines |
| Neon Cyan | `#22E4FF` | track edges, gems, secondary buttons |
| Hot Magenta | `#FF3DA8` | hazards, bounce pads, accents |
| Lime Pop | `#B6FF3B` | PLAY, boost pads, checkpoints |
| Sunset Amber | `#FFB23F` | stars, ramps, sun |
| Cloud White | `#F4F1FF` | text, highlights |

Five sky moods (three levels each): Sunset Synth, Aurora Night, Candy Dawn, Frost Peak, Cosmic Rift.

## How to play

- **Roll:** drag anywhere on the left half (floating joystick). Or turn on **Tilt steering** in Settings.
- **Jump:** the big lime **JUMP** button. Tap for a hop, hold for a higher jump. Jumps still work a
  moment after leaving an edge, and a press just before landing is remembered.
- **Look:** swipe on the right half; the camera eases back behind the ball.
- **Pause:** ❚❚ (or the Android back button). The game pauses itself when the app goes to the background.
- Green arrow pads **boost** you, pink pads **bounce** you up to higher tracks, purple tiles
  **crumble**, pale-blue tracks are **ice**. Lime arches are **checkpoints** (falling puts you back
  there, the clock keeps running).
- **Stars:** ★ finish · ★★ beat the par time · ★★★ par time + 80% of the gems. Gems also buy balls.

## Levels (a new idea every level or two)

| # | Level | New idea | Par (★★) | Time limit |
|---|---|---|---|---|
| 1 | First Roll | Roll + boost, a ramp jump in the first seconds | 0:19 | 0:44 |
| 2 | Hop Skip | Jump gaps that keep growing | 0:21 | 0:46 |
| 3 | Sky Ramps | Kicker ramps, climbs and big drops | 0:22 | 0:46 |
| 4 | Tightrope | Narrow bridges, down to 1.5 m wide | 0:25 | 0:51 |
| 5 | Boost Lane | Boost pads for 10–13 m gaps | 0:16 | 0:36 |
| 6 | Sweepers | Hinged arms swinging across the track | 0:23 | 0:46 |
| 7 | Drifters | Moving platforms over the void | 0:24 | 0:47 |
| 8 | Bounce Pads | Jump pads up to higher tracks | 0:22 | 0:42 |
| 9 | Zigzag | Tight S-bends on narrow track | 0:25 | 0:47 |
| 10 | Sliders | Blocks sliding across the track | 0:25 | 0:44 |
| 11 | Frostbite | Slippery ice: steer early | 0:28 | 0:48 |
| 12 | Crumble Road | Tiles that fall away | 0:23 | 0:40 |
| 13 | Chaos Garden | Arms, movers, sliders and crumbles mixed | 0:30 | 0:48 |
| 14 | Gauntlet | Narrow and fast, everything | 0:25 | 0:41 |
| 15 | Neon Finale | The long victory lap | 0:30 | 0:46 |

The time limit gets tighter level by level (2.6× the test autopilot's time + 8 s on level 1, down to
1.6× + 8 s on level 15). Times come from `npm run sim`.

## Balls (shop)

Comet (free) · Bubblegum 40 💎 · Lime Zap 80 · Lucky 8 120 · Melon 160 · Chrome 220 + 15★ ·
Galaxy 300 + 25★ · Gold Rush 400 + 35★. Each has its own code-drawn pattern, PBR material
(chrome and gold are metallic, galaxy glows) and trail colour.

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

All in [`media/`](media/) (844×390 at 2×): menu, level select, ball shop, intro flyover, eight gameplay
shots (boost, ramp air, sweeper, bounce pad, moving platforms, ice, crumble, finale bridge), pause,
victory, fail, plus [`gameplay.mp4`](media/gameplay.mp4) (level 1 start to finish, then highlights
from levels 6, 8, 7, 13 and 15). Made with `node scripts/media.mjs media` (frame-stepped at 30 fps,
ball driven through the on-screen joystick and JUMP button).

## What was tested

- `npm run sim`: the test autopilot finishes all 15 levels with no falls, inside each time limit and par.
- `node tools/capture-02-ball-run-3d.mjs games/02-ball-run-3d <out>` (runs in the *Test games* CI
  workflow): every menu, the shop, settings and help; real touch moves, jumps and turns the camera;
  the autopilot driving the on-screen controls completes level 1 (13.9 s, 0 falls, 2★); pause →
  settings → Low graphics → resume; a time-out shows the fail screen; the save unlocks level 2;
  no console errors.
- CI *Build APKs*: `./gradlew assembleDebug` succeeds; the APK is attached to the release.

## Known issues

- Not played on a physical phone yet, so real FPS is unknown (CI uses software rendering). Use
  Settings → Graphics → Low on older phones.
- Tilt steering is implemented with the phone's orientation sensor but has not been tried on a device.
- The proof video is silent; music and sound only play in the game.
- Debug APK only (not signed for the Play Store).
