// Level visuals (v4 "cinematic volcanic"): basalt column stacks, crust slabs, rune stones, pumice
// rafts, steam vents, temple sweepers and rams, waystones, chapter shrines, sun coins, heartstones,
// the ember idol, the lava, the sky and three chapter environments (coast, canyon, temple summit).
//
// Performance rules: all static rock of a level is merged into one mesh per material; coins are thin
// instances (one draw call); materials are shared across levels (no shader recompiles); static meshes
// have frozen world matrices; only moving things cast shadows.
import {
  TransformNode, MeshBuilder, Mesh, PBRMaterial, StandardMaterial, Color3, Color4, Vector3, Matrix, Quaternion,
  ParticleSystem, Constants,
} from '@babylonjs/core';
import { Course } from './course.js';
import { Geo, basaltStack, hexColumn, slab, blobOutline, chamferBox, lathe, crystal, beam, rng, hash, tint } from './meshes.js';
import { lavaMaterial, skyMaterial, lavafallMaterial, LavaGlowPlugin, LAVA_LIGHT, THEMES, envCube } from './shaders.js';
import { makeTextures } from './textures.js';

const v3 = (x, y, z) => new Vector3(x, y, z);
const C3 = (h) => Color3.FromHexString(h);

// ------------------------------------------------------------------ shared material library
let LIB = null;
function library(scene) {
  if (LIB && LIB.scene === scene) return LIB;
  const T = makeTextures(scene);
  const pbr = (name, { alb, nrm, col = '#ffffff', rough = 0.9, metal = 0, vc = true, emi, emiCol, emiK = 1, glow = true, env = 0.35, bumpK = 1 }) => {
    const m = new PBRMaterial(name, scene);
    if (alb) m.albedoTexture = alb;
    if (nrm) { m.bumpTexture = nrm; m.bumpTexture.level = bumpK; }
    m.albedoColor = C3(col); m.roughness = rough; m.metallic = metal;
    m.useAmbientOcclusionFromMetallicTextureRed = false;
    if (vc) m.useVertexColors = true; // eslint-disable-line
    if (emi) m.emissiveTexture = emi;
    if (emiCol) m.emissiveColor = C3(emiCol);
    m.emissiveIntensity = emiK;
    m.environmentIntensity = env;
    m.maxSimultaneousLights = 2;
    if (glow) new LavaGlowPlugin(m); // eslint-disable-line no-new
    return m;
  };
  const L = { scene, T };
  L.basalt = pbr('mBasalt', { alb: T.basalt, nrm: T.basaltN, rough: 0.88, bumpK: 0.9 });
  L.temple = pbr('mTemple', { alb: T.temple, nrm: T.templeN, rough: 0.92 });
  L.crust = pbr('mCrust', { alb: T.crust, nrm: T.crustN, rough: 0.8, emi: T.crustGlow, emiCol: '#ff8a40', emiK: 0.9 });
  L.crustHot = pbr('mCrustHot', { alb: T.crust, nrm: T.crustN, rough: 0.8, emi: T.crustGlow, emiCol: '#ffc070', emiK: 2.6 });
  L.rune = pbr('mRune', { alb: T.rune, nrm: T.runeN, rough: 0.85, emi: T.runeGlow, emiCol: '#ffffff', emiK: 1.2 });
  L.pumice = pbr('mPumice', { alb: T.pumice, nrm: T.pumiceN, rough: 0.97 });
  L.pumiceHot = pbr('mPumiceHot', { alb: T.pumice, nrm: T.pumiceN, rough: 0.97, emiCol: '#ff4a10', emiK: 0.55 });
  L.obsidian = pbr('mObsidian', { col: '#ffffff', rough: 0.18, metal: 0.1, env: 1.0 });
  L.bronze = pbr('mBronze', { col: '#9A7040', rough: 0.42, metal: 0.85, vc: false, env: 0.9 });
  L.bronzeHot = pbr('mBronzeHot', { col: '#9A7040', rough: 0.42, metal: 0.85, vc: false, env: 0.9, emiCol: '#ff5a1f', emiK: 1.6 });
  L.sulphur = pbr('mSulphur', { col: '#E8D35C', rough: 0.9, vc: false, emiCol: '#4a3c08', emiK: 1 });
  L.coin = pbr('mCoin', { alb: T.coin, nrm: T.coinN, col: '#FFF1C8', rough: 0.3, metal: 0.65, vc: false, env: 0.8, emiCol: '#5a3c10', emiK: 1, glow: false });
  L.heart = pbr('mHeart', { col: '#3FB5B0', rough: 0.1, metal: 0.0, vc: false, env: 1.2, emiCol: '#1A8C88', emiK: 1.3, glow: false });
  L.idol = pbr('mIdol', { alb: T.temple, col: '#D9B54A', rough: 0.35, metal: 0.7, vc: false, env: 1, emiCol: '#6a4a08', emiK: 1.2, glow: false });
  const unlit = (name, hex, alpha = 1, add = false) => {
    const m = new StandardMaterial(name, scene);
    m.disableLighting = true; m.emissiveColor = C3(hex); m.alpha = alpha;
    if (add) { m.alphaMode = Constants.ALPHA_ADD; m.disableDepthWrite = true; }
    m.fogEnabled = !add;
    return m;
  };
  L.flame = unlit('mFlame', '#FFB347');
  L.flameCore = unlit('mFlameCore', '#FFF0C0');
  L.ember = unlit('mEmberGlow', '#FF5A1F');
  L.glowAdd = unlit('mGlowAdd', '#FF6A20', 0.5, true);
  L.glowAdd.opacityTexture = T.dot;
  L.runeGlowAdd = unlit('mRuneGlowAdd', '#E8D35C', 0.55, true);
  L.runeGlowAdd.opacityTexture = T.dot;
  L.dark = unlit('mDarkHole', '#120806');
  L.blob = new StandardMaterial('mBlob', scene);
  L.blob.diffuseTexture = T.blob; L.blob.useAlphaFromDiffuseTexture = true; L.blob.disableLighting = true; L.blob.emissiveColor = Color3.White(); L.blob.zOffset = -3;
  L.lavafall = lavafallMaterial(scene);
  L.sky = skyMaterial(scene);
  // freeze everything that never changes at run time
  for (const k of ['basalt', 'temple', 'rune', 'pumice', 'obsidian', 'bronze', 'sulphur', 'coin', 'heart', 'idol', 'crust']) L[k].freeze();
  LIB = L;
  return L;
}

const KIND = (p) => (p.elevator ? 'elevator' : p.slider ? 'slider' : p.type);

export class World {
  constructor(scene, level, quality, shadowGen) {
    this.scene = scene;
    this.level = level;
    this.quality = quality;
    this.shadowGen = shadowGen;
    this.L = library(scene);
    this.S = { blobTex: this.L.T.blob, blobMat: this.L.blob };
    this.course = new Course(level);
    this.root = new TransformNode('worldRoot', scene);
    this.disposables = [];
    this.coins = []; this.gems = []; this.relics = [];
    this.vis = [];
    this.time = 0;
    this.chapter = Math.max(1, Math.min(3, level.chapter || 1));
    this.theme = THEMES[this.chapter - 1];
    this.volcanoes = [];
    this.falls = [];
    this.flames = [];
    this.static = new Geo(); this.staticTemple = new Geo(); this.staticObs = new Geo();
    this._atmosphere();
    this._lava();
    this._platforms();
    this._scenery();
    this._flushStatic();
    this._pickups();
    this._ambient();
    this.setQuality(quality);
  }

  get solids() { return this.course.solids; }
  get spinners() { return this.course.spinners; }
  get checkpoints() { return this.course.checkpoints; }
  get lavaY() { return this.course.lavaY; }
  set lavaY(v) { this.course.lavaY = v; LAVA_LIGHT.y = v; }

  _track(x) { this.disposables.push(x); return x; }
  // Medium: only the hero casts (added by the game); High: moving pieces cast as well
  _caster(m) { if (this.shadowGen && this.quality === 'high') this.shadowGen.addShadowCaster(m, false); }
  _mesh(geo, name, mat, { receive = true, freeze = true } = {}) {
    if (!geo.count) return null;
    const m = geo.toMesh(name, this.scene);
    m.material = mat; m.parent = this.root; m.receiveShadows = receive;
    if (freeze) { m.freezeWorldMatrix(); m.doNotSyncBoundingInfo = true; }
    this._track(m);
    return m;
  }

  // ------------------------------------------------------------ sky, fog, lights colours
  _atmosphere() {
    const Th = this.theme, s = this.scene, L = this.L;
    const sky = MeshBuilder.CreateSphere('skyDome', { diameter: 900, segments: 12, sideOrientation: Mesh.BACKSIDE }, s);
    sky.material = L.sky; sky.infiniteDistance = true; sky.isPickable = false; sky.applyFog = false;
    this.sky = this._track(sky);
    const m = L.sky;
    m.setColor3('cZenith', C3(Th.zenith)); m.setColor3('cHorizon', C3(Th.horizon)); m.setColor3('cLow', C3(Th.low));
    m.setColor3('cSun', C3(Th.sun)); m.setVector3('sunDir', v3(...Th.sunDir)); m.setColor3('cGlow', C3(Th.glow));
    m.setFloat('eruption', Th.eruption); m.setFloat('time', 0);
    s.fogMode = 2; s.fogColor = C3(Th.fog); s.fogDensity = Th.fogD;
    s.clearColor = Color4.FromColor3(C3(Th.horizon), 1);
    if (!s.environmentTexture || s.environmentTexture.name !== 'envCube' + this.chapter) {
      if (s.environmentTexture) s.environmentTexture.dispose();
      s.environmentTexture = envCube(s, Th); s.environmentTexture.name = 'envCube' + this.chapter;
    }
    LAVA_LIGHT.color = C3('#FF5A1F').scale(0.95); LAVA_LIGHT.strength = Th.lavaK; LAVA_LIGHT.fall = Th.lavaFall || 0.42;
  }

  _lava() {
    const s = this.scene;
    const sub = this.quality === 'high' ? 72 : this.quality === 'low' ? 28 : 44;
    const lava = MeshBuilder.CreateGround('lava', { width: 380, height: 380, subdivisions: sub }, s);
    lava.material = this._track(lavaMaterial(s, this.theme));
    lava.isPickable = false;
    lava.material.setColor3('fogColor', s.fogColor);
    lava.material.setFloat('fogDensity', s.fogDensity * 0.8);
    lava.alwaysSelectAsActiveMesh = true;
    this.lava = this._track(lava);
    LAVA_LIGHT.y = this.course.lavaY;
  }

  // ------------------------------------------------------------ platforms
  _platforms() {
    const P = this.level.platforms, pal = this.theme.stone;
    const ch = this.chapter;
    const stoneGeo = ch === 3 ? this.staticTemple : this.static;
    const bot = this.level.lavaStart - 3;
    const all = P.concat(this.level.extras || []);
    all.forEach((p, i) => {
      const sd = i < P.length ? this.course.solids[i] : null;
      const top = p.y + p.h / 2;
      const k = KIND(p);
      const seed = Math.floor(p.seed * 1e6) + i * 13;
      const v = { node: null, mesh: null, extra: [] };
      this.vis[i] = v;
      if (['static', 'start', 'checkpoint', 'spinner', 'pusher', 'bounce', 'finish'].includes(k) || (p.extra && !sd)) {
        // fixed ground: basalt column stack rising from the lava (merged into the level mesh)
        const R = k === 'start' || k === 'finish' ? 0.62 : undefined;
        if (ch === 3 && (k === 'static' || k === 'checkpoint') && hash(seed) < 0.55) {
          // temple floor slab on a basalt foundation
          chamferBox(this.staticTemple, p.x, top, p.z, p.w, 0.55, p.d, 0.08, { top: tint(pal.top, 1.05), edge: pal.edge, side: pal.side, low: pal.low });
          basaltStack(this.static, p.x, top - 0.55, p.z, p.w * 0.9, p.d * 0.9, bot, seed, THEMES[0].stone, { R: 0.6, skirt: false });
        } else basaltStack(stoneGeo, p.x, top, p.z, p.w, p.d, bot, seed, ch === 3 ? THEMES[2].stone : pal, { R });
        if (k === 'bounce') this._vent(p, top, i);
        if (k === 'spinner') this._sweeper(p, sd, v, top);
        if (k === 'pusher') this._ram(p, sd, top);
        if (k === 'checkpoint') this._waystone(p, sd, top);
        if (k === 'finish') this._shrine(p, top);
        if (k === 'start' && this.level.num === 1) this._wreck(p, top);
        return;
      }
      // moving / falling pieces get their own node
      const node = new TransformNode('plat' + i, this.scene); node.parent = this.root;
      node.position.set(p.x, p.y, p.z);
      v.node = node;
      const g = new Geo();
      let mat;
      if (k === 'collapse') {
        slab(g, blobOutline(p.w, p.d, 9, 0.12, seed), p.h / 2, p.h, { top: [1, 1, 1], edge: [0.8, 0.8, 0.8], side: [0.55, 0.5, 0.5], low: [0.35, 0.3, 0.3] }, { under: 1.6, seed, taper: 0.7 });
        mat = this.L.crust;
      } else if (k === 'sink') {
        slab(g, blobOutline(p.w, p.d, 14, 0.18, seed), p.h / 2, p.h * 0.8, { top: [1, 1, 1], edge: [0.92, 0.9, 0.88], side: [0.75, 0.72, 0.7], low: [0.5, 0.48, 0.46] }, { bevel: 0.1, taper: 0.8, seed });
        mat = this.L.pumice;
      } else {
        // rune stone: carved block with a darker underside band; drifts on temple magic
        chamferBox(g, 0, p.h / 2, 0, p.w, p.h * 0.7, p.d, 0.12, { top: [1, 1, 1], edge: [0.95, 0.93, 0.9], side: [0.85, 0.82, 0.78], low: [0.5, 0.45, 0.42] });
        slab(g, blobOutline(p.w * 0.8, p.d * 0.8, 8, 0.1, seed), p.h / 2 - p.h * 0.7, p.h * 0.5, { top: [0.5, 0.45, 0.42], edge: [0.5, 0.45, 0.42], side: [0.45, 0.4, 0.37], low: [0.3, 0.27, 0.25] }, { under: 0.9, seed, taper: 0.6 });
        mat = this.L.rune;
        const glow = MeshBuilder.CreateGround('runeGlow' + i, { width: p.w * 1.5, height: p.d * 1.5 }, this.scene);
        glow.material = this.L.runeGlowAdd; glow.parent = node; glow.position.y = -p.h * 0.8; glow.isPickable = false;
        this._track(glow); v.extra.push(glow);
      }
      const mesh = g.toMesh('platMesh' + i, this.scene);
      mesh.material = mat; mesh.parent = node; mesh.receiveShadows = true;
      this._track(mesh); this._track(node);
      v.mesh = mesh;
      this._caster(mesh);
    });
    // pushers are separate solids appended after the platforms
    for (const ps of this.course.pushers) {
      const g = new Geo();
      chamferBox(g, 0, ps.hy, 0, ps.hx * 2, ps.hy * 2, ps.hz * 2, 0.1, { top: [0.9, 0.85, 0.78], edge: [1, 0.95, 0.88], side: [0.75, 0.7, 0.64], low: [0.45, 0.4, 0.36] });
      // carved face on both travel sides: brow + eyes + mouth slabs
      for (const sx of [-1, 1]) {
        const f = g.count;
        chamferBox(g, 0, ps.hy * 1.55, 0, 0.12, 0.18, ps.hz * 1.7, 0.03, { top: [0.6, 0.55, 0.5], edge: [0.7, 0.65, 0.6], side: [0.55, 0.5, 0.45], low: [0.4, 0.35, 0.3] });
        chamferBox(g, 0, ps.hy * 0.8, 0, 0.1, 0.12, ps.hz * 1.2, 0.03, { top: [0.25, 0.2, 0.18], edge: [0.3, 0.25, 0.22], side: [0.2, 0.16, 0.14], low: [0.15, 0.12, 0.1] });
        g.transform(f, { x: sx * ps.hx });
      }
      const m = g.toMesh('ram', this.scene);
      m.material = this.L.temple; m.receiveShadows = true; m.parent = this.root;
      m.position.set(ps.x, ps.y - ps.hy, ps.z);
      ps.mesh = { position: { set: (x, y, z) => m.position.set(x, y - ps.hy, z) } };
      this._track(m); this._caster(m);
      // bronze track groove on the island under it
      const owner = ps.owner.p;
      chamferBox(this.static, owner.x, owner.y + owner.h / 2 + 0.02, ps.z, owner.w * 0.94, 0.05, 0.36, 0.01, { top: [0.12, 0.1, 0.09], edge: [0.2, 0.17, 0.15], side: [0.1, 0.08, 0.07], low: [0.1, 0.08, 0.07] });
    }
  }

  _vent(p, top, i) {
    // steam vent: sulphur crust ring around a dark throat; steam puffs; launch burst on use
    const g = new Geo();
    lathe(g, [[0.25, 0.02], [0.55, 0.16], [0.95, 0.08], [1.15, -0.02]], 14, [[0.95, 0.85, 0.35], [0.9, 0.8, 0.3], [0.7, 0.6, 0.25], [0.4, 0.35, 0.2]], { x: p.x, y: top, z: p.z, jitter: 0.12, seed: i });
    const m = this._mesh(g, 'vent' + i, this.L.sulphur, { freeze: true });
    m.material = this.L.basalt; // basalt material with yellow vertex tint
    const hole = MeshBuilder.CreateDisc('ventHole' + i, { radius: 0.3, tessellation: 12 }, this.scene);
    hole.rotation.x = Math.PI / 2; hole.position.set(p.x, top + 0.035, p.z); hole.material = this.L.dark; hole.parent = this.root; hole.isPickable = false;
    this._track(hole);
    const ps = new ParticleSystem('steam' + i, 40, this.scene);
    ps.particleTexture = this.L.T.smoke; ps.emitter = v3(p.x, top + 0.1, p.z);
    ps.minEmitBox = v3(-0.2, 0, -0.2); ps.maxEmitBox = v3(0.2, 0, 0.2);
    ps.color1 = new Color4(0.95, 0.92, 0.85, 0.35); ps.color2 = new Color4(0.85, 0.82, 0.75, 0.25); ps.colorDead = new Color4(0.7, 0.65, 0.6, 0);
    ps.minSize = 0.5; ps.maxSize = 1.1; ps.minLifeTime = 0.9; ps.maxLifeTime = 1.6;
    ps.direction1 = v3(-0.2, 1, -0.2); ps.direction2 = v3(0.2, 1, 0.2); ps.minEmitPower = 1.2; ps.maxEmitPower = 2.4;
    ps.emitRate = 9; ps.blendMode = ParticleSystem.BLENDMODE_STANDARD; ps.gravity = v3(0, 0.6, 0);
    ps.addSizeGradient(0, 0.5); ps.addSizeGradient(1, 1.8);
    ps.start();
    this._track(ps);
    (this.vents = this.vents || []).push({ i, ps, x: p.x, y: top, z: p.z });
  }

  _sweeper(p, sd, v, top) {
    // carved pillar in the middle, bronze beam(s) with a hot leading edge (telegraph)
    lathe(this.staticTemple.count >= 0 ? this.staticTemple : this.static, [[0.42, 1.25], [0.5, 1.12], [0.38, 1.0], [0.36, 0.15], [0.55, 0.05], [0.62, 0]], 10, [[0.9, 0.85, 0.78], [0.8, 0.75, 0.68], [0.7, 0.66, 0.6], [0.62, 0.58, 0.52], [0.55, 0.5, 0.45], [0.4, 0.36, 0.33]], { x: p.x, y: top, z: p.z });
    const piv = new TransformNode('spinPiv', this.scene); piv.parent = this.root; piv.position.set(p.x, top, p.z);
    const bars = this.course.spinners.filter((s) => s.solid === sd);
    for (const bar of bars) {
      const arm = new TransformNode('arm', this.scene); arm.parent = piv; arm.rotation.y = bar.angle - (bars[0].angle);
      const g = new Geo();
      const len = bar.len, y = (bar.y0 + bar.y1) / 2;
      beam(g, [-len, y - 0.15, 0], [len, y - 0.15, 0], 0.3, 0.3, [0.95, 0.8, 0.6]);
      const m = g.toMesh('sweeper', this.scene); m.material = this.L.bronze; m.parent = arm; this._track(m); this._caster(m);
      // hot leading edges: thin emissive strips on the side that sweeps forward
      const eg = new Geo();
      const dir = -(Math.sign(bar.speed) || 1); // the +x half sweeps towards local -z when the angle grows
      beam(eg, [0.4, y - 0.08, dir * 0.155], [len, y - 0.08, dir * 0.155], 0.035, 0.16, [1, 1, 1]);
      beam(eg, [-len, y - 0.08, -dir * 0.155], [-0.4, y - 0.08, -dir * 0.155], 0.035, 0.16, [1, 1, 1]);
      const e = eg.toMesh('sweepEdge', this.scene); e.material = this.L.ember; e.parent = arm; this._track(e);
      this._track(arm);
    }
    v.spinPivot = piv; v.spinner = bars[0];
    this._track(piv);
  }

  _ram(p, sd, top) { void p; void sd; void top; /* the ram block itself is built with the pushers */ }

  _waystone(p, sd, top) {
    // carved stele with a brazier bowl; ignites when reached
    const x = p.x + p.w / 2 - 0.9, z = p.z + p.d / 2 - 0.9;
    chamferBox(this.staticTemple, x, top + 1.7, z, 0.55, 1.7, 0.55, 0.06, { top: [0.85, 0.8, 0.72], edge: [0.95, 0.9, 0.82], side: [0.7, 0.65, 0.58], low: [0.45, 0.4, 0.36] });
    const bowl = new Geo();
    lathe(bowl, [[0.08, 2.05], [0.42, 2.0], [0.48, 1.9], [0.3, 1.72], [0.12, 1.7]], 12, [0.9, 0.75, 0.55], { x, y: top, z });
    const bm = this._mesh(bowl, 'brazier', this.L.bronze);
    void bm;
    const fl = this._flame(x, top + 2.0, z, 0.55, false);
    sd.checkpoint.flame = fl;
    sd.checkpoint.at = v3(x, top + 2.0, z);
  }

  // flame: two crossed emissive cones flickering + a glow sprite; `lit` decides if it starts burning
  _flame(x, y, z, size, lit) {
    const node = new TransformNode('flame', this.scene); node.parent = this.root; node.position.set(x, y, z);
    const g = new Geo();
    lathe(g, [[0, 1.0], [0.18, 0.62], [0.32, 0.28], [0.3, 0.08], [0.0, 0]], 8, [1, 1, 1]);
    const outer = g.toMesh('flameOuter', this.scene); outer.material = this.L.flame; outer.parent = node; outer.scaling.setAll(size);
    const inner = outer.clone('flameInner'); inner.material = this.L.flameCore; inner.scaling.setAll(size * 0.55); inner.parent = node;
    const glow = MeshBuilder.CreatePlane('flameGlow', { size: size * 4 }, this.scene);
    glow.billboardMode = Mesh.BILLBOARDMODE_ALL; glow.material = this.L.glowAdd; glow.parent = node; glow.position.y = size * 0.4;
    for (const m of [outer, inner, glow]) { m.isPickable = false; this._track(m); }
    this._track(node);
    const f = { node, outer, inner, glow, size, lit, k: lit ? 1 : 0, seed: Math.random() * 10 };
    node.setEnabled(lit);
    this.flames.push(f);
    return f;
  }

  _shrine(p, top) {
    const ch = this.chapter, x = p.x, z = p.z + 1.6;
    const T = this.staticTemple, B = this.static;
    if (this.level.num === 30) { this.beacon = this._flame(x, top + 0.3, z + 3.5, 0.01, false); return; } // the balloon stands here
    if (ch === 1) {
      // beacon cairn: stacked stones, bronze bowl on top
      const r = rng(p.seed * 1e5);
      let y = top;
      for (let k = 0; k < 4; k++) { const w = 1.6 - k * 0.28; const h = 0.45 + r() * 0.15; chamferBox(B, x + (r() - 0.5) * 0.15, y + h, z + (r() - 0.5) * 0.15, w, h, w * 0.9, 0.1, THEMES[0].stone); y += h; }
      const bowl = new Geo();
      lathe(bowl, [[0.1, 0.55], [0.85, 0.5], [0.92, 0.38], [0.55, 0.05], [0.2, 0]], 14, [0.9, 0.75, 0.55], { x, y, z });
      this._mesh(bowl, 'beaconBowl', this.L.bronze);
      this.beacon = this._flame(x, y + 0.5, z, 1.3, false);
      this.beaconAt = v3(x, y + 0.5, z);
    } else if (ch === 2) {
      // canyon gate: two obsidian pillars, a lintel and a hanging brazier
      for (const sx of [-1, 1]) hexColumn(this.staticObs, x + sx * 3.2, z + 1, 0.75, top + 6.5, top - 0.5, 77 + sx, { top: [0.4, 0.4, 0.42], edge: [0.6, 0.6, 0.62], side: [0.22, 0.22, 0.24], low: [0.12, 0.12, 0.13] });
      chamferBox(this.staticObs, x, top + 7.2, z + 1, 8.4, 0.8, 1.3, 0.1, { top: [0.4, 0.4, 0.42], edge: [0.6, 0.6, 0.62], side: [0.25, 0.25, 0.27], low: [0.15, 0.15, 0.16] });
      for (const sx of [-0.35, 0.35]) beam(B, [x + sx, top + 6.4, z + 1], [x + sx * 0.4, top + 3.9, z + 1], 0.05, 0.05, [0.3, 0.25, 0.2]);
      const bowl = new Geo();
      lathe(bowl, [[0.1, 0.45], [0.7, 0.42], [0.75, 0.3], [0.4, 0.02], [0.1, 0]], 12, [0.9, 0.75, 0.55], { x, y: top + 3.4, z: z + 1 });
      this._mesh(bowl, 'gateBowl', this.L.bronze);
      this.beacon = this._flame(x, top + 3.85, z + 1, 1.1, false);
      this.beaconAt = v3(x, top + 3.85, z + 1);
    } else {
      // temple altar: three steps, two guardian statues, a fire altar
      for (let k = 0; k < 3; k++) chamferBox(T, x, top + 0.3 * (k + 1), z + 1 + k * 0.5, 5.2 - k * 1.2, 0.3, 3.2 - k * 0.6, 0.04, THEMES[2].stone);
      for (const sx of [-1, 1]) this._guardian(T, x + sx * 3.3, top, z + 1.6, 0.55, sx);
      const bowl = new Geo();
      lathe(bowl, [[0.1, 0.6], [0.75, 0.56], [0.8, 0.45], [0.45, 0.1], [0.3, 0]], 14, [0.9, 0.75, 0.55], { x, y: top + 0.9, z: z + 1.9 });
      this._mesh(bowl, 'altarBowl', this.L.bronze);
      this.beacon = this._flame(x, top + 1.45, z + 1.9, 1.2, false);
      this.beaconAt = v3(x, top + 1.45, z + 1.9);
    }
  }

  // stylised guardian statue (seated figure with a crowned head), size s (1 = ~5 m tall)
  _guardian(g, x, y, z, s, facing = 1) {
    const from = g.count;
    const P = THEMES[2].stone;
    chamferBox(g, 0, 1.2, 0, 2.2, 1.2, 1.8, 0.12, P); // plinth
    chamferBox(g, 0, 3.6, 0.1, 1.7, 2.4, 1.3, 0.2, P); // body
    chamferBox(g, 0, 4.9, 0.15, 1.15, 1.3, 1.05, 0.18, P); // head
    chamferBox(g, 0, 5.6, 0.15, 1.45, 0.7, 1.2, 0.1, { ...P, top: tint(P.top, 1.1) }); // crown
    chamferBox(g, 0, 4.45, 0.75, 0.22, 0.5, 0.25, 0.06, P); // nose
    chamferBox(g, 0, 4.85, 0.7, 0.9, 0.14, 0.18, 0.04, { ...P, side: tint(P.side, 0.6) }); // brow
    for (const sx of [-0.55, 0.55]) chamferBox(g, sx, 2.6, 0.75, 0.42, 1.2, 0.5, 0.08, P); // fists on knees
    g.transform(from, { x, y, z, s, ry: facing > 0 ? -0.35 : 0.35 });
  }

  _wreck(p, top) {
    // what is left of the camp at the start of the climb: a collapsed ridge tent (canvas slumped over
    // one standing pole), two supply crates and a fallen pole
    const B = this.static;
    const canvas = [0.42, 0.36, 0.29], canvasLo = [0.3, 0.25, 0.2];
    const tx = p.x + 1.9, tz = p.z - 2.3;
    const A = [tx - 1.1, top + 0.05, tz - 0.8], Bq = [tx + 1.0, top + 0.05, tz - 0.9], C = [tx + 1.15, top + 0.05, tz + 0.75], D = [tx - 1.0, top + 0.05, tz + 0.85];
    const ridge0 = [tx - 0.7, top + 0.55, tz - 0.05], ridge1 = [tx + 0.75, top + 1.05, tz + 0.05];
    B.poly([A, ridge0, ridge1, Bq], [canvasLo, canvas, canvas, canvasLo]);
    B.poly([C, ridge1, ridge0, D], [canvasLo, canvas, canvas, canvasLo]);
    B.poly([Bq, ridge1, C], [canvasLo, canvas, canvasLo]);
    B.poly([D, ridge0, A], [canvasLo, canvas, canvasLo]);
    beam(B, [tx + 0.75, top, tz + 0.05], [tx + 0.75, top + 1.08, tz + 0.05], 0.05, 0.05, [0.3, 0.24, 0.18]);
    beam(B, [p.x - 0.6, top + 0.03, p.z - 3.4], [p.x + 0.9, top + 0.06, p.z - 3.0], 0.05, 0.05, [0.3, 0.24, 0.18]);
    const wood = { top: [0.5, 0.38, 0.26], edge: [0.58, 0.45, 0.31], side: [0.4, 0.3, 0.2], low: [0.26, 0.19, 0.13] };
    chamferBox(B, p.x - 2.6, top + 0.5, p.z - 2.4, 0.7, 0.5, 0.5, 0.04, wood);
    chamferBox(B, p.x - 2.05, top + 0.36, p.z - 3.05, 0.5, 0.36, 0.46, 0.04, wood);
  }

  // ------------------------------------------------------------ chapter environments
  _scenery() {
    const P = this.level.platforms;
    const z0 = -40, z1 = P[P.length - 1].z + 70;
    const bot = this.level.lavaStart - 3;
    const r = rng(this.level.num * 7717 + 3);
    const ch = this.chapter;
    if (ch === 1) {
      // coastal basalt cliffs on both sides, taller further out; Mount Ember on the horizon; the Sea Gate
      // stepped basalt headlands on both sides: low near the route, rising into cliffs further out
      for (let z = z0; z < z1; z += 11 + r() * 9) {
        for (const side of [-1, 1]) {
          if (r() < 0.2) continue;
          const x = side * (21 + r() * 20);
          const h = -2.5 + r() * 3 + (Math.abs(x) - 21) * 0.55;
          basaltStack(this.static, x, h, z, 6 + r() * 7, 5 + r() * 6, bot, 900 + Math.floor(z * 7) + side, THEMES[0].stone, { R: 1.0 + r() * 0.5, vary: 1 + h * 0.3 });
        }
      }
      // distant sea stacks
      for (let k = 0; k < 10; k++) { const x = (r() - 0.5) * 200, z = z1 + 20 + r() * 90; basaltStack(this.static, x, 6 + r() * 18, z, 8, 8, bot, 3000 + k, THEMES[0].stone, { R: 1.4, vary: 8 }); }
      this._volcano(95, 0, z1 * 0.55 + 140, 85, 70);
      this.landmark = { x: 95, z: z1 * 0.55 + 140 };
      // the Sea Gate: two giant pillars the climb passes between (half-way), broken lintel
      const mid = P[Math.floor(P.length / 2)];
      const gz = mid.z + 0.5;
      for (const sx of [-1, 1]) hexColumn(this.static, mid.x + sx * 8.5, gz, 1.8, mid.y + 15, bot, 4000 + sx, THEMES[0].stone);
      beam(this.static, [mid.x - 10.2, mid.y + 15.4, gz], [mid.x + 2.5, mid.y + 15.9, gz], 2.0, 1.6, [0.24, 0.21, 0.2]);
      beam(this.static, [mid.x + 6.8, mid.y + 14.8, gz + 0.3], [mid.x + 10.6, mid.y + 15.6, gz], 2.0, 1.6, [0.24, 0.21, 0.2]);
    } else if (ch === 2) {
      // canyon walls of columnar basalt, lava falls pouring from them, obsidian bridges overhead
      for (let z = z0; z < z1; z += 6) {
        for (const side of [-1, 1]) {
          const x = side * (15 + Math.sin(z * 0.05 + side) * 2.5 + r() * 1.5);
          const h = 22 + Math.sin(z * 0.031 + side * 2) * 7 + r() * 5;
          basaltStack(this.static, x + side * 3, h, z, 6.5, 6.2, bot, 5000 + Math.floor(z) * 3 + side, THEMES[1].stone, { R: 1.0, vary: 6 });
        }
      }
      this.landmark = { x: 0, z: z1 };
      let side = 1;
      const fallMeshes = [], glowMeshes = [];
      this.fallGlowNode = new TransformNode('fallGlows', this.scene); this.fallGlowNode.parent = this.root; this._track(this.fallGlowNode);
      for (let z = 15; z < z1; z += 26 + r() * 14) {
        side = -side;
        const x = side * (13.2 + Math.sin(z * 0.05 + side) * 2.5);
        const h = 20 + Math.sin(z * 0.031 + side * 2) * 6;
        const fall = MeshBuilder.CreatePlane('lavafall', { width: 3.2 + r() * 2, height: h - bot }, this.scene);
        fall.position.set(x, (h + bot) / 2, z); fall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
        fallMeshes.push(fall);
        const glow = MeshBuilder.CreateGround('fallGlow', { width: 9, height: 9 }, this.scene);
        glow.position.set(x - side * 1.5, 0, z);
        glowMeshes.push(glow);
        this.falls.push({ x, z, h });
      }
      if (fallMeshes.length) {
        const fm = Mesh.MergeMeshes(fallMeshes, true, true); fm.material = this.L.lavafall; fm.parent = this.root; fm.isPickable = false; fm.freezeWorldMatrix(); this._track(fm);
        const gm = Mesh.MergeMeshes(glowMeshes, true, true); gm.material = this.L.glowAdd; gm.parent = this.fallGlowNode; gm.isPickable = false; this._track(gm);
      }
      for (let z = 30; z < z1; z += 42 + r() * 20) {
        const y = 13 + r() * 5;
        const pts = [];
        for (let k = 0; k <= 6; k++) { const u = k / 6; pts.push([-13 + 26 * u, y + Math.sin(u * Math.PI) * 2.2, z + (r() - 0.5) * 0.6]); }
        for (let k = 0; k < 6; k++) beam(this.staticObs, pts[k], pts[k + 1], 2.2, 0.8, [0.32, 0.3, 0.34]);
        for (let k = 1; k < 6; k += 2) beam(this.static, [pts[k][0], pts[k][1], z], [pts[k][0], pts[k][1] - 4 - r() * 3, z], 0.07, 0.07, [0.25, 0.2, 0.18]);
      }
    } else {
      // the crater rim far away, temple colonnades along the route, guardian heads half sunk in lava
      const rim = new Geo();
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2 + r() * 0.1;
        const cz = (z0 + z1) / 2;
        const R = 170 + r() * 30;
        const hh = 14 + r() * 22;
        lathe(rim, [[2 + r() * 3, hh], [12 + r() * 6, hh * 0.65], [26, hh * 0.2], [34, -10]], 6, [[0.34, 0.27, 0.23], [0.24, 0.2, 0.17], [0.16, 0.13, 0.11], [0.1, 0.08, 0.07]], { x: Math.cos(a) * R, y: bot + 2, z: cz + Math.sin(a) * R, jitter: 0.35, seed: k });
      }
      this.static.append(rim);
      for (let z = z0 + 10; z < z1 - 20; z += 13 + r() * 6) {
        for (const side of [-1, 1]) {
          if (r() < 0.25) continue;
          const x = side * (9 + r() * 4);
          const baseY = 0.5 + (z / Math.max(1, z1)) * (P[P.length - 1].y) * 0.8;
          basaltStack(this.static, x, baseY, z, 3, 3, bot, 7000 + Math.floor(z) + side, THEMES[0].stone, { R: 0.75, skirt: false });
          chamferBox(this.staticTemple, x, baseY + 0.4, z, 2.6, 0.4, 2.6, 0.05, THEMES[2].stone);
          const broken = r();
          const h = broken < 0.4 ? 2 + r() * 2.5 : 6.5;
          lathe(this.staticTemple, [[0.68, h], [0.62, h - 0.3], [0.55, h - 0.6], [0.6, 0.4], [0.75, 0.2], [0.8, 0]], 10, [[0.8, 0.72, 0.62], [0.7, 0.62, 0.52], [0.62, 0.55, 0.46], [0.55, 0.48, 0.4], [0.5, 0.43, 0.36], [0.4, 0.34, 0.28]], { x, y: baseY + 0.4, z, jitter: broken < 0.4 ? 0.15 : 0.03, seed: Math.floor(z) });
          if (broken >= 0.4) chamferBox(this.staticTemple, x, baseY + 0.4 + h + 0.5, z, 1.8, 0.5, 1.8, 0.06, THEMES[2].stone);
        }
      }
      for (let k = 0; k < 3; k++) {
        const side = k % 2 ? -1 : 1;
        this._guardian(this.staticTemple, side * (30 + r() * 10), bot + 2, 30 + k * (z1 / 3), 3.2, -side);
      }
      this.volcanoes.push({ x: 0, y: P[P.length - 1].y + 60, z: z1 + 120, r: 30 });
      this.landmark = { x: P[P.length - 1].x, z: P[P.length - 1].z };
    }
  }

  _volcano(x, y, z, R, H) {
    const g = new Geo();
    // concave cone with a broken crater rim and ridged flanks (high per-segment jitter)
    lathe(g, [[R * 0.13, H - 4], [R * 0.17, H], [R * 0.24, H - 5], [R * 0.36, H * 0.72], [R * 0.52, H * 0.46], [R * 0.74, H * 0.22], [R, 0], [R * 1.05, -12]], 34,
      [[0.7, 0.28, 0.15], [0.32, 0.25, 0.22], [0.26, 0.21, 0.19], [0.2, 0.17, 0.15], [0.16, 0.14, 0.12], [0.13, 0.11, 0.1], [0.1, 0.085, 0.075], [0.08, 0.07, 0.06]], { x, y, z, jitter: 0.26, seed: 3 });
    this.static.append(g);
    // crater glow + lava rivers down the flank
    const glow = MeshBuilder.CreateDisc('craterGlow', { radius: R * 0.17, tessellation: 18 }, this.scene);
    glow.rotation.x = Math.PI / 2; glow.position.set(x, y + H - 1.5, z); glow.material = this.L.ember; glow.parent = this.root; glow.isPickable = false; glow.applyFog = false;
    this._track(glow);
    this.volcanoes.push({ x, y: y + H, z, r: R * 0.17 });
    const smoke = new ParticleSystem('volcanoSmoke', 60, this.scene);
    smoke.particleTexture = this.L.T.smoke; smoke.emitter = v3(x, y + H + 2, z);
    smoke.minEmitBox = v3(-6, 0, -6); smoke.maxEmitBox = v3(6, 0, 6);
    smoke.color1 = new Color4(0.28, 0.22, 0.2, 0.75); smoke.color2 = new Color4(0.2, 0.16, 0.15, 0.65); smoke.colorDead = new Color4(0.3, 0.25, 0.22, 0);
    smoke.minSize = 22; smoke.maxSize = 40; smoke.minLifeTime = 9; smoke.maxLifeTime = 14;
    smoke.direction1 = v3(-0.2, 1, -0.1); smoke.direction2 = v3(0.4, 1, 0.2); smoke.minEmitPower = 3; smoke.maxEmitPower = 5;
    smoke.gravity = v3(1.2, 0.3, 0); smoke.emitRate = 4; smoke.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    smoke.addSizeGradient(0, 0.6); smoke.addSizeGradient(1, 2.4);
    smoke.preWarmCycles = 120; smoke.preWarmStepOffset = 5;
    smoke.start();
    this._track(smoke);
    // lava fountain from the crater (big additive blobs arcing out and falling down the flanks)
    const ft = new ParticleSystem('volcanoFountain', 50, this.scene);
    ft.particleTexture = this.L.T.spark; ft.emitter = v3(x, y + H - 1, z);
    ft.minEmitBox = v3(-3, 0, -3); ft.maxEmitBox = v3(3, 0, 3);
    ft.color1 = new Color4(1, 0.7, 0.3, 1); ft.color2 = new Color4(1, 0.35, 0.08, 1); ft.colorDead = new Color4(0.6, 0.1, 0.02, 0);
    ft.minSize = 2.2; ft.maxSize = 4.5; ft.minLifeTime = 2.2; ft.maxLifeTime = 3.4;
    ft.direction1 = v3(-0.5, 1, -0.4); ft.direction2 = v3(0.5, 1.4, 0.4); ft.minEmitPower = 14; ft.maxEmitPower = 22;
    ft.gravity = v3(0, -14, 0); ft.emitRate = 9; ft.blendMode = ParticleSystem.BLENDMODE_ADD;
    ft.preWarmCycles = 60; ft.preWarmStepOffset = 4;
    ft.start();
    this._track(ft);
    this.fountain = ft;
  }

  _flushStatic() {
    this.groundMesh = this._mesh(this.static, 'basaltMerged', this.L.basalt);
    this.templeMesh = this._mesh(this.staticTemple, 'templeMerged', this.L.temple);
    this.obsMesh = this._mesh(this.staticObs, 'obsidianMerged', this.L.obsidian);
    this.static = this.staticTemple = this.staticObs = null;
  }

  // ------------------------------------------------------------ pickups
  _pickups() {
    const s = this.scene, L = this.L;
    // sun coin: lathed disc with a raised rim; one thin-instanced mesh for the whole level
    const g = new Geo();
    lathe(g, [[0.0, 0.04], [0.21, 0.04], [0.245, 0.05], [0.27, 0.025], [0.27, -0.025], [0.245, -0.05], [0.21, -0.04], [0, -0.04]], 24, [1, 1, 1]);
    // planar face UVs so the sun emblem maps onto both faces
    for (let k = 0; k < g.count; k++) { g.uv[k * 2] = g.p[k * 3] / 0.54 + 0.5; g.uv[k * 2 + 1] = g.p[k * 3 + 2] / 0.54 + 0.5; }
    const coin = g.toMesh('sunCoin', s, { colors: false });
    coin.rotation.x = Math.PI / 2;
    coin.bakeCurrentTransformIntoVertices();
    coin.material = L.coin; coin.parent = null; coin.isPickable = false;
    coin.alwaysSelectAsActiveMesh = true;
    this.coinMesh = this._track(coin);
    const n = this.level.coins.length;
    this.coinMatrices = new Float32Array(Math.max(1, n) * 16);
    const self = this;
    this.level.coins.forEach((c, i) => {
      const proxy = {
        _on: true,
        setEnabled(v) { this._on = v; self._coinDirty = true; },
        isEnabled() { return this._on; },
      };
      this.coins.push({ ...c, cx: c.x, cy: c.y, cz: c.z, mesh: proxy, phase: i * 0.7, idx: i, taken: false });
    });
    if (n) coin.thinInstanceSetBuffer('matrix', this.coinMatrices, 16, false);
    else coin.setEnabled(false);
    // heartstones: small teal crystal clusters
    for (const [i, gm] of this.level.gems.entries()) {
      const cg = new Geo();
      crystal(cg, 0, 0, 0, 0.62, 0.17, [1, 1, 1]);
      crystal(cg, 0.16, -0.05, 0.05, 0.38, 0.11, [0.9, 0.9, 0.9], 0.5, 1);
      crystal(cg, -0.14, -0.05, -0.04, 0.32, 0.1, [0.85, 0.85, 0.85], -0.55, 2);
      const m = cg.toMesh('heartstone' + i, s, { colors: false });
      m.material = L.heart; m.parent = this.root; m.isPickable = false;
      this._track(m);
      this.gems.push({ ...gm, cx: gm.x, cy: gm.y, cz: gm.z, mesh: m, phase: i * 1.3, taken: false });
    }
    // the ember idol (one hidden per level)
    if (this.level.relic) {
      const R = this.level.relic;
      const ig = new Geo();
      chamferBox(ig, 0, 0.36, 0, 0.36, 0.42, 0.26, 0.05, { top: [1, 1, 1], edge: [1, 1, 1], side: [0.9, 0.9, 0.9], low: [0.7, 0.7, 0.7] }); // face
      chamferBox(ig, 0, 0.5, 0, 0.5, 0.18, 0.3, 0.04, { top: [1, 1, 1], edge: [1, 1, 1], side: [0.95, 0.95, 0.95], low: [0.7, 0.7, 0.7] }); // headdress
      chamferBox(ig, 0, 0.27, 0.14, 0.07, 0.14, 0.06, 0.02, { top: [0.8, 0.8, 0.8], edge: [0.8, 0.8, 0.8], side: [0.8, 0.8, 0.8], low: [0.6, 0.6, 0.6] }); // nose
      for (const sx of [-0.08, 0.08]) chamferBox(ig, sx, 0.33, 0.13, 0.08, 0.04, 0.04, 0.01, { top: [0.2, 0.2, 0.2], edge: [0.2, 0.2, 0.2], side: [0.2, 0.2, 0.2], low: [0.2, 0.2, 0.2] });
      chamferBox(ig, 0, -0.02, 0, 0.3, 0.1, 0.22, 0.02, { top: [0.7, 0.7, 0.7], edge: [0.7, 0.7, 0.7], side: [0.6, 0.6, 0.6], low: [0.5, 0.5, 0.5] }); // base
      const m = ig.toMesh('emberIdol', s);
      m.material = L.idol; m.parent = this.root; m.isPickable = false;
      this._track(m);
      const glow = MeshBuilder.CreatePlane('idolGlow', { size: 1.6 }, s);
      glow.billboardMode = Mesh.BILLBOARDMODE_ALL; glow.material = L.runeGlowAdd; glow.parent = m; glow.position.y = 0.25; glow.isPickable = false;
      this._track(glow);
      this.relics.push({ ...R, cx: R.x, cy: R.y, cz: R.z, mesh: m, phase: 0, taken: false });
    }
  }

  // ------------------------------------------------------------ ambient particles
  _ambient() {
    const s = this.scene, T = this.L.T;
    const mk = (name, cap, tex, c1, c2, size, life, blend) => {
      const ps = new ParticleSystem(name, cap, s);
      ps.particleTexture = tex; ps.emitter = v3(0, 0, 0);
      ps.color1 = c1; ps.color2 = c2; ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
      ps.minSize = size[0]; ps.maxSize = size[1]; ps.minLifeTime = life[0]; ps.maxLifeTime = life[1];
      ps.blendMode = blend; ps.start();
      return this._track(ps);
    };
    // embers rising from the lava around the player
    const e = mk('embers', 110, T.spark, new Color4(1, 0.75, 0.35, 1), new Color4(1, 0.35, 0.08, 0.9), [0.05, 0.14], [2.2, 4.2], ParticleSystem.BLENDMODE_ADD);
    e.minEmitBox = v3(-22, 0, -10); e.maxEmitBox = v3(22, 0, 34);
    e.direction1 = v3(-0.4, 1, -0.2); e.direction2 = v3(0.4, 1.6, 0.4); e.minEmitPower = 1.2; e.maxEmitPower = 2.8; e.gravity = v3(0.3, 0.6, 0);
    e.updateSpeed = 0.02;
    this.embers = e;
    // smoke wisps on the lava
    const sm = mk('lavaSmoke', 40, T.smoke, new Color4(0.35, 0.25, 0.22, 0.35), new Color4(0.22, 0.16, 0.14, 0.25), [3, 6], [3, 5.5], ParticleSystem.BLENDMODE_STANDARD);
    sm.minEmitBox = v3(-26, 0, -6); sm.maxEmitBox = v3(26, 0, 40);
    sm.direction1 = v3(-0.2, 1, 0); sm.direction2 = v3(0.3, 1.2, 0.2); sm.minEmitPower = 0.5; sm.maxEmitPower = 1.2; sm.gravity = v3(0.4, 0.2, 0);
    sm.addSizeGradient(0, 0.5); sm.addSizeGradient(1, 1.6);
    this.smoke = sm;
    // ash falling through the air (thicker on the summit)
    const ash = mk('ashFall', 90, T.flake, new Color4(0.75, 0.7, 0.68, 0.7), new Color4(0.5, 0.46, 0.44, 0.5), [0.05, 0.11], [5, 8], ParticleSystem.BLENDMODE_STANDARD);
    ash.minEmitBox = v3(-18, 12, -6); ash.maxEmitBox = v3(18, 14, 30);
    ash.direction1 = v3(-0.3, -1, -0.1); ash.direction2 = v3(0.4, -0.7, 0.2); ash.minEmitPower = 0.6; ash.maxEmitPower = 1.2; ash.gravity = v3(0.2, -0.2, 0);
    ash.minAngularSpeed = -2; ash.maxAngularSpeed = 2;
    this.ash = ash;
    // fire on lit braziers (one system shared by all flames, emits from lit ones)
    const fire = mk('brazierFire', 120, T.flame, new Color4(1, 0.8, 0.4, 0.9), new Color4(1, 0.35, 0.05, 0.7), [0.25, 0.6], [0.4, 0.8], ParticleSystem.BLENDMODE_ADD);
    fire.direction1 = v3(-0.2, 1, -0.2); fire.direction2 = v3(0.2, 1.3, 0.2); fire.minEmitPower = 1.2; fire.maxEmitPower = 2.4; fire.gravity = v3(0, 1, 0);
    fire.addSizeGradient(0, 1); fire.addSizeGradient(1, 0.2);
    fire.emitRate = 0;
    fire.startPositionFunction = (wm, pos) => {
      const lit = this.flames.filter((f) => f.lit && f.size > 0.1);
      const f = lit[Math.floor(Math.random() * lit.length)];
      if (!f) { pos.set(0, -999, 0); return; }
      const p = f.node.position, r = f.size * 0.3;
      pos.set(p.x + (Math.random() - 0.5) * r, p.y + 0.1, p.z + (Math.random() - 0.5) * r);
    };
    this.fire = fire;
  }

  // ------------------------------------------------------------ per-frame
  update(dt, player, simulate = true) {
    this.time += dt;
    const t = this.time;
    if (simulate) this.course.update(dt);
    const lavaY = this.course.lavaY;
    LAVA_LIGHT.y = lavaY;
    const px = player ? player.pos.x : 0, pz = player ? player.pos.z : 0;
    this.lava.position.set(Math.round(px / 6) * 6, lavaY, Math.round(pz / 6) * 6);
    const lm = this.lava.material;
    lm.setFloat('time', t);
    const cam = this.scene.activeCamera;
    if (cam) { lm.setVector3('camPos', cam.position); this.L.lavafall.setVector3('camPos', cam.position); }
    this.L.lavafall.setFloat('time', t);
    this.L.lavafall.setColor3('fogColor', this.scene.fogColor); this.L.lavafall.setFloat('fogDensity', this.scene.fogDensity);
    this.L.sky.setFloat('time', t);
    this.embers.emitter.set(px, lavaY + 0.2, pz);
    this.smoke.emitter.set(px, lavaY + 0.3, pz);
    this.ash.emitter.set(px, (player ? player.pos.y : 0), pz);
    if (this.fallGlowNode) this.fallGlowNode.position.y = lavaY + 0.15;

    for (const sd of this.course.solids) {
      if (sd.isPusher) { sd.mesh.position.set(sd.x, sd.y, sd.z); continue; }
      const v = this.vis[sd.idx];
      if (!v) continue;
      const p = sd.p;
      if (v.node && (p.type === 'moving' || p.type === 'collapse' || p.type === 'sink')) {
        v.node.position.set(sd.x + sd.shakeX, sd.y, sd.z + sd.shakeZ);
        if (p.type === 'collapse') {
          v.node.rotation.set(sd.rx, 0, sd.rz);
          if (!sd.active) v.node.setEnabled(false); else if (!v.node.isEnabled()) v.node.setEnabled(true);
          const warn = sd.state === 'shaking' || sd.state === 'falling';
          const want = warn ? this.L.crustHot : this.L.crust;
          if (v.mesh.material !== want) v.mesh.material = want;
        }
        if (p.type === 'sink') {
          if (!sd.active) v.node.setEnabled(false); else if (!v.node.isEnabled()) v.node.setEnabled(true);
          const want = sd.state === 'sinking' ? this.L.pumiceHot : this.L.pumice;
          if (v.mesh.material !== want) v.mesh.material = want;
        }
        if (p.type === 'moving') for (const e of v.extra) e.visibility = 0.75 + Math.sin(t * 2.2 + sd.idx) * 0.25;
      }
      if (v.spinPivot) v.spinPivot.rotation.y = v.spinner.angle;
    }
    // vents puff harder right after a launch
    if (this.vents) for (const vt of this.vents) { const sd = this.course.solids[vt.i]; vt.ps.emitRate = sd && sd.squash > 0.2 ? 60 : 9; }
    // coins: spin + bob, follow their platform; written straight into the thin-instance buffer
    const M = this.coinMatrices, q = Quaternion.Identity(), sc = v3(1, 1, 1), tr = v3(0, 0, 0), mtx = Matrix.Identity();
    for (const c of this.coins) {
      let bx = c.x, by = c.y, bz = c.z;
      let on = !c.taken && c.mesh._on;
      if (c.plat !== undefined) {
        const sl = this.course.solids[c.plat];
        if (!sl.active) on = false;
        bx += sl.x - sl.p.x; by += sl.y - sl.p.y; bz += sl.z - sl.p.z;
      }
      c.cx = bx; c.cy = by + Math.sin(t * 2.2 + c.phase) * 0.1; c.cz = bz;
      Quaternion.RotationYawPitchRollToRef(t * 2.4 + c.phase, 0, 0, q);
      const k = on ? 1 : 0;
      sc.set(k, k, k); tr.set(c.cx, c.cy, c.cz);
      Matrix.ComposeToRef(sc, q, tr, mtx);
      mtx.copyToArray(M, c.idx * 16);
    }
    if (this.coins.length) this.coinMesh.thinInstanceBufferUpdated('matrix');
    for (const g of this.gems.concat(this.relics)) {
      if (g.taken) continue;
      let bx = g.x, by = g.y, bz = g.z;
      if (g.plat !== undefined) {
        const sl = this.course.solids[g.plat];
        if (!sl.active) { g.mesh.setEnabled(false); continue; }
        bx += sl.x - sl.p.x; by += sl.y - sl.p.y; bz += sl.z - sl.p.z;
      }
      g.cx = bx; g.cy = by + Math.sin(t * 2 + g.phase) * 0.12; g.cz = bz;
      g.mesh.position.set(g.cx, g.cy, g.cz);
      g.mesh.rotation.y = t * 1.2 + g.phase;
    }
    // flames flicker; ignition grows them in
    for (const f of this.flames) {
      if (!f.lit) continue;
      f.k = Math.min(1, f.k + dt * 2.5);
      const fl = 1 + Math.sin(t * 17 + f.seed) * 0.08 + Math.sin(t * 31 + f.seed * 2) * 0.05;
      f.outer.scaling.set(f.size * f.k * (1 + Math.sin(t * 13 + f.seed) * 0.05), f.size * f.k * fl * 1.2, f.size * f.k);
      f.inner.scaling.set(f.size * 0.55 * f.k, f.size * 0.6 * f.k * fl, f.size * 0.55 * f.k);
      f.outer.rotation.y = t * 0.8; f.inner.rotation.y = -t * 1.2;
      f.glow.visibility = (0.55 + Math.sin(t * 9 + f.seed) * 0.1) * f.k;
    }
    this.fire.emitRate = this.flames.some((f) => f.lit && f.size > 0.1) ? (this.quality === 'low' ? 18 : 40) : 0;
  }

  interpolate(alpha) {
    const k = 1 - Math.max(0, Math.min(1, alpha));
    for (const sd of this.course.solids) {
      if (!(sd.dx || sd.dy || sd.dz)) continue;
      if (sd.isPusher) { sd.mesh.position.set(sd.x - sd.dx * k, sd.y - sd.dy * k, sd.z - sd.dz * k); continue; }
      const v = this.vis[sd.idx];
      if (v && v.node && sd.p && sd.p.type === 'moving') v.node.position.set(sd.x - sd.dx * k, sd.y - sd.dy * k, sd.z - sd.dz * k);
    }
  }

  // pickups hidden while the level is only the menu backdrop
  setPickupsVisible(v) {
    this.coinMesh.setEnabled(v && this.coins.length > 0);
    for (const g of this.gems.concat(this.relics)) if (!g.taken) g.mesh.setEnabled(v);
  }

  triggerCollapse(sd) { return this.course.triggerCollapse(sd); }

  restoreCollapsed() {
    this.course.restoreCollapsed();
    for (const sd of this.course.solids) {
      const v = this.vis[sd.idx];
      if (v && v.node && sd.p && (sd.p.type === 'collapse' || sd.p.type === 'sink')) {
        v.node.setEnabled(true); v.node.rotation.set(0, 0, 0);
        v.mesh.material = sd.p.type === 'sink' ? this.L.pumice : this.L.crust;
      }
    }
    for (const g of this.gems.concat(this.relics)) if (!g.taken) g.mesh.setEnabled(true);
  }

  activateCheckpoint(cp) {
    cp.active = true;
    if (cp.flame) { cp.flame.lit = true; cp.flame.k = 0; cp.flame.node.setEnabled(true); }
  }

  lightBeacon() {
    if (this.beacon && !this.beacon.lit) { this.beacon.lit = true; this.beacon.k = 0; this.beacon.node.setEnabled(true); return true; }
    return false;
  }

  setQuality(q) {
    this.quality = q;
    const lo = q === 'low', hi = q === 'high';
    this.embers.emitRate = hi ? 34 : lo ? 10 : 20;
    this.smoke.emitRate = hi ? 6 : lo ? 0 : 3;
    this.ash.emitRate = (this.chapter === 3 ? 1.6 : 1) * (hi ? 14 : lo ? 4 : 8);
    this.lava.material.setFloat('quality', hi ? 1 : 0);
  }

  dispose() {
    this.root.dispose(false, false);
    for (const d of this.disposables) { try { d.dispose(); } catch (_) { /* already gone */ } }
    this.disposables = [];
  }
}

// particle textures for the game's one-shot effects (kept for game.js)
export function makeParticleTextures(scene) {
  const T = makeTextures(scene);
  return { dot: T.dot, smoke: T.smoke, star: T.spark, square: T.flake, spark: T.spark, flame: T.flame, flake: T.flake };
}
