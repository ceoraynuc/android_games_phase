# Lava Escape — art direction (v4, "Cinematic volcanic")

Row 1 of the repo's `ART_DIRECTION.md`. Semi-realistic, cinematic, warm-dark. Written before the v4
code (Dec 7). Everything in the game follows this page; if a screen or object does not fit it, it
does not ship.

## 1. Identity in one line
**An explorer climbs out of a waking volcano through the ruins of the temple that once worshipped it.**
Dark basalt and glassy obsidian, lit from below by the lava; ash in the air; the only bright things
are molten rock, fire and the hero's teal jacket. It should feel like a film still, not a toy.

What it must never look like again: v3's "Volcano Toybox" (mint islands, plum sky, Lilita One,
rounded pills), Ball Run's night city (cyan/red neon, chrome, broadcast plates) or Floor Is
Disappearing's TV studio (pink/yellow foam, bubbly type).

## 2. World — three places on one mountain
| Chapter | Place | Architecture & landmarks | Mood / light |
|---|---|---|---|
| 1 · Ember Shore (L1–10) | The basalt coast at the foot of Mount Ember, now a lava sea | Hexagonal basalt column stacks, cooled crust slabs, the fallen **Sea Gate** (two giant basalt pillars with a broken lintel), the smoking cone of Mount Ember on the horizon, the wrecked camp at the start of L1 | Low sun through ash haze, amber fog, long shadows |
| 2 · Ash Canyons (L11–20) | A deep chasm cut into the mountain | Towering canyon walls of columnar basalt, **lava falls** pouring from the walls, black glassy **obsidian bridges** and chains, hanging braziers | Almost no sky: a red under-light from the lava, smoke, the falls as light sources |
| 3 · Inferno Peak (L21–30) | The crater rim and the **Temple of the Ember Crown** | Ash-stone colonnades, broken stairs, carved guardian heads, braziers, the temple gate on the summit where the balloon waits | Erupting summit: glowing ash clouds, sulphur light, the hottest palette |

Hierarchy rule: one landmark per view, a mid-ground of architecture along the route, then fog. No
scattered rocks or floating decorations; every prop belongs to the coast, the canyon or the temple.

## 3. Palette
| Name | Hex | Use |
|---|---|---|
| Obsidian | `#14100F` | darkest values, UI ground, glass bridges |
| Basalt | `#3A3330` | platforms, canyon walls, UI panels |
| Molten | `#FF5A1F` | lava, danger, the primary action glow |
| Ember | `#FFB347` | fire, lit braziers, highlights, focus |
| Ash | `#B9B0A8` | fog, smoke, secondary text, weathered stone tops |
| Sulphur | `#E8D35C` | relics, vents, rune glow, the hero's scarf |
| Hero teal (accent, hero + heartstones only) | `#2B676C` | the one cool colour in the game, so the hero and the rare crystals read instantly against the lava |
| Bone (text) | `#EDE6DD` | primary text on dark |

## 4. Materials & platform language (each mechanic has its own material, so it reads at a glance)
| Mechanic | Object | Material |
|---|---|---|
| Solid ground | Basalt column stack (hexagonal columns of different heights, flat tops) | Basalt with ash-dusted, chipped top edges, vertical column seams, warm under-light |
| Crumbling | Cooled crust slab | Black crust with orange **glowing cracks** that flare when you step on it |
| Drifting / lift / sliding | Temple **rune stone** (carved ash-stone block that floats on old temple magic) | Carved stone with sulphur glyphs glowing underneath and a soft glow ring |
| Sinking | Pumice raft | Porous grey pumice; turns red-hot at the edges while sinking |
| Bounce | **Steam vent** in a sulphur-crusted rock | Yellow crust ring, steam puff and a launch burst |
| Spinner | Temple **sweeper**: a bronze beam on a carved pillar | Aged bronze with a hot leading edge (telegraph) |
| Pusher | Carved **ram block** sliding on a track | Ash stone with a carved face |
| Checkpoint | **Waystone** with a brazier | Unlit stone; bursts into fire when reached |
| Finish | **Beacon shrine** (coast cairn / canyon gate / temple altar) | Lit by Zain when he arrives |
| Coins | **Sun coins** | Bronze-gold disc, dark rim, carved sun; spins slowly |
| Gems (+5) | **Heartstones** | Teal crystal cluster (the only cool glow besides the hero) |
| Secret (1 per level) | **Ember idol** on a hidden side ledge | Small carved mask with a sulphur glow |

Lava: dark cooling crust plates drifting over molten rock, glowing cracks between them, slow
flow, hot spots that pulse, foam of embers near shores; light comes from it (warm under-light on
everything), heat shimmer above it on High.

## 5. Hero & cast
**Zain** — young explorer/volcano guide. Semi-realistic proportions (CC0 Quaternius Universal Base
Character, male), painted and re-shaped in `assets/hero/bake_outfit.py`: teal field jacket with
rolled sleeves and chest pockets, charcoal cargo trousers with ash dust, leather boots, fingerless
gloves; code-made sulphur **scarf**, canvas **backpack** with bedroll and brass lantern, brass
**goggles** on the forehead. Silhouette: scarf tail + backpack + goggles. **Noor** (female base): ash
parka over a rust shirt, hair in buns. **Bilal**: ochre canvas jacket, buzzed hair. Full skeletal
animation from the CC0 Quaternius Universal Animation Library: idle, walk, jog, sprint (playback
rate matched to speed, no foot sliding), jump start/air/land, roll on hard landings, hit, death,
cheer, dance, sulk, call, sit, talk.

## 6. Lighting & camera
- Key light: low sun through ash (warm, from behind-left) → long shadows; fill: lava under-light
  (hemispheric ground colour, strong orange); exponential ash fog per chapter; ACES tone mapping.
- Shadows: one small shadow map (1024 High, 512 Medium, none Low); **only dynamic objects cast**
  (hero, moving stones, sweepers); static ground gets baked-looking vertex AO.
- Camera: low cinematic chase (slightly below head height on runs, rises on jumps so the landing
  spot stays visible), smooth look-ahead, camera pushed in front of platforms it would clip,
  **intro flyover** from the finish beacon back to Zain at the start, small shake only on hard
  landings and hits.

## 7. UI language — carved stone and ember
- Fonts: **Cinzel** (display: titles, level names, numbers on buttons) + **Source Sans 3** (body,
  HUD numbers, hints). Not used by any other game.
- Shapes: **hexagons** from basalt columns (jump button, level nodes, pause), thin **bronze
  frames** (1 px `#8A6A43` with a lighter inner line), engraved dividers, and an **ember edge glow**
  on the one primary action. No pills, no chunky rounded buttons, no gradients except the ember glow.
- Rating: **three ember marks** (small carved diamonds that ignite) instead of stars.
- Motion: things *ignite* (glow fades in from the bottom edge like heat) and *settle* (a short
  drop of 6 px), never bounce.

### Wireframes (844×390)
```
MAIN MENU                                   LEVEL SELECT ("the climb")
+--------------------------------------+   +--------------------------------------+
|LAVA ESCAPE            [relic 3/30]   |   | < Back   Ember Shore | Ash | Peak    |
|engraved line                         |   |            10 9                       |
|                       (Zain + camp,  |   |        8 <>  <>   path of hex stones   |
| Continue the climb     live 3D,      |   |   5 <> 6 <> 7                          |
|  Level 4 · Ember Shore  ember-lit)   |   | 1<> 2<> 3<> 4<>   each: number, marks  |
| Chapters                             |   |                                        |
| Story                                |   | [selected level card: name, best,      |
| Settings          ◇◇◇ 41/90  ⊙ 820   |   |  marks, idol found? ......  Climb ]    |
+--------------------------------------+   +--------------------------------------+
HUD                                          RESULT (escaped)
+--------------------------------------+   +--------------------------------------+
|▲ heat gauge  Ember Steps   0:12  ⊙7 ⬡|   |                 ESCAPED  (stele, right)|
|█ (vertical:            ✦idol  ♦♦♦ [⏸]|   |  (Zain celebrates  ◇ ◇ ◇ ignite         |
|█  you vs lava)                        |   |   on the beacon)  Time 0:21 / par 0:26  |
|                                       |   |                   Coins 18 / 21  Idol ✓ |
| (joystick ring)            [⬡ sprint] |   |                   [Next level] Replay   |
|                            [⬢ JUMP ]  |   |                   Map                   |
+--------------------------------------+   +--------------------------------------+
```

## 8. Animation language
Weighty and grounded: the hero accelerates over ~0.2 s, plants his feet, leans into turns, lands
with a knee dip (roll after big drops). Platforms never wobble like jelly: crust slabs *crack*,
rune stones *drift*, pumice *sinks*. UI glows in and settles; no bouncy pops.

## 9. Sound identity
Low and physical: a sub-bass rumble bed, crackling and popping lava, wind through the canyon,
**tense hand percussion** (frame drum + low toms) that speeds up as the lava gets close, a dark
drone in D Phrygian, bronze *tink* for sun coins, a deep temple bell for idols and checkpoints
(braziers ignite with a whoomph), steam hiss for vents, gravel crunch footsteps.

## 10. Mechanics that are specific to this game
Rising lava pressure (story mode, 30 levels in 3 chapters), crumbling crust, rune stones (drift,
lift, slide), pumice rafts that sink, steam vents, temple sweepers and rams, waystone checkpoints,
**a secret side route with an ember idol on every level** (a hidden ledge off the main path),
heartstones, and a chapter-specific ending shrine.

## 11. How it differs from the games already built
| | Lava Escape (this) | Ball Run 3D | Floor Is Disappearing |
|---|---|---|---|
| Look | semi-realistic, dark warm, film still | realistic night city, neon reflections | bright toy game-show |
| Hero | human explorer, skeletal animation | chrome ball | bean contestants |
| UI | carved stone, bronze hairlines, hexagons, Cinzel + Source Sans 3 | race broadcast, skewed plates, Chakra Petch + Barlow Condensed | bubbly caption cards, Titan One + Baloo 2 |
| Rating | ember marks | (its own) | applause meter / podium |
| Sound | rumbles, drums, bells | synth bass, rain | crowd, boings |

## 12. Decisions made while building (Dec 8 review loop)
- **The one memorable UI element** is the primary slab button: a carved basalt slab with a lava crack
  along its lower edge that flares when pressed. Everything else in the UI stays quiet (dark basalt
  steles, 1 px bronze lines, sentence-case copy, no tracked caps labels, no "A · B" strings).
- Panels are dark basalt (`#2C2623` → `#161211`) with a faint stone grain; an early pass was light
  grey and read as felt, not stone.
- Basalt texture: grain, vesicles and broken horizontal cross-joints only. Vertical streaks made the
  columns read as wooden posts and were removed. Walkable tops are ash-dusted and lighter than the
  sides so the path reads at a glance; every stack gets a broken skirt of lower columns so no
  platform outline is a rectangle.
- Lava is crust-dominant (most of the surface is black, the light is in the cracks); a swirly
  domain-warped version read as water caustics.
- Chapter II's lava light falls off slower (the canyon is lit from below all the way up).
- Menu camera: a vista past Zain (right third, three-quarter view) towards the chapter landmark;
  results: Zain on the left third, seen from the side, the stele on the right.
- Performance is part of the look: no canvas MSAA, one FXAA pass on every tier, bloom only on High,
  Poisson shadows on Medium, only moving things cast shadows.
