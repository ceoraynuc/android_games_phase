// Kai's character physics on Gullwing Isle (pure, used by the game and the Node sim).
// Feet position `pos`, walking on the heightfield and on the tops of colliders; colliders block
// sideways. Water: shallow = wading (slower), deep = the tide sweeps you back.
import { heightAt, normalAt } from './terrain.js';

export const PHYS = {
  run: 6.4, wade: 3.4, carry: 4.7, accel: 17, decel: 24, airAccel: 14, turnRate: 9,
  shore: -0.6,   // deepest water you can WALK into: the sea floor beyond this blocks like a shoreline
  gravity: 27, jumpV: 9.4, carryJumpV: 7.8,
  coyote: 0.11, buffer: 0.13, step: 0.55, radius: 0.36, height: 1.5, deep: -0.75,
  walk: 1.55,  // top walking speed: a small stick tilt walks (gait switches to a run above ~1.8 m/s)
};

// stick tilt -> share of top speed. GTA/RDR-style tiers: the first half of the stick is a calm walk,
// the rest ramps from a jog to the full run, so a light touch never produces a running animation.
export function stickSpeed(m, top) {
  if (m <= 0.08) return 0;
  const walkTop = Math.min(PHYS.walk, top);
  if (m < 0.55) return walkTop * (m - 0.08) / 0.47;
  return walkTop + (top - walkTop) * Math.min(1, (m - 0.55) / 0.4);
}
// water depth over the feet (sea level y = 0) -> speed factor: knee deep is slower, waist deep crawls
export function wadeFactor(depth) { return depth <= 0.05 ? 1 : Math.max(0.32, 1 - (depth - 0.05) * 1.0); }

// collider shapes
//  box:  { kind:'box', x, z, hw, hd, rot, y0, y1, mat }  (rot = yaw radians)
//  cyl:  { kind:'cyl', x, z, r, y0, y1, mat }
//  ring: { kind:'ring', x, z, R, thick, gapA, gapW, y0, y1 } (a round wall with a door gap)
//  ramp: { kind:'ramp', x, z, hw, hd, rot, ya, yb, mat }  walkable slope from -hd (ya) to +hd (yb)

function toLocal(c, px, pz) {
  const dx = px - c.x, dz = pz - c.z;
  const cs = Math.cos(-c.rot || 0), sn = Math.sin(-c.rot || 0);
  return { lx: dx * cs - dz * sn, lz: dx * sn + dz * cs };
}
function fromLocalDir(c, lx, lz) {
  const cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0);
  return { x: lx * cs - lz * sn, z: lx * sn + lz * cs };
}

// top surface height of a collider under (x,z), or -Infinity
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
  if (c.kind === 'cyl') return Math.hypot(x - c.x, z - c.z) <= c.r + pad ? c.y1 : -Infinity;
  return -Infinity;
}

export class Body {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 }; this.vel = { x: 0, y: 0, z: 0 };
    this.grounded = false; this.groundY = 0; this.surface = 'sand'; this.facing = 0;
    this.coyote = 0; this.buffer = 0; this.jumping = false; this.wading = false; this.inDeep = false;
    this.carrying = null; this.knock = 0; this.speed = 0; this.landed = 0; this.airTime = 0;
  }
  spawnAt(p, facing = 0) {
    this.pos = { x: p.x, y: p.y, z: p.z }; this.vel = { x: 0, y: 0, z: 0 };
    this.grounded = true; this.jumping = false; this.facing = facing; this.knock = 0; this.inDeep = false;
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

    const depth = Math.max(0, -p.y);
    const maxSp = (this.carrying ? P.carry : this.wading ? P.wade : P.run) * (this.grounded ? wadeFactor(depth) : 1);
    let mx = input.x || 0, mz = input.z || 0;
    if (this.knock > 0) { mx = 0; mz = 0; }
    const m = Math.min(1, Math.hypot(mx, mz));
    const sp = input.raw ? m * maxSp : stickSpeed(m, maxSp);
    const want = { x: m > 1e-4 ? mx / m * sp : 0, z: m > 1e-4 ? mz / m * sp : 0 };
    // weight: speeding up takes ~0.4 s to a full run, braking ~0.27 s (no instant velocity)
    const braking = Math.hypot(want.x, want.z) < Math.hypot(v.x, v.z) - 0.05 || (want.x * v.x + want.z * v.z) < 0;
    const acc = (this.grounded ? (braking ? P.decel : P.accel) : P.airAccel) * dt;
    const dvx = want.x - v.x, dvz = want.z - v.z, dl = Math.hypot(dvx, dvz);
    if (this.knock <= 0) {
      if (dl <= acc) { v.x = want.x; v.z = want.z; } else { v.x += dvx / dl * acc; v.z += dvz / dl * acc; }
    }
    if (Math.hypot(mx, mz) > 0.15) {
      const target = Math.atan2(mx, mz);
      let d = target - this.facing; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      // turn-rate limit: eased, but never faster than turnRate rad/s (no snapping round on the spot)
      const tr = d * Math.min(1, dt * 12), lim = P.turnRate * dt * (this.grounded ? 1 : 0.6);
      this.facing += Math.max(-lim, Math.min(lim, tr));
    }

    // jump (coyote + buffer), variable height
    if (this.buffer > 0 && this.coyote > 0 && this.knock <= 0) {
      v.y = this.carrying ? P.carryJumpV : P.jumpV;
      this.grounded = false; this.coyote = 0; this.buffer = 0; this.jumping = true; this.airTime = 0;
      this.justJumped = true;
    }
    if (!input.jumpHeld && this.jumping && v.y > 3) v.y = 3 + (v.y - 3) * Math.pow(0.02, dt);
    v.y -= P.gravity * dt;
    if (this.wading && v.y < 0) v.y *= 0.98;

    // horizontal move + collide, sub-stepped (never more than 40% of the radius per step) so a fast
    // knock-back or a long frame cannot tunnel through a thin wall, plank or palm trunk
    const travel = Math.hypot(v.x, v.z) * dt;
    const n = Math.min(8, Math.max(1, Math.ceil(travel / (P.radius * 0.4))));
    const sx0 = p.x, sz0 = p.z;
    const onTerrain = this.grounded && Math.abs(this.groundY - heightAt(p.x, p.z)) < 0.12;
    for (let i = 0; i < n; i++) {
      const ox = p.x, oz = p.z;
      p.x += v.x * dt / n; p.z += v.z * dt / n; this._collide(colliders);
      // shoreline: walking on the sea floor, you cannot wade deeper than P.shore (you never walk out
      // into deep water); slide along the depth contour instead. Jumps / falls are not blocked, so
      // missing a stepping stone still lands you in the deep and the tide sweeps you back.
      if (onTerrain && this.knock <= 0) {
        const h = heightAt(p.x, p.z);
        if (h < P.shore && h < heightAt(ox, oz)) {
          p.x = ox; p.z = oz;
          const nrm = normalAt(ox, oz), nl = Math.hypot(nrm.x, nrm.z) || 1, nx = nrm.x / nl, nz = nrm.z / nl;
          const vn = v.x * nx + v.z * nz;   // normal x/z points downhill = out to sea
          if (vn > 0) { v.x -= vn * nx; v.z -= vn * nz; }
          this.atShore = 0.2;
        }
      }
    }
    this.atShore = Math.max(0, (this.atShore || 0) - dt);

    // vertical
    p.y += v.y * dt;
    const { g, surf } = this.groundAt(p.x, p.z, Math.max(p.y, p.y - v.y * dt), colliders);
    const wasGrounded = this.grounded;
    if (p.y <= g + 0.001 || (this.grounded && p.y - g < P.step && v.y <= 0)) {
      if (!wasGrounded && v.y < -11) this.landed = Math.min(1, -v.y / 20);
      p.y = g; if (v.y < 0) v.y = 0;
      this.grounded = true; this.jumping = false; this.groundY = g;
      this.surface = surf === 'terrain' ? (g < 0.05 ? 'water' : g < 1.6 ? 'sand' : g > 5 ? 'stone' : 'grass') : surf;
    } else {
      this.grounded = false; this.airTime += dt;
    }
    this.wading = this.grounded && p.y < -0.05 && surf === 'terrain';
    this.inDeep = p.y < P.deep && heightAt(p.x, p.z) < P.deep;
    // animation speed = what the feet really covered (blocked at the shore or a wall = no running on the spot)
    this.speed = dt > 0 ? Math.min(Math.hypot(v.x, v.z), Math.hypot(p.x - sx0, p.z - sz0) / dt) : Math.hypot(v.x, v.z);
    // keep inside the world
    p.x = Math.max(-62, Math.min(76, p.x)); p.z = Math.max(-58, Math.min(58, p.z));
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
