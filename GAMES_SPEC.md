# Android Games Phase — Game Specifications

This file holds the full spec for all 10 games. Each nightly build reads it and builds the next game in **Build order** below.

> **Read [QUALITY_BAR.md](QUALITY_BAR.md) first. Every game must meet it.** Build the next game whose README status is ⏳ (games may be built ahead of their planned date). If all 10 are ✅, spend the run raising the weakest game to the quality bar.

## Common requirements for all 10 games

| Component   | Requirement                            |
| ----------- | -------------------------------------- |
| Engine      | Babylon.js                             |
| Language    | JavaScript (ES modules)                |
| Platform    | Android                                |
| Packaging   | Capacitor                              |
| Rendering   | WebGL                                  |
| Orientation | Landscape                              |
| Graphics    | Polished stylised 3D that meets [QUALITY_BAR.md](QUALITY_BAR.md) (original designs; no Roblox or other trademarked assets, names or logos) |
| Models      | High-quality procedural models or bundled CC0 models (credited in CREDITS.md) |
| Physics     | Babylon.js physics or custom collision |
| Controls    | Touchscreen controls                   |
| Saving      | LocalStorage                           |
| Audio       | Sound effects and background music     |
| Internet    | Not required (everything bundled offline, no CDN at runtime) |
| Multiplayer | Not required                           |
| UI          | Mobile-first, meets the Menu and UI bar in QUALITY_BAR.md |

## Android APK development requirements (apply to every game)

Build each game as a complete Android mobile game, not merely a desktop browser game.

**Technology:** Babylon.js for 3D rendering · JavaScript ES modules · HTML5 and CSS3 · Capacitor for Android packaging · WebGL · no backend or external server.

**Mobile requirements**
1. Landscape orientation.
2. Fullscreen gameplay.
3. Touchscreen virtual joystick.
4. Large, accessible action buttons.
5. Camera rotation through touch gestures.
6. Responsive UI for different Android screen sizes.
7. Android back-button handling.
8. Pause automatically when the app loses focus.
9. Resume functionality.
10. No keyboard or mouse required for gameplay.

**Graphics:** Roblox-inspired blocky 3D art style · colorful low-poly environments · procedural 3D characters and objects · proper lighting and shadows · smooth character animations · attractive menus and transitions · particle effects and visual feedback.

> **See [ART_DIRECTION.md](ART_DIRECTION.md): every game has an independent art direction, UI and sound; share the technology, not the look.** **Applies to all 10 games (Rayyan, Dec 6):** where any game's spec below says "blocky", "Roblox-inspired" or "low-poly", read it as a *stylised toy look built to [QUALITY_BAR.md](QUALITY_BAR.md)*: rounded, bevelled, well-lit models with proper characters and animation, never raw cubes. Every game also gets the full Menu and UI bar (fonts, palette, placement, animated panels) and the juice bar. Lava Escape 3D v1 and the reference frames in `docs/reference/` show the minimum, not the target.

**Performance:** target 60 FPS on capable Android devices · lower graphics setting for weaker devices · optimized shadows and lighting · reuse meshes and materials · avoid unnecessary draw calls · dispose unused resources · reasonable memory use.

**Project structure (per game, adjustable):**
`src/main.js`, `src/game.js`, `src/player.js`, `src/world.js`, `src/controls.js`, `src/ui.js`, `src/audio.js`, `src/save.js`, `assets/`, `index.html`, `styles.css`

**APK delivery:** configure Capacitor · create the Android project · proper application ID · app name · launcher icon and splash screen · Android build instructions · build a debug APK if Android SDK and Gradle are available · give the exact APK output location · **never claim the APK was built unless the build actually succeeded.**

**Quality:** all buttons work · all gameplay mechanics work · no placeholder menus · no fake functionality · no missing assets · no console errors · no broken touch controls · complete start-to-finish playable game · tested before delivery. Prioritize a polished, complete, optimized mobile experience over unnecessary complexity.

**Android pipeline:** 1) build the game → 2) optimize for Android (touch, landscape, scaling, performance, back button) → 3) configure Capacitor → 4) test (browser; touch input, collision, audio, menus, performance) → 5) build the APK (Gradle).

---

## Build order

| # | Night | Game | Folder |
|---|-------|------|--------|
| 1 | Dec 6 | Lava Escape 3D | `games/01-lava-escape-3d/` |
| 2 | Dec 7 | Ball Run 3D | `games/02-ball-run-3d/` |
| 3 | Dec 8 | Floor Is Disappearing | `games/03-floor-is-disappearing/` |
| 4 | Dec 9 | Mini Golf World | `games/04-mini-golf-world/` |
| 5 | Dec 10 | Tower Climber | `games/05-tower-climber/` |
| 6 | Dec 11 | Treasure Island | `games/06-treasure-island/` |
| 7 | Dec 12 | Crazy Parking 3D | `games/07-crazy-parking-3d/` |
| 8 | Dec 13 | Zombie Survival Arena | `games/08-zombie-survival-arena/` |
| 9 | Dec 14 | Object Hunter | `games/09-object-hunter/` |
| 10 | Dec 15 | Mini Supermarket Tycoon | `games/10-mini-supermarket-tycoon/` |

---

## 1. Lava Escape 3D (Medium)

**Concept:** Escape a rising lava flood by jumping across floating platforms, avoiding traps and reaching the final island.

**Gameplay:** third-person blocky character · jump between floating platforms · lava continuously rises · platforms collapse after stepping on them · moving obstacles and spinning bars · checkpoints throughout the map · coins and gems to collect · reach the finish platform to complete the level.

**Mobile controls:** left virtual joystick for movement · jump button on the right · sprint button · camera rotation using right-side swipe · pause button.

**Graphics and animations:** Roblox-inspired blocky character · colorful floating islands · animated lava with glowing orange materials · clouds and mountains in the background · running, jumping and falling animations · particle effects when collecting coins · glowing checkpoints.

**UI and features:** main menu · level selection · countdown before each run · timer and coin counter · progress indicator · pause and resume · victory and failure screens · 10 increasingly difficult levels · save unlocked levels and best times.

**Audio:** jump · coin collection · lava bubbling · falling · victory music.

## 2. Ball Run 3D (Easy–Medium)

**Concept:** Control a ball through challenging floating tracks and reach the finish line without falling.

**Gameplay:** roll in four directions · jump over gaps · narrow bridges · spinning obstacles · speed boosters · collect gems · checkpoints · complete each level within a time limit.

**Mobile controls:** virtual joystick · jump button · camera follow · optional tilt steering.

**Graphics:** shiny 3D balls · neon floating tracks · colorful ramps · moving obstacles · dynamic shadows · speed trails · glowing gems.

**UI and features:** 15 levels · ball selection · unlockable ball skins · gem counter · timer · three-star rating · level selection · best-time records.

**Audio:** rolling · jump · gem collection · booster activation · falling.

## 3. Floor Is Disappearing (Easy–Medium)

**Concept:** Survive on a floating grid while tiles randomly disappear. Be the last character standing.

**Gameplay:** player spawns in a large tile arena · tiles flash before disappearing · falling tiles create holes · arena gradually becomes smaller · NPC opponents try to survive and avoid dangerous tiles · player wins by surviving until all NPCs are eliminated · new rounds become more challenging.

**Mobile controls:** virtual joystick · jump button · camera swipe · pause button.

**Graphics:** bright square and hexagonal tiles · floating arena · colorful blocky NPCs · disappearing tile animations · glowing warning effects · dynamic sky and clouds.

**UI and features:** NPCs-remaining counter · survival timer · round counter · difficulty progression · three arena designs · victory and defeat screens · coins for completing rounds · character skins.

**Audio:** tile warning · tile collapse · jump · round start · victory.

## 4. Mini Golf World (Easy–Medium)

**Concept:** Play through creative miniature golf courses with ramps, tunnels, water hazards and moving obstacles.

**Gameplay:** aim the ball · adjust shot power · release to hit · ball rolls using physics · ramps and tunnels · water hazards · get the ball in the hole · count strokes · complete all courses.

**Mobile controls:** touch and drag to aim · power meter · release to shoot · camera rotation · zoom control · pause.

**Graphics:** bright green courses · colorful obstacles · windmills · water hazards · bridges and ramps · animated flags · smooth ball shadows.

**UI and features:** nine holes · stroke counter · par score · scorecard · three-star rating · course selection · restart hole · final tournament results.

**Audio:** ball hit · rolling ball · water splash · hole completion · background music.

## 5. Tower Climber (Medium)

**Concept:** Climb a huge vertical tower filled with difficult jumping challenges.

**Gameplay:** jump between platforms · climb ladders · cross rotating beams · avoid disappearing platforms · narrow bridges · checkpoints · falling sends the player back · reach the golden trophy at the top.

**Mobile controls:** virtual joystick · jump · sprint · camera swipe · pause.

**Graphics:** tall colorful tower · different theme for each floor · floating clouds · neon obstacles · animated rotating beams · blocky character animations · golden trophy.

**UI and features:** 10 floors · floor progress indicator · checkpoint system · timer · coin collection · best completion time · unlockable character skins.

**Audio:** jump · landing · checkpoint activation · falling · victory music.

## 6. Treasure Island (Medium)

**Concept:** Explore a tropical island, solve puzzles and uncover hidden treasure.

**Gameplay:** small open-world island · collect keys and coins · open treasure chests · find secret caves · pressure-plate puzzles · unlock restricted areas · simple quests · discover the final treasure.

**Mobile controls:** virtual joystick · jump · interact · inventory · camera swipe.

**Graphics:** tropical island · palm trees · sandy beaches · animated ocean · wooden bridges · caves and ruins · pirate decorations · glowing treasure chests.

**UI and features:** quest tracker · inventory · coin counter · map · three puzzle areas · collectible keys · progress saving · final treasure reward.

**Audio:** ocean waves · birds · footsteps · chest opening · puzzle completion.

## 7. Crazy Parking 3D (Medium)

**Concept:** Complete challenging parking missions using small cartoon vehicles.

**Gameplay:** drive different vehicles · accelerate and brake · reverse · steer around corners · park inside marked areas · avoid cones and obstacles · avoid collisions · timed challenges · unlock new cars.

**Mobile controls:** steering wheel or left/right buttons · accelerator · brake · reverse · camera switching · pause.

**Graphics:** low-poly cars · colorful parking lots · road markings · traffic cones · buildings and trees · smooth steering animations · vehicle shadows and brake lights.

**UI and features:** speedometer · timer · parking accuracy indicator · collision counter · 10 missions · three-star scoring · car selection menu · best-score saving.

**Audio:** engine · braking · collisions · reverse warning · mission completion.

## 8. Zombie Survival Arena (Medium–High)

**Concept:** Survive endless zombie waves inside a small abandoned city.

**Gameplay:** third-person movement · aim and shoot zombies · zombies chase the player · zombies spawn in waves · limited ammunition · reload · coins from defeated zombies · buy ammo and health upgrades · increasingly difficult waves.

**Mobile controls:** left joystick for movement · right-side aim area · fire button · reload button · weapon switch button · jump button.

**Graphics:** blocky cartoon zombies · small abandoned city · low-poly buildings · weapons with simple animations · muzzle flashes · particle effects · zombie movement and attack animations · **no graphic gore**.

**UI and features:** health bar · ammo counter · wave counter · kill counter · weapon selection · upgrade shop · game-over screen · high-score saving.

**Audio:** shooting · reloading · zombie sounds · footsteps · wave announcement · background suspense music.

## 9. Object Hunter (Easy–Medium)

**Concept:** Explore a house and find hidden objects before NPC seekers catch you.

**Gameplay:** explore rooms · search for hidden objects · collect required items · NPC seekers patrol the house · NPCs chase the player when they detect them · hide behind furniture · hiding spots · finish the collection before time runs out.

**Mobile controls:** virtual joystick · interact button · hide button · camera swipe · pause.

**Graphics:** colorful blocky house · low-poly furniture · different rooms · hidden collectibles · cartoon seeker NPCs · animated doors · detection indicators.

**UI and features:** object collection list · timer · detection meter · three maps · difficulty settings · level progression · victory and defeat screens.

**Audio:** footsteps · doors · detection warning · collection · background music.

## 10. Mini Supermarket Tycoon (Medium)

**Concept:** Start with a small grocery store and expand it into a successful supermarket.

**Gameplay:** walk around the supermarket · purchase products · stock empty shelves · NPC customers enter, pick products and go to checkout · earn money · buy more shelves · unlock new departments · upgrade store appearance.

**Mobile controls:** virtual joystick · interaction button · shopping and inventory buttons · camera swipe · shop menu.

**Graphics:** colorful supermarket interior · low-poly shelves and products · blocky NPC customers · checkout counters · baskets and carts · restocking animations · bright lighting and shadows.

**UI and features:** starting balance $500 · cash display · inventory screen · product purchasing menu · customer satisfaction meter · store upgrade system · daily earnings · save progress · unlockable store expansions.

**Audio:** cash register · customer footsteps · shopping sounds · restocking sounds · background supermarket music.
