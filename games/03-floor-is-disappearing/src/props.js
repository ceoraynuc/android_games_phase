// Procedural geometry and textures for the show: foam tiles with a rounded lip, bean contestants,
// their hats, coins, and the small canvas textures everything is painted with.
import {
  Mesh, VertexData, MeshBuilder, Vector3, Color3, Color4, StandardMaterial, DynamicTexture, Texture, FresnelParameters, TransformNode, VertexBuffer, Vector4,
} from '@babylonjs/core';
import { SQ_HALF, HEX_R, TILE_THICK } from './sim/arena.js';

export const C3 = (h) => Color3.FromHexString(h);
const v3 = (x, y, z) => new Vector3(x, y, z);

// ---------------------------------------------------------------------------------------------
// Toy plastic material: soft specular + a fresnel rim so everything reads like moulded plastic.
export function plastic(scene, name, hex, { spec = 0.35, power = 40, rim = 0.22, tex = null, emissive = 0 } = {}) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = typeof hex === 'string' ? C3(hex) : hex;
  m.specularColor = new Color3(spec, spec, spec);
  m.specularPower = power;
  if (emissive) m.emissiveColor = m.diffuseColor.scale(emissive);
  if (rim > 0) {
    const f = new FresnelParameters();
    f.leftColor = new Color3(rim, rim, rim); f.rightColor = Color3.Black(); f.power = 2.2; f.bias = 0.05;
    m.emissiveFresnelParameters = f;
  }
  if (tex) m.diffuseTexture = tex;
  return m;
}

// ---------------------------------------------------------------------------------------------
// Tile: convex outline (rounded square or rounded hexagon) extruded down, with a rounded top lip.
function outline(shape) {
  const pts = [];
  if (shape === 'square') {
    const h = SQ_HALF, r = 0.3, c = h - r;
    const corners = [[c, c, 0], [-c, c, 1], [-c, -c, 2], [c, -c, 3]];
    for (const [cx, cz, k] of corners) for (let i = 0; i <= 6; i++) {
      const a = (k * Math.PI) / 2 + (i / 6) * (Math.PI / 2);
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) });
    }
  } else {
    const R = HEX_R, r = 0.22, d = R - r / Math.cos(Math.PI / 6);
    for (let k = 0; k < 6; k++) {
      const ca = (k * Math.PI) / 3; const cx = Math.cos(ca) * d, cz = Math.sin(ca) * d;
      for (let i = 0; i <= 5; i++) {
        const a = ca - Math.PI / 6 + (i / 5) * (Math.PI / 3);
        pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) });
      }
    }
  }
  return pts;
}

export function tileMesh(scene, shape, name) {
  const P = outline(shape), N = P.length, T = TILE_THICK, rb = 0.14;
  const ext = shape === 'square' ? SQ_HALF : HEX_R;
  const rings = [{ inset: 0.12, y: -T }, { inset: 0, y: -T + 0.14 }];
  for (let k = 0; k <= 5; k++) { const a = (k / 5) * (Math.PI / 2); rings.push({ inset: rb * (1 - Math.cos(a)), y: -rb + rb * Math.sin(a) }); }
  const pos = [], nor = [], uv = [], ind = [];
  // side + lip (smooth)
  rings.forEach((rg) => {
    for (const p of P) {
      const x = p.x - p.nx * rg.inset, z = p.z - p.nz * rg.inset;
      pos.push(x, rg.y, z);
      nor.push(0, 0, 0);
      const top = rg.y > -0.05;
      uv.push(top ? x / (2 * ext) + 0.5 : 0.5, top ? z / (2 * ext) + 0.5 : 0.02);
    }
  });
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < N; i++) {
    const a = j * N + i, b = j * N + ((i + 1) % N), c = (j + 1) * N + i, d = (j + 1) * N + ((i + 1) % N);
    ind.push(a, c, b, b, c, d);
  }
  VertexData.ComputeNormals(pos, ind, nor);
  // flat top cap
  const base = pos.length / 3, last = rings[rings.length - 1];
  pos.push(0, 0, 0); nor.push(0, 1, 0); uv.push(0.5, 0.5);
  for (const p of P) { const x = p.x - p.nx * last.inset, z = p.z - p.nz * last.inset; pos.push(x, 0, z); nor.push(0, 1, 0); uv.push(x / (2 * ext) + 0.5, z / (2 * ext) + 0.5); }
  for (let i = 0; i < N; i++) ind.push(base, base + 1 + i, base + 1 + ((i + 1) % N));
  // bottom cap
  const bb = pos.length / 3;
  pos.push(0, -T, 0); nor.push(0, -1, 0); uv.push(0.5, 0.02);
  for (const p of P) { pos.push(p.x - p.nx * 0.12, -T, p.z - p.nz * 0.12); nor.push(0, -1, 0); uv.push(0.5, 0.02); }
  for (let i = 0; i < N; i++) ind.push(bb, bb + 1 + ((i + 1) % N), bb + 1 + i);
  const m = new Mesh(name, scene);
  const vd = new VertexData(); vd.positions = pos; vd.normals = nor; vd.uvs = uv; vd.indices = ind;
  vd.applyToMesh(m);
  return m;
}

// Tile face: white foam with an inset groove, a stud in the middle and fine speckle; tinted per
// instance. kind: 'pad' | 'hex' | 'cloud' | 'bounce'
export function tileTexture(scene, kind) {
  const S = 256, dt = new DynamicTexture('tileTex-' + kind, { width: S, height: S }, scene, true);
  const g = dt.getContext();
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, S, S);
  // speckle
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`; g.fillRect(Math.random() * S, Math.random() * S, 2, 2); }
  const c = S / 2;
  const groove = (r, w, a) => { g.strokeStyle = `rgba(22,48,110,${a})`; g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); };
  if (kind === 'pad') {
    g.strokeStyle = 'rgba(22,48,110,0.16)'; g.lineWidth = 7;
    const rr = (x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
    rr(34, 34, S - 68, S - 68, 38); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.55)'; rr(44, 44, S - 88, 26, 13); g.fill();
    groove(22, 6, 0.14); g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.arc(c - 4, c - 4, 9, 0, Math.PI * 2); g.fill();
  } else if (kind === 'hex') {
    g.save(); g.translate(c, c);
    for (const [r, a] of [[92, 0.16], [62, 0.1]]) {
      g.strokeStyle = `rgba(22,48,110,${a})`; g.lineWidth = 6; g.beginPath();
      for (let k = 0; k <= 6; k++) { const ang = (k * Math.PI) / 3; const x = Math.cos(ang) * r, y = Math.sin(ang) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(-6, -6, 12, 0, Math.PI * 2); g.fill();
    g.restore();
  } else if (kind === 'cloud') {
    groove(90, 6, 0.12);
    for (let k = 0; k < 6; k++) { const a = (k * Math.PI) / 3; g.fillStyle = 'rgba(255,255,255,0.6)'; g.beginPath(); g.arc(c + Math.cos(a) * 50, c + Math.sin(a) * 50, 16, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = 'rgba(22,48,110,0.12)'; g.beginPath(); g.arc(c, c, 14, 0, Math.PI * 2); g.fill();
  } else if (kind === 'bounce') {
    groove(92, 8, 0.2);
    g.strokeStyle = 'rgba(22,48,110,0.55)'; g.lineWidth = 12; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const dy of [26, -14]) { g.beginPath(); g.moveTo(c - 44, c + dy + 20); g.lineTo(c, c + dy - 18); g.lineTo(c + 44, c + dy + 20); g.stroke(); }
  }
  dt.update(true);
  dt.wrapU = dt.wrapV = Texture.CLAMP_ADDRESSMODE;
  return dt;
}

// ---------------------------------------------------------------------------------------------
// Bean body: a lathed jelly-bean silhouette (feet at y=0, ~1.32 tall).
const BEAN_PROFILE = [[0, 0.02], [0.22, 0.03], [0.36, 0.09], [0.44, 0.2], [0.47, 0.38], [0.47, 0.62], [0.44, 0.86], [0.38, 1.06], [0.29, 1.2], [0.17, 1.29], [0.0, 1.33]];
export function beanBody(scene, name, tess = 28) {
  const shape = BEAN_PROFILE.map(([x, y]) => v3(x, y, 0));
  const m = MeshBuilder.CreateLathe(name, { shape, tessellation: tess, sideOrientation: Mesh.FRONTSIDE }, scene);
  return m;
}

// body paint: base colour, a belly patch on the front and the costume pattern
export function bodyTexture(scene, look, key) {
  const W = 256, H = 256, dt = new DynamicTexture('bodyTex-' + key, { width: W, height: H }, scene, true);
  const g = dt.getContext();
  g.fillStyle = look.body; g.fillRect(0, 0, W, H);
  // lathe u runs around the body; the front (+z) sits at u = 0.25 for Babylon's lathe
  const fx = W * 0.25, wrap = (fn) => { fn(fx); fn(fx + W); fn(fx - W); };
  const p = look.pattern;
  if (p === 'stripes') { g.fillStyle = '#16306E'; for (let y = 40; y < H - 30; y += 46) g.fillRect(0, y, W, 20); }
  if (p === 'spots') { g.fillStyle = 'rgba(255,255,255,0.55)'; const r = mulberry(7); for (let i = 0; i < 22; i++) { g.beginPath(); g.arc(r() * W, 40 + r() * (H - 80), 8 + r() * 10, 0, Math.PI * 2); g.fill(); } }
  if (p === 'freckles') { g.fillStyle = 'rgba(160,80,40,0.45)'; const r = mulberry(3); for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(r() * W, 60 + r() * (H - 100), 3 + r() * 3, 0, Math.PI * 2); g.fill(); } }
  if (p === 'sparkle') { const r = mulberry(5); for (let i = 0; i < 40; i++) { g.fillStyle = r() < 0.5 ? '#FFF7E8' : '#FFD43B'; const x = r() * W, y = r() * H, s = 3 + r() * 4; g.beginPath(); g.moveTo(x, y - s); g.lineTo(x + s * 0.35, y); g.lineTo(x, y + s); g.lineTo(x - s * 0.35, y); g.fill(); } }
  // belly
  if (look.belly && look.belly !== look.body) wrap((x) => { g.fillStyle = look.belly; g.beginPath(); g.ellipse(x, H * 0.36, W * 0.13, H * 0.2, 0, 0, Math.PI * 2); g.fill(); });
  if (p === 'sash') { g.fillStyle = '#FFD43B'; g.save(); g.translate(fx, H * 0.45); g.rotate(-0.5); g.fillRect(-W, -9, W * 2, 18); g.restore(); }
  if (p === 'apron') wrap((x) => { g.fillStyle = '#FF6FB5'; g.fillRect(x - 26, H * 0.18, 52, H * 0.32); g.fillStyle = '#FFF7E8'; g.fillRect(x - 16, H * 0.3, 32, 4); });
  if (p === 'suit') { g.fillStyle = '#C9D1E0'; g.fillRect(0, H * 0.55, W, 10); wrap((x) => { g.fillStyle = '#16306E'; g.fillRect(x - 2, H * 0.12, 4, H * 0.5); }); }
  dt.update(true);
  return dt;
}

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// paint a mesh with a flat vertex colour (so several parts can merge into one draw call)
function paint(m, hex) {
  const c = typeof hex === 'string' ? Color3.FromHexString(hex) : hex;
  const n = m.getTotalVertices(), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b, 1], i * 4);
  m.setVerticesData(VertexBuffer.ColorKind, col);
  return m;
}
function merge(parts, name, mat, parent) {
  parts = parts.filter(Boolean);
  if (!parts.length) return null;
  const m = Mesh.MergeMeshes(parts, true, true, undefined, false, false);
  m.name = name; m.material = mat; if (parent) m.parent = parent;
  return m;
}

// ---------------------------------------------------------------------------------------------
// A complete contestant: body, googly eyes, blush, arms, feet and a hat. Returns the parts so the
// view can animate them.
export function buildBean(scene, look, key, mats, opts = {}) {
  const root = new TransformNode('bean-' + key, scene);
  const body = new TransformNode('beanBody-' + key, scene); body.parent = root;   // squash pivot at the feet
  const bm = plastic(scene, 'beanMat-' + key, '#ffffff', { spec: 0.3, power: 32, rim: 0.25, tex: bodyTexture(scene, look, key) });
  const shell = beanBody(scene, 'beanShell-' + key, opts.tess || 28); shell.material = bm; shell.parent = body;
  const head = new TransformNode('beanHead-' + key, scene); head.parent = body; head.position.y = 0.96;
  // eyes (whites + pupils + highlights) and cheeks (blush + smile): two vertex-coloured meshes
  const eyeParts = [];
  for (const sx of [-1, 1]) {
    const w = MeshBuilder.CreateSphere('eyeW', { diameter: 0.25, segments: 10 }, scene); w.position.set(sx * 0.13, 0.02, 0.37); w.scaling.z = 0.6; paint(w, '#FFFFFF');
    const p = MeshBuilder.CreateSphere('eyeP', { diameter: 0.12, segments: 8 }, scene); p.position.set(sx * 0.13, 0.02, 0.37 + 0.17 * 0.6); p.scaling.z = 0.6; paint(p, '#16306E');
    const hl = MeshBuilder.CreateSphere('eyeH', { diameter: 0.04, segments: 4 }, scene); hl.position.set(sx * 0.13 + 0.02, 0.045, 0.37 + 0.2 * 0.6 + 0.03); paint(hl, '#FFFFFF');
    eyeParts.push(w, p, hl);
  }
  const eyesPivot = new TransformNode('eyesPivot', scene); eyesPivot.parent = head; eyesPivot.position.y = 0.02;
  const eyesMesh = merge(eyeParts, 'eyes-' + key, mats.face, eyesPivot);
  eyesMesh.position.y = -0.02;
  const cheekParts = [];
  for (const sx of [-1, 1]) {
    const bl = MeshBuilder.CreateSphere('blush', { diameter: 0.12, segments: 6 }, scene);
    bl.position.set(sx * 0.27, -0.13, 0.33); bl.scaling.set(1, 0.55, 0.3); bl.rotation.y = sx * 0.6; paint(bl, '#FF8FC4'); cheekParts.push(bl);
  }
  const mouth = MeshBuilder.CreateCapsule('mouth', { radius: 0.025, height: 0.13, tessellation: 6 }, scene);
  mouth.position.set(0, -0.15, 0.405); mouth.rotation.z = Math.PI / 2; paint(mouth, '#16306E'); cheekParts.push(mouth);
  merge(cheekParts, 'cheeks-' + key, mats.face, head);
  const eyes = [{ white: eyesPivot, pupil: eyesMesh }];
  // arms
  const arms = [];
  for (const sx of [-1, 1]) {
    const pivot = new TransformNode('shoulder', scene); pivot.parent = body; pivot.position.set(sx * 0.43, 0.66, 0);
    const a = MeshBuilder.CreateCapsule('arm', { radius: 0.085, height: 0.42, tessellation: 8 }, scene);
    a.material = bm; a.parent = pivot; a.position.y = -0.17; a.rotation.z = sx * 0.12;
    arms.push(pivot);
  }
  // feet
  const feet = [];
  for (const sx of [-1, 1]) {
    const f = MeshBuilder.CreateSphere('foot', { diameter: 0.3, segments: 8 }, scene);
    f.material = mats.foot; f.parent = root; f.position.set(sx * 0.17, 0.05, 0.05); f.scaling.set(0.75, 0.45, 1.05);
    feet.push(f);
  }
  const hat = buildHat(scene, look, key, mats);
  if (hat) hat.parent = head;
  mergeHat(hat, key, mats);
  return { root, body, head, shell, eyes, arms, feet, hat, mat: bm };
}

// merge a hat's opaque pieces into one vertex-coloured mesh (glass stays separate)
function mergeHat(hat, key, mats) {
  if (!hat) return;
  const kids = hat.getChildMeshes(true).filter((m) => m.material !== mats.glass && !(m.material && m.material.diffuseTexture));
  if (kids.length < 2) return;
  for (const k of kids) { paint(k, k.material.diffuseColor); k.parent = null; k.computeWorldMatrix(true); }
  // bake the hat-local transforms: parent temporarily removed, positions are in hat space
  const m = Mesh.MergeMeshes(kids, true, true, undefined, false, false);
  m.name = 'hatMerged-' + key; m.material = mats.face; m.parent = hat;
}

export function buildHat(scene, look, key, mats) {
  const h = look.hat, n = new TransformNode('hat-' + key, scene);
  const add = (m, mat) => { m.material = mat; m.parent = n; return m; };
  if (h === 'party') {
    const c = add(MeshBuilder.CreateCylinder('cone', { diameterTop: 0, diameterBottom: 0.3, height: 0.36, tessellation: 12 }, scene), mats.hatStripe);
    c.position.set(0.04, 0.45, -0.02); c.rotation.z = -0.25;
    const p = add(MeshBuilder.CreateSphere('pom', { diameter: 0.1, segments: 6 }, scene), mats.cream); p.position.set(-0.04, 0.64, -0.02);
  } else if (h === 'leaf') {
    const s = add(MeshBuilder.CreateCylinder('stem', { diameter: 0.05, height: 0.16, tessellation: 6 }, scene), mats.leafDark); s.position.y = 0.4;
    const l = add(MeshBuilder.CreateSphere('leaf', { diameter: 0.3, segments: 8 }, scene), mats.leaf); l.position.set(0.1, 0.48, 0); l.scaling.set(1, 0.18, 0.5); l.rotation.z = 0.4;
  } else if (h === 'chef') {
    const b = add(MeshBuilder.CreateCylinder('band', { diameter: 0.42, height: 0.14, tessellation: 16 }, scene), mats.cream); b.position.y = 0.36;
    for (const [x, z] of [[0, 0], [0.12, 0.05], [-0.12, 0.05], [0.06, -0.1], [-0.07, -0.1]]) { const p = add(MeshBuilder.CreateSphere('puff', { diameter: 0.26, segments: 8 }, scene), mats.cream); p.position.set(x, 0.53, z); }
  } else if (h === 'spikes') {
    for (let k = 0; k < 4; k++) { const s = add(MeshBuilder.CreateCylinder('spike', { diameterTop: 0, diameterBottom: 0.16, height: 0.18, tessellation: 4 }, scene), mats.spike); const a = -0.3 - k * 0.42; s.position.set(0, 0.3 + Math.cos(a) * 0.08 - k * 0.12, Math.sin(a) * 0.36); s.rotation.x = a + Math.PI / 2 - 0.2; }
  } else if (h === 'antennae') {
    for (const sx of [-1, 1]) { const s = add(MeshBuilder.CreateCylinder('ant', { diameter: 0.035, height: 0.3, tessellation: 5 }, scene), mats.ink); s.position.set(sx * 0.1, 0.48, 0.05); s.rotation.z = -sx * 0.35; const b = add(MeshBuilder.CreateSphere('antB', { diameter: 0.1, segments: 6 }, scene), mats.ink); b.position.set(sx * 0.16, 0.62, 0.05); }
  } else if (h === 'crown') {
    const c = add(MeshBuilder.CreateCylinder('crown', { diameter: 0.34, height: 0.14, tessellation: 10 }, scene), mats.gold); c.position.y = 0.36;
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; const p = add(MeshBuilder.CreateCylinder('pt', { diameterTop: 0, diameterBottom: 0.09, height: 0.14, tessellation: 4 }, scene), mats.gold); p.position.set(Math.cos(a) * 0.15, 0.49, Math.sin(a) * 0.15); const g = add(MeshBuilder.CreateSphere('gem', { diameter: 0.05, segments: 4 }, scene), mats.pinkGem); g.position.set(Math.cos(a) * 0.17, 0.37, Math.sin(a) * 0.17); }
  } else if (h === 'afro') {
    const r = mulberry(11);
    for (let k = 0; k < 9; k++) { const p = add(MeshBuilder.CreateSphere('afro', { diameter: 0.28, segments: 6 }, scene), mats.afro); const a = r() * Math.PI * 2; p.position.set(Math.cos(a) * 0.16, 0.36 + r() * 0.14, Math.sin(a) * 0.12 - 0.06); }
  } else if (h === 'helmet') {
    const g = add(MeshBuilder.CreateSphere('helmet', { diameter: 1.08, segments: 16 }, scene), mats.glass); g.position.set(0, -0.05, 0.02);
    const ring = add(MeshBuilder.CreateTorus('hring', { diameter: 0.92, thickness: 0.09, tessellation: 20 }, scene), mats.cream); ring.position.y = -0.42;
  } else if (h === 'cap') {
    const c = add(MeshBuilder.CreateSphere('cap', { diameter: 0.62, segments: 10, slice: 0.5 }, scene), mats.capRed); c.position.y = 0.2; c.scaling.y = 0.7;
    const b = add(MeshBuilder.CreateCylinder('brim', { diameter: 0.36, height: 0.03, tessellation: 12 }, scene), mats.capRed); b.position.set(0, 0.22, 0.27); b.scaling.z = 0.7;
  } else if (h === 'bow') {
    for (const sx of [-1, 1]) { const w = add(MeshBuilder.CreateSphere('bow', { diameter: 0.2, segments: 6 }, scene), mats.bow); w.position.set(sx * 0.1, 0.4, 0.05); w.scaling.set(1, 0.6, 0.4); w.rotation.z = sx * 0.4; }
    const k = add(MeshBuilder.CreateSphere('knot', { diameter: 0.08, segments: 5 }, scene), mats.bow); k.position.set(0, 0.4, 0.06);
  } else { n.dispose(); return null; }
  return n;
}

// shared small materials for beans
export function beanMats(scene) {
  const flat = (name, hex, spec = 0.4) => plastic(scene, name, hex, { spec, rim: 0 });
  const glass = new StandardMaterial('glass', scene);
  glass.diffuseColor = C3('#CFE8FF'); glass.alpha = 0.28; glass.specularColor = new Color3(1, 1, 1); glass.specularPower = 96;
  const face = new StandardMaterial('faceVC', scene);
  face.diffuseColor = new Color3(1, 1, 1); face.specularColor = new Color3(0.45, 0.45, 0.45); face.specularPower = 50;
  const m = {
    face,
    eyeWhite: flat('eyeWhite', '#FFFFFF', 0.6), pupil: flat('pupil', '#16306E', 0.8), blush: flat('blush', '#FF8FC4', 0),
    foot: flat('foot', '#16306E', 0.3), hatStripe: plastic(scene, 'partyHat', '#FFD43B'), cream: plastic(scene, 'cream', '#FFF7E8'),
    leaf: plastic(scene, 'leaf', '#6BD36B'), leafDark: plastic(scene, 'leafDark', '#3E8E3E'), spike: plastic(scene, 'spike', '#FF8A3D'),
    ink: plastic(scene, 'ink', '#16306E'), gold: plastic(scene, 'gold', '#FFC21A', { spec: 0.9, power: 64 }), pinkGem: plastic(scene, 'pinkGem', '#FF6FB5', { spec: 1, power: 90 }),
    afro: plastic(scene, 'afro', '#3A2A5C', { spec: 0.1 }), glass, capRed: plastic(scene, 'cap', '#F25C5C'), bow: plastic(scene, 'bow', '#FF6FB5'),
  };
  m.hatStripe.diffuseTexture = stripeTexture(scene, '#FFD43B', '#FF6FB5', 'hatStripes', 6);
  return m;
}

export function stripeTexture(scene, a, b, name, n = 8, vertical = false) {
  const S = 128, dt = new DynamicTexture(name, { width: S, height: S }, scene, true), g = dt.getContext();
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? b : a; if (vertical) g.fillRect((i * S) / n, 0, S / n + 1, S); else g.fillRect(0, (i * S) / n, S, S / n + 1); }
  dt.update(true);
  return dt;
}

// radial soft blob (shadows, glows) and other small sprite textures
export function radialTexture(scene, name, inner = 'rgba(22,48,110,0.55)', outer = 'rgba(22,48,110,0)') {
  const S = 128, dt = new DynamicTexture(name, { width: S, height: S }, scene, true), g = dt.getContext();
  const gr = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  gr.addColorStop(0, inner); gr.addColorStop(1, outer);
  g.clearRect(0, 0, S, S); g.fillStyle = gr; g.fillRect(0, 0, S, S);
  dt.hasAlpha = true; dt.update(true);
  return dt;
}

// show coin: a thick yellow token with a navy rim and a pink star on both faces
export function coinMesh(scene) {
  // one texture: left 3/4 = the face (pink star on gold), right strip = the rim
  const W = 256, H = 192, dt = new DynamicTexture('coinFace', { width: W, height: H }, scene, true), g = dt.getContext();
  g.fillStyle = '#FFD43B'; g.fillRect(0, 0, W, H);
  const cx = 96, cy = 96;
  g.strokeStyle = '#E8A800'; g.lineWidth = 12; g.beginPath(); g.arc(cx, cy, 70, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#16306E'; g.lineWidth = 8; g.beginPath(); g.arc(cx, cy, 92, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#FF6FB5'; g.lineWidth = 7; g.beginPath();
  for (let k = 0; k < 10; k++) { const r = k % 2 ? 22 : 50, a = -Math.PI / 2 + (k * Math.PI) / 5; const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#E8A800'; g.fillRect(200, 0, 56, H);
  g.fillStyle = '#16306E'; for (let y = 0; y < H; y += 24) g.fillRect(200, y, 56, 6);
  dt.update(true);
  const mat = plastic(scene, 'coinMat', '#ffffff', { spec: 0.8, power: 60, rim: 0.15, tex: dt, emissive: 0.15 });
  const faceUV = [new Vector4(0, 0, 0.75, 1), new Vector4(0.8, 0, 1, 1), new Vector4(0, 0, 0.75, 1)];
  const coin = MeshBuilder.CreateCylinder('coin', { diameter: 0.72, height: 0.14, tessellation: 28, faceUV }, scene);
  coin.material = mat;
  return coin;
}
