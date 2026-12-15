# Movement research: making characters move believably in Babylon.js on Android

Research note, December 2026. Audience: the developer fixing movement in our six Babylon.js (v7/v8, WebGL, Capacitor Android) games.

## Symptoms we are fixing

| Symptom | Root cause (usually) | Section |
|---|---|---|
| Walk animation looks like a run | Cadence and swing amplitude too high for the ground speed; no separate walk gait | 3, 4 |
| Legs cross or collide when running | Feet placed on the body's centre line; no lateral foot offset; hip swing too large | 4, 5 |
| Foot sliding | Animation playback rate not tied to ground speed; planted foot not locked | 4, 5 |
| Walking through crates, rocks, blocks | No colliders on props, or a discrete position test that skips thin objects | 9 |
| Running on top of sea or lava | Water and lava treated as walkable ground; no depth-based slowdown or shore limit | 8 |

The common thread: **in good games, the animation follows what the body is physically doing, and the body is limited by the world.** Rockstar spends huge budgets on this. We can get most of the visible benefit with a few cheap rules.

---

## 1. Euphoria and active ragdolls (GTA IV, RDR, GTA V, RDR2)

**What it is.** Euphoria is NaturalMotion's animation middleware, which NaturalMotion describes as a "motion engine, human physics engine". It is based on *Dynamic Motion Synthesis*: a full simulation of the 3D character, "including body, muscles and motor nervous system". It creates reactions at runtime instead of playing canned clips, so the same scene plays out differently each time. GTA IV was the first Rockstar game to use it and Red Dead Redemption the second. Games on Rockstar's RAGE engine, including GTA V and RDR2, use it too, and Euphoria is integrated into RAGE's source code. NaturalMotion stopped licensing it in 2017.

**Why it looks real.** A plain ragdoll is a limp body with joints. An *active* ragdoll has motors on its joints that try to do something: keep balance, put a hand out, step to catch a fall, protect the head. The body still obeys momentum and contact, so a stumble on a kerb or a hit from a car looks like a person trying to recover, not like a puppet with cut strings. The realism comes from **intent plus physics**, not from either one alone.

Sources: [Euphoria (software), Wikipedia](https://en.wikipedia.org/wiki/Euphoria_(software)); [Rockstar Advanced Game Engine, Wikipedia](https://en.wikipedia.org/wiki/Rockstar_Advanced_Game_Engine); [Ragdoll physics, Wikipedia](https://www.wikipedia.org/wiki/Ragdoll_physics).

**Babylon.js on a phone.** A full active ragdoll (around 15 rigid bodies with motorised constraints per character) is too expensive and too fiddly for a mid-range phone in WebGL. Fake the *readable* part instead. On a hit or bump, play a short procedural stagger: offset the pelvis along the impact direction with a damped spring, tilt the spine away from the hit, and force one recovery step in that direction (see section 7). Keep a real ragdoll, if you want one at all, only for death or knock-out. You can approximate that with a few Havok bodies, or simply tween the bones to a "fallen" pose while the root slides to a stop with friction.

---

## 2. Physics-driven vs root-motion characters; RDR2's weighty controls

**Two models.**
- *Physics-driven / input-driven (kinematic)*: the code moves a capsule from player input, and the animation plays on top to match. This is responsive, and it is what most action games do.
- *Root motion*: the animation clip itself contains the forward travel of the root bone, and the engine moves the character by exactly that amount. Feet never slide because the movement *is* the animation. The cost is less responsiveness, because the clip decides when you can turn or stop.

**RDR2.** Rockstar leaned towards realism: dedicated start, stop and turn-in-place animations, realistic human acceleration, and visible momentum. Veteran animator Dan Lowe, analysing RDR2's systems, notes that the realistic model allows very high-quality animation "at the expense of game feel". He points out that shooters normally accelerate characters far faster than any human can, so realistic acceleration feels sluggish by comparison. Press coverage of Arthur's controls described the input lag as a deliberate choice to make the world feel weighty.

Sources: [An Analysis Of Animation Systems In Red Dead Redemption 2, Cartoon Brew](https://www.cartoonbrew.com/educational/an-analysis-of-animation-systems-in-red-dead-redemption-2-166968.html); [Red Dead Redemption 2's sluggish controls analysed, Push Square](https://www.pushsquare.com/news/2018/11/red_dead_redemption_2s_sluggish_controls_analysed); [The Problem With Red Dead Redemption 2, Screen Rant](https://screenrant.com/red-dead-redemption-2-problem-controls/).

**Babylon.js on a phone.** Use a **hybrid**. Input sets a *desired* velocity. The capsule's actual velocity approaches it through acceleration limits (section 6), and the animation is driven *from the actual velocity*, never from the input. This gives most of RDR2's weight without its lag. Add only two "weight" touches, both cheap:
- **Turn-in-place:** when stationary and the requested heading is more than about 90° away, rotate over about 0.3 s with a small step animation (or just two procedural foot shuffles) instead of snapping.
- **Stop:** when the input is released at run speed, decelerate over about 0.25 to 0.4 s and let the last step land before going idle.

Keep mobile controls snappier than RDR2's, because touch input is already imprecise.

---

## 3. Motion matching, blend trees, and walk/run hysteresis

**Motion matching.** Simon Clavet's GDC 2016 talk at Ubisoft Montreal (the *For Honor* team) replaced hand-built state machines with a search. Several minutes of motion capture go into the engine, with light markup. Every few frames, the runtime finds the frame in the database that best matches both the current pose and the *desired future trajectory*, then blends to it. The result is "almost indistinguishable from a raw mocap sequence" yet still responsive. Its cost is memory, which scales linearly with the amount of data. Daniel Holden's *Learned Motion Matching* (Ubisoft La Forge, SIGGRAPH 2020) replaces each stage of the algorithm with small neural networks, so no animation database has to stay in memory.

**Blend trees.** The older and still common approach. Clips are arranged by a parameter, usually speed (1D) or speed plus direction (2D). The runtime cross-fades the two nearest clips and **synchronises their phase**, so that the left foot hits the ground at the same normalised time in both. Without phase sync, blending a walk with a run gives scissoring legs.

**Hysteresis.** Do not switch gait at a single threshold, or the character flickers between walk and run at the boundary. Use two thresholds: switch to run above about 2.2 m/s, and back to walk below about 1.8 m/s.

Sources: [Motion Matching and The Road to Next-Gen Animation, GDC Vault](https://www.gdcvault.com/play/1022985/Motion-Matching-and-The-Road); [Learned Motion Matching, Ubisoft La Forge](https://www.ubisoft.com/en-us/studio/laforge/news/3NWqwcMU9lMfumgfPAEfka/learned-motion-matching); [Learned Motion Matching paper (PDF)](https://www.theorangeduck.com/media/uploads/other_stuff/Learned_Motion_Matching.pdf).

**Babylon.js on a phone.** Motion matching is overkill: we do not have a mocap database, and searching one costs CPU. Use a **1D blend over speed**:
- *Skeletal rigs (glTF):* play idle, walk and run `AnimationGroup`s together, all looping. Set each group's `weight` from speed every frame, so the weights sum to 1. Set each group's `speedRatio` so that their normalised phases stay aligned: scale every clip to a shared cycle time, derived from the current cadence. Weighted blending needs `scene.animationPropertiesOverride.enableBlending` or per-group weights. The forum threads below cover the common glTF pitfalls.
- *Procedural rigs (boxes and capsules):* there is nothing to blend. Compute one gait from a continuous `gaitBlend` (0 = walk, 1 = run) and lerp the gait parameters: swing amplitude, knee bend, flight phase, arm swing and torso lean.

Sources: [AnimationGroup API, Babylon.js typedoc](https://documentation-epx38z8s4-babylonjs.vercel.app/typedoc/classes/BABYLON.AnimationGroup); [Animation blending and weights using AnimationGroup, Babylon forum](https://forum.babylonjs.com/t/animation-blending-and-animation-weights-using-animationgroup/2533); [Blending two Mixamo animations, Babylon forum](https://forum.babylonjs.com/t/best-practice-to-interpolate-blend-two-different-character-animation-made-with-mixamo/50712).

---

## 4. Stride length × cadence = ground speed; foot locking

**The core equation.** `ground speed = step length × step frequency`. If the animation's step frequency and step length do not multiply out to the capsule's speed, the feet slide. Fast legs on a slow body is exactly the "walk that looks like a run" bug. Humans raise speed mainly by lengthening their stride at low speeds, then by raising cadence near the top end. Walking and running are also different gaits, not one gait played faster. A walk always has one foot on the ground and the body vaults over a stiff leg. A run has a flight phase with neither foot on the ground, bent knees and a forward lean.

**Reference numbers (adult human).**
- Preferred walking speed: about **1.1 to 1.65 m/s** (Wikipedia, *Preferred walking speed*). Design target: **1.3 to 1.4 m/s**.
- Walk-to-run transition: about **2.0 to 2.2 m/s** for adults (cited in the CADENCE-Kids analysis, PMC8629136).
- Cadence at the transition: about **140 to 143 steps/min (about 2.35 steps/s)** in the adult studies cited there.
- Normal walking cadence: about **1.8 to 2.0 steps/s**. This is a conventional design figure, consistent with the numbers above but not directly quoted in a source we fetched.
- Running cadence: rises with speed. Coaching literature commonly quotes about **160 to 180 steps/min (2.7 to 3.0 steps/s)** for jogging to fast running ([Nike, running cadence](https://www.nike.com/a/what-is-cadence-running); [University of Michigan Record, does running cadence matter](https://record.umich.edu/?p=47182)). Treat these as design guides, not lab data.

Implied step lengths: a walk at 1.4 m/s and 1.9 steps/s gives about **0.74 m per step**. A run at 3.5 m/s and 2.8 steps/s gives about **1.25 m per step**. Scale both by character height (leg length) for stylised characters.

**Foot locking.** While a foot is in its stance phase, its world position must not change. Record the world position at foot-down, and keep the foot there with IK until lift-off. The body moves past it. This alone removes most foot sliding.

Sources: [Preferred walking speed, Wikipedia](https://en.wikipedia.org/wiki/Preferred_walking_speed); [Preferred walk-to-run transition cadence, J Sports Sci 2020 (PMC8629136)](https://pmc.ncbi.nlm.nih.gov/articles/PMC8629136); [Transition from walking to running, Wikipedia](https://www.wikipedia.org/wiki/Transition_from_walking_to_running); [Preferred transition speed between walking and running, PubMed 16286854](https://pubmed.ncbi.nlm.nih.gov/16286854/).

**Babylon.js on a phone (the single biggest fix).** Drive the gait by **distance travelled, not by time**:
```js
// per frame
const speed = horizVel.length();
gaitBlend = hysteresis(speed, 1.8, 2.2, gaitBlend, dt);          // 0 walk .. 1 run, smoothed
const cadence = lerp(lerp(1.6, 2.0, clamp01(speed / 1.4)),       // steps/s
                     lerp(2.6, 3.0, clamp01((speed - 2.2) / 2)), gaitBlend);
const stepLen = Math.max(0.05, speed / cadence);                 // metres per step
phase += speed * dt / (2 * stepLen);                             // 1.0 = one full stride (L + R)
```
With this, phase only advances when the body moves, so the feet cannot slide at any speed. Then:
- **Skeletal clips:** set `animGroup.speedRatio = (speed / clipAuthoredSpeed)`, where `clipAuthoredSpeed` is the clip's stride distance divided by its duration (measure it once from the root or foot bones). Clamp the ratio to 0.6 to 1.6. Outside that range, change to a different gait instead of over-speeding the clip.
- **Procedural legs:** use `phase` for the foot swing. Swing amplitude comes from `stepLen`, not from a constant, and swing height is small for a walk (about 0.08 × leg length) and larger for a run.
- **Legs crossing:** give each foot target a **lateral offset of about 0.5 × hip width** from the centre line (slightly narrower when running, but never zero or negative). Clamp the thigh's sideways rotation (adduction) to a few degrees. Keep the stance and swing feet on their own side even during turns.

---

## 5. Foot IK on slopes and steps; pelvis lowering

**What engines do.** After the base pose is computed, raycast down from each foot. Move the foot target onto the hit point and rotate it to the surface normal. Solve a two-bone IK chain (thigh and shin) so the knee bends to reach it. Lower the pelvis by the amount needed for the *lower* foot to reach the ground, so that the higher leg is not over-compressed and the lower leg is not hyper-extended. Unreal's foot placement node exposes this explicitly as pelvis settings and pelvis height modes. Unity exposes the equivalent hook as `OnAnimatorIK` with `SetIKPosition` and `SetIKRotation`.

Sources: [Unreal FFootPlacementPelvisSettings](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/AnimationWarpingRuntime/FFootPlacementPelvisSettings?lang=en-US); [Unreal EPelvisHeightMode](https://dev.epicgames.com/documentation/unreal-engine/API/Plugins/AnimationWarpingRuntime/EPelvisHeightMode); [Unreal IK Rig](https://dev.epicgames.com/documentation/unreal-engine/ik-rig-in-unreal-engine?lang=en-US); [Unreal 4.26 IK setups](https://docs.unrealengine.com/4.26/AnimatingObjects/SkeletalMeshAnimation/IKSetups); [Unity MonoBehaviour.OnAnimatorIK](https://docs.unity3d.com/ScriptReference/MonoBehaviour.OnAnimatorIK.html); [Babylon BoneIKController typedoc](https://documentation-a5um7gq0g-babylonjs.vercel.app/typedoc/classes/BABYLON.BoneIKController); [BoneIKController .d.ts (v8.12.1)](https://app.unpkg.com/@babylonjs/core@8.12.1/files/Bones/boneIKController.d.ts).

**Babylon.js on a phone.**
- *Skeletal rigs:* `new BABYLON.BoneIKController(mesh, shinBone, { targetMesh, poleTargetMesh, poleAngle, bendAxis, slerpAmount })`, then `ikCtl.update()` each frame *after* the animation has been evaluated (for example in `scene.onBeforeRenderObservable`, after the animation step). Put the pole target in front of the knee so knees bend forward. Forum threads report pitfalls with glTF meshes, such as bone length and parent requirements. The bone needs a parent and a length above 0.
- *Procedural rigs:* write a **20-line analytic two-bone solver** using the law of cosines. With thigh length `a`, shin length `b`, and the clamped distance from hip to target `d` (`d ≤ a + b − ε`), the knee angle is `acos((a² + b² − d²) / 2ab)` and the hip offset angle is `acos((a² + d² − b²) / 2ad)`. Bend in the plane defined by the hip-to-target vector and the character's forward vector. This costs no allocations and is a handful of `Math` calls.
- *Ground query:* one ray per foot per frame is affordable for a single player character. For crowds and NPCs, sample a **heightfield function** (our terrain is usually procedural) instead of `scene.pickWithRay`, which tests meshes and is slow on phones. Restrict picks with a `predicate` to ground meshes only.
- *Pelvis:* `pelvisDrop = max(0, min(footL_dropNeeded, footR_dropNeeded))`, smoothed with a critically damped spring. Cap it at about 0.25 × leg length.

---

## 6. Leaning into turns, acceleration curves, weight

**What and why.** Real runners lean into a curve (the centripetal acceleration has to come from the feet), lean forward when accelerating and back when braking. Speed also never changes instantly. Rosen's GDC 2014 talk on Overgrowth is the classic indie reference: Overgrowth gets fluid, interactive motion from very few keyframes by blending poses procedurally, driven by the character's physical velocity and acceleration. The talk asks what the difference is between a playable character and a vehicle.

Sources: [Animation Bootcamp: An Indie Approach to Procedural Animation, GDC Vault](https://gdcvault.com/play/1020049/Animation-Bootcamp-An-Indie-Approach); [Video: An Indie Approach to Procedural Animation, Game Developer](https://gamedeveloper.com/design/video-an-indie-approach-to-procedural-animation); [Cartoon Brew RDR2 analysis](https://www.cartoonbrew.com/educational/an-analysis-of-animation-systems-in-red-dead-redemption-2-166968.html).

**Babylon.js on a phone.**
- **Acceleration:** `vel = moveTowards(vel, desiredVel, (accelerating ? accel : decel) * dt)`. Good starting values are accel about 8 m/s² for a walk and 10 to 14 m/s² for a run, and decel about 10 to 16 m/s². These are snappier than a real human, deliberately (see the Lowe quote in section 2).
- **Turning rate:** limit the yaw rate by speed: fast when slow (about 540°/s at idle or walk) and slower at full run (about 270°/s). This creates natural arcs instead of instant pivots.
- **Lean:** `leanRoll = clamp(k * speed * yawRate, ±12°)` (approximately lateral acceleration divided by g), and `leanPitch = clamp(k2 * forwardAccel, ±8°)`. Apply both to the spine or pelvis, not to the root (the root stays upright for collision). Smooth with a spring of about 8 to 12 Hz.
- **Weight cues:** a small vertical bob in sync with the gait phase (pelvis lowest just after foot contact), head stabilisation (counter-rotate the head a little so it stays level), and an arm swing opposite to the legs. All three are per-frame sine functions of `phase`.

---

## 7. Hit and bump reactions (stagger), procedural recoil

**What studios do.** Euphoria-era Rockstar games produce reactions physically (section 1). Lighter-weight games layer an *additive* hit clip or a procedural offset on top of locomotion, so the character flinches without stopping. Typical rules: a reaction scaled by impact strength, recovery with a damped spring, and a forced step if the push moves the centre of mass outside the base of support.

Sources: [Euphoria (software), Wikipedia](https://en.wikipedia.org/wiki/Euphoria_(software)); [Ragdoll physics, Wikipedia](https://www.wikipedia.org/wiki/Ragdoll_physics).

**Babylon.js on a phone.** When the player runs into a crate or rock, or is hit:
1. Remove the velocity component into the obstacle (the collision code does this; see section 9). Add a small rebound impulse of about 0.5 to 1.5 m/s along the contact normal.
2. Kick a spring: `hitOffset += normal * strength`, then integrate it as a critically damped spring back to zero over about 0.3 s. Apply it as spine pitch or roll away from the impact, plus a pelvis offset.
3. If the strength is above a threshold, play a "stumble": reduce max speed to about 40% for 0.3 to 0.5 s and force the next step in the push direction (move the swing foot target there).
4. **Recoil** for weapons uses the same pattern: an impulse to the upper-body pitch and the camera, recovered by a spring. It is cheap and reads well.

---

## 8. Water: wading, swimming, shore limits

**What Rockstar does.** In RDR2 and GTA V, water is a *volume* with depth, not a floor. Characters slow down progressively as water rises from ankle to waist, switch to a swim state once deep enough, and cannot walk across the surface. RDR2 additionally constrains where the player can go. Lava in our games is "deadly water": the same depth test applies, with damage or respawn instead of swimming. *(We found no primary Rockstar source describing the exact rules. This paragraph describes observable behaviour, so treat it as uncited.)*

**Babylon.js on a phone.** The sea-running bug happens because the water plane is a walkable mesh, or because ground height is taken as `max(terrain, water)`. Fix it like this:
- Ground height is **terrain only**. Water and lava are flat planes at `waterY`, are **excluded from ground picks and collisions** (`isPickable = false`, `checkCollisions = false`), and are only queried by height comparison.
- `depth = waterY − terrainY(x, z)`. Then: `speedMul = 1` for depth < 0.15 m; lerp down to 0.45 by about 0.9 m (wading; also shorten the step length and raise the knees); for depth > about 1.1 m (about 0.6 × character height), switch to swim (body horizontal, root at `waterY − 0.3`, swim speed about 1 m/s, no walk cycle).
- **Shore limit / lava:** if the game has no swimming, treat `depth > maxWadeDepth` (or *any* lava depth) as a wall. Clamp the movement so the player cannot enter. Optionally add a soft push-back and an "edge" animation. Use the same swept-movement code as for solid colliders (section 9), with the shoreline as a height-field barrier.
- Spawn splash particles in sync with foot contacts when depth > 0. This is very cheap and sells the wading.

---

## 9. Collision: capsule controllers, swept tests, depenetration, step-up, sliding

**What it is.** Almost every 3D action game moves the player as a **kinematic capsule** (a "character controller"), not as a rigid body. Each frame it (a) sweeps the capsule along the desired motion, (b) stops at the first contact, (c) removes the velocity component into the surface and **slides** along it, repeating a few times (Babylon's Havok controller defaults to `maxCastIterations = 10`), (d) **steps up** small ledges below a step height, (e) refuses slopes above a limit, and (f) **depenetrates** if it starts inside something. Unity's documentation gives practical numbers: step offset 0.1 to 0.4 m for a 2 m human, and skin width about 10% of the radius (more than 0.01). Too small a skin width makes the character stick, and a larger one reduces jitter.

**Tunnelling** happens when a fast object moves past a thin obstacle between two discrete steps. Erin Catto's GDC 2013 talk lists the fixes: thicker geometry and speed limits; speculative contacts; time of impact (sweep to the first contact time); conservative advancement; and **sub-stepping**, which removes hitching but costs CPU.

Sources: [Unity Character Controller component reference](https://docs.unity.com/en-us/engine/6000.7/manual/physics-section/physics-overview/character-control-section/class-character-controller); [Unity Character Controller package: step handling](https://docs.unity3d.com/Packages/com.unity.charactercontroller@1.1/manual/step-handling.html); [Rapier character controller guide](https://rapier.rs:443/docs/user_guides/rust/character_controller); [Erin Catto, Continuous Collision, GDC 2013 (PDF)](https://box2d.org/files/ErinCatto_ContinuousCollision_GDC2013.pdf); [Babylon PhysicsCharacterController .d.ts (v8.12.1)](https://app.unpkg.com/@babylonjs/core@8.12.1/files/Physics/v2/characterController.d.ts); [Babylon forum: Havok physics character controller](https://forum.babylonjs.com/t/havok-physics-character-controller/49419); [Babylon forum: Physics character controller](https://forum.babylonjs.com/t/physics-character-controller/55265).

**Babylon.js on a phone.** For small arcade games, our own JS sim is enough and costs almost nothing:
1. **Give every prop a collider at spawn.** Crates and blocks get an AABB. Rocks, trees and barrels get a vertical cylinder (a circle in XZ plus a height). Store them in a uniform **spatial grid** (for example 4 m cells), so each query only checks nearby props. Missing colliders are bug #1, so audit every prop factory.
2. **Player = vertical capsule**, approximated as a circle of radius `r` in XZ (plus a height range for jumping or stepping). Circle-vs-AABB and circle-vs-circle are each a few lines.
3. **Sub-step the move** so no step travels further than `r * 0.5`: `n = ceil(|v·dt| / (0.5 r))`, capped at about 8. For each sub-step: move, find overlaps, **push out along the minimum-penetration normal** (depenetration), and remove the velocity component into that normal (sliding). This fixes tunnelling for anything the player can reach.
4. **Step-up:** if the blocking collider's top is no higher than `stepHeight` (about 0.3 to 0.4 m for a human-scale character) above the feet, raise the player onto it instead of blocking. Otherwise slide.
5. **Edge sliding / corner snag:** after the push-out, if the remaining speed is small and the input still points into the wall, project the input onto the wall tangent so the player glides round corners.
6. Babylon's built-in `mesh.moveWithCollisions` (ellipsoid vs mesh triangles) works, but it tests real geometry and becomes slow with many props on phones. Prefer the grid sim above.
7. **Havok `PhysicsCharacterController`** (Babylon 7.x and later; constructor `(position, {capsuleHeight, capsuleRadius}, scene)`, with `checkSupport()`, `calculateMovement()`, `setVelocity()` and `integrate()` per frame; `maxSlopeCosine` defaults to 0.5, that is 60°) is the right choice only if a game already needs Havok for rigid-body props, such as pushable crates, ragdolls or stacking. See section 11 for size.

---

## 10. Camera: soft follow, collision, look-ahead (brief)

Good third-person cameras: follow with **damping** (springs, not rigid parenting), **look ahead** in the movement direction, keep the line of sight clear (pull in or fade occluders), change distance or FOV with pitch and speed, and always let player input override automation. John Nesky's "50 Game Camera Mistakes" (GDC 2014) is the standard checklist.

Sources: [50 Game Camera Mistakes, GDC Vault](https://gdcvault.com/play/1020460/50-Camera); [Video: 50 common game camera mistakes, Game Developer](https://gamedeveloper.com/design/video-50-common-game-camera-mistakes----and-how-to-fix-them); [Six ingredients for a dynamic third person camera, Unreal Engine blog](https://www.unrealengine.com/tech-blog/six-ingredients-for-a-dynamic-third-person-camera).

**Babylon.js on a phone.** Use an `ArcRotateCamera` or `UniversalCamera`, and set its target yourself each frame: `target = lerp(target, playerPos + vel * 0.25 + up * 1.2, 1 − exp(−6 dt))`. Smooth the yaw towards the movement heading only while the player is not touching the camera. For occlusion, cast one ray from the target to the camera (pick-predicate limited to large props) and pull the camera in, or set the blocking prop's `visibility` to 0.3. Avoid per-frame multi-ray occlusion on phones. Camera smoothing also hides small remaining animation errors, so tune the camera last.

---

## 11. Libraries and skills considered

- **@babylonjs/havok** (Havok for the Web, Babylon's Physics V2 backend; usage: `const hk = await HavokPhysics(); scene.enablePhysics(gravity, new HavokPlugin(true, hk))`). Commonly described as MIT-licensed. *We could not confirm the licence or the WASM size from the npm or README pages we fetched, so check `node_modules/@babylonjs/havok/package.json` and the `.wasm` file size before adopting it (the brief estimates about 2 MB).* **Verdict: not worth it for movement alone.** A JS capsule-vs-AABB/cylinder sim with sub-stepping (section 9) solves our tunnelling for under 200 lines, with no async WASM start-up and no extra download in the APK. Adopt Havok only in a game that needs real rigid-body interaction (pushable or stackable crates, ragdolls, vehicles); in that game, use `PhysicsCharacterController` for the player. Sources: [npm @babylonjs/havok](https://www.npmjs.com/package/@babylonjs/havok); [Havok README (jsDelivr)](https://cdn.jsdelivr.net/npm/@babylonjs/havok@1.3.12/README.md); [Using Havok and the Havok Plugin, Babylon docs](https://documentation-epx38z8s4-babylonjs.vercel.app/features/featuresDeepDive/physics/havokPlugin).
- **Babylon `BoneIKController`** (built into `@babylonjs/core`, Apache-2.0 like the rest of Babylon.js). Two-bone IK with a pole target. **Use it for skeletal (glTF) characters.** For procedural box or capsule rigs, the analytic law-of-cosines solver in section 5 is simpler and allocation-free. Sources: [typedoc](https://documentation-a5um7gq0g-babylonjs.vercel.app/typedoc/classes/BABYLON.BoneIKController); [forum: walking animation with BoneIKController](https://forum.babylonjs.com/t/working-with-boneikcontroller-to-create-a-walking-animation-with-readyplayerme-avatars/37071).
- **Babylon `PhysicsCharacterController`** (Physics V2, requires Havok). See section 9. Same verdict as Havok.
- **github.com/anthropics/skills.** Our WebFetch of the [repository page](https://github.com/anthropics/skills) was blocked, so **we could not verify its licence**. Check the repo's LICENSE file and per-skill licence notes directly before copying anything. A [Context7 mirror](https://context7.com/anthropics/skills) lists skills such as pdf, skill-creator, mcp-builder, claude-api and web-artifacts-builder. Third-party listings also show an [algorithmic-art](https://mcpservers.org/agent-skills/anthropic/algorithmic-art) skill. **None of them covers game animation, locomotion or physics**, so none is relevant to this work. Not adopted.
- **Motion matching / learned motion matching.** Not adopted: these need a mocap database and CPU or ML budget that we do not have. Speed-indexed blending with phase sync (section 3) gives most of the benefit.
- **Euphoria.** Proprietary, and no longer licensed since 2017. We imitate only its readable effects (section 7).

---

## 12. What we adopted in this repo (Dec 15 2026 run)

One shared piece of **technology** (not art): `tools/shared/gait.js`, a procedural gait solver that each
character game copies into its own `src/` and maps onto its own rig. Every game keeps its own look.

| Technique | Where | Values |
|---|---|---|
| Distance-driven gait phase (stride × cadence = speed) | `gait.js` `Gait.update()`; Games 3, 5, 6 | cadence from human data (walk 0.95 + 0.65·v steps/s, run 2.35 + 0.12·v) scaled by √(0.9 m / leg length); step length = speed ÷ cadence |
| Walk↔run hysteresis | `gait.js` (Froude number 0.55 on / 0.38 off ≈ 2.2 / 1.8 m/s for a human leg); Game 1 `rig.js` (Jog from 2.2 m/s, back to Walk below 1.8; Sprint from 5.2, back below 4.6) | one gait at a time, cross-faded in ~0.15 s (no 50/50 walk+jog blends) |
| Stick tiers (walk / jog / run) | Games 1, 3, 5 `game.js` `stickTiers()`; Game 6 `physics.js` `stickSpeed()` | first 55 % of the stick = calm walk up to ~1.5 m/s, the rest ramps to the full run; the autopilot keeps raw input |
| Separate walk and run shapes | `gait.js` | duty factor 0.62 walk / 0.38 run (flight phase), swing knee ~60° walk, up to ~100° run, inverted-pendulum hip in a walk, low-at-mid-stance hip in a run |
| Legs in their own lanes | Game 5 hips ±0.135 m (boots 0.19 wide), Game 6 hips ±0.145 m with slimmer thighs, Game 3 feet ±0.17 m; `gait.js` rolls the swing leg slightly OUTWARD only | nothing ever adducts across the centre line |
| Foot locking during stance | `gait.js`: stance foot moves in a straight line under the hip, hip angle = asin(x / leg) | Game 3 feet follow the same virtual leg (0.42 m) |
| Cheap foot IK + pelvis drop on slopes | `gait.js` `slope` option; Game 6 passes the terrain slope along Kai's facing | pelvis drops by ¦slope¦ × half step × 0.6, feet pitch to the ground, uphill knee bends more |
| Lean with speed and acceleration, bank into turns | `gait.js` | lean 0.04–0.18 rad + accel/40; roll = yaw-rate × speed × 0.035 (max 0.3 rad); pelvis twist with the forward leg |
| Bump stagger | Game 3 bean view (wobble + lean back while `stagger`); Games 1/5 keep their stumble/knock-back | — |
| Colliders on all props | Game 1 `course.js` `propBoxes()`: waystones, level-1 camp crates, chapter shrines (cairn, gate pillars, altar steps, guardians); Games 2, 4, 6 audited (already matched) | the runner used to run straight through the crates and shrine stones |
| Sub-stepped (swept) movement | Games 1, 5 `physics.js` (sub-steps of ≤ 0.2 m), Game 6 `physics.js` (≤ 40 % of the radius per step) | a 40 m/s fall used to move 0.67 m per tick, more than a slab is thick |
| Water as a depth volume | Game 6: speed × (1 − depth) down to 0.32 at waist depth, wading gait (shorter, higher-kneed steps, lean), deep water = the tide sweeps Kai back to the checkpoint (the game's design); Game 1 lava kills as designed; Game 4 ball sinks in ponds (already) | — |
| Camera spring arm + foliage fade | Game 6 `game.js` `_camBlock()` (camera slides in front of trunks, rocks, posts) and `scenery.fadeCrowns()` (palm crowns between camera and Kai fade to a see-through ghost) | — |
| Havok / PhysicsCharacterController | **not used**: our own pure-JS sims also drive the Node level simulations and CI autopilots, and the ~2 MB wasm is not worth it for kinematic characters | — |

Testing tool: `tools/movement-lab.mjs <game> <out>` (adapters in `tools/movement-lab/`) records frame-stepped,
side-on close-up clips (walk, run, turn, stop, jump, land, wall bump, slope, shore) and contact sheets, for
before/after review frame by frame. Clips are in each game's `media/movement/`.

---

### Notes on sourcing

Every link above was returned by a web search or fetched during this research. Some were seen only in search results and not read in full: the Unity OnAnimatorIK and step-handling pages, the Rapier guide, the Unreal pages, the Nike and UMich cadence articles, and the forum threads. Two pages were blocked during fetching: the Wikipedia *Transition from walking to running* article (its numbers here come from PMC8629136 instead) and the anthropics/skills GitHub page. Running cadence figures and walking cadence of 1.8 to 2.0 steps/s are design guides, not values read from a primary study.
