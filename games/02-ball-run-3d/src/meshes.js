// Procedural geometry built as raw vertex data: bevelled track slabs with a tapered hull and glow
// strips (merged per material), faceted gems, rounded blocks, mountain ridges.
import { Mesh, VertexData, Color3 } from '@babylonjs/core';
import { hash } from './math.js';

export const hex = (h) => Color3.FromHexString(h);

// growing vertex buffer; quads get flat normals
export class Buf {
  constructor() { this.pos = []; this.nor = []; this.uv = []; this.col = []; this.ind = []; }
  get n() { return this.pos.length / 3; }
  vert(p, nr, uv, c) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nr[0], nr[1], nr[2]); this.uv.push(uv[0], uv[1]); this.col.push(c[0], c[1], c[2], c[3] ?? 1); return this.n - 1; }
  // a,b,c,d counter-clockwise seen from the normal side (Babylon flips winding, handled by orient)
  quad(a, b, c, d, nr, uvs, cols) {
    const i0 = this.vert(a, nr, uvs[0], cols[0]), i1 = this.vert(b, nr, uvs[1], cols[1]);
    const i2 = this.vert(c, nr, uvs[2], cols[2]), i3 = this.vert(d, nr, uvs[3], cols[3]);
    this._tri(i0, i1, i2, nr); this._tri(i0, i2, i3, nr);
  }
  _tri(a, b, c, nr) {
    const P = this.pos;
    const ax = P[a * 3] - P[b * 3], ay = P[a * 3 + 1] - P[b * 3 + 1], az = P[a * 3 + 2] - P[b * 3 + 2];
    const cx = P[c * 3] - P[b * 3], cy = P[c * 3 + 1] - P[b * 3 + 1], cz = P[c * 3 + 2] - P[b * 3 + 2];
    const fx = ay * cz - az * cy, fy = az * cx - ax * cz, fz = ax * cy - ay * cx;
    if (fx * nr[0] + fy * nr[1] + fz * nr[2] >= 0) this.ind.push(a, b, c); else this.ind.push(a, c, b);
  }
  mesh(name, scene) {
    const m = new Mesh(name, scene);
    if (!this.ind.length) return m;
    const vd = new VertexData();
    vd.positions = this.pos; vd.normals = this.nor; vd.uvs = this.uv; vd.colors = this.col; vd.indices = this.ind;
    vd.applyToMesh(m);
    return m;
  }
}

const rgb = (c, k = 1) => [c.r * k, c.g * k, c.b * k, 1];

/**
 * Track slab. piece: {c, hx, hy, hz, ax:{r,u,f}}. world=false builds in local space (for moving pieces).
 * out: { top: Buf, body: Buf, edge: Buf }. style colours: { side, keel, lip, edge, edge2 } (Color3)
 */
export function slab(piece, out, sc, world = true, o = {}) {
  const { hx, hy, hz } = piece;
  const ax = world ? piece.ax : { r: { x: 1, y: 0, z: 0 }, u: { x: 0, y: 1, z: 0 }, f: { x: 0, y: 0, z: 1 } };
  const c = world ? piece.c : { x: 0, y: 0, z: 0 };
  const T = (x, y, z) => [c.x + ax.r.x * x + ax.u.x * y + ax.f.x * z, c.y + ax.r.y * x + ax.u.y * y + ax.f.y * z, c.z + ax.r.z * x + ax.u.z * y + ax.f.z * z];
  const N = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; return [ax.r.x * x + ax.u.x * y + ax.f.x * z, ax.r.y * x + ax.u.y * y + ax.f.y * z, ax.r.z * x + ax.u.z * y + ax.f.z * z]; };
  const b = Math.min(0.16, hx * 0.3);
  const keel = o.keel ?? 0.55;
  const kx = hx * 0.62;
  const sideB = hy - 0.32;
  // top face (textured): u across, v along (world metres / tile)
  const tile = o.tile ?? 4;
  const v0 = (o.v0 ?? 0) / tile, v1 = v0 + (2 * hz) / tile;
  const W = [1, 1, 1, 1];
  out.top.quad(T(-hx + b, hy, -hz), T(hx - b, hy, -hz), T(hx - b, hy, hz), T(-hx + b, hy, hz), N(0, 1, 0), [[0.04, v0], [0.96, v0], [0.96, v1], [0.04, v1]], [W, W, W, W]);
  // profile edges (x,y) from right top round to left top; each extruded along z
  const lip = rgb(sc.lip), side = rgb(sc.side), sideD = rgb(sc.side, 0.62), keelC = rgb(sc.keel, 0.55), keelD = rgb(sc.keel, 0.32);
  const prof = [
    [[hx - b, hy], [hx, hy - b], lip, lip],
    [[hx, hy - b], [hx, -sideB], side, sideD],
    [[hx, -sideB], [kx, -hy - keel], sideD, keelC],
    [[kx, -hy - keel], [-kx, -hy - keel], keelD, keelD],
    [[-kx, -hy - keel], [-hx, -sideB], keelC, sideD],
    [[-hx, -sideB], [-hx, hy - b], sideD, side],
    [[-hx, hy - b], [-hx + b, hy], lip, lip],
  ];
  for (const [p0, p1, c0, c1] of prof) {
    const nx = -(p1[1] - p0[1]), ny = p1[0] - p0[0]; // outward normal of an edge of the clockwise profile
    const nr = N(nx, ny, 0);
    out.body.quad(T(p0[0], p0[1], -hz), T(p1[0], p1[1], -hz), T(p1[0], p1[1], hz), T(p0[0], p0[1], hz), nr, [[0, 0], [1, 0], [1, 1], [0, 1]], [c0, c1, c1, c0]);
  }
  // end caps (fan)
  if (o.caps !== false) {
    const ring = [[-hx + b, hy], [hx - b, hy], [hx, hy - b], [hx, -sideB], [kx, -hy - keel], [-kx, -hy - keel], [-hx, -sideB], [-hx, hy - b]];
    for (const s of [-1, 1]) {
      const nr = N(0, 0, s);
      for (let i = 1; i < ring.length - 1; i++) {
        const a = out.body.vert(T(ring[0][0], ring[0][1], s * hz), nr, [0, 0], side);
        const bb = out.body.vert(T(ring[i][0], ring[i][1], s * hz), nr, [0, 0], i > 3 ? keelC : side);
        const cc = out.body.vert(T(ring[i + 1][0], ring[i + 1][1], s * hz), nr, [0, 0], i + 1 > 3 ? keelC : side);
        out.body._tri(a, bb, cc, nr);
      }
    }
  }
  // glow strips: on the bevel and a thin line along the side
  if (o.edge !== false && out.edge) {
    const e1 = rgb(sc.edge), e2 = rgb(sc.edge2 || sc.edge);
    for (const s of [-1, 1]) {
      const ec = s < 0 ? e1 : e2; // left edge = edge colour, right edge = edge2 colour
      const x0 = s * (hx - b * 0.75), x1 = s * (hx + 0.012);
      // bevel strip (slightly raised)
      out.edge.quad(T(x0, hy - b * 0.15 + 0.012, -hz), T(x1, hy - b + 0.012, -hz), T(x1, hy - b + 0.012, hz), T(x0, hy - b * 0.15 + 0.012, hz), N(s, 1, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], [ec, ec, ec, ec]);
      // side line
      const y0 = hy - b - 0.12, y1 = y0 - 0.07;
      out.edge.quad(T(s * (hx + 0.012), y0, -hz), T(s * (hx + 0.012), y1, -hz), T(s * (hx + 0.012), y1, hz), T(s * (hx + 0.012), y0, hz), N(s, 0, 0), [[0, 0], [1, 0], [1, 1], [0, 1]], [ec, ec, ec, ec]);
    }
  }
}

/** Faceted brilliant-cut gem, pointing down, ~1 unit tall. */
export function gemMesh(name, scene) {
  const B = new Buf();
  const n = 8, W = [1, 1, 1, 1];
  const ring = (r, y, off) => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + off; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
  const table = ring(0.22, 0.32, Math.PI / n), girdle = ring(0.44, 0.1, 0);
  const tip = [0, -0.52, 0], top = [0, 0.32, 0];
  const tri = (a, b, c) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3 - 0.05, cz = (a[2] + b[2] + c[2]) / 3;
    if (nx * cx + ny * cy + nz * cz < 0) { nx = -nx; ny = -ny; nz = -nz; }
    const l = Math.hypot(nx, ny, nz); const nr = [nx / l, ny / l, nz / l];
    const i0 = B.vert(a, nr, [0, 0], W), i1 = B.vert(b, nr, [1, 0], W), i2 = B.vert(c, nr, [0, 1], W);
    B._tri(i0, i1, i2, nr);
  };
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    tri(top, table[i], table[j]);
    tri(table[i], girdle[i], girdle[j]);
    tri(table[i], girdle[j], table[j]);
    tri(girdle[i], tip, girdle[j]);
  }
  return B.mesh(name, scene);
}

/** Rounded box (simple chamfer) centred at the origin with vertex colours (top lighter). */
export function chamferBox(name, scene, w, h, d, r, cTop, cSide) {
  const B = new Buf();
  const hx = w / 2, hy = h / 2, hz = d / 2;
  const top = rgb(cTop), side = rgb(cSide), dark = rgb(cSide, 0.55);
  const P = (x, y, z) => [x, y, z];
  const face = (pts, nr, cols) => B.quad(pts[0], pts[1], pts[2], pts[3], nr, [[0, 0], [1, 0], [1, 1], [0, 1]], cols);
  // main faces (inset by r)
  face([P(-hx + r, hy, -hz + r), P(hx - r, hy, -hz + r), P(hx - r, hy, hz - r), P(-hx + r, hy, hz - r)], [0, 1, 0], [top, top, top, top]);
  face([P(-hx + r, -hy, -hz + r), P(hx - r, -hy, -hz + r), P(hx - r, -hy, hz - r), P(-hx + r, -hy, hz - r)], [0, -1, 0], [dark, dark, dark, dark]);
  for (const s of [-1, 1]) {
    face([P(s * hx, -hy + r, -hz + r), P(s * hx, hy - r, -hz + r), P(s * hx, hy - r, hz - r), P(s * hx, -hy + r, hz - r)], [s, 0, 0], [dark, side, side, dark]);
    face([P(-hx + r, -hy + r, s * hz), P(hx - r, -hy + r, s * hz), P(hx - r, hy - r, s * hz), P(-hx + r, hy - r, s * hz)], [0, 0, s], [dark, dark, side, side]);
    // top chamfers
    face([P(-hx + r, hy, s * (hz - r)), P(hx - r, hy, s * (hz - r)), P(hx - r, hy - r, s * hz), P(-hx + r, hy - r, s * hz)], [0, 0.7, s * 0.7], [top, top, side, side]);
    face([P(s * (hx - r), hy, -hz + r), P(s * hx, hy - r, -hz + r), P(s * hx, hy - r, hz - r), P(s * (hx - r), hy, hz - r)], [s * 0.7, 0.7, 0], [top, side, side, top]);
    // bottom chamfers
    face([P(-hx + r, -hy, s * (hz - r)), P(hx - r, -hy, s * (hz - r)), P(hx - r, -hy + r, s * hz), P(-hx + r, -hy + r, s * hz)], [0, -0.7, s * 0.7], [dark, dark, dark, dark]);
    face([P(s * (hx - r), -hy, -hz + r), P(s * hx, -hy + r, -hz + r), P(s * hx, -hy + r, hz - r), P(s * (hx - r), -hy, hz - r)], [s * 0.7, -0.7, 0], [dark, dark, dark, dark]);
    // vertical corner chamfers
    for (const t of [-1, 1]) {
      face([P(s * hx, -hy + r, t * (hz - r)), P(s * (hx - r), -hy + r, t * hz), P(s * (hx - r), hy - r, t * hz), P(s * hx, hy - r, t * (hz - r))], [s * 0.7, 0, t * 0.7], [dark, dark, side, side]);
    }
  }
  return B.mesh(name, scene);
}

/** Ring of jagged mountain ridges (bottom vertex v=0, ridge v=1) for a glowing-ridge gradient. */
export function mountainRidge(name, scene, radius, height, count, seed, baseY) {
  const B = new Buf();
  const W = [1, 1, 1, 1];
  let prev = null;
  for (let i = 0; i <= count; i++) {
    const a = (i / count) * Math.PI * 2;
    const k = i % count;
    const hgt = height * (0.35 + 0.65 * Math.pow(hash(seed + k * 1.7), 1.6)) * (k % 2 ? 0.6 : 1);
    const r = radius * (0.92 + hash(seed + k * 3.3) * 0.16);
    const cur = { x: Math.sin(a) * r, z: Math.cos(a) * r, h: hgt };
    if (prev) {
      const nr = [-(prev.x + cur.x) / 2, 0, -(prev.z + cur.z) / 2];
      const l = Math.hypot(nr[0], nr[2]); nr[0] /= l; nr[2] /= l;
      B.quad([prev.x, baseY, prev.z], [cur.x, baseY, cur.z], [cur.x, baseY + cur.h, cur.z], [prev.x, baseY + prev.h, prev.z], nr, [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
    }
    prev = cur;
  }
  return B.mesh(name, scene);
}
