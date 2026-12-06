# Quality bar (read before building or remaking any game)

> **Read [ART_DIRECTION.md](ART_DIRECTION.md) first.** Every game has its own art direction, UI,
> fonts, characters, materials, lighting and sound. Share the technology, not the art direction.
> This file is the *quality* bar; it never prescribes a shared look.

Rayyan's verdict on the first Lava Escape 3D build (Dec 6): **"disgusting"**. It worked, but it looked
like a tech demo. Each game must look and feel like a polished top-chart mobile game. Working is not
enough. Every build and remake must meet everything below.

## Work method (Rayyan, Dec 6): plan → execute → test → re-plan → repeat
Every run works in loops, not one long attempt:
1. **Plan:** write a short plan in the game's `PLAN.md` before coding. Include the goal for this loop, the art direction, the screens and features, the risks, and how you will test each item.
2. **Execute:** build only what the plan says.
3. **Test:** build, run the headless test and CI, take screenshots and the video, and look at them next to `docs/reference/` and this quality bar. Note every bug or ugly spot.
4. **Re-plan:** add the issues to `PLAN.md` as the next loop's plan (biggest first), then execute and test again.
5. Repeat until the tests pass and the screenshots clearly meet this bar, or time runs out. Keep a short loop log in `PLAN.md` (loop number, what changed, test result) and summarise it in the README build log.

## What was wrong with the first build (do not repeat)
- Flat look: one flat orange noise texture for the lava, plain green boxes for platforms, very little depth.
- Bloom blown out: coins became shapeless yellow blobs. Glow must stay subtle and keep shapes readable.
- A crude box character with stiff animation.
- Platforms floated in empty space, with no sense of a world around them.
- Plain HUD pills. Nothing felt rewarding (no juice).

## Visual bar
- **Art direction first.** Use the game's row in `ART_DIRECTION.md` and write the game's own
  `ART_DIRECTION.md` (palette, style, world, lighting, UI, sound) before coding. Everything follows it.
- **Lighting:** designed for the game's direction (e.g. lava under-light and ash fog; wet neon
  reflections; bright studio lights; a single lantern in the dark). Proper shadows, an environment
  texture where PBR needs reflections, tone mapping and controlled exposure. Never copy another
  game's light rig.
- **Materials:** PBR for realistic games (real textures, roughness/normal detail), toon/soft PBR for
  stylised ones. No raw cubes: bevels, wear, variation, real silhouettes. Each game has its own
  material library.
- **Character / key objects:** professionally proportioned, original, with a full animation set fitting
  the game (idle, locomotion matched to speed with no foot sliding or jitter, jump/land, hit/fail,
  celebrate). A CC0 model may be used by one game only.
- **World:** a real place with architecture, landmarks, background layers, atmosphere/fog and animated
  details that fit the direction. No random floating decorations or scattered filler.
- **Pickups:** readable silhouettes (a coin is a coin, with an edge and a symbol) that spin and bob, with a
  sparkle and a pop-up "+1".
- **Post-processing (High):** FXAA, light bloom (threshold high enough that only lava/emissive glows),
  vignette and slight colour grading. Low: no post, no shadows, but still pretty.
- **Assets:** CC0 / public-domain 3D models (e.g. Kenney, Quaternius, Poly Pizza CC0) are allowed if they can be
  downloaded from an allowed host (GitHub). Check each licence, bundle the files in the game (offline)
  and list them in the game's `CREDITS.md`. Otherwise build high-quality procedural models in code.
  Never use Roblox, Nintendo or other trademarked assets, names or logos.

## Menu and UI bar (each game designs its own)
Rayyan (Dec 6): "menu font is not good, colour choices are not good, placement is not good", and later
"both games look almost same". The reference frames in `docs/reference/` are a 2/10 minimum, not a
template.
- **Own UI language per game:** its own fonts (bundled OFL, never used by another game), palette,
  button shapes, icon style, panel style, HUD layout, level-select concept, result screen and motion
  language, all following the game's art direction (e.g. race-broadcast timing tower, storybook
  scorecard, field-notes paper, game-show graphics). Use the frontend-design skill's process.
- **Principles every game meets:** clear hierarchy, one obvious primary action, text contrast ≥ 4.5:1,
  56 px minimum touch targets, 16 px margins, safe areas respected, nothing overlapping, the 3D
  scene visible behind the menu, no oversized UI, no gradient/neon spam, no generic pill-everything.
- **Required screens:** splash/loading, main menu, level select, settings (quality Low/Medium/High,
  audio, vibration, control size/opacity), pause, results (win and lose with the game's 3-step
  rating, best time/score), and a first-play tutorial.
- **Check:** screenshots at 844×390 and 1280×576, then the diversity contact sheet against all other
  games (see `ART_DIRECTION.md` §4). If it resembles another game's UI, redesign it.

## Feel ("juice") bar
- Camera: smooth follow with look-ahead, a small shake on landing hard, damage, explosions, and a
  short slow-mo or zoom on big moments (checkpoint, victory).
- Feedback for every action: particles, sound, a scale pop, haptics (Capacitor Haptics plugin) on
  jump/land/hit/collect.
- Coyote time (~0.1 s) and jump buffering (~0.1 s). Variable jump height. No unfair deaths.
- Satisfying UI feedback in the game's own motion language, a 3-step rating per level and a
  results screen that celebrates (in the game's own style).
- Hand-designed level progression with a clear difficulty curve and a new mechanic every 1–2 levels.
  Level 1 must be fun within 5 seconds.
- Audio: layered SFX with slight pitch variation, music that changes intensity with danger.

## Mobile bar
- 60 FPS target on a mid-range phone on Low, 30+ on High. Use instancing/thin instances, merged
  static meshes, frozen world matrices and materials, and a hardware-scaling option.
- Controls are big, thumb-friendly and adjustable (size/opacity in settings).
- Landscape, fullscreen, safe-area aware (notches), back button, pause on background.

## Proof (required before marking a game ✅)
- Screenshots at 844×390 of the menu, gameplay (3+), victory and fail screens, plus a 30–60 s gameplay video in the
  game's `media/`. Look at your own screenshots honestly. If they don't look like a store-page
  screenshot of a good mobile game, keep improving before you finish.
- `ART_DIRECTION.md` diversity test passed: the contact sheet shows this game is recognisable without
  its title and is not a recolour of any other game.
- Performance: starts on a quality level that runs smoothly on a mid-range phone (no 2× resolution
  by default); measured draw calls/frame time noted in PLAN.md.
- APK built by CI, release link in README.
- README entry: what's in it, how to play, what was tested, known issues.
