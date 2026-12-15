# Treasure Island — plan and loop log

Work method: plan → execute → test → re-plan (see `QUALITY_BAR.md`). Art direction:
[`ART_DIRECTION.md`](ART_DIRECTION.md) ("Gullwing Isle", tropical cartoon adventure).

## Design review (frontend-design process, before coding)
- Games 1, 2, 4 and 5 all put the menu in a **left-hand panel** (stone list, skewed list, book page,
  banner). Treasure Island's menu is a **driftwood arrow signpost on the right**, each plank pointing
  a different way, with the title on a board hanging from two ropes.
- Level select: card grid / track list / episode guide / course book / tower elevation are taken.
  The subject is a treasure hunt on one island, so the level select is a **chart drawn from the
  game's own heightfield**, with an X per expedition and a luggage tag for the picked one.
- First idea for panels was parchment. Game 4 already uses parchment, so the satchel and settings are a
  **woven palm mat** with a rope edge, and the pause is a **driftwood board on two ropes**.
- Rating graphics taken: embers, bars, cheer meter, clovers, wax seals → **pearls in a clam shell**.
- Buttons: hexagons (1–2), round sticker (3), round ink seal (4), shield (5) → **coral life float**
  (Jump), **turquoise hand plank** (Grab, lights up near things), **rope-ring** joystick with a float.
- Avoided defaults: cream paper (Game 4 and generic), dark UI (1–2), all-caps labels, pill buttons
  everywhere, star ratings.

## Loop 1 plan
Goal: a complete open-world island adventure to `QUALITY_BAR.md` in its own direction.

| Step | What | Test |
|---|---|---|
| 1 | Pure sim (`src/sim/`): heightfield island, character physics (terrain + box/cyl/ramp/ring colliders, wading, the tide), layout, 4 expeditions with quest chains, keys, chests, timed and weight plates, gate, cannonballs, gangplank, braziers, door, digging, crabs, spikes, coconuts, campfires, sun timer; autopilot | `npm run sim` clears all 4 |
| 2 | World: terrain mesh with vertex colours + paths, lagoon water shader (depth from heightmap, foam, caustics), sky dome with moving sun, palms, rocks, hut, lookout, jetty, bridge, wreck, cave, shrine | 844×390 screenshots |
| 3 | Kai + Pip with procedural animation set | close-ups |
| 4 | Adventure camera (swipe, auto-behind, cave and shrine modes), juice (shake, slow-mo, particles, haptics) | stills / video |
| 5 | UI: splash, signpost menu, chart, satchel, settings, intro, clothesline tutorial, HUD (compass + quest tag, sun arc, life rings, pouch), pause, result (clam + plank), fail | 844×390 |
| 6 | Audio: ukulele + steel drum music, surf and gulls, SFX | no console errors |
| 7 | Headless CI test (expedition 1 through the on-screen controls), APK | CI green |

Risks: an open world needs an autopilot that can do quests (solved with a scripted route of walk /
jump / grab / drop / wait steps plus look-ahead for traps and coconuts); camera inside the cave and
the shrine walls (special camera modes).

## Loop log
| Loop | What changed | Test result |
|---|---|---|
| 1 | Sim, world, hero, UI, audio, CI test written | `npm run sim`: 4/4 after fixes (cave moved onto a raised, levelled headland; door/zone id clash; autopilot waits for spike traps and coconuts by simulating the next second). Screens: terrain was invisible (wrong triangle winding, so the white "sand" was the water foam) → fixed; hair covered the eyes; parrot wings looked like a stick; HUD layer blocked all touches (CSS specificity) → fixed; chart was stretched and the cove X hid under the tag → aspect-correct chart lifted above the tag. Headless test ok:true. |
| movement | Movement + camera (Dec 15): Kai uses the shared gait solver (`src/world/gait.js`): walk vs run with hysteresis, stride × cadence = speed, wading = shorter high-knee steps, slope foot IK (pelvis drop, feet pitch), lean/bank; hips ±0.145 m with slimmer thighs (thighs touched before); stick tiers (walk up to 1.55 m/s); water slows by depth (to 32% at waist depth), deep water = tide sweep as designed; sub-stepped collisions. Camera: spring arm slides in front of palm trunks / rocks / posts, palm crowns between camera and Kai fade to a see-through ghost | `npm run sim`: 4/4. Headless test ok:true (expedition 1 won through the on-screen controls). Palm-camera test: before = trunk/signpost hid Kai in 3/3 spots, after = Kai visible in 3/3 (`media/movement/camera-palm-before-after.jpg`). |
