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
| Loop | What changed | Test result |
|---|---|---|
| 1 | Pure sim (tower space, 10 floors, ladders, beams, crumble, lifts, shuttles, wind), bent-slab world, Wren, heraldic UI, audio, CI test | `npm run sim` 10/10 after fixes (wind gusts now share one rhythm per floor; beam shove softened, beam slabs widened; no crumbling slab right before a moving one). Headless test ok:true. Screens reviewed: ground read beige, menu banner overflowed, camera far, intro flew through the tower. |
| 2 | Ground normals + sun 2.1 → 1.55 (flat surfaces were blowing out to beige), cool fill light for the shaded half of the tower, themed ledge stone (granite / sandstone / marble) with a coping lip (gilt on floors 9–10), cylindrical intro swoop, closer play camera, menu + wardrobe framing, plume merge fix, ivy removed (looked like caterpillars), blob shadow on every tier and the shadow map only on High, static floor meshes merged per material, squire parts baked into vertex colours | Draw calls on floor 8 (Medium, incl. post): 150–175 → 72–93 (measured floors 6 and 8). CI: APK built; headless test timed out on a live-render screenshot on the runner, so the test now stays on the stepped clock and screenshots are logged, not fatal. |
| 3 | Proof stills (844×390 @2x, High), 57 s gameplay video, diversity row 5; CI screenshots made non-fatal | CI: Build APKs and Test games both green. Contact sheet: Game 5 recognisable without its title (see docs/diversity/REVIEW.md). |

## Performance (Medium is the default via Auto)
- Medium: CSS-pixel resolution (never 2×), FXAA + tone mapping + vignette, no shadow map (blob shadow), 72–93 draw calls per frame on a busy floor (measured).
- Low: 1/1.35 resolution, no post, fewer trees/clouds. High: up to 1.5× resolution, 1024–2048 shadow map, light bloom (threshold 0.86) on gold.
- Auto drops a tier by itself when the measured FPS stays under 32 for 3 s.
- Swiftshader (software, CI) frame time on Medium: 2–8 ms per frame in the instrumented runs (floors 6 and 8).

## Next (if there is time / Dec 15 audit)
- Wren is small on screen; try a slightly closer camera with more look-ahead.
- The gate interior is a flat warm void; a portcullis or torch-lit room would read better.
- Real-phone FPS check (not possible from the cloud).
- **Loop movement (Dec 15):** Movement (Dec 15): Wren's single 'run' cycle (full stride and lean even at a slow tilt, so a walk looked like a run) replaced by the shared gait solver (`src/world/gait.js`): real walk below ~1.6 m/s, run above with hysteresis, stride locked to ground speed, arms opposite, lean/bank; hips widened to ±0.135 m so boots never touch; stick tiers; swept sub-steps (≤0.2 m) against tunnelling. Test: `npm run sim`: 10/10 floors. Movement lab before/after reviewed (side-on camera from the travel direction); wall-bump stops at the tower wall. Clips in `media/movement/`.
