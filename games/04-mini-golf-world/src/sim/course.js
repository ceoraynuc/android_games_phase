// Course geometry: a hole is drawn as a character map on a 1 m grid (row 0 = far end / north).
//   ' ' void (meadow, walled off)      '.' fairway, height 0      '1' '2' '3' raised fairway
//   '^' 'v' '<' '>' ramp rising to N / S / W / E (heights taken from the cells at both ends)
//   'S' tee   'H' cup   'w' water   's' bog moss (slow)   'c' crystal glass (fast)
// World: x = col + 0.5, z = rows - row - 0.5 (north = +z). Heights in metres.

export const HSTEP = 0.4;          // one fairway level
export const BALL_R = 0.11;
export const CUP_R = 0.15;          // generous cup (fun over realism)
export const STEP_TOL = 0.07;       // a ball can roll over lips lower than this
export const WATER_DROP = 0.2;      // water surface below the surrounding fairway

const RAMP = { '^': [0, 1], v: [0, -1], '<': [-1, 0], '>': [1, 0] };

export class Course {
  constructor(def) {
    this.def = def;
    const map = def.map;
    this.rows = map.length;
    this.cols = Math.max(...map.map((r) => r.length));
    this.cells = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = map[r][c] || ' ';
        const cell = { c, r, ch, t: 'void', h: 0, mat: 'turf' };
        if (ch === '.' ) { cell.t = 'floor'; cell.h = 0; cell.known = true; }
        else if (ch >= '1' && ch <= '3') { cell.t = 'floor'; cell.h = (+ch) * HSTEP; cell.known = true; }
        else if (RAMP[ch]) { cell.t = 'ramp'; cell.dir = RAMP[ch]; }
        else if (ch === 'w') { cell.t = 'water'; }
        else if ('SHsc'.includes(ch)) { cell.t = 'floor'; if (ch === 's') cell.mat = 'sand'; if (ch === 'c') cell.mat = 'crystal'; }
        if (ch === 'S') this.tee = cell;
        if (ch === 'H') this.cupCell = cell;
        this.cells.push(cell);
      }
    }
    if (def.heights) for (const [c, r, lvl] of def.heights) { const k = this.at(c, r); k.h = lvl * HSTEP; k.known = true; }
    // special floor cells and water inherit the height of their known neighbours
    for (let pass = 0; pass < 40; pass++) {
      let changed = false;
      for (const k of this.cells) {
        if (k.known || k.t === 'void' || k.t === 'ramp') continue;
        const hs = this.n4(k).filter((n) => n && n.known && n.t !== 'water').map((n) => n.h);
        if (!hs.length) continue;
        k.h = k.t === 'water' ? Math.min(...hs) : mode(hs);
        k.known = true; changed = true;
      }
      if (!changed) break;
    }
    // ramps: runs of the same ramp char along its direction, heights from the cells before/after
    for (const k of this.cells) {
      if (k.t !== 'ramp' || k.rampDone) continue;
      const [dx, dz] = k.dir;
      // walk back to the start of the run (towards the low end)
      let s = k;
      for (;;) { const p = this.at(s.c - dx, s.r + dz); if (p && p.t === 'ramp' && p.ch === k.ch) s = p; else break; }
      const run = [s];
      for (;;) { const last = run[run.length - 1]; const n = this.at(last.c + dx, last.r - dz); if (n && n.t === 'ramp' && n.ch === k.ch) run.push(n); else break; }
      const lo = this.at(s.c - dx, s.r + dz), hi = this.at(run[run.length - 1].c + dx, run[run.length - 1].r - dz);
      const h0 = lo && lo.known ? lo.h : 0, h1 = hi && hi.known ? hi.h : h0 + HSTEP;
      run.forEach((q, i) => { q.h0 = h0 + (h1 - h0) * (i / run.length); q.h1 = h0 + (h1 - h0) * ((i + 1) / run.length); q.h = (q.h0 + q.h1) / 2; q.rampDone = true; q.known = true; });
    }
    if (!this.tee || !this.cupCell) throw new Error(`hole ${def.name}: needs S and H`);
    const [cx, cz] = this.center(this.cupCell);
    const off = def.cupOffset || [0, 0];
    this.cup = { x: cx + off[0], z: cz + off[1], y: this.cupCell.h };
    const [tx, tz] = this.center(this.tee);
    this.teePos = { x: tx, z: tz, y: this.tee.h };
    this.computeDistField();
  }

  at(c, r) { if (c < 0 || r < 0 || c >= this.cols || r >= this.rows) return null; return this.cells[r * this.cols + c]; }
  n4(k) { return [this.at(k.c, k.r - 1), this.at(k.c, k.r + 1), this.at(k.c - 1, k.r), this.at(k.c + 1, k.r)]; }
  center(k) { return [k.c + 0.5, this.rows - k.r - 0.5]; }
  cellAt(x, z) { return this.at(Math.floor(x), this.rows - 1 - Math.floor(z)); }
  bounds(k) { const x0 = k.c, z0 = this.rows - k.r - 1; return [x0, z0, x0 + 1, z0 + 1]; }

  // surface height of cell k at world point (x,z) (point assumed inside or clamped to the cell)
  cellSurface(k, x, z) {
    if (!k || k.t === 'void') return Infinity;
    if (k.t === 'water') return k.h - WATER_DROP - 0.35;   // pond bed
    if (k.t === 'ramp') {
      const [x0, z0] = this.bounds(k);
      const [dx, dz] = k.dir;
      const f = dx > 0 ? x - x0 : dx < 0 ? x0 + 1 - x : dz > 0 ? z - z0 : z0 + 1 - z;
      return k.h0 + (k.h1 - k.h0) * Math.min(1, Math.max(0, f));
    }
    return k.h;
  }
  surface(x, z) { return this.cellSurface(this.cellAt(x, z), x, z); }
  gradient(x, z) {
    const k = this.cellAt(x, z);
    if (!k || k.t !== 'ramp') return [0, 0];
    const s = k.h1 - k.h0;
    return [k.dir[0] * s, k.dir[1] * s];
  }
  material(x, z) { const k = this.cellAt(x, z); return k ? k.mat : 'turf'; }
  isWater(x, z) { const k = this.cellAt(x, z); return k && k.t === 'water' ? k.h - WATER_DROP : null; }

  // Reverse Dijkstra from the cup over cells: how many metres of rolling from each cell to the cup.
  computeDistField() {
    const N = this.cells.length;
    const dist = new Float64Array(N).fill(1e9);
    const passable = (k) => k && (k.t === 'floor' || k.t === 'ramp');
    // can a ball roll from a to b? (the height of b at the shared edge is not above a's)
    const edgeH = (k, ex, ez) => this.cellSurface(k, ex, ez);
    const can = (a, b) => {
      const [ax, az] = this.center(a), [bx, bz] = this.center(b);
      const ex = (ax + bx) / 2, ez = (az + bz) / 2;
      return edgeH(b, ex, ez) <= edgeH(a, ex, ez) + STEP_TOL || (b.t === 'ramp' && edgeH(b, ex, ez) <= edgeH(a, ex, ez) + 0.1);
    };
    const start = this.cupCell;
    dist[start.r * this.cols + start.c] = 0;
    const open = [start];
    while (open.length) {
      open.sort((p, q) => dist[q.r * this.cols + q.c] - dist[p.r * this.cols + p.c]);
      const b = open.pop();
      const db = dist[b.r * this.cols + b.c];
      for (const a of this.n4(b)) {
        if (!passable(a) || !can(a, b)) continue;
        // ramps cost a little more when they must be climbed
        const climb = Math.max(0, b.h - a.h) * 2.5;
        const nd = db + 1 + climb + (a.mat === 'sand' ? 0.8 : 0);
        const ia = a.r * this.cols + a.c;
        if (nd < dist[ia]) { dist[ia] = nd; if (!open.includes(a)) open.push(a); }
      }
    }
    this.dist = dist;
  }

  // continuous "how far from holing out" for a resting ball
  distScore(x, z) {
    const k = this.cellAt(x, z);
    if (!k || (k.t !== 'floor' && k.t !== 'ramp')) return 1e6;
    const d = Math.hypot(x - this.cup.x, z - this.cup.z);
    const dk = this.dist[k.r * this.cols + k.c];
    if (dk <= 1.5) return d;
    const [cx, cz] = this.center(k);
    return dk + Math.hypot(x - cx, z - cz) * 0.5;
  }
}

function mode(arr) {
  const m = new Map(); let best = arr[0], bn = 0;
  for (const v of arr) { const n = (m.get(v) || 0) + 1; m.set(v, n); if (n > bn) { bn = n; best = v; } }
  return best;
}
