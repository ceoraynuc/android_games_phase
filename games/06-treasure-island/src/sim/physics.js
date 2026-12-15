// Kai's character physics on Gullwing Isle (pure, used by the game and the Node sim).
// Feet position `pos`, walking on the heightfield and on the tops of colliders; colliders block
// sideways. Water: shallow = wading (slower), deep = the tide sweeps you back.
import { heightAt } from './terrain.js';

export const PHYS = {
  run: 6.4, walk: 2.0, wade: 2.4, carry: 4.7,
  accel: 20, brake: 28, airAccel: 9, gravity: 27, jumpV: 9.4, carryJumpV: 7.8,
  coyote: 0.11, buffer: 0.13, step: 0.55, radius: 0.36, height: 1.5,
  // water (sea level y = 0): ankle-deep splashes, wading slows with depth, the surf pushes you back
  // towards the beach past `surf`, and past `deep` the tide sweeps you back to the last campfire
  wadeFrom: 0.06, surf: 0.4, limit: 0.64, deep: -0.75,
  turnRate: 11, maxSub: 0.12,
};

// stick magnitude -> wanted speed: the first 60% of the stick is a calm walk (up to PHYS.walk),
// the rest ramps to a full run, so walking and running are both easy to hold on a phone
export function stickSpeed(m, max) {
  if (m <= 0) return 0;
  const P = PHYS;
  const v = m < 0.6 ? (m / 0.6) * P.walk : P.walk + ((m - 0.6) / 0.4) * (P.run - P.walk);
  return Math.min(max, v);
}

// collider shapes
//  box:  { kind:'box', x, z, hw, hd, rot, y0, y1, mat }  (rot = yaw radians)
//  cyl:  { kind:'cyl', x, z, r, y0, y1, mat }
//  ring: { kind:'ring', x, z, R, thick, gapA, gapW, y0, y1 } (a round wall with a door gap)
//  ramp: { kind:'ramp', x, z, hw, hd, rot, ya, yb, mat }  walkable slope from -hd (ya) to +hd (yb)

// `rot` uses Babylon's rotation.y convention (local +x -> (cos r, -sin r), local +z -> (sin r, cos r)),
// so a collider and the mesh built with the same `rot` always line up
function toLocal(c, px, pz) {
  const dx = px - c.x, dz = pz - c.z;
  const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
  return { lx: dx * cs - dz * sn, lz: dx * sn + dz * cs };
}
function fromLocalDir(c, lx, lz) {
  const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
  return { x: lx * cs + lz * sn, z: -lx * sn + lz * cs };
}

// top surface height of a collider under (x,z), or -Infinity
export { toLocal };
export function topAt(c, x, z, pad = 0) {
  if (c.kind === 'box') {
    const { lx, lz } = toLocal(c, x, z);
    return Math.abs(lx) <= c.hw + pad && Math.abs(lz) <= c.hd + pad ? c.y1 : -Infinity;
  }
  if (c.kind === 'ramp') {
    const { lx, lz } = toLocal(c, x, z);
    if (Math.abs(lx) > c.hw + pad || Math.abs(lz) > c.hd + pad) return -Infinity;
    const t = Math.min(1, Math.max(0, (lz + c.hd) / (2 * c.hd)));
    return c.ya + (c.yb - c.ya) * t;
  }
  if (c.kind === 'cyl') {
    const d = Math.hypot(x - c.x, z - c.z);
    if (d > c.r + pad) return -Infinity;
    // rounded boulders: the top follows the dome, so feet rest on the rock where they stand
    if (c.dome) { const u = Math.min(1, d / c.dome.rx); return Math.min(c.y1, c.dome.cy + c.dome.ry * Math.sqrt(1 - u * u)); }
    return c.y1;
  }
  return -Infinity;
}

export class Body {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 };
    this.grounded = false; this.groundY = 0; this.surface = 'sand'; this.facing = 0;
    this.coyote = 0; this.buffer = 0; this.jumping = false; this.wading = false; this.inDeep = false;
    this.carrying = null; this.knock = 0; this.speed = 0; this.landed = 0; this.airTime = 0;
    this.onTerrain = true; this.depth = 0; this.turnRate = 0; this.landSpeed = 0;
  }
  spawnAt(p, facing = 0) {
    this.pos = { x: p.x, y: p.y, z: p.z }; this.vel = { x: 0, y: 0, z: 0 };
    this.grounded = true; this.jumping = false; this.facing = facing; this.knock = 0; this.inDeep = false;
    this.onTerrain = true; this.depth = 0; this.turnRate = 0; this.landSpeed = 0; this.wading = false;
  }
  knockBack(dx, dz, power = 7) {
    const l = Math.hypot(dx, dz) || 1;
    this.vel.x = dx / l * power; this.vel.z = dz / l * power; this.vel.y = 5.5;
    this.grounded = false; this.knock = 0.45;
  }

  // ground height under a point among terrain + colliders reachable from feet height y
  groundAt(x, z, y, colliders) {
    let g = heightAt(x, z), surf = 'terrain';
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.off) continue;
      const t = topAt(c, x, z, -0.05);
      if (t > g && t <= y + PHYS.step) { g = t; surf = c.mat || 'wood'; }
    }
    return { g, surf };
  }

  // input: { x, z } world-space move (|v| <= 1), jump (pressed), jumpHeld
  step(dt, input, colliders) {
    const P = PHYS;
    const p = this.pos, v = this.vel;
    if (input.jump) this.buffer = P.buffer;
    this.buffer = Math.max(0, this.buffer - dt);
    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    this.knock = Math.max(0, this.knock - dt);

    // water depth under Kai's feet (sea level 0); only on the island floor, not on piers/stones
    const depth = this.onTerrain ? Math.max(0, -p.y) : 0;
    this.depth = depth;
    const wadeK = Math.min(1, Math.max(0, (depth - P.wadeFrom) / (P.surf - P.wadeFrom)));
    let maxSp = this.carrying ? P.carry : P.run;
    if (depth > P.wadeFrom) maxSp = Math.min(maxSp, P.wade + (P.walk * 0.55 - P.wade) * wadeK); // 2.6 -> 1.3 m/s
    else if (depth > 0.005) maxSp *= 0.85; // ankle-deep surf: splashy, a little slower
    let mx = input.x || 0, mz = input.z || 0;
    if (this.knock > 0) { mx = 0; mz = 0; }
    const mag = Math.min(1, Math.hypot(mx, mz));
    const wantSp = stickSpeed(mag, maxSp);
    const want = mag > 1e-4 ? { x: mx / mag * wantSp, z: mz / mag * wantSp } : { x: 0, z: 0 };
    // weight and momentum: gentle acceleration, firmer braking (also when reversing)
    const dvx = want.x - v.x, dvz = want.z - v.z, dl = Math.hypot(dvx, dvz);
    const sp0 = Math.hypot(v.x, v.z);
    const braking = wantSp < sp0 - 0.05 || (v.x * want.x + v.z * want.z) < 0;
    let rate = this.grounded ? (braking ? P.brake : P.accel) : P.airAccel;
    if (depth > P.wadeFrom) rate = sp0 > maxSp + 0.1 ? 45 : rate * 0.7; // water drags a runner down to a wade at once
    const acc = rate * dt;
    if (this.knock <= 0) {
      if (dl <= acc) { v.x = want.x; v.z = want.z; } else { v.x += dvx / dl * acc; v.z += dvz / dl * acc; }
    }
    // shore limit: past PHYS.surf the sea floor's slope decides what is "seaward"; the deeper it gets
    // the less you can wade further out (zero at `limit`), and beyond it the surf pushes you back.
    // You can still wade along the shore. Only a jump or a fall puts you in deep water (the tide).
    if (this.grounded && this.onTerrain && depth > P.surf) {
      const e = 0.6, gx = heightAt(p.x + e, p.z) - heightAt(p.x - e, p.z), gz = heightAt(p.x, p.z + e) - heightAt(p.x, p.z - e);
      const gl = Math.hypot(gx, gz);
      if (gl > 1e-4) {
        const nx = gx / gl, nz = gz / gl; // towards the beach
        const allowed = Math.max(0, (P.limit - depth) / (P.limit - P.surf)) * 1.2;
        const seaward = -(v.x * nx + v.z * nz);
        if (seaward > allowed) { v.x += nx * (seaward - allowed); v.z += nz * (seaward - allowed); }
        if (depth > P.limit) { const push = Math.min(1.5, (depth - P.limit) * 8); v.x += nx * push * dt * 6; v.z += nz * push * dt * 6; }
      }
    }
    // turn towards the stick at a limited rate (a quick but visible turn, not a snap)
    const prevFacing = this.facing;
    if (mag > 0.15 && this.knock <= 0) {
      const target = Math.atan2(mx, mz);
      let d = target - this.facing; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const maxTurn = P.turnRate * dt * (this.grounded ? 1 : 0.5);
      this.facing += Math.max(-maxTurn, Math.min(maxTurn, d * Math.min(1, dt * 14)));
    }
    let tr = this.facing - prevFacing; while (tr > Math.PI) tr -= 2 * Math.PI; while (tr < -Math.PI) tr += 2 * Math.PI;
    this.turnRate = tr / Math.max(dt, 1e-4);

    // jump (coyote + buffer), variable height; weaker from water
    if (this.buffer > 0 && this.coyote > 0 && this.knock <= 0) {
      v.y = (this.carrying ? P.carryJumpV : P.jumpV) * (1 - 0.3 * wadeK);
      this.grounded = false; this.coyote = 0; this.buffer = 0; this.jumping = true; this.airTime = 0;
      this.justJumped = true;
    }
    if (!input.jumpHeld && this.jumping && v.y > 3) v.y = 3 + (v.y - 3) * Math.pow(0.02, dt);
    v.y -= P.gravity * dt;
    if (p.y < 0 && v.y < 0) v.y *= Math.pow(0.2, dt); // water drag when dropping into the sea

    // swept movement: sub-steps short enough that nothing can be skipped, collide every sub-step
    const travel = Math.max(Math.hypot(v.x, v.z) * dt, Math.abs(v.y) * dt * 0.5);
    const n = Math.min(8, Math.max(1, Math.ceil(travel / P.maxSub)));
    const h = dt / n;
    const wasGrounded = this.grounded;
    let landedV = 0;
    for (let i = 0; i < n; i++) {
      p.x += v.x * h; p.z += v.z * h;
      this._collide(colliders);
      this._collide(colliders);
      const yPrev = p.y;
      p.y += v.y * h;
      const { g, surf } = this.groundAt(p.x, p.z, Math.max(p.y, yPrev), colliders);
      if (p.y <= g + 0.001 || (this.grounded && p.y - g < P.step && v.y <= 0)) {
        if (!this.grounded && v.y < 0) landedV = Math.min(landedV, v.y);
        p.y = g; if (v.y < 0) v.y = 0;
        this.grounded = true; this.jumping = false; this.groundY = g; this.onTerrain = surf === 'terrain';
        this.surface = surf === 'terrain' ? (g < 0.05 ? 'water' : g < 1.6 ? 'sand' : g > 5 ? 'stone' : 'grass') : surf;
      } else {
        this.grounded = false;
      }
      // head bump: something solid right above while rising
      if (v.y > 0 && this._ceiling(colliders)) v.y = 0;
    }
    if (!this.grounded) { this.airTime += dt; this.onTerrain = true; }
    if (!wasGrounded && this.grounded) {
      this.landSpeed = -landedV; // for the landing animation (0 = soft step down)
      if (landedV < -11) this.landed = Math.min(1, -landedV / 20);
    }
    this.wading = this.grounded && this.onTerrain && p.y < -P.wadeFrom;
    this.inDeep = p.y < P.deep && heightAt(p.x, p.z) < P.deep;
    this.speed = Math.hypot(v.x, v.z);
    // keep inside the world
    p.x = Math.max(-62, Math.min(76, p.x)); p.z = Math.max(-58, Math.min(58, p.z));
  }

  _ceiling(colliders) {
    const p = this.pos, top = p.y + PHYS.height;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.off || c.kind === 'ring' || c.kind === 'ramp' || c.y0 === undefined) continue;
      if (c.y0 < top - 0.15 || c.y0 > top + 0.05) continue;
      if (topAt(c, p.x, p.z, -0.1) > -Infinity) return true;
    }
    return false;
  }

  _collide(colliders) {
    const p = this.pos, r = PHYS.radius;
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.off) continue;
      if (c.kind === 'ring') {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz);
        if (p.y > c.y1 || p.y + PHYS.height < c.y0) continue;
        let a = Math.atan2(dz, dx) - c.gapA; while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI;
        if (Math.abs(a) < c.gapW) continue;
        const inner = c.R - c.thick, outer = c.R + c.thick;
        if (d > inner - r && d < outer + r) {
          const toIn = d - (inner - r), toOut = outer + r - d;
          const nd = toIn < toOut ? inner - r : outer + r;
          p.x = c.x + dx / (d || 1) * nd; p.z = c.z + dz / (d || 1) * nd;
        }
        continue;
      }
      if (c.kind === 'ramp') continue;
      // only block if the collider top is above a step and its bottom is below the head
      if (c.y1 <= p.y + PHYS.step || c.y0 >= p.y + PHYS.height) continue;
      if (c.kind === 'cyl') {
        const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + r;
        if (d < min) {
          if (d < 1e-4) { p.x += min; continue; }
          p.x = c.x + dx / d * min; p.z = c.z + dz / d * min;
          const vn = (this.vel.x * dx + this.vel.z * dz) / d;
          if (vn < 0) { this.vel.x -= vn * dx / d; this.vel.z -= vn * dz / d; }
        }
      } else if (c.kind === 'box') {
        const { lx, lz } = toLocal(c, p.x, p.z);
        const cx = Math.max(-c.hw, Math.min(c.hw, lx)), cz = Math.max(-c.hd, Math.min(c.hd, lz));
        let nx = lx - cx, nz = lz - cz, d = Math.hypot(nx, nz);
        if (d < r) {
          if (d < 1e-5) { // inside: push out along the shallowest axis
            const px = c.hw - Math.abs(lx), pz = c.hd - Math.abs(lz);
            if (px < pz) { nx = Math.sign(lx) || 1; nz = 0; d = 0; const w = fromLocalDir(c, nx * (px + r), 0); p.x += w.x; p.z += w.z; }
            else { nx = 0; nz = Math.sign(lz) || 1; const w = fromLocalDir(c, 0, nz * (pz + r)); p.x += w.x; p.z += w.z; }
            continue;
          }
          const push = r - d;
          const w = fromLocalDir(c, nx / d * push, nz / d * push);
          p.x += w.x; p.z += w.z;
          const wn = fromLocalDir(c, nx / d, nz / d);
          const vn = this.vel.x * wn.x + this.vel.z * wn.z;
          if (vn < 0) { this.vel.x -= vn * wn.x; this.vel.z -= vn * wn.z; }
        }
      }
    }
  }
}
