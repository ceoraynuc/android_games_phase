# Mini Golf World — plan and loop log

Work method: plan → execute → test → re-plan (see `QUALITY_BAR.md`). Art direction:
[`ART_DIRECTION.md`](ART_DIRECTION.md) ("The Hollow Storybook").

## Design review (frontend-design process, before coding)
- First idea for the menu was a wide button row along the bottom. That is the Game 1/2 kit, so it was
  replaced by a **table of contents** (the subject is a storybook) and a **hanging ribbon bookmark**
  as the one primary action.
- First idea for the rating was golden stars. Games 1 and 2 use stars, Game 3 an applause meter, so
  it became a **pressed clover** (1–3 leaves).
- Cream paper + a serif display is a common "generated" look. So the paper is aged vellum with a fibre
  texture and torn edges, the ink is moss-black (not grey), and the only bright UI colour is honey
  on the ribbon; violet is kept for magic (power vial). No terracotta, no all-caps labels.
- Level select as a grid of cards was rejected (Games 1–2) → an **open course book** whose right page
  is a real scorecard; rows are the buttons.
- Results as a centred card was rejected (Games 1–2) → a **scorecard page** that turns in from the
  right edge while the sink replay stays visible on the left.

## Loop 1 plan
Goal: a complete, playable game to `QUALITY_BAR.md` in its own direction.

| Step | What | Test |
|---|---|---|
| 1 | Pure sim (`src/sim/`): grid courses (heights, ramps, ledges, water, bog, crystal), ball physics at 240 Hz, obstacles (bumpers, mill, logs, arms, gate, fairy rings), cup capture/lip-out, autopilot solver | `npm run sim` holes every hole; `--noise` shows a sensible par curve |
| 2 | 3D world per course: velvet fairway with mowing stripes, lathed rails / moonstone kerbs, plinth sides, water shader, sky, meadow, instanced trees/toadstools/ferns/flowers/crystals, creatures, flags | screenshots at 844×390 |
| 3 | Ball, cup, Pip the sprite caddie, obstacles that share the sim's pose functions | close-ups |
| 4 | Camera: aim orbit, survey, follow, slow-mo sink | stills |
| 5 | UI: storybook splash, menu (contents + ribbon), course book, settings, how to putt, tutorial, HUD (tag, tally, vial, stamps), pause (closed book), results page, tournament results, fail ("ink ran dry") | 844×390 + 1280×576 |
| 6 | Audio: harp/flute music, birds/crickets, putt, roll, splash, cup, chimes | no errors |
| 7 | Headless test `tools/capture-04-mini-golf-world.mjs`: screens, real touch drag-putt, autopilot holes out hole 1 through the touch layer, pause→Low→resume, fail screen, save | ok:true locally and in CI |
| 8 | Media + diversity contact sheet + README | look at every still honestly |

Risks: physics tunnelling (fixed 240 Hz step, ball moves < 4 cm per step), moving-obstacle timing
for the autopilot (release on whole frames, robust to one frame late), software-rendered CI (stepped
clock), performance (thin instances, merged static course, frozen materials, Medium default).

## Loop log
- **Loop 1a (sim):** perfect autopilot holed every hole in 1 stroke (Old Mill/Starfall in 2): the cup
  was too forgiving (17 cm radius, captured at 2.7 m/s). Cup → 15 cm, capture ≤ 1.9 m/s, weaker cup
  pull. With human-like error (±2.5°, ±6 %, 6 seeds): par-2/3 holes average 1.2–2.3, Crystal Arms
  3.2, Old Mill 5.0 with 5 water drops → its pond cut to one column → 3.3. Every hole holed by every
  seed.
- **Loop 2 (3D + UI, first look):** fairway, cup surround, ponds and plank sides were invisible
  (triangle winding) → fixed. Course I read as "pool-table felt at midday" → warmer low sun,
  honey haze, yellow-green velvet turf, calmer meadow. Course II read as "daytime lavender"
  (the lake reflected a bright sky) → darker navy lake, moonlit silver-blue turf, violet
  crystals. Tall crystals stood in front of the tee camera → no tall props within 3.6 m of the
  tee. Pip hovered on the aim line → moved beside the ball toward the hole.
- **Loop 2 test:** headless test `ok:true` (camera swipe −0.48 rad, real drag-back putt moved
  the ball 3.7 m, autopilot holed hole 1 through pointer drags in 2 strokes, fail page, save
  shows hole 3 open). Playwright could not tap the swaying ribbon ("not stable") → the sway
  moved to an inner cloth layer.
- **Loop 3 (review of all 19 screens):** course book hid hole 9 (rows 36 px + footer) → 35 px
  rows, totals moved to the chapter line; settings ran off the page → two columns; the ball
  popped back onto the rim on the results page → stays in the cup; Pip was cropped on the
  results camera → hovers beside the cup; clover leaves were thrown off by the press animation
  (`transform-box` moved the rotation origin) → each leaf in its own rotated group; tutorial
  button stretched full width; faceted canopies → rounder storybook blobs. Roll camera pulled
  back so the ball stays in frame; the eye (survey) view fades the mill canopy.
- **Loop 4 (High quality):** bloom + glow blew crystals and runes out to white and god rays
  washed the intro → bloom threshold 0.8–0.9 / weight 0.16–0.28, glow 0.22–0.42, softer DOF,
  god rays removed (cost on phones, little gain). The intro still showed a pale screen after a
  course change: new shaders were compiling while the camera flew → the hole is built behind the
  title card and the flyover starts only when `executeWhenReady` fires (skip still works).
- **Loop 4 test:** headless `ok:true` again (now also pause → settings → Low → resume),
  CI *Build APKs* + *Test games* green on the first push (APK 6.6 MB).
- **Performance (measured headless, software GL):** ~49 active meshes per frame on every
  quality (scenery, rail posts and aim dots are thin instances; one merged mesh per surface
  type). Medium = CSS pixels, 1024 PCF shadows; Low = 1/1.4 resolution, no shadows, no post;
  High = ≤1.5× pixels, 2048 shadows, FXAA, bloom, soft DOF, glow. Starts on Medium and drops a
  level once if the first 5 s of aiming run under 28 FPS. Real-phone FPS not measured yet.

- **Movement audit (Dec 15):** no legs to animate (ball). Checked against `docs/MOVEMENT_RESEARCH.md`: fixed physics step (1/240 s, ball sinks in ponds), ball spin follows its velocity, scenery is placed off the playable surface (nothing solid to pass through). No change needed.
