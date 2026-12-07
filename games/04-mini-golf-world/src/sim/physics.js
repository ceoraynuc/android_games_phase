// Ball physics on a Course: rolling with friction per material, slopes, ledges (the ball drops and
// lands), walls (any neighbouring cell higher than the ball, or the meadow), obstacles, the cup and
// water. Fixed step (DT) so the game, the Node simulation and the autopilot agree exactly.
import { BALL_R, CUP_R, STEP_TOL } from './course.js';
import { shapesAt } from './obstacles.js';

export const DT = 1 / 240;
export const MIN_SPEED = 0.5, MAX_SPEED = 9.0;
const G = 9.81;
const ROLL = 5 / 7;                       // rolling sphere on a slope
const FRICTION = { turf: 1.05, sand: 4.2, crystal: 0.22 };
const DRAG = { turf: 0.16, sand: 0.9, crystal: 0.03 };
const REST_SPEED = 0.06;

export const powerToSpeed = (p) => MIN_SPEED + Math.max(0, Math.min(1, p)) * (MAX_SPEED - MIN_SPEED);

export class Ball {
  constructor(course, obstacles) {
    this.course = course;
    this.obs = obstacles;
    this.shapes = { circles: [], segs: [], boxes: [], boosts: [] };
    this.place(course.teePos.x, course.teePos.z);
  }

  place(x, z) {
    this.x = x; this.z = z; this.y = this.course.surface(x, z);
    this.vx = 0; this.vz = 0; this.vy = 0;
    this.moving = false; this.air = false; this.state = 'rest'; // rest | rolling | cup | water
    this.rollT = 0;
    this.restX = x; this.restZ = z;
  }

  shoot(yaw, power) {
    const s = powerToSpeed(power);
    this.vx = Math.sin(yaw) * s; this.vz = Math.cos(yaw) * s;
    this.restX = this.x; this.restZ = this.z;
    this.moving = true; this.state = 'rolling'; this.rollT = 0;
  }

  get speed() { return Math.hypot(this.vx, this.vz); }

  // one fixed step at hole time t; ev(type, strength) reports contacts for sound/fx
  step(t, ev) {
    if (!this.moving) return;
    const C = this.course, dt = DT;
    this.rollT += dt;
    shapesAt(this.obs, t, this.shapes);
    const ground = C.surface(this.x, this.z);
    if (this.air) {
      this.vy -= G * dt;
      this.y += this.vy * dt;
    } else if (ground < this.y - 0.015) {
      this.air = true; this.vy = 0;
    } else {
      this.y = ground;
      const [gx, gz] = C.gradient(this.x, this.z);
      this.vx -= gx * G * ROLL * dt; this.vz -= gz * G * ROLL * dt;
      const mat = C.material(this.x, this.z);
      const sp = this.speed;
      if (sp > 0) {
        const dec = (FRICTION[mat] + DRAG[mat] * sp) * dt;
        const k = Math.max(0, sp - dec) / sp;
        this.vx *= k; this.vz *= k;
      }
      for (const b of this.shapes.boosts) {
        const inside = Math.hypot(this.x - b.x, this.z - b.z) < b.r;
        if (inside) {
          const along = this.vx * b.dx + this.vz * b.dz;
          if (along < 6.2) { this.vx += b.dx * 16 * dt; this.vz += b.dz * 16 * dt; }
          if (this._boost !== b.o) { this._boost = b.o; ev && ev('boost', 1); }
          b.o._hot = t;
        } else if (this._boost === b.o) this._boost = null;
      }
    }
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (this.air) {
      const g2 = C.surface(this.x, this.z);
      if (this.y <= g2) {
        const wy = C.isWater(this.x, this.z);
        this.y = g2; this.air = false;
        const imp = -this.vy; this.vy = 0;
        if (wy === null) { this.vx *= 0.82; this.vz *= 0.82; ev && imp > 0.8 && ev('land', imp); }
      }
    }
    // water: the ball sank below the surface of a pond
    const wy = C.isWater(this.x, this.z);
    if (wy !== null && this.y < wy - 0.02) { this.state = 'water'; this.moving = false; ev && ev('water', 1); return; }

    this.collideCells(ev);
    this.collideShapes(ev);

    // the cup
    if (!this.air) {
      const cup = C.cup;
      const dx = cup.x - this.x, dz = cup.z - this.z, d = Math.hypot(dx, dz);
      const sp = this.speed;
      if (d < 0.36 && d > 0.001 && sp < 2.4) { const pull = (1.0 * (0.36 - d)) / 0.36; this.vx += (dx / d) * pull * dt * 3; this.vz += (dz / d) * pull * dt * 3; }
      if (d < CUP_R - BALL_R * 0.25) {
        if (sp < 1.9) { this.state = 'cup'; this.moving = false; ev && ev('cup', sp); return; }
        if (!this._lip || t - this._lip > 0.25) {
          // too fast: rattles the rim and jumps out slower and a little sideways
          this._lip = t; this.vx *= 0.62; this.vz *= 0.62;
          const nx = -dz / d, nz = dx / d, s = (dx * this.vz - dz * this.vx) > 0 ? 1 : -1;
          this.vx += nx * 0.35 * s; this.vz += nz * 0.35 * s;
          ev && ev('lip', sp);
        }
      }
    }

    // rest
    const [gx, gz] = C.gradient(this.x, this.z);
    if (!this.air && this.speed < REST_SPEED && Math.hypot(gx, gz) < 0.01) { this.vx = 0; this.vz = 0; this.moving = false; this.state = 'rest'; }
    if (this.rollT > 25) { this.vx = 0; this.vz = 0; this.moving = false; this.state = 'rest'; }
  }

  bounce(nx, nz, e, vx0, vz0, ev, kind) {
    const rvx = this.vx - vx0, rvz = this.vz - vz0;
    const vn = rvx * nx + rvz * nz;
    if (vn >= 0) return;
    this.vx = rvx - (1 + e) * vn * nx + vx0;
    this.vz = rvz - (1 + e) * vn * nz + vz0;
    if (ev && -vn > 0.35) ev(kind || 'wall', -vn);
  }

  // every neighbouring cell the ball cannot roll into is a solid block
  collideCells(ev) {
    const C = this.course, r = BALL_R;
    const c0 = Math.floor(this.x), z0 = Math.floor(this.z);
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dz) continue;
        const k = C.at(c0 + dx, C.rows - 1 - (z0 + dz));
        const bx0 = c0 + dx, bz0 = z0 + dz;
        const qx = Math.max(bx0, Math.min(bx0 + 1, this.x)), qz = Math.max(bz0, Math.min(bz0 + 1, this.z));
        const ddx = this.x - qx, ddz = this.z - qz, d2 = ddx * ddx + ddz * ddz;
        if (d2 >= r * r) continue;
        let solid = !k || k.t === 'void';
        if (!solid && k.t !== 'water') solid = C.cellSurface(k, qx, qz) > this.y + STEP_TOL;
        if (!solid) continue;
        const d = Math.sqrt(d2) || 1e-6;
        const nx = d2 > 1e-12 ? ddx / d : 0, nz = d2 > 1e-12 ? ddz / d : 1;
        this.x = qx + nx * r; this.z = qz + nz * r;
        this.bounce(nx, nz, 0.68, 0, 0, ev, 'wall');
      }
    }
  }

  collideShapes(ev) {
    const r = BALL_R, S = this.shapes;
    if (this.y > this.course.surface(this.x, this.z) + 0.3) return; // flying over
    for (const c of S.circles) {
      const dx = this.x - c.x, dz = this.z - c.z, d = Math.hypot(dx, dz), R = r + c.r;
      if (d >= R || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d;
      this.x = c.x + nx * R; this.z = c.z + nz * R;
      this.bounce(nx, nz, c.e, c.vx, c.vz, ev, c.bumper ? 'bumper' : 'post');
      if (c.bumper) { const sp = this.speed; if (sp < 2.2) { this.vx *= 2.2 / Math.max(sp, 0.1); this.vz *= 2.2 / Math.max(sp, 0.1); } c.bumper._hit = this.rollT; }
    }
    for (const s of S.segs) {
      const ex = s.bx - s.ax, ez = s.bz - s.az, L2 = ex * ex + ez * ez;
      let u = ((this.x - s.ax) * ex + (this.z - s.az) * ez) / L2; u = Math.max(0, Math.min(1, u));
      const qx = s.ax + ex * u, qz = s.az + ez * u;
      const dx = this.x - qx, dz = this.z - qz, d = Math.hypot(dx, dz), R = r + s.r;
      if (d >= R || d < 1e-6) continue;
      const nx = dx / d, nz = dz / d;
      this.x = qx + nx * R; this.z = qz + nz * R;
      let vx0 = s.vx || 0, vz0 = s.vz || 0;
      if (s.w) { vx0 = -s.w * (qz - s.cz); vz0 = s.w * (qx - s.cx); }
      this.bounce(nx, nz, s.e, vx0, vz0, ev, 'post');
    }
    for (const b of S.boxes) {
      const qx = Math.max(b.x0, Math.min(b.x1, this.x)), qz = Math.max(b.z0, Math.min(b.z1, this.z));
      const dx = this.x - qx, dz = this.z - qz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      let nx, nz, d;
      if (d2 < 1e-10) { // centre inside the box (a gate rose under it): push out the short way
        const pen = [this.x - b.x0, b.x1 - this.x, this.z - b.z0, b.z1 - this.z];
        const m = pen.indexOf(Math.min(...pen));
        nx = m === 0 ? -1 : m === 1 ? 1 : 0; nz = m === 2 ? -1 : m === 3 ? 1 : 0;
        this.x = m === 0 ? b.x0 - r : m === 1 ? b.x1 + r : this.x; this.z = m === 2 ? b.z0 - r : m === 3 ? b.z1 + r : this.z;
      } else {
        d = Math.sqrt(d2); nx = dx / d; nz = dz / d;
        this.x = qx + nx * r; this.z = qz + nz * r;
      }
      this.bounce(nx, nz, b.e, 0, 0, ev, 'post');
    }
  }
}
