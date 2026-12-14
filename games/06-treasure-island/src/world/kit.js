// Gullwing Isle mesh kit: material library and shape helpers (rounded rocks, palms, leaves,
// planks, lathe shapes). Every material here belongs to this game only.
import { StandardMaterial, Color3, MeshBuilder, Mesh, VertexData, Vector3 } from '@babylonjs/core';

const C = (h) => Color3.FromHexString(h);

export function makeMaterials(scene, T) {
  const M = {};
  const std = (name, { col = '#ffffff', tex = null, emis = null, spec = 0.05, specPow = 32, alpha = false, back = true, uv = 1 } = {}) => {
    const m = new StandardMaterial(name, scene);
    m.diffuseColor = C(col);
    if (tex) { m.diffuseTexture = tex; if (uv !== 1) { /* shared textures: scale via mesh uvs */ } }
    m.specularColor = new Color3(spec, spec, spec); m.specularPower = specPow;
    m.emissiveColor = emis ? C(emis) : new Color3(0.05, 0.04, 0.03);
    if (alpha) { m.useAlphaFromDiffuseTexture = true; m.diffuseTexture.hasAlpha = true; }
    m.backFaceCulling = back;
    M[name] = m; return m;
  };
  std('wood', { tex: T.planks, col: '#ffffff' });
  std('woodDark', { col: '#6e4a2c' });
  std('bamboo', { tex: T.bamboo });
  std('rope', { tex: T.rope });
  std('rock', { tex: T.rock, col: '#c7bcae' });
  std('rockDark', { tex: T.rock, col: '#7b7068', emis: '#0b0907' });
  std('trunk', { tex: T.trunk });
  std('frond', { tex: T.frond, alpha: true, back: false, emis: '#0c2412' });
  std('chest', { tex: T.chest });
  std('stone', { tex: T.stone });
  std('thatch', { col: '#d9b45f', emis: '#2a1d08' });
  std('coral', { col: '#ff7a59', emis: '#3a1408' });
  std('lagoon', { col: '#1fc8c8', emis: '#06393a' });
  std('deep', { col: '#0e4d73' });
  std('sail', { col: '#f4ead2', back: false, emis: '#2b2618' });
  std('iron', { col: '#3d4148', spec: 0.5, specPow: 24 });
  std('gold', { col: '#ffc53d', spec: 0.9, specPow: 48, emis: '#5a3a00' });
  std('silver', { col: '#d6dde6', spec: 1, specPow: 64, emis: '#2e3540' });
  std('bronze', { col: '#c9803d', spec: 0.8, specPow: 40, emis: '#3a1d06' });
  std('tiki', { col: '#a86a3a', tex: T.trunk, emis: '#1a0d04' });
  std('leaf', { col: '#2e9e5b', emis: '#0b2a14' });
  std('grass', { col: '#6dbb4f', emis: '#1a3a12', back: false });
  std('coconut', { col: '#6b4126' });
  std('fire', { col: '#ffb347', emis: '#ff7a1a' }); M.fire.disableLighting = true;
  std('ember', { col: '#ffd27a', emis: '#ffaa33' }); M.ember.disableLighting = true;
  std('crab', { col: '#ff5a3c', spec: 0.4, emis: '#40100a' });
  std('black', { col: '#20232a', spec: 0.3 });
  std('white', { col: '#ffffff', emis: '#555555' });
  std('xmark', { col: '#e8402c', emis: '#4a0f06' });
  std('cave', { tex: T.rock, col: '#8e8378', back: false });
  std('mural', { col: '#f3e2bd', emis: '#2a2214' });
  return M;
}

// a lumpy, rounded rock: displaced icosphere
export function rockMesh(name, scene, r, seed = 0, flat = 0.75) {
  const m = MeshBuilder.CreateIcoSphere(name, { radius: r, subdivisions: r > 1.6 ? 4 : 3, flat: false, updatable: true }, scene);
  const pos = m.getVerticesData('position');
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i], y = pos[i + 1], z = pos[i + 2];
    const n = 1 + 0.16 * Math.sin(x * 3.1 / r + seed) * Math.cos(z * 2.7 / r + seed * 1.3) + 0.08 * Math.sin(y * 5 / r + seed * 2);
    pos[i] = x * n; pos[i + 1] = y * n * flat; pos[i + 2] = z * n * (0.9 + (seed % 3) * 0.06);
  }
  m.updateVerticesData('position', pos);
  const idx = m.getIndices(), nr = [];
  VertexData.ComputeNormals(pos, idx, nr);
  m.updateVerticesData('normal', nr);
  return m;
}

// a palm frond crown: N leaf strips arching out and drooping, uv u along the leaf
export function crownMesh(name, scene, leaves = 9, len = 3.4, seed = 0) {
  const pos = [], uv = [], idx = [], SEG = 7;
  for (let l = 0; l < leaves; l++) {
    const a = l / leaves * Math.PI * 2 + seed + (l % 2) * 0.2;
    const lift = 0.55 + ((l * 37 + seed * 10) % 7) / 20;
    const L = len * (0.85 + ((l * 13) % 5) / 18);
    const dir = new Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new Vector3(-dir.z, 0, dir.x);
    const base = pos.length / 3;
    for (let s = 0; s <= SEG; s++) {
      const t = s / SEG;
      const y = Math.sin(t * Math.PI * 0.9) * lift - t * t * 1.25;
      const c = dir.scale(t * L).add(new Vector3(0, y, 0));
      const w = 0.62 * Math.sin(Math.PI * Math.min(1, t * 1.05 + 0.06)) + 0.06;
      const tilt = new Vector3(0, w * 0.35, 0);
      const pL = c.add(side.scale(w)).subtract(tilt), pR = c.subtract(side.scale(w)).subtract(tilt);
      pos.push(pL.x, pL.y, pL.z, pR.x, pR.y, pR.z);
      uv.push(t * 0.96 + 0.02, 1, t * 0.96 + 0.02, 0);
      if (s < SEG) { const k = base + s * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
    }
  }
  const nr = []; VertexData.ComputeNormals(pos, idx, nr);
  // leaves are lit from above whichever side we see
  for (let i = 1; i < nr.length; i += 3) nr[i] = Math.abs(nr[i]) * 0.6 + 0.4;
  const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.uvs = uv; vd.normals = nr;
  const m = new Mesh(name, scene); vd.applyToMesh(m); return m;
}

// curved trunk as a tube; returns { mesh, top } (top = local crown position)
export function trunkMesh(name, scene, h = 6, bend = 1.2, seed = 0) {
  const path = [];
  for (let i = 0; i <= 10; i++) { const t = i / 10; path.push(new Vector3(Math.sin(seed) * bend * t * t, h * t, Math.cos(seed) * bend * t * t)); }
  const m = MeshBuilder.CreateTube(name, { path, radiusFunction: (i) => 0.3 - i * 0.012, tessellation: 9, cap: Mesh.NO_CAP }, scene);
  const uvs = m.getVerticesData('uv'); for (let i = 1; i < uvs.length; i += 2) uvs[i] *= 6; m.setVerticesData('uv', uvs);
  return { mesh: m, top: path[path.length - 1] };
}

// a plank (rounded-ish ends by a slight bevel via scaling a capsule-ish box)
export function plank(scene, name, w, h, d, mat) {
  const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, wrap: true }, scene);
  b.material = mat; return b;
}

// beach grass tuft: thin blades fanning up and out
export function tuftMesh(name, scene, blades = 11, h = 0.75) {
  const pos = [], idx = [];
  for (let b = 0; b < blades; b++) {
    const a = b / blades * Math.PI * 2 + (b % 3) * 0.4, lean = 0.25 + (b % 4) * 0.12, len = h * (0.7 + (b % 5) * 0.09);
    const dx = Math.cos(a), dz = Math.sin(a), sx = -dz * 0.045, sz = dx * 0.045;
    const k = pos.length / 3;
    pos.push(sx, 0, sz, -sx, 0, -sz, dx * lean * len * 0.5 + sx * 0.5, len * 0.55, dz * lean * len * 0.5 + sz * 0.5, dx * lean * len * 0.5 - sx * 0.5, len * 0.55, dz * lean * len * 0.5 - sz * 0.5, dx * lean * len * 1.25, len, dz * lean * len * 1.25);
    idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 2, k + 4, k + 3);
  }
  const nr = []; VertexData.ComputeNormals(pos, idx, nr);
  for (let i = 1; i < nr.length; i += 3) nr[i] = 0.9;
  const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.normals = nr;
  const m = new Mesh(name, scene); vd.applyToMesh(m); return m;
}
