// Pure course state: collision boxes, moving platforms, crumbling tiles, spinners and pushers.
// No Babylon.js here, so the same code drives the game and the Node level simulation.
import { propColliders } from './layout.js';

export class Course {
  constructor(level) {
    this.level = level;
    this.time = 0;
    this.lavaY = level.lavaStart;
    this.solids = [];
    this.spinners = [];
    this.pushers = [];
    level.platforms.forEach((p, idx) => {
      const s = {
        idx, p, type: p.type,
        hx: p.w / 2, hy: p.h / 2, hz: p.d / 2,
        x: p.x, y: p.y, z: p.z, dx: 0, dy: 0, dz: 0,
        active: true, state: 'idle', timer: 0, vy: 0, rx: 0, rz: 0, shakeX: 0, shakeZ: 0,
        bounce: p.type === 'bounce', squash: 0,
      };
      this.solids.push(s);
      if (p.type === 'checkpoint') s.checkpoint = { solid: s, active: false, x: p.x, y: p.y + p.h / 2, z: p.z };
      if (p.type === 'spinner') {
        const bars = p.spin.bars || 1;
        for (let b = 0; b < bars; b++) this.spinners.push({ solid: s, len: p.spin.len, speed: p.spin.speed, angle: p.spin.phase + b * Math.PI / 2, y0: 0.25, y1: 0.95, ht: 0.32, bar: b });
      }
      if (p.type === 'pusher') {
        const top = p.y + p.h / 2;
        const ps = {
          type: 'pusher', isPusher: true, owner: s, hx: 0.75, hy: 0.8, hz: 0.75,
          cx: p.x, x: p.x, y: top + 0.8, z: p.z + p.push.side * 1.6, dx: 0, dy: 0, dz: 0,
          amp: p.push.amp, speed: p.push.speed, phase: p.push.phase, active: true,
        };
        this.pushers.push(ps);
      }
    });
    for (const ps of this.pushers) this.solids.push(ps);
    // secret-route ledges (not part of the numbered path: no idx, so they never count as progress)
    for (const p of level.extras || []) {
      this.solids.push({ p, type: 'static', extra: true, hx: p.w / 2, hy: p.h / 2, hz: p.d / 2, x: p.x, y: p.y, z: p.z, dx: 0, dy: 0, dz: 0, active: true, state: 'idle', timer: 0, vy: 0, rx: 0, rz: 0, shakeX: 0, shakeZ: 0, squash: 0 });
    }
    // every other solid thing you can see (skirt columns, waystones, shrines, pillars, crates...)
    this.props = propColliders(level).map((c) => ({
      p: { type: 'prop' }, type: 'prop', prop: true, tag: c.tag, shape: c.shape,
      x: c.x, z: c.z, y: (c.y0 + c.y1) / 2, hy: (c.y1 - c.y0) / 2,
      hx: c.shape === 'cyl' ? c.r : c.hx, hz: c.shape === 'cyl' ? c.r : c.hz, r: c.r,
      dx: 0, dy: 0, dz: 0, active: true, state: 'idle', squash: 0,
    }));
    for (const pr of this.props) this.solids.push(pr);
    this.checkpoints = this.solids.filter((s) => s.checkpoint).map((s) => s.checkpoint);
    this.finish = this.solids[level.platforms.length - 1];
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const s of this.solids) {
      const ox = s.x, oy = s.y, oz = s.z;
      const p = s.p;
      if (s.isPusher) {
        s.x = s.cx + Math.sin(t * s.speed + s.phase) * s.amp;
      } else if (p.type === 'moving') {
        const off = Math.sin(t * p.move.speed + p.move.phase) * p.move.amp;
        if (p.move.axis === 'x') s.x = p.x + off; else if (p.move.axis === 'z') s.z = p.z + off; else s.y = p.y + off;
      } else if (p.type === 'sink') {
        if (s.state === 'sinking') {
          s.timer += dt;
          s.vy = -Math.min(p.sinkSpeed, s.timer * p.sinkSpeed * 2.5); // eases in, then sinks steadily
          s.y += s.vy * dt;
          s.shakeX = Math.sin(t * 23) * 0.02; s.shakeZ = Math.cos(t * 19) * 0.02;
          if (s.y + s.hy < this.lavaY - 1.5) { s.active = false; s.state = 'gone'; }
        }
      } else if (p.type === 'collapse') {
        if (s.state === 'shaking') {
          s.timer -= dt;
          const k = 1 - Math.max(0, s.timer) / p.delay;
          s.shakeX = Math.sin(t * 60) * 0.05 * (0.4 + k);
          s.shakeZ = Math.cos(t * 53) * 0.05 * (0.4 + k);
          if (s.timer <= 0) { s.state = 'falling'; s.vy = 0; s.shakeX = s.shakeZ = 0; }
        } else if (s.state === 'falling') {
          s.vy -= 24 * dt; s.y += s.vy * dt;
          s.rx += dt * 0.9; s.rz += dt * 0.5;
          if (s.y < this.lavaY - 5) { s.active = false; s.state = 'gone'; }
        }
      }
      if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 3);
      s.dx = s.x - ox; s.dy = s.y - oy; s.dz = s.z - oz;
    }
    for (const sp of this.spinners) sp.angle += sp.speed * dt;
  }

  triggerCollapse(s) {
    if (s.state !== 'idle') return false;
    if (s.p.type === 'sink') { s.state = 'sinking'; s.timer = 0; return true; }
    s.state = 'shaking'; s.timer = s.p.delay;
    return true;
  }

  restoreCollapsed() {
    for (const s of this.solids) {
      if (s.p && (s.p.type === 'collapse' || s.p.type === 'sink') && s.state !== 'idle') {
        s.state = 'idle'; s.active = true; s.y = s.p.y; s.vy = 0; s.rx = 0; s.rz = 0; s.shakeX = s.shakeZ = 0;
      }
    }
  }

  // highest solid top under (x, z) at or below y (for blob shadows / camera)
  groundBelow(x, z, y) {
    let best = -Infinity;
    for (const s of this.solids) {
      if (!s.active) continue;
      const top = s.y + s.hy;
      if (top <= y + 0.05 && top > best && (s.shape === 'cyl' ? Math.hypot(x - s.x, z - s.z) < s.r : Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz)) best = top;
    }
    return best;
  }
}
