// Deterministic procedural level layouts. Each level is a path of floating platforms that
// climbs upward (+y) and forward (+z) while the lava rises from below.
//
// Jump physics (see player.js): gravity 30, jump speed 11, run 6.5, sprint 9.5.
// That allows ~4 m edge-to-edge jumps when running and ~5.8 m when sprinting with +1 m height,
// so all generated gaps stay inside those limits.

export const LEVEL_COUNT = 10;

export const LEVEL_NAMES = [
  'Ember Steps', 'Crumble Bridge', 'Drifting Isles', 'Spinner Gardens', 'Pusher Pass',
  'Sprint Canyon', 'Molten Maze', 'Cinder Heights', 'Inferno Run', 'Volcano Summit',
];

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
  const i = levelNum - 1;               // 0..9
  const d = i / (LEVEL_COUNT - 1);       // difficulty 0..1
  const r = rng(levelNum * 9973 + 17);
  const rr = (a, b) => a + (b - a) * r();
  const pick = (arr) => arr[Math.floor(r() * arr.length)];

  const segments = 13 + i * 3;           // 13 .. 40 platforms
  const cpEvery = i < 5 ? 5 : 6;
  const platforms = [];
  const coins = [];
  const gems = [];

  // Start island
  platforms.push({ type: 'start', x: 0, y: -1, z: 0, w: 8, h: 2, d: 8 });
  let cur = platforms[0];
  let sinceCp = 0;

  // which hazard types are allowed at this difficulty
  const pool = ['static', 'static', 'collapse'];
  if (i >= 1) pool.push('collapse', 'static');
  if (i >= 2) pool.push('moving', 'moving');
  if (i >= 3) pool.push('spinner');
  if (i >= 4) pool.push('pusher');
  if (i >= 6) pool.push('spinner', 'moving', 'collapse', 'pusher');
  if (i >= 8) pool.push('collapse', 'spinner');

  let lastType = 'start';
  for (let s = 0; s < segments; s++) {
    sinceCp++;
    let type;
    if (sinceCp >= cpEvery && s < segments - 2) { type = 'checkpoint'; sinceCp = 0; }
    else {
      type = pick(pool);
      if ((type === 'spinner' || type === 'pusher') && (lastType === 'spinner' || lastType === 'pusher')) type = 'static';
      if (s === 0) type = 'static';
    }

    // size
    let w, dd, h = 1.2;
    switch (type) {
      case 'checkpoint': w = 5; dd = 5; h = 1.6; break;
      case 'spinner': w = 7; dd = 7; h = 1.4; break;
      case 'pusher': w = 4.2; dd = 7; h = 1.3; break;
      case 'moving': w = rr(2.6, 3.4) - d * 0.4; dd = w; break;
      case 'collapse': w = rr(2.4, 3.4) - d * 0.5; dd = rr(2.4, 3.2) - d * 0.4; break;
      default: w = rr(2.6, 4.2) - d * 0.9; dd = rr(2.6, 4.2) - d * 0.8;
    }
    w = Math.max(2, w); dd = Math.max(2, dd);

    // gap (edge to edge, in z) and height step
    const sprintGap = i >= 5 && type === 'static' && r() < 0.25 + d * 0.2;
    let gap = sprintGap ? rr(4.4, 5.0) : rr(1.6, 2.4 + d * 1.0);
    let dy = sprintGap ? rr(-0.6, 0.2) : rr(-0.2, 0.7 + d * 0.5);
    if (type === 'checkpoint' || type === 'spinner' || type === 'pusher') { gap = Math.min(gap, 2.6); dy = Math.min(dy, 0.6); }
    if (type === 'moving') gap = Math.min(gap, 2.4); // measured from oscillation centre
    if (lastType === 'moving') gap = Math.min(gap, 2.2);
    const dx = (r() - 0.5) * (2.5 + d * 2) * (type === 'spinner' || type === 'pusher' ? 0.3 : 1);

    const p = {
      type,
      x: cur.x + dx,
      y: cur.y + dy,
      z: cur.z + cur.d / 2 + gap + dd / 2,
      w, h, d: dd,
      gapSprint: sprintGap,
    };
    // keep path from wandering too far sideways
    p.x = Math.max(-9, Math.min(9, p.x));

    if (type === 'moving') {
      p.move = { axis: r() < 0.7 ? 'x' : 'y', amp: rr(1.4, 2.2 + d), speed: rr(0.7, 1.0 + d * 0.8), phase: rr(0, Math.PI * 2) };
      if (p.move.axis === 'y') p.move.amp = Math.min(p.move.amp, 1.2);
    }
    if (type === 'collapse') p.delay = 0.95 - d * 0.5;
    if (type === 'spinner') p.spin = { speed: (r() < 0.5 ? -1 : 1) * rr(1.0, 1.5 + d * 1.1), len: 6.2, phase: rr(0, 6.28) };
    if (type === 'pusher') p.push = { amp: 1.5, speed: rr(1.4, 1.9 + d * 1.2), phase: rr(0, 6.28) };

    platforms.push(p);

    // coins on platform top
    const top = p.y + p.h / 2;
    if (type !== 'checkpoint') {
      const n = type === 'spinner' ? 4 : type === 'pusher' ? 3 : (r() < 0.6 ? 2 : 1);
      for (let k = 0; k < n; k++) {
        const t = n === 1 ? 0 : (k / (n - 1) - 0.5);
        coins.push({ x: p.x + (type === 'spinner' ? t * 4 : 0), y: top + 1.0, z: p.z + (type === 'spinner' ? 0 : t * (p.d - 1)), plat: platforms.length - 1 });
      }
    }
    // coin arc over gaps sometimes
    if (r() < 0.35 && type !== 'moving' && lastType !== 'moving') {
      const ax0 = cur.x, az0 = cur.z + cur.d / 2, ay0 = cur.y + cur.h / 2;
      const ax1 = p.x, az1 = p.z - p.d / 2, ay1 = top;
      for (let k = 1; k <= 3; k++) {
        const t = k / 4;
        coins.push({ x: ax0 + (ax1 - ax0) * t, z: az0 + (az1 - az0) * t, y: ay0 + (ay1 - ay0) * t + 1.0 + Math.sin(t * Math.PI) * 1.3 });
      }
    }
    // gems: rare, on risky platforms
    if ((type === 'moving' || type === 'collapse' || type === 'spinner') && r() < 0.32) {
      gems.push({ x: p.x, y: top + 1.6, z: p.z, plat: platforms.length - 1 });
    }

    cur = p;
    lastType = type;
  }

  // Finish island
  const fin = { type: 'finish', x: cur.x * 0.5, y: cur.y + 0.4, z: cur.z + cur.d / 2 + 2.4 + 5, w: 10, h: 2.4, d: 10 };
  platforms.push(fin);

  // Lava tuning: rises from below the start; speed so it would reach the finish height
  // after (expected time * slack). Slack shrinks with difficulty.
  const pathLen = fin.z;
  const expected = pathLen / 4.2 + segments * 0.35;   // seconds for a decent run
  const slack = 2.1 - d * 0.9;                         // 2.1 .. 1.2
  const lavaStart = -6;
  const lavaSpeed = (fin.y + fin.h / 2 - lavaStart) / (expected * slack);

  return {
    num: levelNum,
    name: LEVEL_NAMES[i],
    platforms, coins, gems,
    lavaStart, lavaSpeed, lavaDelay: 3.5 - d * 1.5,
    spawn: { x: 0, y: 0, z: -1.5 },
    finishZ: fin.z,
    finishY: fin.y + fin.h / 2,
    lives: 3,
  };
}
