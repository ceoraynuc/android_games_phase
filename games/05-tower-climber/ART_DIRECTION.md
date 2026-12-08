# Tower Climber — art direction ("The Skyward Keep")

Look tier: **stylised** · Direction (ART_DIRECTION.md row 5): **stylised medieval fantasy**.
One line: *a small squire climbs the outside of a giant castle tower in bright daylight, ten floors
up through the clouds, to lift the Sun Cup at the top.*

## 1. Visual identity
Bright, airy, heraldic. Clean daylight, blue sky, white clouds **below** you, warm grey stone,
royal-blue and red cloth snapping in the wind, gold trim. The look is a stylised console
platformer: chunky readable shapes, slightly oversized props (big banners, fat iron bolts, thick
oak planks), soft shading with crisp sun shadows. The single memorable thing is **height**: the
camera always looks across the tower with the drop and the clouds visible, so every screenshot
reads "high up". No dark scenes, no neon, no glow spam (this is the opposite of Games 1 and 2).

## 2. World & setting
The Skyward Keep: one round tower, 10 floors tall, that rises from a green valley up through a
cloud sea into open sky. You climb on the **outside**: ledges, scaffolds, bridges and machinery
that spiral around the tower wall. Each floor is one lap of the tower with its own theme:

| Floor | Name | Theme / material | New mechanic |
|---|---|---|---|
| 1 | The Gate Steps | fresh granite steps, ivy, valley below | run + jump |
| 2 | The Wall Walk | oak plank bridges on iron brackets | narrow bridges |
| 3 | The Scaffold | builders' scaffold, ropes, ladders | ladders |
| 4 | The Armoury | iron-bound beams, weapon racks | rotating beams |
| 5 | The Crumbling Gallery | old sandstone, cracked slabs | crumbling slabs |
| 6 | The Clockwork | bronze gears and lifts | moving platforms |
| 7 | The Banner Hall | huge banners, wind | wind gusts |
| 8 | The Bell Loft | bell frame, rotating bell beams | beams + lifts mixed |
| 9 | The Cloud Bridge | thin sky bridges above the clouds | everything, longer gaps |
| 10 | The Crown | gilded battlements | final mix + the Sun Cup |

## 3. Palette
| Token | Hex | Use |
|---|---|---|
| Castle stone | `#8A8F99` | tower wall, ledges (warm-grey variation in texture) |
| Royal blue | `#2D4C9C` | banners, squire tabard, primary UI cloth |
| Banner red | `#B8312F` | pennants, cape, wax seals, the one primary action in the UI |
| Gold | `#D9A441` | trim, coins, trophy, earned seals, borders |
| Sky | `#9FD3F5` | sky, fog/aerial perspective |
| Ink navy | `#16203D` | UI text on light cloth (never pure black) |
| Linen | `#F3EEDF` | light text on blue cloth |

## 4. Environment architecture
- Tower: a 9 m radius cylinder of coursed ashlar masonry (procedural texture with per-block tint,
  mortar and a normal map), string courses between floors, arrow slits, arched windows with
  shutters, buttress ribs, hanging banners. Ledges are **curved slabs that follow the wall**
  (built in code with bevels), never boxes. Wood is chunky oak with iron bolts; scaffolds have
  poles and rope lashings; gears are bronze with teeth.
- Around: the valley floor far below (fields, river, forest blobs), distant hills, two far
  watch-towers, a cloud sea from floor 5 up, open sky with sun.
- Animated details: cloth banners and pennants waving (vertex shader), drifting clouds, birds
  circling, turning gears, swinging bell, wind streaks on floor 7.

## 5. Characters & key objects
- **Wren the squire** (original): a blocky chibi squire built from rounded blocks — kettle helmet
  with a red plume, big head, blue tabard with a gold chevron, brown gloves and boots, and a red
  cape that trails with speed. Animations: idle (breath, plume sway), run (phase locked to
  distance, no foot sliding), sprint (lean), jump, fall (flail), land (squash), ladder climb,
  push-back stumble, celebrate (raises the cup / fist pump), defeat slump.
- **Unlockable tabards** (bought with coins): Squire (blue), Ember (red/black), Ranger (green),
  Night Watch (navy/silver), Paladin (white/gold).
- **Coins**: gold crowns — a thick coin with an embossed crown and rim; spin, bob, sparkle, "+1".
- **Checkpoints**: a furled pennant on a pole that unfurls and turns gold when touched.
- **Floor gate**: an arched door with a lit lantern at the end of each floor.
- **The Sun Cup**: a two-handled golden trophy on a pedestal at the top of floor 10.

## 6. Lighting & camera
- Clear midday-to-afternoon sun from the upper side (crisp shadow), pale blue sky fill, a little
  warm bounce; light blue aerial-perspective fog so the valley fades. Floors 9–10 are a touch
  warmer (afternoon gold). ACES tone mapping, mild contrast; bloom only on High and only on gold.
- **Camera**: a "tower camera" that orbits outside the tower at the squire's angle and height,
  looking slightly up the wall (shows the next ledges) and down past the edge (shows the drop).
  A swipe on the right side swings it left/right around the squire and tilts it. Look-ahead in
  the climbing direction, a small shake on hard landings, a slow pull-back + slow-mo on the cup.

## 7. UI + typography
Heraldry, not parchment and not carved stone: things are **cloth that hangs** (swallowtail
banners), **shields** and **wax seals**.
- Fonts (bundled OFL, not used by any other game): **Cinzel Decorative** (titles, numbers on
  banners) + **Alegreya Sans** (everything else). Sentence case; no all-caps labels.
- Colours: royal-blue cloth with gold stitching, linen text; red only for the main action (wax
  seal) and for danger.
- Shapes: swallowtail banner (menu), heater shield (floor icons, jump button, lives),
  round wax seal with scalloped edge (Play / Next, and the 1–3 rating), iron ring buckler
  (joystick).
- **Rating**: 1–3 red wax seals stamped onto the result banner (no stars, clovers, marks or bars).

### Wireframes (844×390)
```
MAIN MENU                                   LEVEL SELECT ("The Keep")
┌─┬──────────┬───────────────────────────┐  ┌───────────────────┬──────────────────────┐
│ │ ▓▓▓▓▓▓▓▓ │                    coins ◉│  │ ‹ back    tower   │  Floor 4             │
│ │ Tower    │   3D: the tower in sun,   │  │  elevation (SVG)  │  The Armoury         │
│ │ Climber  │   clouds, banners waving  │  │  ┌─┐ 10 ◇         │  ┌ shield ┐ best 1:12 │
│ │ ──────── │   squire idling on ledge  │  │  ├─┤  9 ◇         │  │ charge │ seals ●●○ │
│ │ Floors   │                           │  │  ├─┤  …           │  └────────┘ coins 7/9 │
│ │ Wardrobe │                           │  │  ├─┤  4 ◆ ←       │  "Beams turn. Jump    │
│ │ Settings │                           │  │  ├─┤  …           │   them."     (Climb ●)│
│ │  (●Play) │                           │  │  └─┘  1 ◆         │                      │
│ └─\/───────┘                           │  └───────────────────┴──────────────────────┘
└────────────────────────────────────────┘  banner hangs from a gilded pole on the left

HUD                                          RESULT (win)                FAIL
┌────────────────────────────────────┬─┐    ┌───────────┬──────────┐   same banner, torn,
│⛨⛨⛨  ⧗ 0:42   ◉ 6/12            ⚑ │▲│    │ 3D squire │▓ Floor 4 │   grey-blue, "You fell
│                                    │┃│    │ raising   │ climbed! │   three times", Try
│                                    │●│    │ fist      │ ● ● ○    │   again (seal), Keep
│ (buckler                (sprint)   │┃│    │           │ time …   │
│  joystick)            (shield jump)│ │    │           │ (Next ●) │
└────────────────────────────────────┴─┘    └───────────┴──────────┘
  right: floor progress rail with checkpoint flags
```

## 8. Animation language
Things **unfurl and swing**: banners drop down from the top edge with a little overshoot and a
pendulum settle; seals stamp in (scale 1.6 → 1 with a thud and wobble); shields flip like a
coin on select. No slide-up fades, no bouncing pills.

## 9. Sound identity
Medieval and windy: a plucked lute (Karplus–Strong) over a frame drum, a recorder-like lead on
higher floors; wind bed that grows with height; wood "tok" footsteps on planks, stone scuffs on
ledges; jump = short cloth whoosh; land = thump; coin = small bell; checkpoint = horn call;
fall = descending whistle; victory = brass fanfare + bells; clanks for gears.

## 10. Unique mechanics
Climbing the outside of a round tower (every floor is a lap), ladders that you climb by pushing
towards the wall, rotating beams, crumbling slabs, gear lifts, wind gusts, coins and checkpoints;
falling sends you back to the last pennant and costs one of three shields. Coins buy tabards.

## How it differs from Games 1–4
| | Game 1 Lava Escape | Game 2 Ball Run | Game 3 Floor Is Disappearing | Game 4 Mini Golf | **Game 5 Tower Climber** |
|---|---|---|---|---|---|
| Light | dark, lava under-light | night, neon | bright studio | golden hour / moon | **clear daylight, open sky, clouds below** |
| World | ruins in a volcano | megacity tracks | TV arena | storybook courses | **outside of one round castle tower** |
| Camera | chase behind | low racing | wide show cam | aim orbit | **side-on tower orbit, vertical climb** |
| UI | carved basalt stele, hexes | timing tower | game-show bubbles | vellum book | **hanging cloth banners, shields, wax seals** |
| Fonts | Cinzel + Source Sans 3 | Chakra Petch + Barlow C. | Titan One + Baloo 2 | Fraunces + Quicksand | **Cinzel Decorative + Alegreya Sans** |
| Rating | ember marks | 3 bars | cheer meter | pressed clover | **red wax seals** |
| Hero | semi-real explorer | chrome ball | bean contestants | ball + sprite | **blocky chibi squire with cape** |

Closest risk: Game 1 (both "old stone + Cinzel"). Game 5 avoids it with full daylight, blue/red
cloth instead of stone panels, a swash display face (Cinzel *Decorative*) used large on banners,
shields/seals instead of hexagons and a blocky (not semi-realistic) hero.
