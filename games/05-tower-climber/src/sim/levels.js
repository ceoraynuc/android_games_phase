// The ten floors of the Skyward Keep. Pure data + a builder (no Babylon), shared by the game and the
// Node simulation.
//
// Tower space: the climb is done on the OUTSIDE of a round tower. Physics runs in "unwrapped" space:
//   z = arc length along the wall (the climbing direction, one floor is about one lap),
//   y = height, x = distance out from the wall face (the wall is at x = 0, the drop is at large x).
// The renderer bends every box around the tower (see world/tower.js), so a box becomes a curved slab.
//
// A floor is a list of steps placed after the previous platform: `g` = gap along the wall, `r` = the
// platform's centre distance from the wall, `y` = height change of the top. Jump physics (physics.js):
// gravity 30, jump 11 m/s, run 6.2, sprint 9.0 -> comfortable gap <= 2.8 m (+0.6 up), sprint <= 4.4 m.

export const TOWER_R = 9.0;          // wall radius (m)
export const REF_R = TOWER_R + 1.7;  // radius at which arc length z is measured
export const FLOOR_COUNT = 10;

export const FLOORS = [
  { name: 'The Gate Steps', tag: 'Run and jump up the first steps', theme: 'gate', par: 22,
    hints: [[0, 'Drag on the left to run. Tap the shield to jump'], [4, 'Gold crowns are worth collecting'], [8, 'Touch the pennant. If you fall, you start again there']] },
  { name: 'The Wall Walk', tag: 'Narrow oak bridges', theme: 'walk', par: 24,
    hints: [[0, 'The planks are narrow. Keep to the middle'], [6, 'Hold Sprint for the long jumps']] },
  { name: 'The Scaffold', tag: 'Climb the ladders', theme: 'scaffold', par: 36,
    hints: [[0, 'Run into a ladder and push towards the wall to climb'], [7, 'At the top you hop onto the ledge']] },
  { name: 'The Armoury', tag: 'Rotating beams', theme: 'armoury', par: 38,
    hints: [[0, 'Beams turn on their pivots. Jump over them'], [6, 'Watch which way a beam turns']] },
  { name: 'The Crumbling Gallery', tag: 'Old slabs fall away', theme: 'gallery', par: 26,
    hints: [[0, 'Cracked slabs shake, then fall. Keep moving'], [6, 'They come back after a while']] },
  { name: 'The Clockwork', tag: 'Gear lifts and shuttles', theme: 'clockwork', par: 38,
    hints: [[0, 'Bronze lifts carry you up. Step on and wait'], [5, 'Shuttles slide along the wall. Time your jump']] },
  { name: 'The Banner Hall', tag: 'Wind gusts', theme: 'banner', par: 52,
    hints: [[0, 'Watch the banners. When they snap, the wind pushes you back'], [6, 'Cross between the gusts']] },
  { name: 'The Bell Loft', tag: 'Beams, lifts and bells', theme: 'bell', par: 52,
    hints: [[0, 'Everything you have learned, together'], [7, 'Nearly halfway to the sky']] },
  { name: 'The Cloud Bridge', tag: 'Above the clouds', theme: 'cloud', par: 38,
    hints: [[0, 'Above the clouds now. The bridges are thin'], [7, 'Sprint for the long gaps']] },
  { name: 'The Crown', tag: 'The Sun Cup waits at the top', theme: 'crown', par: 60,
    hints: [[0, 'The last floor. The Sun Cup is at the top'], [9, 'Almost there!']] },
];

// default sizes [radial width w, thickness h, length along the wall d]
const DEF = {
  ledge: [2.8, 0.9, 3.4], plank: [1.15, 0.35, 4.2], crumble: [2.5, 0.7, 2.6], beam: [3.4, 0.9, 5.6],
  lift: [2.4, 0.6, 2.6], shuttle: [2.4, 0.6, 2.8], checkpoint: [3.2, 1.0, 4.2], scaffold: [2.6, 0.4, 3.4],
};

const L = (g, y, o = {}) => ({ t: 'ledge', g, y, ...o });
const P = (g, y, o = {}) => ({ t: 'plank', g, y, ...o });
const C = (g, y, o = {}) => ({ t: 'crumble', g, y, ...o });
const B = (g, y, o = {}) => ({ t: 'beam', g, y, spd: 1.1, ...o });
const U = (g, y, o = {}) => ({ t: 'lift', g, y, amp: 1.5, spd: 0.9, ...o });   // lift: top rises by up to 2*amp
const S = (g, y, o = {}) => ({ t: 'shuttle', g, y, amp: 1.4, spd: 0.85, ...o });
const K = (g, y, o = {}) => ({ t: 'checkpoint', g, y, ...o });
const F = (g, y, o = {}) => ({ t: 'scaffold', g, y, ...o });
const LAD = (y, o = {}) => ({ t: 'scaffold', g: 0.55, y, ladder: 1, ...o }); // reached by a ladder from the previous platform
const PI = Math.PI;

// steps per floor. Options: r (centre distance from the wall), w/d sizes, coins: 'line'|'arc'|'one', sprint, wind
const STEPS = [
  // 1 The Gate Steps: plain jumps, a gentle staircase
  [L(1.6, 0.5, { coins: 'arc' }), L(1.8, 0.6), L(2.0, 0.5, { coins: 'line' }), L(2.0, 0.6, { r: 2.2 }), L(2.1, 0.4, { coins: 'arc', r: 1.6 }),
    K(2.0, 0.5), L(2.2, 0.6, { coins: 'arc' }), L(2.2, 0.6, { r: 2.3 }), L(2.4, 0.3, { coins: 'line' }), L(2.2, 0.7, { r: 1.7 }), L(2.4, 0.5, { coins: 'arc' })],
  // 2 The Wall Walk: narrow planks
  [L(1.6, 0.5), P(1.8, 0.3, { coins: 'line' }), P(1.6, 0.3, { r: 2.2 }), L(1.8, 0.5, { coins: 'arc' }), P(1.7, 0.2, { r: 1.4, coins: 'line' }),
    K(1.8, 0.4), P(2.0, 0.4, { d: 5.0, coins: 'line' }), L(3.6, 0.0, { sprint: 1, coins: 'arc' }), P(1.8, 0.4, { r: 2.4 }), P(1.6, 0.4, { r: 1.5, coins: 'line' }), L(2.0, 0.6), L(3.8, 0.2, { sprint: 1, coins: 'arc' })],
  // 3 The Scaffold: ladders
  [F(1.6, 0.5), LAD(3.4, { coins: 'col' }), F(2.0, 0.4, { coins: 'arc' }), L(2.0, 0.5), LAD(3.2, { coins: 'col' }),
    K(2.0, 0.3), P(1.8, 0.3, { coins: 'line' }), F(1.8, 0.5), LAD(3.6), F(2.2, 0.4, { coins: 'arc' }), P(1.8, 0.3, { r: 2.2 }), LAD(3.0, { coins: 'col' }), L(2.0, 0.4)],
  // 4 The Armoury: rotating beams
  [L(1.6, 0.5), B(2.0, 0.3, { spd: 0.9, coins: 'one' }), L(2.0, 0.5), B(2.0, 0.3, { spd: -1.0 }), L(2.0, 0.4, { coins: 'arc' }),
    K(2.0, 0.4), B(2.0, 0.3, { spd: 1.2, coins: 'one' }), P(1.8, 0.4, { coins: 'line' }), B(2.0, 0.3, { spd: -1.3 }), L(2.0, 0.6), LAD(3.0), B(2.0, 0.3, { spd: 1.3, coins: 'one' }), L(2.0, 0.4)],
  // 5 The Crumbling Gallery
  [L(1.6, 0.5), C(1.6, 0.2, { coins: 'one' }), C(1.6, 0.2, { r: 2.2 }), C(1.6, 0.2, { r: 1.5, coins: 'one' }), L(1.8, 0.5),
    K(2.0, 0.4), C(1.7, 0.3, { coins: 'one' }), P(1.7, 0.3, { coins: 'line' }), C(1.7, 0.3, { r: 2.2 }), C(1.7, 0.3, { r: 1.5, coins: 'one' }), B(2.0, 0.3, { spd: 1.0 }), C(1.8, 0.3, { coins: 'one' }), L(2.0, 0.5)],
  // 6 The Clockwork: lifts and shuttles
  [L(1.6, 0.5), U(1.8, -0.2, { coins: 'col' }), L(1.6, 2.6, { coins: 'line' }), S(1.9, 0.3), L(1.9, 0.4, { coins: 'arc' }),
    K(1.8, 0.4), S(1.9, 0.2, { amp: 1.6, spd: 1.0, coins: 'one' }), U(1.9, 0.0), L(1.6, 2.7), S(1.9, 0.3, { spd: 1.1 }), C(1.9, 0.3, { coins: 'one' }), L(1.7, 0.5, { coins: 'arc' })],
  // 7 The Banner Hall: wind
  [L(1.6, 0.5), L(2.0, 0.4, { wind: 1, d: 5, coins: 'line' }), P(1.8, 0.4, { wind: 1, d: 5 }), L(1.8, 0.5, { coins: 'arc' }), LAD(3.0),
    K(2.0, 0.4), P(1.9, 0.3, { wind: 1, d: 5.4, coins: 'line' }), B(1.9, 0.3, { spd: 1.0 }), L(2.0, 0.5, { wind: 1, d: 5 }), C(1.7, 0.3, { coins: 'one' }), P(1.8, 0.4, { wind: 1, d: 5, r: 2.0 }), L(2.0, 0.5, { coins: 'arc' })],
  // 8 The Bell Loft: mix
  [L(1.6, 0.5), B(2.0, 0.3, { spd: 1.2, coins: 'one' }), U(1.9, 0.0), L(1.6, 2.6, { coins: 'arc' }), C(1.7, 0.2), C(1.7, 0.2, { r: 2.2, coins: 'one' }),
    K(1.9, 0.4), S(1.9, 0.3, { spd: 1.1 }), B(1.9, 0.3, { spd: -1.4, coins: 'one' }), LAD(3.2), P(1.8, 0.3, { wind: 1, d: 5, coins: 'line' }), B(2.0, 0.3, { spd: 1.5 }), L(2.0, 0.5, { coins: 'arc' })],
  // 9 The Cloud Bridge: long thin bridges, sprint jumps
  [L(1.6, 0.5), P(1.9, 0.3, { d: 5, coins: 'line' }), L(3.8, 0.1, { sprint: 1, coins: 'arc' }), P(1.8, 0.3, { r: 2.3, d: 5 }), C(1.7, 0.3, { coins: 'one' }), C(1.7, 0.3, { r: 1.5 }),
    K(1.9, 0.4), S(1.9, 0.3, { spd: 1.1, coins: 'one' }), P(1.9, 0.3, { wind: 1, d: 5.4 }), L(3.9, 0.1, { sprint: 1, coins: 'arc' }), B(1.9, 0.3, { spd: 1.4 }), U(1.9, 0.0), L(1.6, 2.6, { coins: 'line' })],
  // 10 The Crown: final mix up to the cup
  [L(1.6, 0.5), C(1.7, 0.2, { coins: 'one' }), B(1.9, 0.3, { spd: 1.3 }), LAD(3.2, { coins: 'col' }), P(1.8, 0.3, { wind: 1, d: 5, coins: 'line' }), S(1.9, 0.3, { spd: 1.1 }),
    K(1.9, 0.4), B(1.9, 0.3, { spd: -1.5, coins: 'one' }), C(1.7, 0.3), C(1.7, 0.3, { r: 2.2, coins: 'one' }), L(1.7, 0.3), U(1.9, 0.0), L(1.6, 2.6, { coins: 'arc' }), P(3.6, 0.2, { sprint: 1, d: 4.6 }), L(2.0, 0.5, { coins: 'line' })],
];

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// each floor starts where the previous floor's gate step ends
const BASES = [0];
export function floorBaseY(n) {
  while (BASES.length < n) { const k = BASES.length; const L = buildLevel(k, BASES[k - 1]); BASES.push(L.topY); }
  return BASES[n - 1];
}
export const towerTopY = () => floorBaseY(FLOOR_COUNT) + buildLevel(FLOOR_COUNT).topY - floorBaseY(FLOOR_COUNT);

export function buildLevel(n, baseOverride) {
  const def = FLOORS[n - 1];
  const r = rng(n * 977 + 11);
  const base = baseOverride ?? floorBaseY(n);
  const platforms = [];
  const coins = [];
  const ladders = [];
  const winds = [];
  // start landing (the previous floor's gate step)
  platforms.push({ type: 'start', x: 2.0, y: base - 0.6, z: 0, w: 3.6, h: 1.2, d: 6.0, seed: r(), theme: def.theme });
  let cur = platforms[0];
  STEPS[n - 1].forEach((s) => {
    const [dw, dh, dd] = DEF[s.t];
    const w = s.w ?? dw, h = s.h ?? dh, d = s.d ?? dd;
    const rx = s.r ?? (s.t === 'plank' ? 1.7 : Math.max(w / 2 + 0.05, 1.7));
    const p = {
      type: s.t, w, h, d, seed: r(), theme: def.theme,
      x: Math.max(w / 2 + 0.05, rx),
      y: cur.y + cur.h / 2 + s.y - h / 2,
      z: cur.z + cur.d / 2 + s.g + d / 2,
      gapSprint: !!s.sprint,
    };
    if (s.t === 'lift') p.move = { axis: 'y', amp: s.amp, speed: s.spd, phase: -PI / 2 };   // starts at its lowest
    if (s.t === 'shuttle') p.move = { axis: 'z', amp: s.amp, speed: s.spd, phase: r() * 6.28 };
    if (s.t === 'crumble') p.delay = Math.max(0.5, 0.85 - n * 0.03);
    if (s.t === 'beam') p.spin = { speed: s.spd, len: 1.6, phase: r() * 6.28 };
    if (s.ladder) {
      // the ladder stands against the wall at the end of the previous platform; this platform starts right after it
      const lz = cur.z + cur.d / 2 - 0.55;
      p.z = lz + 0.5 + d / 2;
      const top = p.y + p.h / 2;
      ladders.push({ z: lz, x: 0.45, y0: cur.y + cur.h / 2, y1: top, to: platforms.length, from: platforms.indexOf(cur) });
      p.viaLadder = ladders.length - 1;
    }
    if (s.wind) winds.push({ z0: p.z - d / 2 - 1.0, z1: p.z + d / 2 + 0.6, y0: p.y - 2, y1: p.y + 6, period: 3.8, on: 1.5, phase: 0, push: 5.2, plat: platforms.length });
    platforms.push(p);
    const idx = platforms.length - 1;
    const top = p.y + p.h / 2, prevTop = cur.y + cur.h / 2;
    if (s.coins === 'arc') {
      const z0 = cur.z + cur.d / 2, z1 = p.z - p.d / 2, k = s.sprint ? 4 : 3;
      for (let i = 1; i <= k; i++) {
        const t = i / (k + 1);
        coins.push({ x: cur.x + (p.x - cur.x) * t, z: z0 + (z1 - z0) * t, y: prevTop + (top - prevTop) * t + 0.9 + Math.sin(t * PI) * 1.2 });
      }
    } else if (s.coins === 'line') {
      for (let i = 0; i < 3; i++) coins.push({ x: p.x, y: top + 0.8, z: p.z + (i - 1) * Math.min(1.3, p.d / 3) });
    } else if (s.coins === 'one') {
      coins.push({ x: p.x, y: top + 0.8 + (p.spin ? 1.2 : 0), z: p.z });
    } else if (s.coins === 'col') {
      const ld = ladders[ladders.length - 1];
      if (ld) for (let i = 0; i < 3; i++) coins.push({ x: 0.75, y: ld.y0 + 1.0 + i * (ld.y1 - ld.y0 - 0.6) / 3, z: ld.z });
      else coins.push({ x: p.x, y: top + 0.8, z: p.z });
    }
    cur = p;
  });
  // the floor gate (or the Sun Cup on the last floor)
  const last = n === FLOOR_COUNT;
  const fin = { type: 'finish', x: 2.0, w: 3.6, h: 1.2, d: 6.0, seed: r(), theme: def.theme, cup: last };
  fin.y = cur.y + cur.h / 2 + 0.4 - fin.h / 2;
  fin.z = cur.z + cur.d / 2 + 2.0 + fin.d / 2;
  platforms.push(fin);
  const hints = def.hints.map(([idx, text]) => ({ idx, text }));
  return {
    n, def, platforms, coins, ladders, winds, hints, base,
    spawn: { x: 1.8, y: platforms[0].y + platforms[0].h / 2, z: -1.2 },
    killY: Math.min(...platforms.map((p) => p.y - p.h / 2)) - 7,
    length: fin.z + fin.d / 2,
    topY: fin.y + fin.h / 2,
  };
}

// where each floor sits on the tower: base height and the angle (radians, around the tower) at which
// its start landing stands. Floor n+1 starts where floor n's gate step is.
const LAYOUT = [];
export function floorLayout(n) {
  if (!LAYOUT.length) {
    let ang = 0.0;
    for (let k = 1; k <= FLOOR_COUNT; k++) {
      const L = buildLevel(k);
      LAYOUT.push({ base: L.base, angle0: ang, topY: L.topY });
      const fin = L.platforms[L.platforms.length - 1];
      ang += fin.z / REF_R;
    }
  }
  return LAYOUT[n - 1];
}
