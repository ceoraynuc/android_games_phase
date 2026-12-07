# Mini Golf World — art direction ("The Hollow Storybook")

Look tier: **stylised console** · Direction (ART_DIRECTION.md row 4): **stylised fantasy**.
One line: *a hand-bound storybook of enchanted mini-golf courses — you play on the illustrations,
and the book keeps your score in ink.*

## 1. Visual identity
Soft, rounded, hand-crafted fantasy: velvet moss greens, toadstools, carved wood and old stone,
lit by low golden-hour sun (Course I) or by moonlight and glowing crystals (Course II). Shapes are
plump and slightly irregular (nothing is a raw cube: rails are lathed and rounded, stones are
squashed and jittered, caps are domed). Detail comes from small living things — fireflies, moths,
a frog, a snail, drifting petals, swaying flags — not from neon or glow spam.

## 2. World & setting
Two courses in one enchanted wood, each its own chapter of the book:
- **Course I — Mushroom Hollow** (late afternoon): a forest clearing of giant toadstools, mossy
  logs, a tree whose branches turn like a windmill, a lily pond with a plank bridge, root ledges
  and a hollow-log tunnel.
- **Course II — Crystal Mere** (blue hour → moonlight): fairy ruins on a still lake — broken
  moonstone arches, violet crystal clusters that glow, slippery crystal-glass lanes, fairy rings
  that push the ball, sand (bog-moss) traps, a sliding stone gate and turning crystal arms.

## 3. Palette
| Token | Hex | Use |
|---|---|---|
| Moss | `#3E7D4F` | fairway velvet, foliage |
| Fairy violet | `#8E6BD8` | magic: crystals, the sprite caddie's glow, power vial |
| Petal | `#F7A6C8` | flowers, toadstool spots, the rating clover's pressed petals |
| Moonstone | `#DDE8F2` | stone ruins, moonlight, Course II UI tint |
| Honey | `#F2C14E` | sunlight, the flag, the single primary UI action |
| Bark ink | `#26301F` | UI ink lines and text (never pure black) |
| Vellum | `#EAD9AE` | aged paper of the UI (textured, deckled — not flat cream) |

## 4. Environment architecture
Courses are built on a 1 m grid (so holes are hand-designed as maps) but rendered organically:
velvet fairway with mowing stripes, lathed wooden rails (Course I) or squared moonstone kerbs
(Course II) that follow every edge with rounded posts at corners, earthen or stone plinth sides,
ramps as smooth slopes, ledges you can drop off, water cut into the turf. Around each hole: a
meadow, instanced trees with round layered canopies, giant toadstools, ferns, flowers, rocks;
background hills and tree silhouettes fading into warm haze. No floating filler.

## 5. Characters & key objects
- **The ball**: pearl-white with dimples (normal-mapped), soft shadow, a faint trail of petals on
  strong shots.
- **Pip, the sprite caddie**: a firefly-sized fairy — a glowing seed body with leaf wings and a
  tiny acorn cap — who hovers by the ball, points at the hole, cheers, and speaks the tips.
- **Flags**: cloth pennants that wave (vertex animation), on a twig pole above a cup with a
  brass rim.
- Creatures: a frog on a lily pad that blinks and hops when the ball splashes, a snail on a
  wall, moths/fireflies around lanterns, a butterfly pair.
- Obstacles: windmill tree, sliding mossy log, mushroom bumpers (squash on hit), hollow log
  tunnel, crystal arms, stone gate.

## 6. Lighting & camera
- Course I: warm low sun (honey key light from the side → long soft shadows), cool sky fill,
  warm haze fog, god rays on High, floating pollen.
- Course II: cool moonlight key, violet crystal point lights, deep blue fog, fireflies.
- Camera: an **orbit/aim camera** low behind the ball that swings with the aim, a **survey**
  view from above to read the whole hole, a following camera on the roll, and a short
  slow-motion close-up when the ball drops in. Soft DOF on High only.

## 7. UI & typography
- **Fraunces** (variable, soft + wonky axes, italic for titles and verdicts) for all display
  text; **Quicksand** for small body text and numbers. Not used by any other game.
- UI language: **the storybook**. Vellum pages with a paper-fibre texture and torn/deckled
  edges, bark-ink hairlines drawn like pen strokes, page tabs, a ribbon bookmark.
- Components (none shared with Games 1–3):
  - Primary action: a **honey ribbon bookmark** hanging into the page ("Tee off").
  - Menu: a **table of contents** (chapter names with dot leaders and page numbers).
  - Level select: **the Course Book** — an open two-page spread, left page = course plate and
    totals, right page = the 9-hole scorecard (rows are tappable).
  - HUD: a small **hole tag** (paper label tied with string) top-left; strokes as **ink tally
    marks** top-right; pause = bookmark icon; the **power vial** (glass phial that fills with
    violet light) on the left while aiming; survey + recentre as **ink-stamp** round buttons.
  - Rating: a **pressed clover** — 1, 2 or 3 leaves (finish / par or better / under par).
  - Results: a **scorecard page** slides in from the right edge with the verdict written in
    italic ("Birdie!"), the clover pressing in, and text-link actions with ink underlines.
  - Course end: **tournament results** — the full 9-hole card with three fairy rivals ranked.
  - Pause: the book closes to its cover (leather + gold tooling).
- Motion language: paper turning (rotateY on a spine), ink drawing itself (stroke-dashoffset),
  gentle settling; nothing bounces like rubber, nothing slams.

## 8. Animation language
Soft and floaty: flags wave, canopies sway, Pip bobs on a sine with wing flutter, the windmill
tree turns at a calm pace, the ball's sink is a slow-mo drop with a ring of petals. Camera
moves ease in and out; no shake except a tiny tap on wall hits.

## 9. Sound identity
Harp arpeggios and a breathy flute melody over a soft pad; birdsong and a brook (Course I),
crickets and wind chimes (Course II). Wooden "tock" for the putt, rolling hush tied to speed,
plunk + bubbles for water, a cup rattle and a harp glissando on the sink, chime ladder for the
rating. All synthesised (Web Audio), no samples.

## 10. Unique mechanics
Slingshot putting (drag back, release), slopes and ledges, a windmill tree that blocks the
tunnel, sliding logs, water (stroke penalty, ball returns), crystal glass (low friction), bog
moss (high friction), fairy rings that push the ball, turning crystal arms, a stone gate that
rises and falls. Stroke limit = par + 4 ("the ink runs dry").

## Wireframes (844×390)

Main menu — the live 3D hole behind it; left third is the book's title page.
```
┌──────────────────────────────────────────────────────────────────┐
│ Mini Golf                                   [⚙]            ║rib-│
│ World   (Fraunces italic, ink)                             ║bon │
│ ~~ ink flourish ~~                                         ║Tee │
│ ┌ contents ─────────────────┐                              ║off │
│ │ I  Mushroom Hollow .... 1 │      (3D: golden-hour hole,  ╚═▼═╝│
│ │ II Crystal Mere ....... 2 │       Pip hovering by ball)        │
│ │ Course book ........... 3 │                                    │
│ │ How to putt ........... 4 │   next: Hole 3 · Toadstool Steps   │
│ └───────────────────────────┘                                    │
└──────────────────────────────────────────────────────────────────┘
```
Course book (level select) — open book spread, page tabs on the right edge.
```
┌─────────────────────────────┬────────────────────────────────┐ I
│ Course I                    │ Hole  Name           Par Best ✤ │ II
│ Mushroom Hollow  (plate)    │ 1     First Putt      2   2   ✤✤✤│
│ [round vignette of course]  │ 2     Around the Oak  3   –      │
│ Total 21 · par 25           │ ...   (tap a row to play)        │
│ ‹ back                      │ 9     The Old Mill    4   locked │
└─────────────────────────────┴────────────────────────────────┘
```
HUD
```
┌──────────────────────────────────────────────────────────────────┐
│ ⌐tag┐ Hole 3 · Par 3              ||||  strokes (tally)   [🔖] │
│ └ Toadstool Steps                                               │
│ ▯ vial                                                            │
│ ▯ (power while aiming)      (ball + dotted aim line)     (◉)survey│
│                       "Drag back from anywhere, let go to putt" (◎)│
└──────────────────────────────────────────────────────────────────┘
```
Result — scorecard page slides in from the right; the 3D sink replay stays visible on the left.
```
┌──────────────────────────────┬───────────────────────────────────┐
│                              │  Hole 3 · Toadstool Steps          │
│   (3D: ball in cup, petals)  │  Birdie!   (italic, large)         │
│                              │  2 strokes · par 3   [clover ✤✤✤]  │
│                              │  Best 2 · new best                 │
│                              │  Next hole ▸   Play again   Book   │
└──────────────────────────────┴───────────────────────────────────┘
```

## How it differs from the games already built
| | Lava Escape 3D | Ball Run 3D | Floor Is Disappearing | **Mini Golf World** |
|---|---|---|---|---|
| World | volcano / lava | sky tracks | TV studio | enchanted forest storybook |
| Light | lava under-light | neon dusk | studio spots | golden hour / moonlight |
| Hero | explorer | ball skins | bean contestants | white ball + sprite caddie |
| Fonts | Lilita One/Nunito (v3) | Luckiest Guy/Fredoka | Titan One/Baloo 2 | **Fraunces + Quicksand** |
| Primary button | wide green PLAY | wide lime PLAY | round buzzer | **hanging ribbon bookmark** |
| Panels | purple rounded | purple rounded | cream sticker cards | **deckled vellum pages, ink lines** |
| Level select | grid cards | grid cards | audience tickets | **open course book + scorecard rows** |
| HUD | pills | pills | broadcast bug | **string tag, tally marks, power vial** |
| Rating | stars | stars | applause meter | **pressed clover leaves** |
| Results | centred star card | centred star card | 3D podium + lower third | **scorecard page from the right** |
| Sound | lava rumble | synth | show band + crowd | **harp, flute, birdsong** |
| Camera | 3rd-person chase | low racing | wide show camera | **orbit aim + survey** |
