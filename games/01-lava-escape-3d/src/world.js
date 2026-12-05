import {
  MeshBuilder, StandardMaterial, Color3, Color4, Vector3, DynamicTexture, TransformNode,
  ParticleSystem, Mesh,
} from '@babylonjs/core';

// ---------- shared procedural textures ----------
function makeCanvasTexture(name, size, scene, draw, mips = true) {
  const tex = new DynamicTexture(name, { width: size, height: size }, scene, mips);
  const ctx = tex.getContext();
  draw(ctx, size);
  tex.update();
  return tex;
}

function blockTexture(scene, name, base, edge, speck) {
  return makeCanvasTexture(name, 128, scene, (c, s) => {
    c.fillStyle = base; c.fillRect(0, 0, s, s);
    for (let k = 0; k < 220; k++) {
      c.fillStyle = speck[k % speck.length];
      const sz = 2 + Math.random() * 5;
      c.fillRect(Math.random() * s, Math.random() * s, sz, sz);
    }
    c.strokeStyle = edge; c.lineWidth = 6; c.strokeRect(3, 3, s - 6, s - 6);
  });
}

export function particleTexture(scene, name = 'ptex') {
  return makeCanvasTexture(name, 64, scene, (c, s) => {
    const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }, false);
}

function mat(scene, name, color, opts = {}) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(color);
  m.specularColor = new Color3(0.08, 0.08, 0.08);
  if (opts.emissive) m.emissiveColor = Color3.FromHexString(opts.emissive);
  if (opts.tex) m.diffuseTexture = opts.tex;
  return m;
}

// ---------- the level world ----------
export class World {
  constructor(scene, level, quality, shadowGen, glow) {
    this.scene = scene;
    this.level = level;
    this.quality = quality;
    this.shadowGen = shadowGen;
    this.glow = glow;
    this.root = new TransformNode('worldRoot', scene);
    this.solids = [];        // collision boxes
    this.spinners = [];
    this.pushers = [];
    this.coins = [];
    this.gems = [];
    this.checkpoints = [];
    this.disposables = [];
    this.time = 0;
    this.lavaY = level.lavaStart;
    this._buildMaterials();
    this._buildSky();
    this._buildBackground();
    this._buildLava();
    this._buildPlatforms();
    this._buildPickups();
    this._buildParticles();
  }

  _track(x) { this.disposables.push(x); return x; }

  _buildMaterials() {
    const s = this.scene;
    const T = (n, b, e, sp) => this._track(blockTexture(s, n, b, e, sp));
    this.mats = {
      grass: this._track(mat(s, 'grass', '#ffffff', { tex: T('tGrass', '#4cc552', '#2f8f3a', ['#5fd765', '#3fae47', '#6ee374']) })),
      dirt: this._track(mat(s, 'dirt', '#ffffff', { tex: T('tDirt', '#8a5a3b', '#5c3a24', ['#9c6b48', '#734a30', '#a87a55']) })),
      rock: this._track(mat(s, 'rock', '#5b4a63')),
      crumble: this._track(mat(s, 'crumble', '#ffffff', { tex: T('tCrumble', '#d9822b', '#7a3a12', ['#f0a050', '#a85a1e', '#5a2a0c']) })),
      crumbleTop: this._track(mat(s, 'crumbleTop', '#ffffff', { tex: T('tCrumbleTop', '#e8b04a', '#8a4a12', ['#ffd070', '#b8701e', '#6a3410']) })),
      moving: this._track(mat(s, 'moving', '#ffffff', { tex: T('tMove', '#3f8cff', '#1d4fa8', ['#6aaaff', '#2f70e0', '#9cc8ff']), emissive: '#0a1a40' })),
      spinPlat: this._track(mat(s, 'spinPlat', '#ffffff', { tex: T('tSpin', '#b06bff', '#6a2fb0', ['#c890ff', '#8a4ad8', '#e0c0ff']) })),
      bar: this._track(mat(s, 'bar', '#ff3355', { emissive: '#4a0010' })),
      barCap: this._track(mat(s, 'barCap', '#ffffff', { emissive: '#303030' })),
      pusher: this._track(mat(s, 'pusher', '#ffcc00', { emissive: '#3a2a00' })),
      pusherStripe: this._track(mat(s, 'pusherStripe', '#222222')),
      cpPad: this._track(mat(s, 'cpPad', '#2ee6ff', { emissive: '#0a6a80' })),
      cpPadOn: this._track(mat(s, 'cpPadOn', '#7dff9a', { emissive: '#22cc55' })),
      pole: this._track(mat(s, 'pole', '#eeeeee')),
      flag: this._track(mat(s, 'flag', '#2ee6ff', { emissive: '#127f99' })),
      flagOn: this._track(mat(s, 'flagOn', '#5dff7a', { emissive: '#1fa040' })),
      gold: this._track(mat(s, 'gold', '#ffcc22', { emissive: '#8a5a00' })),
      gem: this._track(mat(s, 'gem', '#40f0ff', { emissive: '#1090b0' })),
      finish: this._track(mat(s, 'finish', '#ffffff', { tex: T('tFin', '#f5f1e6', '#c9b98a', ['#ffffff', '#e8dcc0']) })),
      checker: this._track(mat(s, 'checker', '#ffffff', {
        tex: this._track(makeCanvasTexture('tCheck', 128, s, (c, z) => {
          for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * 16, y * 16, 16, 16); }
        })),
      })),
      trophy: this._track(mat(s, 'trophy', '#ffd23f', { emissive: '#a06a00' })),
    };
    this.mats.gold.specularColor = new Color3(1, 0.9, 0.5);
    this.mats.gem.alpha = 0.92;
    for (const k of ['grass', 'dirt', 'crumble', 'crumbleTop', 'moving', 'spinPlat', 'finish']) this.mats[k].specularColor = new Color3(0.05, 0.05, 0.05);
  }

  _buildSky() {
    const s = this.scene;
    const tex = this._track(makeCanvasTexture('tSky', 256, s, (c, z) => {
      const g = c.createLinearGradient(0, 0, 0, z);
      g.addColorStop(0, '#1b0a33');
      g.addColorStop(0.35, '#5a1d5c');
      g.addColorStop(0.55, '#c2410c');
      g.addColorStop(0.7, '#ff8a3d');
      g.addColorStop(1, '#2a0a10');
      c.fillStyle = g; c.fillRect(0, 0, z, z);
      // stars
      c.fillStyle = 'rgba(255,255,255,0.8)';
      for (let i = 0; i < 70; i++) c.fillRect(Math.random() * z, Math.random() * z * 0.35, 1.5, 1.5);
    }, false));
    const sky = MeshBuilder.CreateSphere('sky', { diameter: 1600, segments: 12, sideOrientation: Mesh.BACKSIDE }, s);
    const m = new StandardMaterial('skyMat', s);
    m.emissiveTexture = tex; m.disableLighting = true; m.backFaceCulling = false; m.fogEnabled = false;
    tex.vScale = -1; // gradient top->bottom
    sky.material = m; sky.isPickable = false; sky.infiniteDistance = true;
    this._track(m); this._track(sky);
    sky.parent = this.root;
  }

  _buildBackground() {
    const s = this.scene;
    const L = this.level;
    const midZ = L.finishZ / 2;
    // volcanic mountains ring
    const mMat = this._track(mat(s, 'mount', '#3b2140'));
    const mMat2 = this._track(mat(s, 'mount2', '#5a2a3a'));
    const capMat = this._track(mat(s, 'cap', '#ff6a00', { emissive: '#ff4a00' }));
    capMat.disableLighting = true;
    const baseCone = MeshBuilder.CreateCylinder('mountSrc', { height: 1, diameterTop: 0.12, diameterBottom: 1, tessellation: 6 }, s);
    baseCone.convertToFlatShadedMesh(); baseCone.material = mMat; baseCone.isVisible = false; this._track(baseCone);
    const baseCone2 = baseCone.clone('mountSrc2'); baseCone2.material = mMat2; this._track(baseCone2);
    const capSrc = MeshBuilder.CreateCylinder('capSrc', { height: 1, diameterTop: 0.05, diameterBottom: 1, tessellation: 6 }, s);
    capSrc.material = capMat; capSrc.isVisible = false; this._track(capSrc);
    const count = this.quality === 'high' ? 26 : 14;
    for (let k = 0; k < count; k++) {
      const a = (k / count) * Math.PI * 2 + Math.random() * 0.2;
      const rad = 230 + Math.random() * 120;
      const h = 60 + Math.random() * 110;
      const wdt = h * (1.1 + Math.random() * 0.6);
      const inst = (k % 2 ? baseCone : baseCone2).createInstance('m' + k);
      inst.scaling.set(wdt, h, wdt);
      inst.position.set(Math.cos(a) * rad, -20 + h / 2, midZ + Math.sin(a) * rad);
      inst.rotation.y = Math.random() * 3;
      inst.isPickable = false; inst.parent = this.root;
      inst.freezeWorldMatrix();
      if (k % 4 === 0) {
        const cap = capSrc.createInstance('cap' + k);
        const cw = wdt * 0.14;
        cap.scaling.set(cw, h * 0.12, cw);
        cap.position.set(inst.position.x, -20 + h * 0.94, inst.position.z);
        cap.isPickable = false; cap.parent = this.root; cap.freezeWorldMatrix();
      }
    }
    // blocky clouds
    const cMat = this._track(mat(s, 'cloud', '#ffe6f0', { emissive: '#6a4050' }));
    cMat.alpha = 0.9;
    const cSrc = MeshBuilder.CreateBox('cloudSrc', { size: 1 }, s);
    cSrc.material = cMat; cSrc.isVisible = false; this._track(cSrc);
    this.clouds = [];
    const ccount = this.quality === 'high' ? 22 : 12;
    for (let k = 0; k < ccount; k++) {
      const node = new TransformNode('cloud' + k, s);
      node.parent = this.root;
      const parts = 3 + Math.floor(Math.random() * 3);
      for (let p = 0; p < parts; p++) {
        const b = cSrc.createInstance('cp' + k + '_' + p);
        b.scaling.set(6 + Math.random() * 8, 2.5 + Math.random() * 2.5, 5 + Math.random() * 5);
        b.position.set(p * 5 - parts * 2.5, Math.random() * 2, Math.random() * 4 - 2);
        b.parent = node; b.isPickable = false;
      }
      node.position.set((Math.random() - 0.5) * 260, 25 + Math.random() * 35, midZ + (Math.random() - 0.5) * 360);
      node._speed = 1 + Math.random() * 2;
      this.clouds.push(node);
    }
  }

  _buildLava() {
    const s = this.scene;
    const size = 256;
    const tex = this._track(new DynamicTexture('tLava', { width: size, height: size }, s, true));
    const c = tex.getContext();
    c.fillStyle = '#ff4a00'; c.fillRect(0, 0, size, size);
    for (let k = 0; k < 90; k++) {
      const x = Math.random() * size, y = Math.random() * size, r = 6 + Math.random() * 26;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      const hot = Math.random() < 0.5;
      g.addColorStop(0, hot ? 'rgba(255,230,90,0.95)' : 'rgba(140,20,0,0.85)');
      g.addColorStop(1, 'rgba(255,80,0,0)');
      c.fillStyle = g;
      // tileable: draw wrapped copies
      for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) { c.save(); c.translate(ox, oy); c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fill(); c.restore(); }
    }
    tex.update();
    tex.uScale = 60; tex.vScale = 60;
    this.lavaTex = tex;
    const m = this._track(new StandardMaterial('lavaMat', s));
    m.emissiveTexture = tex; m.diffuseColor = new Color3(0, 0, 0); m.specularColor = new Color3(0, 0, 0);
    m.disableLighting = true; m.fogEnabled = true;
    const lava = MeshBuilder.CreateGround('lava', { width: 1200, height: 1200, subdivisions: 1 }, s);
    lava.material = m; lava.isPickable = false; lava.parent = this.root;
    lava.position.set(0, this.lavaY, this.level.finishZ / 2);
    this.lava = this._track(lava);
    if (this.glow) this.glow.addExcludedMesh(lava);

    // second translucent layer for a flowing look
    const tex2 = tex.clone(); tex2.uScale = 23; tex2.vScale = 23; this._track(tex2);
    const m2 = this._track(new StandardMaterial('lavaMat2', s));
    m2.emissiveTexture = tex2; m2.disableLighting = true; m2.alpha = 0.45; m2.diffuseColor = new Color3(0, 0, 0);
    const lava2 = MeshBuilder.CreateGround('lava2', { width: 1200, height: 1200, subdivisions: 1 }, s);
    lava2.material = m2; lava2.isPickable = false; lava2.parent = this.root;
    this.lava2 = this._track(lava2); this.lavaTex2 = tex2;
    if (this.glow) this.glow.addExcludedMesh(lava2);
  }

  _addShadowCaster(mesh) { if (this.shadowGen) this.shadowGen.addShadowCaster(mesh, false); }

  _buildPlatforms() {
    const s = this.scene;
    const M = this.mats;
    const unit = (name, material) => {
      const b = MeshBuilder.CreateBox(name, { size: 1 }, s);
      b.material = material; b.isVisible = false; b.receiveShadows = true; b.isPickable = false;
      return this._track(b);
    };
    const src = {
      grass: unit('uGrass', M.grass), dirt: unit('uDirt', M.dirt), crumble: unit('uCrumble', M.crumble), crumbleTop: unit('uCrumbleTop', M.crumbleTop),
      moving: unit('uMoving', M.moving), spin: unit('uSpin', M.spinPlat), finish: unit('uFinish', M.finish), checker: unit('uChecker', M.checker),
    };
    const rockSrc = MeshBuilder.CreateCylinder('rockSrc', { height: 1, diameterTop: 1.414, diameterBottom: 0.05, tessellation: 4 }, s);
    rockSrc.rotation.y = Math.PI / 4; rockSrc.bakeCurrentTransformIntoVertices(); rockSrc.convertToFlatShadedMesh();
    rockSrc.material = this.mats.rock; rockSrc.isVisible = false; this._track(rockSrc);

    this.platformNodes = [];
    this.level.platforms.forEach((p, idx) => {
      const node = new TransformNode('plat' + idx, s);
      node.parent = this.root;
      node.position.set(p.x, p.y, p.z);
      const add = (source, sx, sy, sz, px, py, pz) => {
        const inst = source.createInstance('pi' + idx + '_' + node.getChildren().length);
        inst.scaling.set(sx, sy, sz); inst.position.set(px, py, pz); inst.parent = node; inst.isPickable = false;
        return inst;
      };
      const topH = 0.35;
      let topSrc = src.grass, bodySrc = src.dirt;
      if (p.type === 'collapse') { topSrc = src.crumbleTop; bodySrc = src.crumble; }
      if (p.type === 'moving') { topSrc = src.moving; bodySrc = src.moving; }
      if (p.type === 'spinner') { topSrc = src.spin; bodySrc = src.dirt; }
      if (p.type === 'finish') { topSrc = src.finish; bodySrc = src.dirt; }
      add(bodySrc, p.w, p.h - topH, p.d, 0, -topH / 2, 0);
      add(topSrc, p.w + 0.12, topH, p.d + 0.12, 0, p.h / 2 - topH / 2, 0);
      if (p.type !== 'moving' && p.type !== 'collapse') {
        const rh = Math.min(6, 1.5 + (p.w + p.d) * 0.45);
        add(rockSrc, p.w * 0.92, rh, p.d * 0.92, 0, -p.h / 2 - rh / 2, 0);
      } else if (p.type === 'collapse') {
        add(rockSrc, p.w * 0.8, 1.4, p.d * 0.8, 0, -p.h / 2 - 0.7, 0);
      }
      const solid = {
        idx, p, node, type: p.type,
        hx: p.w / 2, hy: p.h / 2, hz: p.d / 2,
        x: p.x, y: p.y, z: p.z, dx: 0, dy: 0, dz: 0,
        active: true, state: 'idle', timer: 0, vy: 0,
      };
      this.solids.push(solid);
      this.platformNodes.push(node);

      if (p.type === 'checkpoint') this._buildCheckpoint(node, p, solid);
      if (p.type === 'finish') this._buildFinish(node, p, add, src);
      if (p.type === 'spinner') this._buildSpinner(node, p, solid);
      if (p.type === 'pusher') this._buildPusher(node, p, solid);
      if (p.type === 'start') {
        // decorative lava-warning posts on start island
        add(src.checker, 2.2, 0.06, 2.2, 0, p.h / 2 + 0.03, -1.5);
      }
      if (p.type === 'static' || p.type === 'start') { node.computeWorldMatrix(true); node.getChildMeshes().forEach((m) => m.freezeWorldMatrix()); }
    });
    for (const ps of this.pushers) this.solids.push(ps);
  }

  _buildCheckpoint(node, p, solid) {
    const s = this.scene;
    const pad = MeshBuilder.CreateCylinder('cpPad', { height: 0.12, diameter: 3.2, tessellation: 20 }, s);
    pad.material = this.mats.cpPad; pad.parent = node; pad.position.y = p.h / 2 + 0.06; pad.isPickable = false;
    const pole = MeshBuilder.CreateBox('cpPole', { width: 0.18, height: 3.4, depth: 0.18 }, s);
    pole.material = this.mats.pole; pole.parent = node; pole.position.set(p.w / 2 - 0.5, p.h / 2 + 1.7, 0); pole.isPickable = false;
    const flag = MeshBuilder.CreateBox('cpFlag', { width: 1.4, height: 0.9, depth: 0.08 }, s);
    flag.material = this.mats.flag; flag.parent = node; flag.position.set(p.w / 2 - 0.5 - 0.75, p.h / 2 + 2.9, 0); flag.isPickable = false;
    this._track(pad); this._track(pole); this._track(flag);
    this._addShadowCaster(pole);
    const cp = { solid, pad, flag, active: false, x: p.x, y: p.y + p.h / 2, z: p.z };
    solid.checkpoint = cp;
    this.checkpoints.push(cp);
  }

  _buildFinish(node, p, add, src) {
    const s = this.scene;
    const top = p.h / 2;
    // checkered finish strip + arch
    add(src.checker, p.w - 1, 0.06, 2, 0, top + 0.03, -p.d / 2 + 1.4);
    const archMat = this.mats.gold;
    const l = MeshBuilder.CreateBox('archL', { width: 0.6, height: 4.5, depth: 0.6 }, s);
    const rgt = MeshBuilder.CreateBox('archR', { width: 0.6, height: 4.5, depth: 0.6 }, s);
    const t = MeshBuilder.CreateBox('archT', { width: 6.6, height: 0.8, depth: 0.7 }, s);
    for (const [m, x, y] of [[l, -3, top + 2.25], [rgt, 3, top + 2.25], [t, 0, top + 4.6]]) {
      m.material = archMat; m.parent = node; m.position.set(x, y, -p.d / 2 + 1.4); m.isPickable = false; this._track(m); this._addShadowCaster(m);
    }
    // trophy
    const trophy = new TransformNode('trophy', s);
    trophy.parent = node; trophy.position.set(0, top, 1.5);
    const base = MeshBuilder.CreateBox('tBase', { width: 1.6, height: 0.5, depth: 1.6 }, s);
    const stem = MeshBuilder.CreateCylinder('tStem', { height: 1.1, diameterTop: 0.35, diameterBottom: 0.6, tessellation: 8 }, s);
    const cup = MeshBuilder.CreateCylinder('tCup', { height: 1.3, diameterTop: 1.7, diameterBottom: 0.7, tessellation: 8 }, s);
    const hL = MeshBuilder.CreateTorus('tHL', { diameter: 0.8, thickness: 0.16, tessellation: 12 }, s);
    const hR = hL.clone('tHR');
    base.position.y = 0.25; stem.position.y = 1.05; cup.position.y = 2.25;
    hL.rotation.z = Math.PI / 2; hR.rotation.z = Math.PI / 2; hL.position.set(-0.85, 2.3, 0); hR.position.set(0.85, 2.3, 0);
    for (const m of [base, stem, cup, hL, hR]) { m.material = this.mats.trophy; m.parent = trophy; m.isPickable = false; this._track(m); this._addShadowCaster(m); }
    base.material = this.mats.dirt;
    this.trophy = trophy;
  }

  _buildSpinner(node, p, solid) {
    const s = this.scene;
    const hub = MeshBuilder.CreateCylinder('hub', { height: 1.2, diameter: 0.9, tessellation: 10 }, s);
    hub.material = this.mats.barCap; hub.parent = node; hub.position.y = p.h / 2 + 0.6; hub.isPickable = false;
    const pivot = new TransformNode('pivot', s);
    pivot.parent = node; pivot.position.y = p.h / 2 + 0.55;
    const bar = MeshBuilder.CreateBox('bar', { width: p.spin.len * 2, height: 0.5, depth: 0.5 }, s);
    bar.material = this.mats.bar; bar.parent = pivot; bar.isPickable = false;
    const capA = MeshBuilder.CreateBox('capA', { width: 0.5, height: 0.6, depth: 0.6 }, s);
    capA.material = this.mats.barCap; capA.parent = pivot; capA.position.x = p.spin.len - 0.25; capA.isPickable = false;
    const capB = capA.clone('capB'); capB.parent = pivot; capB.position.x = -p.spin.len + 0.25;
    for (const m of [hub, bar, capA, capB]) { this._track(m); this._addShadowCaster(m); }
    this.spinners.push({ solid, pivot, len: p.spin.len, speed: p.spin.speed, angle: p.spin.phase, y0: 0.3, y1: 0.8, ht: 0.25 });
  }

  _buildPusher(node, p, solid) {
    const s = this.scene;
    const block = MeshBuilder.CreateBox('pusher', { width: 1.3, height: 1.5, depth: 1.3 }, s);
    block.material = this.mats.pusher; block.isPickable = false; block.parent = this.root;
    const stripe = MeshBuilder.CreateBox('pStripe', { width: 1.34, height: 0.25, depth: 1.34 }, s);
    stripe.material = this.mats.pusherStripe; stripe.parent = block; stripe.position.y = 0.35; stripe.isPickable = false;
    this._track(block); this._track(stripe); this._addShadowCaster(block);
    const top = p.y + p.h / 2;
    const pz = p.z + (Math.random() < 0.5 ? -1 : 1) * 1.2;
    const ps = {
      type: 'pusher', hx: 0.65, hy: 0.75, hz: 0.65, x: p.x, y: top + 0.75, z: pz, dx: 0, dy: 0, dz: 0,
      active: true, mesh: block, cx: p.x, amp: Math.min(p.push.amp, p.w / 2 - 0.65), speed: p.push.speed, phase: p.push.phase, isPusher: true,
    };
    block.position.set(ps.x, ps.y, ps.z);
    this.pushers.push(ps); // added to solids after all platforms so solids[i] === platform i
  }

  _buildPickups() {
    const s = this.scene;
    const coinSrc = MeshBuilder.CreateCylinder('coinSrc', { height: 0.14, diameter: 0.75, tessellation: 14 }, s);
    coinSrc.rotation.x = Math.PI / 2; coinSrc.bakeCurrentTransformIntoVertices();
    coinSrc.material = this.mats.gold; coinSrc.isVisible = false; coinSrc.isPickable = false; this._track(coinSrc);
    const gemSrc = MeshBuilder.CreatePolyhedron('gemSrc', { type: 1, size: 0.42 }, s);
    gemSrc.scaling.y = 1.4; gemSrc.bakeCurrentTransformIntoVertices();
    gemSrc.material = this.mats.gem; gemSrc.isVisible = false; gemSrc.isPickable = false; this._track(gemSrc);
    this.level.coins.forEach((c, k) => {
      const m = coinSrc.createInstance('coin' + k);
      m.position.set(c.x, c.y, c.z); m.isPickable = false; m.parent = this.root;
      this.coins.push({ mesh: m, x: c.x, y: c.y, z: c.z, plat: c.plat, taken: false, ox: 0, phase: k * 0.37 });
    });
    this.level.gems.forEach((g, k) => {
      const m = gemSrc.createInstance('gem' + k);
      m.position.set(g.x, g.y, g.z); m.isPickable = false; m.parent = this.root;
      this.gems.push({ mesh: m, x: g.x, y: g.y, z: g.z, plat: g.plat, taken: false, phase: k });
    });
  }

  _buildParticles() {
    const s = this.scene;
    const tex = this._track(particleTexture(s, 'ptexWorld'));
    this.ptex = tex;
    // embers rising from lava around the player
    const em = new ParticleSystem('embers', this.quality === 'high' ? 400 : 140, s);
    em.particleTexture = tex;
    em.emitter = new Vector3(0, 0, 0);
    em.minEmitBox = new Vector3(-18, 0, -14); em.maxEmitBox = new Vector3(18, 0.5, 22);
    em.color1 = new Color4(1, 0.75, 0.2, 1); em.color2 = new Color4(1, 0.3, 0.05, 1); em.colorDead = new Color4(0.3, 0, 0, 0);
    em.minSize = 0.12; em.maxSize = 0.35; em.minLifeTime = 1.5; em.maxLifeTime = 3.5;
    em.emitRate = this.quality === 'high' ? 90 : 35;
    em.direction1 = new Vector3(-0.3, 1, -0.3); em.direction2 = new Vector3(0.3, 1.6, 0.3);
    em.minEmitPower = 1; em.maxEmitPower = 2.5; em.gravity = new Vector3(0, 0.6, 0);
    em.blendMode = ParticleSystem.BLENDMODE_ADD;
    em.start();
    this.embers = this._track(em);
    // lava bubbles (pop near surface)
    const bub = new ParticleSystem('bubbles', 120, s);
    bub.particleTexture = tex; bub.emitter = new Vector3(0, 0, 0);
    bub.minEmitBox = new Vector3(-14, 0, -10); bub.maxEmitBox = new Vector3(14, 0.1, 18);
    bub.color1 = new Color4(1, 0.9, 0.3, 1); bub.color2 = new Color4(1, 0.45, 0, 1); bub.colorDead = new Color4(0.4, 0.05, 0, 0);
    bub.minSize = 0.4; bub.maxSize = 1.1; bub.minLifeTime = 0.3; bub.maxLifeTime = 0.7;
    bub.emitRate = this.quality === 'high' ? 40 : 15;
    bub.direction1 = new Vector3(0, 1, 0); bub.direction2 = new Vector3(0, 2, 0); bub.minEmitPower = 1; bub.maxEmitPower = 2;
    bub.gravity = new Vector3(0, -6, 0); bub.blendMode = ParticleSystem.BLENDMODE_ADD;
    bub.start();
    this.bubbles = this._track(bub);
  }

  // ---------- per-frame ----------
  update(dt, player) {
    this.time += dt;
    const t = this.time;
    // lava texture flow
    this.lavaTex.uOffset = (t * 0.012) % 1; this.lavaTex.vOffset = (Math.sin(t * 0.3) * 0.02 + t * 0.004) % 1;
    this.lavaTex2.uOffset = -(t * 0.02) % 1; this.lavaTex2.vOffset = (t * 0.015) % 1;
    this.lava.position.y = this.lavaY + Math.sin(t * 1.3) * 0.05;
    this.lava2.position.y = this.lavaY + 0.06 + Math.sin(t * 1.7 + 1) * 0.05;
    const px = player.pos.x, pz = player.pos.z;
    this.embers.emitter.set(px, this.lavaY, pz);
    this.bubbles.emitter.set(px, this.lavaY, pz);

    for (const c of this.clouds) { c.position.x += c._speed * dt; if (c.position.x > 160) c.position.x = -160; }

    // platforms
    for (const sld of this.solids) {
      const ox = sld.x, oy = sld.y, oz = sld.z;
      const p = sld.p;
      if (sld.isPusher) {
        sld.x = sld.cx + Math.sin(t * sld.speed + sld.phase) * sld.amp;
        sld.mesh.position.set(sld.x, sld.y, sld.z);
      } else if (p && p.type === 'moving') {
        const off = Math.sin(t * p.move.speed + p.move.phase) * p.move.amp;
        if (p.move.axis === 'x') sld.x = p.x + off; else sld.y = p.y + off;
        sld.node.position.set(sld.x, sld.y, sld.z);
      } else if (p && p.type === 'collapse') {
        if (sld.state === 'shaking') {
          sld.timer -= dt;
          sld.node.position.set(p.x + (Math.random() - 0.5) * 0.14, p.y + (Math.random() - 0.5) * 0.08, p.z + (Math.random() - 0.5) * 0.14);
          if (sld.timer <= 0) { sld.state = 'falling'; sld.vy = 0; }
        } else if (sld.state === 'falling') {
          sld.vy -= 22 * dt; sld.y += sld.vy * dt;
          sld.node.position.set(p.x, sld.y, p.z);
          sld.node.rotation.x += dt * 0.6; sld.node.rotation.z += dt * 0.4;
          if (sld.y < this.lavaY - 4) { sld.active = false; sld.node.setEnabled(false); sld.state = 'gone'; }
        }
      }
      sld.dx = sld.x - ox; sld.dy = sld.y - oy; sld.dz = sld.z - oz;
    }
    for (const sp of this.spinners) { sp.angle += sp.speed * dt; sp.pivot.rotation.y = sp.angle; }

    // pickups animation
    for (const c of this.coins) {
      if (c.taken) continue;
      c.mesh.rotation.y = t * 3 + c.phase;
      let bx = c.x, by = c.y, bz = c.z;
      if (c.plat !== undefined) { const sl = this.solids[c.plat]; bx += sl.x - sl.p.x; by += sl.y - sl.p.y; }
      c.cx = bx; c.cy = by + Math.sin(t * 2 + c.phase) * 0.12; c.cz = bz;
      c.mesh.position.set(c.cx, c.cy, c.cz);
      if (c.plat !== undefined && !this.solids[c.plat].active) c.mesh.setEnabled(false);
    }
    for (const g of this.gems) {
      if (g.taken) continue;
      g.mesh.rotation.y = t * 1.6 + g.phase;
      let bx = g.x, by = g.y;
      if (g.plat !== undefined) { const sl = this.solids[g.plat]; bx += sl.x - sl.p.x; by += sl.y - sl.p.y; }
      g.cx = bx; g.cy = by + Math.sin(t * 2.4 + g.phase) * 0.18; g.cz = g.z;
      g.mesh.position.set(g.cx, g.cy, g.cz);
      if (g.plat !== undefined && !this.solids[g.plat].active) g.mesh.setEnabled(false);
    }
    // checkpoint pads pulse
    for (const cp of this.checkpoints) {
      const k = 1 + Math.sin(t * 4) * 0.04;
      cp.pad.scaling.set(k, 1, k);
      cp.flag.rotation.y = Math.sin(t * 3 + cp.z) * 0.2;
    }
    if (this.trophy) this.trophy.rotation.y = t * 0.8;
  }

  triggerCollapse(sld) {
    if (sld.state !== 'idle') return false;
    sld.state = 'shaking'; sld.timer = sld.p.delay;
    return true;
  }

  // Restore platforms that collapsed (used on respawn).
  restoreCollapsed() {
    for (const sld of this.solids) {
      if (sld.p && sld.p.type === 'collapse' && sld.state !== 'idle') {
        sld.state = 'idle'; sld.active = true; sld.y = sld.p.y; sld.vy = 0;
        sld.node.setEnabled(true); sld.node.position.set(sld.p.x, sld.p.y, sld.p.z); sld.node.rotation.set(0, 0, 0);
      }
    }
    for (const c of this.coins) if (!c.taken) c.mesh.setEnabled(true);
    for (const g of this.gems) if (!g.taken) g.mesh.setEnabled(true);
  }

  activateCheckpoint(cp) {
    cp.active = true;
    cp.pad.material = this.mats.cpPadOn;
    cp.flag.material = this.mats.flagOn;
  }

  dispose() {
    this.root.dispose(false, false);
    for (const d of this.disposables) { try { d.dispose(); } catch (_) {} }
    this.disposables = [];
  }
}
