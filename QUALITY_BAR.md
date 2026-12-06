# Quality bar (read before building or remaking any game)

Rayyan's verdict on the first Lava Escape 3D build (Dec 6): **"disgusting"**. It worked, but it looked
like a tech demo. Each game must look and feel like a polished top-chart mobile game. Working is not
enough. Every build and remake must meet everything below.

## What was wrong with the first build (do not repeat)
- Flat look: one flat orange noise texture for the lava, plain green boxes for platforms, very little depth.
- Bloom blown out: coins became shapeless yellow blobs. Glow must stay subtle and keep shapes readable.
- A crude box character with stiff animation.
- Platforms floated in empty space, with no sense of a world around them.
- Plain HUD pills. Nothing felt rewarding (no juice).

## Visual bar
- **Art direction first.** Pick a palette (5–6 colours) and a style (stylised toy-like / soft clay / bright
  cartoon) and write it at the top of the game's README. Everything follows it.
- **Lighting:** hemispheric + a warm directional key light with soft shadows (PCF/contact-hardening on
  High), a cool fill and rim light. Use an environment texture made in code (prefiltered gradient
  sky) so PBR materials have reflections. Use ACES tone mapping and keep exposure in check.
- **Materials:** PBR or toon with gradient ramps. Use bevelled or rounded meshes (not raw cubes):
  rounded-box geometry, chamfers, slight vertex-colour variation, ambient occlusion baked into vertex
  colours. Add an outline or rim shading on characters and pickups.
- **Character:** a proper rounded stylised character with head, torso, arms and legs plus a face (eyes, a
  smile). Animations: idle bob, run cycle with arm swing, squash on landing, stretch on jump, a
  celebration pose, a fall/sizzle pose.
- **World:** a skybox with gradient and clouds, background scenery layers (mountains, islands, rocks),
  distance fog that matches the palette, and animated details (lava with flow, distortion, glowing
  cracks and bubbles; water with waves; swaying grass).
- **Pickups:** readable silhouettes (a coin is a coin, with an edge and a symbol) that spin and bob, with a
  sparkle and a pop-up "+1".
- **Post-processing (High):** FXAA, light bloom (threshold high enough that only lava/emissive glows),
  vignette and slight colour grading. Low: no post, no shadows, but still pretty.
- **Assets:** CC0 / public-domain 3D models (e.g. Kenney, Quaternius, Poly Pizza CC0) are allowed if they can be
  downloaded from an allowed host (GitHub). Check each licence, bundle the files in the game (offline)
  and list them in the game's `CREDITS.md`. Otherwise build high-quality procedural models in code.
  Never use Roblox, Nintendo or other trademarked assets, names or logos.

## Feel ("juice") bar
- Camera: smooth follow with look-ahead, a small shake on landing hard, damage, explosions, and a
  short slow-mo or zoom on big moments (checkpoint, victory).
- Feedback for every action: particles, sound, a scale pop, haptics (Capacitor Haptics plugin) on
  jump/land/hit/collect.
- Coyote time (~0.1 s) and jump buffering (~0.1 s). Variable jump height. No unfair deaths.
- Satisfying UI: rounded bold game font (bundled), buttons that squish on press, animated
  transitions, star rating (1–3 stars) per level, a results screen with counters rolling up.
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
- APK built by CI, release link in README.
- README entry: what's in it, how to play, what was tested, known issues.
