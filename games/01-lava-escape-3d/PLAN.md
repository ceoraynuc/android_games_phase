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
