// Pure player physics (no rendering): capsule-ish AABB vs. course boxes, coyote time, jump
// buffering, variable jump height, moving-platform carry, pushers, spinners and bounce pads.

export const PHYS = {
  gravity: 30, jumpSpeed: 11, runSpeed: 6.5, sprintSpeed: 9.6, bounceSpeed: 17,
  groundAccel: 40, groundDecel: 30, turnBrake: 55, airAccel: 22, turnRate: 10, radius: 0.35, height: 1.7,
  coyote: 0.11, jumpBuffer: 0.12, maxFall: 40,
};

export class Body {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.kb = { x: 0, y: 0, z: 0 };
    this.grounded = false; this.ground = null;
    this.coyote = 0; this.jumpBuf = 0; this.facing = 0;
    this.airTime = 0; this.stun = 0; this.dead = false;
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false; this.bounceEvent = false;
    this.landSpeed = 0;
    this.bouncedOn = null;
  }

  // surface touched this step (ground, or the bounce pad that just launched us)
  get surface() { return this.grounded ? this.ground : (this.bounceEvent ? this.bouncedOn : null); }

  spawnAt(p) {
    this.pos.x = p.x; this.pos.y = p.y; this.pos.z = p.z;
    this.vel.x = this.vel.y = this.vel.z = 0; this.kb.x = this.kb.y = this.kb.z = 0;
    this.grounded = false; this.ground = null; this.dead = false; this.stun = 0; this.airTime = 0;
    this.facing = 0; this.coyote = 0; this.jumpBuf = 0;
  }

  // input: {x, y, sprint, jump (edge), jumpHeld}; camYaw in radians; course: Course
  step(dt, input, camYaw, course) {
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false; this.bounceEvent = false;
    if (this.dead) return;
    const P = PHYS;
    const pos = this.pos, vel = this.vel, kb = this.kb;
    if (this.grounded && this.ground && this.ground.active) {
      pos.x += this.ground.dx; pos.y += this.ground.dy; pos.z += this.ground.dz;
    }
    for (const s of course.solids) {
      if (!s.active || (s.dx === 0 && s.dy === 0 && s.dz === 0) || s === this.ground) continue;
      if (this._overlaps(s)) {
        const pen = this._penetration(s);
        if (pen) {
          pos.x += pen.x; pos.z += pen.z;
          if (pen.y > 0) pos.y += pen.y;
          if (s.isPusher) {
            const len = Math.hypot(pen.x, pen.z) || 1;
            kb.x = pen.x / len * 9.5; kb.z = pen.z / len * 9.5;
            vel.y = Math.max(vel.y, 5.5); this.grounded = false; this.stun = 0.35; this.bumpEvent = true;
          }
        }
      }
    }

    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const wx = rx * input.x + fx * input.y, wz = rz * input.x + fz * input.y;
    const mag = Math.min(1, Math.hypot(wx, wz));
    const speed = input.sprint ? P.sprintSpeed : P.runSpeed;
    const control = this.stun > 0 ? 0.25 : 1;
    // weight and momentum (Dec 15): the velocity vector eases towards the target at a limited rate:
    // speeding up uses groundAccel (~0.16 s to full run), stopping groundDecel (~0.22 s), and a
    // sharp change of direction brakes harder (turnBrake) instead of flipping the velocity instantly.
    const tx = wx * speed, tz = wz * speed;
    const dvx = tx - vel.x, dvz = tz - vel.z, dv = Math.hypot(dvx, dvz);
    if (dv > 1e-6) {
      const cur = Math.hypot(vel.x, vel.z), tgt = Math.hypot(tx, tz);
      const along = cur > 0.1 && tgt > 0.1 ? (vel.x * tx + vel.z * tz) / (cur * tgt) : 1;
      let rate;
      if (!this.grounded) rate = P.airAccel;
      else if (tgt < 0.1) rate = P.groundDecel;
      else if (along < 0.3) rate = P.turnBrake;
      else rate = tgt >= cur ? P.groundAccel : P.groundDecel;
      const k = Math.min(1, rate * control * dt / dv);
      vel.x += dvx * k; vel.z += dvz * k;
    }
    // turn-rate limit: the body turns at most turnRate rad/s (a 180° turn takes ~0.3 s), smoothly
    if (mag > 0.1) {
      let d = Math.atan2(wx, wz) - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const want = d * Math.min(1, dt * 14), lim = P.turnRate * dt * (this.grounded ? 1 : 0.7);
      this.facing += Math.max(-lim, Math.min(lim, want));
    }
    this.stun = Math.max(0, this.stun - dt);

    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    this.jumpBuf = input.jump ? P.jumpBuffer : Math.max(0, this.jumpBuf - dt);
    if (this.jumpBuf > 0 && this.coyote > 0) {
      vel.y = P.jumpSpeed; this.grounded = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.jumpedEvent = true;
    }
    let g = P.gravity;
    if (vel.y > 0 && !input.jumpHeld && !this.bouncing) g *= 1.65;
    if (vel.y < 0) { g *= 1.1; this.bouncing = false; }
    vel.y = Math.max(-P.maxFall, vel.y - g * dt);

    const kd = Math.exp(-3.5 * dt);
    kb.x *= kd; kb.z *= kd;

    const vx = vel.x + kb.x, vz = vel.z + kb.z;
    const wasGrounded = this.grounded;
    const prevVy = vel.y;
    const prevGround = this.ground;
    this.grounded = false; this.ground = null;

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

    if (!this.grounded && wasGrounded && vel.y <= 0 && prevGround && prevGround.active) {
      const top = prevGround.y + prevGround.hy;
      if (this._withinXZ(prevGround, -0.02) && pos.y > top - 0.05 && pos.y < top + 0.25) {
        pos.y = top; vel.y = 0; this.grounded = true; this.ground = prevGround;
      }
    }

    if (this.grounded) {
      if (!wasGrounded && this.airTime > 0.2 && prevVy < -3) { this.landedEvent = true; this.landSpeed = -prevVy; }
      this.airTime = 0;
      if (this.ground && this.ground.bounce) {
        vel.y = P.bounceSpeed; this.grounded = false; this.bounceEvent = true; this.bouncing = true;
        this.ground.squash = 1; this.bouncedOn = this.ground; this.ground = null; this.coyote = 0;
      }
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
    if (py < 0.5) opts.push({ x: 0, y: py, z: 0, m: py });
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
    const push = 3.6 + Math.abs(sp.speed) * Math.min(2.2, Math.max(1.2, Math.abs(lx))) * 0.85; // fair: a shove, not a launch
    this.kb.x = nx * push; this.kb.z = nz * push;
    this.vel.x = 0; this.vel.z = 0;
    this.vel.y = Math.max(this.vel.y, 5.5);
    this.grounded = false; this.ground = null; this.stun = 0.4; this.bumpEvent = true;
  }
}

export function approach(v, t, d) { return v < t ? Math.min(t, v + d) : Math.max(t, v - d); }
export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
