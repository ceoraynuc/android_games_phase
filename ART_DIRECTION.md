# Art direction — 10 independent games (Rayyan, Dec 6)

> **FINAL RULE: share the technology, not the art direction.**
> All 10 games must feel like 10 different professionally developed games, not 10 levels of the same
> game. Rayyan's verdict on Games 1 and 2 (Dec 6): "both games look almost same… AI slop". They
> shared one UI kit (same chunky font, same purple panels, same icon row, same pill HUD, same
> stars + Home/Replay/NEXT result card). That must never happen again.

Read this file **before** building or remaking any game, together with `QUALITY_BAR.md` and the
game's spec in `GAMES_SPEC.md`. Load the **frontend-design** skill (Skill tool) before designing a
game's UI, and follow its process: write a design plan, check it against the other games, then build.

## 1. What may be shared, and what may not

| Shared (OK) | Never shared (each game makes its own) |
|---|---|
| Vite/Capacitor setup, CI workflows, save system, input handling, physics helpers, autopilot/sim tooling, asset-loading code, audio *engine* | Art style, palette, fonts, UI layout and components (menus, HUD, buttons, level select, results), icons, materials and textures, models and characters, environment pieces, skies, lighting setup, camera presentation, animation language, VFX, music and SFX identity, level layouts |

- Do not copy another game's `ui.js`, `styles.css`, `world.js`, `meshes.js`, `shaders.js` or
  `audio.js` music/SFX and restyle them. Write the visual layer from scratch for each game.
- A CC0 model or texture may be used by **one game only** (record it in that game's `CREDITS.md`).
- No two games may use the same display font, the same primary UI colour, the same button shape,
  the same result-screen structure or the same star/medal graphic.
- Stars are not compulsory as a graphic: each game expresses its 3-step rating in its own visual
  language (medals, lanterns, shells, stamps…), still meaning ★1/★2/★3.

## 2. The ten directions

These are binding starting points. A run may refine them, but must stay inside the row and keep
every game distinguishable from all others. Fonts: bundled OFL fonts (e.g. via `@fontsource`); if a
listed font isn't available pick another OFL font **not used by any other game** and update this file.
Quality references are for quality only — never copy their assets, characters, names or UI.

| # | Game | Look tier | Direction | World & architecture | Palette (5–6) | Lighting & camera | Hero / key objects | UI language & fonts | Sound identity | Quality references |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Lava Escape 3D** | Semi-realistic cinematic | **Cinematic volcanic** (see `games/01-lava-escape-3d/TRANSFORMATION_BRIEF.md`) | Basalt columns, obsidian bridges, collapsing ruins of an ancient volcano temple, lava falls, ash sky; platforms are carved stone and cooled lava crust, never green boxes | Obsidian `#14100F`, basalt `#3A3330`, molten `#FF5A1F`, ember `#FFB347`, ash `#B9B0A8`, sulphur `#E8D35C` | Lava as main light source (warm under-light), smoky volumetric-looking fog, low sun through ash; cinematic chase camera with intro flybys | Expressive stylised explorer (backpack, scarf) with full skeletal set; NOT the old robot | Carved-stone/ember UI, thin metal frames, glowing edge accents; **Cinzel** + **Source Sans 3** | Deep rumbles, crackling lava, tense percussion | Astro Bot polish, Super Bear Adventure, The Canyon (terrain/fog) |
| 2 | **Ball Run 3D** | Realistic | **Realistic futuristic cyberpunk** | Rain-soaked megacity at night: mag-lev test tracks between towers, wet asphalt and chrome, holo signs, cables, drones | Night `#07090F`, wet asphalt `#1C2230`, cyan holo `#29E1FF`, signal red `#FF2E4C`, sodium amber `#FFAA33`, chrome `#C9D3DE` | Reflective PBR (wet roads, chrome ball), rain particles, neon light pools, fog; low fast racing camera | Chrome/carbon ball skins with PBR; track hardware (rails, beacons) | Race-broadcast UI: timing tower, split deltas, start-light countdown, skewed plates; **Chakra Petch** + **Barlow Condensed** | Synth bass, rain ambience, electric whooshes | GTA V (night city), Stray (atmosphere) |
| 3 | **Floor Is Disappearing** | Roblox-inspired / party | **Toy-like cartoon game show** | A TV party-show arena: bouncy studio floor tiles, inflatable walls, audience stands, spotlights, confetti cannons | Studio pink `#FF6FB5`, show yellow `#FFD43B`, toy blue `#4C8DFF`, grass `#6BD36B`, cream `#FFF7E8` | Bright studio lights, soft shadows, plastic/rubber materials; wide show camera with replays | Squishy bean-like contestants with costumes (original designs) | Game-show graphics: big rounded bubbly type, host lower-thirds, elimination counter; **Titan One** + **Baloo 2** | Crowd cheers, boings, game-show stings | Fall Guys, Adopt Me! |
| 4 | **Mini Golf World** | Stylised console | **Stylised fantasy** | Enchanted courses: mushroom groves, fairy ruins, crystal ponds, windmill towers grown from trees | Moss `#3E7D4F`, fairy violet `#8E6BD8`, petal `#F7A6C8`, moonstone `#DDE8F2`, honey `#F2C14E` | Golden-hour magic light, god rays, fireflies, soft DOF on High; orbit/aim camera | Golf ball, club, little sprite caddie; animated flags and creatures | Storybook UI: parchment cards, ink lines, scorecard as a book; **Fraunces** + **Quicksand** | Harp/flute, birdsong, soft chimes | Astro Bot, Super Mario 3D World |
| 5 | **Tower Climber** | Stylised | **Stylised medieval fantasy** | A giant castle tower: stone stairs, wooden scaffolds, banners, rotating gears, battlements, sky above the clouds | Castle stone `#8A8F99`, royal blue `#2D4C9C`, banner red `#B8312F`, gold `#D9A441`, sky `#9FD3F5` | Bright daylight, wind, clouds below; vertical climbing camera | Small knight/squire with cape | Heraldic UI: shields, banners, wax seals; **Cinzel Decorative** + **Alegreya Sans** | Lute and drums, wind, clanks | Super Bear Adventure, Human: Fall Flat |
| 6 | **Treasure Island** | Roblox-inspired / stylised | **Tropical cartoon adventure** | Palm islands, turquoise shallows, shipwrecks, caves, rope bridges, weather that changes | Lagoon `#1FC8C8`, sand `#F3D9A4`, palm `#2E9E5B`, coral `#FF7A59`, deep sea `#0E4D73` | Water with waves/caustics, day–sunset weather; adventure camera | Young pirate explorer + parrot | Pirate-map UI: treasure map, compass, rope frames; **Pirata One** (titles) + **Fredoka** | Ukulele, waves, gulls | Fisch (water/weather), Adopt Me! |
| 7 | **Crazy Parking 3D** | Realistic | **Realistic modern urban** | City blocks, multi-storey car parks, painted bays, traffic cones, street furniture | Asphalt `#2B2D31`, line white `#F4F4F0`, taxi yellow `#F5C518`, brick `#9C4A3A`, glass `#7FA7C9` | Realistic daylight/dusk, PBR cars with reflections; top/chase camera options | Realistic PBR cars (CC0 if licence allows) | Clean automotive/wayfinding UI like road signs and dashboards; **Archivo Black** + **Archivo** | Engines, tyres, city ambience | GTA V (urban, vehicles) |
| 8 | **Zombie Survival Arena** | Realistic | **Realistic survival** | Night forest clearing and abandoned camp: dense trees, fog, campfire, barricades | Pine `#1E2B22`, moonlight `#9DB4C8`, fire `#FF8A3D`, mud `#4A3B2E`, blood-dark `#5E1B1B` | Moonlight + flickering fire light, heavy fog, flashlight; over-shoulder camera | Survivor with flashlight; shambling (non-gory, teen-friendly) zombies | Field-notes UI: torn paper, tape, handwriting; **Special Elite** + **Barlow** | Wind, crickets, heartbeats, distant groans | The Forest, 99 Nights in the Forest, Frontlines (materials) |
| 9 | **Object Hunter** | Realistic dark | **Dark realistic underground** | Abandoned mine tunnels, catacomb halls, flooded chambers; environmental storytelling | Lantern `#FFB85C`, damp stone `#4B4E52`, rust `#8C4B2F`, moss `#3D5A3A`, void `#0A0A0C` | One moving lantern/torch light, deep shadows, dust motes; first/third-person close camera | Explorer's hands/lantern; hidden objects with clear silhouettes | Minimal diegetic UI: etched brass, journal checklist; **IM Fell English** + **Crimson Pro** | Drips, echoes, creaks, low drones | DOORS (atmosphere), Stray |
| 10 | **Mini Supermarket Tycoon** | Stylised surreal | **Surreal dream world** | A dream supermarket floating in pastel clouds: impossible shelves, giant fruit, staircases to nowhere, soft gradients | Dream lilac `#C7B8FF`, peach `#FFC7A8`, mint `#B8F2D8`, sky `#A8D8FF`, cocoa `#4A3B4F` | Soft diffuse light, gentle bloom, slow floating camera; tycoon top-down/isometric | Sleepy shopkeeper and dreamy customers (original) | Soft rounded receipts/price-tag UI; **Syne** + **DM Sans** | Lo-fi dream music, register dings | Astro Bot (creativity), surreal art |

The mix (Rayyan's request): Roblox-inspired (3, 6), stylised console (4, 5, 10), semi-realistic (1),
realistic PC-style adapted for Android (2, 7, 8, 9).

## 3. Each game's own design doc
Before coding, each game writes `games/<folder>/ART_DIRECTION.md` with its 10 decisions (visual
identity, world, palette, architecture, characters/objects, lighting, UI + typography, animation
language, sound identity, unique mechanics), wireframes of its menu/HUD/result screens, and a note on
how it differs from every game already built.

## 4. Diversity test (required before marking any game ✅, and for the whole set on Dec 15)
1. Build a contact sheet (`docs/diversity/contact-sheet.jpg`): one row per built game with menu,
   two gameplay shots, HUD close-up and result screen, all at 844×390.
2. Look at it and answer honestly: Can I tell which game this is without the title? Different
   world? Different characters/objects? Different UI and menus? Different atmosphere? Would they
   look like separate products on the store?
3. If any two games look like recolours of each other, redesign the newer one (or the weaker one).
4. Record the answers in `docs/diversity/REVIEW.md` with the date.

## 5. Rendering by direction (mobile budget)
Choose techniques per game, never "everything everywhere": realistic games use PBR with code-made
or CC0 environment textures, shadows and selective reflections; stylised games may use toon ramps
or soft PBR; post-processing only where it serves the look. Every game still needs a Low setting
that hits 60 FPS on a mid-range phone (Rayyan reported lag on v2 of Game 1: start phones on a
Medium/auto quality, never at 2× resolution).
