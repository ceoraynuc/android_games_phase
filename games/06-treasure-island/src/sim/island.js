// Runtime state of one expedition (pure; shared by the game and the Node sim): pickups, chests,
// plates, gates, cannonballs, braziers, the door, digging, hazards, quests, lives and the sun.
// Everything that should make a sound or a particle is pushed to `events`.
import { EXPEDITIONS, pearlsFor } from './levels.js';
import { STATIC_COLLIDERS, SPOTS } from './layout.js';
import { heightAt } from './terrain.js';
import { topAt, PHYS } from './physics.js';

const dist2 = (ax, az, bx, bz) => (ax - bx) * (ax - bx) + (az - bz) * (az - bz);

export class Island {
  constructor(n, { keysFromSave = [] } = {}) {
    const E = EXPEDITIONS[n - 1];
    this.def = E; this.n = n;
    this.time = 0; this.lives = 3; this.coinsTaken = 0; this.coinTotal = E.coins.length;
    this.inv = new Set(); this.flags = new Set(); this.events = [];
    this.questIdx = 0; this.won = false; this.lost = null; this.hurtCD = 0;
    if (E.final) for (const k of ['bronze', 'silver', 'gold']) this.inv.add(k);
    for (const k of keysFromSave) if (E.final) this.inv.add(k);
    this.objects = E.objects.map((o, i) => ({ ...o, idx: i, t: 0 }));
    this.dyn = []; // dynamic colliders
    this.coins = E.coins.map((c, i) => ({ ...c, i, y: this.surfaceY(c.x, c.z) + 0.85, taken: false }));
    this.checkpoint = { x: E.spawn.x, y: heightAt(E.spawn.x, E.spawn.z), z: E.spawn.z, facing: E.spawn.facing };
    this.brazierOrder = [];
    for (const o of this.objects) this._init(o);
    this.colliders = STATIC_COLLIDERS.concat(this.dyn);
  }

  surfaceY(x, z) {
    let y = heightAt(x, z);
    for (const c of STATIC_COLLIDERS) { if (c.kind === 'ring') continue; const t = topAt(c, x, z, -0.1); if (t > y && t < y + 6) y = t; }
    return y;
  }
  objById(id) { return this.objects.find((o) => o.id === id); }

  _init(o) {
    const g = this.surfaceY(o.x ?? 0, o.z ?? 0);
    o.y = g;
    switch (o.type) {
      case 'key': o.taken = false; o.y = (o.onTop ? this.surfaceY(o.x, o.z) : g) + 0.9 + (o.lift || 0); break;
      case 'chest': o.open = false; o.risen = o.big ? 0 : 1; o.col = { kind: 'box', x: o.x, z: o.z, hw: o.big ? 1.1 : 0.75, hd: o.big ? 0.75 : 0.5, rot: o.rot, y0: g - 1, y1: g + (o.big ? 1.3 : 0.95), mat: 'wood', off: !!o.big }; this.dyn.push(o.col); break;
      case 'plate':
        o.down = false; o.timer = 0; o.press = 0;
        if (o.mode === 'timed') { // the tiki post beside the plate is solid as it rises
          o.up = 0; o.tg = this.surfaceY(o.x + 1.4, o.z + 0.6);
          o.col = { kind: 'cyl', x: o.x + 1.4, z: o.z + 0.6, r: 0.42, y0: o.tg - 3, y1: o.tg + 0.27, mat: 'wood' }; this.dyn.push(o.col);
        }
        break;
      case 'campfire': o.col = { kind: 'cyl', x: o.x, z: o.z, r: 0.5, y0: g - 1, y1: g + 0.62, mat: 'stone' }; this.dyn.push(o.col); break;
      case 'gate': o.open = false; o.anim = 0; o.col = { kind: 'box', x: o.x, z: o.z, hw: o.hw, hd: o.hd + 0.2, rot: o.rot, y0: g - 1, y1: g + o.h, mat: 'wood' }; this.dyn.push(o.col); break;
      case 'ball': o.held = false; o.onPlate = null; o.vy = 0; o.col = { kind: 'cyl', x: o.x, z: o.z, r: 0.42, y0: g - 1, y1: g + 0.5, mat: 'stone' }; this.dyn.push(o.col); break;
      case 'gangplank': {
        o.down = false; o.anim = 0;
        const ya = heightAt(o.x, o.z0), yb = SPOTS.wreck.deck;
        o.ya = ya; o.yb = yb;
        o.col = { kind: 'ramp', x: o.x, z: (o.z0 + o.z1) / 2, hw: 0.75, hd: (o.z1 - o.z0) / 2, rot: 0, ya, yb, mat: 'wood', off: true };
        this.dyn.push(o.col);
        // side rails so the plank can only be walked from its foot
        o.rails = [-1, 1].map((s) => ({ kind: 'box', x: o.x + s * 0.95, z: (o.z0 + o.z1) / 2 + 0.6, hw: 0.12, hd: (o.z1 - o.z0) / 2 - 0.6, rot: 0, y0: ya + 0.9, y1: yb + 1.0, mat: 'wood', off: true }));
        this.dyn.push(...o.rails);
        break;
      }
      case 'brazier': o.lit = false; o.flash = 0; o.col = { kind: 'cyl', x: o.x, z: o.z, r: 0.5, y0: g - 1, y1: g + 1.05, mat: 'stone' }; this.dyn.push(o.col); break;
      case 'altar': o.risen = 0; o.col = { kind: 'box', x: o.x, z: o.z, hw: 0.7, hd: 0.9, rot: 0, y0: g - 1, y1: g + 1.0, mat: 'stone' }; this.dyn.push(o.col); break;
      case 'door': o.open = false; o.anim = 0; o.col = { kind: 'box', x: o.x, z: o.z, hw: 1.6, hd: 0.3, rot: 0, y0: g - 2, y1: g + 3.2, mat: 'stone' }; this.dyn.push(o.col); break;
      case 'xmark': o.dug = 0; break;
      case 'crab': o.u = Math.random() * 0.2; o.dir = 1; o.x = o.a[0]; o.z = o.a[1]; break;
      case 'spikes': o.isUp = false; o.y = g; break;
      case 'coconuts': o.balls = Array.from({ length: o.count }, (_, k) => ({ u: -1, k, x: o.from[0], z: o.from[1], y: 0, spin: 0 })); break;
      case 'zone': break;
      default: break;
    }
  }

  // ---------- quest helpers (also used by the HUD compass) ----------
  get quest() { return this.def.quests[Math.min(this.questIdx, this.def.quests.length - 1)]; }
  questTarget() { const q = this.quest; return q.at(this); }
  nextPlate() {
    const ps = this.objects.filter((o) => o.type === 'plate' && o.mode === 'timed');
    const p = ps.find((o) => !o.down) || ps[0];
    return { x: p.x, z: p.z };
  }
  nextBallGoal() {
    const plates = this.objects.filter((o) => o.type === 'plate' && o.mode === 'weight');
    const held = this.objects.find((o) => o.type === 'ball' && o.held);
    if (held) { const p = plates.find((q) => !q.down) || plates[0]; return { x: p.x, z: p.z }; }
    const b = this.objects.find((o) => o.type === 'ball' && !o.onPlate) || plates[0];
    return { x: b.x, z: b.z };
  }
  nextBrazier() {
    const bs = this.objects.filter((o) => o.type === 'brazier').sort((a, b) => a.order - b.order);
    const b = bs.find((o) => !o.lit) || bs[0];
    return { x: b.x, z: b.z };
  }
  spikesAt(x, z, ahead = 0) {
    for (const o of this.objects) {
      if (o.type !== 'spikes') continue;
      if (Math.abs(x - o.x) < 1.25 && Math.abs(z - o.z) < 1.25) {
        const ph = ((this.time + ahead + o.phase) % o.period + o.period) % o.period;
        if (ph < o.up + 0.15) return true;
      }
    }
    return false;
  }
  coconutAt(o, k, ahead) {
    const len = Math.hypot(o.to[0] - o.from[0], o.to[1] - o.from[1]);
    const u = (((this.time + ahead + o.phase + k * o.period / o.count) % o.period) / o.period);
    const x = o.from[0] + (o.to[0] - o.from[0]) * u, z = o.from[1] + (o.to[1] - o.from[1]) * u;
    return { u, x, z, y: heightAt(x, z) + 0.42 + Math.abs(Math.sin(u * len * 0.9)) * 0.35 };
  }
  // is (x,z) dangerous `ahead` seconds from now? (spikes up or a coconut rolling through)
  dangerAt(x, z, ahead) {
    if (this.spikesAt(x, z, ahead)) return true;
    for (const o of this.objects) {
      if (o.type !== 'coconuts') continue;
      for (let k = 0; k < o.count; k++) { const q = this.coconutAt(o, k, ahead); if (q.u > 0.02 && dist2(q.x, q.z, x, z) < 1.25 * 1.25) return true; }
    }
    return false;
  }
  hazards() {
    const out = [];
    for (const o of this.objects) {
      if (o.type === 'crab') out.push({ x: o.x, z: o.z, vx: o.vx || 0, vz: o.vz || 0, r: 0.75 });
      if (o.type === 'coconuts') for (const b of o.balls) if (b.u >= 0) out.push({ x: b.x, z: b.z, vx: b.vx || 0, vz: b.vz || 0, r: 0.6 });
    }
    return out;
  }

  // what the Grab button would do right now (for the UI prompt), or null
  interactable(body) {
    const p = body.pos;
    const held = this.objects.find((o) => o.type === 'ball' && o.held);
    if (held) return { kind: 'drop', obj: held, label: 'Drop' };
    let best = null, bd = 1e9;
    for (const o of this.objects) {
      let r = 0, label = '';
      if (o.type === 'chest' && !o.open && o.risen >= 1) { r = o.big ? 2.6 : 2.1; label = 'Open'; }
      else if (o.type === 'ball' && !o.held) { r = 1.5; label = 'Lift'; }
      else if (o.type === 'brazier' && !o.lit) { r = 1.75; label = 'Light'; }
      else if (o.type === 'door' && !o.open) { r = 2.4; label = 'Unlock'; }
      else if (o.type === 'xmark' && !this.flags.has('dug') && this.flags.has('door')) { r = 1.7; label = 'Dig'; }
      else continue;
      const d = dist2(p.x, p.z, o.x, o.z);
      if (d < r * r && d < bd && Math.abs(p.y - o.y) < 2.4) { bd = d; best = { kind: o.type, obj: o, label }; }
    }
    return best;
  }

  interact(body) {
    const it = this.interactable(body);
    if (!it) return null;
    const o = it.obj, ev = (e) => this.events.push(e);
    if (it.kind === 'drop') {
      o.held = false; body.carrying = null;
      // drop in front of Kai; snap onto a nearby weight plate
      const fx = Math.sin(body.facing), fz = Math.cos(body.facing);
      o.x = body.pos.x + fx * 0.9; o.z = body.pos.z + fz * 0.9;
      const plate = this.objects.find((q) => q.type === 'plate' && q.mode === 'weight' && dist2(q.x, q.z, o.x, o.z) < 1.8 * 1.8 && !this.objects.some((b) => b !== o && b.type === 'ball' && b.onPlate === q.id));
      if (plate) { o.x = plate.x; o.z = plate.z; o.onPlate = plate.id; }
      o.y = this.surfaceY(o.x, o.z) + (plate ? 0.05 : 0);
      o.col.off = false; o.col.x = o.x; o.col.z = o.z; o.col.y1 = o.y + 0.75; o.col.y0 = o.y - 1;
      ev({ t: 'drop', x: o.x, z: o.z, plate: !!plate });
      return it;
    }
    switch (it.kind) {
      case 'chest':
        if (o.needs && !this.inv.has(o.needs) && !this.flags.has(o.needs)) { ev({ t: 'locked', x: o.x, z: o.z, need: o.needs }); return it; }
        o.open = true; this.flags.add('chest:' + o.id);
        if (o.item) this.inv.add(o.item);
        ev({ t: 'chest', x: o.x, y: o.y, z: o.z, coins: o.coins, big: !!o.big, item: o.item });
        this.coinsBonus = (this.coinsBonus || 0) + (o.coins || 0);
        break;
      case 'ball':
        if (body.carrying) return null;
        o.held = true; o.onPlate = null; body.carrying = o.id; o.col.off = true;
        ev({ t: 'lift', x: o.x, z: o.z });
        break;
      case 'brazier': {
        const want = this.brazierOrder.length;
        if (o.order === want) {
          o.lit = true; this.brazierOrder.push(o.id);
          ev({ t: 'light', x: o.x, z: o.z, n: this.brazierOrder.length });
          if (this.brazierOrder.length === 4) { this.flags.add('braziers'); ev({ t: 'solved', x: o.x, z: o.z, what: 'braziers' }); }
        } else {
          for (const b of this.objects) if (b.type === 'brazier') { if (b.lit) b.flash = 1; b.lit = false; }
          this.brazierOrder = [];
          ev({ t: 'fizzle', x: o.x, z: o.z });
        }
        break;
      }
      case 'door':
        if (o.needs.every((k) => this.inv.has(k))) { o.open = true; this.flags.add('door'); ev({ t: 'unlock', x: o.x, z: o.z }); }
        else ev({ t: 'locked', x: o.x, z: o.z });
        break;
      case 'xmark':
        this.digging = 1.4; body.digging = true; ev({ t: 'dig', x: o.x, z: o.z });
        break;
      default: break;
    }
    return it;
  }

  // ---------- per-frame update ----------
  update(dt, body) {
    if (this.won || this.lost) return;
    this.time += dt;
    this.hurtCD = Math.max(0, this.hurtCD - dt);
    const p = body.pos, ev = (e) => this.events.push(e);

    // doubloons
    for (const c of this.coins) {
      if (c.taken) continue;
      if (dist2(c.x, c.z, p.x, p.z) < 0.95 * 0.95 && Math.abs(c.y - (p.y + 0.8)) < 1.3) { c.taken = true; this.coinsTaken++; ev({ t: 'coin', x: c.x, y: c.y, z: c.z, n: this.coinsTaken }); }
    }

    for (const o of this.objects) {
      switch (o.type) {
        case 'key':
          if (!o.taken && (!o.needs || this.flags.has(o.needs)) && dist2(o.x, o.z, p.x, p.z) < 1.35 * 1.35 && Math.abs(o.y - (p.y + 0.8)) < 1.5) {
            o.taken = true; this.inv.add(o.id); ev({ t: 'key', id: o.id, x: o.x, y: o.y, z: o.z });
          }
          break;
        case 'plate': {
          let on = false;
          if (o.mode === 'timed') on = body.grounded && dist2(o.x, o.z, p.x, p.z) < 0.95 * 0.95;
          else on = this.objects.some((b) => b.type === 'ball' && b.onPlate === o.id);
          if (o.mode === 'timed') {
            if (on && !this.flags.has('tikis')) { if (!o.down) ev({ t: 'plate', x: o.x, z: o.z, id: o.id }); o.down = true; o.timer = o.hold; }
            else if (o.down && !this.flags.has('tikis')) { o.timer -= dt; if (o.timer <= 0) { o.down = false; ev({ t: 'tikidown', x: o.x, z: o.z }); } }
          } else {
            if (on && !o.down) ev({ t: 'plate', x: o.x, z: o.z, id: o.id });
            o.down = on;
          }
          o.press += ((o.down ? 1 : 0) - o.press) * Math.min(1, dt * 10);
          if (o.col) { o.up += (((o.down || this.flags.has('tikis')) ? 1 : 0) - o.up) * Math.min(1, dt * 5); o.col.y1 = o.tg + 0.27 + o.up * 2.0; }
          break;
        }
        case 'gate':
          if (!o.open && this.flags.has(o.opens)) { o.open = true; o.col.off = true; ev({ t: 'gate', x: o.x, z: o.z }); }
          o.anim = Math.min(1, o.anim + (o.open ? dt * 1.2 : 0));
          break;
        case 'gangplank':
          if (!o.down && this.flags.has(o.opens)) { o.down = true; ev({ t: 'gangplank', x: o.x, z: (o.z0 + o.z1) / 2 }); }
          if (o.down) { o.anim = Math.min(1, o.anim + dt * 0.9); if (o.anim >= 1) { o.col.off = false; o.rails.forEach((r) => { r.off = false; }); } }
          break;
        case 'ball':
          if (o.held) { const fx = Math.sin(body.facing), fz = Math.cos(body.facing); o.x = p.x + fx * 0.25; o.z = p.z + fz * 0.25; o.y = p.y + 1.55; }
          break;
        case 'brazier': o.flash = Math.max(0, o.flash - dt * 1.5); break;
        case 'altar': if (this.flags.has(o.opens)) o.risen = Math.min(1, o.risen + dt * 0.8); break;
        case 'door': if (o.open) { o.anim = Math.min(1, o.anim + dt * 0.7); if (o.anim > 0.5) o.col.off = true; } break;
        case 'zone': if (!this.flags.has('reached:' + o.id) && dist2(o.x, o.z, p.x, p.z) < o.r * o.r) { this.flags.add('reached:' + o.id); ev({ t: 'reached', id: o.id }); } break;
        case 'crab': {
          const L = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
          const prev = { x: o.x, z: o.z };
          o.u += o.dir * o.speed * dt / L;
          if (o.u >= 1) { o.u = 1; o.dir = -1; } if (o.u <= 0) { o.u = 0; o.dir = 1; }
          o.x = o.a[0] + (o.b[0] - o.a[0]) * o.u; o.z = o.a[1] + (o.b[1] - o.a[1]) * o.u;
          o.vx = (o.x - prev.x) / dt; o.vz = (o.z - prev.z) / dt;
          o.y = heightAt(o.x, o.z);
          if (dist2(o.x, o.z, p.x, p.z) < 0.95 * 0.95 && Math.abs(p.y - o.y) < 0.9) this.hurt(body, p.x - o.x, p.z - o.z, 'crab');
          break;
        }
        case 'spikes': {
          const was = o.isUp; o.isUp = this.spikesAt(o.x, o.z) && (((this.time + o.phase) % o.period) < o.up);
          if (o.isUp && !was) ev({ t: 'spikes', x: o.x, z: o.z });
          if (o.isUp && Math.abs(p.x - o.x) < 1.1 && Math.abs(p.z - o.z) < 1.1 && p.y - o.y < 0.5) this.hurt(body, p.x - o.x + 0.01, p.z - o.z, 'spikes');
          break;
        }
        case 'coconuts': {
          for (const b of o.balls) {
            const prev = { x: b.x, z: b.z };
            const q = this.coconutAt(o, b.k, 0);
            b.u = q.u; b.x = q.x; b.z = q.z; b.y = q.y;
            b.vx = (b.x - prev.x) / dt; b.vz = (b.z - prev.z) / dt;
            if (Math.abs(b.vx) > 60 || Math.abs(b.vz) > 60) { b.vx = 0; b.vz = 0; }
            b.spin += dt * 8;
            if (b.u > 0.02 && dist2(b.x, b.z, p.x, p.z) < 0.85 * 0.85 && Math.abs(p.y + 0.5 - b.y) < 1.0) this.hurt(body, p.x - b.x, p.z - b.z, 'coconut');
          }
          break;
        }
        case 'xmark':
          if (this.digging > 0) {
            this.digging -= dt; o.dug = Math.min(1, o.dug + dt / 1.4);
            if (this.digging <= 0) { this.flags.add('dug'); body.digging = false; ev({ t: 'dug', x: o.x, z: o.z }); }
          }
          break;
        case 'chest':
          if (o.big && this.flags.has('dug') && o.risen < 1) { o.risen = Math.min(1, o.risen + dt * 0.6); if (o.risen >= 1) { o.col.off = false; ev({ t: 'risen', x: o.x, z: o.z }); } }
          break;
        default: break;
      }
    }

    // timed plates: all three down at once raises the tikis for good
    if (!this.flags.has('tikis')) {
      const tp = this.objects.filter((o) => o.type === 'plate' && o.mode === 'timed');
      if (tp.length && tp.every((o) => o.down)) { this.flags.add('tikis'); ev({ t: 'solved', what: 'tikis', x: tp[0].x, z: tp[0].z }); }
    }
    if (!this.flags.has('gangplank')) {
      const wp = this.objects.filter((o) => o.type === 'plate' && o.mode === 'weight');
      if (wp.length && wp.every((o) => o.down)) { this.flags.add('gangplank'); ev({ t: 'solved', what: 'gangplank', x: wp[0].x, z: wp[0].z }); }
    }

    // campfire checkpoints
    for (const o of this.objects) {
      if (o.type === 'campfire' && body.grounded && dist2(o.x, o.z, p.x, p.z) < 2.2 * 2.2 && this.checkpoint.src !== o.idx) {
        this.checkpoint = { x: o.x + 0.9, y: heightAt(o.x + 0.9, o.z), z: o.z, facing: body.facing, src: o.idx };
        if (this.time > 1) ev({ t: 'checkpoint', x: o.x, z: o.z });
      }
    }

    // the tide
    if (body.inDeep) {
      this.loseLife('tide');
      if (!this.lost) { ev({ t: 'swept', x: p.x, z: p.z }); this.respawn(body); }
    }

    // quests advance in order
    while (this.questIdx < this.def.quests.length && this.def.quests[this.questIdx].done(this)) {
      this.questIdx++;
      ev({ t: 'quest', idx: this.questIdx });
    }
    if (this.questIdx >= this.def.quests.length && !this.won) { this.won = true; ev({ t: 'win' }); }
    if (!this.won && this.time >= this.def.sunset) { this.lost = 'sunset'; ev({ t: 'lose', why: 'sunset' }); }
  }

  hurt(body, dx, dz, why) {
    if (this.hurtCD > 0 || this.lost) return;
    this.hurtCD = 1.4;
    body.knockBack(dx, dz, 6.5);
    if (body.carrying) { const b = this.objById(body.carrying); if (b) this.interact(body); }
    this.loseLife(why);
    this.events.push({ t: 'hurt', why, x: body.pos.x, z: body.pos.z });
  }
  loseLife(why) {
    this.lives--;
    if (this.lives <= 0 && !this.lost) { this.lives = 0; this.lost = why === 'tide' ? 'tide' : 'hurt'; this.events.push({ t: 'lose', why: this.lost }); }
  }
  respawn(body) {
    if (body.carrying) { const b = this.objById(body.carrying); if (b) { b.held = false; b.x = b.home?.x ?? b.x; b.col.off = false; } body.carrying = null; }
    for (const b of this.objects) if (b.type === 'ball' && !b.held && heightAt(b.x, b.z) < -0.4) { const d = this.def.objects[b.idx]; b.x = d.x; b.z = d.z; b.y = this.surfaceY(b.x, b.z); b.col.x = b.x; b.col.z = b.z; b.col.y1 = b.y + 0.75; b.col.off = false; }
    body.spawnAt(this.checkpoint, this.checkpoint.facing);
  }

  result() {
    const coins = this.coinsTaken;
    return { win: this.won, time: this.time, coins, coinTotal: this.coinTotal, bonus: this.coinsBonus || 0, lives: this.lives, why: this.lost, pearls: this.won ? pearlsFor(this.time, this.def.golden, coins, this.coinTotal) : 0 };
  }
}
export { PHYS };
