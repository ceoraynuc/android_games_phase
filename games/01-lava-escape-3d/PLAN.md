# Lava Escape 3D — plan & loop log (v2 remake, v3 story + 30 levels)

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

## v3 plan (Dec 6 evening run) — Rayyan's 4 requests first
| # | Item | Test |
|---|---|---|
| 1 | Movement: find why the legs look frantic, fix it | Frame-stepped close-up clip (scripts/anim-clip.mjs) before/after, frame-by-frame review, weight trace, foot-slide number |
| 2 | Colours: coins + hero | Screenshots on High and Low |
| 3 | 30 levels in 3 chapters, each harder | Node sim: all 30 finish with 3 lives; lava pressure rises every level |
| 4 | Story mode: opening, chapter cards, 2 rescues, ending, friends on the menu | Frame-stepped screenshots of every scene |
| 5 | Level select with chapter tabs; v2 saves carry over | Screenshots; save migration (best[10] opens L11) |
| 6 | CI: headless test + APK build green | ci-results/games/01-lava-escape-3d/result.json |

## v3 loop log
| Loop | What changed | Test result |
|---|---|---|
| 1 | Diagnosis. Weight trace of the v2 hero: on every landing the Jump pose was cut instantly while the run/idle weights were ~0, so the robot blended towards its **bind pose** for 3–5 frames (Babylon fills missing weight with the rest pose); take-off snapped the Jump pose in at full weight; Walking flickered in for 1–2 frames on every speed change. Separately, the robot's Running clip is a huge leaping sprint whose feet only touch the ground ~10% of the cycle: matching 6.5 m/s would need 2.75× speed (frantic), v2 played it at ~0.93× so the feet slid. | `movement-before.mp4` + trace |
| 2 | New `rig.js`: Idle base + Jump air layer (frame follows vertical speed) + one-shots, weights always sum to 1; procedural legs (2-bone IK, planted feet, stride from speed, 3.7 steps/s at run speed), arms down + counter-swing, small bob; calmer squash, smoothed lean/bank; render interpolation between physics steps (hero + moving platforms) | Clip review: stride matches speed, no pops on land/take-off. Planted-foot slide ≈0.02 m/s at steady run (only brief slips while speeding up / stopping). Fixed: elbows bent too far (forearm stuck out forward) → less bend; scarf torus read as big lips → slimmer |
| 3 | Colours: coins lemon-gold `#FFDC3A` + cyan rim + navy outline; Zain cobalt + pink scarf + yellow backpack; Noor pink + violet beanie; Bilal violet + yellow cap | Screenshots: coins no longer read orange on lava |
| 4 | 30 levels: chapters, level designer for 11–30 (twin spinners L12, sliding stones L15, sinking stones L22), lava pressure curve 0.36 → 0.72 | Sim found L14 unbeatable (4 blade islands in a row) and many spinner deaths → pacing rules, fairer spinner knockback (a shove, not a launch), blade speed cap, autopilot hops on bar timing. Then: **all 30 levels pass**, 3 autopilot falls in total, curve monotonic |
| 5 | Story mode (`story.js`), chapter cards, level select with chapter tabs, Story button, save migration | Frame-stepped shots: fixed invisible eruption (now a lava fountain + ash column on the nearest volcano), selfie shot filmed from behind, cheese-wedge tent → dome tent, ending camera losing the balloon, friends hiding Zain on the menu |
| 6 | Headless test | level 1 cleared by touch, ok:true, 0 console errors |
| 7 | Push → CI run 47643561920: APK built, level 1 won by touch (13.3 s, 3 stars, 0 errors) but **ok:false**: the "real touch jump" check waits a fixed 250 ms, which was less than one rendered frame at CI's 3 FPS. Measured v2 vs v3 locally (same software renderer): High 6.5/6.7 vs 7.0/6.5 FPS, Low 9.9/8.5 vs 9.9/8.7 → no regression, runner variance | Check made frame-based (5 rendered frames, highest point): local run ok:true, jump 1.55 m |
| 8 | Media review: rescue shot blocked by the finish arch → over-the-shoulder shot; friends moved clear of the trophy; menu friends behind Zain | Re-rendered stills |

## Next loop (from v2) — status after v3

Done in v3: hero identity (scarf/backpack, item 5). Still open: items 1, 2 (partly: fairer knockback, no telegraph yet), 3 (coins are now lemon-gold, distant ones look better but not checked at the far end of every level), 4, 6, 7.

### Original list
1. **Real-device check** (needs Rayyan): install the APK, report FPS on High/Low and anything that feels off. Nothing in this session could measure real GPU performance.
2. **Spinner fairness:** the autopilot still loses a life to spinners on L4/L10 now and then. Add a telegraph (glow on the bar's leading edge / ground shadow sweep) and check the bar height (0.25–0.95 m) reads clearly.
3. **Distant coins** can still read as orange dots through fog + bloom at the far end of a level — try fading coin emissive with distance or a slightly higher bloom threshold.
4. **Lava death moment:** still a bright orange frame for ~0.3 s; consider a dark "sizzle" puff + short freeze-frame instead of more glow.
5. **Hero identity:** the CC0 robot is recoloured but generic. Options: add a scarf/backpack accessory mesh in palette colours, or a skin picker using coins (also gives coins a purpose).
6. **Audio by ear:** the mix was never listened to (no audio device here). Rayyan's feedback on the music loop and SFX levels needed.
7. Performance: freeze static materials, merge more static decoration, check draw calls on L10.

---

# v4 — Cinematic volcanic transformation (Dec 7–8, TRANSFORMATION_BRIEF.md)

## Plan
| # | Item | Test |
|---|---|---|
| 1 | Audit v3 (code, media, Ball Run's media so we never resemble it); write ART_DIRECTION.md (identity, world, palette, architecture, hero, lighting, UI, animation, sound, mechanics, wireframes) | doc review against the repo's ART_DIRECTION.md row 1 |
| 2 | World: basalt stacks, crust, rune stones, pumice, vents, sweepers, rams, waystones, shrines, chapter environments + landmarks, secret route + idol per level | screenshots per chapter at 844×390; sim-levels 30/30 |
| 3 | Lava + sky + lava light | screenshots |
| 4 | Hero: CC0 Quaternius base body + animation library, code-made gear, phase-locked locomotion | close-up stills, video |
| 5 | UI in carved stone/ember (frontend-design skill: plan → review → build → critique) | every screen at 844×390 |
| 6 | Performance tiers + auto downgrade; measure v3 vs v4 | scripts/perf.mjs |
| 7 | Headless test + CI (Build APKs, Test games) | ok:true, result.json |
| 8 | Proof media, before/after, diversity sheet + review, README | look at them |

## v4 loop log
| Loop | What changed | Test result |
|---|---|---|
| 0 (Dec 7 run) | ART_DIRECTION.md; new world/meshes/textures/shaders, hero + friends from Quaternius CC0 bodies, phase-locked rig, Cinzel/Source Sans UI, sound identity, secret routes, quality tiers. The run stopped before committing. | — |
| 1 (Dec 8) | Audit of the leftover work found: basalt read as **wooden posts** (texture had 9 vertical sine streaks per tile + brown tint) → new basalt texture (grain, vesicles, broken horizontal cross-joints); lava read as **water caustics** (strong domain warp) → crust-dominant shader (plates, cracks of varying width, rim heat, open pools); flat orange sky → ash-cloud sky with under-lit clouds and a muted sun; hero pack rendered **white** (gear vertex colours written in sRGB, PBR reads linear) → linear colours, slimmer pack; scarf looked like an inflatable ring → slimmer, darker; **pop-in**: world invisible for ~20 frames while shaders compile → splash waits for `scene.whenReadyAsync`, levels load behind a veil until `executeWhenReady`; menu camera now frames Zain on the right third against the chapter landmark (Mount Ember got a jagged cone and a lava fountain; its flow planes drew a dark stick across the sky → removed); camp wreck rebuilt as a collapsed tent; walkable tops ash-dusted and lighter; a broken skirt of lower columns around every stack; all level hints/tags rewritten in the v4 vocabulary (they still said "orange tiles", "pink pads", "the flag") | sim-levels 30/30 + curve OK; capture.mjs **ok:true** (level 1 by touch 14.0 s, 3 marks, 0 errors) after making it wait for the splash/veil and widening the death→respawn window for slow CI frames; pushed 05cbe4f → CI Build APKs ✅ Test games ✅ |
| 2 | Perf: draw counter read 0 (wrong API) → SceneInstrumentation; live-loop FPS in headless software GL was noisy → perf.mjs now times 12 stepped frames with a GPU readback each. Found Medium 690 ms vs High 155 ms: **PCF shadows** without the post pipeline → Medium uses Poisson shadows; drawing straight to the multisampled canvas was the other slow path → canvas without MSAA, every tier goes through one FXAA pass (High adds bloom); Low renders at 0.85×. UI: panels were light grey felt → dark basalt; lava-crack edge on the primary slab; fail title on one line; result camera puts Zain on the left third. Canyon lava light falls off slower (walls lit), menu hides the level's pickups | v4 Low 120–142 ms, Medium 157–222 ms (v3 Low 110–166 ms, v3 High 165–197 ms); draw calls v4 24–71 vs v3 91–204 (table in README) |
| 3 | Proof media at 2× (High). Found while reviewing: level-1 coins floating over the story camp (now hidden), campfire was a solid yellow cone and the tent a pale sheet (layered additive flame + particles, darker canvas), countdown overlapped the level banner (moved), the first video showed the loading veil for ~6 s after every level start: `scene.isReady()` never turns true because particle systems without particles always report not ready, so the veil only lifted on its timeout (and the boot splash waited its full 8 s) → readiness now checks the compiled shader effects of the meshes after a few frames (levels open after 3 frames, boot test 300 s → 125 s); the media save lacked the v4 flag and migrated to Auto ("Graphics lowered" toast in the video) | stills + 57 s video clean; capture.mjs ok:true again; before/after + diversity sheet + REVIEW.md written |
| movement | Movement (Dec 15): one gait at a time with hysteresis (Walk → Jog from 2.2 m/s, back below 1.8; Sprint from 5.2, back below 4.6) instead of 50/50 walk+jog blends that scissored the legs; playback rate locked to ground speed (0.4–2.0×, was clamped 0.75–1.4 so the feet slid); stick tiers (light touch = calm walk); colliders for every prop drawn on a platform (waystones, level-1 crates, chapter shrines) — the runner used to pass through them; swept sub-steps (≤0.2 m) so fast falls/bounces cannot tunnel through slabs | `node tools/sim-levels.mjs`: 30/30 levels win. Movement lab (`tools/movement-lab.mjs`): crate-bump before = ran through the crate and fell into the lava, after = stopped at the crate; walk/jog frames reviewed one by one. Clips: `media/movement/`. |
