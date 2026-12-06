# Master game transformation — Lava Escape (Rayyan's brief, Dec 6)

Art direction for this game in the 10-game set: **cinematic volcanic, semi-realistic** (see the repo's
`ART_DIRECTION.md`, row 1). Everything below is Rayyan's brief, kept as written.

---

You are now acting as a world-class AAA game director, senior Babylon.js developer, 3D environment artist, character artist, gameplay engineer, mobile game designer, and UI/UX specialist.

Your task is to completely transform my existing game, **Lava Escape**, into an exceptionally polished, visually beautiful, addictive, production-quality 3D mobile game.

## 1. The current problem

Study the current game (code + the gameplay video in `media/`) carefully. The current game is visually disappointing. It looks like a generic AI-generated low-poly game.

Problems include: ugly, repetitive environments; poor color combinations; flat and uninteresting lighting; basic-looking platforms; unconvincing lava; generic character design; weak animations; repetitive level designs; poor camera presentation; unprofessional user interface; cheap-looking menus and buttons; lack of visual identity; lack of atmosphere and environmental storytelling.

I DO NOT WANT MINOR IMPROVEMENTS. I WANT A COMPLETE VISUAL, GAMEPLAY, AND DESIGN OVERHAUL.

Do not simply add more objects, particles, colors, or effects. Every element must look intentional and professionally designed.

## 2. Visual direction

Use professionally designed stylized 3D games as your quality benchmark: Super Bear Adventure, Astro Bot, Fall Guys, Super Mario 3D World, Human: Fall Flat. These are quality and design references, NOT assets or designs to copy.

Develop a unique art direction for Lava Escape. The result should feel like a real game developed by a professional indie game studio.

Art direction requirements: beautiful, cohesive color palettes; carefully selected complementary colors; rich environmental details; professional materials and textures; proper lighting and shadows; atmospheric depth; beautiful backgrounds; environmental storytelling; carefully designed scenery; interesting architectural silhouettes; consistent visual language across every level.

Avoid the typical AI-generated aesthetic. NO: random floating decorations; excessive neon colors; unnecessary gradients; generic low-poly boxes; repetitive environment assets; randomly scattered rocks; oversized UI elements; cheap-looking particle spam; random decorative objects without purpose.

## 3. Completely redesign the environments

Create an entirely new environmental design.

**Lava:** must look like actual dangerous molten material: animated lava surfaces, procedural lava shaders where appropriate, realistic molten color variation, glowing cracks, heat distortion where performance permits, subtle smoke, floating embers, environmental lighting emitted from the lava, beautiful reflections and highlights, depth and movement.

**Platforms** must not look like plain green rectangular boxes. Custom platform geometry with interesting silhouettes, detailed surfaces, beveled edges, material variation, cracks and wear where appropriate, proper thickness, different shapes and sizes, visually meaningful decorations.

Each environment should feel like a real place: distant mountains, volcanic structures, caves, bridges, ruins, waterfalls of lava and other elements that support the world. Do not put everything everywhere. Maintain visual hierarchy.

## 4. Character redesign

Make the character memorable, expressive, attractive, and professionally modeled: better proportions, high-quality materials, distinctive silhouette, properly modeled details, expressive animations, natural movement, smooth running, jumping, landing, falling, death, victory and idle animations. The character should feel alive. Use proper skeletal animation if available; external models must be legally usable. Do not create a character from random primitive shapes and call it finished.

## 5. Gameplay overhaul

The game must be genuinely fun. Improve movement responsiveness, jump physics, acceleration and deceleration, air control, collision detection, platform landing, camera following, checkpoints, level progression, difficulty progression, rewards, death and respawn, victory conditions.

Meaningful mechanics (each properly implemented, not just visual): moving platforms, rotating obstacles, falling platforms, bounce platforms, timed platforms, moving hazards, collectibles, secret paths, hidden rewards, checkpoints, different jumping challenges. Create interesting level layouts instead of repeating the same platform arrangement with different colors.

## 6. Level design

Each level should have its own identity: distinct environments with different architecture, atmosphere, color palettes, obstacles and mechanics. Starting concepts: Ember Steps (volcanic ruins, introductory jumps), Drifting Isles (floating islands, moving platforms), Bounce Caldera (vertical, bounce), Spinner Gardens (rotating obstacles, precision), Molten Depths (underground lava caverns), Ashen Citadel (volcanic fortress finale). Expand them. Each level introduces something new. Include carefully designed difficulty curves, memorable landmarks, secret collectibles, alternative routes, rewarding shortcuts, unique level endings.

## 7. Camera and presentation

Smooth third-person follow, proper framing, intelligent positioning, smooth transitions, appropriate distance, subtle movement feedback, cinematic level introductions, proper camera behaviour during jumps, camera collision handling. The player is always visible and the next obstacle is understandable. No excessive camera shaking.

## 8. Complete UI/UX redesign

Redesign every screen: main menu, level selection, gameplay HUD, pause, settings, level completion, death screen, loading screen, game over. Consistent professional visual identity. Main menu: beautiful animated 3D background, professional typography, clean buttons, smooth transitions, clear hierarchy, proper spacing, consistent icons, subtle animations. HUD: minimal and unobtrusive; progress, coins/collectibles, health or lives, pause, level info. Mobile controls responsive, comfortable and polished. UI never covers important gameplay areas.

## 9. Audio and feedback

Background music, environment ambience, jump, landing, collectible, button, checkpoint, death, victory and hazard sounds. Satisfying visual and audio feedback for player actions. Do not overuse sounds or effects.

## 10. Babylon.js engine and technical quality

Keep Babylon.js. Inspect the architecture before modifying it. Clean scene management, efficient asset loading, reusable gameplay systems, proper physics/collision management, optimized materials, efficient lighting, appropriate shadow settings, particle optimization, proper disposal, clean animation management, responsive rendering, reliable mobile input. Target stable performance on mid-range Android devices (Rayyan reported lag on his phone with v2). Avoid unnecessary draw calls, excessive real-time lights, huge textures and expensive post-processing. Use LOD and instancing where appropriate.

## 11. Asset quality

Do not depend entirely on primitive geometry. Use proper models, textures, materials and animations wherever they materially improve quality. If suitable assets are unavailable: custom geometry, procedural materials, carefully designed textures, coherent props. Every asset belongs to the same art direction; never random assets from different games.

## 12. Execution rules

Actually transform the game (not a document). Phases: 1 Audit → 2 Art direction → 3 Implementation (environment, character, lighting/materials, UI, gameplay/camera, levels, audio/effects, optimisation) → 4 Testing (play through, mobile resolution, touch, jumping/collisions, falling/respawn, menus, console errors, performance) → 5 Final polish until cohesive, intentional and commercially presentable.

**Non-negotiable:** don't just change the palette, add particles, replace the background or redesign the menu; don't remove gameplay features without good reason; don't break functionality; no fake buttons or nonfunctional mechanics; no placeholder assets; no unfinished levels; never claim something works unless it does; don't ask for approval of each improvement; make strong design decisions independently.

**Final expectation:** opening the game should immediately feel like a completely different, professionally developed game — beautiful in screenshots, incredible to play, a recognisable identity, smooth on Android. Do not deliver an AI-generated-looking prototype. Build a polished game.
