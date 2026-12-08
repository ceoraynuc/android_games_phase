# Diversity review (ART_DIRECTION.md §4)

Contact sheet: [`contact-sheet.jpg`](contact-sheet.jpg) (built by `python3 docs/diversity/make_sheet.py`).

## Dec 8, 2026 — Ball Run 3D v2 "Night Trials" (Game 2 redesign)

Side-by-side: [`game1-vs-game2.jpg`](game1-vs-game2.jpg) (built by `python3 docs/diversity/make_game1_vs_game2.py`):
Game 1 (Lava Escape v3, as it is in the repo today), Game 2 v1 (rejected) and Game 2 v2, each with
menu, gameplay and result.

| Question | Answer |
|---|---|
| Can I tell which game this is without the title? | **Game 2 v2: yes.** Night city, wet asphalt, timing tower, start lights, skewed broadcast plates. v1 next to Game 1 was the same kit; v2 shares nothing visible with it. |
| Different world? | Yes: a rain-soaked megacity at night (towers with lit windows, holo signs, beacons, the street grid far below, mag-lev pylons) vs a lava island. |
| Different characters/objects? | Yes: a chrome ball on asphalt with cyan/red edge lights, red/black industrial hazards, cyan timing gantries. No shared model. |
| Different UI and menus? | Yes: no icon-button row, no PLAY pill, no pills, no card grid, no stars, no Home/Replay/NEXT circles. Vertical skewed menu list, track list with real mini-maps, garage list, timing tower with live delta and km/h, five-light gantry, timing board with a 3-bar rating, DNF screen. Chakra Petch + Barlow Condensed (no other game uses them). |
| Different atmosphere? | Yes: dark, cool and fast (night, rain, neon on wet road) vs warm, sunny and toy-like. |
| Separate store products? | Game 2 v2 vs Games 3 and 4: yes. Game 2 v2 vs Game 1: yes now. |

**Verdict:** Game 2 v2 passes. Honest weak spots: the whole game is dark, so on a dim phone
screen the towers can merge into one mass; the chrome ball reads dark in the menu (it reflects the
night); the stills are at High (Medium, the default, has no shadows or post effects); sound is
still v1's synth set. **Game 1 (row 1 in the sheet) still uses the old shared UI kit** and needs its
own redesign; that is outside this run.

## Dec 8, 2026 — after Game 4 (Mini Golf World)

Rows: 1 Lava Escape 3D (v3), 2 Ball Run 3D (Dec 6 build), 3 Floor Is Disappearing, 4 Mini Golf World.

| Question | Answer |
|---|---|
| Can I tell which game this is without the title? | **Game 4: yes.** Vellum book pages with ink, a honey ribbon bookmark, a luggage-tag HUD with tally marks, a forest clearing at golden hour or crystal ruins by moonlight. Nothing in it looks like rows 1–3. |
| Different world? | Yes: enchanted forest / moonlit lake ruins seen from a low putting camera, vs lava islands, sky tracks and a TV studio. |
| Different characters/objects? | Yes: a pearl golf ball, Pip the sprite caddie, toadstools, a tree mill, crystal arms, a frog. No shared model. |
| Different UI and menus? | Yes: no icon-button row, no pills, no stars, no buzzer. Contents page with dot leaders, course book with ink maps of each hole, circled choices in settings, a leather pause cover, scorecard result page, pressed-clover rating. Fraunces + Quicksand (no other game uses them). |
| Different atmosphere? | Yes: calm and warm (harp, flute, birdsong) or hushed (celesta, crickets, chimes). The only game whose palette is soft and low-contrast. |
| Separate store products? | Game 4 vs 1–3: yes. Rows 1 and 2 still read as one kit (see Dec 7). |

**Verdict:** Game 4 passes; it is not a recolour of any other game.
Weak spots to watch in Game 4: from a distance the Course I fairway is a plain bright green
(its detail only shows up close), and the Turning Tree shot is mostly tree trunk.
Rows 1 and 2: the Dec 7 redesign runs for Lava Escape and Ball Run left no commits in the repo, so
they still look alike; they need redesigning before the Dec 15 full test.

## Dec 7, 2026 — after Game 3 (Floor Is Disappearing)

Rows: 1 Lava Escape 3D (v3), 2 Ball Run 3D (Dec 6 build), 3 Floor Is Disappearing.

| Question | Answer |
|---|---|
| Can I tell which game this is without the title? | **Game 3: yes** — a TV studio with a ball pit, stands of bean fans, LIVE bug, contestant strip and a podium. **Games 1 and 2: only by colour** (warm lava vs purple neon); their menus, HUDs and result cards are the same kit. |
| Different world? | 3 vs 1/2: yes (indoor studio + rooftop vs lava islands / sky track). 1 vs 2: yes in setting, but both are "floating platforms over a coloured sea". |
| Different characters/objects? | 3: bean contestants, host, foam tiles, noodle sweeper — nothing shared. 1 (robot) and 2 (ball) differ. |
| Different UI and menus? | 3: yes — cream caption cards with a navy outline, rubber buzzer, audience tickets, broadcast HUD, applause meter, podium band, Titan One + Baloo 2. **1 and 2: no** — same rounded icon-button row, wide PLAY button, pill HUD, star result card. |
| Different atmosphere? | 3: bright, comic, crowd noise and a show band. 1 and 2 differ in colour mood only. |
| Separate store products? | 3 vs the others: yes. 1 vs 2: they still read as one studio's kit. |

**Verdict:** Game 3 passes; it is not a recolour of any other game. Games 1 and 2 still look like
recolours of each other — this is the known problem Rayyan raised on Dec 6. Both are already
scheduled for full redesigns today (Lava Escape v4 "cinematic volcanic", Ball Run "realistic
cyberpunk"), so they are left to those runs; the sheet must be rebuilt after them.

Weak spot in Game 3 to watch: the Rooftop set's hex tiles are pastel on a pale deck and can look
washed out from the high camera; Studio A and B are strong.
