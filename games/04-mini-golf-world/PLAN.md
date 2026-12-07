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
