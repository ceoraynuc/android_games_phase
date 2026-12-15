// Procedural geometry for the volcanic world (v4). Everything is built into one growable buffer
// (`Geo`) so a whole level's static rock becomes a single mesh per material (few draw calls).
// Shapes: hexagonal basalt columns, crust slabs, carved rune stones, pumice rafts, lathed props
// (coins, braziers, volcano cone), crystals, temple pieces.
import { Mesh, VertexData, Color3 } from '@babylonjs/core';

export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export const hex = (h) => Color3.FromHexString(h);
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export class Geo {
  constructor() { this.p = []; this.n = []; this.uv = []; this.c = []; this.i = []; }
  get count() { return this.p.length / 3; }
  v(x, y, z, nx, ny, nz, u, w, col) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u, w);
    this.c.push(col[0], col[1], col[2], col[3] ?? 1);
    return this.count - 1;
  }
  // flat-shaded polygon (convex, ordered counter-clockwise seen from the normal side)
  poly(pts, col, uvf) {
    const [a, b, c] = pts;
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
    const base = this.count;
    pts.forEach((q, k) => { const t = uvf ? uvf(q, k) : [q[0] * 0.5, q[2] * 0.5]; this.v(q[0], q[1], q[2], nx, ny, nz, t[0], t[1], Array.isArray(col[0]) ? col[k] : col); });
    for (let k = 1; k < pts.length - 1; k++) this.i.push(base, base + k + 1, base + k);
  }
  // side quad given top-left, bottom-left, bottom-right, top-right going round a shape counter-clockwise
  // (seen from above); emitted reversed so the normal faces outwards
  quad(a, b, c, d, col, uvs) {
    const cc = Array.isArray(col[0]) ? [...col].reverse() : col;
    const uu = uvs ? [...uvs].reverse() : null;
    this.poly([d, c, b, a], cc, uu ? (q, k) => uu[k] : null);
  }
  append(g) {
    const o = this.count;
    this.p.push(...g.p); this.n.push(...g.n); this.uv.push(...g.uv); this.c.push(...g.c);
    for (const k of g.i) this.i.push(k + o);
  }
  // apply a transform (rotation about y, then translation) to vertices from index `from`
  transform(from, { x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1, sy = s }) {
    const cy = Math.cos(ry), sny = Math.sin(ry), cx = Math.cos(rx), snx = Math.sin(rx), cz = Math.cos(rz), snz = Math.sin(rz);
    const rot = (a, b, c) => {
      let X = a, Y = b, Z = c;
      // z, x, y order
      [X, Y] = [X * cz - Y * snz, X * snz + Y * cz];
      [Y, Z] = [Y * cx - Z * snx, Y * snx + Z * cx];
      [X, Z] = [X * cy + Z * sny, -X * sny + Z * cy];
      return [X, Y, Z];
    };
    for (let k = from; k < this.count; k++) {
      const [X, Y, Z] = rot(this.p[k * 3] * s, this.p[k * 3 + 1] * sy, this.p[k * 3 + 2] * s);
      this.p[k * 3] = X + x; this.p[k * 3 + 1] = Y + y; this.p[k * 3 + 2] = Z + z;
      const [NX, NY, NZ] = rot(this.n[k * 3], this.n[k * 3 + 1] * (s / sy), this.n[k * 3 + 2]);
      const l = Math.hypot(NX, NY, NZ) || 1;
      this.n[k * 3] = NX / l; this.n[k * 3 + 1] = NY / l; this.n[k * 3 + 2] = NZ / l;
    }
  }
  toMesh(name, scene, { colors = true } = {}) {
    const m = new Mesh(name, scene);
    const vd = new VertexData();
    vd.positions = this.p; vd.normals = this.n; vd.uvs = this.uv; vd.indices = this.i;
    if (colors) vd.colors = this.c;
    vd.applyToMesh(m, false);
    m.isPickable = false;
    return m;
  }
}

const mix = (a, b, t) => a.map((x, k) => x + (b[k] - x) * t);
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 1];

// ---- one hexagonal basalt column (pointy-top hex), with a chipped bevel, flat-shaded sides -------
// top at y = top, base at y = bot. Colours: top dusted with ash, bevel lighter (chipped), sides basalt.
export function hexColumn(g, cx, cz, R, top, bot, seed, pal) {
  const r = rng(seed);
  const rot = r() * 0.5;
  const ring = (rad, y, jitter = 0) => {
    const out = [];
    for (let k = 0; k < 6; k++) {
      const a = rot + k * Math.PI / 3 + Math.PI / 6;
      const rr = rad * (1 + (r() - 0.5) * jitter);
      out.push([cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]);
    }
    return out;
  };
  const tk = 0.9 + r() * 0.2;
  const topC = tint(pal.top, tk), bevC = tint(pal.edge, tk), sideC = tint(pal.side, 0.88 + r() * 0.24), lowC = tint(pal.low, 1);
  const bev = Math.min(0.05, R * 0.08);
  const t0 = ring(R * 0.93, top, 0.03), t1 = ring(R, top - bev, 0.02), b0 = ring(R * (1.0 + r() * 0.06), bot, 0.05);
  // top cap (slightly domed centre for a worn look)
  g.poly([...t0].reverse(), topC, (q) => [q[0] * 0.45, q[2] * 0.45]);
  // bevel + sides
  for (let k = 0; k < 6; k++) {
    const k2 = (k + 1) % 6;
    g.quad(t0[k], t1[k], t1[k2], t0[k2], bevC, [[k * 0.3, 0], [k * 0.3, 0.06], [k * 0.3 + 0.3, 0.06], [k * 0.3 + 0.3, 0]]);
    const h = top - bot;
    g.quad(t1[k], b0[k], b0[k2], t1[k2], [sideC, lowC, lowC, sideC], [[k * 0.35, 0], [k * 0.35, h * 0.35], [k * 0.35 + 0.35, h * 0.35], [k * 0.35 + 0.35, 0]]);
  }
}

// ---- a rectangular platform made of tightly packed basalt columns ----------------------------------
// The columns' tops stay within 3 cm of the walk height inside the w×d footprint.
export function basaltStack(g, x, y, z, w, d, bot, seed, pal, opts = {}) {
  const r = rng(seed);
  const R = opts.R || Math.max(0.5, Math.min(0.78, Math.min(w, d) / 4.2));
  const dx = Math.sqrt(3) * R, dz = 1.5 * R;
  const nx = Math.max(1, Math.round(w / dx)), nz = Math.max(1, Math.round((d - 0.5 * R) / dz));
  const sx = w / nx, sz = d / Math.max(1, nz);
  let k = 0;
  for (let j = 0; j < nz; j++) {
    const off = (j % 2) * 0.5;
    const cols = off ? nx - 1 : nx;
    for (let i = 0; i < cols; i++) {
      const cx = x - w / 2 + sx * (i + 0.5 + off), cz = z - d / 2 + sz * (j + 0.5);
      const rr = Math.min(sx / Math.sqrt(3), sz / 1.5) * 1.02;
      const top = opts.vary ? y - r() * opts.vary : y - (opts.flat ? 0 : r() * 0.03);
      hexColumn(g, cx, cz, rr * 0.985, top, bot - r() * 1.5, seed * 31 + k++, pal);
    }
    // fill the half-gaps at the ends of the offset rows
    if (off) for (const ex of [x - w / 2 + sx * 0.25, x + w / 2 - sx * 0.25]) hexColumn(g, ex, z - d / 2 + sz * (j + 0.5), Math.min(sx / Math.sqrt(3), sz / 1.5) * 0.6, opts.vary ? y - r() * opts.vary : y - r() * 0.03, bot - r(), seed * 31 + k++, pal);
  }
  // a broken skirt of lower columns around walkable stacks, so the outline is never a clean
  // rectangle (they sit clearly lower than the walk height and outside its footprint)
  if (!opts.vary && opts.skirt !== false) {
    const per = 2 * (w + d), n = Math.max(2, Math.round(per / (R * 2.6)));
    for (let s2 = 0; s2 < n; s2++) {
      if (r() < 0.35) continue;
      const u = (s2 + r() * 0.6) / n * per;
      let px, pz;
      if (u < w) { px = x - w / 2 + u; pz = z - d / 2; } else if (u < w + d) { px = x + w / 2; pz = z - d / 2 + (u - w); } else if (u < 2 * w + d) { px = x + w / 2 - (u - w - d); pz = z + d / 2; } else { px = x - w / 2; pz = z + d / 2 - (u - 2 * w - d); }
      const rr = R * (0.55 + r() * 0.35);
      const ox = px < x - w / 2 + 0.01 ? -1 : px > x + w / 2 - 0.01 ? 1 : 0, oz = pz < z - d / 2 + 0.01 ? -1 : pz > z + d / 2 - 0.01 ? 1 : 0;
      hexColumn(g, px + ox * rr * 0.9, pz + oz * rr * 0.9, rr, y - 0.7 - r() * 1.3, bot - r(), seed * 37 + k++, pal);
    }
  }
}

// ---- generic prism from a 2D outline (xz), with a bevelled top and optional taper --------------------
export function slab(g, outline, y, h, pal, { bevel = 0.06, taper = 0.85, under = 0, seed = 1 } = {}) {
  const r = rng(seed);
  const n = outline.length;
  const cx = outline.reduce((a, p) => a + p[0], 0) / n, cz = outline.reduce((a, p) => a + p[1], 0) / n;
  const at = (p, k, yy) => [cx + (p[0] - cx) * k, yy, cz + (p[1] - cz) * k];
  const top = outline.map((p) => at(p, 1 - bevel * 1.6 / Math.max(0.5, Math.hypot(p[0] - cx, p[1] - cz)), y));
  const rim = outline.map((p) => at(p, 1, y - bevel));
  const bot = outline.map((p) => at(p, taper, y - h));
  g.poly([...top].reverse(), pal.top, (q) => [q[0] * 0.4, q[2] * 0.4]);
  for (let k = 0; k < n; k++) {
    const k2 = (k + 1) % n;
    g.quad(top[k], rim[k], rim[k2], top[k2], pal.edge);
    g.quad(rim[k], bot[k], bot[k2], rim[k2], [pal.side, pal.low, pal.low, pal.side], [[k * 0.3, 0], [k * 0.3, h * 0.4], [k * 0.3 + 0.3, h * 0.4], [k * 0.3 + 0.3, 0]]);
  }
  if (under > 0) {
    // a tapering drip of rock under the slab (cooled lava stalactite)
    const tip = [cx + (r() - 0.5) * 0.3, y - h - under, cz + (r() - 0.5) * 0.3];
    for (let k = 0; k < n; k++) g.poly([bot[(k + 1) % n], bot[k], tip], [pal.low, pal.low, tint(pal.low, 0.6)]);
  } else g.poly(bot, pal.low);
}

// irregular rounded outline fitting a w×d rectangle
export function blobOutline(w, d, n, jitter, seed) {
  const r = rng(seed);
  const out = [];
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    // superellipse towards the rectangle
    const e = 0.45;
    const px = Math.sign(c) * Math.pow(Math.abs(c), e) * w / 2, pz = Math.sign(s) * Math.pow(Math.abs(s), e) * d / 2;
    const j = 1 - r() * jitter;
    out.push([px * j, pz * j]);
  }
  return out;
}

// chamfered box (carved stone block), centred at x,y(top),z
export function chamferBox(g, x, yTop, z, w, h, d, c, pal) {
  const y0 = yTop - h, hw = w / 2, hd = d / 2;
  const T = [[-hw + c, yTop, -hd + c], [hw - c, yTop, -hd + c], [hw - c, yTop, hd - c], [-hw + c, yTop, hd - c]];
  const U = [[-hw, yTop - c, -hd], [hw, yTop - c, -hd], [hw, yTop - c, hd], [-hw, yTop - c, hd]];
  const L = [[-hw, y0 + c, -hd], [hw, y0 + c, -hd], [hw, y0 + c, hd], [-hw, y0 + c, hd]];
  const B = [[-hw + c, y0, -hd + c], [hw - c, y0, -hd + c], [hw - c, y0, hd - c], [-hw + c, y0, hd - c]];
  const off = (p) => [p[0] + x, p[1], p[2] + z];
  const [t, u, l, b] = [T, U, L, B].map((A) => A.map(off));
  g.poly([t[3], t[2], t[1], t[0]], pal.top, (q) => [q[0] * 0.5, q[2] * 0.5]);
  g.poly([b[0], b[1], b[2], b[3]], pal.low);
  for (let k = 0; k < 4; k++) {
    const k2 = (k + 1) % 4;
    const sideUV = (q) => [(k % 2 ? q[2] : q[0]) * 0.5, q[1] * 0.5];
    g.poly([t[k2], u[k2], u[k], t[k]], pal.edge, sideUV);
    g.poly([u[k2], l[k2], l[k], u[k]], [pal.side, pal.low, pal.low, pal.side], sideUV);
    g.poly([l[k2], b[k2], b[k], l[k]], pal.low, sideUV);
  }
}

// lathe: profile [[radius, y], ...] from top to bottom around y, `seg` sides
export function lathe(g, profile, seg, col, { x = 0, y = 0, z = 0, smooth = true, uvScale = 1, jitter = 0, seed = 1 } = {}) {
  const r = rng(seed);
  const base = g.count;
  const jit = [];
  for (let s = 0; s <= seg; s++) jit.push(s === seg ? jit[0] : 1 + (r() - 0.5) * jitter);
  for (let j = 0; j < profile.length; j++) {
    const [rad, py] = profile[j];
    for (let s = 0; s <= seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      // normal from neighbouring profile points
      const pa = profile[Math.max(0, j - 1)], pb = profile[Math.min(profile.length - 1, j + 1)];
      let dr = pb[0] - pa[0], dy = pb[1] - pa[1];
      let nx = dy, ny = -dr; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      if (dy > 0) { nx = -nx; ny = -ny; }
      const rr = rad * jit[s];
      g.v(x + Math.cos(a) * rr, y + py, z + Math.sin(a) * rr, Math.cos(a) * nx, ny, Math.sin(a) * nx, s / seg * uvScale, py * 0.5, Array.isArray(col[0]) ? col[j] : col);
    }
  }
  const row = seg + 1;
  for (let j = 0; j < profile.length - 1; j++) {
    for (let s = 0; s < seg; s++) {
      const a = base + j * row + s, b = a + 1, c = a + row, d = c + 1;
      g.i.push(a, b, c, b, d, c);
    }
  }
  void smooth;
}

// hexagonal bipyramid crystal
export function crystal(g, x, y, z, h, rad, col, tilt = 0, ry = 0) {
  const from = g.count;
  const pts = [];
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; pts.push([Math.cos(a) * rad, 0, Math.sin(a) * rad]); }
  const top = [0, h, 0], bot = [0, -h * 0.25, 0];
  for (let k = 0; k < 6; k++) {
    const k2 = (k + 1) % 6;
    const up = pts[k].map((v, i) => (i === 1 ? h * 0.62 : v * 0.92)), up2 = pts[k2].map((v, i) => (i === 1 ? h * 0.62 : v * 0.92));
    g.poly([pts[k], pts[k2], up2, up].reverse(), col);
    g.poly([up, up2, top].reverse(), tint(col, 1.25));
    g.poly([pts[k2], pts[k], bot].reverse(), tint(col, 0.7));
  }
  g.transform(from, { x, y, z, rz: tilt, ry });
}

// tube along a polyline with a square-ish cross-section (bridges, chains, beams)
export function beam(g, a, b, wdt, hgt, col) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const len = Math.hypot(dx, dy, dz);
  const from = g.count;
  chamferBox(g, 0, hgt / 2, 0, wdt, hgt, len, Math.min(wdt, hgt) * 0.18, { top: col, edge: tint(col, 1.15), side: col, low: tint(col, 0.75) });
  const ry = Math.atan2(dx, dz), rx = -Math.atan2(dy, Math.hypot(dx, dz));
  g.transform(from, { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, z: (a[2] + b[2]) / 2, ry, rx });
}

export { mix, tint };
