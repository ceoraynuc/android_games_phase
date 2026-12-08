# Ball Run 3D — art direction v2 "Night Trials" (Dec 8, 2026)

Row 2 of `/ART_DIRECTION.md`: **realistic futuristic cyberpunk**. v1 ("Neon Sky Arcade") shared
Lava Escape 3D's UI kit (chunky rounded font, purple panels, icon-button row, green PLAY pill, pill
chips, card grid, stars result card). v2 replaces the whole visual layer. Game logic, the 15
levels, physics, saves (`ballrun3d.save.v1`) and controls are unchanged.

## 1. Identity
A night test session for mag-lev racing balls, held on suspended test tracks between the towers of
a rain-soaked megacity. The player is watching (and driving) a TV-style time trial: every screen
is a **race broadcast overlay**, not a toy menu.

## 2. Palette
| Name | Hex | Use |
|---|---|---|
| Night | `#07090F` | sky top, plates, text on light fills |
| Wet asphalt | `#1C2230` | track surface, panel fills |
| Cyan holo | `#29E1FF` | primary accent: selected rows, ahead-of-par delta, left track edge, shards |
| Signal red | `#FF2E4C` | danger, behind-par delta, DNF, right track edge, hazards, start lights |
| Sodium amber | `#FFAA33` | street light haze, ramps, warnings, rating bars |
| Chrome | `#C9D3DE` | text, default ball, rails, gantries |

No purple, pink or lime anywhere.

## 3. World
Five night districts (3 tracks each): Harbour Loop, Neon Market, Overpass 9, Arcology, Spire Summit.
Each level builds: a tower field around the course (merged boxes with lit-window facades),
holo signs on tower faces, red aircraft beacons on roofs, the city floor far below (shader: street
grid in sodium amber + cyan, light pollution, fog), mag-lev pylons under the track, a dark sky with
horizon glow and low clouds lit from below, rain streaks around the camera (Medium/High).
Track = wet dark asphalt with dashed amber centre line, chrome lips, cyan (left) / red (right) edge
lights. Ramps carry amber/black hazard chevrons; crumble panels show red-glowing cracks; hazards
(sweepers, crushers) are red/black industrial machines; checkpoints are cyan timing gantries
("SPLIT"); the finish is a chrome gantry with a chequer band.

## 4. UI language
- **Skewed plates**: parallelograms (`skewX(-12deg)`), square corners, dark glass fill, a 4 px
  colour bar on the left edge. Nothing is rounded except the joystick.
- **Main menu**: logo lockup + a vertical skewed list (Race / Tracks / Garage / Setup / Briefing /
  Sound) on the left; a small "session" plate (rating total, shards) at the top right. No icon row,
  no big PLAY pill.
- **Track list**: a scrolling list of 15 rows (T01–T15, name, best, rating bars) with a preview
  plate on the right: a mini-map drawn from the level's real path (splits and finish marked), par,
  limit, best and a Race button.
- **Garage**: a vertical list of ball skins on the right, the ball on a wet stage on the left, a
  spec plate with price / unlock rule.
- **HUD**: a **timing tower** top-left (track code, run time, live delta vs par pace in cyan/red,
  time left, shards), a sector strip with split ticks, a speed readout (km/h + segmented bar)
  bottom-centre, a square pause plate top-right.
- **Start**: a **five-light gantry** (lights on one pair at a time, then lights out = GO) instead
  of 3-2-1.
- **Events**: split banners show the delta at each checkpoint, "BOOST" and "OFF TRACK" plates.
- **Result**: a **timing board** (time, par, delta, shards, off-tracks, best) and its own 3-tier
  rating: three rising skewed bars (Finished / Under par / Perfect run) — no stars anywhere.
- **Fail**: **DNF** plate in signal red with the mini-map showing where the run stopped.
- **Pause**: "Session paused" board with the three targets and a vertical action list.

## 5. Typography
- **Chakra Petch** (600/700) — display: logo, headings, plate titles, buttons.
- **Barlow Condensed** (500/600/700, tabular figures) — numbers, timing, body text.
Both bundled offline via `@fontsource` (latin subsets). Not used by any other game.

## 6. Ball & materials
Default ball is mirror chrome with a cyan band. Skins (same ids as v1, so saves keep working):
Chrome, Carbon, Signal, Black Ice, Sodium, Titanium, Holo, Champion.

## 7. Motion & sound
Motion is short and mechanical: plates wipe in from the left (one orchestrated entrance per
screen), numbers tick, lights snap on. Sound: existing synth engine (bass, whooshes); rain
ambience is a later loop.

## 8. Rendering budget
Quality Low / **Medium (default)** / High. Medium = 1× CSS-pixel resolution, glow layer, no
real-time shadows (blob shadow), light rain. High = up to 1.5× resolution, shadows, post
pipeline. Never 2× by default. Old saves on "High" are moved to Medium once.

## 9. How it differs from Game 1 (Lava Escape 3D)
| | Game 1 | Game 2 v2 |
|---|---|---|
| World | volcanic temple ruins, lava, ash sky | night megacity, rain, towers, mag-lev tracks |
| Palette | obsidian / molten orange / ember | night / wet asphalt / cyan / signal red / amber |
| Fonts | Cinzel + Source Sans 3 | Chakra Petch + Barlow Condensed |
| Panels | carved stone, metal frames | skewed broadcast plates with colour bars |
| Menu | (Game 1's own) | vertical skewed list, no icon row, no PLAY pill |
| Level select | chapters | track list + mini-map preview |
| HUD | (Game 1's own) | timing tower, live delta, km/h readout |
| Start | countdown | five-light gantry |
| Rating | (Game 1's own) | three rising bars, no stars |
| Result | (Game 1's own) | timing board, DNF plate |
