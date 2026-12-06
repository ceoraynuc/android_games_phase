# Lava Escape 3D — v2 remake plan & loop log

Rule: plan → execute → test → re-plan → repeat (see `../../QUALITY_BAR.md`).

## Goal (Dec 6 remake)
Turn the v1 tech demo into something that looks like a store-page screenshot of a polished
mobile platformer. Keep: save data key, touch controls, Android packaging, the `window.__game`
test hooks.

## Art direction — "Volcano Toybox"
Stylised toy / soft-clay look. Rounded bevelled islands with chunky rock undersides, warm lava
underlight, dusk sky.

| Role | Colour |
|---|---|
| Night plum (sky top, UI ink, outlines) | `#2A1745` |
| Magma orange (lava, danger) | `#FF6B1F` |
| Sun gold (coins, titles, stars) | `#FFC93C` |
| Mint (safe ground, PLAY button) | `#3FE0A8` |
| Sky blue (hero, moving platforms, secondary buttons) | `#3FA9FF` |
| Cream (rock, text) | `#FFF4E0` |

## Loop 1 plan
| # | Item | Test |
|---|---|---|
| 1 | Split pure logic from visuals: `course.js` (solids/kinematics), `physics.js` (player physics) | Node sim: autopilot finishes all 10 levels |
| 2 | 10 hand-designed levels, a new mechanic every 1–2 levels (crumble, movers, spinners, pushers, elevators, bounce pads, sprint gaps) | Node sim + level-1 time < 25 s |
| 3 | Rendering: hemi + warm key + cool fill/rim, PCF shadows, sky probe env, ACES, controlled bloom, FXAA, vignette | Screenshots: coins readable, not blown out |
| 4 | Meshes: rounded-box generator with vertex AO, rock undersides, coin with rim + star, faceted gem, rounded hazards, arch + trophy | Screenshot review |
| 5 | Lava shader (flow, crust, glowing cracks, waves), sky shader (gradient, clouds, stars), 3 scenery layers (volcanoes, distant islands, smoke) | Screenshot review |
| 6 | Hero: CC0 Quaternius robot recoloured, idle/run/jump/fall/celebrate/death + squash & stretch + rim light | Video review |
| 7 | Juice: look-ahead camera, shake, slow-mo on checkpoint/victory, FOV kick, particles, +1 popups, haptics | Video review |
| 8 | UI: fonts, palette tokens, menu over live scene, level cards with stars, settings (control size/opacity, haptics), pause, results with stamped stars + count-up, fail card, tutorial, area banner, hint bar, intro flyover + SKIP | Screens at 844×390 and 1280×576 |
| 9 | Audio: layered music with danger intensity, pitch-varied SFX, coin combo pitch | Listen in video |
| 10 | CI headless test still completes level 1; APK builds | `test-games` + `build-apks` green |

Risks: software-rendered CI is slow (High ≈ 5 FPS) → test switches to Low mid-run as before.
GLB load must be offline → bundled by Vite as an asset.

## Loop log
| Loop | What changed | Test result |
|---|---|---|
| 1 | Full rewrite: pure `course.js`/`physics.js`/`autopilot.js`, 10 hand-designed levels, new world/hero/UI/audio | Node sim: all 10 levels finish. Headless test found 4 bugs: hero outline renderer shattered on the skinned mesh (dark shards), `.danger` CSS clash moved RESET over BACK, `audio.step` name clash, touch layer above pause menu |
| 2 | Fixed the 4 bugs; lava shader rewritten (crust plates + glowing seams), bloom threshold 1.35 so only lava glows, coins 1.3× with gold outline, round bushes instead of dark spikes, hero framed on the right in menu/victory, pause goals no longer struck through mid-run | Headless test: level 1 completed by touch autopilot in 13.9 s, 3 stars, 0 console errors |
| 3 | Review at 844×390, 1280×576, High and Low. Fixed: level banner overlapping the countdown, death splash whiting out the screen (camera now stays ≥3 m above lava, calmer bubbles/splash), empty fail screen (hero now sulks on his last island), mirrored finish banner, clipped "3D" sticker, victory framing (card left, dancing hero right) | CI on GitHub: APK built; headless test ok=true, level 1 completed by touch at ~6 FPS (19.7 s, 3 stars), 0 console errors |
| 4 | CI test driver holds JUMP ~8 frames (one-frame taps made short hops at 6 FPS); final stills (2× density) + 1280×592 frame-stepped video; READMEs | see README build log |

## Rayyan's requests after v2 (Dec 6, 1:36 PM) — top priority for the next run
1. **Character movement looks bad** ("legs feel like it is having a panic attack"): fix the run/walk animation speed and blending so the stride matches the speed and nothing flickers, then test it again with a frame-by-frame close-up clip.
2. **Story mode:** friends went on a volcano trip, the volcano erupted, now they are trapped and can't get out. Opening cutscene, named original characters, chapter story beats, ending cutscene.
3. **30 levels**, each one harder than the last (chapters on the level select); all must pass the simulation.
4. **Better colours for the coins and the character** (coins blend into the orange lava; the hero needs a more appealing palette).

## Next loop (for the 3:11 PM polish run) — biggest first
1. **Real-device check** (needs Rayyan): install the APK, report FPS on High/Low and anything that feels off. Nothing in this session could measure real GPU performance.
2. **Spinner fairness:** the autopilot still loses a life to spinners on L4/L10 now and then. Add a telegraph (glow on the bar's leading edge / ground shadow sweep) and check the bar height (0.25–0.95 m) reads clearly.
3. **Distant coins** can still read as orange dots through fog + bloom at the far end of a level — try fading coin emissive with distance or a slightly higher bloom threshold.
4. **Lava death moment:** still a bright orange frame for ~0.3 s; consider a dark "sizzle" puff + short freeze-frame instead of more glow.
5. **Hero identity:** the CC0 robot is recoloured but generic. Options: add a scarf/backpack accessory mesh in palette colours, or a skin picker using coins (also gives coins a purpose).
6. **Audio by ear:** the mix was never listened to (no audio device here). Rayyan's feedback on the music loop and SFX levels needed.
7. Performance: freeze static materials, merge more static decoration, check draw calls on L10.
