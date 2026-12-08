# Credits — Lava Escape 3D

## 3D characters and animation
| File | Asset | Author | Licence | Source |
|---|---|---|---|---|
| `assets/models/zain.glb`, `noor.glb`, `bilal.glb` | "Universal Base Characters" (male + female bodies, hair) re-painted and re-shaped into the three explorers by `assets/hero/bake_outfit.py` + `build_hero.mjs` | [Quaternius](https://quaternius.com) | **CC0 1.0** (public domain) | quaternius.com / itch.io "Universal Base Characters" |
| clips inside `zain.glb` (idle, walk, jog, sprint, jump start/air/land, roll, hit, death, cheer, dance, call, sit, talk…) | "Universal Animation Library" 1 + 2 | [Quaternius](https://quaternius.com) | **CC0 1.0** | quaternius.com / itch.io "Universal Animation Library" |

These models are used by **this game only** (see the repo's `ART_DIRECTION.md`, rule "a CC0 model may be
used by one game only"). The backpack, bedroll, lantern, goggles, scarf and bags are made in code
(`src/rig.js`).

Everything in the world (basalt columns, crust, rune stones, pumice, vents, sweepers, rams, waystones,
shrines, temple ruins, volcano, lava, sky, coins, heartstones, idols, particles) is generated
procedurally in code for this game (`src/meshes.js`, `src/world.js`, `src/textures.js`, `src/shaders.js`).

## Fonts (bundled offline through npm)
| Font | Author | Licence |
|---|---|---|
| Cinzel (`@fontsource/cinzel`) | Natanael Gama | SIL Open Font License 1.1 |
| Source Sans 3 (`@fontsource/source-sans-3`) | Paul D. Hunt / Adobe | SIL Open Font License 1.1 |

## Audio
All music and sound effects are synthesized live in code with the Web Audio API (no samples).

## Code libraries
Babylon.js (Apache-2.0), Capacitor (MIT), Vite (MIT).
