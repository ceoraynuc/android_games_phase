# Tower Climber — plan and loop log

Work method: plan → execute → test → re-plan (see `QUALITY_BAR.md`). Art direction:
[`ART_DIRECTION.md`](ART_DIRECTION.md) ("The Skyward Keep").

## Design review (frontend-design process, before coding)
- First idea for the menu: a stone panel with a list. Too close to Game 1 (carved stele), so it
  became a **hanging swallowtail banner** of royal-blue cloth on a gilded pole; Play is a **red wax
  seal** pressed on its tail.
- First idea for level select: a grid of 10 numbered tiles (Games 1–2 used card grids). The subject
  is a tower, so it became an **elevation drawing of the tower** with one shield per floor; the
  picked floor's details hang on a banner beside it.
- Rating: stars/marks/bars/clovers are taken → **wax seals**.
- Jump button: hexagons (Games 1–2) and a round sticker (Game 3) are taken → **heater shield**.
  Joystick → **iron buckler ring** with rivets.
- Result screen: a centred card / a scorecard page are taken → a **banner unfurls from the top
  right** over the live 3D squire celebrating; seals stamp in one by one.
- Avoided defaults: cream paper (Game 4 + generic), dark UI (Games 1–2), all-caps labels, pills.

## Loop 1 plan
Goal: a complete, playable game to `QUALITY_BAR.md` in its own direction.

| Step | What | Test |
|---|---|---|
| 1 | Pure sim (`src/sim/`): tower-space physics (arc length × height × radial), 10 hand-made floors, ledges, bridges, ladders, rotating beams, crumbling slabs, moving lifts/shuttles, wind, coins, checkpoints, gate/cup; autopilot | `npm run sim` clears all 10 floors |
| 2 | 3D world: masonry tower, curved slabs, wood/iron/bronze material library, banners, sky, valley, clouds, birds | 844×390 screenshots |
| 3 | Wren the squire: blocky rig, cape, full animation set; 5 tabards | close-ups |
| 4 | Tower camera, juice (shake, slow-mo, particles, haptics) | stills/video |
| 5 | UI: splash, banner menu, keep elevation, wardrobe, settings, tutorial, HUD, pause, result, fail | 844×390 |
| 6 | Audio: lute/drum music, wind, SFX | no console errors |
| 7 | Headless CI test (level 1 by real touch + autopilot through the on-screen controls), APK | CI green |

Risks: software rendering in CI is slow (step the game clock); curved slabs in a box physics
(solved by doing physics in unwrapped tower space and bending only the meshes).

## Loop log
