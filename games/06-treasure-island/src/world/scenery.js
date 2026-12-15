// Static scenery of Gullwing Isle built from the sim layout: palms, rocks, beach hut, lookout,
// jetty, stepping stones, rope bridge, the Salty Gull wreck, Skull Rock cave and the hill shrine.
// Static pieces are merged per material at the end (few draw calls).
import { MeshBuilder, Mesh, Vector3, TransformNode, VertexData, Color3, StandardMaterial, DynamicTexture } from '@babylonjs/core';
import { LAYOUT, SPOTS, WRECK, SIGNPOST, DRIFTWOOD } from '../sim/layout.js';
import { heightAt } from '../sim/terrain.js';
import { rockMesh, crownMesh, trunkMesh, tuftMesh } from './kit.js';

export class Scenery {
  constructor(scene, M, quality, shadow) {
    this.scene = scene; this.M = M; this.q = quality; this.shadow = shadow;
    this.bins = new Map(); // material -> meshes to merge
    this.crowns = [];
    this.animated = [];
    this._build();
    this._merge();
  }
  put(mesh, mat) { mesh.material = mat; if (!this.bins.has(mat)) this.bins.set(mat, []); this.bins.get(mat).push(mesh); return mesh; }
  box(name, w, h, d, mat, x, y, z, ry = 0, rx = 0, rz = 0) {
    const b = MeshBuilder.CreateBox(name, { width: w, height: h, depth: d, wrap: true }, this.scene);
    b.position.set(x, y, z); b.rotation.set(rx, ry, rz); return this.put(b, mat);
  }
  cyl(name, dt, db, h, mat, x, y, z, tess = 10, rx = 0, rz = 0) {
    const c = MeshBuilder.CreateCylinder(name, { diameterTop: dt, diameterBottom: db, height: h, tessellation: tess }, this.scene);
    c.position.set(x, y, z); c.rotation.x = rx; c.rotation.z = rz; return this.put(c, mat);
  }

  _build() {
    const M = this.M, s = this.scene;
    // palm crown + trunk templates (instanced)
    this.crownTpl = [0, 1, 2].map((k) => { const c = crownMesh('crownT' + k, s, 9 + k, 3.3 + k * 0.3, k * 1.7); c.material = M.frond; c.isVisible = false; return c; });
    const nutTpl = MeshBuilder.CreateSphere('nutT', { diameter: 0.36, segments: 6 }, s); nutTpl.material = M.coconut; nutTpl.isVisible = false;
    this.nutTpl = nutTpl;
    for (const it of LAYOUT) {
      const f = this['_' + it.type];
      if (f) f.call(this, it);
    }
    this._dressing();
  }

  _palm(it) {
    const g = heightAt(it.x, it.z);
    const h = 5.2 + (it.seed % 1.6);
    const { mesh, top } = trunkMesh('trunk', this.scene, h, 0.9 + (it.seed % 1), it.seed);
    mesh.position.set(it.x, g - 0.2, it.z);
    this.put(mesh, this.M.trunk);
    const c = this.crownTpl[Math.floor(it.seed * 10) % 3].createInstance('crown');
    c.position.set(it.x + top.x, g - 0.2 + top.y, it.z + top.z);
    c.rotation.y = it.seed * 2.1;
    if (this.shadow) this.shadow.addShadowCaster(c);
    this.crowns.push({ m: c, ph: it.seed * 3.1, base: c.rotation.y, tpl: Math.floor(it.seed * 10) % 3, fade: 0, ghost: null });
    for (let k = 0; k < 3; k++) {
      const n = this.nutTpl.createInstance('nut');
      const a = k * 2.1 + it.seed;
      n.position.set(it.x + top.x + Math.cos(a) * 0.24, g - 0.45 + top.y, it.z + top.z + Math.sin(a) * 0.24);
    }
  }

  _rock(it) {
    const g = heightAt(it.x, it.z);
    const m = rockMesh('rock', this.scene, it.r, it.x * 0.3 + it.z, 0.78);
    m.position.set(it.x, g + it.r * 0.25, it.z); m.rotation.y = it.x * 1.3;
    this.put(m, this.M.rock);
  }

  _hut(it) {
    const g = heightAt(it.x, it.z), M = this.M;
    const root = new TransformNode('hut', this.scene); root.position.set(it.x, g, it.z); root.rotation.y = it.rot;
    const parts = [];
    const add = (m) => { m.parent = root; parts.push(m); return m; };
    for (const [x, z] of [[-1.5, -1.3], [1.5, -1.3], [-1.5, 1.3], [1.5, 1.3]]) add(this.cyl('stilt', 0.22, 0.26, 1.4, M.bamboo, x, 0.5, z, 8));
    add(this.box('hutFloor', 3.6, 0.18, 3.2, M.wood, 0, 1.1, 0));
    // bamboo walls: back + sides, front open with a doorway
    for (let i = 0; i < 14; i++) add(this.cyl('pole', 0.17, 0.17, 1.7, M.bamboo, -1.6 + i * 0.245, 2.0, -1.45, 7));
    for (const sx of [-1.65, 1.65]) for (let i = 0; i < 11; i++) add(this.cyl('pole', 0.17, 0.17, 1.7, M.bamboo, sx, 2.0, -1.3 + i * 0.25, 7));
    for (const x of [-1.3, -0.95, 0.95, 1.3]) add(this.cyl('pole', 0.17, 0.17, 1.7, M.bamboo, x, 2.0, 1.45, 7));
    const roof = MeshBuilder.CreateCylinder('roof', { diameterTop: 0.1, diameterBottom: 5.4, height: 1.9, tessellation: 4 }, this.scene);
    roof.rotation.y = Math.PI / 4; roof.position.y = 3.65; roof.scaling.z = 0.9; add(this.put(roof, M.thatch));
    // sign: a painted plank with a shell
    add(this.box('sign', 1.5, 0.42, 0.08, M.lagoon, 0, 3.0, 1.62));
    root.computeWorldMatrix(true);
  }

  _lookout(it) {
    const M = this.M;
    const rock = rockMesh('stack', this.scene, it.r * 1.05, 4.2, 1.0);
    rock.scaling.set(1, (it.top - it.base + 1.2) / (it.r * 2.1), 1);
    rock.position.set(it.x, it.base + (it.top - it.base) / 2 - 0.4, it.z);
    this.put(rock, M.rock);
    const deck = MeshBuilder.CreateCylinder('deck', { diameter: it.r * 2.1, height: 0.25, tessellation: 18 }, this.scene);
    deck.position.set(it.x, it.top - 0.12, it.z); this.put(deck, M.wood);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2;
      if (Math.abs(a - Math.PI * 1.5) < 0.35) continue; // gap where the stair arrives (south)
      this.cyl('rail', 0.12, 0.12, 1.0, M.woodDark, it.x + Math.cos(a) * it.r * 0.98, it.top + 0.5, it.z + Math.sin(a) * it.r * 0.98, 6);
    }
    const ring = MeshBuilder.CreateTorus('railRing', { diameter: it.r * 1.96, thickness: 0.1, tessellation: 28 }, this.scene);
    ring.position.set(it.x, it.top + 0.98, it.z); this.put(ring, M.rope);
    // flag pole with a coral pennant
    this.cyl('pole', 0.12, 0.16, 4.2, M.woodDark, it.x + 1.6, it.top + 2.1, it.z + 1.2, 8);
    const flag = MeshBuilder.CreatePlane('flag', { width: 1.6, height: 0.9, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
    flag.position.set(it.x + 2.42, it.top + 3.7, it.z + 1.2); flag.material = this.M.coral;
    this.animated.push({ m: flag, kind: 'flag', base: flag.position.clone() });
  }

  _stair(it) {
    const M = this.M, n = Math.round(it.hd * 2 / 0.42);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, z = it.z - it.hd + t * it.hd * 2, y = it.ya + (it.yb - it.ya) * t;
      this.box('step', it.hw * 2, 0.16, it.hd * 2 / n + 0.06, M.wood, it.x, y - 0.08, z);
      if (i % 3 === 0) this.cyl('stringer', 0.14, 0.14, Math.max(0.3, y - it.ya + 0.6), M.woodDark, it.x - it.hw + 0.1, (y + it.ya) / 2 - 0.3, z, 6);
    }
    // fence rails up both sides
    const len = Math.hypot(it.hd * 2, it.yb - it.ya), ang = Math.atan2(it.yb - it.ya, it.hd * 2);
    for (const sx of [-1.25, 1.25]) {
      for (const dy of [0.55, 1.05]) this.box('handrail', 0.12, 0.12, len, M.woodDark, it.x + sx, (it.ya + it.yb) / 2 + dy, it.z, 0, -ang);
      for (let i = 0; i <= 5; i++) { const t = i / 5; this.cyl('post', 0.14, 0.14, 1.2, M.woodDark, it.x + sx, it.ya + (it.yb - it.ya) * t + 0.5, it.z - it.hd + t * it.hd * 2, 6); }
    }
  }

  _jetty(it) {
    const M = this.M;
    this.box('jetty', it.hw * 2, 0.18, it.hd * 2, M.wood, it.x, it.y - 0.09, it.z);
    for (let i = 0; i <= 4; i++) for (const sz of [-1, 1]) this.cyl('pile', 0.2, 0.24, 3.2, M.woodDark, it.x - it.hw + i * it.hw / 2, it.y - 1.5, it.z + sz * (it.hd - 0.1), 7);
  }

  _stone(it) {
    const m = rockMesh('stepStone', this.scene, it.r * 1.08, it.x, 0.55);
    m.position.set(it.x, 0.55 - it.r * 0.55 * 0.95, it.z);
    this.put(m, this.M.rock);
    const base = rockMesh('stoneBase', this.scene, it.r * 1.3, it.x + 1, 1.0);
    base.position.set(it.x, -1.6, it.z); this.put(base, this.M.rockDark);
  }

  _bridge(it) {
    const M = this.M, root = new TransformNode('bridge', this.scene);
    root.position.set(it.x, 0, it.z); root.rotation.y = it.rot;
    const n = Math.round(it.len / 0.42);
    for (let i = 0; i < n; i++) {
      const lz = -it.len / 2 + (i + 0.5) * it.len / n;
      const sag = -Math.sin(Math.PI * (i + 0.5) / n) * 0.0;
      const p = this.box('slat', 1.5, 0.1, it.len / n - 0.07, M.wood, 0, it.y - 0.05 + sag, lz, 0, 0, (i % 2 ? 0.02 : -0.02));
      p.parent = root;
    }
    for (const sx of [-0.85, 0.85]) {
      const pts = []; for (let i = 0; i <= 12; i++) { const t = i / 12; pts.push(new Vector3(sx, it.y + 1.05 - Math.sin(Math.PI * t) * 0.32, -it.len / 2 + t * it.len)); }
      const rope = MeshBuilder.CreateTube('handrope', { path: pts, radius: 0.05, tessellation: 6 }, this.scene); rope.parent = root; this.put(rope, M.rope);
      for (const ez of [-it.len / 2, it.len / 2]) { const p = this.cyl('bpost', 0.2, 0.22, 2.2, M.woodDark, sx, it.y, ez, 7); p.parent = root; }
    }
  }

  _wreck(it) {
    const M = this.M, s = this.scene;
    const root = new TransformNode('wreck', s); root.position.set(it.x, 0, it.z); root.rotation.z = 0.05;
    const add = (m) => { m.parent = root; return m; };
    // hull: an extruded U section along x, tapering at bow and stern
    const shape = [];
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12; shape.push(new Vector3(Math.cos(a) * 2.6, -Math.sin(a) * 3.1 + 0.0, 0)); }
    const path = []; for (let i = 0; i <= 14; i++) path.push(new Vector3(-7 + i * 1.0, 0, 0));
    const hull = MeshBuilder.ExtrudeShapeCustom('hull', {
      shape, path, sideOrientation: Mesh.DOUBLESIDE,
      scaleFunction: (i) => { const t = i / 14; return 0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, t * 1.08 + 0.02)); },
      rotationFunction: () => 0,
    }, s);
    hull.rotation.y = Math.PI / 2; hull.rotation.x = 0; hull.position.y = it.deck;
    const hm = new StandardMaterial('hullMat', s); hm.diffuseTexture = M.wood.diffuseTexture; hm.diffuseColor = Color3.FromHexString('#b58d64'); hm.specularColor = new Color3(0.04, 0.04, 0.04); hm.backFaceCulling = false;
    add(this.put(hull, hm));
    // the hull is extruded along z after rotation; rotate it back so it runs along x
    hull.rotation.y = 0;
    // deck
    add(this.box('deck', 13.0, 0.2, 4.6, M.wood, 0, it.deck - 0.1, 0));
    // stripe of coral paint along the gunwale
    for (const sz of [-2.35, 2.35]) add(this.box('gunwale', 12.6, 0.42, 0.22, M.coral, 0, it.deck + 0.2, sz));
    // broken mast, yard and a torn sail
    add(this.cyl('mast', 0.42, 0.5, 8, M.woodDark, -0.5, it.deck + 4, 0, 10));
    add(this.cyl('yard', 0.2, 0.2, 5.2, M.woodDark, -0.5, it.deck + 6.6, 0, 8, 0, Math.PI / 2 + 0.25));
    const sail = MeshBuilder.CreatePlane('sail', { width: 4.4, height: 3.4, sideOrientation: Mesh.DOUBLESIDE }, s);
    sail.position.set(-0.4, it.deck + 4.8, 0.15); sail.rotation.z = 0.25; add(this.put(sail, M.sail));
    const stripe = MeshBuilder.CreatePlane('sailStripe', { width: 4.4, height: 0.5, sideOrientation: Mesh.DOUBLESIDE }, s);
    stripe.position.set(-0.4, it.deck + 5.2, 0.17); stripe.rotation.z = 0.25; add(this.put(stripe, M.coral));
    // cabin + cannons + barrels
    const [cx, cw] = WRECK.cabin;
    add(this.box('cabin', cw, 1.8, 3.6, M.wood, cx, it.deck + 0.9, 0));
    add(this.box('cabinRoof', cw + 0.3, 0.2, 4.0, M.woodDark, cx, it.deck + 1.9, 0));
    for (const [x, z] of WRECK.cannons) {
      add(this.cyl('cannon', 0.34, 0.44, 1.6, M.iron, x, it.deck + 0.45, z, 10, Math.PI / 2 * (z > 0 ? 1 : -1) * 0.95));
      add(this.box('carriage', 0.8, 0.3, 0.9, M.woodDark, x, it.deck + 0.15, z * 0.82));
    }
    for (const [x, z] of WRECK.barrels) add(this.cyl('barrel', 0.7, 0.62, 0.95, M.woodDark, x, it.deck + 0.48, z, 12));
    root.computeWorldMatrix(true);
  }

  _cave(it) {
    const s = this.scene, M = this.M;
    const R = it.R + 0.2, g = 2.1;
    // dome built ring by ring; a doorway arch is cut out facing +x
    const pos = [], idx = [], uv = [];
    const NA = 40, NE = 12;
    const keep = [];
    for (let e = 0; e <= NE; e++) for (let a = 0; a <= NA; a++) {
      const th = a / NA * Math.PI * 2, ph = e / NE * Math.PI / 2;
      const n = 1 + 0.07 * Math.sin(th * 5 + e) + 0.05 * Math.cos(th * 9 - e * 2);
      const r = R * Math.cos(ph) * n, y = g - 1.2 + R * 0.95 * Math.sin(ph) * n;
      pos.push(it.x + Math.cos(th) * r, y, it.z + Math.sin(th) * r); uv.push(a / NA * 6, e / NE * 3);
    }
    for (let e = 0; e < NE; e++) for (let a = 0; a < NA; a++) {
      let th = (a + 0.5) / NA * Math.PI * 2; if (th > Math.PI) th -= Math.PI * 2;
      const ph = (e + 0.5) / NE * Math.PI / 2;
      if (Math.abs(th) < 0.33 && ph < 0.52) continue; // doorway
      const k = e * (NA + 1) + a;
      idx.push(k, k + NA + 1, k + 1, k + 1, k + NA + 1, k + NA + 2);
    }
    const nr = []; VertexData.ComputeNormals(pos, idx, nr);
    const vd = new VertexData(); vd.positions = pos; vd.indices = idx; vd.normals = nr; vd.uvs = uv;
    const dome = new Mesh('caveDome', s); vd.applyToMesh(dome); dome.material = M.cave;
    this.caveDome = dome;
    // skull face over the doorway: brow ridge, eye sockets, nose
    const fx = it.x + R * 0.96;
    for (const sz of [-1.7, 1.7]) {
      const eye = MeshBuilder.CreateSphere('eye', { diameterX: 0.6, diameterY: 1.6, diameterZ: 1.7, segments: 8 }, s);
      eye.position.set(fx - 0.2, g + 4.1, it.z + sz); this.put(eye, M.black);
      const brow = rockMesh('brow', s, 1.1, sz, 0.5); brow.position.set(fx + 0.05, g + 5.0, it.z + sz); this.put(brow, M.rock);
    }
    const nose = MeshBuilder.CreateCylinder('nose', { diameterTop: 0.1, diameterBottom: 0.9, height: 1.0, tessellation: 3 }, s);
    nose.rotation.z = Math.PI / 2; nose.rotation.x = Math.PI; nose.position.set(fx - 0.1, g + 3.0, it.z); this.put(nose, M.black);
    for (let i = -2; i <= 2; i++) this.box('tooth', 0.4, 0.6, 0.45, M.white, fx + 0.1, g + 2.45, it.z + i * 0.55);
    // mural slab on the back wall: shell, wave, gull, sun in order
    const mural = MeshBuilder.CreatePlane('mural', { width: 4.6, height: 1.6 }, s);
    mural.position.set(it.x - R + 1.25, g + 1.9, it.z); mural.rotation.y = -Math.PI / 2;
    const mt = new DynamicTexture('muralTex', { width: 512, height: 180 }, s, true);
    const c = mt.getContext();
    c.fillStyle = '#e9d6ad'; c.fillRect(0, 0, 512, 180);
    c.strokeStyle = '#7a5634'; c.lineWidth = 6; c.strokeRect(6, 6, 500, 168);
    const glyph = (k, x) => {
      c.save(); c.translate(x, 92); c.strokeStyle = '#0e4d73'; c.fillStyle = '#ff7a59'; c.lineWidth = 7; c.lineCap = 'round';
      if (k === 0) { c.beginPath(); for (let i = 0; i < 6; i++) { c.moveTo(0, 30); c.lineTo(-34 + i * 13.6, -24); } c.stroke(); c.beginPath(); c.arc(0, -6, 36, Math.PI * 1.05, Math.PI * 1.95); c.stroke(); }
      if (k === 1) { c.beginPath(); for (let i = 0; i < 2; i++) { c.moveTo(-40, -6 + i * 26); c.bezierCurveTo(-20, -30 + i * 26, 0, 18 + i * 26, 40, -10 + i * 26); } c.stroke(); }
      if (k === 2) { c.beginPath(); c.moveTo(-42, 0); c.quadraticCurveTo(-20, -30, 0, 4); c.quadraticCurveTo(20, -30, 42, 0); c.stroke(); }
      if (k === 3) { c.beginPath(); c.arc(0, 0, 20, 0, 7); c.fill(); for (let i = 0; i < 8; i++) { const a = i / 8 * 7; c.moveTo(Math.cos(a) * 28, Math.sin(a) * 28); c.lineTo(Math.cos(a) * 42, Math.sin(a) * 42); } c.stroke(); }
      c.restore();
      c.fillStyle = '#7a5634'; c.font = 'bold 26px serif'; c.fillText(['I', 'II', 'III', 'IV'][k], x - 12, 168);
    };
    [0, 1, 2, 3].forEach((k) => glyph(k, 70 + k * 124));
    mt.update();
    const mm = new StandardMaterial('muralMat', s); mm.diffuseTexture = mt; mm.emissiveColor = new Color3(0.45, 0.4, 0.32); mm.specularColor = Color3.Black();
    mural.material = mm;
    // torches by the doorway (inside)
    this.torches = [];
    for (const sz of [-2.4, 2.4]) {
      const tx = it.x + R - 1.6;
      this.cyl('torch', 0.12, 0.08, 1.4, M.woodDark, tx, g + 1.4, it.z + sz, 6);
      const fl = MeshBuilder.CreateSphere('flame', { diameterX: 0.34, diameterY: 0.6, diameterZ: 0.34, segments: 6 }, s);
      fl.position.set(tx, g + 2.25, it.z + sz); fl.material = M.fire;
      this.animated.push({ m: fl, kind: 'flame', ph: sz });
    }
  }

  _shrine(it) {
    const M = this.M, g = it.base;
    for (const c of it.colliders) this.box('shrineWall', c.hw * 2, 3.4, c.hd * 2, M.stone, c.x, g + 1.6, c.z);
    // carved lintel over the door and corner pillars with leafy tops
    this.box('lintel', 4.4, 0.6, 0.9, M.stone, it.x, g + 3.5, it.z - 3.6);
    for (const [x, z] of [[-3.6, -3.6], [3.6, -3.6], [-3.6, 3.6], [3.6, 3.6]]) {
      this.cyl('pillar', 0.9, 1.0, 4.2, M.stone, it.x + x, g + 1.9, it.z + z, 8);
      const top = rockMesh('bush', this.scene, 0.85, x + z, 0.7); top.position.set(it.x + x, g + 4.3, it.z + z); this.put(top, M.leaf);
    }
    // sandy floor inside
    const floor = MeshBuilder.CreateCylinder('shrineFloor', { diameter: 6.6, height: 0.1, tessellation: 4 }, this.scene);
    floor.rotation.y = Math.PI / 4; floor.position.set(it.x, heightAt(it.x, it.z) + 0.03, it.z); floor.scaling.set(1.05, 1, 1.05);
    const sand = new StandardMaterial('shrineSand', this.scene); sand.diffuseColor = Color3.FromHexString('#f3d9a4'); sand.specularColor = Color3.Black();
    this.put(floor, sand);
  }

  // extra dressing: driftwood, shells, signposts, beach towel... small things that make it a place
  _dressing() {
    const M = this.M;
    for (const [x, z, r] of DRIFTWOOD) { const d = this.cyl('driftwood', 0.22, 0.3, 2.4, M.woodDark, x, heightAt(x, z) + 0.12, z, 7, 0, Math.PI / 2); d.rotation.y = r; }
    // signpost at the cove pointing to the lookout and the hill
    const sx = SIGNPOST.x, sz = SIGNPOST.z, sg = heightAt(sx, sz);
    this.cyl('signPost', 0.16, 0.18, 2.6, M.woodDark, sx, sg + 1.3, sz, 7);
    const a1 = this.box('signArrow', 1.6, 0.34, 0.08, M.lagoon, sx + 0.7, sg + 2.2, sz, -0.6);
    const a2 = this.box('signArrow', 1.4, 0.32, 0.08, M.coral, sx + 0.2, sg + 1.7, sz + 0.5, 1.2);
    void a1; void a2;
    // tufts of beach grass
    const tufts = this.q === 'low' ? 30 : 70;
    const tuft = tuftMesh('tuftT', this.scene); tuft.material = M.grass; tuft.isVisible = false; this.tuftTpl = tuft;
    let k = 0, tries = 0;
    while (k < tufts && tries < 2000) {
      tries++;
      const x = -40 + ((tries * 73.13) % 75), z = -26 + ((tries * 41.7) % 60);
      const h = heightAt(x, z);
      if (h < 0.7 || h > 4.5) continue;
      const t = tuft.createInstance('tuft'); t.position.set(x, h + 0.05, z); t.rotation.y = tries; t.scaling.setAll(0.8 + (tries % 5) * 0.12);
      k++;
    }
  }

  _merge() {
    for (const [mat, list] of this.bins) {
      if (!list.length) continue;
      list.forEach((m) => m.computeWorldMatrix(true));
      const merged = Mesh.MergeMeshes(list, true, true, undefined, false, false);
      if (merged) {
        merged.material = mat; merged.isPickable = false; merged.receiveShadows = true; merged.freezeWorldMatrix();
        if (this.shadow) this.shadow.addShadowCaster(merged);
      }
    }
    this.bins.clear();
  }

  // palm crowns between the camera and Kai fade to a see-through ghost instead of blocking the view
  _ghost(tpl) {
    if (!this.ghosts) this.ghosts = [];
    let g = this.ghosts.find((q) => q.tpl === tpl && !q.used);
    if (!g && this.ghosts.filter((q) => q.tpl === tpl).length < 3) {
      const src = this.crownTpl[tpl];
      const m = src.clone('crownGhost', null, true, false);
      const mat = this.M.frond.clone('frondGhost' + this.ghosts.length);
      mat.backFaceCulling = false; mat.needDepthPrePass = true; mat.alpha = 1;
      m.material = mat; m.isVisible = true; m.isPickable = false; m.setEnabled(false);
      g = { tpl, m, mat, used: false }; this.ghosts.push(g);
    }
    return g || null;
  }
  fadeFoliage(dt, cam, tgt) {
    if (!cam || !tgt) return;
    const k = 1 - Math.exp(-dt * 7);
    for (const c of this.crowns) {
      const p = c.m.position;
      let block = false;
      if (Math.abs(p.x - cam.x) < 16 && Math.abs(p.z - cam.z) < 16) {
        for (let i = 0; i <= 8 && !block; i++) {
          const u = 0.2 + i * 0.1; // from near Kai to the camera itself
          const x = tgt.x + (cam.x - tgt.x) * u, y = tgt.y + (cam.y - tgt.y) * u, z = tgt.z + (cam.z - tgt.z) * u;
          const dx = x - p.x, dz = z - p.z, dy = y - p.y;
          if (dy > -2.0 && dy < 0.8 && dx * dx + dz * dz < 3.5 * 3.5) block = true;
        }
      }
      c.fade += ((block ? 1 : 0) - c.fade) * k;
      if (c.fade > 0.02) {
        if (!c.ghost) { c.ghost = this._ghost(c.tpl); if (c.ghost) { c.ghost.used = true; c.ghost.m.setEnabled(true); } }
        if (c.ghost) {
          const g = c.ghost.m; g.position.copyFrom(p); g.rotation.copyFrom(c.m.rotation); g.scaling.copyFrom(c.m.scaling);
          c.ghost.mat.alpha = 1 - 0.78 * c.fade; c.m.isVisible = false;
        }
      } else if (c.ghost) { c.ghost.used = false; c.ghost.m.setEnabled(false); c.ghost = null; c.m.isVisible = true; }
    }
  }

  update(dt, t, cam, tgt) {
    for (const c of this.crowns) { c.m.rotation.z = Math.sin(t * 0.9 + c.ph) * 0.035; c.m.rotation.x = Math.cos(t * 0.7 + c.ph) * 0.03; }
    this.fadeFoliage(dt, cam, tgt);
    for (const a of this.animated) {
      if (a.kind === 'flag') { a.m.rotation.y = Math.sin(t * 2.2) * 0.25; a.m.scaling.x = 1 + Math.sin(t * 3.1) * 0.06; }
      if (a.kind === 'flame') { const f = 1 + Math.sin(t * 13 + a.ph) * 0.12 + Math.sin(t * 21) * 0.06; a.m.scaling.set(f, f * 1.1, f); }
    }
  }
}

export { SPOTS };
