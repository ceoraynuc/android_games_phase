// Test autopilot: follows the expedition's route (walk, jump, grab, drop, wait), sidesteps crabs
// and coconuts and waits for spike traps. Returns a world-space stick plus buttons.
const wrap = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };

export class Autopilot {
  constructor(island) { this.I = island; this.k = 0; this.cool = 0; this.stuck = 0; this.last = null; this.waitT = 0; }
  get done() { return this.k >= this.I.def.route.length; }

  input(body, dt) {
    const I = this.I, R = I.def.route, out = { x: 0, z: 0, jump: false, jumpHeld: true, grab: false };
    this.cool = Math.max(0, this.cool - dt);
    if (body.digging || this.done) return out;
    const st = R[this.k];
    const p = body.pos;
    if (st.act) {
      if (this.cool > 0) return out;
      if (st.act === 'drop' && !body.carrying) { this.k++; return out; }
      if (st.act === 'grab' && st.obj) {
        const o = I.objById(st.obj);
        const doneAlready = o && ((o.type === 'ball' && o.held) || (o.type === 'brazier' && o.lit) || (o.type === 'door' && o.open) || (o.type === 'xmark' && I.flags.has('dug')) || (o.type === 'chest' && o.open));
        if (doneAlready) { this.k++; return out; }
        const it = I.interactable(body);
        if (!it || it.obj !== o) { // walk closer
          return this._steer(body, o.x, o.z, out, 0.5);
        }
      }
      out.grab = true; this.cool = 0.35; this.k++;
      return out;
    }
    if (st.wait) { if (st.wait(I)) this.k++; else { this.waitT += dt; if (this.waitT > 12) this.k++; } return out; }
    const [tx, tz] = st.to;
    const d = Math.hypot(tx - p.x, tz - p.z);
    if (d < (st.jump ? 0.55 : 0.6) && (body.grounded || !st.jump)) { this.k++; this.stuck = 0; return out; }
    // spike traps / rolling coconuts: walk the next stretch in our head first, wait if it would hit
    if (st.safe && body.grounded) {
      const dx = (tx - p.x) / (d || 1), dz = (tz - p.z) / (d || 1);
      const here = I.dangerAt(p.x, p.z, 0) || I.dangerAt(p.x, p.z, 0.3);
      let bad = false;
      // distance covered after t seconds, accelerating from the current speed (PHYS.accel = 20, PHYS.run = 6.4)
      const v0 = body.speed, ta = Math.max(0, (6.4 - v0) / 20);
      const dist = (t) => (t < ta ? v0 * t + 10 * t * t : v0 * ta + 10 * ta * ta + 6.4 * (t - ta));
      for (let t = 0.05; t <= 1.0; t += 0.05) {
        const s = Math.min(d + 1.2, dist(t));
        if (I.dangerAt(p.x + dx * s, p.z + dz * s, t)) { bad = true; break; }
      }
      if (bad && !here) return out;
    }
    this._steer(body, tx, tz, out, 0, !!(st.jump || st.safe));
    if (st.jump && body.grounded) {
      // jump when the next stone is close enough
      if (d < 3.0 && d > 0.9) out.jump = true;
    }
    // unstick: if barely moving for a while, hop
    const sp = body.speed;
    if (sp < 0.4 && body.grounded && !body.carrying) { this.stuck += dt; if (this.stuck > 0.8) { out.jump = true; this.stuck = 0; } } else this.stuck = 0;
    return out;
  }

  _steer(body, tx, tz, out, stopAt, keepPace = false) {
    const p = body.pos, I = this.I;
    let dx = tx - p.x, dz = tz - p.z;
    const d = Math.hypot(dx, dz);
    if (d < stopAt) return out;
    dx /= d; dz /= d;
    // dodge moving hazards (crabs, coconuts)
    for (const h of I.hazards()) {
      for (const look of [0, 0.25, 0.5, 0.75]) {
        const hx = h.x + h.vx * look, hz = h.z + h.vz * look;
        const px = p.x + dx * body.speed * look, pz = p.z + dz * body.speed * look;
        const ox = px - hx, oz = pz - hz, od = Math.hypot(ox, oz);
        if (od < h.r + 1.1) {
          // step sideways relative to the hazard's motion, else away from it
          const hv = Math.hypot(h.vx, h.vz);
          let sx, sz;
          if (hv > 0.3) { sx = -h.vz / hv; sz = h.vx / hv; if (sx * ox + sz * oz < 0) { sx = -sx; sz = -sz; } }
          else { sx = ox / (od || 1); sz = oz / (od || 1); }
          dx += sx * 1.4; dz += sz * 1.4;
          break;
        }
      }
    }
    const l = Math.hypot(dx, dz) || 1;
    const slow = keepPace ? (body.grounded ? 1 : Math.min(1, d / 2.2)) : d < 1.2 ? Math.max(0.55, d / 1.2) : 1;
    out.x = dx / l * slow; out.z = dz / l * slow;
    return out;
  }
}
export { wrap };
