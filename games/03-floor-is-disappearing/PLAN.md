# Floor Is Disappearing — plan and loop log

Work method: plan → execute → test → re-plan (see `QUALITY_BAR.md`).

## Design review (frontend-design process, before coding)
- First draft UI was "rounded rainbow buttons in a bottom row + wide PLAY button" — that is exactly
  the Game 1/2 menu, so it was replaced by the **buzzer** primary action, sticker-style text buttons
  and the broadcast frame (LIVE bug, lower-thirds).
- First draft rating was stars → replaced by the **applause meter** (no other game uses it).
- First draft results was a centred card → replaced by a **3D podium + bottom lower-third**.
- Cream cards with a navy outline and hard offset shadow could read as a generic "sticker" look, so
  they are kept only for captions/tickets; HUD elements are broadcast shapes (bug, chips, clock).

## Loop 1 plan
Goal: a complete, playable game to `QUALITY_BAR.md` in its own art direction.

| Step | What | Test |
|---|---|---|
| 1 | Pure sim (`src/sim/`): arena tiles (square + hex, 1–2 floors), bean physics (coyote, buffer, variable jump, bumping), director (flash drops, crack-on-step, ring shrink, bounce tiles, sweeper, wind), rounds with quotas, NPC AI with skill, autopilot | `npm run sim`: autopilot wins all 12 episodes over several seeds; NPCs fall in a sensible order; round lengths 20–60 s |
| 2 | 3D studio sets, tiles (thin instances), ball pit, audience, truss + light cones, LED wall, inflatables, host | screenshots at 844×390 |
| 3 | Beans with costumes + procedural animation (waddle, jump, flail, wave, dance) | close-up shots |
| 4 | UI: splash test-card, menu with buzzer, episode tickets, wardrobe, settings, rules, tutorial lower-thirds, HUD, round stings, pause card, results (podium/replay) | screenshots at 844×390 and 1280×576 |
| 5 | Audio: show band, crowd, SFX | manual listen in code review; no errors |
| 6 | Headless test `tools/capture-03-floor-is-disappearing.mjs` (menus, real touch, autopilot wins episode 1, pause→Low→resume, fail, save) | ok:true locally and in CI |
| 7 | Media: stills + video, contact sheet, README | look at every still honestly |

Risks: AI that is either too good (player can't win) or too dumb (no drama) → tuned in the sim;
CI software rendering at ~10 FPS → fixed-step sim, forgiving driver; performance → thin instances,
frozen materials, Medium default.

## Loop log
- **Loop 1a (sim):** first AI used straight lines and lost almost every episode (stranded on
  islands, walking into dropping tiles, diagonal corner gaps, flip-flopping targets). Rebuilt it as
  tile-graph planning (walk edges + running-jump edges, Dijkstra), with run-ups, region-size scoring
  and target hysteresis. Floor rules changed so skill matters: tiles crack only when you *stand* on
  them (running wears them slowly), dropped tiles regrow in early sets, sudden death pulls the floor
  from anyone who stands still, contestants shove each other (the harder mover wins), clumsy
  contestants showboat (wave to the crowd) and panic as the floor runs out or the round drags on.
  Result (`npm run sim`, 8 seeds): Ep 1 7/8 (12 seeds: 11/12), Ep 2 7/8, two-floor episodes 6–8/8,
  hardest (Shrink Ray, Noodle Sweep, Grand Finale) 2–3/8 for the bot.
- **Loop 1b (sim, browser-paced):** the browser autopilot acts once per rendered frame, so the sim
  got `AI_EVERY=2.5`. At that pace Ep 1 dropped to 15/24: rounds dragged on until the floor was gone
  and the last bean standing was luck. Fix: sudden death pulls the floor from anyone standing still,
  clumsy contestants notice warnings later and showboat more as panic rises, Ep 1 became a single
  last-bean round with 3 rivals, the noodle became a nudge near its hub (it used to carry beans off
  the floor), coin goals re-based on the sim. Result (12 seeds, browser pace): Ep 1 12/12 (24/24
  on the full-rate sim), Ep 2–5, 7, 8 12/12, Noodle Sweep 7/12 (the spike), others 9–11/12.
- **Loop 2 (3D + UI):** studio, beans, tiles, UI and audio built; first screenshots reviewed.
  Problems found and fixed: stands were solid discs (now lathed steps), the CSS reset beat the
  sticker buttons (moved to `:where()`), the LED wall was mirrored, the first draw-call count was
  125 for 4 beans (faces/hats merged into vertex-coloured meshes, single-mesh coins, one instanced
  blob shadow: 71), the intro showed an empty set (new materials were not compiled yet; the intro
  now waits for `executeWhenReady`), disposing a contestant also disposed the shared hat/face
  materials, the win screen was overwritten by a "lost" event when the podium replaced the floor,
  setTimeout-based flow broke with a stepped clock (now game-clock timers), no sweeper model
  (inflatable pool noodle + hub added), Studio B looked like Studio A (navy stands, blue walls),
  pillars blocked the camera (they fade when in the way), the player was hard to find (yellow halo
  + marker), countdown overlapped the round card.
- **Loop 2 test:** headless test locally `ok:true` — real touch moved the bean 6.3 m, jumped 1.57 m,
  swipe turned the camera; the touch-driven autopilot won episode 1 (27.5 s, 4 coins, Cheer);
  pause → Low → resume; fail screen; save shows episode 2 unlocked; no console errors.
- **Performance:** Medium at 844×390: ~70 draw calls with 4 contestants (tiles 1–2, pit 1, crowd 1,
  blob shadows 1), ~110 with 12. CI/software rendering is ~3–4 FPS so FPS on phones is not measured
  here; Medium starts at 1× CSS pixels (never 2×) and drops to Low once if a phone stays under 30 FPS.
- **Loop 3 (proof + review):** stills at 844×390 @2x and a 55 s video (menu → intro → episode 2,
  two rounds, won in 34 s → podium). Fixed from the stills: rooftop deck/stands too pale (now mauve
  deck, blue bleachers, less fog), podium winner hopped too high, fail still showed the pit with no
  bean (the player now sits dazed in the balls). Diversity contact sheet built with Games 1–2:
  Game 3 is clearly its own product (see `docs/diversity/REVIEW.md`).
- **Next loop (if revisited):** richer rooftop set (pennants that show the wind), a "+1" pop over
  collected coins, host animations on eliminations, phone FPS measurement.
- **Loop movement (Dec 15):** Movement (Dec 15): feet now follow the shared gait solver (`src/gait.js`): phase and step length from real ground speed (the old waddle advanced with time, so feet slid), planted foot moves in a straight line, swing foot lifts, feet in their own lanes (±0.17 m); calm walk below ~1.6 m/s, run above with hysteresis; stick tiers; arms opposite to feet; stagger wobble + lean back when bumped. Test: Movement lab before/after reviewed (feet-level camera); clips in `media/movement/`.
