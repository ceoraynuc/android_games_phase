// Pure course state: collision boxes, moving platforms, crumbling tiles, spinners and pushers.
// No Babylon.js here, so the same code drives the game and the Node level simulation.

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
    // solid props: every stone, statue and crate the world draws on a platform also blocks the player
    // (they were drawn without colliders, so the runner could pass straight through them)
    for (const b of propBoxes(level)) {
      this.solids.push({ p: { type: 'prop', x: b.x, y: b.y, z: b.z, w: b.hx * 2, h: b.hy * 2, d: b.hz * 2 }, type: 'prop', prop: true, extra: true, hx: b.hx, hy: b.hy, hz: b.hz, x: b.x, y: b.y, z: b.z, dx: 0, dy: 0, dz: 0, active: true, state: 'idle', timer: 0, vy: 0, rx: 0, rz: 0, shakeX: 0, shakeZ: 0, squash: 0 });
    }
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
      if (top <= y + 0.05 && top > best && Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz) best = top;
    }
    return best;
  }
}

// Collision boxes for the props world.js builds on static platforms (same positions and sizes):
// waystones on checkpoints, the level-1 camp crates, and each chapter's finish shrine.
export function propBoxes(level) {
  const out = [];
  const box = (x, y0, y1, z, hx, hz) => out.push({ x, y: (y0 + y1) / 2, z, hx, hy: (y1 - y0) / 2, hz });
  const P = level.platforms, ch = Math.max(1, Math.min(3, level.chapter || 1));
  P.forEach((p, i) => {
    const k = p.elevator ? 'elevator' : p.slider ? 'slider' : p.type; // same as world.js KIND()
    const top = p.y + p.h / 2;
    if (k === 'checkpoint') box(p.x + p.w / 2 - 0.9, top, top + 1.75, p.z + p.d / 2 - 0.9, 0.3, 0.3);
    if (k === 'start' && level.num === 1) {
      box(p.x - 2.6, top, top + 0.5, p.z - 2.4, 0.35, 0.25);
      box(p.x - 2.05, top, top + 0.36, p.z - 3.05, 0.25, 0.23);
    }
    if (k === 'finish' && level.num !== 30) {
      const x = p.x, z = p.z + 1.6;
      if (ch === 1) box(x, top, top + 2.4, z, 0.8, 0.72);                       // beacon cairn
      else if (ch === 2) { for (const sx of [-1, 1]) box(x + sx * 3.2, top, top + 6.5, z + 1, 0.68, 0.68); } // gate pillars
      else {
        for (let s = 0; s < 3; s++) box(x, top, top + 0.29 * (s + 1), z + 1 + s * 0.5, (5.2 - s * 1.2) / 2, (3.2 - s * 0.6) / 2); // altar steps
        for (const sx of [-1, 1]) box(x + sx * 3.3, top, top + 3.3, z + 1.6, 0.65, 0.55); // guardians
      }
    }
  });
  return out;
}
