// Procedural geometry: rounded bevelled boxes with baked vertex AO, rock undersides, coins with a
// raised rim and embossed star, faceted gems, rocks and crystals. All built as raw vertex data.
import { Mesh, VertexData, Color3 } from '@babylonjs/core';

export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export const hex = (h) => Color3.FromHexString(h);

// Babylon's face winding: normal = cross(p1 - p2, p3 - p2). Make each triangle face along `n`.
function pushTri(ind, pos, a, b, c, nx, ny, nz) {
  const ax = pos[a * 3] - pos[b * 3], ay = pos[a * 3 + 1] - pos[b * 3 + 1], az = pos[a * 3 + 2] - pos[b * 3 + 2];
  const cx = pos[c * 3] - pos[b * 3], cy = pos[c * 3 + 1] - pos[b * 3 + 1], cz = pos[c * 3 + 2] - pos[b * 3 + 2];
  const fx = ay * cz - az * cy, fy = az * cx - ax * cz, fz = ax * cy - ay * cx;
  if (fx * nx + fy * ny + fz * nz >= 0) ind.push(a, b, c); else ind.push(a, c, b);
}

function axisCoords(a, r, k) {
  const out = [];
  for (let i = 0; i <= k; i++) out.push(-a + r - r * Math.cos((i / k) * Math.PI / 2));
  if (a - r > 1e-4) out.push(...[]);
  for (let i = k; i >= 0; i--) out.push(a - r + r * Math.cos((i / k) * Math.PI / 2));
  // remove duplicates (when a == r)
  return out.filter((v, i) => i === 0 || Math.abs(v - out[i - 1]) > 1e-5);
}

/**
 * Rounded box centred at the origin. colors: { top, side, bottom } Color3; ao: darken towards the
 * bottom; jitter: per-vertex colour variation. uvScale: planar UV tiling (world units per tile).
 */
export function roundedBox(name, scene, w, h, d, r, colors, opts = {}) {
  const k = opts.seg ?? 4;
  const hx = w / 2, hy = h / 2, hz = d / 2;
  r = Math.min(r, hx, hy, hz);
  const pos = [], nor = [], col = [], uv = [], ind = [];
  const uvS = opts.uvScale ?? 2;
  const jit = opts.jitter ?? 0.06;
  const ao = opts.ao ?? 0.35;
  const topLip = opts.topLip ?? 0; // lighter bevel highlight on the top edge
  const faces = [
    [0, 1, 0, 'x', 'z'], [0, -1, 0, 'x', 'z'], [1, 0, 0, 'y', 'z'], [-1, 0, 0, 'y', 'z'], [0, 0, 1, 'x', 'y'], [0, 0, -1, 'x', 'y'],
  ];
  const half = { x: hx, y: hy, z: hz };
  const seed = opts.seed ?? 1;
  for (const [nx, ny, nz, ua, va] of faces) {
    const us = axisCoords(half[ua], r, k), vs = axisCoords(half[va], r, k);
    const base = pos.length / 3;
    for (let j = 0; j < vs.length; j++) {
      for (let i = 0; i < us.length; i++) {
        const p = { x: nx * hx, y: ny * hy, z: nz * hz };
        p[ua] = us[i]; p[va] = vs[j];
        const ix = Math.max(-hx + r, Math.min(hx - r, p.x));
        const iy = Math.max(-hy + r, Math.min(hy - r, p.y));
        const iz = Math.max(-hz + r, Math.min(hz - r, p.z));
        let dx = p.x - ix, dy = p.y - iy, dz = p.z - iz;
        let len = Math.hypot(dx, dy, dz);
        if (len < 1e-6) { dx = nx; dy = ny; dz = nz; len = 1; }
        dx /= len; dy /= len; dz /= len;
        const vx = ix + dx * r, vy = iy + dy * r, vz = iz + dz * r;
        pos.push(vx, vy, vz); nor.push(dx, dy, dz);
        // colour: blend side->top by normal.y, bottom for downward faces
        const tt = Math.max(0, Math.min(1, (dy - 0.35) / 0.4));
        const bb = Math.max(0, Math.min(1, (-dy - 0.3) / 0.5));
        const c = colors.side.scale(1 - tt).add(colors.top.scale(tt));
        const c2 = c.scale(1 - bb).add((colors.bottom || colors.side).scale(bb));
        const hgt = (vy + hy) / h; // 0 bottom .. 1 top
        let shade = 1 - ao * (1 - hgt) * (1 - tt);
        if (topLip && dy > 0.2 && dy < 0.92) shade *= 1 + topLip;
        const n = 1 + (hash(seed + vx * 3.1 + vy * 7.7 + vz * 5.3) - 0.5) * 2 * jit;
        col.push(c2.r * shade * n, c2.g * shade * n, c2.b * shade * n, 1);
        // planar uv by dominant normal
        const ax = Math.abs(dx), ay = Math.abs(dy);
        if (ay >= ax && ay >= Math.abs(dz)) uv.push(vx / uvS, vz / uvS);
        else if (ax >= Math.abs(dz)) uv.push(vz / uvS, vy / uvS);
        else uv.push(vx / uvS, vy / uvS);
      }
    }
    const nu = us.length;
    for (let j = 0; j < vs.length - 1; j++) {
      for (let i = 0; i < nu - 1; i++) {
        const a = base + j * nu + i, b = a + 1, c = a + nu, e = c + 1;
        pushTri(ind, pos, a, b, e, nx, ny, nz);
        pushTri(ind, pos, a, e, c, nx, ny, nz);
      }
    }
  }
  const vd = new VertexData();
  vd.positions = pos; vd.normals = nor; vd.colors = col; vd.uvs = uv; vd.indices = ind;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  return m;
}

/** Chunky rock "root" under a floating island: a noisy inverted cone, flat shaded. */
export function rockUnderside(name, scene, w, d, depth, seed, top, bottom) {
  const seg = 9, rings = 4;
  const pos = [], col = [], ind = [];
  const ringsPts = [];
  for (let k = 0; k <= rings; k++) {
    const t = k / rings;
    const y = -t * depth;
    const s = Math.pow(1 - t, 0.85) * (1 + (k === 0 ? 0 : 0.08 * Math.sin(seed * 10 + k)));
    const ring = [];
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2 + seed;
      const n = k === 0 ? 0.96 : 0.82 + hash(seed * 31 + i * 7 + k * 13) * 0.32;
      const rr = s * n;
      ring.push([Math.cos(a) * w * 0.5 * rr, y + (k > 0 && k < rings ? (hash(seed + i + k * 3) - 0.5) * depth * 0.12 : 0), Math.sin(a) * d * 0.5 * rr]);
    }
    ringsPts.push(ring);
  }
  const tip = [(hash(seed * 3) - 0.5) * w * 0.15, -depth * 1.05, (hash(seed * 5) - 0.5) * d * 0.15];
  const shade = (y) => {
    const t = Math.min(1, -y / depth);
    return top.scale(1 - t).add(bottom.scale(t));
  };
  const addTri = (p0, p1, p2) => {
    const b = pos.length / 3;
    for (const p of [p0, p1, p2]) { pos.push(...p); const c = shade(p[1]); const j = 0.92 + hash(p[0] * 9 + p[2] * 4 + seed) * 0.16; col.push(c.r * j, c.g * j, c.b * j, 1); }
    // outward: away from axis
    const mx = (p0[0] + p1[0] + p2[0]) / 3, mz = (p0[2] + p1[2] + p2[2]) / 3;
    pushTri(ind, pos, b, b + 1, b + 2, mx, -0.3, mz);
  };
  for (let k = 0; k < rings; k++) {
    for (let i = 0; i < seg; i++) {
      const a = ringsPts[k][i], b = ringsPts[k][(i + 1) % seg], c = ringsPts[k + 1][i], e = ringsPts[k + 1][(i + 1) % seg];
      addTri(a, b, e); addTri(a, e, c);
    }
  }
  for (let i = 0; i < seg; i++) addTri(ringsPts[rings][i], ringsPts[rings][(i + 1) % seg], tip);
  const vd = new VertexData();
  vd.positions = pos; vd.colors = col; vd.indices = ind;
  const nor = []; VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  return m;
}

/** Low-poly boulder (flat shaded, vertex coloured). */
export function boulder(name, scene, size, seed, c1, c2) {
  const pos = [], ind = [], col = [];
  const lat = 4, lon = 6;
  const pts = [];
  for (let i = 0; i <= lat; i++) {
    const th = (i / lat) * Math.PI;
    const row = [];
    for (let j = 0; j < lon; j++) {
      const ph = (j / lon) * Math.PI * 2 + (i % 2) * 0.5;
      const n = 0.78 + hash(seed * 13 + i * 5 + j * 11) * 0.4;
      row.push([Math.sin(th) * Math.cos(ph) * size * n, Math.cos(th) * size * 0.72 * n, Math.sin(th) * Math.sin(ph) * size * n]);
    }
    pts.push(row);
  }
  const add = (a, b, c) => {
    const base = pos.length / 3;
    for (const p of [a, b, c]) {
      pos.push(...p);
      const t = Math.max(0, Math.min(1, p[1] / size * 0.7 + 0.5));
      const cc = c2.scale(1 - t).add(c1.scale(t));
      col.push(cc.r, cc.g, cc.b, 1);
    }
    pushTri(ind, pos, base, base + 1, base + 2, (a[0] + b[0] + c[0]), (a[1] + b[1] + c[1]), (a[2] + b[2] + c[2]));
  };
  for (let i = 0; i < lat; i++) for (let j = 0; j < lon; j++) {
    const a = pts[i][j], b = pts[i][(j + 1) % lon], c = pts[i + 1][j], e = pts[i + 1][(j + 1) % lon];
    if (i > 0) add(a, b, e);
    if (i < lat - 1) add(a, e, c);
  }
  const vd = new VertexData();
  vd.positions = pos; vd.indices = ind; vd.colors = col;
  const nor = []; VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  return m;
}

/** Coin standing upright (faces ±z): bevelled rim, recessed face, embossed star on both sides. */
export function coinMesh(name, scene) {
  const pos = [], ind = [], nor = [];
  const seg = 28;
  const R = 0.42, Ri = 0.33, T = 0.075, Ti = 0.045;
  // profile in (radius, z) going around the outside: front face inner -> rim -> back
  const prof = [[0, Ti], [Ri, Ti], [Ri + 0.02, T], [R - 0.03, T], [R, T * 0.55], [R, -T * 0.55], [R - 0.03, -T], [Ri + 0.02, -T], [Ri, -Ti], [0, -Ti]];
  const rows = [];
  for (const [rr, z] of prof) {
    const row = [];
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      row.push(pos.length / 3);
      pos.push(Math.cos(a) * rr, Math.sin(a) * rr, z);
    }
    rows.push(row);
  }
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < seg; i++) {
    const a = rows[k][i], b = rows[k][i + 1], c = rows[k + 1][i], e = rows[k + 1][i + 1];
    const ang = ((i + 0.5) / seg) * Math.PI * 2;
    const zr = (prof[k][1] + prof[k + 1][1]) / 2, rr = (prof[k][0] + prof[k + 1][0]) / 2;
    const nz = Math.abs(prof[k][0] - prof[k + 1][0]) > Math.abs(prof[k][1] - prof[k + 1][1]) ? Math.sign(zr) : 0;
    const nx = Math.cos(ang) * (nz ? 0.2 : 1) * (rr > 0.01 ? 1 : 0), ny = Math.sin(ang) * (nz ? 0.2 : 1);
    pushTri(ind, pos, a, b, e, nx, ny, nz || 0.0001);
    pushTri(ind, pos, a, e, c, nx, ny, nz || 0.0001);
  }
  // embossed star on each face
  for (const side of [1, -1]) {
    const z0 = Ti * side, z1 = (Ti + 0.03) * side;
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = Math.PI / 2 + (i / 10) * Math.PI * 2;
      const rr = i % 2 === 0 ? 0.22 : 0.095;
      pts.push([Math.cos(a) * rr, Math.sin(a) * rr]);
    }
    const c0 = pos.length / 3; pos.push(0, 0, z1);
    const top = pts.map(([x, y]) => { pos.push(x, y, z1); return pos.length / 3 - 1; });
    for (let i = 0; i < 10; i++) pushTri(ind, pos, c0, top[i], top[(i + 1) % 10], 0, 0, side);
    const bot = pts.map(([x, y]) => { pos.push(x, y, z0); return pos.length / 3 - 1; });
    for (let i = 0; i < 10; i++) {
      const j = (i + 1) % 10;
      const mx = (pts[i][0] + pts[j][0]) / 2, my = (pts[i][1] + pts[j][1]) / 2;
      pushTri(ind, pos, top[i], bot[i], bot[j], mx, my, 0);
      pushTri(ind, pos, top[i], bot[j], top[j], mx, my, 0);
    }
  }
  const vd = new VertexData();
  vd.positions = pos; vd.indices = ind;
  VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  m.convertToFlatShadedMesh();
  return m;
}

/** Brilliant-cut style gem: 8-sided crown + pavilion, flat shaded. */
export function gemMesh(name, scene) {
  const pos = [], ind = [];
  const n = 8;
  const ring = (r, y, off) => { const out = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off; out.push(pos.length / 3); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); } return out; };
  const tableC = pos.length / 3; pos.push(0, 0.34, 0);
  const table = ring(0.2, 0.34, Math.PI / n);
  const girdle = ring(0.42, 0.1, 0);
  const tip = pos.length / 3; pos.push(0, -0.5, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    pushTri(ind, pos, tableC, table[i], table[j], 0, 1, 0);
    pushTri(ind, pos, table[i], girdle[i], girdle[j], pos[girdle[j] * 3], 0.6, pos[girdle[j] * 3 + 2]);
    pushTri(ind, pos, table[i], girdle[j], table[j], pos[girdle[j] * 3], 0.6, pos[girdle[j] * 3 + 2]);
    pushTri(ind, pos, girdle[i], tip, girdle[j], pos[girdle[i] * 3] + pos[girdle[j] * 3], -0.6, pos[girdle[i] * 3 + 2] + pos[girdle[j] * 3 + 2]);
  }
  const vd = new VertexData();
  vd.positions = pos; vd.indices = ind;
  const nor = []; VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  m.convertToFlatShadedMesh();
  return m;
}

/** Tapered hexagonal crystal (flat shaded). */
export function crystalMesh(name, scene, h, r) {
  const pos = [], ind = [];
  const n = 6;
  const bot = [], mid = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; bot.push(pos.length / 3); pos.push(Math.cos(a) * r * 0.8, 0, Math.sin(a) * r * 0.8); }
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; mid.push(pos.length / 3); pos.push(Math.cos(a) * r, h * 0.7, Math.sin(a) * r); }
  const tip = pos.length / 3; pos.push(0, h, 0);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const a = ((i + 0.5) / n) * Math.PI * 2;
    pushTri(ind, pos, bot[i], mid[i], mid[j], Math.cos(a), 0, Math.sin(a));
    pushTri(ind, pos, bot[i], mid[j], bot[j], Math.cos(a), 0, Math.sin(a));
    pushTri(ind, pos, mid[i], tip, mid[j], Math.cos(a), 0.5, Math.sin(a));
  }
  const vd = new VertexData();
  vd.positions = pos; vd.indices = ind;
  const nor = []; VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  m.convertToFlatShadedMesh();
  return m;
}

/** Jagged mountain ring (background silhouette layer) around the origin. */
export function mountainRing(name, scene, radius, height, count, seed, cTop, cBot) {
  const pos = [], ind = [], col = [];
  const n = count * 4;
  const base = [], peak = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const hh = height * (0.35 + 0.65 * Math.pow(Math.abs(Math.sin(i * 0.9 + seed) * Math.cos(i * 0.37 + seed * 2)), 0.7)) * (0.7 + hash(seed + i) * 0.5);
    base.push(pos.length / 3); pos.push(Math.cos(a) * radius, -40, Math.sin(a) * radius); col.push(cBot.r, cBot.g, cBot.b, 1);
    const rr = radius * (0.97 + hash(seed * 7 + i) * 0.04);
    peak.push(pos.length / 3); pos.push(Math.cos(a) * rr, hh, Math.sin(a) * rr); col.push(cTop.r, cTop.g, cTop.b, 1);
  }
  for (let i = 0; i < n; i++) {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    pushTri(ind, pos, base[i], peak[i], peak[i + 1], -Math.cos(a), 0, -Math.sin(a));
    pushTri(ind, pos, base[i], peak[i + 1], base[i + 1], -Math.cos(a), 0, -Math.sin(a));
  }
  const vd = new VertexData();
  vd.positions = pos; vd.indices = ind; vd.colors = col;
  const nor = []; VertexData.ComputeNormals(pos, ind, nor); vd.normals = nor;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  return m;
}
