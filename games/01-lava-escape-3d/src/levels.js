// Hand-designed levels. Each level is a list of steps along a climbing path (+z forward, +y up).
// A step is placed relative to the previous platform: `g` = edge-to-edge gap in z, `x` = sideways
// shift, `y` = height change. Every level introduces one new idea (see `tag`) and mixes it with what
// came before, so the curve goes: run & jump -> crumbling tiles -> drifting islands -> spinners ->
// pushers -> bounce pads -> sprint jumps -> combinations.
//
// Jump physics (physics.js): gravity 30, jump 11 m/s, run 6.5, sprint 9.6, bounce pad 17 m/s.
// Comfortable running gap <= 3.0 m (+0.6 m up), hard <= 3.6 m. Sprint gaps 4.4–5.2 m (flat/down).

export const LEVEL_COUNT = 30;

// Story chapters (3 x 10 levels), each a different area of the volcano.
export const CHAPTERS = [
  { num: 1, name: 'Ember Shore', sub: 'The beach camp is gone. Climb!', from: 1, to: 10, color: '#ff8a3d' },
  { num: 2, name: 'Ash Canyons', sub: 'Deep canyons full of smoke and blades', from: 11, to: 20, color: '#b06cff' },
  { num: 3, name: 'Inferno Peak', sub: 'The summit, the balloon, the way home', from: 21, to: 30, color: '#ff4f6b' },
];
export const chapterOf = (n) => CHAPTERS[Math.min(2, Math.floor((n - 1) / 10))];

const DEF = {
  slider: [3.1, 3.1, 1.0], twin: [7.6, 7.6, 1.4], sink: [3.0, 3.0, 1.1],
  static: [3.6, 3.6, 1.3], collapse: [2.7, 2.7, 1.0], moving: [3.1, 3.1, 1.0], elevator: [3.2, 3.2, 1.0],
  spinner: [7.6, 7.6, 1.4], pusher: [4.6, 8.0, 1.3], bounce: [3.2, 3.2, 1.2], checkpoint: [5.2, 5.2, 1.6],
};

// step helpers ---------------------------------------------------------------
const st = (g, x, y, o = {}) => ({ t: 'static', g, x, y, ...o });
const cr = (g, x, y, o = {}) => ({ t: 'collapse', g, x, y, ...o });
const mv = (g, x, y, o = {}) => ({ t: 'moving', g, x, y, amp: 1.8, spd: 0.9, ...o });
const el = (g, x, y, o = {}) => ({ t: 'elevator', g, x, y, amp: 1.0, spd: 0.8, ...o });
const sp = (g, x, y, o = {}) => ({ t: 'spinner', g, x, y, spd: 1.1, ...o });
const pu = (g, x, y, o = {}) => ({ t: 'pusher', g, x, y, spd: 1.5, ...o });
const bo = (g, x, y, o = {}) => ({ t: 'bounce', g, x, y, ...o });
const cp = (g, x, y, o = {}) => ({ t: 'checkpoint', g, x, y, ...o });
const sl = (g, x, y, o = {}) => ({ t: 'slider', g, x, y, amp: 0.9, spd: 0.8, ...o });
const tw = (g, x, y, o = {}) => ({ t: 'twin', g, x, y, spd: 0.9, ...o });
const sk = (g, x, y, o = {}) => ({ t: 'sink', g, x, y, sink: 0.8, ...o });
const PI = Math.PI;

export const LEVELS = [
  {
    name: 'Ember Steps', tag: 'Run, jump and beat the lava', biome: 0, lava: { delay: 3.2, time: 30 },
    hints: [[0, 'Drag left side to run · tap JUMP'], [5, 'Coins in the air show the jump'], [9, 'Almost there — reach the flag!']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1, w: 4.2 }),
      st(2.0, 1.4, 0.4, { arc: 1 }),
      st(2.2, -1.4, 0.5, { line: 2 }),
      st(2.0, 0, 0.6, { w: 5.2, d: 2.8, line: 3 }),
      st(2.4, 1.6, 0.3, { arc: 1 }),
      cp(2.2, 0, 0.5),
      st(2.4, -1.6, 0.6, { arc: 1 }),
      st(2.4, 0, 0.6, { w: 3.0, d: 3.0, gem: 1 }),
      st(2.6, 1.6, 0.2, { arc: 1 }),
      st(2.4, 0, 0.7, { line: 2 }),
      st(2.6, -1.2, 0.5, { arc: 1, gem: 1 }),
    ],
  },
  {
    name: 'Crumble Bridge', tag: 'NEW: orange tiles crumble — keep moving!', biome: 0, lava: { delay: 3.0, time: 31 },
    hints: [[0, 'Orange tiles crumble a moment after you land'], [6, 'Don\'t stop on the cracks!']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      cr(1.5, 0, 0.2, { coins: 1 }),
      cr(1.5, 0.9, 0.2, { coins: 1 }),
      cr(1.5, -0.9, 0.2, { gem: 1 }),
      st(1.8, 0, 0.4, { line: 2 }),
      cp(2.2, 1.2, 0.4),
      st(2.4, -1.0, 0.6, { arc: 1 }),
      cr(1.7, 0.6, 0.3, { coins: 1 }),
      cr(1.7, 1.2, 0.3, { coins: 1 }),
      cr(1.7, 0, 0.3, { gem: 1 }),
      st(2.2, -1.4, 0.5, { arc: 1 }),
      cr(2.0, 0, 0.4, { coins: 1 }),
      st(2.2, 1.2, 0.5, { line: 2 }),
    ],
  },
  {
    name: 'Drifting Isles', tag: 'NEW: blue islands drift — time your jump', biome: 0, lava: { delay: 3.0, time: 33 },
    hints: [[0, 'Blue islands drift — jump when they come close'], [6, 'Purple lifts go up and down']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      mv(2.0, 0, 0.2, { amp: 1.5, spd: 0.8, coins: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
      mv(2.0, 0, 0.3, { amp: 1.9, spd: 0.9, gem: 1 }),
      mv(1.8, 0, 0.2, { amp: 1.7, spd: 1.0, ph: PI }),
      cp(2.0, 0, 0.4),
      el(2.0, 1.0, 0.2, { amp: 1.0, spd: 0.8, coins: 1 }),
      st(2.0, -1.0, 1.0, { arc: 1 }),
      mv(2.0, 0, 0.2, { amp: 2.0, spd: 1.0, coins: 1 }),
      cr(1.8, 1.0, 0.3, { coins: 1 }),
      mv(2.0, -1.0, 0.3, { amp: 1.9, spd: 1.1, gem: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Spinner Gardens', tag: 'NEW: spinning bars — hop over them', biome: 0, lava: { delay: 2.8, time: 36 },
    hints: [[0, 'Jump over the spinning bar as it sweeps by'], [5, 'Checkpoint! The lava resets below it if you fall']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      sp(2.0, 0, 0.3, { spd: 0.9, ring: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
      cr(1.8, 1.2, 0.3, { coins: 1 }),
      sp(2.0, -0.6, 0.3, { spd: -1.2, gem: 1 }),
      cp(2.0, 0, 0.4),
      st(2.4, 1.4, 0.5, { arc: 1 }),
      mv(2.0, 0, 0.3, { amp: 1.8, spd: 1.0, coins: 1 }),
      sp(2.0, 0, 0.3, { spd: 1.5, ring: 1 }),
      st(2.4, -1.0, 0.5, { arc: 1 }),
      cr(1.8, 0.8, 0.3, { gem: 1 }),
      st(2.2, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Pusher Pass', tag: 'NEW: stone pushers shove you sideways', biome: 0, lava: { delay: 2.6, time: 36 },
    hints: [[0, 'Stone pushers slide across — slip past behind them'], [6, 'Ride the lift up']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      pu(2.0, 0, 0.3, { spd: 1.3, coins: 1 }),
      st(2.0, 0, 0.4, { arc: 1 }),
      el(2.0, -1.0, 0.0, { amp: 1.1, spd: 0.9, coins: 1 }),
      st(2.0, 1.0, 1.1, { line: 2 }),
      pu(2.0, 0, 0.3, { spd: 1.6, gem: 1 }),
      cp(2.0, 0, 0.4),
      sp(2.0, 0, 0.3, { spd: 1.3, ring: 1 }),
      cr(1.8, 1.0, 0.3, { coins: 1 }),
      pu(2.0, 0, 0.3, { spd: 1.9, coins: 1 }),
      st(2.2, -1.2, 0.4, { arc: 1 }),
      mv(2.0, 0, 0.3, { amp: 2.0, spd: 1.1, gem: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Bounce Caldera', tag: 'NEW: pink pads launch you sky-high', biome: 1, lava: { delay: 2.6, time: 30 },
    hints: [[0, 'Land on a pink pad to bounce up the cliffs'], [7, 'Bounce, then steer onto the ledge']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      bo(2.0, 0, 0.2, { coins: 1 }),
      st(1.8, 0, 3.4, { line: 2, column: 1 }),
      st(2.2, 1.2, 0.4, { arc: 1 }),
      bo(2.0, 0, 0.2),
      st(1.8, -1.0, 3.4, { line: 2, gem: 1 }),
      cp(2.0, 0, 0.4),
      cr(1.8, 1.0, 0.3, { coins: 1 }),
      sp(2.0, 0, 0.3, { spd: 1.3, ring: 1 }),
      bo(2.0, 0, 0.2, { coins: 1 }),
      st(1.8, 0, 3.4, { arc: 0, line: 2 }),
      mv(2.0, 0, 0.3, { amp: 2.0, spd: 1.0, gem: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Sprint Canyon', tag: 'NEW: long gaps — hit SPRINT first', biome: 1, lava: { delay: 2.4, time: 33 },
    hints: [[0, 'Big gap ahead: tap SPRINT, then jump at the edge'], [6, 'Sprint across the canyon!']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1, w: 3.4, d: 5.0 }),
      st(4.5, 0, -0.3, { arc: 1, sprint: 1, d: 4.2 }),
      st(2.0, 1.2, 0.4, { line: 2 }),
      mv(2.0, 0, 0.3, { amp: 1.8, spd: 1.0, coins: 1 }),
      st(2.0, 0, 0.3, { d: 5.0, line: 2 }),
      st(4.7, -0.8, -0.2, { arc: 1, sprint: 1, gem: 1, d: 4.2 }),
      cp(2.0, 0, 0.4),
      sp(2.0, 0, 0.3, { spd: 1.4, ring: 1 }),
      st(2.0, 0, 0.3, { d: 5.0, line: 2 }),
      st(4.9, 1.0, -0.3, { arc: 1, sprint: 1, d: 4.2 }),
      cr(1.8, 0, 0.3, { coins: 1 }),
      cr(1.8, -1.0, 0.3, { gem: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Molten Maze', tag: 'Everything at once — stay calm', biome: 1, lava: { delay: 2.2, time: 38 },
    hints: [[0, 'Crumble, drift and spin — keep your rhythm']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      cr(1.6, 1.0, 0.2, { coins: 1 }),
      cr(1.6, 0, 0.2, { coins: 1 }),
      mv(2.0, -1.0, 0.3, { amp: 2.0, spd: 1.1, gem: 1 }),
      sp(2.0, 0, 0.3, { spd: 1.6, ring: 1 }),
      cp(2.0, 0, 0.4),
      pu(2.0, 0, 0.3, { spd: 2.0, coins: 1 }),
      el(2.0, 1.0, 0.0, { amp: 1.2, spd: 1.0 }),
      st(2.0, 0, 1.2, { arc: 1 }),
      bo(2.0, -1.0, 0.2, { coins: 1 }),
      st(1.8, 0, 3.4, { line: 2, gem: 1 }),
      cp(2.0, 0, 0.3),
      cr(1.6, 1.0, 0.2, { coins: 1 }),
      sp(2.0, 0, 0.3, { spd: -1.8, ring: 1 }),
      mv(2.0, 0, 0.3, { amp: 2.2, spd: 1.2, coins: 1 }),
      st(2.0, -1.0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Inferno Run', tag: 'Faster lava — no time to waste', biome: 1, lava: { delay: 2.0, time: 38 },
    hints: [[0, 'The lava is fast now. Go go go!']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1, d: 5.0 }),
      st(4.6, 0, -0.2, { arc: 1, sprint: 1, d: 4.2 }),
      bo(2.0, 1.0, 0.2, { coins: 1 }),
      st(1.8, 0, 3.4, { line: 2 }),
      mv(2.0, -1.0, 0.3, { amp: 2.2, spd: 1.3, gem: 1 }),
      sp(2.0, 0, 0.3, { spd: 1.8, ring: 1 }),
      cp(2.0, 0, 0.4),
      pu(2.0, 0, 0.3, { spd: 2.1, coins: 1 }),
      cr(1.6, 1.0, 0.2, { coins: 1 }),
      cr(1.6, 0, 0.2, { coins: 1 }),
      el(2.0, -1.0, 0.0, { amp: 1.2, spd: 1.1, gem: 1 }),
      st(2.0, 0, 1.2, { d: 5.0, arc: 1 }),
      st(4.8, 1.0, -0.3, { arc: 1, sprint: 1, d: 4.2 }),
      cp(2.0, 0, 0.3),
      sp(2.0, 0, 0.3, { spd: -2.0, ring: 1 }),
      mv(2.0, 0, 0.3, { amp: 2.2, spd: 1.4, coins: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
  {
    name: 'Noor\'s Lookout', tag: 'Noor is waiting at the top!', biome: 1, lava: { delay: 2.0, time: 60 },
    hints: [[0, 'Final climb! Everything you learned, all at once'], [12, 'I can see Noor waving!']],
    steps: [
      st(1.8, 0, 0.3, { arc: 1 }),
      cr(1.6, 1.0, 0.2, { coins: 1 }),
      mv(2.0, 0, 0.3, { amp: 2.0, spd: 1.2, coins: 1 }),
      sp(2.0, -0.6, 0.3, { spd: 1.7, ring: 1 }),
      bo(2.0, 0, 0.2, { coins: 1 }),
      st(1.8, 1.0, 3.4, { line: 2, gem: 1, d: 5.0 }),
      st(4.6, 0, -0.3, { arc: 1, sprint: 1, d: 4.2 }),
      cp(2.0, 0, 0.3),
      pu(2.0, 0, 0.3, { spd: 2.2, coins: 1 }),
      el(2.0, 1.0, 0.0, { amp: 1.2, spd: 1.2 }),
      st(2.0, 0, 1.2, { arc: 1 }),
      cr(1.6, -1.0, 0.2, { coins: 1 }),
      cr(1.6, 0, 0.2, { gem: 1 }),
      sp(2.0, 0, 0.3, { spd: -2.0, ring: 1 }),
      cp(2.0, 0, 0.3),
      mv(2.0, 1.0, 0.3, { amp: 2.2, spd: 1.4, coins: 1 }),
      bo(2.0, 0, 0.2),
      st(1.8, -1.0, 3.4, { line: 2, d: 5.0 }),
      st(4.8, 0, -0.3, { arc: 1, sprint: 1, gem: 1, d: 4.2 }),
      pu(2.0, 0, 0.3, { spd: 2.4, coins: 1 }),
      st(2.0, 0, 0.4, { line: 2 }),
    ],
  },
];


// ---------------------------------------------------------------------------------------------
// Chapters 2 and 3 (levels 11-30): designed from a short brief per level by a seeded level
// designer. `focus` = the idea this level is about; every unlocked idea can still appear.
// Difficulty dial D = (n-1)/29 widens gaps, shrinks islands and speeds hazards up level by level.
const MORE = [
  // Chapter 2: Ash Canyons
  { name: 'Ash Gate', tag: 'Chapter 2 — into the canyons', focus: ['collapse', 'moving'], hints: [[0, 'Smoky canyons ahead. Keep your rhythm!']] },
  { name: 'Twin Blades', tag: 'NEW: twin spinners — two bars, one hop', focus: ['twin', 'twin', 'static'], hints: [[0, 'Twin spinners have TWO bars — jump the first, watch the second']] },
  { name: 'Cinder Steps', tag: 'Crumble chains and drifting isles', focus: ['collapse', 'moving', 'twin'], hints: [[0, 'Long crumble chains — don\'t stop!']] },
  { name: 'Smoke Bridge', tag: 'Pushers and spinners together', focus: ['pusher', 'spinner', 'twin'], hints: [[0, 'Slip past the pushers, hop the blades']] },
  { name: 'Sliding Stones', tag: 'NEW: teal stones slide to and fro', focus: ['slider', 'slider', 'static'], hints: [[0, 'Teal stones slide towards you and away — jump when they come close']] },
  { name: 'Canyon Drift', tag: 'Every island is on the move', focus: ['slider', 'moving', 'elevator'], hints: [[0, 'Nothing stands still here!']] },
  { name: 'Blade Alley', tag: 'Faster blades, smaller islands', focus: ['twin', 'pusher', 'spinner'], hints: [[0, 'The blades are faster now — time it!']] },
  { name: 'Hot Springs', tag: 'Bounce pads and lifts up the cliffs', focus: ['bounce', 'elevator', 'slider'], hints: [[0, 'Bounce and ride your way up']] },
  { name: 'Broken Arches', tag: 'Sprint gaps over the deep canyon', focus: ['sprint', 'collapse', 'twin'], hints: [[0, 'Big gaps — remember SPRINT!']] },
  { name: 'Bilal\'s Ledge', tag: 'Bilal is stuck on the far ledge!', focus: ['twin', 'slider', 'sprint', 'bounce'], hints: [[0, 'Bilal is on the ledge at the end — go!']], long: 1 },
  // Chapter 3: Inferno Peak
  { name: 'Red Slopes', tag: 'Chapter 3 — climb the burning peak', focus: ['moving', 'twin', 'collapse'], hints: [[0, 'The peak! The old balloon is up there somewhere']] },
  { name: 'Sinking Stones', tag: 'NEW: grey stones sink into the lava', focus: ['sink', 'sink', 'static'], hints: [[0, 'Grey stones sink when you stand on them — keep moving!']] },
  { name: 'Magma Stairs', tag: 'Sinking stones and crumble tiles', focus: ['sink', 'collapse', 'elevator'], hints: [[0, 'Everything is falling or sinking — be quick']] },
  { name: 'Fire Garden', tag: 'Blades among sliding stones', focus: ['twin', 'slider', 'spinner'], hints: [[0, 'Watch the blades AND the sliding stones']] },
  { name: 'Ashfall Run', tag: 'Sprint over sinking stones', focus: ['sprint', 'sink', 'moving'], hints: [[0, 'Sprint, jump, don\'t look back!']] },
  { name: 'Quake Steps', tag: 'Pushers on a shaking mountain', focus: ['pusher', 'sink', 'twin'], hints: [[0, 'The mountain is shaking — hurry!']] },
  { name: 'Molten Spiral', tag: 'Bounce up the spiral', focus: ['bounce', 'elevator', 'sink', 'slider'], hints: [[0, 'Up, up, up the spiral!']] },
  { name: 'The Last Bridge', tag: 'A long bridge of drifting stones', focus: ['slider', 'moving', 'sink', 'collapse'], hints: [[0, 'The last bridge before the crater wall']], long: 1 },
  { name: 'Crater Wall', tag: 'Everything you learned — fast', focus: ['twin', 'pusher', 'sprint', 'bounce', 'sink'], hints: [[0, 'Almost at the summit!']], long: 1 },
  { name: 'Summit Escape', tag: 'Reach the balloon and fly home!', focus: ['twin', 'slider', 'sink', 'sprint', 'bounce', 'pusher'], hints: [[0, 'The balloon is at the top. This is it!']], long: 2 },
];

const UNLOCK = { static: 1, collapse: 2, moving: 3, elevator: 3, spinner: 4, pusher: 5, bounce: 6, sprint: 7, twin: 12, slider: 15, sink: 22 };

function designSteps(n, brief) {
  const r = rng(n * 104729 + 17);
  const D = (n - 1) / 29;
  const pick = (arr) => arr[Math.floor(r() * arr.length)];
  const pool = Object.keys(UNLOCK).filter((k) => UNLOCK[k] <= n);
  const steps = [st(1.8, 0, 0.3, { arc: 1 })];
  let side = r() < 0.5 ? 1 : -1;
  const sx = () => { side = -side; return side * (0.6 + r() * 0.9); };
  const count = 13 + Math.round((n - 11) * 0.45) + (brief.long || 0) * 3;
  let sinceCp = 0, gems = 0, prev = 'static';
  for (let k = 0; k < count; k++) {
    if (sinceCp >= 6) { steps.push(cp(2.0, 0, 0.3)); sinceCp = 0; prev = 'static'; continue; }
    let m = r() < 0.6 ? pick(brief.focus) : pick(pool);
    // pacing: a breather island between hazards, never the same mechanic twice in a row
    const HAZ = ['spinner', 'twin', 'pusher'];
    if ((m === prev && m !== 'static') || (HAZ.includes(m) && HAZ.includes(prev))) m = 'static';
    if (m === 'slider' && (prev === 'collapse' || prev === 'sink')) m = 'static';
    const gem = (k % 6 === 3 && gems < 3) ? (gems++, 1) : 0;
    const coinOpt = gem ? { gem: 1 } : { coins: 1 };
    const sw = Math.max(2.8, 3.6 - 0.9 * D);
    const g = Math.min(2.9, 2.0 + 0.8 * D + r() * 0.3);
    switch (m) {
      case 'static': steps.push(st(g, sx(), 0.2 + r() * 0.4, { w: sw, d: sw, ...(r() < 0.5 ? { arc: 1 } : { line: 2 }), ...(gem ? { gem: 1 } : {}) })); break;
      case 'collapse': {
        const len = 2 + Math.floor(r() * (1 + 2 * D));
        for (let c = 0; c < len; c++) steps.push(cr(1.5 + 0.4 * D, c ? sx() * 0.6 : sx(), 0.2, c === len - 1 ? coinOpt : { coins: 1 }));
        sinceCp += len - 1;
        break;
      }
      case 'moving': steps.push(mv(2.0, 0, 0.3, { amp: 1.8 + 0.6 * D, spd: 1.0 + 0.6 * D, ...coinOpt })); break;
      case 'elevator':
        steps.push(el(2.0, sx(), 0.0, { amp: 1.0 + 0.3 * D, spd: 0.9 + 0.4 * D, ...coinOpt }));
        steps.push(st(2.0, -side * 0.8, 1.1, { arc: 1 })); sinceCp++;
        break;
      case 'spinner': steps.push(sp(2.0, 0, 0.3, { spd: (1.3 + 0.6 * D) * (r() < 0.5 ? -1 : 1), ring: 1, ...(gem ? { gem: 1 } : {}) })); break;
      case 'twin': steps.push(tw(2.0, 0, 0.3, { spd: (0.85 + 0.5 * D) * (r() < 0.5 ? -1 : 1), ring: 1, ...(gem ? { gem: 1 } : {}) })); break;
      case 'pusher': steps.push(pu(2.0, 0, 0.3, { spd: 1.8 + 0.8 * D, ...coinOpt })); break;
      case 'bounce':
        steps.push(bo(2.0, sx() * 0.7, 0.2, coinOpt));
        steps.push(st(1.8, 0, 3.4, { line: 2, w: sw, d: sw })); sinceCp++;
        break;
      case 'sprint':
        steps.push(st(2.0, 0, 0.3, { d: 5.0, w: sw, line: 2 }));
        steps.push(st(Math.min(5.0, 4.4 + 0.6 * D), sx() * 0.6, -0.3, { arc: 1, sprint: 1, d: 4.2, w: sw, ...(gem ? { gem: 1 } : {}) })); sinceCp++;
        break;
      case 'slider': steps.push(sl(2.4, 0, 0.2, { amp: 0.8 + 0.3 * D, spd: 0.8 + 0.4 * D, ...coinOpt })); break;
      case 'sink': {
        const len = 1 + Math.floor(r() * 2.2);
        for (let c = 0; c < len; c++) steps.push(sk(1.6 + 0.4 * D, sx() * 0.6, 0.2, { sink: 0.7 + 0.6 * D, ...(c === len - 1 ? coinOpt : { coins: 1 }) }));
        sinceCp += len - 1;
        break;
      }
      default: break;
    }
    // sliders and the steps right after them keep a fixed edge-to-edge gap (the slide changes it)
    prev = m; sinceCp++;
  }
  steps.push(st(2.0, 0, 0.4, { line: 2 }));
  return steps;
}

for (let i = 0; i < MORE.length; i++) {
  const n = 11 + i;
  const b = MORE[i];
  LEVELS.push({ name: b.name, tag: b.tag, biome: n <= 15 ? 2 : n <= 20 ? 3 : n <= 25 ? 4 : 5, lava: { delay: 2.0 }, hints: b.hints, steps: designSteps(n, b) });
}

// Autopilot times with the lava asleep (node tools/sim-levels.mjs <game> --times) and the lava
// pressure curve: lava reaches the finish in autoTime / pressure seconds. Pressure rises every level
// (L1 0.36 -> L30 0.72), so each level is strictly tighter than the one before.
export const AUTO_TIMES = [11.7,12.5,13.9,18.1,17,15.7,16.1,19.5,22.3,33.2,35.8,27.9,25.8,31.2,32,34.9,31.4,33.1,35.2,49.2,44.7,27.8,36.5,39.1,27.4,43.7,40.1,47.8,39,50];
export const pressure = (n) => 0.36 + (0.36 * (n - 1)) / 29;

export const LEVEL_NAMES = LEVELS.map((l) => l.name);

// Par times (seconds) for the time star. Set from the autopilot simulation (tools: sim-levels.mjs)
// with generous slack so a decent human run earns it.
export const PAR = [];

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function buildLevel(levelNum) {
  const i = levelNum - 1;
  const def = LEVELS[i];
  const r = rng(levelNum * 7919 + 3);
  const platforms = [];
  const coins = [];
  const gems = [];
  const hints = [];
  platforms.push({ type: 'start', x: 0, y: -1, z: 0, w: 8.5, h: 2, d: 8.5, seed: r() });
  let cur = platforms[0];

  def.steps.forEach((s) => {
    const [dw, dd, dh] = DEF[s.t];
    const w = s.w ?? dw, d = s.d ?? dd, h = s.h ?? dh;
    const p = {
      type: s.t, w, h, d, seed: r(),
      x: Math.max(-10, Math.min(10, cur.x + s.x)),
      y: cur.y + cur.h / 2 + s.y - h / 2,
      z: cur.z + cur.d / 2 + s.g + d / 2,
      gapSprint: !!s.sprint,
    };
    if (s.t === 'moving') p.move = { axis: 'x', amp: s.amp, speed: s.spd, phase: s.ph ?? r() * 6.28 };
    if (s.t === 'elevator') { p.move = { axis: 'y', amp: s.amp, speed: s.spd, phase: s.ph ?? -PI / 2 }; p.type = 'moving'; p.elevator = true; }
    if (s.t === 'collapse') p.delay = Math.max(0.45, 0.9 - i * 0.04);
    if (s.t === 'spinner') p.spin = { speed: s.spd, len: w / 2 - 0.4, phase: r() * 6.28 };
    if (s.t === 'twin') { p.type = 'spinner'; p.spin = { speed: s.spd, len: w / 2 - 0.4, phase: r() * 6.28, bars: 2 }; }
    if (s.t === 'slider') { p.type = 'moving'; p.slider = true; p.move = { axis: 'z', amp: s.amp, speed: s.spd, phase: s.ph ?? r() * 6.28 }; }
    if (s.t === 'sink') p.sinkSpeed = s.sink;
    if (s.t === 'pusher') p.push = { amp: w / 2 - 0.7, speed: s.spd, phase: r() * 6.28, side: r() < 0.5 ? -1 : 1 };
    platforms.push(p);
    const idx = platforms.length - 1;
    const top = p.y + p.h / 2;
    const prevTop = cur.y + cur.h / 2;

    // coins
    if (s.arc) {
      const ax0 = cur.x, az0 = cur.z + cur.d / 2, ax1 = p.x, az1 = p.z - p.d / 2;
      const n = s.sprint ? 5 : 3;
      for (let k = 1; k <= n; k++) {
        const t = k / (n + 1);
        coins.push({ x: ax0 + (ax1 - ax0) * t, z: az0 + (az1 - az0) * t, y: prevTop + (top - prevTop) * t + 1.0 + Math.sin(t * PI) * 1.4 });
      }
    }
    if (s.line) {
      for (let k = 0; k < s.line; k++) {
        const t = s.line === 1 ? 0 : k / (s.line - 1) - 0.5;
        coins.push({ x: p.x, y: top + 0.9, z: p.z + t * (p.d - 1.2), plat: idx });
      }
    }
    if (s.coins) coins.push({ x: p.x, y: top + 0.9, z: p.z, plat: idx });
    if (s.ring) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * PI * 2;
        coins.push({ x: p.x + Math.cos(a) * 2.2, y: top + 0.9, z: p.z + Math.sin(a) * 2.2, plat: idx });
      }
    }
    if (s.column) {
      for (let k = 0; k < 3; k++) coins.push({ x: cur.x, y: prevTop + 2.4 + k * 1.2, z: cur.z });
    }
    if (s.gem) gems.push({ x: p.x, y: top + 1.25, z: p.z, plat: idx });
    cur = p;
  });

  // finish island
  const fin = { type: 'finish', x: cur.x * 0.5, w: 11, h: 2.6, d: 11, seed: r() };
  fin.y = cur.y + cur.h / 2 + 0.4 - fin.h / 2;
  fin.z = cur.z + cur.d / 2 + 2.2 + fin.d / 2;
  platforms.push(fin);

  for (const [stepIdx, text] of def.hints) hints.push({ idx: stepIdx, text });

  const finTop = fin.y + fin.h / 2;
  const lavaStart = -6;
  // lava reaches the finish height `lava.time` seconds after it wakes (about 1.7–2.6x the autopilot time)
  // lava time from the pressure curve (falls back to a length estimate before AUTO_TIMES is filled in)
  const auto = AUTO_TIMES[i] || platforms.length * 1.6;
  const lavaTime = auto / pressure(levelNum);
  const lavaSpeed = (finTop - lavaStart) / lavaTime;

  return {
    num: levelNum,
    name: def.name,
    tag: def.tag,
    biome: def.biome,
    platforms, coins, gems, hints,
    lavaStart, lavaSpeed, lavaDelay: def.lava.delay,
    spawn: { x: 0, y: 0, z: -1.8 },
    finishZ: fin.z,
    finishY: finTop,
    lives: 3,
    par: PAR[i] || Math.ceil((auto * 1.4 + 2) / 2) * 2,
    chapter: chapterOf(levelNum).num,
    lavaTime,
  };
}

// Stars: 1 = escaped, 2 = under par time, 3 = at least 80% of coins.
export function starsFor(level, time, coins, coinsTotal) {
  let s = 1;
  if (time <= level.par) s++;
  if (coinsTotal === 0 || coins / coinsTotal >= 0.8) s++;
  return s;
}
