// Static layout of Gullwing Isle: every built or placed thing, with its colliders. The renderer
// builds meshes from the same list, so what you see is what you bump into.
import { heightAt } from './terrain.js';

const g = heightAt;
const yawTo = (dx, dz) => Math.atan2(dx, dz); // box/mesh rot so its local +z points along (dx,dz)

// deck props of the Salty Gull (local to the wreck centre), shared with the scenery
export const WRECK = {
  cabin: [4.9, 2.4], // x, width
  barrels: [[-5.6, -1.2], [-5.4, 0.6], [2.6, -1.4]],
  cannons: [[-3.5, 1.9], [0.0, -1.9], [1.8, 1.9]],
};
// small props that are still solid: the cove signpost and driftwood logs (x, z, yaw)
export const SIGNPOST = { x: 4.5, z: -20 };
export const DRIFTWOOD = [[-8, -24, 0.4], [10, -21, 1.6], [24, -14, 2.2], [-26, -10, 0.9], [20, 14, 1.2]];

export const SPOTS = {
  lookout: { x: 14, z: -2, r: 3.1, top: g(14, -2) + 3.7 },
  cave: { x: -35, z: 8, R: 8.2 },
  shrine: { x: 6, z: 17 },
  wreck: { x: 65, z: 13.6, deck: 3.05 },
};

function buildLayout() {
  const items = [];
  const add = (it) => { items.push(it); return it; };

  // --- palms (trunk colliders) ---
  const palms = [
    [-13.6, -11.6, 0.4], [-18, -9, 2.1], [-10, -16, 4.0], [-20, -18, 1.2], [6, -21, 0.7], [-3, -24, 2.6],
    [18, -14, 1.9], [22, -4, 3.3], [27, -12, 5.2], [-24, -4, 0.2], [-8, 4, 1.4], [-16, 12, 2.8],
    [-6, 22, 4.4], [-18, 26, 0.9], [2, 28, 3.7], [16, 26, 1.0], [24, 10, 2.2], [-27, 18, 4.9],
    [45.5, -6, 3.0], [47, -1.5, 1.1], [59, 9.5, 2.0], [67.5, 8, 4.1], [10, -17, 5.5], [-1, 6, 0.3],
    [12, 4, 2.6], [-30, -2, 3.9], [30, -14, 0.5], [-12, -2, 2.0], [26, 2, 4.6],
  ];
  for (const [x, z, seed] of palms) add({ type: 'palm', x, z, seed, colliders: [{ kind: 'cyl', x, z, r: 0.32, y0: g(x, z) - 1, y1: g(x, z) + 6, mat: 'wood' }] });

  // --- boulders ---
  const rocks = [
    [-22, -12, 1.4], [-24, -14, 0.9], [-4, -27, 1.1], [9, -24, 0.8], [20, -18, 1.3], [31, -8, 1.6], [30.5, 1, 1.2],
    [-29, -8, 1.8], [-25, 16, 1.6], [-30, 20, 2.2], [-38, 18, 2.6], [-41, 0, 2.4], [-36, -3, 1.9],
    [-10, 30, 1.6], [12, 31, 1.3], [26, 18, 1.8], [44, -8.5, 1.0], [48.5, -7, 0.8], [69.5, 4, 1.4], [56.5, 8, 1.0],
    [-20, 8.6, 1.0], [-17, 0.8, 0.9], [3, 11, 1.1], [10, 9, 1.3], [0, 14, 1.0], [12, 13, 1.6],
  ];
  // collider = the rock's footprint at ground level; its top follows the dome of the mesh
  for (const [x, z, r] of rocks) add({ type: 'rock', x, z, r, colliders: [{ kind: 'cyl', x, z, r: r * 0.95, y0: g(x, z) - 2, y1: g(x, z) + r * 1.03, mat: 'stone', dome: { cy: g(x, z) + r * 0.25, ry: r * 0.78, rx: r * 1.0 } }] });

  // --- Gull Cove: beach hut, lookout stack with a gated stair ---
  add({ type: 'hut', x: -17, z: -14.5, rot: 0.5, colliders: [{ kind: 'box', x: -17, z: -14.5, hw: 1.7, hd: 1.5, rot: 0.5, y0: -1, y1: g(-17, -14.5) + 3.2, mat: 'wood' }] });
  const L = SPOTS.lookout, lg = g(L.x, L.z);
  add({ type: 'lookout', x: L.x, z: L.z, r: L.r, top: L.top, base: lg, colliders: [
    { kind: 'cyl', x: L.x, z: L.z, r: L.r, y0: lg - 3, y1: L.top, mat: 'wood' },
    // the deck railing (open to the south where the stair arrives)
    { kind: 'ring', x: L.x, z: L.z, R: L.r * 0.98, thick: 0.08, gapA: -Math.PI / 2, gapW: 0.36, y0: L.top + 0.05, y1: L.top + 1.0 },
  ] });
  const rz0 = -10.6, rz1 = L.z - L.r + 0.5, rzc = (rz0 + rz1) / 2, rhd = (rz1 - rz0) / 2;
  const ya = g(L.x, rz0);
  add({ type: 'stair', x: L.x, z: rzc, hw: 0.95, hd: rhd, ya, yb: L.top, colliders: [
    { kind: 'ramp', x: L.x, z: rzc, hw: 0.95, hd: rhd, rot: 0, ya, yb: L.top, mat: 'wood' },
    { kind: 'box', x: L.x - 1.25, z: rzc, hw: 0.2, hd: rhd, rot: 0, y0: ya - 1, y1: L.top + 1.1, mat: 'wood' },
    { kind: 'box', x: L.x + 1.25, z: rzc, hw: 0.2, hd: rhd, rot: 0, y0: ya - 1, y1: L.top + 1.1, mat: 'wood' },
  ] });

  // --- Wreck Reef: stepping stones, rope bridge, the Salty Gull ---
  add({ type: 'jetty', x: 29.6, z: -3.9, hw: 2.4, hd: 0.9, y: 0.78, colliders: [{ kind: 'box', x: 29.6, z: -3.9, hw: 2.4, hd: 0.9, rot: 0, y0: 0.4, y1: 0.78, mat: 'wood' }] });
  const stones = [[33.4, -3.6, 0.95], [36.5, -2.7, 0.9], [39.5, -3.8, 0.95], [42.2, -3.2, 1.0]];
  for (const [x, z, r] of stones) add({ type: 'stone', x, z, r, colliders: [{ kind: 'cyl', x, z, r, y0: -4, y1: 0.55, mat: 'stone' }] });
  const b0 = { x: 48.6, z: -2.6 }, b1 = { x: 57.6, z: 2.2 };
  const bl = Math.hypot(b1.x - b0.x, b1.z - b0.z), brot = yawTo(b1.x - b0.x, b1.z - b0.z);
  const bmx = (b0.x + b1.x) / 2, bmz = (b0.z + b1.z) / 2, bside = { x: Math.cos(brot), z: -Math.sin(brot) };
  add({ type: 'bridge', x: bmx, z: bmz, rot: brot, len: bl, y: 0.95, colliders: [
    { kind: 'box', x: bmx, z: bmz, hw: 0.75, hd: bl / 2, rot: brot, y0: 0.55, y1: 0.95, mat: 'wood' },
    // hand ropes and end posts keep you on the planks
    ...[-1, 1].map((sd) => ({ kind: 'box', x: bmx + bside.x * sd * 0.92, z: bmz + bside.z * sd * 0.92, hw: 0.1, hd: bl / 2 + 0.1, rot: brot, y0: 1.2, y1: 2.1, mat: 'wood' })),
  ] });
  const W = SPOTS.wreck;
  add({ type: 'wreck', x: W.x, z: W.z, deck: W.deck, colliders: [
    { kind: 'box', x: W.x, z: W.z, hw: 6.6, hd: 2.4, rot: 0, y0: -3, y1: W.deck, mat: 'wood' },
    { kind: 'cyl', x: W.x - 0.5, z: W.z, r: 0.28, y0: W.deck, y1: W.deck + 8, mat: 'wood' },
    // cabin, barrels and cannons on deck (same numbers as the scenery)
    { kind: 'box', x: W.x + WRECK.cabin[0], z: W.z, hw: WRECK.cabin[1] / 2, hd: 1.8, rot: 0, y0: W.deck, y1: W.deck + 2.0, mat: 'wood' },
    ...WRECK.barrels.map(([x, z]) => ({ kind: 'cyl', x: W.x + x, z: W.z + z, r: 0.36, y0: W.deck, y1: W.deck + 0.95, mat: 'wood' })),
    ...WRECK.cannons.map(([x, z]) => ({ kind: 'box', x: W.x + x, z: W.z + z * 0.9, hw: 0.42, hd: 0.7, rot: 0, y0: W.deck, y1: W.deck + 0.75, mat: 'stone' })),
    // gunwales: you can only get aboard by the gangplank
    { kind: 'box', x: W.x, z: W.z - 2.35, hw: 6.3, hd: 0.12, rot: 0, y0: W.deck - 0.1, y1: W.deck + 0.42, mat: 'wood', rail: true },
  ] });

  // --- Skull Rock cave ---
  const C = SPOTS.cave;
  add({ type: 'cave', x: C.x, z: C.z, R: C.R, colliders: [
    { kind: 'ring', x: C.x, z: C.z, R: C.R, thick: 0.9, gapA: 0, gapW: 0.3, y0: -3, y1: 14 },
    ...[-2.4, 2.4].map((sz) => ({ kind: 'cyl', x: C.x + C.R + 0.2 - 1.6, z: C.z + sz, r: 0.14, y0: 0, y1: 2.1 + 2.1, mat: 'wood' })),
  ] });

  // --- Lookout Hill shrine (walls; the door is dynamic) ---
  const S = SPOTS.shrine, sg = g(S.x, S.z);
  const wall = (x, z, hw, hd) => ({ kind: 'box', x, z, hw, hd, rot: 0, y0: sg - 3, y1: sg + 3.2, mat: 'stone' });
  add({ type: 'shrine', x: S.x, z: S.z, base: sg, colliders: [
    wall(S.x, S.z + 3.6, 3.6, 0.35), wall(S.x - 3.6, S.z, 0.35, 3.6), wall(S.x + 3.6, S.z, 0.35, 3.6),
    wall(S.x - 2.55, S.z - 3.6, 1.05, 0.35), wall(S.x + 2.55, S.z - 3.6, 1.05, 0.35),
    ...[[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]].map(([x, z]) => ({ kind: 'cyl', x: S.x + x, z: S.z + z, r: 0.5, y0: sg - 3, y1: sg + 4.0, mat: 'stone' })),
  ] });

  // --- small solid props ---
  const P = SIGNPOST;
  add({ type: 'signpost', x: P.x, z: P.z, colliders: [{ kind: 'cyl', x: P.x, z: P.z, r: 0.17, y0: g(P.x, P.z) - 1, y1: g(P.x, P.z) + 2.6, mat: 'wood' }] });
  // a lying log: low enough to step over, so its top is a step (no invisible wall, no walking through)
  for (const [x, z, yaw] of DRIFTWOOD) add({ type: 'driftwood', x, z, colliders: [{ kind: 'box', x, z, hw: 1.15, hd: 0.15, rot: yaw, y0: g(x, z) - 0.5, y1: g(x, z) + 0.26, mat: 'wood' }] });
  return items;
}

export const LAYOUT = buildLayout();
export const STATIC_COLLIDERS = LAYOUT.flatMap((i) => i.colliders || []);
