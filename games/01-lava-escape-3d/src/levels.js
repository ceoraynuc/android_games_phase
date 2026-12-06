// Hand-designed levels. Each level is a list of steps along a climbing path (+z forward, +y up).
// A step is placed relative to the previous platform: `g` = edge-to-edge gap in z, `x` = sideways
// shift, `y` = height change. Every level introduces one new idea (see `tag`) and mixes it with what
// came before, so the curve goes: run & jump -> crumbling tiles -> drifting islands -> spinners ->
// pushers -> bounce pads -> sprint jumps -> combinations.
//
// Jump physics (physics.js): gravity 30, jump 11 m/s, run 6.5, sprint 9.6, bounce pad 17 m/s.
// Comfortable running gap <= 3.0 m (+0.6 m up), hard <= 3.6 m. Sprint gaps 4.4–5.2 m (flat/down).

export const LEVEL_COUNT = 10;

const DEF = {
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
    name: 'Drifting Isles', tag: 'NEW: blue islands drift — time your jump', biome: 1, lava: { delay: 3.0, time: 33 },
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
    name: 'Spinner Gardens', tag: 'NEW: spinning bars — hop over them', biome: 1, lava: { delay: 2.8, time: 36 },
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
    name: 'Pusher Pass', tag: 'NEW: stone pushers shove you sideways', biome: 2, lava: { delay: 2.6, time: 36 },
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
    name: 'Bounce Caldera', tag: 'NEW: pink pads launch you sky-high', biome: 2, lava: { delay: 2.6, time: 30 },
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
    name: 'Sprint Canyon', tag: 'NEW: long gaps — hit SPRINT first', biome: 3, lava: { delay: 2.4, time: 33 },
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
    name: 'Molten Maze', tag: 'Everything at once — stay calm', biome: 3, lava: { delay: 2.2, time: 38 },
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
    name: 'Inferno Run', tag: 'Faster lava — no time to waste', biome: 4, lava: { delay: 2.0, time: 38 },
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
    name: 'Volcano Summit', tag: 'The final climb to the crater rim', biome: 4, lava: { delay: 2.0, time: 60 },
    hints: [[0, 'Final climb! Everything you learned, all at once'], [12, 'The summit is close!']],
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

export const LEVEL_NAMES = LEVELS.map((l) => l.name);

// Par times (seconds) for the time star. Set from the autopilot simulation (tools: sim-levels.mjs)
// with generous slack so a decent human run earns it.
export const PAR = [20, 22, 24, 30, 30, 25, 28, 34, 38, 60];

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
  const lavaSpeed = (finTop - lavaStart) / def.lava.time;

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
    par: PAR[i],
  };
}

// Stars: 1 = escaped, 2 = under par time, 3 = at least 80% of coins.
export function starsFor(level, time, coins, coinsTotal) {
  let s = 1;
  if (time <= level.par) s++;
  if (coinsTotal === 0 || coins / coinsTotal >= 0.8) s++;
  return s;
}
