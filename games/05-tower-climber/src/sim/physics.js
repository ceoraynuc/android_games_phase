// Squire physics in unwrapped tower space (x = out from the wall, y = up, z = along the wall).
// AABB body vs. course boxes with coyote time, jump buffering, variable jump height, moving-platform
// carry and rotating-beam shoves (shared tech from Game 1), plus what the tower needs: the wall,
// ladders (push towards the wall to climb, hop onto the ledge at the top) and wind gusts.

export const PHYS = {
  gravity: 30, jumpSpeed: 11, runSpeed: 6.2, sprintSpeed: 9.0, climbSpeed: 3.4,
  groundAccel: 30, groundDecel: 42, airAccel: 24, turnRate: 10, radius: 0.33, height: 1.4,
  coyote: 0.11, jumpBuffer: 0.12, maxFall: 38,
};

export class Body {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.kb = { x: 0, y: 0, z: 0 };
    this.grounded = false; this.ground = null;
    this.coyote = 0; this.jumpBuf = 0; this.facing = 0;
    this.airTime = 0; this.stun = 0;
    this.climbing = null; this.ladderExit = false;
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false;
    this.landSpeed = 0; this.dist = 0;
  }

  spawnAt(p) {
    this.pos.x = p.x; this.pos.y = p.y; this.pos.z = p.z;
    this.vel.x = this.vel.y = this.vel.z = 0; this.kb.x = this.kb.y = this.kb.z = 0;
    this.grounded = false; this.ground = null; this.stun = 0; this.airTime = 0;
    this.facing = 0; this.coyote = 0; this.jumpBuf = 0; this.climbing = null; this.moveSpeed = 0;
  }

  // input: {x, y, sprint, jump (edge), jumpHeld}; camYaw: yaw of the camera in tower space
  step(dt, input, camYaw, course) {
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false; this.ladderExit = false;
    const P = PHYS, pos = this.pos, vel = this.vel, kb = this.kb;
    if (this.grounded && this.ground && this.ground.active) {
      pos.x += this.ground.dx; pos.y += this.ground.dy; pos.z += this.ground.dz;
    }
    // moving solids push the body out of them
    for (const s of course.solids) {
      if (!s.active || (s.dx === 0 && s.dy === 0 && s.dz === 0) || s === this.ground) continue;
      if (this._overlaps(s)) {
        const pen = this._penetration(s);
        if (pen) { pos.x += pen.x; pos.z += pen.z; if (pen.y > 0) pos.y += pen.y; }
      }
    }

    // camera-relative input -> tower space
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const wx = rx * input.x + fx * input.y, wz = rz * input.x + fz * input.y;
    const mag = Math.min(1, Math.hypot(wx, wz));

    // ladders: walk into one and push towards the wall (or up) to climb
    if (!this.climbing) {
      for (const ld of course.ladders) {
        if (Math.abs(pos.z - ld.z) < 0.6 && pos.x < 1.05 && pos.y > ld.y0 - 0.3 && pos.y < ld.y1 - 0.4 && wx < -0.35 && this.stun <= 0) {
          this.climbing = ld; vel.x = vel.y = vel.z = 0; kb.x = kb.z = 0; this.grounded = false; this.ground = null;
          break;
        }
      }
    }
    if (this.climbing) {
      const ld = this.climbing;
      pos.z += (ld.z - pos.z) * Math.min(1, dt * 12);
      pos.x += (ld.x - pos.x) * Math.min(1, dt * 12);
      const up = Math.max(-wx, input.y, 0) > 0.3 ? 1 : (wx > 0.6 ? -1 : 0);
      vel.y = up * P.climbSpeed * (input.sprint ? 1.25 : 1);
      pos.y += vel.y * dt;
      this.dist += Math.abs(vel.y * dt);
      this.facing = -Math.PI / 2; // faces the wall
      if (pos.y < ld.y0) { pos.y = ld.y0; this.climbing = null; this.grounded = true; }
      if (input.jump) { // jump off backwards
        this.climbing = null; vel.y = P.jumpSpeed * 0.6; kb.x = 4; this.jumpedEvent = true;
      } else if (pos.y >= ld.y1 - 0.15) {
        // mantle: hop up and onto the ledge above
        this.climbing = null; vel.y = 7.2; vel.z = 0; kb.z = 4.2; kb.x = 1.2; this.ladderExit = true; this.ladderHop = true; this.facing = 0;
      }
      this.coyote = 0; this.airTime = 0;
      this.moveSpeed = 0; return;
    }

    const speed = input.sprint ? P.sprintSpeed : P.runSpeed;
    const control = this.stun > 0 ? 0.25 : 1;
    // weight: accelerate to a run in ~0.2 s (was ~0.11 s), brake a little faster; per axis (the
    // level autopilot and the jump tuning rely on that)
    const tx = wx * speed, tz = wz * speed;
    const braking = Math.hypot(tx, tz) < Math.hypot(vel.x, vel.z) - 0.05 || tx * vel.x + tz * vel.z < 0;
    const accel = (this.grounded ? (braking ? P.groundDecel : P.groundAccel) : P.airAccel) * control;
    vel.x = approach(vel.x, tx, accel * dt);
    vel.z = approach(vel.z, tz, accel * dt);
    if (mag > 0.1) {
      // eased turn with a hard turn-rate limit (no snapping round on the spot)
      const f0 = this.facing, f1 = lerpAngle(f0, Math.atan2(wx, wz), Math.min(1, dt * 14));
      const lim = P.turnRate * dt * (this.grounded ? 1 : 0.6);
      this.facing = f0 + Math.max(-lim, Math.min(lim, f1 - f0));
    }
    this.stun = Math.max(0, this.stun - dt);

    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    this.jumpBuf = input.jump ? P.jumpBuffer : Math.max(0, this.jumpBuf - dt);
    if (this.jumpBuf > 0 && this.coyote > 0) {
      vel.y = P.jumpSpeed; this.grounded = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.jumpedEvent = true;
    }
    let g = P.gravity;
    if (vel.y > 0 && !input.jumpHeld && !this.ladderHop) g *= 1.65;
    if (vel.y < 0) { g *= 1.1; this.ladderHop = false; }
    vel.y = Math.max(-P.maxFall, vel.y - g * dt);

    // wind gusts push back along the wall (less when you are crouched on the ground)
    const wind = course.windAt(pos);
    if (wind > 0) kb.z = approach(kb.z, -wind * (this.grounded ? 0.75 : 1), 20 * dt);

    const kd = Math.exp(-3.5 * dt);
    if (wind <= 0) kb.z *= kd;
    kb.x *= kd;

    const vx = vel.x + kb.x, vz = vel.z + kb.z;
    const wasGrounded = this.grounded, prevVy = vel.y, prevGround = this.ground;
    this.grounded = false; this.ground = null;
    const ox = pos.x, oz = pos.z;
    // swept in sub-steps of at most 0.2 m, so a fast fall, bounce or shove cannot tunnel through a
    // thin platform or wall (one step at 40 m/s would move 0.67 m, more than a slab is thick)
    const nSub = Math.min(6, Math.max(1, Math.ceil(Math.max(Math.abs(vx), Math.abs(vz), Math.abs(vel.y)) * dt / 0.2)));
    const h = dt / nSub;
    for (let i = 0; i < nSub; i++) {
      const sx = i === 0 ? vx : vel.x + kb.x, sz = i === 0 ? vz : vel.z + kb.z;
      pos.x += sx * h; this._resolve(course, 'x', sx);
      pos.z += sz * h; this._resolve(course, 'z', sz);
      pos.y += vel.y * h; this._resolve(course, 'y', vel.y);
    }
    // the tower wall
    if (pos.x < P.radius) { pos.x = P.radius; if (vel.x < 0) vel.x = 0; if (kb.x < 0) kb.x = 0; }
    // what the feet really covered this step (for the animation): pushing into a wall = standing, not running on the spot
    this.moveSpeed = dt > 0 ? Math.min(Math.hypot(vx, vz), Math.hypot(pos.x - ox, pos.z - oz) / dt) : 0;

    // stick to the ground when walking off a tiny step
    if (!this.grounded && wasGrounded && vel.y <= 0 && prevGround && prevGround.active) {
      const top = prevGround.y + prevGround.hy;
      if (this._withinXZ(prevGround, -0.02) && pos.y > top - 0.05 && pos.y < top + 0.25) {
        pos.y = top; vel.y = 0; this.grounded = true; this.ground = prevGround;
      }
    }
    if (this.grounded) {
      this.dist += Math.hypot(pos.x - ox, pos.z - oz);
      if (!wasGrounded && this.airTime > 0.18 && prevVy < -3) { this.landedEvent = true; this.landSpeed = -prevVy; }
      this.airTime = 0;
    } else this.airTime += dt;

    for (const sp of course.spinners) this._spinnerHit(sp);
  }

  _withinXZ(s, margin) {
    const r = PHYS.radius + margin, p = this.pos;
    return p.x > s.x - s.hx - r && p.x < s.x + s.hx + r && p.z > s.z - s.hz - r && p.z < s.z + s.hz + r;
  }

  _overlaps(s) {
    const r = PHYS.radius, p = this.pos;
    return p.x + r > s.x - s.hx && p.x - r < s.x + s.hx && p.z + r > s.z - s.hz && p.z - r < s.z + s.hz &&
      p.y + PHYS.height > s.y - s.hy && p.y < s.y + s.hy;
  }

  _penetration(s) {
    const r = PHYS.radius, p = this.pos;
    const px1 = (s.x + s.hx) - (p.x - r), px2 = (p.x + r) - (s.x - s.hx);
    const pz1 = (s.z + s.hz) - (p.z - r), pz2 = (p.z + r) - (s.z - s.hz);
    const py = (s.y + s.hy) - p.y;
    const opts = [
      { x: px1, y: 0, z: 0, m: px1 }, { x: -px2, y: 0, z: 0, m: px2 },
      { x: 0, y: 0, z: pz1, m: pz1 }, { x: 0, y: 0, z: -pz2, m: pz2 },
    ];
    if (py < 0.6) opts.push({ x: 0, y: py, z: 0, m: py });
    opts.sort((a, b) => a.m - b.m);
    return opts[0];
  }

  _resolve(course, axis, v) {
    const r = PHYS.radius, H = PHYS.height, p = this.pos;
    for (const s of course.solids) {
      if (!s.active) continue;
      if (!(p.x + r > s.x - s.hx && p.x - r < s.x + s.hx && p.z + r > s.z - s.hz && p.z - r < s.z + s.hz &&
        p.y + H > s.y - s.hy && p.y < s.y + s.hy)) continue;
      if (axis === 'x' || axis === 'z') {
        const top = s.y + s.hy;
        if (top - p.y < 0.3 && this.vel.y <= 0.5) { p.y = top; this.vel.y = 0; this.grounded = true; this.ground = s; continue; }
        if (axis === 'x') { p.x = v > 0 ? s.x - s.hx - r - 0.001 : s.x + s.hx + r + 0.001; this.vel.x = 0; this.kb.x *= -0.3; }
        else { p.z = v > 0 ? s.z - s.hz - r - 0.001 : s.z + s.hz + r + 0.001; this.vel.z = 0; this.kb.z *= -0.3; }
      } else if (v <= 0) {
        p.y = s.y + s.hy; this.vel.y = 0; this.grounded = true; this.ground = s;
      } else {
        p.y = s.y - s.hy - H - 0.001; this.vel.y = 0;
      }
    }
  }

  // rotating beams turn around the platform's centre (in the x/z plane) and shove you off
  _spinnerHit(sp) {
    const sl = sp.solid;
    if (!sl.active) return;
    const baseY = sl.y + sl.hy;
    const y0 = baseY + sp.y0, y1 = baseY + sp.y1;
    const p = this.pos;
    if (p.y > y1 || p.y + PHYS.height < y0) return;
    const px = p.x - sl.x, pz = p.z - sl.z;
    const c = Math.cos(sp.angle), s = Math.sin(sp.angle);
    const lx = px * c - pz * s;
    const lz = px * s + pz * c;
    const r = PHYS.radius;
    if (Math.abs(lx) > sp.len + r || Math.abs(lz) > sp.ht + r) return;
    const side = lz >= 0 ? 1 : -1;
    const newLz = side * (sp.ht + r + 0.02);
    const nx = s * side, nz = c * side;
    p.x = sl.x + lx * c + newLz * s;
    p.z = sl.z - lx * s + newLz * c;
    const push = 2.6 + Math.abs(sp.speed) * Math.min(1.8, Math.max(1.0, Math.abs(lx))) * 0.6; // a shove, not a launch
    this.kb.x = nx * push; this.kb.z = nz * push;
    this.vel.x = 0; this.vel.z = 0;
    this.vel.y = Math.max(this.vel.y, 5.0);
    this.grounded = false; this.ground = null; this.stun = 0.3; this.bumpEvent = true;
  }
}

export function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
