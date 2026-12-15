# Ball Run 3D — plan and loop log

Work method: plan → execute → test → re-plan (see [QUALITY_BAR.md](../../QUALITY_BAR.md)).

## Loop 1 plan (Dec 6, evening run)

**Goal:** a complete, polished Game 2 built to the quality bar: 15 hand-designed levels, ball
selection with unlockable skins, star ratings, time limit, checkpoints, APK from CI.

**Art direction — "Neon Sky Arcade":** a dusk synthwave skyway. Glossy toy tracks float over a sea of
pink clouds under a striped sunset sun. Dark indigo track tops with glowing cyan/magenta edge strips
(bloom only on the strips), bright candy ramps and boost pads. Must look nothing like Lava Escape
(warm volcano, Lilita One): here it's cool neon, Luckiest Guy + Fredoka, glossy reflective ball.

| Token | Hex | Use |
|---|---|---|
| Midnight | `#1B1446` | track tops, UI panels, outlines |
| Neon Cyan | `#22E4FF` | track edges, gems, secondary buttons |
| Hot Magenta | `#FF3DA8` | danger, sweepers, accents |
| Lime Pop | `#B6FF3B` | PLAY, boost pads, checkpoints |
| Sunset Amber | `#FFB23F` | stars, sun, ramps |
| Cloud White | `#F4F1FF` | text, highlights |

**Architecture** (pure logic is Babylon-free so a Node simulation can play every level):
- `levels.js` — builder DSL (straight, gap, ramp, bridge, arc turns, boost, jump pad, sweeper,
  mover, crumble, ice, checkpoint, finish) → pieces + path + gems. 15 hand-designed levels.
- `physics.js` — sphere vs oriented-box collision, rolling with momentum, air control, coyote time,
  jump buffer, boost/jump pads, moving and spinning hazards, crumbling tiles, step smoothing.
- `autopilot.js` — follows the level path; used by the Node sim and the CI touch test.
- `world.js` / `shaders.js` — sky shader (striped sun, stars, aurora), cloud sea, distant neon
  mountains, floating planets, track meshes with emissive edges, animated boost arrows, gems.
- `ball.js` — glossy PBR ball with skin patterns, trail, squash on landing, shadow blob.
- `game.js` — loop, chase camera with look-ahead and FOV kick on boost, shake, slow-mo finish.
- `ui.js` + `styles.css` — splash, menu over live scene, level select (15 cards, stars, locks),
  ball shop, settings, pause, tutorial, HUD, results with rolling counters and stamped stars.
- `audio.js` — synth music that intensifies with speed, rolling hum tied to speed, SFX.

**Risks:** ball physics feel (seams between boxes, ramps); camera on turns; CI software rendering
slow (driver must be frame-synced); time.

**Tests:** `node scripts/sim.mjs` → autopilot finishes all 15 levels inside their time limits with
a rising difficulty curve; headless touch test (`tools/capture-02-ball-run-3d.mjs`) clears level 1
via real on-screen controls, checks menus, ball shop, pause, fail on time-out, no console errors;
screenshots compared with `docs/reference/` and the quality bar; CI Build APKs + Test games green.

## Loop log
| Loop | What changed | Test result |
|---|---|---|
| 1 | Built everything in the plan: builder DSL + 15 levels, physics, autopilot, sim, world, ball, UI, audio, CI test script | Sim: all 15 levels finish without falls. Local headless test: level 1 cleared through the on-screen controls (13.9 s, 0 falls, 2★), menus/shop/settings/pause/fail OK, 0 console errors. Fixed on the way: speed could exceed the cap in the air (39 m/s), sweeper arm design (now one hinged arm), slider amplitude, hazard spacing |
| 2 | Review of CI + local stills against the quality bar. Fixed: reflective materials looked black (sky probe captured before the sky shader compiled → now refreshes), shop 3D preview hidden behind the panel (camera reframed, gems hidden), oversized lock icon, trail too heavy / visible on a resting ball, hint bar overlapping the speed meter, ball too small on screen (camera closer), comet skin and icon redesigned (first two versions read like national/pride flags), victory hops added | CI run 3084652: Build APKs ✅, Test games ✅ (level 1 cleared, 0 errors). 15 stills at 2× reviewed |
| 3 | Video review: camera flew through the FINISH banner and its text was mirrored → banner raised to 6.6 m, posts taller, plane orientation fixed. Re-captured the 47 s video | Sim ✅; video frames checked |
| 4 | Second video review: after the finish line the ball rolled off the end of the finish pad → it now brakes to a stop, finish pad 16 m. Final 47 s video + 15 stills copied to `media/` | Sim ✅; frames around the finish checked; shop/menu/victory stills re-shot |

### Next loop (if there is time in a later run)
- Play on a real phone: check FPS on High/Low and tilt steering.
- Sweeper levels: the arm is thin from far away; a warning glow on its swing path would help.
- Sound in the proof video (record Web Audio output).

---

## v2 plan (Dec 8, 2026): "Night Trials" cyberpunk redesign

**Why:** Rayyan rejected Games 1 and 2 as "almost same… AI slop": v1 reused Lava Escape's UI kit
(rounded display font, purple panels, five-icon row, green PLAY pill, pill chips, card grid,
stars + Home/Replay/NEXT result card). The Dec 7 redesign run died before doing anything.

**Missing:** an own identity per `/ART_DIRECTION.md` row 2 (realistic futuristic cyberpunk).

**Steps and how each is tested:**
1. `ART_DIRECTION.md` for this game (identity, palette, UI language, fonts, Game 1 comparison). Test: read against row 2.
2. New UI layer from scratch (`src/ui.js`, `styles.css`): vertical skewed menu list, track list with mini-maps, garage list, timing-tower HUD with live delta and km/h, five-light start gantry, timing-board results with a 3-bar rating, DNF screen, pause board. Keep every `data-testid`. Test: headless test + screenshots of every screen.
3. World restyle (`world.js`, `shaders.js`, `meshes.js`, `levels.js` moods, `game.js` lights/FX, `skins.js`, `ball.js`): night sky, towers, holo signs, beacons, city floor, pylons, wet asphalt, cyan/red edges, rain; Low/Medium/High with Medium default. Test: screenshots, CI FPS log.
4. Build, `npm run sim`, headless test locally, then CI (Build APKs + Test games).
5. Proof media (v1 media → `media/v1/`), contact sheet `docs/diversity/game1-vs-game2.jpg`, REVIEW.md.
6. README (game + root), loop log.

## v2 loop log
| Loop | What changed | Test result |
|---|---|---|
| v2-1 | ART_DIRECTION.md; new UI (all screens); world restyle (towers, signs, beacons, city floor shader, pylons, wet asphalt, cyan/red edges, rain, night sky); chrome/carbon skins; 3 quality levels (Medium default, old High saves → Medium); Chakra Petch + Barlow Condensed bundled; headless test now taps the track row then Race | Build ✅; sim: 15/15 levels finish, 0 falls; local headless test ok:true (level 1 cleared 13.9 s, 0 falls, rating 2, 0 console errors) |
| v2-2 | Screenshot review: buttons lost their padding (`#ui button` reset beat the class rules) → fixed; tall boards used the full 12° skew → 4° for boards; chrome ball rendered almost black at night → metal 0.6 + stronger environment; trail ribbon too heavy → capped; boost burst and chromatic aberration smeared the view → smaller; tower windows read as a pixel grid → fewer, smaller windows; level names/ideas re-themed (Skyway Ramps, Launch Deck, Crushers, Coolant Run, Interchange, Spire Finale); new launcher icon + splash (`scripts/make-icons.py`) | Rebuilt; local headless test ok:true; stills re-checked |
| v2-3 | Proof review at 2×: holo sign text was mirrored → UVs flipped; signs smeared by the glow layer → removed from glow; sparkle-star particles → round dots; garage spec plate had an empty gap → hidden empty message row; media script sets a realistic clock when it warps mid-track (no fake −7.9 s deltas); new stills + 51 s video; Game 1 vs Game 2 sheet + REVIEW.md | CI on df0c8e2: Build APKs ✅, Test games ✅ (ok:true, level 1 cleared 15.7 s, 0 falls, rating 3) |

### Next loop (later run)
- Play on a real phone: FPS on Low/Medium/High, readability of the dark city on a dim screen.
- Menu: the chrome ball reads dark and the attract-mode trail looks like a ribbon.
- Sound identity from the art direction (rain ambience, synth bass, electric whooshes).
- Low clouds in the sky are subtle; a few drones/traffic lanes between towers would add life.

- **Movement audit (Dec 15):** no legs to animate (ball). Checked against `docs/MOVEMENT_RESEARCH.md`: fixed physics step (1/120 s, ≤0.2 m per step at boost speed, no tunnelling), ball spin follows its velocity, scenery is placed off the playable surface (nothing solid to pass through). No change needed.
