# Tower Climber (Game 5) — "The Skyward Keep"

A squire called Wren climbs the outside of a giant castle tower in bright daylight: ten floors,
up through the clouds, to lift the Sun Cup at the top. Babylon.js + Capacitor (Android APK).

- Art direction: [ART_DIRECTION.md](ART_DIRECTION.md) (stylised medieval fantasy, heraldic UI)
- Plan and loop log: [PLAN.md](PLAN.md) · Credits: [CREDITS.md](CREDITS.md)
- APK: [Release `05-tower-climber`](https://github.com/ceoraynuc/android_games_phase/releases/tag/05-tower-climber)

## How to play
- **Left side:** drag to run around the tower (the iron buckler joystick). Push up to step towards
  the wall; push into a ladder to climb it, you hop onto the ledge at the top.
- **Shield button:** jump (hold for a higher jump; coyote time and jump buffering included).
- **Winged boot:** sprint on/off for the long jumps.
- **Right side:** swipe to swing the camera round the tower and tilt it.
- Touch the **pennants** to save your place. Falling sends you back to the last pennant and costs one
  of your three shields; lose all three and the climb ends.
- Each floor ends at a lit gate; floor 10 ends at the Sun Cup.
- **Rating:** red wax seals. One for the climb, one for beating par, one for no falls.
- **Crowns** (coins) go into your purse; buy tabards in the **Wardrobe** (5 looks).

## The ten floors
| # | Floor | New idea |
|---|---|---|
| 1 | The Gate Steps | run and jump |
| 2 | The Wall Walk | narrow oak bridges, sprint jumps |
| 3 | The Scaffold | ladders |
| 4 | The Armoury | rotating beams |
| 5 | The Crumbling Gallery | slabs that shake and fall (and come back) |
| 6 | The Clockwork | bronze gear lifts and wall shuttles |
| 7 | The Banner Hall | wind gusts (the banners warn you) |
| 8 | The Bell Loft | everything mixed |
| 9 | The Cloud Bridge | thin bridges above the clouds |
| 10 | The Crown | final mix and the Sun Cup |

## Tech
- **Tower space:** physics runs in "unwrapped" coordinates (arc length along the wall, height,
  distance from the wall) with the shared AABB body/autopilot tech from Game 1; every mesh is bent
  around the tower in code (`src/world/geom.js`), so ledges are true curved slabs.
- `src/sim/` is pure (no Babylon): `npm run sim` climbs all ten floors with the autopilot.
- Graphics: **Auto** (starts on Medium, drops to Low by itself if the phone is slow), Low, Medium,
  High. Medium = CSS-pixel resolution, FXAA, blob shadow, no shadow map; High = 1.5x max resolution,
  shadow map, light bloom on gold only; Low = reduced resolution, no post, fewer clouds/trees.
  Never 2x by default.

## Commands
```
npm install
npm run sim        # climbs all 10 floors in Node
npm run build      # web bundle in dist/
node scripts/look.mjs /tmp/look 4 floors play       # quick screenshots (dev)
node scripts/media.mjs media all                     # proof stills + gameplay video
node ../../tools/capture-05-tower-climber.mjs . /tmp/ci   # the CI headless test
python3 assets/make_art.py                           # launcher icon + splash
```

## Movement and physics fix (Dec 15)

Movement (Dec 15): Wren's single 'run' cycle (full stride and lean even at a slow tilt, so a walk looked like a run) replaced by the shared gait solver (`src/world/gait.js`): real walk below ~1.6 m/s, run above with hysteresis, stride locked to ground speed, arms opposite, lean/bank; hips widened to ±0.135 m so boots never touch; stick tiers; swept sub-steps (≤0.2 m) against tunnelling.

Before/after close-ups: `media/movement/before-after.mp4` and the contact sheets next to it. Research behind it: [`docs/MOVEMENT_RESEARCH.md`](../../docs/MOVEMENT_RESEARCH.md).

## Movement fix (Dec 15)

Second pass after Rayyan's 14 Dec notes (no weight, legs crossing, running into walls):
- **Weight** (`src/sim/physics.js`): ground acceleration 55 → 30 m/s² (a run in ~0.2 s instead of ~0.11 s)
  with separate braking 42 m/s²; facing turn rate limited to 10 rad/s (less in the air) instead of snapping.
  A vector-based acceleration was tried first and broke 5 floors of the jump tuning, so it stays per axis.
- **No running on the spot:** the animation speed (`body.moveSpeed`, used in `src/game.js`) is the
  distance Wren really covered, so pushing into a wall or crate he stands instead of cycling his legs.
- **Legs never cross** (`src/world/squire.js`): the gait's outward leg roll (abduction) is now applied
  to the hip pivots, so the swing boot passes the stance boot in its own lane; hips stay ±0.135 m.
- Unchanged from the earlier pass: gait solver (walk/run, stride locked to speed), swept sub-steps.

Tested: `npm run sim` climbs all 10 floors; `node tools/capture-05-tower-climber.mjs` → `ok:true`, floor 1
won; a Node check pushing into a wall for 3 s gives `moveSpeed` 0 (no leg cycling) and 0 → 6 m/s in 0.22 s.
Frames (844×390, movement lab walk/run/sprint): `media/movement/dec15-*.jpg`. Known: the lab's own
`wall-bump` scenario for this game ends on the result screen, so it does not show a wall bump.
