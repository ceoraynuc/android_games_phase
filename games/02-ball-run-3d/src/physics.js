// Ball physics (pure JS, no Babylon): a sphere rolling on oriented boxes with momentum, slopes,
// air control, coyote time, jump buffering, variable jump height, boost and jump pads, moving and
// spinning hazards, crumbling tiles and slippery ice. Runs in fixed 1/120 s steps.
import { V, add, sub, mul, dot, len, axes, clamp } from './math.js';

export const P = {
  R: 0.5,
  G: 27,
  ACC: 25, ACC_ICE: 7, AIR: 10,
  MAXV: 12.5, BOOSTV: 24,
  DAMP_IN: 0.3, DAMP_OFF: 0.9, DAMP_ICE: 0.08,
  JUMP: 9.8, JUMP_CUT: 1.9,
  COYOTE: 0.12, BUFFER: 0.13,
  KNOCK: 7,
  DT: 1 / 120,
};

// ---------- course: pieces with live poses ----------
export class Course {
  constructor(L) {
    this.L = L;
    this.t = 0;
    this.pieces = L.pieces.map((p) => ({ ...p, ax: axes(p.yaw, p.pitch), cur: { ...p.c }, vel: V(), fallen: false, crumbleT: -1, dropY: 0, rad: Math.hypot(p.hx, p.hy, p.hz) }));
    this.byId = new Map(this.pieces.map((p) => [p.id, p]));
    this.gems = L.gems.map((g) => ({ ...g, taken: false }));
    this.padCool = L.pads.map(() => 0);
    this.update(0);
  }

  // pose of a moving piece at time t
  pose(p, t) {
    const m = p.motion;
    if (!m) return { c: p.c, yaw: p.yaw };
    if (m.type === 'osc') {
      const s = Math.sin(t * m.w + m.phase) * m.amp;
      return { c: add(p.c, mul(m.axis, s)), yaw: p.yaw };
    }
    if (m.type === 'spin') {
      const yaw = m.phase + t * m.w;
      if (!m.arm) return { c: p.c, yaw };
      return { c: V(p.c.x + Math.cos(yaw) * m.arm, p.c.y, p.c.z - Math.sin(yaw) * m.arm), yaw };
    }
    return { c: p.c, yaw: p.yaw };
  }

  update(dt) {
    this.t += dt;
    for (const p of this.pieces) {
      if (p.motion) {
        const prev = p.cur;
        const ps = this.pose(p, this.t);
        p.cur = ps.c;
        if (p.motion.type === 'spin') { p.ax = axes(ps.yaw, 0); p.spinW = p.motion.w; p.yawNow = ps.yaw; }
        p.vel = dt > 0 ? mul(sub(ps.c, prev), 1 / dt) : V();
        p.delta = sub(ps.c, prev);
      }
      if (p.crumble && p.crumbleT >= 0) {
        p.crumbleT += dt;
        if (p.crumbleT > 0.55) { p.fallen = true; p.dropY += dt * (4 + (p.crumbleT - 0.55) * 30); }
        if (p.crumbleT > 4.5) { p.crumbleT = -1; p.fallen = false; p.dropY = 0; }
      }
    }
    for (let i = 0; i < this.padCool.length; i++) if (this.padCool[i] > 0) this.padCool[i] -= dt;
  }

  resetCrumbles() { for (const p of this.pieces) if (p.crumble) { p.crumbleT = -1; p.fallen = false; p.dropY = 0; } }

  // is a world point inside (or within margin of) a hazard at time t? (autopilot look-ahead)
  hazardBlocks(pieceId, pt, t, margin = 0.9) {
    const p = this.byId.get(pieceId);
    const ps = this.pose(p, t);
    const ax = p.motion.type === 'spin' ? axes(ps.yaw, 0) : p.ax;
    const d = sub(pt, ps.c);
    const lx = Math.abs(dot(d, ax.r)), lz = Math.abs(dot(d, ax.f));
    return lx < p.hx + margin && lz < p.hz + margin;
  }
}

// ---------- ball ----------
export class Ball {
  constructor() { this.reset(V(0, 1, 0)); }

  reset(pos) {
    this.p = { ...pos }; this.v = V();
    this.grounded = false; this.groundN = V(0, 1, 0); this.ground = null;
    this.coyote = 0; this.buf = 0; this.boostT = 0; this.airT = 0;
    this.jumping = false; this.jumpT = 0; this.onIce = false;
    this.lastPad = -1;
  }

  speed() { return Math.hypot(this.v.x, this.v.z); }
}

function collide(ball, p, ev, best) {
  const R = P.R;
  const c = p.fallen ? add(p.cur, V(0, -p.dropY, 0)) : p.cur;
  const d = sub(ball.p, c);
  if (d.x * d.x + d.y * d.y + d.z * d.z > (p.rad + R) * (p.rad + R)) return;
  if (p.fallen && p.dropY > 0.4) return;
  const { r, u, f } = p.ax;
  const lx = dot(d, r), ly = dot(d, u), lz = dot(d, f);
  const qx = clamp(lx, -p.hx, p.hx), qy = clamp(ly, -p.hy, p.hy), qz = clamp(lz, -p.hz, p.hz);
  let dx = lx - qx, dy = ly - qy, dz = lz - qz;
  const d2 = dx * dx + dy * dy + dz * dz;
  if (d2 > R * R) return;
  let nx, ny, nz, depth;
  if (d2 < 1e-10) {
    // centre inside the box: push out along the axis of least penetration (prefer up)
    const px = p.hx - Math.abs(lx), py = p.hy - Math.abs(ly), pz = p.hz - Math.abs(lz);
    if (py <= px + 0.3 && py <= pz + 0.3) { nx = 0; ny = Math.sign(ly) || 1; nz = 0; depth = py + R; }
    else if (px < pz) { nx = Math.sign(lx) || 1; ny = 0; nz = 0; depth = px + R; }
    else { nx = 0; ny = 0; nz = Math.sign(lz) || 1; depth = pz + R; }
  } else {
    const dist = Math.sqrt(d2);
    nx = dx / dist; ny = dy / dist; nz = dz / dist; depth = R - dist;
  }
  const n = V(r.x * nx + u.x * ny + f.x * nz, r.y * nx + u.y * ny + f.y * nz, r.z * nx + u.z * ny + f.z * nz);
  ball.p = add(ball.p, mul(n, depth));
  // velocity of the surface at the contact point
  let pv = p.vel || V();
  if (p.motion && p.motion.type === 'spin') {
    const rc = sub(ball.p, p.pivot || c);
    pv = V(p.spinW * rc.z, 0, -p.spinW * rc.x); // ω about +Y in a left-handed world
  }
  const rel = sub(ball.v, pv);
  const vn = dot(rel, n);
  if (p.hazard) {
    // hazards knock the ball away
    const push = P.KNOCK + Math.min(Math.hypot(pv.x, pv.z), 8) * 0.5;
    const nh = V(n.x, 0, n.z); const nl = Math.hypot(nh.x, nh.z) || 1;
    ball.v = add(ball.v, add(mul(V(nh.x / nl, 0, nh.z / nl), push), V(0, 3.5, 0)));
    ball.v = sub(ball.v, mul(n, Math.min(0, vn))); // cancel motion into the hazard
    ev.push({ type: 'hit', x: ball.p.x, y: ball.p.y, z: ball.p.z, k: Math.min(1, push / 12) });
    return;
  }
  if (vn < 0) {
    const ground = n.y > 0.55;
    let rest = 0;
    if (!ground) rest = p.kind === 'rail' ? 0.25 : 0.3;
    else if (vn < -14) rest = 0.22; // hard landings bounce a little
    ball.v = sub(ball.v, mul(n, vn * (1 + rest)));
    if (!ground && -vn > 4) ev.push({ type: 'bump', k: Math.min(1, -vn / 14), x: ball.p.x, y: ball.p.y, z: ball.p.z });
  }
  if (n.y > 0.55 && (!best.n || n.y > best.n.y)) { best.n = n; best.piece = p; }
}

// input: { x, z } world-space wish direction (|v| ≤ 1), jump (pressed this frame), held
export function stepBall(ball, course, input, dt, ev) {
  const b = ball;
  b.coyote -= dt; b.buf -= dt; b.boostT -= dt;
  if (input.jump) b.buf = P.BUFFER;

  // ride moving platforms
  if (b.grounded && b.ground && b.ground.motion && b.ground.delta) b.p = add(b.p, b.ground.delta);

  const ice = b.grounded && b.ground && b.ground.ice;
  b.onIce = ice;
  let ax = input.x || 0, az = input.z || 0;
  const im = Math.hypot(ax, az);
  const acc = b.grounded ? (ice ? P.ACC_ICE : P.ACC) : P.AIR;
  let a = V(ax * acc, 0, az * acc);
  if (b.grounded) { const n = b.groundN; a = sub(a, mul(n, dot(a, n))); }
  const hs0 = Math.hypot(b.v.x, b.v.z);
  const cap = b.boostT > 0 ? P.MAXV + (P.BOOSTV - P.MAXV) * Math.min(1, b.boostT / 0.6) : P.MAXV;
  b.v = add(b.v, mul(a, dt));
  // input can steer at any speed but can only add speed up to the cap
  const hs1 = Math.hypot(b.v.x, b.v.z), lim = Math.max(cap, hs0);
  if (hs1 > lim) { b.v.x *= lim / hs1; b.v.z *= lim / hs1; }
  b.v.y -= P.G * dt;

  // rolling resistance / braking
  if (b.grounded) {
    const k = ice ? P.DAMP_ICE : b.boostT > 0 ? 0.08 : im > 0.1 ? P.DAMP_IN : P.DAMP_OFF;
    const f = Math.exp(-k * dt);
    b.v.x *= f; b.v.z *= f;
  }
  const hs = Math.hypot(b.v.x, b.v.z);
  if (hs > cap) { const nv = Math.max(cap, hs - (b.grounded ? 9 : 3) * dt); b.v.x *= nv / hs; b.v.z *= nv / hs; }

  // jump (buffered + coyote)
  if (b.buf > 0 && (b.grounded || b.coyote > 0)) {
    const pvy = b.ground && b.ground.vel ? Math.max(0, b.ground.vel.y) : 0;
    b.v.y = P.JUMP + pvy;
    b.grounded = false; b.coyote = 0; b.buf = 0; b.jumping = true; b.jumpT = 0;
    ev.push({ type: 'jump', x: b.p.x, y: b.p.y, z: b.p.z });
  }
  if (b.jumping) {
    b.jumpT += dt;
    if (!input.held && b.v.y > 0) b.v.y -= P.G * P.JUMP_CUT * dt; // short hop when released early
    if (b.v.y <= 0) b.jumping = false;
  }

  const vyBefore = b.v.y;
  b.p = add(b.p, mul(b.v, dt));

  // collisions (two passes for corners)
  const was = b.grounded;
  const best = { n: null, piece: null };
  for (let pass = 0; pass < 2; pass++) for (const p of course.pieces) collide(b, p, ev, best);
  if (best.n) {
    b.grounded = true; b.groundN = best.n; b.ground = best.piece; b.coyote = P.COYOTE; b.airT = 0;
    if (b.ground.crumble && b.ground.crumbleT < 0) { b.ground.crumbleT = 0; ev.push({ type: 'crack', id: b.ground.id }); }
    if (!was) ev.push({ type: 'land', k: Math.min(1, Math.max(0, -vyBefore - 2) / 16), x: b.p.x, y: b.p.y, z: b.p.z });
  } else {
    b.grounded = false; b.airT += dt;
    if (b.airT > 0.05) b.ground = null;
  }

  // pads
  const pads = course.L.pads;
  for (let i = 0; i < pads.length; i++) {
    const pd = pads[i];
    if (course.padCool[i] > 0) continue;
    const dy = b.p.y - pd.y;
    if (dy < 0 || dy > 1.2) continue;
    const s = Math.sin(pd.h), c = Math.cos(pd.h);
    const dx = b.p.x - pd.x, dz = b.p.z - pd.z;
    const lf = dx * s + dz * c, lr = dx * c - dz * s;
    if (Math.abs(lf) > pd.hz || Math.abs(lr) > pd.hx) continue;
    course.padCool[i] = 0.6;
    if (pd.type === 'boost') {
      const along = b.v.x * s + b.v.z * c;
      const target = Math.max(along, pd.power);
      const side = V(b.v.x - s * along, 0, b.v.z - c * along);
      b.v.x = s * target + side.x * 0.5; b.v.z = c * target + side.z * 0.5;
      b.boostT = 1.5;
      ev.push({ type: 'boost', x: b.p.x, y: b.p.y, z: b.p.z });
    } else {
      b.v.y = pd.power; b.grounded = false; b.coyote = 0; b.jumping = false;
      const along = b.v.x * s + b.v.z * c;
      if (along < 9) { b.v.x += s * (9 - along); b.v.z += c * (9 - along); }
      ev.push({ type: 'bounce', x: b.p.x, y: b.p.y, z: b.p.z });
    }
  }
}

// gems, checkpoints, finish, falling — shared by the game and the simulation
export function checkTriggers(ball, course, run, ev) {
  const L = course.L, b = ball;
  for (const g of course.gems) {
    if (g.taken) continue;
    const dx = b.p.x - g.x, dy = b.p.y - g.y, dz = b.p.z - g.z;
    if (dx * dx + dy * dy + dz * dz < 1.1 * 1.1) { g.taken = true; run.gems++; ev.push({ type: 'gem', x: g.x, y: g.y, z: g.z }); }
  }
  const gate = (G) => {
    const s = Math.sin(G.h), c = Math.cos(G.h);
    const dx = b.p.x - G.x, dz = b.p.z - G.z;
    const lf = dx * s + dz * c, lr = dx * c - dz * s;
    return lf > -0.2 && lf < 2.5 && Math.abs(lr) < G.w / 2 + 0.8 && Math.abs(b.p.y - G.y) < 4;
  };
  L.checkpoints.forEach((cp, i) => {
    if (i + 1 > run.cp && gate(cp)) { run.cp = i + 1; run.respawn = { x: cp.x, y: cp.y + 0.55, z: cp.z + 0, h: cp.h }; ev.push({ type: 'checkpoint', i, x: cp.x, y: cp.y, z: cp.z }); }
  });
  if (L.finish && !run.finished && gate(L.finish)) { run.finished = true; ev.push({ type: 'finish' }); }
  if (b.p.y < L.killY) ev.push({ type: 'fall' });
}

// path progress: nearest path index around a hint
export function nearestPathIdx(L, pos, hint = 0, back = 6, fwd = 30) {
  let best = hint, bd = Infinity;
  const a = Math.max(0, hint - back), z = Math.min(L.path.length - 1, hint + fwd);
  for (let i = a; i <= z; i++) {
    const q = L.path[i];
    const d = (q.x - pos.x) ** 2 + (q.z - pos.z) ** 2 + ((q.y - pos.y) * 0.5) ** 2;
    if (d < bd) { bd = d; best = i; }
  }
  return best;
}
