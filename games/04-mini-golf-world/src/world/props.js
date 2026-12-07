// Scenery around a hole, all thin-instanced: layered-canopy trees, toadstools, ferns, flowers, rocks,
// lanterns (Course I); willows, glowing crystal clusters, moonstone ruins (Course II); lily pads and a
// frog on the ponds. Prototypes are built once per course theme.
import { Mesh, MeshBuilder, StandardMaterial, Color3, VertexData, TransformNode, Matrix, Quaternion, Vector3 } from '@babylonjs/core';
import { barkTex } from './textures.js';

const c3 = (h) => Color3.FromHexString(h);
let rs = 1;
const rnd = () => { rs = (rs * 16807) % 2147483647; return rs / 2147483647; };
const rr = (a, b) => a + rnd() * (b - a);

function paint(mesh, top, bottom = top, jitter = 0) {
  const pos = mesh.getVerticesData('position');
  let y0 = Infinity, y1 = -Infinity;
  for (let i = 1; i < pos.length; i += 3) { y0 = Math.min(y0, pos[i]); y1 = Math.max(y1, pos[i]); }
  const a = c3(top), b = c3(bottom), col = [];
  for (let i = 0; i < pos.length; i += 3) {
    const t = y1 > y0 ? (pos[i + 1] - y0) / (y1 - y0) : 1, j = 1 + (rnd() - 0.5) * jitter;
    col.push((b.r + (a.r - b.r) * t) * j, (b.g + (a.g - b.g) * t) * j, (b.b + (a.b - b.b) * t) * j, 1);
  }
  mesh.setVerticesData('color', col);
  return mesh;
}
function lumpy(mesh, amt) {
  const pos = mesh.getVerticesData('position');
  const seen = new Map();
  for (let i = 0; i < pos.length; i += 3) {
    const k = `${pos[i].toFixed(3)},${pos[i + 1].toFixed(3)},${pos[i + 2].toFixed(3)}`;
    if (!seen.has(k)) seen.set(k, 1 + (rnd() - 0.5) * amt);
    const f = seen.get(k); pos[i] *= f; pos[i + 1] *= f; pos[i + 2] *= f;
  }
  mesh.setVerticesData('position', pos);
  const n = []; VertexData.ComputeNormals(pos, mesh.getIndices(), n); mesh.setVerticesData('normal', n);
  return mesh;
}
const merge = (name, parts, mat) => { const m = Mesh.MergeMeshes(parts, true, true); m.name = name; m.material = mat; m.isPickable = false; m.setEnabled(false); return m; };

export class Props {
  constructor(scene, theme) {
    this.scene = scene; this.theme = theme; this.night = theme === 'mere';
    this.protos = {}; this.mats = [];
    rs = this.night ? 777 : 333;
    const vc = (name, f) => { const m = new StandardMaterial(name, scene); m.specularColor = new Color3(0.04, 0.04, 0.04); f && f(m); this.mats.push(m); return m; };
    this.mVC = vc('propVC');
    this.mGlow = vc('propGlow', (m) => { m.emissiveColor = new Color3(0.34, 0.27, 0.56); });
    this.mBark = vc('propBark', (m) => { m.diffuseTexture = barkTex(scene); });
    this.mLantern = vc('lanternGlow', (m) => { m.emissiveColor = this.night ? c3('#c9b4ff') : c3('#ffcf7a'); m.disableLighting = true; });
    this.build();
  }

  build() {
    const s = this.scene, N = this.night, P = this.protos;
    // trees: trunk + three lumpy canopy blobs with a painted light-to-shade gradient
    const tree = (name, top, bot, tall) => {
      const trunk = MeshBuilder.CreateCylinder('t', { diameterTop: 0.22, diameterBottom: 0.42, height: tall, tessellation: 8 }, s); trunk.position.y = tall / 2;
      paint(trunk, N ? '#4c4a63' : '#6b4b33', N ? '#2a2838' : '#3d2a1d', 0.1);
      const parts = [trunk];
      const blobs = [[0, tall + 0.6, 0, 1.9], [0.7, tall + 0.1, 0.3, 1.4], [-0.6, tall + 0.25, -0.35, 1.5], [0.1, tall + 1.3, -0.1, 1.3]];
      for (const [x, y, z, d] of blobs) {
        const b = MeshBuilder.CreateSphere('b', { diameter: d, segments: 7 }, s);
        lumpy(b, 0.16); b.scaling.y = 0.82; b.position.set(x, y, z); b.bakeCurrentTransformIntoVertices();
        paint(b, top, bot, 0.12); parts.push(b);
      }
      return merge(name, parts, this.mVC);
    };
    P.treeA = N ? tree('willowA', '#7fa6cf', '#1d3a4c', 2.2) : tree('oakA', '#d4cf6e', '#3f6b2c', 2.0);
    P.treeB = N ? tree('willowB', '#b9a2f0', '#3a2d6e', 2.6) : tree('blossom', '#ffd1e3', '#c9708f', 1.8);
    // far tree line: a single soft blob on a stick
    const far = MeshBuilder.CreateSphere('far', { diameter: 2, segments: 5 }, s); far.scaling.y = 1.4; far.position.y = 1.6; far.bakeCurrentTransformIntoVertices();
    paint(far, N ? '#33406e' : '#8fa35d', N ? '#151a33' : '#4e6b35', 0.1);
    P.far = merge('farTree', [far], this.mVC);

    // toadstool: lathed stem, domed cap, cream spots
    const toad = (name, cap, capDark, glow) => {
      const stem = MeshBuilder.CreateLathe('st', { shape: [new Vector3(0.12, 0, 0), new Vector3(0.09, 0.3, 0), new Vector3(0.1, 0.55, 0), new Vector3(0.0, 0.6, 0)], tessellation: 12 }, s);
      paint(stem, '#f4ead2', '#cbb994', 0.05);
      const capM = MeshBuilder.CreateSphere('cap', { diameter: 0.7, segments: 12, slice: 0.5 }, s); capM.scaling.y = 0.6; capM.position.y = 0.52; capM.bakeCurrentTransformIntoVertices();
      paint(capM, cap, capDark, 0.06);
      const parts = [stem, capM];
      for (let i = 0; i < 7; i++) {
        const a = rnd() * Math.PI * 2, r = rr(0.08, 0.28), y = 0.52 + Math.sqrt(Math.max(0, 0.35 * 0.35 - r * r)) * 0.6;
        const sp = MeshBuilder.CreateSphere('sp', { diameter: rr(0.06, 0.1), segments: 4 }, s); sp.scaling.y = 0.35; sp.position.set(Math.cos(a) * r, y, Math.sin(a) * r); sp.bakeCurrentTransformIntoVertices();
        paint(sp, '#fff6e2'); parts.push(sp);
      }
      return merge(name, parts, glow ? this.mGlow : this.mVC);
    };
    P.toadA = N ? toad('glowcapA', '#b59cff', '#5b43a8', true) : toad('toadA', '#e8586f', '#a1324a');
    P.toadB = N ? toad('glowcapB', '#8fd6ff', '#3d6fb0', true) : toad('toadB', '#f2c14e', '#c98b2a');

    // fern / grass tuft
    const tuft = [];
    for (let i = 0; i < 7; i++) {
      const b = MeshBuilder.CreateCylinder('bl', { diameterTop: 0, diameterBottom: 0.06, height: rr(0.25, 0.42), tessellation: 3 }, s);
      b.position.y = 0.15; b.rotation.z = rr(0.25, 0.6); b.rotation.y = (i / 7) * Math.PI * 2; b.bakeCurrentTransformIntoVertices(); tuft.push(b);
    }
    tuft.forEach((b) => paint(b, N ? '#7fb3a8' : '#a9cf62', N ? '#1f3d3a' : '#3f6b2c'));
    P.tuft = merge('tuft', tuft, this.mVC);
    // flowers
    const flower = (name, col) => {
      const st = MeshBuilder.CreateCylinder('fs', { diameter: 0.015, height: 0.22, tessellation: 4 }, s); st.position.y = 0.11; paint(st, '#5d8a3a');
      const parts = [st];
      for (let i = 0; i < 5; i++) { const p = MeshBuilder.CreateSphere('pt', { diameter: 0.06, segments: 4 }, s); p.scaling.set(1, 0.4, 0.6); const a = (i / 5) * Math.PI * 2; p.position.set(Math.cos(a) * 0.035, 0.23, Math.sin(a) * 0.035); p.rotation.y = -a; p.bakeCurrentTransformIntoVertices(); paint(p, col); parts.push(p); }
      const c = MeshBuilder.CreateSphere('fc', { diameter: 0.035, segments: 4 }, s); c.position.y = 0.235; paint(c, '#f2c14e'); parts.push(c);
      return merge(name, parts, N ? this.mGlow : this.mVC);
    };
    P.flA = flower('flowerA', N ? '#c8b6ff' : '#f7a6c8');
    P.flB = flower('flowerB', N ? '#9fe3ff' : '#fff4dd');
    P.flC = flower('flowerC', N ? '#f7a6c8' : '#b59cff');
    // rocks
    const rock = MeshBuilder.CreateIcoSphere('rock', { radius: 0.3, subdivisions: 1 }, s); lumpy(rock, 0.45); rock.scaling.y = 0.6; rock.bakeCurrentTransformIntoVertices();
    paint(rock, N ? '#c7d3e3' : '#a39c8c', N ? '#59657e' : '#5c5a4c', 0.15);
    P.rock = merge('rock', [rock], this.mVC);
    // lantern on a crooked post
    const lp = MeshBuilder.CreateCylinder('lp', { diameter: 0.06, height: 1.3, tessellation: 6 }, s); lp.position.y = 0.65; paint(lp, '#4a3626');
    const arm = MeshBuilder.CreateCylinder('la', { diameter: 0.04, height: 0.35, tessellation: 5 }, s); arm.rotation.z = Math.PI / 2; arm.position.set(0.15, 1.25, 0); arm.bakeCurrentTransformIntoVertices(); paint(arm, '#4a3626');
    P.lanternPost = merge('lanternPost', [lp, arm], this.mVC);
    const lb = MeshBuilder.CreateSphere('lb', { diameter: 0.2, segments: 8 }, s); lb.scaling.y = 1.25; lb.position.set(0.3, 1.1, 0); lb.bakeCurrentTransformIntoVertices();
    P.lanternGlow = merge('lanternGlow', [lb], this.mLantern);

    if (N) {
      // crystal cluster: hex prisms with pointed tips
      const parts = [];
      for (let i = 0; i < 6; i++) {
        const h = rr(0.5, 1.4), d = rr(0.14, 0.28);
        const pr = MeshBuilder.CreateCylinder('cp', { diameter: d, height: h, tessellation: 6 }, s); pr.position.y = h / 2;
        const tip = MeshBuilder.CreateCylinder('ct', { diameterTop: 0, diameterBottom: d, height: d * 1.2, tessellation: 6 }, s); tip.position.y = h + d * 0.6;
        const m = Mesh.MergeMeshes([pr, tip], true); m.rotation.set(rr(-0.5, 0.5), rnd() * 6, rr(-0.5, 0.5)); m.position.set(rr(-0.2, 0.2), 0, rr(-0.2, 0.2)); m.bakeCurrentTransformIntoVertices();
        paint(m, '#efe6ff', '#7b5cd6'); parts.push(m);
      }
      P.crystal = merge('crystals', parts, this.mGlow);
      // moonstone ruin: broken arch on two columns
      const col = (x, h) => { const c = MeshBuilder.CreateCylinder('rc', { diameter: 0.45, height: h, tessellation: 10 }, s); c.position.set(x, h / 2, 0); paint(c, '#e1e9f4', '#7d8aa3', 0.08); return c; };
      const capA = MeshBuilder.CreateBox('rb', { width: 0.6, height: 0.16, depth: 0.6 }, s); capA.position.set(-1, 2.6, 0); paint(capA, '#e1e9f4');
      const arch = MeshBuilder.CreateTorus('ra', { diameter: 2, thickness: 0.32, tessellation: 18, arc: 0.36 }, s);
      arch.rotation.x = Math.PI / 2; arch.position.set(0, 2.6, 0); arch.bakeCurrentTransformIntoVertices(); paint(arch, '#eef3fa', '#aab6cc');
      P.ruin = merge('ruinArch', [col(-1, 2.6), col(1, 1.5), capA, arch], this.mVC);
      const frag = MeshBuilder.CreateCylinder('rf', { diameter: 0.45, height: 0.9, tessellation: 10 }, s); frag.position.y = 0.45; paint(frag, '#dfe7f2', '#7d8aa3', 0.1);
      P.column = merge('ruinColumn', [frag], this.mVC);
    }
    // lily pad (notched disc) and a frog
    const pad = MeshBuilder.CreateDisc('pad', { radius: 0.22, tessellation: 14, arc: 0.9 }, s); pad.rotation.x = Math.PI / 2; pad.bakeCurrentTransformIntoVertices(); paint(pad, N ? '#4f8a7a' : '#7fb05a');
    P.pad = merge('lilypad', [pad], this.mVC); P.pad.material = this.mVC;
    const fb = MeshBuilder.CreateSphere('fb', { diameter: 0.22, segments: 8 }, s); fb.scaling.set(1, 0.6, 1.15); fb.position.y = 0.07; fb.bakeCurrentTransformIntoVertices(); paint(fb, '#8fc15a', '#4f7d2f');
    const eyes = [];
    for (const sx of [-1, 1]) { const e = MeshBuilder.CreateSphere('fe', { diameter: 0.07, segments: 6 }, s); e.position.set(sx * 0.05, 0.15, 0.07); paint(e, '#f5f0d8'); const p = MeshBuilder.CreateSphere('fp', { diameter: 0.035, segments: 4 }, s); p.position.set(sx * 0.05, 0.155, 0.1); paint(p, '#1c1a14'); eyes.push(e, p); }
    P.frog = merge('frog', [fb, ...eyes], this.mVC);
  }

  // scatter scenery around a course; returns { root, casters, glow, update }
  scatter(C, seedN) {
    rs = 1000 + seedN * 97;
    const s = this.scene, N = this.night, P = this.protos;
    const root = new TransformNode('scenery', s);
    const lists = {};
    const add = (k, x, y, z, sc = 1, ry = rnd() * 6.28, sy = sc) => { (lists[k] = lists[k] || []).push(Matrix.Compose(new Vector3(sc, sy, sc), Quaternion.RotationYawPitchRoll(ry, 0, 0), new Vector3(x, y, z))); };
    const pass = (k) => k && k.t !== 'void';
    const cells = C.cells.filter(pass);
    const distCourse = (x, z) => { let d = 1e9; for (const k of cells) { const [x0, z0] = C.bounds(k); const dx = Math.max(x0 - x, 0, x - x0 - 1), dz = Math.max(z0 - z, 0, z - z0 - 1); d = Math.min(d, Math.hypot(dx, dz)); } return d; };
    const cx = C.cols / 2, cz = C.rows / 2, R0 = Math.hypot(C.cols, C.rows) / 2;
    const gy = N ? -0.48 : -0.36;
    const taken = [];
    const [teeX, teeZ] = C.center(C.tee);
    const free = (x, z, r) => !taken.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r) && (r < 0.25 || Math.hypot(x - teeX, z - teeZ) > 3.6);
    const tryPlace = (minD, maxD, r, n, fn, maxR = R0 + 16) => {
      for (let i = 0, ok = 0; i < n * 30 && ok < n; i++) {
        const a = rnd() * Math.PI * 2, rad = rr(0, maxR);
        const x = cx + Math.cos(a) * rad, z = cz + Math.sin(a) * rad;
        const d = distCourse(x, z);
        if (d < minD || d > maxD || !free(x, z, r)) continue;
        taken.push([x, z, r]); fn(x, z, d); ok++;
      }
    };
    if (N) {
      // Course II stands in a lake: stone islets carry the scenery
      tryPlace(0.5, 2.6, 0.35, 16, (x, z) => add('crystal', x, gy + 0.05, z, rr(0.5, 1.1)));
      tryPlace(0.6, 3.5, 0.4, 10, (x, z) => add('rock', x, gy + 0.02, z, rr(0.8, 1.8)));
      tryPlace(0.4, 2.0, 0.2, 14, (x, z) => add('toadA', x, gy, z, rr(0.35, 0.6)));
      tryPlace(4.5, 9, 1.6, 4, (x, z) => add('ruin', x, gy, z, rr(0.9, 1.3)));
      tryPlace(2.5, 8, 0.6, 8, (x, z) => add('column', x, gy, z, rr(0.8, 1.6), rnd() * 6, rr(0.6, 2.2)));
      tryPlace(5.5, 14, 1.6, 14, (x, z) => add(rnd() > 0.5 ? 'treeA' : 'treeB', x, gy, z, rr(0.9, 1.5)), R0 + 18);
      tryPlace(4, 10, 0.8, 6, (x, z) => add('crystal', x, gy, z, rr(1.4, 2.6)), R0 + 12);
    } else {
      // meadow next to the rails: flowers, tufts, small toadstools, stones
      tryPlace(0.35, 2.8, 0.12, 70, (x, z) => add(['flA', 'flB', 'flC'][Math.floor(rnd() * 3)], x, gy, z, rr(0.8, 1.3)));
      tryPlace(0.35, 3.5, 0.18, 50, (x, z) => add('tuft', x, gy, z, rr(0.8, 1.5)));
      tryPlace(0.5, 3.0, 0.3, 10, (x, z) => add(rnd() > 0.4 ? 'toadA' : 'toadB', x, gy, z, rr(0.35, 0.75)));
      tryPlace(0.6, 3.5, 0.4, 8, (x, z) => add('rock', x, gy, z, rr(0.6, 1.4)));
      // landmarks: giant toadstools and lanterns, trees further out
      tryPlace(3.2, 7, 1.2, 4, (x, z) => add(rnd() > 0.5 ? 'toadA' : 'toadB', x, gy, z, rr(2.6, 4.2)));
      tryPlace(5.5, 16, 1.7, 22, (x, z) => add(rnd() > 0.3 ? 'treeA' : 'treeB', x, gy, z, rr(0.9, 1.6)), R0 + 20);
    }
    tryPlace(1.0, 2.2, 0.3, N ? 3 : 4, (x, z) => add('lanternPost', x, gy, z, 1, rnd() * 6));
    // lantern glows must share the post's yaw: rebuild them from the post matrices
    if (lists.lanternPost) lists.lanternGlow = lists.lanternPost.map((m) => m.clone());
    // far tree line
    for (let i = 0; i < 70; i++) { const a = (i / 70) * Math.PI * 2 + rnd() * 0.05, R = R0 + rr(22, 34); add('far', cx + Math.cos(a) * R, gy, cz + Math.sin(a) * R, rr(1.6, 3.2), 0, rr(1.6, 3.8)); }
    // ponds: lily pads + a frog
    const water = C.cells.filter((k) => k.t === 'water');
    let frog = null;
    water.forEach((k, i) => {
      if (rnd() < 0.55) { const [x0, z0] = C.bounds(k); const y = k.h - 0.2 + 0.01; add('pad', x0 + rr(0.25, 0.75), y, z0 + rr(0.25, 0.75), rr(0.8, 1.3)); if (!frog && i > 1 && !N) frog = [x0 + 0.5, y, z0 + 0.5]; }
    });

    const casters = [], glow = [], meshes = [];
    for (const [k, mats] of Object.entries(lists)) {
      const proto = P[k]; if (!proto || !mats.length) continue;
      const m = proto.clone(k + 'Inst'); m.makeGeometryUnique(); m.setEnabled(true); m.parent = root;
      const buf = new Float32Array(mats.length * 16); mats.forEach((mm, i) => mm.copyToArray(buf, i * 16));
      m.thinInstanceSetBuffer('matrix', buf, 16, true);
      m.receiveShadows = !k.startsWith('far');
      m.alwaysSelectAsActiveMesh = true;
      meshes.push(m);
      if (['treeA', 'treeB', 'toadA', 'toadB', 'ruin', 'column', 'crystal', 'lanternPost'].includes(k)) casters.push(m);
      if (['lanternGlow', 'crystal'].includes(k)) glow.push(m);
    }
    let frogMesh = null;
    if (frog) { frogMesh = P.frog.clone('frogInst'); frogMesh.setEnabled(true); frogMesh.parent = root; frogMesh.position.set(...frog); frogMesh.rotation.y = rnd() * 6; }
    let hop = 0;
    return {
      root, casters, glow, meshes,
      splash: () => { hop = 1; },
      update: (t, dt) => {
        if (!frogMesh) return;
        hop = Math.max(0, hop - dt * 1.6);
        frogMesh.position.y = frog[1] + Math.sin(hop * Math.PI) * 0.35;
        frogMesh.scaling.y = 1 + Math.sin(t * 3) * 0.04;
      },
    };
  }

  dispose() { for (const p of Object.values(this.protos)) p.dispose(); for (const m of this.mats) m.dispose(); }
}
