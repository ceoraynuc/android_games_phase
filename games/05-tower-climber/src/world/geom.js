// Geometry helpers for the Skyward Keep: tower-space -> world mapping, curved (bent) slabs that
// follow the tower wall, and rounded blocks for the squire and props. All built in code.
import { Mesh, VertexData, Vector3 } from '@babylonjs/core';
import { TOWER_R, REF_R } from '../sim/levels.js';

// tower space (x = out from the wall, y = up, z = arc length) -> world, for a floor whose start is at angle0
export function towerAngle(z, angle0) { return -(z / REF_R + angle0); }
export function toWorld(x, y, z, angle0, out) {
  const th = towerAngle(z, angle0), r = TOWER_R + x;
  const v = out || new Vector3();
  v.set(r * Math.sin(th), y, r * Math.cos(th));
  return v;
}
// unit outward normal and the climbing direction (+z) at an angle
export function frameAt(th) {
  return { n: new Vector3(Math.sin(th), 0, Math.cos(th)), t: new Vector3(-Math.cos(th), 0, Math.sin(th)) };
}

// A slab from x0..x1 (out from the wall), y0..y1, z0..z1 bent around the tower, with chamfered top
// edges (bevel b). UVs are in metres: top face (x, z), sides (perimeter, z). Built around its own
// centre angle so the mesh can be moved/rotated as one piece (returns {mesh, th}).
export function bentSlab(name, scene, o) {
  const { x0, x1, y0, y1, z0, z1, angle0 } = o;
  const b = Math.min(o.bevel ?? 0.08, (y1 - y0) * 0.4, (x1 - x0) * 0.3);
  const segs = Math.max(2, Math.ceil((z1 - z0) / (o.segLen || 0.45)));
  const zc = (z0 + z1) / 2, thc = towerAngle(zc, angle0);
  const yc = (y0 + y1) / 2;
  // profile around the slab (x, y), counter-clockwise seen from +z
  const prof = [[x0, y0], [x1, y0], [x1, y1 - b], [x1 - b, y1], [x0 + b, y1], [x0, y1 - b]];
  const pos = [], nrm = [], uv = [], idx = [];
  const P = (x, y, z) => {
    const th = towerAngle(z, angle0) - thc, r = TOWER_R + x;
    return [r * Math.sin(th), y - yc, r * Math.cos(th)];
  };
  const pushQuad = (a, bq, c, d, ua, ub, uc, ud) => {
    const base = pos.length / 3;
    for (const v of [a, bq, c, d]) pos.push(v[0], v[1], v[2]);
    for (const u of [ua, ub, uc, ud]) uv.push(u[0], u[1]);
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  // side + top strips along z
  let per = 0;
  for (let e = 0; e < prof.length; e++) {
    const [ax, ay] = prof[e], [bx, by] = prof[(e + 1) % prof.length];
    const elen = Math.hypot(bx - ax, by - ay);
    const isTop = ay === y1 && by === y1;
    for (let s = 0; s < segs; s++) {
      const za = z0 + (z1 - z0) * s / segs, zb = z0 + (z1 - z0) * (s + 1) / segs;
      const A = P(ax, ay, za), B = P(bx, by, za), C = P(bx, by, zb), D = P(ax, ay, zb);
      if (isTop) pushQuad(A, B, C, D, [ax, za], [bx, za], [bx, zb], [ax, zb]);
      else pushQuad(A, B, C, D, [per, za], [per + elen, za], [per + elen, zb], [per, zb]);
    }
    per += elen;
  }
  // end caps (fan)
  for (const [z, flip] of [[z0, true], [z1, false]]) {
    const base = pos.length / 3;
    for (const [x, y] of prof) { const p = P(x, y, z); pos.push(p[0], p[1], p[2]); uv.push(x, y); }
    for (let k = 1; k < prof.length - 1; k++) {
      if (flip) idx.push(base, base + k + 1, base + k); else idx.push(base, base + k, base + k + 1);
    }
  }
  // flip winding of the strips if needed: profile is CCW seen from +z (x right, y up); Babylon is left-handed
  const vd = new VertexData();
  vd.positions = pos; vd.indices = idx; vd.uvs = uv;
  VertexData.ComputeNormals(pos, idx, nrm);
  vd.normals = nrm;
  const mesh = new Mesh(name, scene);
  vd.applyToMesh(mesh, true);
  const c = toWorld(0, yc, zc, angle0); // radial centre handled in P (r = TOWER_R + x)
  mesh.position.set(0, yc, 0);
  mesh.rotation.y = thc;
  mesh._towerCentre = c;
  return { mesh, th: thc, yc };
}

// Rounded block centred at the origin (sizes sx, sy, sz, corner radius r). Each face gets 0..1 UVs.
export function roundedBox(name, scene, sx, sy, sz, r = 0.05, seg = 3) {
  r = Math.min(r, sx / 2 - 1e-3, sy / 2 - 1e-3, sz / 2 - 1e-3);
  const hx = sx / 2, hy = sy / 2, hz = sz / 2;
  const ix = hx - r, iy = hy - r, iz = hz - r;
  const pos = [], nrm = [], uv = [], idx = [];
  const n = seg * 2 + 2; // grid per face
  const faces = [
    [[1, 0, 0], [0, 0, -1], [0, 1, 0]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
    [[0, 1, 0], [1, 0, 0], [0, 0, -1]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
    [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [-1, 0, 0], [0, 1, 0]],
  ];
  const H = [hx, hy, hz], I = [ix, iy, iz];
  for (const [N, U, V] of faces) {
    const base = pos.length / 3;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const u = i / n * 2 - 1, v = j / n * 2 - 1;
        const p = [0, 0, 0];
        for (let k = 0; k < 3; k++) p[k] = N[k] * H[k] + U[k] * u * H[k] + V[k] * v * H[k];
        // clamp to inner box, push out by r
        const c = p.map((q, k) => Math.max(-I[k], Math.min(I[k], q)));
        let d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]];
        let l = Math.hypot(d[0], d[1], d[2]);
        if (l < 1e-6) { d = N.slice(); l = 1; }
        d = d.map((q) => q / l);
        pos.push(c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r);
        nrm.push(d[0], d[1], d[2]);
        uv.push(i / n, j / n);
      }
    }
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const a = base + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
  }
  // a face grid with non-uniform spacing would be nicer; corners collapse fine at this size
  const vd = new VertexData();
  vd.positions = pos; vd.normals = nrm; vd.uvs = uv; vd.indices = idx;
  const mesh = new Mesh(name, scene);
  vd.applyToMesh(mesh);
  // smooth normals for the flat face parts
  const fixed = [];
  VertexData.ComputeNormals(pos, idx, fixed);
  mesh.setVerticesData('normal', blendNormals(nrm, fixed));
  return mesh;
}
function blendNormals(a, b) {
  const out = new Array(a.length);
  for (let i = 0; i < a.length; i += 3) {
    const x = a[i] * 0.6 + b[i] * 0.4, y = a[i + 1] * 0.6 + b[i + 1] * 0.4, z = a[i + 2] * 0.6 + b[i + 2] * 0.4;
    const l = Math.hypot(x, y, z) || 1;
    out[i] = x / l; out[i + 1] = y / l; out[i + 2] = z / l;
  }
  return out;
}

// lathe: profile [[r, y], ...] spun around Y (cups, posts, finials)
export function lathe(name, scene, profile, tess = 24) {
  const pos = [], uv = [], idx = [];
  const L = profile.length;
  for (let i = 0; i <= tess; i++) {
    const a = i / tess * Math.PI * 2;
    for (let j = 0; j < L; j++) {
      const [r, y] = profile[j];
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      uv.push(i / tess, j / (L - 1));
    }
  }
  for (let i = 0; i < tess; i++) {
    for (let j = 0; j < L - 1; j++) {
      const a = i * L + j, b = a + 1, c = a + L, d = c + 1;
      idx.push(a, b, c, b, d, c);
    }
  }
  const nrm = [];
  VertexData.ComputeNormals(pos, idx, nrm);
  const vd = new VertexData();
  vd.positions = pos; vd.indices = idx; vd.normals = nrm; vd.uvs = uv;
  const m = new Mesh(name, scene);
  vd.applyToMesh(m);
  return m;
}
