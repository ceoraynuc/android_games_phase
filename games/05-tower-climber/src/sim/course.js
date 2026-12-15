// Pure course state for one floor: collision boxes (in unwrapped tower space), lifts and shuttles,
// crumbling slabs, rotating beams, ladders and wind gusts. No Babylon here, so the same code drives
// the game and the Node simulation. (Course/physics structure shared from Game 1's tech.)

export class Course {
  constructor(level) {
    this.level = level;
    this.time = 0;
    this.solids = [];
    this.spinners = [];
    this.ladders = level.ladders;
    this.winds = level.winds.map((w) => ({ ...w, active: false, strength: 0 }));
    level.platforms.forEach((p, idx) => {
      const s = {
        idx, p, type: p.type,
        hx: p.w / 2, hy: p.h / 2, hz: p.d / 2,
        x: p.x, y: p.y, z: p.z, dx: 0, dy: 0, dz: 0,
        active: true, state: 'idle', timer: 0, vy: 0, rx: 0, rz: 0, shakeX: 0, shakeY: 0, squash: 0,
      };
      this.solids.push(s);
      if (p.type === 'checkpoint') s.checkpoint = { solid: s, active: false, x: p.x, y: p.y + p.h / 2, z: p.z };
      if (p.spin) this.spinners.push({ solid: s, len: p.spin.len, speed: p.spin.speed, angle: p.spin.phase, y0: 0.2, y1: 0.85, ht: 0.3 });
    });
    // the pennant poles on checkpoint ledges are solid (thin round posts; see world/floor.js _pennant)
    this.posts = level.platforms.filter((p) => p.type === 'checkpoint').map((p) => ({ x: p.x + p.w / 2 - 0.35, z: p.z - p.d / 2 + 0.7, r: 0.06, y0: p.y + p.h / 2, y1: p.y + p.h / 2 + 3.2 }));
    this.checkpoints = this.solids.filter((s) => s.checkpoint).map((s) => s.checkpoint);
    this.finish = this.solids[level.platforms.length - 1];
  }

  update(dt) {
    this.time += dt;
    const t = this.time;
    for (const s of this.solids) {
      const ox = s.x, oy = s.y, oz = s.z;
      const p = s.p;
      if (p.move) {
        const off = Math.sin(t * p.move.speed + p.move.phase) * p.move.amp;
        if (p.move.axis === 'x') s.x = p.x + off; else if (p.move.axis === 'z') s.z = p.z + off; else s.y = p.y + off;
      } else if (p.type === 'crumble') {
        if (s.state === 'shaking') {
          s.timer -= dt;
          const k = 1 - Math.max(0, s.timer) / p.delay;
          s.shakeX = Math.sin(t * 61) * 0.05 * (0.4 + k);
          s.shakeY = Math.cos(t * 47) * 0.03 * (0.4 + k);
          if (s.timer <= 0) { s.state = 'falling'; s.vy = 0; s.shakeX = s.shakeY = 0; }
        } else if (s.state === 'falling') {
          s.vy -= 22 * dt; s.y += s.vy * dt;
          s.rx += dt * 1.1; s.rz += dt * 0.6;
          s.timer += dt;
          if (s.y < p.y - 3) s.active = false;
          if (s.timer > 3.2) { s.state = 'idle'; s.active = true; s.y = p.y; s.vy = 0; s.rx = s.rz = 0; s.timer = 0; s.respawned = 1; }
        }
      }
      if (s.respawned > 0) s.respawned = Math.max(0, s.respawned - dt * 2.5);
      if (s.squash > 0) s.squash = Math.max(0, s.squash - dt * 3);
      s.dx = s.x - ox; s.dy = s.y - oy; s.dz = s.z - oz;
    }
    for (const sp of this.spinners) sp.angle += sp.speed * dt;
    for (const w of this.winds) {
      const ph = ((t + w.phase) % w.period + w.period) % w.period;
      // a gust: ramps up for 0.35 s, blows, then dies down
      const target = ph < w.on ? 1 : 0;
      w.strength += (target - w.strength) * Math.min(1, dt * (target ? 6 : 3));
      w.active = w.strength > 0.15;
      w.blowing = ph < w.on;
      w.warn = ph > w.period - 0.9; // banners start to flutter just before a gust
    }
  }

  triggerCrumble(s) {
    if (s.state !== 'idle' || s.p.type !== 'crumble') return false;
    s.state = 'shaking'; s.timer = s.p.delay;
    return true;
  }

  restoreCrumbled() {
    for (const s of this.solids) {
      if (s.p.type === 'crumble' && s.state !== 'idle') { s.state = 'idle'; s.active = true; s.y = s.p.y; s.vy = 0; s.rx = s.rz = 0; s.shakeX = s.shakeY = 0; s.timer = 0; }
    }
  }

  windAt(pos) {
    let f = 0;
    for (const w of this.winds) {
      if (w.strength > 0.01 && pos.z > w.z0 && pos.z < w.z1 && pos.y > w.y0 && pos.y < w.y1) f += w.strength * w.push;
    }
    return f;
  }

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
