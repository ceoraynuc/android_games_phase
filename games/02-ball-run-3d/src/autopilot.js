// Test autopilot: follows the level path, matches the target speed, jumps at gap edges and waits
// for sweepers / sliders. Used by the Node simulation (every level) and by the CI touch test,
// which turns its output into real on-screen joystick and JUMP presses.
import { nearestPathIdx } from './physics.js';

function tReach(d, v0) {
  const a = 22, vm = Math.max(v0, 11);
  if (v0 >= vm) return d / v0;
  const dAcc = (vm * vm - v0 * v0) / (2 * a);
  if (d <= dAcc) return (-v0 + Math.sqrt(v0 * v0 + 2 * a * d)) / a;
  return (vm - v0) / a + (d - dAcc) / vm;
}

export function makePilot() { return { idx: 0, hold: 0, jumpedAt: -1, wait: 0 }; }

export function autoInput(ball, course, pilot, dt) {
  const L = course.L, path = L.path;
  const b = ball;
  pilot.idx = nearestPathIdx(L, b.p, pilot.idx, 4, 24);
  const i = pilot.idx;
  const sp = b.speed();
  const pt = (k) => {
    const q = path[Math.min(path.length - 1, k)];
    if (q.mover !== null && q.mover !== undefined) {
      const m = course.byId.get(q.mover);
      const off = { x: m.cur.x - m.c.x, y: m.cur.y - m.c.y, z: m.cur.z - m.c.z };
      return { ...q, x: q.x + off.x, y: q.y + off.y, z: q.z + off.z };
    }
    return q;
  };
  const la = Math.round(2 + sp * 0.22);
  const T = pt(i + la);
  let dx = T.x - b.p.x, dz = T.z - b.p.z;
  const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;

  // target speed: slowest of the next few points
  let tgt = 30;
  for (let k = i; k < Math.min(path.length, i + 7); k++) tgt = Math.min(tgt, path[k].spd);
  if (b.onIce) tgt = Math.min(tgt, 8.5);

  // hazards ahead: check every path point of the hazard's zone at the time we would reach it;
  // if any is blocked, wait just outside the zone
  for (const hz of L.hazards) {
    const zone = hz.zone ?? 2;
    const z0 = hz.idx - zone, z1 = hz.idx + zone;
    if (i > z0 - 1 || z0 - i > 14) continue; // already committed, or too far
    let blocked = false;
    const v0 = Math.max(sp, 2);
    for (let k = z0; k <= z1 && !blocked; k++) {
      const tk = course.t + tReach(k - i, v0);
      for (const off of [-0.14, 0, 0.14]) {
        if (course.hazardBlocks(hz.pieceId, path[k], tk + off, 0.75) || (hz.pieceId2 != null && course.hazardBlocks(hz.pieceId2, path[k], tk + off, 0.75))) { blocked = true; break; }
      }
    }
    if (blocked) { const gapTo = z0 - 1.5 - i; tgt = Math.min(tgt, gapTo < 2.5 ? 0 : 2 + gapTo * 0.8); }
    break; // only the next hazard matters
  }

  // velocity controller
  // never brake away a boost unless a hazard asks for it
  const along = b.v.x * dx + b.v.z * dz;
  if (tgt >= 8 && along > tgt) tgt = along;
  const wantX = dx * tgt, wantZ = dz * tgt;
  let ix = (wantX - b.v.x) / 3.5, iz = (wantZ - b.v.z) / 3.5;
  const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }

  // jump at gap edges
  let jump = false;
  for (const J of L.jumps) {
    if (J.noJump) continue;
    const rel = J.idx - i;
    if (rel < -1 || rel > 4) continue;
    const s = Math.sin(J.h), c = Math.cos(J.h);
    const before = (J.x - b.p.x) * s + (J.z - b.p.z) * c; // metres before the edge
    const trig = 0.35 + sp * 0.045;
    if (before < trig && before > -0.8 && b.grounded && pilot.jumpedAt !== J.idx) { jump = true; pilot.jumpedAt = J.idx; pilot.hold = 0.3; }
  }
  if (pilot.hold > 0) pilot.hold -= dt;
  return { x: ix, z: iz, jump, held: pilot.hold > 0 || jump };
}
