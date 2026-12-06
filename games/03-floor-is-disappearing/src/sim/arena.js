// The show floor: square or hexagon tiles on one or two floors. Pure logic (no Babylon), shared by
// the game and the Node simulation. A tile is solid -> warn (shivering, still standable) -> gone.

export const FLOOR_GAP = 7;       // vertical distance between the top floor and the lower floor
export const SQ_SPACING = 2.1;    // square tile pitch (tile is 1.92 wide)
export const SQ_HALF = 0.96;
export const HEX_CELL = 1.24;     // hex centre-to-corner of the cell (pitch)
export const HEX_R = 1.16;        // visual tile radius (centre-to-corner)
export const TILE_THICK = 0.55;
const SQRT3 = Math.sqrt(3);
const MARGIN = 0.14;              // forgiveness: you can stand slightly over a tile's edge

export class Arena {
  // cfg: { shape: 'square'|'hex', size, floors: 1|2, bounce: 0..1 }, rng: () => [0,1)
  constructor(cfg, rng) {
    this.shape = cfg.shape;
    this.size = cfg.size;
    this.floorCount = cfg.floors || 1;
    this.floorY = [0, -FLOOR_GAP].slice(0, this.floorCount);
    this.tiles = [];
    this.map = new Map();
    for (let f = 0; f < this.floorCount; f++) {
      if (this.shape === 'square') {
        const n = this.size, h = (n - 1) / 2;
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
          const a = i - h, b = j - h;
          this._add(f, a, b, a * SQ_SPACING, b * SQ_SPACING, Math.max(Math.abs(a), Math.abs(b)));
        }
      } else {
        const R = this.size;
        for (let q = -R; q <= R; q++) for (let r = Math.max(-R, -q - R); r <= Math.min(R, -q + R); r++) {
          const x = 1.5 * HEX_CELL * q, z = SQRT3 * HEX_CELL * (r + q / 2);
          this._add(f, q, r, x, z, (Math.abs(q) + Math.abs(r) + Math.abs(q + r)) / 2);
        }
      }
    }
    this.maxRing = Math.max(...this.tiles.map((t) => t.ring));
    // bouncy tiles (never in the middle ring, never on the lower floor's edge)
    if (cfg.bounce) for (const t of this.tiles) if (t.ring >= 1 && t.ring < this.maxRing && rng() < cfg.bounce) t.kind = 'bounce';
    for (const t of this.tiles) { t.nb = this._neighbours(t); t.wn = this.shape === 'square' ? t.nb.filter((n) => n.a === t.a || n.b === t.b) : t.nb; }
  }

  _add(f, a, b, x, z, ring) {
    const t = { i: this.tiles.length, f, a, b, x, z, y: this.floorY[f], ring, state: 'solid', kind: 'normal', warnT: 0, warnDur: 0, press: 0, cause: null, goneT: 0, nb: null };
    this.tiles.push(t);
    this.map.set(`${f}:${a}:${b}`, t);
  }

  _neighbours(t) {
    const d = this.shape === 'square' ? [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] : [[1, 0], [-1, 0], [0, 1], [0, -1], [1, -1], [-1, 1]];
    return d.map(([da, db]) => this.map.get(`${t.f}:${t.a + da}:${t.b + db}`)).filter(Boolean);
  }

  // tiles reachable with a running jump from t (not neighbours): [{ to, gap }]
  jumps(t) {
    if (!t.jn) {
      t.jn = [];
      for (const o of this.tiles) {
        if (o.f !== t.f || o === t || t.nb.includes(o)) continue;
        const d = Math.hypot(o.x - t.x, o.z - t.z);
        if (d > 5.4) continue;
        // gap = part of the centre line covered by neither tile
        let gap = 0; const n = 40;
        for (let k = 0; k <= n; k++) {
          const u = k / n, x = t.x + (o.x - t.x) * u, z = t.z + (o.z - t.z) * u;
          if (!this.inside(t, x, z, 0) && !this.inside(o, x, z, 0)) gap += d / n;
        }
        if (gap <= 3.2) t.jn.push({ to: o, gap });
      }
    }
    return t.jn;
  }

  // Tile cell that contains (x, z) on floor f (whatever its state), or null outside the grid.
  cellAt(f, x, z) {
    if (this.shape === 'square') {
      const h = (this.size - 1) / 2;
      const a = Math.round(x / SQ_SPACING + h) - h, b = Math.round(z / SQ_SPACING + h) - h;
      if (Math.abs(a) > h + 0.01 || Math.abs(b) > h + 0.01) return null;
      return this.map.get(`${f}:${a}:${b}`) || null;
    }
    const q = (2 / 3 * x) / HEX_CELL;
    const r = (-1 / 3 * x + SQRT3 / 3 * z) / HEX_CELL;
    let rq = Math.round(q), rr = Math.round(r); const rs = Math.round(-q - r);
    const dq = Math.abs(rq - q), dr = Math.abs(rr - r), ds = Math.abs(rs - (-q - r));
    if (dq > dr && dq > ds) rq = -rr - rs; else if (dr > ds) rr = -rq - rs;
    return this.map.get(`${f}:${rq}:${rr}`) || null;
  }

  // Is (x, z) over the standable part of tile t?
  inside(t, x, z, margin = MARGIN) {
    const dx = x - t.x, dz = z - t.z;
    if (this.shape === 'square') return Math.abs(dx) <= SQ_HALF + margin && Math.abs(dz) <= SQ_HALF + margin;
    // flat-top hexagon: inradius test along three axes
    const ir = HEX_R * SQRT3 / 2 + margin;
    const ax = Math.abs(dx), az = Math.abs(dz);
    return az <= ir && (SQRT3 / 2) * ax + 0.5 * az <= ir;
  }

  // Standable tile under (x, z) on floor f, or null.
  support(f, x, z) {
    const t = this.cellAt(f, x, z);
    if (t && t.state !== 'gone' && this.inside(t, x, z)) return t;
    // near the edge of a cell: check neighbours so the margin works across cells
    if (t) for (const n of t.nb) if (n.state !== 'gone' && this.inside(n, x, z)) return n;
    return null;
  }

  // Highest floor whose top is at or below y + eps and has support at (x,z).
  floorBelow(x, y, z) {
    for (let f = 0; f < this.floorCount; f++) {
      if (this.floorY[f] <= y + 0.05) { const t = this.support(f, x, z); if (t) return t; }
    }
    return null;
  }

  warn(t, cause, dur) {
    if (t.state !== 'solid') return false;
    t.state = 'warn'; t.cause = cause; t.warnT = 0; t.warnDur = dur;
    return true;
  }

  // advance timers; returns tiles that dropped this step
  step(dt, regrow = 0) {
    const dropped = [];
    this.regrown = [];
    for (const t of this.tiles) {
      if (t.state === 'warn') {
        t.warnT += dt;
        if (t.warnT >= t.warnDur) { t.state = 'gone'; t.goneT = 0; dropped.push(t); }
      } else if (t.state === 'gone') {
        t.goneT += dt;
        if (regrow && t.goneT >= regrow && !t.noRegrow) { t.state = 'solid'; t.press = 0; t.warnT = 0; this.regrown.push(t); }
      }
    }
    return dropped;
  }

  solidCount(f = 0) { let n = 0; for (const t of this.tiles) if (t.f === f && t.state !== 'gone') n++; return n; }
  outerRing(f = 0) { let m = -1; for (const t of this.tiles) if (t.f === f && t.state === 'solid' && t.ring > m) m = t.ring; return m; }
  lowestY() { return this.floorY[this.floorCount - 1]; }
}
