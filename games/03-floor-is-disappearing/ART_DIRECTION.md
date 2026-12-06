# Floor Is Disappearing — art direction

> Game 3 of 10. Look tier: **Roblox-inspired / party**. Direction (root `ART_DIRECTION.md` row 3):
> **toy-like cartoon game show**. Shares only technology with Games 1–2 (Vite, Capacitor, save,
> touch input plumbing, CI, sim tooling). Every visual, UI, font and sound element below is new.

## 1. Visual identity — "Saturday-night party show"
The player is a contestant on a loud, happy TV game show called **Floor Is Disappearing!**. Every
screen is framed like a broadcast: a live studio, a host, an audience, lower-third captions, a LIVE
bug, commercial breaks and a podium ceremony. The 3D look is **soft toy plastic and rubber**: rounded
tiles like foam play-mats, squishy bean contestants, inflatable pillars, and a giant **ball pit** below
the floor that eliminated contestants splash into. Nothing is dark or scary; danger reads as comedy.

**The one memorable thing:** the giant **buzzer button** (pink rubber dome on a yellow collar) that
starts every episode, and the **marquee light-bulb frame** around the show logo. Everything else stays
calm and disciplined around them.

## 2. World / setting — three sets of the show
| Set | Tiles | Mood |
|---|---|---|
| **Studio A: "Square Dance"** (episodes 1–4) | rounded square foam tiles, 9×9 | daytime studio, pink & yellow, audience stands, LED wall |
| **Studio B: "Hex Factor"** (episodes 5–8) | rounded hexagon tiles, later two floors stacked | evening show, toy-blue lighting, spotlight sweeps |
| **Rooftop: "Cloud Nine"** (episodes 9–12) | hexagons, two floors, wind | open-air rooftop special at golden hour, sky and clouds |

Architecture: a circular studio — tiered audience stands of bean fans (instanced, bobbing, waving),
an overhead lighting truss ring with spotlight cans and soft light cones, a curved LED wall that
shows the live "contestants left" count, inflatable striped pillars around the arena, confetti
cannons, the host's podium, and the ball pit (hundreds of coloured balls) under the floor.

## 3. Palette
| Token | Hex | Use |
|---|---|---|
| Studio pink | `#FF6FB5` | primary brand, buzzer, warnings start |
| Show yellow | `#FFD43B` | highlights, coins, collar, bulbs |
| Toy blue | `#4C8DFF` | Studio B, secondary UI accents |
| Grass | `#6BD36B` | "safe"/go, success marks |
| Cream | `#FFF7E8` | UI cards, captions |
| TV navy (ink) | `#16306E` | all UI text and the thick cartoon outline |

Warning tiles go cream → pink → white flash. No purple panels, no neon, no dark UI.

## 4. Characters / objects
- **Contestants:** original bean bodies (lathe-made, soft plastic with fresnel rim), big googly eyes
  that look where they walk, stubby arms and feet, blob shadow. Each wears a costume
  (pattern + hat): Bubblegum, Banana, Chef, Crown, Dino, Bee, Disco, Astro (8 in the Wardrobe).
- **Host "Benny Buzz":** a bean with a bow-tie and a microphone on a podium; talks in lower-thirds.
- **Audience:** ~200 instanced mini beans in show colours.
- **Coins:** yellow show tokens with a pink star emboss and a navy rim, spinning above tiles.
- **Tiles:** rounded foam pads with an inset ring and a dot; bounce tiles (green, spring icon) later.
- **Sweeper:** an inflatable striped pool-noodle arm that spins over the floor (Studio B+).

## 5. Lighting & camera
Bright studio key light from above-front, cool fill from the audience side, warm back light for
rim; plastic materials with specular and fresnel rim (no PBR metal). Soft light cones from the truss
sweep the arena. Camera: a **wide TV show camera** high behind the player with smooth follow and
swipe orbit; round starts use a crane sweep; eliminations get a **slow-motion REPLAY** angle; the win
cuts to a podium camera. Quality: Medium (default) renders at 1× CSS pixels with blob shadows; High
adds real shadow maps, 1.5× resolution and FXAA; Low uses 0.75× resolution and fewer audience/balls.

## 6. UI + typography
- **Fonts:** **Titan One** (display — logo, big numbers, captions) + **Baloo 2** (body/labels).
  Neither is used by any other game.
- **Components:** cream "caption cards" with a 3 px TV-navy outline and a hard navy offset shadow,
  slight tilt; marquee bulbs on the logo; the round **buzzer** as the primary action; episodes as
  **studio audience tickets** with notched edges; toggles as chunky rocker switches.
- **HUD (broadcast graphics):** top-left **LIVE ● bug + round counter**, top-centre the **contestant
  strip** (one face chip per contestant, crossed out when they fall), top-right a round **studio
  clock** for survival time, coins as a small token counter under it. Host tips appear as a
  lower-third bottom-centre.
- **Rating:** an **applause meter** (semicircle gauge with three zones: *Clap*, *Cheer*,
  *Standing ovation*) instead of stars. ★1 = win, ★2 = win + coin goal, ★3 = win + big coin goal.
- **Pause:** a **"We'll be right back"** commercial-break card.
- **Results:** win = 3D podium ceremony with confetti + a bottom lower-third banner "WINNER!" and the
  applause meter; lose = slow-mo replay of the fall + "ELIMINATED — you came 4th of 6".

### Wireframes (844×390)
```
MAIN MENU                                   EPISODE GUIDE (level select)
+--------------------------------------+    +--------------------------------------+
|(o o o o o o)          [coins] [⚙]    |    | < Back   EPISODE GUIDE     [coins]   |
|( FLOOR IS   )                        |    | [Square Dance][Hex Factor][Cloud 9]  |
|( DISAPPEARING!)   3D studio + beans  |    |  /ticket\ /ticket\ /ticket\ /ticket\  |
|(o o o o o o)                         |    |  | Ep 1 | | Ep 2 | | Ep 3 | | Ep 4 | |
|                                .--.  |    |  |meter | |meter | | lock | | lock | |
| [Episodes][Wardrobe][Rules]   (BUZZ) |    |  \_____/ \_____/ \_____/ \_____/   |
| > Benny: "Tonight: Ep 3, 6 beans"     |    |  host caption: what this episode adds|
+--------------------------------------+    +--------------------------------------+
HUD                                         RESULTS (win)
+--------------------------------------+    +--------------------------------------+
|LIVE● R2/3  (o)(o)(x)(o)(x)   (clock) |    |        3D podium, confetti           |
|                               ◎ 12   |    |                         (applause    |
|      3D arena, wide show camera      |    |                          meter dial) |
|                                      |    |======================================|
| (joy)                         (JUMP) |    | WINNER!  Ep 3 · 0:48 · 14 coins      |
|      [Benny: "Tiles flash first!"]   |    | [Studio] [Replay]        [Next ep ▶] |
+--------------------------------------+    +--------------------------------------+
```

## 7. Animation language
Everything **squashes and bounces**: UI cards pop in with overshoot and a small tilt, lower-thirds
wipe in from the left, the buzzer depresses and springs back, numbers "boing". In 3D: beans waddle
(squash on each step, arms swing), jump with stretch and a spin, flail when falling, wobble when
bumped; tiles shiver, flash and drop with a tumble; new floors pop up from the pit one ring at a
time; audience bobs and does a wave.

## 8. Sound identity
A bouncy game-show band made in Web Audio: walking bass, clap/snare, cheesy organ stabs and a
brass-like sting on round start / elimination / win. Crowd: filtered-noise cheers, "oohs" (formant
vowel), applause. SFX: rubbery boing jumps, squeaky footsteps, wood-block tick for tile warnings, a
plop + whoosh for collapse, a ball-pit splash, coin "ding-ding". Music intensity rises as the
floor shrinks and fewer contestants remain.

## 9. Unique mechanics
Last-bean-standing survival against AI contestants (not a course to the finish): tiles flash then
drop, tiles crack after being stepped on, the arena shrinks ring by ring, rounds with elimination
quotas, bouncy tiles, an inflatable sweeper, a second floor below, and wind gusts on the rooftop.
Contestants bump each other.

## 10. How it differs from the games already built
| | Lava Escape 3D | Ball Run 3D | **Floor Is Disappearing** |
|---|---|---|---|
| Genre feel | escape course | rolling race | TV party-show survival |
| World | volcanic islands / lava | sky / city tracks | a TV studio + ball pit |
| Hero | explorer / robot | a ball | squishy bean contestants + host |
| UI fonts | Lilita/Cinzel family | Luckiest Guy / Chakra Petch | Titan One + Baloo 2 |
| UI base | dark panels | dark panels / broadcast timing | cream caption cards, navy outline |
| Primary button | wide rounded PLAY | wide rounded PLAY / start lights | round rubber **buzzer** |
| Level select | grid of square cards | grid / list | audience **tickets** by studio set |
| Rating | stars | stars / medals | **applause meter** |
| Result | centred card | centred card / timing tower | 3D podium + lower-third banner |
| Pause | panel | panel | commercial-break card |
| Sound | synth / percussion | synthwave / rain | game-show band + crowd |
