// Builds one hole's geometry from its Course: velvet fairway (mowing stripes, shading where it meets
// rails), bog and crystal lanes, plank (Course I) or moonstone (Course II) sides, rounded rails with
// posts, plank bridges, ponds, the cup and its flag.
import { Mesh, VertexData, StandardMaterial, Color3, MeshBuilder, TransformNode, Vector3 } from '@babylonjs/core';
import { CUP_R, WATER_DROP } from '../sim/course.js';
import { turfTex, plankTex, railWoodTex, stoneTex, bogTex, glassTex, flagTex } from './textures.js';
import { waterMaterial } from './env.js';

const c3 = (h) => Color3.FromHexString(h);

class Geo {
  constructor() { this.p = []; this.i = []; this.c = []; this.u = []; }
  v(x, y, z, u = 0, w = 0, col = [1, 1, 1]) { this.p.push(x, y, z); this.u.push(u, w); this.c.push(col[0], col[1], col[2], 1); return this.p.length / 3 - 1; }
  tri(a, b, c) { this.i.push(a, b, c); }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  mesh(name, scene, mat, { colors = true } = {}) {
    if (!this.i.length) return null;
    const m = new Mesh(name, scene);
    const vd = new VertexData(); vd.positions = this.p; vd.indices = this.i; vd.uvs = this.u;
    if (colors) vd.colors = this.c;
    const n = []; VertexData.ComputeNormals(this.p, this.i, n); vd.normals = n;
    vd.applyToMesh(m); m.material = mat; if (colors) m.useVertexColors = true;
    m.isPickable = false;
    return m;
  }
}

export function buildCourse(scene, course, theme, holeNo) {
  const night = theme === 'mere';
  const root = new TransformNode('hole', scene);
  const out = { root, meshes: [], casters: [], glow: [], mats: [] };
  const C = course;
  const pass = (k) => k && (k.t === 'floor' || k.t === 'ramp');
  const solidFrom = (x, z, y) => { const k = C.cellAt(x, z); return !k || k.t === 'void' || (k.t !== 'water' && C.cellSurface(k, x, z) > y + 0.07); };
  const base = night ? -0.62 : -0.36;

  // ---- materials (this hole only) ----
  const mat = (name, f) => { const m = new StandardMaterial(name, scene); f(m); out.mats.push(m); return m; };
  const turfM = mat('turf', (m) => { m.diffuseTexture = turfTex(scene); m.specularColor = new Color3(0.05, 0.06, 0.04); m.specularPower = 12; });
  const bogM = mat('bog', (m) => { m.diffuseTexture = bogTex(scene); m.specularColor = new Color3(0.02, 0.02, 0.02); });
  const glassM = mat('glass', (m) => { m.diffuseTexture = glassTex(scene); m.specularColor = new Color3(0.9, 0.9, 1); m.specularPower = 90; m.emissiveColor = c3('#3a2f7a'); });
  const sideM = mat('side', (m) => { m.diffuseTexture = night ? stoneTex(scene) : plankTex(scene); m.specularColor = new Color3(0.04, 0.04, 0.04); if (night) m.emissiveColor = new Color3(0.06, 0.06, 0.12); });
  const railM = mat('rail', (m) => { m.diffuseTexture = night ? stoneTex(scene) : railWoodTex(scene); m.specularColor = night ? new Color3(0.15, 0.15, 0.2) : new Color3(0.25, 0.18, 0.1); m.specularPower = 24; if (night) { m.diffuseColor = c3('#e6eef7'); m.emissiveColor = new Color3(0.08, 0.08, 0.14); } });
  const bridgeM = mat('bridge', (m) => { m.diffuseTexture = plankTex(scene); m.diffuseColor = c3('#d8b48a'); m.specularColor = new Color3(0.05, 0.04, 0.03); });

  // fairway colours: velvet moss with mowing stripes
  const turfA = night ? c3('#58a096') : c3('#93c463');
  const turfB = night ? c3('#4b8d84') : c3('#82b558');
  const turf = new Geo(), bog = new Geo(), glass = new Geo(), side = new Geo(), bridge = new Geo();
  const N = 4;
  const ao = (x, z, y) => {
    let n = 0; const o = 0.22;
    if (solidFrom(x + o, z, y)) n++; if (solidFrom(x - o, z, y)) n++; if (solidFrom(x, z + o, y)) n++; if (solidFrom(x, z - o, y)) n++;
    if (solidFrom(x + o, z + o, y)) n += 0.5; if (solidFrom(x - o, z - o, y)) n += 0.5; if (solidFrom(x - o, z + o, y)) n += 0.5; if (solidFrom(x + o, z - o, y)) n += 0.5;
    return 1 - Math.min(n, 4) * 0.075;
  };
  const isBridge = (k) => k.t === 'floor' && k.mat === 'turf' && ((wat(C.at(k.c - 1, k.r)) && wat(C.at(k.c + 1, k.r))) || (wat(C.at(k.c, k.r - 1)) && wat(C.at(k.c, k.r + 1))));
  const wat = (k) => k && k.t === 'water';

  for (const k of C.cells) {
    if (!pass(k)) continue;
    const [x0, z0] = C.bounds(k);
    const bridgeCell = isBridge(k);
    const g = k.mat === 'sand' ? bog : k.mat === 'crystal' ? glass : bridgeCell ? bridge : turf;
    const stripe = (C.rows - k.r) % 2 ? turfA : turfB;
    if (k === C.cupCell) { cupTop(turf, C, k, stripe, ao); continue; }
    const idx = [];
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) {
      const x = x0 + i / N, z = z0 + j / N;
      const y = C.cellSurface(k, Math.min(x0 + 0.9999, Math.max(x0, x)), Math.min(z0 + 0.9999, Math.max(z0, z)));
      const a = ao(x, z, y);
      const col = g === turf ? [stripe.r * a, stripe.g * a, stripe.b * a] : [a, a, a];
      const uv = bridgeCell ? [x * 0.5, z * 0.5] : [x * 0.45, z * 0.45];
      idx.push(g.v(x, y, z, uv[0], uv[1], col));
    }
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = idx[j * (N + 1) + i], b = a + 1, c = a + N + 2, d = a + N + 1; g.quad(a, b, c, d); }
  }

  // sides: wherever a cell drops to something lower (meadow, pond, lower green)
  const edges = [[0, -1, 'n'], [0, 1, 's'], [-1, 0, 'w'], [1, 0, 'e']];
  for (const k of C.cells) {
    if (!pass(k)) continue;
    const [x0, z0] = C.bounds(k);
    for (const [dc, dr, side0] of edges) {
      const nb = C.at(k.c + dc, k.r + dr);
      // edge endpoints (counter-clockwise seen from outside)
      let ax, az, bx, bz;
      if (side0 === 'n') { ax = x0 + 1; az = z0 + 1; bx = x0; bz = z0 + 1; }
      else if (side0 === 's') { ax = x0; az = z0; bx = x0 + 1; bz = z0; }
      else if (side0 === 'w') { ax = x0; az = z0 + 1; bx = x0; bz = z0; }
      else { ax = x0 + 1; az = z0; bx = x0 + 1; bz = z0 + 1; }
      const e = 0.0001;
      const yA = C.cellSurface(k, Math.min(x0 + 1 - e, Math.max(x0, ax)), Math.min(z0 + 1 - e, Math.max(z0, az)));
      const yB = C.cellSurface(k, Math.min(x0 + 1 - e, Math.max(x0, bx)), Math.min(z0 + 1 - e, Math.max(z0, bz)));
      let lowA, lowB;
      if (!nb || nb.t === 'void') { lowA = base; lowB = base; }
      else if (nb.t === 'water') { lowA = lowB = nb.h - WATER_DROP - 0.4; }
      else {
        const nx = ax + dc * 0.01, nz = az - dr * 0.01, mx = bx + dc * 0.01, mz = bz - dr * 0.01;
        lowA = C.cellSurface(nb, Math.min(nb.c + 1 - e, Math.max(nb.c, nx)), nz); lowB = C.cellSurface(nb, Math.min(nb.c + 1 - e, Math.max(nb.c, mx)), mz);
        lowA = C.surface(nx, nz); lowB = C.surface(mx, mz);
      }
      if (yA - lowA < 0.01 && yB - lowB < 0.01) continue;
      const L = Math.hypot(bx - ax, bz - az), U = (ax + az) * 0.5;
      const sh = [0.82, 0.82, 0.82], hi = [1, 1, 1];
      const a = side.v(ax, yA, az, U, yA * 0.9, hi), b = side.v(bx, yB, bz, U + L * 0.5, yB * 0.9, hi);
      const c = side.v(bx, Math.min(lowB, yB), bz, U + L * 0.5, lowB * 0.9, sh), d = side.v(ax, Math.min(lowA, yA), az, U, lowA * 0.9, sh);
      side.quad(a, d, c, b);
    }
  }

  const put = (g, name, m, shadow = true) => { const mesh = g.mesh(name, scene, m); if (mesh) { mesh.parent = root; mesh.receiveShadows = shadow; out.meshes.push(mesh); } return mesh; };
  put(turf, 'fairway', turfM); put(bog, 'bogmoss', bogM); put(bridge, 'bridge', bridgeM);
  const gl = put(glass, 'glassLane', glassM); if (gl) out.glow.push(gl);
  put(side, 'sides', sideM);

  // rails along every edge that meets the meadow
  const rails = buildRails(scene, C, root, railM, night, out);
  out.casters.push(...rails);

  // ponds
  const water = new Geo();
  for (const k of C.cells) {
    if (k.t !== 'water') continue;
    const [x0, z0] = C.bounds(k); const y = k.h - WATER_DROP;
    const a = water.v(x0, y, z0), b = water.v(x0 + 1, y, z0), c = water.v(x0 + 1, y, z0 + 1), d = water.v(x0, y, z0 + 1);
    water.quad(a, b, c, d);
  }
  if (water.i.length) {
    const wm = waterMaterial(scene, theme, 'pondMat'); out.mats.push(wm);
    const pond = water.mesh('ponds', scene, wm, { colors: false }); pond.parent = root; out.meshes.push(pond);
    // pond beds (dark) so the sides read as banks
  }

  // cup: dark shaft and a brass rim
  const cup = C.cup;
  const shaft = MeshBuilder.CreateCylinder('cupShaft', { diameter: CUP_R * 2, height: 0.3, tessellation: 24, cap: Mesh.NO_CAP, sideOrientation: Mesh.BACKSIDE }, scene);
  shaft.position.set(cup.x, cup.y - 0.15, cup.z);
  const shM = mat('cupShaftM', (m) => { m.diffuseColor = c3('#1b1712'); m.specularColor = Color3.Black(); m.emissiveColor = c3('#0c0a08'); });
  shaft.material = shM; shaft.parent = root;
  const bottom = MeshBuilder.CreateDisc('cupBottom', { radius: CUP_R, tessellation: 24 }, scene);
  bottom.rotation.x = Math.PI / 2; bottom.position.set(cup.x, cup.y - 0.29, cup.z); bottom.material = shM; bottom.parent = root;
  const rim = MeshBuilder.CreateTorus('cupRim', { diameter: CUP_R * 2 + 0.01, thickness: 0.022, tessellation: 28 }, scene);
  rim.position.set(cup.x, cup.y + 0.004, cup.z);
  rim.material = mat('rimM', (m) => { m.diffuseColor = night ? c3('#c9d6ef') : c3('#c99a3e'); m.specularColor = night ? c3('#ffffff') : c3('#ffe3a0'); m.specularPower = 48; });
  rim.parent = root;

  // flag: a twig pole and a stitched pennant that waves; it lifts out of the cup as the ball comes near
  const flag = new TransformNode('flag', scene); flag.parent = root; flag.position.set(cup.x, cup.y, cup.z);
  const pole = MeshBuilder.CreateCylinder('pole', { diameterTop: 0.025, diameterBottom: 0.035, height: 1.25, tessellation: 8 }, scene);
  pole.position.y = 0.55; pole.parent = flag;
  pole.material = mat('poleM', (m) => { m.diffuseColor = night ? c3('#e8ecf6') : c3('#6b4a2b'); m.specularColor = new Color3(0.2, 0.2, 0.2); });
  const knob = MeshBuilder.CreateSphere('knob', { diameter: 0.07, segments: 8 }, scene); knob.position.y = 1.19; knob.parent = flag;
  knob.material = rim.material;
  const cloth = MeshBuilder.CreateGround('pennant', { width: 0.5, height: 0.34, subdivisionsX: 10, subdivisionsY: 4, updatable: true }, scene);
  cloth.rotation.x = -Math.PI / 2; cloth.position.set(0.26, 1.0, 0); cloth.parent = flag;
  const fm = mat('pennantM', (m) => { m.diffuseTexture = flagTex(scene, holeNo, night); m.backFaceCulling = false; m.specularColor = new Color3(0.05, 0.05, 0.05); if (night) m.emissiveColor = new Color3(0.25, 0.22, 0.4); });
  cloth.material = fm;
  const base0 = cloth.getVerticesData('position').slice();
  out.flag = flag; out.casters.push(pole, cloth);
  let lift = 0;
  out.update = (t, ballDist) => {
    const p = base0.slice();
    for (let i = 0; i < p.length; i += 3) {
      const u = (p[i] + 0.25) / 0.5;
      p[i + 1] = Math.sin(t * 5.2 - u * 4.2) * 0.05 * u + Math.sin(t * 2.1 + p[i + 2] * 6) * 0.012 * u;
    }
    cloth.updateVerticesData('position', p);
    const want = ballDist < 1.3 ? 1 : 0;
    lift += (want - lift) * 0.08;
    flag.position.y = cup.y + lift * 0.55;
    flag.rotation.y = Math.sin(t * 0.7) * 0.15 + 0.6;
  };

  for (const m of out.meshes) m.freezeWorldMatrix();
  return out;
}

// the cup cell: a turf square with a round hole cut in the middle
function cupTop(g, C, k, stripe, ao) {
  const [x0, z0] = C.bounds(k); const y = k.h, cx = C.cup.x, cz = C.cup.z;
  const S = 32, ring = [], outer = [];
  for (let i = 0; i < S; i++) {
    const a = (i / S) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    const t = Math.min((dx > 0 ? (x0 + 1 - cx) / dx : dx < 0 ? (x0 - cx) / dx : 1e9), (dz > 0 ? (z0 + 1 - cz) / dz : dz < 0 ? (z0 - cz) / dz : 1e9));
    const ox = cx + dx * t, oz = cz + dz * t;
    const col = (x, z) => { const s = ao(x, z, y); return [stripe.r * s, stripe.g * s, stripe.b * s]; };
    ring.push(g.v(cx + dx * CUP_R, y, cz + dz * CUP_R, (cx + dx * CUP_R) * 0.45, (cz + dz * CUP_R) * 0.45, col(cx, cz)));
    outer.push(g.v(ox, y, oz, ox * 0.45, oz * 0.45, col(ox, oz)));
  }
  for (let i = 0; i < S; i++) { const j = (i + 1) % S; g.quad(ring[i], outer[i], outer[j], ring[j]); }
}

// rounded rails (Course I wood, Course II chamfered moonstone kerbs) on every meadow edge
function buildRails(scene, C, root, railM, night, out) {
  const pass = (k) => k && (k.t === 'floor' || k.t === 'ramp');
  const voidAt = (c, r) => { const k = C.at(c, r); return !k || k.t === 'void'; };
  // collect unit edges: horizontal (along x) at z-line, vertical (along z) at x-line, with outward normal
  const runs = [];
  const hs = new Map(), vs = new Map();
  for (const k of C.cells) {
    if (!pass(k)) continue;
    const [x0, z0] = C.bounds(k);
    if (voidAt(k.c, k.r - 1)) push(hs, `${z0 + 1}|1`, x0, k);
    if (voidAt(k.c, k.r + 1)) push(hs, `${z0}|-1`, x0, k);
    if (voidAt(k.c - 1, k.r)) push(vs, `${x0}|-1`, z0, k);
    if (voidAt(k.c + 1, k.r)) push(vs, `${x0 + 1}|1`, z0, k);
  }
  function push(map, key, s, k) { if (!map.has(key)) map.set(key, []); map.get(key).push({ s, k }); }
  for (const [map, horiz] of [[hs, true], [vs, false]]) {
    for (const [key, list] of map) {
      const [line, n] = key.split('|').map(Number);
      list.sort((a, b) => a.s - b.s);
      let cur = null;
      for (const e of list) {
        if (cur && Math.abs(e.s - cur.end) < 1e-6) { cur.cells.push(e.k); cur.end = e.s + 1; }
        else { cur = { horiz, line, n, start: e.s, end: e.s + 1, cells: [e.k] }; runs.push(cur); }
      }
    }
  }
  const W = 0.15, Hh = night ? 0.17 : 0.16;
  // profile across the rail (o = outward offset from the inner face, y up)
  const prof = [];
  prof.push([0, -0.08]);
  if (night) { prof.push([0, Hh - 0.03], [0.03, Hh], [W - 0.03, Hh], [W, Hh - 0.03]); }
  else { for (let i = 0; i <= 6; i++) { const a = Math.PI - (i / 6) * Math.PI; prof.push([W / 2 + Math.cos(a) * W / 2, Hh - W / 2 + Math.sin(a) * W / 2]); } }
  prof.push([W, -0.08]);
  const meshes = [];
  const g = new Geo();
  const posts = [];
  for (const r of runs) {
    const pts = [];
    for (let s = r.start; s <= r.end + 1e-6; s += 0.5) {
      const x = r.horiz ? s : r.line, z = r.horiz ? r.line : s;
      // height: the fairway surface just inside the edge
      const ix = r.horiz ? Math.min(Math.max(s, r.start + 0.001), r.end - 0.001) : r.line - r.n * 0.01;
      const iz = r.horiz ? r.line - r.n * 0.01 : Math.min(Math.max(s, r.start + 0.001), r.end - 0.001);
      pts.push([x, C.surface(ix, iz), z]);
    }
    const nx = r.horiz ? 0 : r.n, nz = r.horiz ? r.n : 0;
    const rings = pts.map(([x, y, z], i) => prof.map(([o, py]) => g.v(x + nx * o, y + py, z + nz * o, i * 0.5, (o + py) * 2)));
    for (let i = 0; i < rings.length - 1; i++) {
      for (let j = 0; j < prof.length - 1; j++) {
        const a = rings[i][j], b = rings[i][j + 1], c = rings[i + 1][j + 1], d = rings[i + 1][j];
        if ((r.horiz ? 1 : -1) * r.n > 0) g.quad(a, b, c, d); else g.quad(a, d, c, b);
      }
    }
    posts.push([pts[0][0] + nx * W / 2, pts[0][1], pts[0][2] + nz * W / 2], [pts[pts.length - 1][0] + nx * W / 2, pts[pts.length - 1][1], pts[pts.length - 1][2] + nz * W / 2]);
  }
  const rail = g.mesh('rails', scene, railM, { colors: false });
  if (rail) { rail.parent = root; rail.receiveShadows = true; meshes.push(rail); out.meshes.push(rail); }
  // posts at every run end (corners share one)
  const uniq = [];
  for (const p of posts) if (!uniq.some((q) => Math.hypot(q[0] - p[0], q[2] - p[2]) < 0.2)) uniq.push(p);
  if (uniq.length) {
    let proto;
    if (night) {
      const b = MeshBuilder.CreateBox('postB', { width: 0.21, depth: 0.21, height: 0.26 }, scene); b.position.y = 0.05;
      const cap = MeshBuilder.CreateCylinder('postC', { diameterTop: 0, diameterBottom: 0.26, height: 0.1, tessellation: 4 }, scene); cap.position.y = 0.23; cap.rotation.y = Math.PI / 4;
      proto = Mesh.MergeMeshes([b, cap], true, true);
    } else {
      const b = MeshBuilder.CreateCylinder('postB', { diameter: 0.19, height: 0.26, tessellation: 12 }, scene); b.position.y = 0.05;
      const cap = MeshBuilder.CreateSphere('postC', { diameter: 0.2, segments: 8, slice: 0.5 }, scene); cap.position.y = 0.18;
      const band = MeshBuilder.CreateTorus('postT', { diameter: 0.19, thickness: 0.025, tessellation: 14 }, scene); band.position.y = 0.17;
      proto = Mesh.MergeMeshes([b, cap, band], true, true);
    }
    proto.name = 'railPosts'; proto.material = railM; proto.parent = root; proto.receiveShadows = true;
    const buf = new Float32Array(uniq.length * 16);
    uniq.forEach((p, i) => {
      const m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, p[0], p[1], p[2], 1];
      buf.set(m, i * 16);
    });
    proto.thinInstanceSetBuffer('matrix', buf, 16, true);
    meshes.push(proto); out.meshes.push(proto);
  }
  return meshes;
}

export function disposeCourse(out) {
  out.root.dispose(false, false);
  for (const m of out.mats) m.dispose(false, false);
}

export const tmpV = new Vector3();
