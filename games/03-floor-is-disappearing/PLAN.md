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
