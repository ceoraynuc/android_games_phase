// 15 hand-designed levels, written with a small track-builder DSL. Pure data (no Babylon), so the
// Node simulation (scripts/sim.mjs) can play every level with the autopilot.
//
// The builder keeps a cursor on the TOP-CENTRE of the track and a heading. Every piece is a slab
// whose top surface runs exactly from the cursor to the next cursor, so neighbouring tops always
// meet without steps. Each piece also lays path points (1 m apart) that the autopilot, the progress
// bar and the camera use.
import { V, add, mul, sub, len, norm, axes, fwdOf, rightOf, hash } from './math.js';

const THICK = 0.9;

class Builder {
  constructor(opts = {}) {
    this.pos = V(0, 0, 0);
    this.h = 0;
    this.w = opts.w ?? 5;
    this.pieces = []; this.pads = []; this.gems = []; this.checkpoints = []; this.path = []; this.jumps = [];
    this.hazards = []; this.deco = [];
    this.spd = 11.5;
    this.rails = !!opts.rails;
    this._id = 0;
  }

  // ---- low level ----
  _slab(A, B, w, o = {}) {
    const d = sub(B, A); const L = len(d);
    const pitch = Math.asin(d.y / L);
    const ax = axes(this.h, pitch);
    const thick = o.thick ?? THICK;
    const ext = o.ext ?? 0.04;
    const mid = mul(add(A, B), 0.5);
    const c = sub(mid, mul(ax.u, thick / 2));
    const p = { id: this._id++, kind: o.kind || 'track', c, hx: w / 2, hy: thick / 2, hz: L / 2 + ext, yaw: this.h, pitch,
      ice: !!o.ice, crumble: !!o.crumble, motion: o.motion || null, color: o.color, style: o.style || 'track', edge: o.edge !== false };
    this.pieces.push(p);
    return p;
  }

  _points(A, B, o = {}) {
    const d = sub(B, A); const L = len(d);
    const n = Math.max(1, Math.round(L));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.path.push({ ...add(A, mul(d, t)), h: this.h, w: o.w ?? this.w, air: !!o.air, spd: o.spd ?? this.spd, mover: o.mover ?? null, arc: o.arc });
    }
  }

  // straight slab (optionally rising/falling)
  seg(L, o = {}) {
    const w = o.w ?? this.w;
    const A = { ...this.pos };
    const B = add(A, add(mul(fwdOf(this.h), L), V(0, o.rise || 0, 0)));
    const p = this._slab(A, B, w, o);
    this._points(A, B, { w, spd: o.spd, arc: o.arc });
    if ((o.rails ?? this.rails) && !o.noRails) this._rails(A, B, w, p);
    if (o.gems) this._gemRow(A, B, o.gems, o.gx || 0, o.gpat);
    this.pos = B;
    return p;
  }

  _rails(A, B, w, p) {
    const ax = axes(this.h, p.pitch);
    for (const s of [-1, 1]) {
      const off = mul(ax.r, s * (w / 2 - 0.12));
      const c = add(add(mul(add(A, B), 0.5), off), mul(ax.u, 0.28));
      this.pieces.push({ id: this._id++, kind: 'rail', c, hx: 0.12, hy: 0.28, hz: p.hz, yaw: this.h, pitch: p.pitch, motion: null, edge: false });
    }
  }

  _gemRow(A, B, n, gx, pat) {
    const r = rightOf(this.h);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      let x = gx;
      if (pat === 'zig') x = gx + (i % 2 ? 1 : -1) * 1.1;
      if (pat === 'wave') x = gx + Math.sin(i * 0.9) * 1.3;
      const P = add(add(A, mul(sub(B, A), t)), add(mul(r, x), V(0, 0.75, 0)));
      this.gems.push({ ...P });
    }
  }

  flat(L, o = {}) { return this.seg(L, o); }
  ramp(L, rise, o = {}) { return this.seg(L, { ...o, rise, style: o.style || (rise > 0 ? 'rampUp' : 'rampDown') }); }
  bridge(L, w = 1.8, o = {}) { return this.seg(L, { ...o, w, spd: o.spd ?? 9.5, style: 'bridge' }); }
  ice(L, o = {}) { return this.seg(L, { ...o, ice: true, style: 'ice', spd: o.spd ?? 9 }); }

  // arc turn made of short chords (positive deg = turn right)
  arc(deg, radius, o = {}) {
    const w = o.w ?? this.w;
    const total = (deg * Math.PI) / 180;
    const n = Math.max(2, Math.ceil(Math.abs(deg) / 10));
    const dth = total / n;
    const chord = 2 * radius * Math.sin(Math.abs(dth) / 2);
    const ext = (w / 2) * Math.tan(Math.abs(dth) / 2) + 0.06;
    const riseEach = (o.rise || 0) / n;
    for (let i = 0; i < n; i++) {
      this.h += dth / 2;
      this.seg(chord, { ...o, w, ext, rise: riseEach, gems: 0, arc: true, spd: o.spd ?? Math.min(this.spd, 6 + radius * 0.35), style: o.style });
      this.h += dth / 2;
    }
    if (o.gems) {
      // gems follow the arc: place on the last n path points evenly
      const pts = this.path.slice(-n * Math.max(1, Math.round(chord)));
      for (let i = 0; i < o.gems; i++) {
        const q = pts[Math.floor(((i + 0.5) / o.gems) * pts.length)];
        this.gems.push({ x: q.x, y: q.y + 0.75, z: q.z });
      }
    }
  }

  // gap: cursor jumps forward (and optionally down/up); autopilot jumps at its start
  gap(L, o = {}) {
    const A = { ...this.pos };
    const B = add(A, add(mul(fwdOf(this.h), L), V(0, o.drop || 0, 0)));
    this.jumps.push({ ...A, h: this.h, idx: this.path.length, len: L, noJump: !!o.noJump });
    this._points(A, B, { air: true, spd: o.spd });
    if (o.gems) {
      for (let i = 0; i < o.gems; i++) {
        const t = (i + 1) / (o.gems + 1);
        const P = add(A, mul(sub(B, A), t));
        P.y += 0.75 + Math.sin(t * Math.PI) * (o.arcH ?? 1.4);
        this.gems.push(P);
      }
    }
    this.pos = B;
  }

  boost(L = 6, o = {}) {
    const p = this.seg(L, { ...o, style: 'track' });
    const f = fwdOf(this.h);
    const c = add(sub(this.pos, mul(f, L / 2)), V(0, 0.02, 0));
    this.pads.push({ type: 'boost', x: c.x, y: c.y, z: c.z, h: this.h, hx: Math.min(1.6, (o.w ?? this.w) / 2 - 0.2), hz: Math.min(2.2, L / 2 - 0.2), power: o.power ?? 24 });
    return p;
  }

  jumpPad(L = 5, o = {}) {
    const p = this.seg(L, o);
    const f = fwdOf(this.h);
    const c = add(sub(this.pos, mul(f, L * 0.45)), V(0, 0.02, 0));
    this.pads.push({ type: 'jump', x: c.x, y: c.y, z: c.z, h: this.h, hx: 1.3, hz: 1.3, power: o.power ?? 17 });
    // the autopilot rolls straight over it
    return p;
  }

  // a windmill bar spinning from a pole just off the track edge; it sweeps across the track
  sweeper(L, o = {}) {
    const w = o.w ?? this.w;
    const p = this.seg(L, { ...o, w });
    const f = fwdOf(this.h), r = rightOf(this.h);
    const side = o.side ?? 1;
    const mid = sub(this.pos, mul(f, L / 2));
    const pv = add(mid, mul(r, side * (w / 2 + 0.55)));
    const arm = w + 0.5;
    const speed = o.speed ?? 1.6;
    const phase = o.phase ?? 0;
    const idx = this.path.length - Math.round(L / 2);
    // one arm hinged at the pole: it sweeps across the track for half a turn, then over the void
    const bar = { id: this._id++, kind: 'sweeper', c: V(pv.x, pv.y + 0.62, pv.z), hx: arm / 2, hy: 0.2, hz: 0.24, yaw: phase, pitch: 0,
      motion: { type: 'spin', w: speed, phase, arm: arm / 2 }, edge: false, hazard: true, pivot: V(pv.x, pv.y + 0.62, pv.z) };
    this.pieces.push(bar);
    // pole + pedestal beside the track
    this.pieces.push({ id: this._id++, kind: 'post', c: V(pv.x, pv.y - 0.2, pv.z), hx: 0.45, hy: 1.1, hz: 0.45, yaw: this.h, pitch: 0, motion: null, edge: false });
    this.hazards.push({ type: 'sweeper', pieceId: bar.id, idx, zone: Math.ceil(arm) });
    return p;
  }

  // sliding blocks crossing the track
  slider(L, o = {}) {
    const w = o.w ?? this.w;
    const p = this.seg(L, { ...o, w });
    const f = fwdOf(this.h), r = rightOf(this.h);
    const n = o.count ?? 1;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n;
      const c = add(sub(this.pos, mul(f, L * (1 - t))), V(0, 0.6, 0));
      const amp = o.amp ?? (w / 2 + 0.8);
      const blk = { id: this._id++, kind: 'slider', c, hx: 0.65, hy: 0.6, hz: 0.65, yaw: this.h, pitch: 0,
        motion: { type: 'osc', axis: r, amp, w: o.speed ?? 1.8, phase: (o.phase ?? 0) + i * 1.7 }, edge: false, hazard: true };
      this.pieces.push(blk);
      this.hazards.push({ type: 'slider', pieceId: blk.id, idx: this.path.length - Math.round(L * (1 - t)) });
    }
    return p;
  }

  // moving platform hops: gap, platform, gap, ... (platforms drift sideways or along the track)
  movers(n, o = {}) {
    const gapL = o.gap ?? 2.4, pl = o.len ?? 4, w = o.w ?? 3.4;
    for (let i = 0; i < n; i++) {
      this.gap(gapL, { gems: o.gems ? 1 : 0, arcH: 0.6 });
      const axis = o.along ? fwdOf(this.h) : rightOf(this.h);
      const motion = { type: 'osc', axis, amp: o.amp ?? 1.6, w: o.speed ?? 1.4, phase: (o.phase ?? 0) + i * 2.1 };
      const startIdx = this.path.length;
      const p = this.seg(pl, { w, motion, style: 'mover', spd: 8.5 });
      for (let k = startIdx; k < this.path.length; k++) this.path[k].mover = p.id;
    }
    this.gap(gapL);
  }

  // crumbling tiles: short tiles that drop a moment after the ball touches them
  crumble(n, o = {}) {
    const tl = o.len ?? 3;
    for (let i = 0; i < n; i++) this.seg(tl, { ...o, crumble: true, style: 'crumble', ext: -0.06, gems: o.gems && i % 2 === 0 ? 1 : 0, spd: o.spd ?? 11 });
  }

  checkpoint() {
    const r = { ...this.pos, h: this.h, idx: this.path.length, w: this.w };
    this.checkpoints.push(r);
    return r;
  }

  finish() {
    this.seg(16, { w: Math.max(this.w, 6), style: 'finish', noRails: true });
    const f = fwdOf(this.h);
    const P = sub(this.pos, mul(f, 12));
    this.finishGate = { ...P, h: this.h, idx: this.path.length - 12, w: Math.max(this.w, 6) };
  }

  build(meta) {
    const ys = this.pieces.map((p) => p.c.y);
    const killY = Math.min(...ys) - 14;
    return { ...meta, pieces: this.pieces, pads: this.pads, gems: this.gems, checkpoints: this.checkpoints, path: this.path, jumps: this.jumps,
      hazards: this.hazards, finish: this.finishGate, killY, spawn: { x: 0, y: 0.55, z: 1.2, h: 0 } };
  }
}

// ---------------------------------------------------------------------------------------------
// Sky moods: one per group of three levels (world.js turns these into sky, fog and neon colours).
// v2 "Night Trials": five night districts of the megacity (3 tracks each).
// top/mid/low = sky gradient to the horizon glow, fog = haze, sun/sun2 = city light pollution,
// cloud = underlit low clouds, ground = city floor, edge/edge2 = left/right track lights.
export const MOODS = [
  { name: 'Harbour Loop', top: '#07090f', mid: '#0e1422', low: '#3a2c2a', sun: '#ffaa33', sun2: '#29e1ff', fog: '#141a26', cloud: '#3a3438', edge: '#29e1ff', edge2: '#ff2e4c', hemi: '#8fa6c8', ground: '#0b0e15', win: '#ffc27a', stars: 0.1, band: 0.5 },
  { name: 'Neon Market', top: '#07090f', mid: '#140f1c', low: '#4a1f2a', sun: '#ff2e4c', sun2: '#29e1ff', fog: '#1a1420', cloud: '#40262e', edge: '#29e1ff', edge2: '#ff2e4c', hemi: '#a896b8', ground: '#0d0b12', win: '#ff8a7a', stars: 0.05, band: 0.65 },
  { name: 'Overpass 9', top: '#06080d', mid: '#0c1320', low: '#1f3340', sun: '#29e1ff', sun2: '#ffaa33', fog: '#101a24', cloud: '#22303c', edge: '#29e1ff', edge2: '#ffaa33', hemi: '#88b4d0', ground: '#091017', win: '#9fe9ff', stars: 0.15, band: 0.45 },
  { name: 'Arcology', top: '#07090f', mid: '#101420', low: '#40301c', sun: '#ffaa33', sun2: '#ff2e4c', fog: '#181a20', cloud: '#3c3326', edge: '#ffaa33', edge2: '#ff2e4c', hemi: '#b8a890', ground: '#0e0d0c', win: '#ffd08a', stars: 0.05, band: 0.55 },
  { name: 'Spire Summit', top: '#05060b', mid: '#0b1020', low: '#2a2040', sun: '#29e1ff', sun2: '#ff2e4c', fog: '#0f1220', cloud: '#2a2638', edge: '#29e1ff', edge2: '#ff2e4c', hemi: '#9aa8d8', ground: '#08090f', win: '#c9e8ff', stars: 0.3, band: 0.7 },
];

// time limit, par (3-star time) are tuned from the autopilot simulation (scripts/sim.mjs)
export const LEVEL_DEFS = [];
const def = (name, idea, fn, opts = {}) => LEVEL_DEFS.push({ name, idea, fn, opts });

// 1 — First Roll: wide, friendly, a boost in the first seconds and a big ramp jump.
def('First Roll', 'Roll and boost', (b) => {
  b.flat(12, { gems: 4 });
  b.boost(6);
  b.flat(12, { gems: 4, gpat: 'zig' });
  b.ramp(6, 1.6);
  b.gap(5, { gems: 3, drop: -1.6, arcH: 1.6 });
  b.flat(10, { gems: 3 });
  b.arc(60, 12, { gems: 4 });
  b.flat(10, { gems: 3, gpat: 'wave' });
  b.checkpoint();
  b.flat(6);
  b.gap(3, { gems: 2, arcH: 1.2 });
  b.flat(8, { gems: 2 });
  b.arc(-75, 12, { gems: 4 });
  b.ramp(10, -2.5, { gems: 3 });
  b.flat(6);
  b.boost(6);
  b.flat(8, { gems: 3 });
  b.ramp(5, 1.4);
  b.gap(6, { gems: 3, drop: -1.4, arcH: 1.8 });
  b.flat(8);
  b.arc(45, 14, { gems: 3 });
  b.flat(10, { gems: 4, gpat: 'zig' });
  b.finish();
}, { w: 5.2, rails: true });

// 2 — Hop Skip: real jumps, gaps grow, a drop and a turn.
def('Hop Skip', 'Jump gaps', (b) => {
  b.flat(12, { gems: 3 });
  b.gap(3, { gems: 2 });
  b.flat(7, { gems: 2 });
  b.gap(3.5, { gems: 2 });
  b.flat(6);
  b.ramp(8, -2.5, { gems: 3 });
  b.flat(6);
  b.gap(4, { gems: 2 });
  b.flat(6, { gems: 2 });
  b.checkpoint();
  b.arc(75, 11, { gems: 4, rails: true });
  b.flat(6);
  b.gap(4.5, { gems: 3 });
  b.flat(5);
  b.gap(4.5, { gems: 3 });
  b.flat(5);
  b.gap(5, { gems: 3 });
  b.flat(8, { gems: 3, gpat: 'zig' });
  b.checkpoint();
  b.arc(-60, 12, { rails: true, gems: 3 });
  b.ramp(8, 2);
  b.flat(4);
  b.gap(5, { gems: 3, drop: -1 });
  b.flat(4);
  b.gap(5.5, { gems: 3, drop: -1 });
  b.flat(8, { gems: 3 });
  b.finish();
}, { w: 4.6 });

// 3 — Sky Ramps: kickers launch you over gaps, climb to higher tiers.
def('Skyway Ramps', 'Ramps and air', (b) => {
  b.flat(10, { gems: 3 });
  b.ramp(6, 1.8);
  b.gap(6, { gems: 3, arcH: 2 });
  b.flat(8);
  b.ramp(10, 3, { gems: 3 });
  b.flat(6);
  b.checkpoint();
  b.flat(4);
  b.boost(5);
  b.ramp(6, 2);
  b.gap(9, { gems: 4, drop: -3, arcH: 2.4 });
  b.flat(8, { gems: 2 });
  b.arc(90, 10, { gems: 5, rails: true });
  b.ramp(8, -2, { gems: 2 });
  b.flat(4);
  b.ramp(5, 1.4);
  b.gap(5, { gems: 3, drop: -1.4 });
  b.flat(6);
  b.checkpoint();
  b.ramp(12, 4, { gems: 3, w: 4 });
  b.flat(4);
  b.boost(6);
  b.ramp(5, 1.5);
  b.gap(12, { gems: 5, drop: -5, arcH: 3 });
  b.flat(8, { gems: 3 });
  b.arc(-60, 12, { gems: 3 });
  b.flat(6);
  b.finish();
}, { w: 4.6 });

// 4 — Tightrope: narrow bridges, getting thinner, gentle bends.
def('Tightrope', 'Narrow bridges', (b) => {
  b.flat(10, { gems: 3 });
  b.bridge(14, 2.4, { gems: 4 });
  b.flat(6);
  b.bridge(12, 2.0, { gems: 4 });
  b.arc(40, 14, { w: 2.0, gems: 3, style: 'bridge', spd: 9 });
  b.flat(6, { w: 4.4 });
  b.checkpoint();
  b.bridge(10, 1.8, { gems: 3 });
  b.gap(2.5, { gems: 1 });
  b.bridge(10, 1.8, { gems: 3 });
  b.arc(-50, 14, { w: 1.9, gems: 3, style: 'bridge', spd: 8.5 });
  b.flat(5, { w: 4.4 });
  b.checkpoint();
  b.bridge(12, 1.6, { gems: 4, spd: 9 });
  b.ramp(6, -1.5, { w: 1.8, style: 'bridge', spd: 9 });
  b.bridge(10, 1.6, { gems: 3, spd: 9 });
  b.flat(4, { w: 4.4 });
  b.arc(60, 10, { w: 2.2, style: 'bridge', gems: 3, spd: 8 });
  b.bridge(8, 1.5, { gems: 2, spd: 8.5 });
  b.flat(4, { w: 4.4 });
  b.finish();
}, { w: 4.4 });

// 5 — Boost Lane: boost pads give the speed for long gaps.
def('Boost Lane', 'Speed boosters', (b) => {
  b.flat(10, { gems: 3 });
  b.boost(6);
  b.flat(4);
  b.ramp(5, 1.2);
  b.gap(10, { gems: 4, arcH: 2.2 });
  b.flat(10, { gems: 3 });
  b.arc(70, 12, { gems: 4 });
  b.checkpoint();
  b.flat(6);
  b.boost(6);
  b.bridge(12, 2.2, { gems: 3, spd: 13 });
  b.ramp(4, 1);
  b.gap(9, { gems: 4, drop: -2 });
  b.flat(8);
  b.arc(-60, 11, { gems: 3 });
  b.checkpoint();
  b.boost(6);
  b.flat(6);
  b.ramp(5, 1.4);
  b.gap(12, { gems: 5, drop: -2.5, arcH: 2.6 });
  b.flat(6);
  b.boost(5);
  b.boost(5);
  b.ramp(8, 3, { gems: 2 });
  b.gap(13, { gems: 5, drop: -4, arcH: 3 });
  b.flat(8, { gems: 3 });
  b.finish();
}, { w: 4.6 });

// 6 — Sweepers: hinged arms swing across the track — wait for the gap or jump them.
def('Sweepers', 'Swinging arms', (b) => {
  b.flat(10, { gems: 3 });
  b.sweeper(9, { speed: 1.3, w: 6 });
  b.flat(10, { gems: 3 });
  b.sweeper(9, { speed: 1.6, w: 6, phase: 1, side: -1 });
  b.flat(6);
  b.checkpoint();
  b.arc(60, 12, { gems: 3 });
  b.flat(4);
  b.gap(3.5, { gems: 2 });
  b.flat(8);
  b.sweeper(9, { speed: 1.8, w: 6, phase: 2 });
  b.flat(10, { gems: 3 });
  b.sweeper(9, { speed: -1.7, w: 6, phase: 0.5, side: -1 });
  b.flat(6);
  b.checkpoint();
  b.arc(-70, 11, { gems: 3 });
  b.flat(8);
  b.sweeper(9, { speed: 2.1, w: 5.5, phase: 1.2 });
  b.flat(4, { gems: 2 });
  b.gap(3.5, { gems: 2 });
  b.flat(8, { gems: 2 });
  b.finish();
}, { w: 5 });

// 7 — Drifters: moving platforms over the void.
def('Drifters', 'Mag-lev sleds', (b) => {
  b.flat(12, { gems: 3 });
  b.movers(3, { amp: 1.2, speed: 1.2, gems: true });
  b.flat(8, { gems: 2 });
  b.checkpoint();
  b.arc(-60, 11, { gems: 3 });
  b.flat(4);
  b.movers(3, { amp: 1.6, speed: 1.5, gems: true, w: 3.2 });
  b.flat(6);
  b.checkpoint();
  b.movers(2, { along: true, amp: 0.9, speed: 1.6, gap: 2.6 });
  b.flat(6, { gems: 3 });
  b.arc(70, 11, { gems: 3 });
  b.movers(4, { amp: 1.8, speed: 1.7, gems: true, w: 3 });
  b.flat(8, { gems: 3 });
  b.finish();
}, { w: 4.6 });

// 8 — Bounce Pads: jump pads up to higher tracks.
def('Launch Deck', 'Launch pads', (b) => {
  b.flat(10, { gems: 3 });
  b.jumpPad(5);
  b.gap(7, { drop: 4, gems: 3, arcH: 1.2, noJump: true });
  b.flat(8, { gems: 2 });
  b.arc(50, 12, { gems: 3 });
  b.jumpPad(5);
  b.gap(7, { drop: 4, gems: 3, arcH: 1.2, noJump: true });
  b.flat(6);
  b.checkpoint();
  b.bridge(10, 2.2, { gems: 3 });
  b.ramp(10, -4, { gems: 3 });
  b.jumpPad(5);
  b.gap(8, { drop: 3, gems: 3, arcH: 1.4, noJump: true });
  b.flat(9, { gems: 2 });
  b.sweeper(9, { speed: 1.4, w: 5.5 });
  b.flat(6);
  b.checkpoint();
  b.arc(-60, 11, { gems: 3 });
  b.jumpPad(5);
  b.gap(7, { drop: 4, gems: 3, noJump: true });
  b.bridge(8, 2.2, { gems: 2 });
  b.jumpPad(5);
  b.gap(7, { drop: 4, gems: 3, noJump: true });
  b.flat(6);
  b.finish();
}, { w: 4.6 });

// 9 — Zigzag: tight S-bends on narrow track, a sweeper in the middle.
def('Zigzag', 'Tight bends', (b) => {
  b.flat(10, { gems: 3 });
  b.arc(70, 8, { w: 3.2, gems: 3 });
  b.arc(-140, 8, { w: 3.2, gems: 5 });
  b.arc(70, 8, { w: 3.2, gems: 3 });
  b.flat(6);
  b.checkpoint();
  b.flat(4);
  b.sweeper(9, { speed: 1.6, w: 5.5 });
  b.bridge(8, 2.2);
  b.arc(-80, 9, { w: 2.4, style: 'bridge', gems: 3 });
  b.arc(80, 9, { w: 2.4, style: 'bridge', gems: 3 });
  b.gap(3.5, { gems: 2 });
  b.arc(-60, 9, { w: 3, gems: 3 });
  b.flat(6);
  b.checkpoint();
  b.ramp(8, 2, { w: 3 });
  b.arc(90, 7, { w: 3, gems: 4 });
  b.arc(-90, 7, { w: 3, gems: 4 });
  b.gap(4, { gems: 2, drop: -1 });
  b.arc(45, 10, { w: 2.6, style: 'bridge', gems: 3 });
  b.flat(6);
  b.finish();
}, { w: 4.4 });

// 10 — Sliders: blocks slide across bridges.
def('Crushers', 'Sliding crushers', (b) => {
  b.flat(10, { gems: 3 });
  b.slider(12, { count: 2, w: 4.6, speed: 1.6 });
  b.flat(4, { gems: 2 });
  b.bridge(8, 2.6);
  b.slider(10, { count: 2, w: 3.4, speed: 2 });
  b.checkpoint();
  b.arc(60, 12, { gems: 3 });
  b.boost(6);
  b.ramp(4, 1);
  b.gap(9, { gems: 3, drop: -1 });
  b.flat(9, { gems: 2 });
  b.slider(14, { count: 3, w: 4.6, speed: 2.2 });
  b.flat(9, { gems: 2 });
  b.sweeper(9, { speed: 1.7, w: 5.5 });
  b.flat(6);
  b.checkpoint();
  b.arc(-70, 11, { gems: 3 });
  b.slider(12, { count: 2, w: 3, speed: 2.4, style: 'bridge' });
  b.flat(4);
  b.gap(4, { gems: 2 });
  b.flat(7, { gems: 2 });
  b.slider(12, { count: 3, w: 4.4, speed: 2.6 });
  b.flat(6);
  b.finish();
}, { w: 4.6 });

// 11 — Frostbite: slippery ice — momentum is everything.
def('Coolant Run', 'Slippery glass lanes', (b) => {
  b.flat(10, { gems: 3 });
  b.ice(14, { gems: 4 });
  b.flat(4);
  b.ice(10, { rails: true });
  b.arc(60, 12, { ice: true, style: 'ice', gems: 3, rails: true });
  b.flat(6);
  b.checkpoint();
  b.ice(10, { w: 3.2, gems: 3 });
  b.gap(3, { gems: 2 });
  b.ice(8, { w: 3 });
  b.arc(-70, 11, { ice: true, style: 'ice', gems: 3, w: 3.6, rails: true });
  b.flat(8);
  b.sweeper(9, { speed: 1.5, w: 5.5 });
  b.ice(10, { gems: 3 });
  b.flat(4);
  b.checkpoint();
  b.ice(12, { w: 2.8, gems: 3, spd: 8 });
  b.ramp(6, -2, { ice: true, style: 'ice', w: 3 });
  b.arc(80, 11, { ice: true, style: 'ice', gems: 4, rails: true });
  b.gap(3.5, { gems: 2 });
  b.ice(10, { w: 2.6, gems: 3, spd: 8 });
  b.flat(4);
  b.finish();
}, { w: 4.6 });

// 12 — Crumble Road: tiles fall away soon after you touch them.
def('Crumble Road', 'Cracked panels', (b) => {
  b.flat(10, { gems: 3 });
  b.crumble(6, { gems: true });
  b.flat(6);
  b.gap(3, { gems: 2 });
  b.crumble(6, { w: 3.4, gems: true });
  b.flat(6);
  b.checkpoint();
  b.arc(70, 11, { gems: 3 });
  b.crumble(5, { w: 3, gems: true });
  b.gap(3.5, { gems: 2 });
  b.crumble(5, { w: 2.6, gems: true });
  b.boost(6);
  b.ramp(4, 1);
  b.gap(9, { drop: -1, gems: 3 });
  b.flat(6);
  b.checkpoint();
  b.arc(-80, 10, { gems: 3 });
  b.crumble(8, { w: 3, gems: true, len: 2.5 });
  b.gap(4, { gems: 2 });
  b.crumble(6, { w: 2.4, gems: true, len: 2.5 });
  b.flat(4);
  b.finish();
}, { w: 4.6 });

// 13 — Chaos Garden: movers, sliders, arms and crumbles together.
def('Interchange', 'A bit of everything', (b) => {
  b.flat(10, { gems: 3 });
  b.sweeper(9, { speed: 1.5, w: 6 });
  b.flat(4);
  b.movers(2, { amp: 1.4, speed: 1.6, gems: true });
  b.flat(6);
  b.checkpoint();
  b.arc(-70, 11, { gems: 3 });
  b.slider(12, { count: 2, w: 4.4, speed: 2.2 });
  b.crumble(4, { w: 3.4 });
  b.flat(4);
  b.jumpPad(5);
  b.gap(7, { drop: 3, gems: 3, noJump: true });
  b.flat(9, { gems: 2 });
  b.sweeper(9, { speed: -1.9, w: 5.5 });
  b.flat(6);
  b.checkpoint();
  b.ice(8, { gems: 2 });
  b.movers(3, { amp: 1.7, speed: 1.8, w: 3, gems: true });
  b.arc(70, 10, { gems: 3 });
  b.slider(12, { count: 3, w: 4.2, speed: 2.5 });
  b.flat(6);
  b.finish();
}, { w: 4.6 });

// 14 — Gauntlet: narrow, fast, every trick.
def('Gauntlet', 'Everything, faster', (b) => {
  b.flat(8, { gems: 2 });
  b.boost(6);
  b.bridge(14, 2.0, { gems: 4, spd: 12 });
  b.ramp(4, 1);
  b.gap(9, { gems: 3, drop: -1 });
  b.flat(4, { w: 3.6 });
  b.arc(80, 9, { w: 2.8, gems: 3 });
  b.checkpoint();
  b.slider(12, { count: 2, w: 3.6, speed: 2.4 });
  b.movers(2, { amp: 1.7, speed: 1.7, w: 3, gems: true });
  b.ice(8, { w: 3, gems: 2 });
  b.flat(9);
  b.checkpoint();
  b.sweeper(9, { speed: 2, w: 5 });
  b.crumble(5, { w: 2.6, gems: true });
  b.arc(-80, 9, { w: 2.6, style: 'bridge', gems: 3 });
  b.flat(6);
  b.checkpoint();
  b.jumpPad(5, { w: 3.4 });
  b.gap(7, { drop: 4, gems: 3, noJump: true });
  b.bridge(10, 1.6, { gems: 3 });
  b.slider(12, { count: 2, w: 3, speed: 2.8 });
  b.gap(4.5, { gems: 2 });
  b.crumble(4, { w: 2.4 });
  b.flat(6);
  b.finish();
}, { w: 4.2 });

// 15 — Neon Finale: the long one — a victory lap through every idea.
def('Spire Finale', 'The final climb', (b) => {
  b.flat(10, { gems: 3 });
  b.boost(6);
  b.ramp(5, 1.6);
  b.gap(11, { gems: 4, drop: -1.6, arcH: 2.4 });
  b.flat(6);
  b.arc(90, 10, { gems: 4 });
  b.flat(9, { gems: 2 });
  b.sweeper(9, { speed: 1.8, w: 6 });
  b.checkpoint();
  b.jumpPad(5);
  b.gap(7, { drop: 4, gems: 3, noJump: true });
  b.bridge(12, 1.8, { gems: 4 });
  b.movers(3, { amp: 1.8, speed: 1.8, w: 3, gems: true });
  b.flat(4);
  b.checkpoint();
  b.slider(12, { count: 3, w: 4.4, speed: 2.4 });
  b.ice(10, { w: 3.6, gems: 3 });
  b.arc(-90, 10, { ice: true, style: 'ice', rails: true, gems: 4 });
  b.crumble(5, { w: 3, gems: true });
  b.flat(4);
  b.checkpoint();
  b.arc(70, 8, { w: 3, gems: 3 });
  b.arc(-70, 8, { w: 3, gems: 3 });
  b.flat(8);
  b.sweeper(9, { speed: -2.2, w: 5.5, side: -1 });
  b.boost(6);
  b.ramp(5, 1.6);
  b.gap(12, { gems: 5, drop: -2, arcH: 2.6 });
  b.flat(8);
  b.finish();
}, { w: 4.4 });

export const LEVEL_COUNT = LEVEL_DEFS.length;

// Measured with scripts/sim.mjs (autopilot time) → par = 3-star time, limit = time limit.
// The time limit gets tighter level by level (limit/auto from 2.3× down to 1.45×).
export const TIMING = {
  1: { par: 19, limit: 44 }, // autopilot 13.5 s
  2: { par: 21, limit: 46 }, // autopilot 14.9 s
  3: { par: 22, limit: 46 }, // autopilot 15.4 s
  4: { par: 25, limit: 51 }, // autopilot 17.9 s
  5: { par: 16, limit: 36 }, // autopilot 11.7 s
  6: { par: 23, limit: 46 }, // autopilot 16.9 s
  7: { par: 24, limit: 47 }, // autopilot 17.9 s
  8: { par: 22, limit: 42 }, // autopilot 16.2 s
  9: { par: 25, limit: 47 }, // autopilot 18.9 s
  10: { par: 25, limit: 44 }, // autopilot 18.4 s
  11: { par: 28, limit: 48 }, // autopilot 21.0 s
  12: { par: 23, limit: 40 }, // autopilot 17.2 s
  13: { par: 30, limit: 48 }, // autopilot 22.8 s
  14: { par: 25, limit: 41 }, // autopilot 19.5 s
  15: { par: 30, limit: 46 }, // autopilot 23.3 s
};

export function buildLevel(n) {
  const d = LEVEL_DEFS[n - 1];
  const b = new Builder(d.opts);
  b.w = d.opts.w ?? 5;
  d.fn(b);
  const L = b.build({ num: n, name: d.name, idea: d.idea, mood: Math.floor((n - 1) / 3) % MOODS.length });
  const t = TIMING[n] || {};
  L.par = t.par || 30;
  L.limit = t.limit || 90;
  return L;
}

// 1 star: finish · 2 stars: under par time · 3 stars: under par AND 80% of the gems
export function starsFor(L, time, gems) {
  let s = 1;
  if (time <= L.par) s++;
  if (time <= L.par && gems >= Math.ceil(L.gems.length * 0.8)) s++;
  return s;
}
