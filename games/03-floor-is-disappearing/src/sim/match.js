// One episode of the show: contestants (beans), their physics, the floor director, rounds and the
// AI. Pure logic with a fixed time step, shared by the game (rendered with Babylon) and the Node
// simulation (scripts/sim.mjs). Everything that should make a sound or an effect is pushed to
// `events` for the game to drain.
import { Arena, TILE_THICK, SQ_HALF, HEX_R } from './arena.js';
import { episode, NAMES } from './episodes.js';

export const DT = 1 / 60;
export const P = {
  radius: 0.45, height: 1.35,
  maxSpeed: 6.2, accel: 48, airAccel: 22, stopDecel: 36,
  jumpV: 9.2, gravity: 25, fallMul: 1.25, cutMul: 0.5,
  coyote: 0.1, buffer: 0.13, bounceV: 14,
  armY: 0.36, armR: 0.28, hubR: 0.85,
};
const NO_INPUT = { x: 0, z: 0, jump: false, jumpHeld: false };
export const PRESS = 0.5;       // seconds of standing before a tile cracks
export const COUNTDOWN = 3.0;
export const ROUND_END = 2.8;

export function rngOf(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const angWrap = (a) => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a; };

// bean body radius at height h above its bottom (the lathe profile in props.js)
const PROFILE = [[0, 0.0], [0.01, 0.22], [0.07, 0.36], [0.18, 0.44], [0.36, 0.47], [1.3, 0.47]];
function beanRadiusAt(h) {
  for (let i = 1; i < PROFILE.length; i++) {
    const [h1, r1] = PROFILE[i];
    if (h <= h1) { const [h0, r0] = PROFILE[i - 1]; return r0 + (r1 - r0) * (h - h0) / (h1 - h0); }
  }
  return 0.47;
}
const clampGrid = (A, v) => { const m = A.shape === 'square' ? (A.size - 1) / 2 * 2.1 : A.size * 1.86; return Math.max(-m, Math.min(m, v)); };
// closest point on a tile's footprint (square or flat-top hexagon) to (x, z); when (x, z) is inside,
// the outward normal of the nearest edge and the depth to it
const HEX_N = [0, 1, 2, 3, 4, 5].map((k) => { const a = Math.PI / 6 + k * Math.PI / 3; return [Math.cos(a), Math.sin(a)]; });
function closestOnTile(A, t, x, z) {
  const dx = x - t.x, dz = z - t.z;
  if (A.shape === 'square') {
    const h = SQ_HALF, cx = Math.max(-h, Math.min(h, dx)), cz = Math.max(-h, Math.min(h, dz));
    if (cx === dx && cz === dz) {
      const ex = h - Math.abs(dx), ez = h - Math.abs(dz);
      return ex < ez ? { inside: true, nx: Math.sign(dx) || 1, nz: 0, depth: ex } : { inside: true, nx: 0, nz: Math.sign(dz) || 1, depth: ez };
    }
    return { x: t.x + cx, z: t.z + cz, inside: false };
  }
  // hexagon: apothem along six edge normals
  const ap = HEX_R * Math.sqrt(3) / 2;
  let best = null, out = false;
  for (const [nx, nz] of HEX_N) { const d = dx * nx + dz * nz - ap; if (d > 0) out = true; if (!best || d > best.d) best = { d, nx, nz }; }
  if (!out) return { inside: true, nx: best.nx, nz: best.nz, depth: -best.d };
  // outside: closest point on the polygon's edges
  let bx = 0, bz = 0, bd = Infinity;
  for (let k = 0; k < 6; k++) {
    const a0 = k * Math.PI / 3, a1 = a0 + Math.PI / 3;
    const x0 = Math.cos(a0) * HEX_R, z0 = Math.sin(a0) * HEX_R, x1 = Math.cos(a1) * HEX_R, z1 = Math.sin(a1) * HEX_R;
    const ex = x1 - x0, ez = z1 - z0, u = Math.max(0, Math.min(1, ((dx - x0) * ex + (dz - z0) * ez) / (ex * ex + ez * ez)));
    const px = x0 + ex * u, pz = z0 + ez * u, d = (dx - px) ** 2 + (dz - pz) ** 2;
    if (d < bd) { bd = d; bx = px; bz = pz; }
  }
  return { x: t.x + bx, z: t.z + bz, inside: false };
}

class Bean {
  constructor(id, name, isPlayer, skill) {
    this.id = id; this.name = name; this.isPlayer = isPlayer; this.skill = skill;
    this.x = 0; this.y = 0; this.z = 0; this.vx = 0; this.vy = 0; this.vz = 0; this.yaw = 0;
    this.onGround = true; this.tile = null; this.floor = 0; this.coyote = 0; this.buffer = 0; this.cut = false;
    this.alive = true; this.place = 0; this.elimT = 0; this.airT = 0;
    this.input = { x: 0, z: 0, jump: false, jumpHeld: false };
    this.ai = { target: null, think: 0, probe: 1, jumpHold: 0, sweepJitter: 0 };
    this.bumpT = 0; this.landV = 0;
  }
}

export class Match {
  constructor(epNum, opts = {}) {
    this.ep = episode(epNum);
    this.seed = opts.seed ?? ((Math.random() * 1e9) | 0);
    this.rng = rngOf(this.seed);
    this.events = [];
    this.beans = [];
    const lo = this.ep.skill[0], hi = this.ep.skill[1];
    const player = new Bean(0, opts.playerName || 'You', true, 1);
    this.beans.push(player);
    const names = NAMES.slice();
    for (let i = 0; i < this.ep.npc; i++) {
      const k = Math.floor(this.rng() * names.length);
      const skill = lo + (hi - lo) * (this.ep.npc === 1 ? 1 : i / (this.ep.npc - 1));
      this.beans.push(new Bean(i + 1, names.splice(k, 1)[0], false, skill));
    }
    this.player = player;
    this.autopilot = !!opts.autopilot;
    this.round = 0;
    this.coins = []; this.coinsGot = 0; this.coinT = 0; this.coinId = 0;
    this.panic = 0;
    this.time = 0;          // total live time (survival clock)
    this.result = null;     // 'won' | 'lost'
    this.wind = { x: 0, z: 0, amt: 0, dirX: 1, dirZ: 0, t: 0, phase: 'calm', warnT: 0 };
    this._startRound(0);
  }

  get rcfg() { return this.ep.rounds[this.round]; }
  get alive() { return this.beans.filter((b) => b.alive); }
  get npcAlive() { return this.beans.filter((b) => b.alive && !b.isPlayer).length; }
  get quota() { const q = this.rcfg.quota; return q === 'all' ? this.npcAliveAtStart : Math.min(q, this.npcAliveAtStart); }

  _startRound(r) {
    this.round = r;
    const c = this.rcfg;
    this.arena = new Arena({ shape: this.ep.shape, size: this.ep.size, floors: this.ep.floors || 1, bounce: this.ep.bounce || 0 }, this.rng);
    this.phase = 'countdown'; this.phaseT = 0; this.roundT = 0;
    this.elimsThisRound = 0;
    this.npcAliveAtStart = this.npcAlive;
    this.flashT = 0; this.ringT = 0; this.ringStarted = false; this.suddenSaid = false;
    this.sweep = c.sweeper ? { a: this.rng() * Math.PI, w: c.sweeper.speed * (this.rng() < 0.5 ? 1 : -1), len: c.sweeper.len } : null;
    this.wind = { x: 0, z: 0, amt: 0, dirX: 1, dirZ: 0, t: 0, phase: 'calm', warnT: 0, next: c.wind ? c.wind.every * 0.6 : 0 };
    this.coins = []; this.coinT = 1.2;
    // spawn the survivors on a circle, player at the front
    const alive = this.alive;
    const rad = this.ep.shape === 'square' ? Math.min(5.6, 1.6 + alive.length * 0.45) : Math.min(5.0, 1.6 + alive.length * 0.42);
    alive.forEach((b, k) => {
      const a = -Math.PI / 2 + (k / alive.length) * Math.PI * 2;
      let x = Math.cos(a) * rad, z = Math.sin(a) * rad;
      const t = this.arena.cellAt(0, x, z) || this.arena.tiles[0];
      x = t.x; z = t.z;
      Object.assign(b, { x, y: 0, z, vx: 0, vy: 0, vz: 0, onGround: true, tile: t, floor: 0, coyote: 0, buffer: 0, airT: 0 });
      b.yaw = Math.atan2(-x, -z);
      b.ai.target = null; b.ai.think = 0.2 + this.rng() * 0.3;
    });
    this.events.push({ type: 'roundStart', round: r, total: this.ep.rounds.length, quota: this.quota });
  }

  // ---------------- main step ----------------
  step(dt = DT) {
    this.phaseT += dt;
    if (this.phase === 'countdown') {
      if (this.phaseT >= COUNTDOWN) { this.phase = 'live'; this.phaseT = 0; this.events.push({ type: 'go' }); }
      for (const b of this.beans) if (b.alive) { b.vx = b.vz = 0; }
      return;
    }
    if (this.phase === 'won' || this.phase === 'lost') { this._physics(dt, true); return; }
    if (this.phase === 'roundEnd') {
      this._physics(dt, true);
      if (this.phaseT >= ROUND_END && this.player.alive) this._startRound(this.round + 1);
      return;
    }
    // live
    this.time += dt; this.roundT += dt;
    { let n = 0; for (const t of this.arena.tiles) if (t.state === 'solid') n++;
      this.panic = Math.max(0, Math.min(1, Math.max(1 - n / (this.arena.tiles.length * 0.6), (this.roundT - 10) / 18))); }
    for (const b of this.beans) {
      if (!b.alive || (b.isPlayer && !this.autopilot)) continue;
      // aiEvery: the test autopilot in the browser only acts once per rendered frame
      if (b.isPlayer && this.aiEvery > 1) { this._aiAcc = (this._aiAcc || 0) + 1; if (this._aiAcc < this.aiEvery) continue; this._aiAcc -= this.aiEvery; this._ai(b, dt * this.aiEvery); continue; }
      this._ai(b, dt);
    }
    this._director(dt);
    this._windStep(dt);
    if (this.sweep) this.sweep.a = angWrap(this.sweep.a + this.sweep.w * dt);
    const c = this.rcfg;
    const dropped = this.arena.step(dt, c.regrow && !(c.sudden && this.roundT > c.sudden) ? c.regrow : 0);
    for (const t of dropped) { if (t.cause === 'ring') t.noRegrow = true; this.events.push({ type: 'tileDrop', tile: t }); }
    for (const t of this.arena.regrown) this.events.push({ type: 'tileRegrow', tile: t });
    this._physics(dt, false);
    this._coins(dt);
  }

  // ---------------- floor director ----------------
  _director(dt) {
    const c = this.rcfg, A = this.arena, rng = this.rng;
    const sudden = c.sudden && this.roundT > c.sudden;
    const sd = sudden ? 1.3 : 1;
    if (sudden && !this.suddenSaid) { this.suddenSaid = true; this.events.push({ type: 'sudden' }); }
    // sudden death: anyone who stands still for a second gets the floor pulled from under them
    if (sudden) for (const b of this.beans) {
      if (b.alive && b.onGround && b.stillT > 1.0 && b.tile && b.tile.state === 'solid' && A.warn(b.tile, 'flash', 0.9)) { b.stillT = 0; this.events.push({ type: 'tileWarn', tile: b.tile, camp: true }); }
    }
    if (c.flash) {
      this.flashT += dt * sd;
      if (this.flashT >= c.flash.every) {
        this.flashT -= c.flash.every;
        for (let k = 0; k < c.flash.count; k++) {
          let t = null;
          const alive = this.alive;
          if (rng() < 0.65 && alive.length) {
            // the floor picks on contestants who stand still
            let tot = 0; for (const q of alive) tot += 1 + 3 * Math.min(q.stillT || 0, 2);
            let r = rng() * tot, b = alive[0];
            for (const q of alive) { r -= 1 + 3 * Math.min(q.stillT || 0, 2); if (r <= 0) { b = q; break; } }
            const base = b.tile && b.tile.state === 'solid' ? b.tile : A.support(b.floor, b.x, b.z);
            if (base) { const opts = [base, ...base.nb].filter((n) => n.state === 'solid'); if (opts.length) t = opts[Math.floor(rng() * opts.length)]; }
          }
          if (!t) { const s = A.tiles.filter((q) => q.state === 'solid'); if (s.length) t = s[Math.floor(rng() * s.length)]; }
          if (t && A.warn(t, 'flash', c.flash.warn / Math.min(sd, 1.6))) this.events.push({ type: 'tileWarn', tile: t });
        }
      }
    }
    if (c.ring) {
      this.ringT += dt * Math.min(sd, 1.6);
      const due = this.ringStarted ? c.ring.every : c.ring.start;
      if (this.ringT >= due) {
        this.ringT = 0; this.ringStarted = true;
        for (let f = 0; f < A.floorCount; f++) {
          const outer = A.outerRing(f);
          if (outer >= 1) {
            let n = 0;
            for (const t of A.tiles) if (t.f === f && t.ring === outer && A.warn(t, 'ring', c.ring.warn)) n++;
            if (n) this.events.push({ type: 'ringWarn', floor: f, ring: outer });
          }
        }
      }
    }
    // overtime safety: eventually everything goes
    if (c.sudden && this.roundT > c.sudden + 45 && rng() < dt * 4) {
      const s = A.tiles.filter((q) => q.state === 'solid');
      if (s.length) { const t = s[Math.floor(rng() * s.length)]; if (A.warn(t, 'flash', 1.0)) this.events.push({ type: 'tileWarn', tile: t }); }
    }
  }

  _windStep(dt) {
    const c = this.rcfg.wind, w = this.wind;
    if (!c) { w.x = w.z = 0; return; }
    w.t += dt;
    if (w.phase === 'calm' && w.t >= w.next) {
      const a = this.rng() * Math.PI * 2;
      w.dirX = Math.cos(a); w.dirZ = Math.sin(a); w.phase = 'warn'; w.t = 0;
      this.events.push({ type: 'windWarn', dirX: w.dirX, dirZ: w.dirZ });
    } else if (w.phase === 'warn' && w.t >= 1.3) { w.phase = 'gust'; w.t = 0; this.events.push({ type: 'gust' }); }
    else if (w.phase === 'gust' && w.t >= 2.8) { w.phase = 'calm'; w.t = 0; w.next = c.every; }
    const target = w.phase === 'gust' ? c.strength / 3 : 0;   // drift speed m/s
    w.amt += (target - w.amt) * Math.min(1, dt * 3);
    w.x = w.dirX * w.amt; w.z = w.dirZ * w.amt;
  }

  // ---------------- physics ----------------
  _physics(dt, frozenInput) {
    const A = this.arena;
    for (const b of this.beans) {
      if (this.result === 'won' && b.isPlayer) continue; // the winner is on the podium now
      if (!b.alive) { if (b.y > A.lowestY() - 30) { b.vy -= P.gravity * dt; b.y += b.vy * dt; b.x += b.vx * dt; b.z += b.vz * dt; } continue; }
      if (b.stagger > 0) b.stagger -= dt;
      const inp = (frozenInput && b.onGround) || b.stagger > 0 ? NO_INPUT : b.input;
      // horizontal
      const acc = b.onGround ? P.accel : P.airAccel;
      const mag = Math.hypot(inp.x, inp.z);
      const tx = inp.x * P.maxSpeed, tz = inp.z * P.maxSpeed;
      const dvx = tx - b.vx, dvz = tz - b.vz, dl = Math.hypot(dvx, dvz);
      const lim = (mag > 0.05 ? acc : (b.onGround ? P.stopDecel : P.airAccel * 0.4)) * dt;
      if (dl > lim) { b.vx += dvx / dl * lim; b.vz += dvz / dl * lim; } else { b.vx = tx; b.vz = tz; }
      if (mag > 0.1) b.yaw = Math.atan2(inp.x, inp.z);
      // jump: buffer + coyote + variable height
      if (inp.jump) { b.buffer = P.buffer; inp.jump = false; }
      else b.buffer = Math.max(0, b.buffer - dt);
      b.coyote = b.onGround ? P.coyote : Math.max(0, b.coyote - dt);
      if (b.buffer > 0 && b.coyote > 0) {
        b.vy = P.jumpV; b.onGround = false; b.coyote = 0; b.buffer = 0; b.cut = false; b.tile = null;
        this.events.push({ type: 'jump', bean: b });
      }
      if (!b.onGround && b.vy > 0 && !inp.jumpHeld && !b.cut && !b.bounced) { b.vy *= P.cutMul; b.cut = true; }
      // gravity
      if (!b.onGround) b.vy -= P.gravity * (b.vy < 0 ? P.fallMul : 1) * dt;
      const py = b.y;
      b.x += (b.vx + this.wind.x) * dt; b.z += (b.vz + this.wind.z) * dt; b.y += b.vy * dt;
      // ground
      if (b.onGround) {
        const t = A.support(b.floor, b.x, b.z);
        if (t) { b.tile = t; b.y = t.y; b.vy = 0; } else { b.onGround = false; b.tile = null; b.vy = Math.min(b.vy, 0); this.events.push({ type: 'slip', bean: b }); }
      } else if (b.vy <= 0) {
        for (let f = 0; f < A.floorCount; f++) {
          const fy = A.floorY[f];
          if (fy <= py + 0.02 && fy >= b.y) {
            const t = A.support(f, b.x, b.z);
            if (t) {
              b.landV = -b.vy;
              b.y = fy; b.onGround = true; b.floor = f; b.tile = t; b.cut = false; b.bounced = false;
              if (t.kind === 'bounce' && t.state !== 'gone') {
                b.vy = P.bounceV; b.onGround = false; b.bounced = true; b.tile = null;
                this.events.push({ type: 'bounce', bean: b, tile: t });
              } else {
                b.vy = 0;
                this.events.push({ type: 'land', bean: b, v: b.landV, dropFloor: f > 0 && b.airT > 0.9 });
              }
              break;
            }
          }
        }
      }
      // tiles are solid blocks: a bean below a floor's top (slipping off an edge, jumping short,
      // falling through a hole) is pushed out of the tiles' sides instead of passing through them
      if (!b.onGround) this._tileSides(b, dt);
      b.airT = b.onGround ? 0 : b.airT + dt;
      if (!b.onGround) { for (let f = 0; f < A.floorCount; f++) if (A.floorY[f] <= b.y + 0.02) { b.floor = f; break; } }
      // crack on step
      // crack: tiles wear out under contestants who stand still (running over them wears them slowly)
      if (b.onGround && b.tile && b.tile.state === 'solid' && this.rcfg.crack && this.phase === 'live') {
        const sp = Math.hypot(b.vx, b.vz);
        b.tile.press += dt * (sp < 2.5 ? 1 : 0.22);
        if (b.tile.press >= PRESS && A.warn(b.tile, 'crack', this.rcfg.crack)) this.events.push({ type: 'tileCrack', tile: b.tile, bean: b });
      }
      b.bumpT = Math.max(0, b.bumpT - dt);
      b.stillT = b.onGround && Math.hypot(b.vx, b.vz) < 1.2 ? (b.stillT || 0) + dt : 0;
      // eliminated?
      if (b.y < A.lowestY() - 2.4) this._eliminate(b);
    }
    if (!frozenInput) { this._collide(); if (this.sweep) this._sweeper(); }
  }

  // Push a falling bean out of the sides of the standing tiles it overlaps. The bean's width at the
  // tile's top edge follows its rounded body profile, so slipping off an edge rolls it off smoothly.
  _tileSides(b, dt) {
    const A = this.arena;
    for (let f = 0; f < A.floorCount; f++) {
      const fy = A.floorY[f];
      const h = fy - b.y;                                  // how far the bean's bottom is below the top
      if (h <= 0.005 || b.y + P.height < fy - TILE_THICK) continue;
      const r = beanRadiusAt(h);
      const c = A.cellAt(f, b.x, b.z) || A.cellAt(f, clampGrid(A, b.x), clampGrid(A, b.z));
      if (!c) continue;
      for (const t of [c, ...c.nb]) {
        if (t.state === 'gone') continue;
        const q = closestOnTile(A, t, b.x, b.z);
        let nx = b.x - q.x, nz = b.z - q.z, d = Math.hypot(nx, nz), pen;
        if (q.inside) { nx = q.nx; nz = q.nz; pen = r + q.depth; }
        else { if (d >= r || d < 1e-6) continue; nx /= d; nz /= d; pen = r - d; }
        pen = Math.min(pen, 0.09);                         // never pop: at most ~5 m/s sideways
        b.x += nx * pen; b.z += nz * pen;
        const vn = b.vx * nx + b.vz * nz;
        if (vn < 0) { b.vx -= vn * nx; b.vz -= vn * nz; }
      }
    }
  }

  _collide() {
    const bs = this.beans, R2 = P.radius * 2;
    for (let i = 0; i < bs.length; i++) {
      const a = bs[i]; if (!a.alive) continue;
      for (let j = i + 1; j < bs.length; j++) {
        const b = bs[j]; if (!b.alive) continue;
        if (Math.abs(a.y - b.y) > 1.1) continue;
        const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
        if (d >= R2 || d < 1e-5) continue;
        const nx = dx / d, nz = dz / d, push = (R2 - d) / 2;
        a.x -= nx * push; a.z -= nz * push; b.x += nx * push; b.z += nz * push;
        const va = a.vx * nx + a.vz * nz, vb = -(b.vx * nx + b.vz * nz);   // closing speeds
        const rel = va + vb;
        if (rel > 0) {
          if (rel > 3 && a.bumpT <= 0 && b.bumpT <= 0) {
            // a shove: whoever was moving harder into the other knocks them back and staggers them
            const [hit, vic, sx, sz] = va >= vb ? [a, b, nx, nz] : [b, a, -nx, -nz];
            const kick = rel * 0.6 + 1.0;
            vic.vx += sx * kick; vic.vz += sz * kick;
            if (vic.onGround) { vic.vy = 2.6; vic.onGround = false; vic.tile = null; }
            vic.stagger = 0.3;
            hit.vx *= 0.45; hit.vz *= 0.45;
            a.bumpT = b.bumpT = 0.35;
            this.events.push({ type: 'bump', a: hit, b: vic, v: rel });
          } else {
            const imp = rel * 0.5;
            a.vx -= nx * imp; a.vz -= nz * imp; b.vx += nx * imp; b.vz += nz * imp;
          }
        }
      }
    }
  }

  _sweeper() {
    const s = this.sweep, A = this.arena, fy = A.floorY[0];
    const ca = Math.cos(s.a), sa = Math.sin(s.a);
    for (const b of this.beans) {
      if (!b.alive || b.y < fy - 1 || b.y > fy + P.armY + P.armR - 0.02) continue;
      // hub
      const hd = Math.hypot(b.x, b.z);
      if (hd < P.hubR + P.radius && hd > 1e-4) { const k = (P.hubR + P.radius - hd); b.x += b.x / hd * k; b.z += b.z / hd * k; }
      // arm: line through the centre along (ca, sa), from -len to +len
      const along = b.x * ca + b.z * sa;
      if (Math.abs(along) > s.len + P.radius) continue;
      const perp = -b.x * sa + b.z * ca;           // signed distance from the arm line
      const lim = P.armR + P.radius;
      if (Math.abs(perp) < lim) {
        const sideVel = s.w * along;                 // arm speed at this point (+ = towards +perp)
        const dir = Math.sign(sideVel) || 1;
        const nx = -sa * dir, nz = ca * dir;
        const dp = lim - perp * dir;                  // how far to move along the push direction
        b.x += nx * dp; b.z += nz * dp;
        // near the hub the arm is slow and just nudges; out at the tips it bats you away
        const as = Math.abs(sideVel);
        const kick = as * 0.75 + 0.8;
        b.vx = nx * kick; b.vz = nz * kick;
        if (b.onGround && as > 4) { b.vy = 2.2; b.onGround = false; b.tile = null; }
        if (b.bumpT <= 0) { b.bumpT = 0.5; this.events.push({ type: 'swept', bean: b }); }
      }
    }
  }

  _eliminate(b) {
    if (this.result) { if (!b.isPlayer || this.result === 'lost') b.alive = false; return; } // the show is over
    b.alive = false;
    b.place = this.alive.length + 1;
    b.elimT = this.time;
    this.events.push({ type: 'elim', bean: b, place: b.place });
    if (b.isPlayer) {
      this.phase = 'lost'; this.phaseT = 0; this.result = 'lost';
      this.events.push({ type: 'lost', place: b.place });
      return;
    }
    if (this.phase !== 'live' && this.phase !== 'roundEnd') return;
    this.elimsThisRound++;
    if (this.npcAlive === 0 && this.player.alive) {
      this.phase = 'won'; this.phaseT = 0; this.result = 'won'; this.player.place = 1;
      this.events.push({ type: 'won' });
    } else if (this.phase === 'live' && this.elimsThisRound >= this.quota) {
      this.phase = 'roundEnd'; this.phaseT = 0;
      for (const t of this.arena.tiles) if (t.state === 'warn') { t.state = 'solid'; t.warnT = 0; }
      this.events.push({ type: 'roundEnd', round: this.round });
    }
  }

  // ---------------- coins (the player's applause bonus) ----------------
  _coins(dt) {
    const p = this.player, A = this.arena;
    this.coins = this.coins.filter((c) => c.tile.state !== 'gone' || (this.events.push({ type: 'coinLost', coin: c }), false));
    this.coinT -= dt;
    if (this.coinT <= 0 && this.coins.length < 3) {
      this.coinT = 1.6 + this.rng() * 1.0;
      const f = p.alive ? p.floor : 0;
      const opts = A.tiles.filter((t) => t.f === f && t.state === 'solid' && !this.coins.some((c) => c.tile === t) && Math.hypot(t.x - p.x, t.z - p.z) > 2 && Math.hypot(t.x - p.x, t.z - p.z) < 9);
      if (opts.length) { const t = opts[Math.floor(this.rng() * opts.length)]; const c = { id: ++this.coinId, tile: t, x: t.x, y: t.y + 0.9, z: t.z, age: 0 }; this.coins.push(c); this.events.push({ type: 'coinSpawn', coin: c }); }
    }
    if (!p.alive) return;
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i]; c.age += dt;
      if (Math.hypot(c.x - p.x, c.z - p.z) < 1.0 && Math.abs(c.y - 0.9 - p.y) < 1.3) {
        this.coins.splice(i, 1); this.coinsGot++;
        this.events.push({ type: 'coin', coin: c, total: this.coinsGot });
      }
    }
  }

  // ---------------- AI (NPCs and the test autopilot) ----------------
  // Every "think" the contestant plans over the tile graph (walk to neighbours, jump over one
  // missing tile), scores the tiles it can reach and follows the path tile by tile. Skill sets the
  // reaction time, how often it blunders, how well it times jumps and how much it fights the wind.
  _ai(b, dt) {
    const A = this.arena, ai = b.ai, rng = this.rng;
    const pro = b.isPlayer;
    // contestants panic as the floor runs out: they get slower to react and clumsier
    const panic = pro ? 0 : this.panic;
    const sk = pro ? 1 : b.skill * (1 - 0.75 * panic);
    b.panic = panic;
    ai.think -= dt;
    // showboating: clumsy contestants sometimes stop to wave at the crowd and miss the warnings
    if (!pro) {
      if (ai.distracted > 0) {
        ai.distracted -= dt;
        const t = b.tile;
        const panic = !b.onGround || (t && t.state === 'warn' && t.warnDur - t.warnT < 0.06 + sk * 0.5);
        if (!panic) { b.input.x = b.input.z = 0; b.input.jumpHeld = false; b.waving = true; return; }
        ai.distracted = 0; ai.think = 0;
      } else if (b.onGround && rng() < (1 - sk) * dt * (0.3 + this.panic * 0.9)) ai.distracted = 0.8 + rng() * 1.4;
      b.waving = false;
    }
    const curWarn = b.onGround && b.tile && b.tile.state === 'warn';
    const lost = ai.target && (ai.target.state === 'gone' || (ai.target.state === 'warn' && ai.target !== b.tile));
    if ((lost || (curWarn && ai.target === b.tile)) && !(ai.react > 0)) ai.react = pro ? 0.02 : 0.1 + (1 - sk) * 0.3;
    if (ai.react > 0) { ai.react -= dt; if (ai.react <= 0) { ai.react = 0; ai.think = 0; } }
    if (ai.think <= 0) {
      ai.think = pro ? 0.1 : 0.22 + (1 - sk) * 0.4 + rng() * 0.15;
      if (b.onGround) this._plan(b, sk, pro);
      else if (!ai.target || ai.target.state === 'gone' || ai.target.f !== b.floor) this._chooseLanding(b);
    }
    let ix = 0, iz = 0, jump = false;
    // next waypoint along the path
    let wp = ai.target, jumpEdge = false;
    if (ai.path && ai.path.length) {
      while (ai.path.length > 1 && ai.path[0].tile === b.tile) ai.path.shift();
      if (ai.path[0].tile === b.tile && ai.path.length === 1) wp = b.tile;
      else { wp = ai.path[0].tile; jumpEdge = ai.path[0].jump; }
    }
    if (wp) {
      const dx = wp.x - b.x, dz = wp.z - b.z, d = Math.hypot(dx, dz);
      const comp = pro ? 1 : 0.3 + sk * 0.5;
      const hold = wp === b.tile;
      const sp = d > (hold ? 0.5 : 0.25) ? (hold ? Math.min(1, d / 0.9) : 1) : 0;
      if (sp > 0) { ix = dx / d * sp; iz = dz / d * sp; }
      ix -= this.wind.x / P.maxSpeed * comp; iz -= this.wind.z / P.maxSpeed * comp;
      const m = Math.hypot(ix, iz); if (m > 1) { ix /= m; iz /= m; }
      if (b.onGround && !hold && jumpEdge && b.tile) {
        // running jump: line up through the middle of our tile, then sprint and jump at its edge
        const cx = b.tile.x - b.x, cz = b.tile.z - b.z, cd = Math.hypot(cx, cz);
        const ux = (wp.x - b.tile.x), uz = (wp.z - b.tile.z), ul = Math.hypot(ux, uz) || 1;
        const lateral = Math.abs((-cx) * (-uz / ul) + (-cz) * (ux / ul));
        const behind = -(cx * ux + cz * uz) / ul; // + means we are already ahead of the centre
        const vAlong = (b.vx * ux + b.vz * uz) / ul;
        if (!ai.runup && (lateral > 0.55 || (behind > 0.45 && vAlong < 3))) {
          // back to the start of the run-up (a bit behind the centre)
          const sx = b.tile.x - ux / ul * 0.35 - b.x, sz = b.tile.z - uz / ul * 0.35 - b.z, sl = Math.hypot(sx, sz) || 1;
          ix = sx / sl * Math.min(1, sl / 0.5); iz = sz / sl * Math.min(1, sl / 0.5);
        } else {
          ai.runup = true;
          ix = ux / ul; iz = uz / ul;
          const v = Math.hypot(b.vx, b.vz);
          const look = 0.2 + v * 0.04;
          if (!A.inside(b.tile, b.x + ix * look, b.z + iz * look, -0.05)) {
            if (vAlong > 3.2 || !pro) jump = true;
            else { ai.runup = false; ix = -ux / ul; iz = -uz / ul; }
          }
        }
      } else if (b.onGround && !hold && d > 0.8) {
        const v = Math.hypot(b.vx, b.vz);
        const look = (0.22 + v * 0.05) * ai.probe;
        const px = b.x + dx / d * look, pz = b.z + dz / d * look;
        if (!A.support(b.floor, px, pz)) {
          if (!pro) jump = true;
          else if (b.tile) { const cx = b.tile.x - b.x, cz = b.tile.z - b.z, cl = Math.hypot(cx, cz) || 1; ix = cx / cl; iz = cz / cl; }
        }
      }
    }
    // jump the sweeper
    if (this.sweep && b.onGround && b.floor === 0) {
      const r = Math.hypot(b.x, b.z);
      if (r < this.sweep.len + 0.6 && r > 1.3) {
        const ab = Math.atan2(b.z, b.x);
        let rel = angWrap(ab - this.sweep.a);
        if (rel > Math.PI / 2) rel -= Math.PI; if (rel < -Math.PI / 2) rel += Math.PI;
        // closing angular speed: the arm's turn rate minus the bean's own motion around the hub
        const wb = (b.x * b.vz - b.z * b.vx) / (r * r), wc = this.sweep.w - wb;
        const tHit = Math.abs(wc) > 0.05 && Math.sign(wc) === Math.sign(this.sweep.w) ? rel / wc : -1;
        const want = pro ? 0.17 : 0.18 + ai.sweepJitter;
        if (tHit > 0 && tHit < want + (pro ? 0.05 : 0.03) && tHit > want - (pro ? 0.09 : 0.06)) jump = true;
      }
    }
    if (!pro && b.onGround && panic > 0.2 && rng() < panic * dt * 0.5) jump = true; // panic hop
    if (jump && ai.jumpHold <= 0) { b.input.jump = true; ai.jumpHold = pro ? 0.42 : 0.22 + sk * 0.2; }
    ai.jumpHold -= dt;
    b.input.jumpHeld = ai.jumpHold > 0;
    b.input.x = ix; b.input.z = iz;
  }

  // Dijkstra over the tile graph from the tile underfoot; returns Map tile -> {cost, prev, jump}
  _graph(b, pro) {
    const A = this.arena, start = b.tile, out = new Map();
    if (!start) return out;
    const per = 2.1 / P.maxSpeed;
    const ok = (t, cost) => t.state === 'solid' || (t.state === 'warn' && t.warnDur - t.warnT > cost * per + (pro ? 0.3 : 0.12));
    out.set(start, { cost: 0, prev: null, jump: false });
    const open = [start];
    while (open.length) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (out.get(open[i]).cost < out.get(open[bi]).cost) bi = i;
      const u = open.splice(bi, 1)[0], cu = out.get(u).cost;
      if (cu > 9) continue;
      for (const n of u.wn) {
        const c = cu + 1;
        if (ok(n, c) && (!out.has(n) || out.get(n).cost > c)) { if (!out.has(n)) open.push(n); out.set(n, { cost: c, prev: u, jump: false }); }
      }
      for (const j of A.jumps(u)) {
        const c = cu + 2.2 + j.gap * 0.5;
        if (ok(j.to, c) && (!out.has(j.to) || out.get(j.to).cost > c)) { if (!out.has(j.to)) open.push(j.to); out.set(j.to, { cost: c, prev: u, jump: true }); }
      }
    }
    return out;
  }

  _plan(b, sk, pro) {
    const A = this.arena, rng = this.rng, ai = b.ai;
    ai.probe = pro ? 1 : 0.7 + rng() * 0.8 * (1.2 - sk);
    ai.sweepJitter = (rng() - 0.5) * 0.3 * (1 - sk);
    const cur = b.tile;
    const g = this._graph(b, pro);
    // a clumsy pick now and then
    if (!pro && cur && rng() < (1 - sk) * 0.16) {
      const n = cur.nb.filter((q) => q.state !== 'gone');
      if (n.length) { ai.target = n[Math.floor(rng() * n.length)]; ai.path = [{ tile: ai.target, jump: false }]; return; }
    }
    const f = b.floor;
    const comp = this._components(f);
    const outer = this.rcfg.ring ? A.outerRing(f) : 99;
    const others = this.beans.filter((o) => o !== b && o.alive && o.floor === f);
    let best = null, bestS = -1e9;
    for (const [t, node] of g) {
      if (t.state !== 'solid' && t !== cur) continue;
      let s = 0;
      if (t.state !== 'solid') s -= 20;
      let solidN = 0; for (const n of t.nb) if (n.state === 'solid') solidN++;
      s += solidN * 0.4;
      s += Math.min(comp.of(t), 30) * (pro ? 0.4 : 0.1 + 0.15 * sk);
      s -= node.cost * (pro ? 0.3 : 0.35);
      if (node.jump) s -= 0.4;
      s -= t.press * 2;
      if (t === cur && (this.rcfg.crack || this.suddenSaid)) s -= 2.5;
      if (t.ring >= outer) s -= 3; else if (t.ring === outer - 1) s -= 1;
      s -= Math.hypot(t.x, t.z) * 0.06;
      if (pro && t.ring === A.maxRing) s -= 1.0;
      if (t.kind === 'bounce') s -= pro ? 0.8 : 0.2;
      for (const o of others) { const od = Math.hypot(t.x - o.x, t.z - o.z); if (od < 3.2) s -= (3.2 - od) * (pro ? 1.1 : 0.4); }
      if (this.sweep && f === 0 && Math.hypot(t.x, t.z) < 2.3) s -= pro ? 1.2 : 0.4;
      if (t === ai.target) s += 0.7; // stick with the plan unless something is clearly better
      if (pro) { for (const c of this.coins) if (c.tile === t) s += 1.5; }
      else s += (rng() - 0.5) * (1.3 - sk) * 2.4;
      if (s > bestS) { bestS = s; best = t; }
    }
    if (!best) { ai.target = cur; ai.path = null; return; }
    ai.target = best;
    const path = [];
    for (let t = best; t && t !== cur; t = g.get(t).prev) path.unshift({ tile: t, jump: g.get(t).jump });
    if (!path.length) path.push({ tile: cur, jump: false });
    if (!ai.path || !ai.path[0] || ai.path[0].tile !== path[0].tile) ai.runup = false;
    ai.path = path;
  }

  // connected walkable regions (solid tiles)
  _components(f) {
    const A = this.arena, comp = new Map();
    let id = 0; const size = [];
    for (const t of A.tiles) {
      if (t.f !== f || comp.has(t) || t.state !== 'solid') continue;
      const stack = [t]; comp.set(t, id); let n = 0;
      while (stack.length) {
        const q = stack.pop(); n++;
        for (const nb of q.nb) if (!comp.has(nb) && nb.state === 'solid') { comp.set(nb, id); stack.push(nb); }
      }
      size.push(n); id++;
    }
    return { of: (t) => (comp.has(t) ? size[comp.get(t)] : 0) };
  }

  // airborne: aim for the solid tile nearest to where we will come down
  _chooseLanding(b) {
    const A = this.arena;
    let f = b.floor; if (A.floorY[f] > b.y + 0.02) f = Math.min(A.floorCount - 1, f + 1);
    // predict the landing point from the current velocity
    const fy = A.floorY[f], g = P.gravity * P.fallMul;
    const h = Math.max(0, b.y - fy), vy = b.vy;
    const tl = (vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * h))) / g;
    const lx = b.x + b.vx * tl, lz = b.z + b.vz * tl;
    let best = null, bd = 1e9;
    for (const t of A.tiles) {
      if (t.f !== f || t.state !== 'solid') continue;
      const d = Math.hypot(t.x - lx, t.z - lz) + Math.hypot(t.x - b.x, t.z - b.z) * 0.3;
      if (d < bd) { bd = d; best = t; }
    }
    if (best) { b.ai.target = best; b.ai.path = [{ tile: best, jump: false }]; }
  }

  // drain events
  take() { const e = this.events; this.events = []; return e; }
}
