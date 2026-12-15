// Pure player physics (no rendering): an upright capsule (radius × height) against the course's
// solids (boxes and round columns), coyote time, jump buffering, variable jump height,
// moving-platform carry, pushers, spinners and bounce pads.
//
// Movement (Dec 15 rework, Rayyan: "walking through blocks", "walk looks like a run"):
// - two clear gaits from the stick: a small push walks (up to 1.7 m/s), a full push runs (6.5 m/s);
//   keyboard / full stick always runs. `wantSpeed` tells the animation which gait the player asked for.
// - weight and momentum: speeding up, slowing down and turning around each have their own rate.
// - swept movement: every step is cut into sub-steps no longer than 0.12 m, so a sprint, a shove or
//   a long fall can never skip through a thin wall, a column or a floor.
// - every solid prop (skirt columns, waystones, shrines, pillars, crates) is a collider; round
//   things push out along their normal, so you slide round a column instead of snagging on it.
// - running into a wall gives a small bump (wallBumpEvent) instead of a dead stop.

export const PHYS = {
  gravity: 30, jumpSpeed: 11, runSpeed: 6.5, sprintSpeed: 9.6, walkSpeed: 1.7, bounceSpeed: 17,
  accel: 34, decel: 34, skid: 50, airAccel: 26, radius: 0.35, height: 1.7, stepUp: 0.34,
  coyote: 0.11, jumpBuffer: 0.12, maxFall: 40, subStep: 0.12,
};

// stick deflection -> wanted ground speed. Below 0.62 the stick walks; above it runs. The jump
// between the two ranges is smoothed by acceleration and the animation's gait hysteresis.
export function stickSpeed(mag, runSpeed) {
  if (mag < 0.06) return 0;
  if (mag < 0.62) return PHYS.walkSpeed * Math.min(1, (mag - 0.06) / 0.5 + 0.12);
  return 3.8 + (runSpeed - 3.8) * Math.min(1, (mag - 0.62) / 0.3);
}

export class Body {
  constructor() {
    this.pos = { x: 0, y: 0, z: 0 };
    this.vel = { x: 0, y: 0, z: 0 };
    this.kb = { x: 0, y: 0, z: 0 };
    this.grounded = false; this.ground = null;
    this.coyote = 0; this.jumpBuf = 0; this.facing = 0;
    this.airTime = 0; this.stun = 0; this.dead = false;
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false; this.bounceEvent = false;
    this.wallBumpEvent = false; this.wallBumpSpeed = 0; this.bumpCool = 0;
    this.landSpeed = 0; this.wantSpeed = 0; this.stepUpEvent = 0;
    this.bouncedOn = null;
  }

  // surface touched this step (ground, or the bounce pad that just launched us)
  get surface() { return this.grounded ? this.ground : (this.bounceEvent ? this.bouncedOn : null); }

  spawnAt(p) {
    this.pos.x = p.x; this.pos.y = p.y; this.pos.z = p.z;
    this.vel.x = this.vel.y = this.vel.z = 0; this.kb.x = this.kb.y = this.kb.z = 0;
    this.grounded = false; this.ground = null; this.dead = false; this.stun = 0; this.airTime = 0;
    this.facing = 0; this.coyote = 0; this.jumpBuf = 0; this.wantSpeed = 0; this.bumpCool = 0;
  }

  // input: {x, y, sprint, jump (edge), jumpHeld}; camYaw in radians; course: Course
  step(dt, input, camYaw, course) {
    this.landedEvent = false; this.jumpedEvent = false; this.bumpEvent = false; this.bounceEvent = false;
    this.wallBumpEvent = false; this.stepUpEvent = 0;
    if (this.dead) return;
    const P = PHYS;
    const pos = this.pos, vel = this.vel, kb = this.kb;
    if (this.grounded && this.ground && this.ground.active) {
      pos.x += this.ground.dx; pos.y += this.ground.dy; pos.z += this.ground.dz;
    }
    // moving solids (rams, drifting stones) that moved into us push us out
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

    // ---- wanted velocity (camera space -> world), gait speed from the stick
    const fx = Math.sin(camYaw), fz = Math.cos(camYaw);
    const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);
    const wx = rx * input.x + fx * input.y, wz = rz * input.x + fz * input.y;
    const mag = Math.min(1, Math.hypot(wx, wz));
    const top = input.sprint ? P.sprintSpeed : P.runSpeed;
    const want = stickSpeed(mag, top);
    this.wantSpeed = want;
    const dl = Math.hypot(wx, wz) || 1;
    const tx = wx / dl * want, tz = wz / dl * want;
    const control = this.stun > 0 ? 0.25 : 1;
    if (this.grounded) {
      // speeding up, slowing down and reversing each have their own rate (weight + momentum)
      const hs = Math.hypot(vel.x, vel.z);
      const along = hs > 0.01 ? (tx * vel.x + tz * vel.z) / hs : want;
      let rate = want > hs + 0.05 ? P.accel : P.decel;
      if (hs > 1 && along < 0) rate = P.skid;
      approach2(vel, tx, tz, rate * control * dt);
    } else {
      vel.x = approach(vel.x, tx, P.airAccel * control * dt);
      vel.z = approach(vel.z, tz, P.airAccel * control * dt);
    }
    // face where we are going: the velocity when moving, the stick when starting off
    const hsNow = Math.hypot(vel.x, vel.z);
    if (hsNow > 0.6) this.facing = lerpAngle(this.facing, Math.atan2(vel.x, vel.z), Math.min(1, dt * (this.grounded ? 13 : 7)));
    else if (mag > 0.1) this.facing = lerpAngle(this.facing, Math.atan2(wx, wz), Math.min(1, dt * 10));
    this.stun = Math.max(0, this.stun - dt);
    this.bumpCool = Math.max(0, this.bumpCool - dt);

    this.coyote = this.grounded ? P.coyote : Math.max(0, this.coyote - dt);
    this.jumpBuf = input.jump ? P.jumpBuffer : Math.max(0, this.jumpBuf - dt);
    if (this.jumpBuf > 0 && this.coyote > 0) {
      vel.y = P.jumpSpeed; this.grounded = false; this.ground = null; this.coyote = 0; this.jumpBuf = 0; this.jumpedEvent = true;
    }
    let g = P.gravity;
    if (vel.y > 0 && !input.jumpHeld && !this.bouncing) g *= 1.65;
    if (vel.y < 0) { g *= 1.1; this.bouncing = false; }
    vel.y = Math.max(-P.maxFall, vel.y - g * dt);

    // a shove decays slowly in the air and fast once the feet are on the ground (friction)
    const kd = Math.exp(-(this.grounded ? 7 : 3.5) * dt);
    kb.x *= kd; kb.z *= kd;

    const wasGrounded = this.grounded;
    const prevVy = vel.y;
    const prevGround = this.ground;
    const y0 = pos.y;
    this.grounded = false; this.ground = null;

    // ---- swept move: sub-steps of at most PHYS.subStep metres
    const vx0 = vel.x + kb.x, vz0 = vel.z + kb.z;
    const dist = Math.max(Math.abs(vx0), Math.abs(vz0), Math.abs(vel.y)) * dt;
    const n = Math.min(10, Math.max(1, Math.ceil(dist / P.subStep)));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const vx = vel.x + kb.x, vz = vel.z + kb.z;
      pos.x += vx * h; this._resolve(course, 'x', vx);
      pos.z += vz * h; this._resolve(course, 'z', vz);
      pos.y += vel.y * h; this._resolve(course, 'y', vel.y);
    }

    // walking off a ledge onto a step just below: stay glued to the ground (no hop)
    if (!this.grounded && wasGrounded && vel.y <= 0 && prevGround && prevGround.active) {
      const t = prevGround.y + prevGround.hy;
      if (this._withinXZ(prevGround, -0.02) && pos.y > t - 0.05 && pos.y < t + 0.25) {
        pos.y = t; vel.y = 0; this.grounded = true; this.ground = prevGround;
      }
    }
    if (this.grounded && wasGrounded && pos.y - y0 > 0.05) this.stepUpEvent = pos.y - y0;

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
    if (s.shape === 'cyl') return Math.hypot(p.x - s.x, p.z - s.z) < s.r + r;
    return p.x > s.x - s.hx - r && p.x < s.x + s.hx + r && p.z > s.z - s.hz - r && p.z < s.z + s.hz + r;
  }

  _overlaps(s) {
    const p = this.pos;
    if (!(p.y + PHYS.height > s.y - s.hy && p.y < s.y + s.hy)) return false;
    if (s.shape === 'cyl') { const dx = p.x - s.x, dz = p.z - s.z, rr = s.r + PHYS.radius; return dx * dx + dz * dz < rr * rr; }
    const r = PHYS.radius;
    return p.x + r > s.x - s.hx && p.x - r < s.x + s.hx && p.z + r > s.z - s.hz && p.z - r < s.z + s.hz;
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

  // a blocked horizontal move: kill the velocity into the surface (normal nx, nz), small bounce back
  _block(nx, nz, s) {
    const vel = this.vel, kb = this.kb;
    const vin = -(vel.x * nx + vel.z * nz);
    if (vin > 0) { vel.x += nx * vin; vel.z += nz * vin; }
    const kin = -(kb.x * nx + kb.z * nz);
    if (kin > 0) { kb.x += nx * kin * 1.3; kb.z += nz * kin * 1.3; }
    if (vin > 3.2 && this.bumpCool <= 0 && !s.isPusher) {
      // ran into something solid: a short stagger back, not a dead stop
      const k = Math.min(1.8, vin * 0.22);
      kb.x += nx * k; kb.z += nz * k;
      this.wallBumpEvent = true; this.wallBumpSpeed = vin; this.bumpCool = 0.45;
    }
  }

  _resolve(course, axis, v) {
    const r = PHYS.radius, H = PHYS.height, p = this.pos;
    for (const s of course.solids) {
      if (!s.active) continue;
      if (!(p.y + H > s.y - s.hy && p.y < s.y + s.hy)) continue;
      const cyl = s.shape === 'cyl';
      let dx = 0, dz = 0, d2 = 0;
      if (cyl) {
        dx = p.x - s.x; dz = p.z - s.z; d2 = dx * dx + dz * dz;
        const rr = s.r + r;
        if (d2 >= rr * rr) continue;
      } else if (!(p.x + r > s.x - s.hx && p.x - r < s.x + s.hx && p.z + r > s.z - s.hz && p.z - r < s.z + s.hz)) continue;
      const top = s.y + s.hy;
      if (axis === 'x' || axis === 'z') {
        // low enough to step onto (kerbs, altar steps): step up instead of stopping
        if (top - p.y < PHYS.stepUp && this.vel.y <= 0.5) { p.y = top; this.vel.y = 0; this.grounded = true; this.ground = s; continue; }
        if (cyl) {
          const d = Math.sqrt(d2) || 1e-4, nx = dx / d, nz = dz / d;
          const push = s.r + r + 0.001 - d;
          p.x += nx * push; p.z += nz * push;
          this._block(nx, nz, s);
        } else if (axis === 'x') {
          const nx = v > 0 ? -1 : 1;
          p.x = v > 0 ? s.x - s.hx - r - 0.001 : s.x + s.hx + r + 0.001;
          this._block(nx, 0, s);
        } else {
          const nz = v > 0 ? -1 : 1;
          p.z = v > 0 ? s.z - s.hz - r - 0.001 : s.z + s.hz + r + 0.001;
          this._block(0, nz, s);
        }
      } else if (v <= 0) {
        p.y = top; this.vel.y = 0; this.grounded = true; this.ground = s;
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
// move the horizontal velocity towards (tx, tz) by at most d (one vector step, so turns stay round)
export function approach2(vel, tx, tz, d) {
  const ex = tx - vel.x, ez = tz - vel.z, e = Math.hypot(ex, ez);
  if (e <= d || e < 1e-6) { vel.x = tx; vel.z = tz; return; }
  vel.x += ex / e * d; vel.z += ez / e * d;
}
export function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}
