// Level visuals: rounded floating islands, hazards, pickups, checkpoints, finish, lava, sky and
// background layers. Gameplay state lives in course.js; this file only draws it.
import {
  MeshBuilder, StandardMaterial, Color3, Color4, Vector3, DynamicTexture, TransformNode, ParticleSystem,
  Mesh, VertexBuffer, ReflectionProbe, RenderTargetTexture, FresnelParameters, Texture,
} from '@babylonjs/core';
import { Course } from './course.js';
import { roundedBox, rockUnderside, boulder, coinMesh, gemMesh, crystalMesh, mountainRing, hash, hex } from './meshes.js';
import { lavaMaterial, skyMaterial, BIOMES } from './shaders.js';

export const PAL = {
  plum: '#2A1745', magma: '#FF6B1F', gold: '#FFC93C', mint: '#3FE0A8', sky: '#3FA9FF', cream: '#FFF4E0',
};

// ---------- canvas textures ----------
function canvasTex(name, w, h, scene, draw, opts = {}) {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, opts.mips ?? true);
  const c = t.getContext();
  draw(c, w, h);
  t.update();
  if (opts.alpha) t.hasAlpha = true;
  return t;
}

export function makeParticleTextures(scene) {
  const dot = canvasTex('pDot', 64, 64, scene, (c, s) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }, { mips: false });
  const star = canvasTex('pStar', 64, 64, scene, (c) => {
    c.translate(32, 32);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const r = i % 2 ? 6 : 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  }, { mips: false });
  const smoke = canvasTex('pSmoke', 128, 128, scene, (c) => {
    for (let k = 0; k < 7; k++) {
      const x = 64 + Math.cos(k * 2.1) * 22, y = 64 + Math.sin(k * 1.7) * 18, r = 30 + (k % 3) * 8;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, 128, 128);
    }
  }, { mips: false });
  const square = canvasTex('pSquare', 16, 16, scene, (c) => { c.fillStyle = '#fff'; c.fillRect(2, 2, 12, 12); }, { mips: false });
  for (const t of [dot, star, smoke, square]) t.hasAlpha = true;
  return { dot, star, smoke, square };
}

// ---------- shared (cross-level) resources ----------
function shared(scene) {
  if (scene._lavaShared) return scene._lavaShared;
  const S = {};
  S.ptex = makeParticleTextures(scene);
  S.detail = canvasTex('detailTex', 256, 256, scene, (c, s) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, s, s);
    for (let k = 0; k < 90; k++) {
      const x = hash(k) * s, y = hash(k + 99) * s, r = 10 + hash(k + 7) * 34;
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${hash(k + 3) > 0.5 ? '255,255,255' : '200,190,200'},0.35)`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, 0, s, s);
    }
    for (let k = 0; k < 500; k++) { c.fillStyle = `rgba(90,60,90,${0.05 + hash(k + 5) * 0.08})`; c.fillRect(hash(k + 11) * s, hash(k + 13) * s, 2, 2); }
  });
  S.detail.wrapU = S.detail.wrapV = Texture.WRAP_ADDRESSMODE;
  // vertex-coloured toy material for islands
  const vc = new StandardMaterial('vcMat', scene);
  vc.diffuseTexture = S.detail;
  vc.specularColor = new Color3(0.12, 0.1, 0.1); vc.specularPower = 24;
  vc.emissiveColor = new Color3(0.03, 0.02, 0.05);
  S.vc = vc;
  const flat = (n, c, o = {}) => {
    const m = new StandardMaterial(n, scene);
    m.diffuseColor = hex(c); m.specularColor = new Color3(o.spec ?? 0.15, o.spec ?? 0.15, o.spec ?? 0.15); m.specularPower = o.pow ?? 32;
    if (o.em) m.emissiveColor = hex(o.em);
    if (o.tex) m.diffuseTexture = o.tex;
    if (o.alpha !== undefined) m.alpha = o.alpha;
    return m;
  };
  S.flat = flat;
  // gold for coins: warm diffuse + bright spec + sky reflection, no bloom-level emissive
  // v3: lemon-gold face + cool cyan rim glint + navy outline, so coins never melt into the orange lava
  S.gold = flat('goldMat', '#ffdc3a', { spec: 0.75, pow: 64, em: '#3a2c00' });
  S.gold.emissiveFresnelParameters = new FresnelParameters({ leftColor: new Color3(0.35, 0.85, 1), rightColor: Color3.Black(), power: 2.2, bias: 0.02 });
  S.goldDark = flat('goldDarkMat', '#d88a12', { spec: 0.6, pow: 32, em: '#3d2000' });
  S.gem = flat('gemMat', '#4fe8ff', { spec: 1, pow: 96, em: '#0d5a7a' });
  S.gem.alpha = 0.92;
  S.stripes = canvasTex('stripeTex', 256, 64, scene, (c) => {
    c.fillStyle = '#ff4d5e'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#fff4e0';
    for (let x = -64; x < 256; x += 48) { c.beginPath(); c.moveTo(x, 64); c.lineTo(x + 24, 64); c.lineTo(x + 64 + 24, 0); c.lineTo(x + 64, 0); c.fill(); }
  });
  S.bar = flat('barMat', '#ffffff', { spec: 0.4, pow: 40, tex: S.stripes });
  S.barFres = new FresnelParameters({ leftColor: new Color3(1, 0.5, 0.3), rightColor: Color3.Black(), power: 2 });
  S.bar.emissiveFresnelParameters = S.barFres;
  S.stone = flat('stoneMat', '#8b6fa8', { spec: 0.1 });
  S.pusherTex = canvasTex('pusherTex', 256, 256, scene, (c) => {
    c.fillStyle = '#ffc93c'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#2a1745';
    for (let x = -256; x < 256; x += 64) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 32, 256); c.lineTo(x + 96, 192); c.lineTo(x + 64, 192); c.fill(); }
    // angry face
    c.fillStyle = '#2a1745';
    c.beginPath(); c.ellipse(80, 108, 20, 26, 0, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.ellipse(176, 108, 20, 26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(86, 98, 7, 0, 7); c.fill(); c.beginPath(); c.arc(182, 98, 7, 0, 7); c.fill();
    c.lineWidth = 14; c.lineCap = 'round'; c.strokeStyle = '#2a1745';
    c.beginPath(); c.moveTo(52, 62); c.lineTo(108, 80); c.stroke(); c.beginPath(); c.moveTo(204, 62); c.lineTo(148, 80); c.stroke();
    c.beginPath(); c.moveTo(100, 160); c.quadraticCurveTo(128, 145, 156, 160); c.stroke();
  });
  S.pusherTex.uOffset = 0.5; S.pusherTex.vOffset = 0.5;
  S.pusher = flat('pusherMat', '#ffffff', { spec: 0.25, tex: S.pusherTex });
  S.bounceTex = canvasTex('bounceTex', 256, 128, scene, (c) => {
    c.fillStyle = '#ff5fa2'; c.fillRect(0, 0, 256, 128);
    c.fillStyle = '#ffe3f0';
    for (let k = 0; k < 14; k++) { c.beginPath(); c.arc(hash(k * 3) * 256, hash(k * 5 + 1) * 110, 8 + hash(k) * 10, 0, 7); c.fill(); }
  });
  S.bounce = flat('bounceMat', '#ffffff', { spec: 0.5, pow: 40, tex: S.bounceTex, em: '#3a0820' });
  S.crackTex = canvasTex('crackTex', 256, 256, scene, (c) => {
    c.clearRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(70,25,10,0.9)'; c.lineCap = 'round';
    const branch = (x, y, a, len, w, d) => {
      if (d > 4 || len < 6) return;
      const x2 = x + Math.cos(a) * len, y2 = y + Math.sin(a) * len;
      c.lineWidth = w; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke();
      branch(x2, y2, a + (hash(x2 + d) - 0.5) * 1.2, len * 0.75, w * 0.7, d + 1);
      if (hash(y2 + d) > 0.45) branch(x2, y2, a + (hash(x2 * 3) > 0.5 ? 1 : -1) * 0.9, len * 0.6, w * 0.6, d + 1);
    };
    for (let k = 0; k < 6; k++) branch(128, 128, (k / 6) * Math.PI * 2 + 0.3, 46, 7, 0);
  });
  S.crackTex.hasAlpha = true;
  S.crack = flat('crackMat', '#ffffff', { tex: S.crackTex, spec: 0 });
  S.crack.useAlphaFromDiffuseTexture = true; S.crack.zOffset = -2;
  S.flagTex = canvasTex('flagTex', 128, 96, scene, (c) => {
    c.fillStyle = '#fff4e0'; c.fillRect(0, 0, 128, 96);
    c.fillStyle = '#ff6b1f';
    c.beginPath(); c.moveTo(64, 14); c.quadraticCurveTo(96, 46, 82, 70); c.quadraticCurveTo(64, 86, 46, 70); c.quadraticCurveTo(34, 46, 64, 14); c.fill();
    c.fillStyle = '#ffc93c'; c.beginPath(); c.moveTo(64, 40); c.quadraticCurveTo(78, 58, 70, 70); c.quadraticCurveTo(64, 76, 58, 70); c.quadraticCurveTo(52, 58, 64, 40); c.fill();
  });
  S.flag = flat('flagMat', '#ffffff', { tex: S.flagTex, spec: 0.05 }); S.flag.backFaceCulling = false;
  S.flagOn = flat('flagOnMat', '#ffd75e', { tex: S.flagTex, spec: 0.05, em: '#5a3a00' }); S.flagOn.backFaceCulling = false;
  S.pole = flat('poleMat', '#fff4e0', { spec: 0.4 });
  S.ring = flat('ringMat', '#4fe8ff', { em: '#1a7a9a', spec: 0.6 });
  S.ringOn = flat('ringOnMat', '#ffd75e', { em: '#a06a00', spec: 0.6 });
  S.beam = flat('beamMat', '#ffd75e', { em: '#ffb000', alpha: 0.25 }); S.beam.disableLighting = true; S.beam.backFaceCulling = false;
  S.crystal = flat('crystalMat', '#ff8a3c', { em: '#c23a00', spec: 0.8, pow: 64 });
  S.crystalBlue = flat('crystalBlueMat', '#7fd6ff', { em: '#1d6fae', spec: 0.8, pow: 64 });
  S.thruster = flat('thrusterMat', '#7ff3ff', { em: '#3fd6ff' }); S.thruster.disableLighting = true;
  S.trophy = flat('trophyMat', '#ffd04a', { spec: 1, pow: 64, em: '#7a4a00' });
  S.checker = canvasTex('checkerTex', 128, 128, scene, (c) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#2a1745' : '#fff4e0'; c.fillRect(x * 16, y * 16, 16, 16); } }, { mips: true });
  S.checkerMat = flat('checkerMat', '#ffffff', { tex: S.checker, spec: 0.05 });
  S.blobTex = canvasTex('blobTex', 64, 64, scene, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(20,5,30,0.75)'); g.addColorStop(0.6, 'rgba(20,5,30,0.35)'); g.addColorStop(1, 'rgba(20,5,30,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }, { mips: false });
  S.blobTex.hasAlpha = true;
  S.smokeMat = null;
  // coin + gem source meshes (instanced)
  S.coin = coinMesh('coinSrc', scene); S.coin.material = S.gold; S.coin.isVisible = false; S.coin.isPickable = false;
  S.coin.renderOutline = true; S.coin.outlineWidth = 0.034; S.coin.outlineColor = hex('#16245c');
  S.gemSrc = gemMesh('gemSrc', scene); S.gemSrc.material = S.gem; S.gemSrc.isVisible = false; S.gemSrc.isPickable = false;
  S.gemSrc.renderOutline = true; S.gemSrc.outlineWidth = 0.025; S.gemSrc.outlineColor = hex('#0b2d6b');
  S.crystalSrc = crystalMesh('crystalSrc', scene, 1, 0.22); S.crystalSrc.material = S.crystal; S.crystalSrc.isVisible = false;
  // sky + reflection probe (environment made in code)
  S.sky = MeshBuilder.CreateSphere('sky', { diameter: 1800, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  S.sky.material = skyMaterial(scene); S.sky.infiniteDistance = true; S.sky.isPickable = false; S.sky.applyFog = false;
  S.probe = new ReflectionProbe('skyProbe', 128, scene);
  S.probe.renderList.push(S.sky);
  S.probe.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
  S.gold.reflectionTexture = S.probe.cubeTexture; S.gold.reflectionTexture.level = 0.25;
  S.gold.reflectionFresnelParameters = new FresnelParameters({ leftColor: Color3.White(), rightColor: new Color3(0.35, 0.35, 0.35), power: 1.5 });
  S.gem.reflectionTexture = S.probe.cubeTexture;
  S.trophy.reflectionTexture = S.probe.cubeTexture;
  scene._lavaShared = S;
  return S;
}

function ensureUV(mesh) {
  if (mesh.isVerticesDataPresent(VertexBuffer.UVKind)) return;
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const uv = new Float32Array((pos.length / 3) * 2);
  for (let i = 0; i < pos.length / 3; i++) { uv[i * 2] = pos[i * 3] / 2.5 + pos[i * 3 + 2] * 0.2; uv[i * 2 + 1] = pos[i * 3 + 1] / 2.5; }
  mesh.setVerticesData(VertexBuffer.UVKind, uv);
}

function merge(parts) {
  for (const m of parts) ensureUV(m);
  return Mesh.MergeMeshes(parts, true, true);
}

function paint(mesh, c, shadeBottom = 0) {
  const n = mesh.getTotalVertices();
  const pos = mesh.getVerticesData(VertexBuffer.PositionKind);
  const col = new Float32Array(n * 4);
  let minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { minY = Math.min(minY, pos[i * 3 + 1]); maxY = Math.max(maxY, pos[i * 3 + 1]); }
  for (let i = 0; i < n; i++) {
    const t = (pos[i * 3 + 1] - minY) / Math.max(1e-4, maxY - minY);
    const s = 1 - shadeBottom * (1 - t);
    col[i * 4] = c.r * s; col[i * 4 + 1] = c.g * s; col[i * 4 + 2] = c.b * s; col[i * 4 + 3] = 1;
  }
  mesh.setVerticesData(VertexBuffer.ColorKind, col);
  return mesh;
}

const TOP = {
  start: '#47dca0', static: '#47dca0', checkpoint: '#47dca0', spinner: '#47dca0', pusher: '#47dca0', finish: '#5fe6ae',
  collapse: '#ffad45', moving: '#5cc4ff', elevator: '#b48cff', bounce: '#8a5ac8', sink: '#a88fd6', slider: '#4fe0e0',
};
const SIDE = {
  collapse: '#e48a3e', moving: '#dff1ff', elevator: '#efe4ff', bounce: '#f6d6ff', sink: '#6d5a8c', slider: '#d6fbff',
};

export class World {
  constructor(scene, level, quality, shadowGen) {
    this.scene = scene;
    this.level = level;
    this.quality = quality;
    this.shadowGen = shadowGen;
    this.S = shared(scene);
    this.course = new Course(level);
    this.root = new TransformNode('worldRoot', scene);
    this.disposables = [];
    this.coins = []; this.gems = [];
    this.vis = []; // per-solid visual nodes
    this.time = 0;
    this.biome = BIOMES[level.biome] || BIOMES[0];
    this._sky();
    this._lava();
    this._scenery();
    this._platforms();
    this._pickups();
    this._ambient();
  }

  get solids() { return this.course.solids; }
  get spinners() { return this.course.spinners; }
  get checkpoints() { return this.course.checkpoints; }
  get lavaY() { return this.course.lavaY; }
  set lavaY(v) { this.course.lavaY = v; }

  _track(x) { this.disposables.push(x); return x; }
  _caster(m) { if (this.shadowGen) this.shadowGen.addShadowCaster(m, false); }

  _sky() {
    const B = this.biome, m = this.S.sky.material;
    m.setColor3('cZenith', hex(B.zenith)); m.setColor3('cMid', hex(B.mid)); m.setColor3('cHorizon', hex(B.horizon));
    m.setColor3('cBelow', hex(B.below)); m.setColor3('cCloud', hex(B.cloud)); m.setFloat('stars', B.stars);
    m.setVector3('sunDir', new Vector3(...B.sun)); m.setFloat('time', 0);
    this.S.probe.cubeTexture.resetRefreshCounter();
    const sc = this.scene;
    sc.fogMode = 2; // EXP2
    sc.fogColor = hex(B.fog); sc.fogDensity = B.fogD;
    sc.clearColor = Color4.FromColor3(hex(B.horizon), 1);
  }

  _lava() {
    const s = this.scene;
    const lava = MeshBuilder.CreateGround('lava', { width: 420, height: 420, subdivisions: this.quality === 'high' ? 90 : 50 }, s);
    lava.material = this._track(lavaMaterial(s));
    lava.isPickable = false;
    lava.material.setColor3('fogColor', s.fogColor);
    lava.material.setFloat('fogDensity', s.fogDensity * 0.8);
    lava.material.setFloat('quality', this.quality === 'high' ? 1 : 0);
    this.lava = this._track(lava);
  }

  _scenery() {
    const s = this.scene, B = this.biome;
    const fog = hex(B.fog), dark = hex('#2a1236');
    // three mountain silhouette rings, colour-faded towards the fog colour for depth
    this.rings = [];
    const layers = [[560, 120, 9, 0.78], [400, 80, 12, 0.6], [270, 46, 15, 0.42]];
    layers.forEach(([r, h, n, f], i) => {
      const top = Color3.Lerp(dark, fog, f), bot = Color3.Lerp(dark, hex(B.horizon), f * 0.7);
      const m = mountainRing('mtn' + i, s, r, h, n, i * 3.3 + this.level.num, top, bot);
      const mat = this._track(new StandardMaterial('mtnMat' + i, s));
      mat.disableLighting = true; mat.emissiveColor = Color3.White(); mat.diffuseColor = Color3.Black();
      m.material = mat; m.applyFog = false; m.isPickable = false;
      this.rings.push(this._track(m));
    });
    // volcanoes with glowing craters
    this.volcanoes = [];
    const vmat = this._track(new StandardMaterial('volcMat', s));
    vmat.specularColor = Color3.Black();
    const craterMat = this._track(new StandardMaterial('craterMat', s));
    craterMat.disableLighting = true; craterMat.emissiveColor = new Color3(1.4, 0.55, 0.12);
    const vdefs = [[-120, 150, 70, 46], [140, 210, 95, 60], [-60, 300, 120, 70], [90, 60, 55, 36]];
    vdefs.forEach(([x, z, h, r], i) => {
      const cone = MeshBuilder.CreateCylinder('volc' + i, { height: h, diameterTop: r * 0.32, diameterBottom: r * 2, tessellation: 11, subdivisions: 4 }, s);
      cone.convertToFlatShadedMesh();
      const top = Color3.Lerp(hex('#3a1e4e'), fog, 0.25 + i * 0.08), bot = Color3.Lerp(hex('#1e0e28'), fog, 0.35);
      paint(cone, Color3.Lerp(bot, top, 0.6), 0.55);
      cone.material = vmat; cone.position.set(x, h / 2 - 22, z); cone.isPickable = false;
      const crater = MeshBuilder.CreateDisc('crater' + i, { radius: r * 0.15, tessellation: 12 }, s);
      crater.rotation.x = Math.PI / 2; crater.position.set(x, h - 22 + 0.3, z); crater.material = craterMat; crater.isPickable = false;
      // glowing lava streaks down the side
      for (let k = 0; k < 2; k++) {
        const a = -Math.PI / 2 + (k - 0.5) * 0.7 + i;
        const streak = MeshBuilder.CreateBox('streak', { width: r * 0.08, height: h * 0.8, depth: 0.5 }, s);
        const rr = r * 0.55;
        streak.position.set(x + Math.cos(a) * rr, h * 0.45 - 22, z + Math.sin(a) * rr);
        streak.rotation.y = -a + Math.PI / 2; streak.rotation.z = 0;
        streak.lookAt(new Vector3(x, h - 22, z)); streak.rotate(new Vector3(1, 0, 0), Math.PI / 2 - Math.atan2(h, r * 0.85));
        streak.material = craterMat; streak.isPickable = false;
        this._track(streak);
      }
      this._track(cone); this._track(crater);
      this.volcanoes.push({ x, y: h - 22, z, r });
    });
    // distant floating islands (with fog)
    this.farIslands = [];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1;
      const z = -20 + i * 14 + hash(i * 7) * 20;
      const x = side * (34 + hash(i * 3) * 50);
      const y = -2 + hash(i * 5) * 18;
      const w = 4 + hash(i) * 7;
      const cap = roundedBox('farCap', s, w, 0.9, w * 0.9, 0.35, { top: hex(TOP.static), side: hex('#2fb986'), bottom: hex('#f2d3a2') }, { seg: 2, seed: i });
      const rock = rockUnderside('farRock', s, w * 0.95, w * 0.85, 3 + w * 0.6, i * 1.7, hex('#f2d3a2'), hex('#4a2e5c'));
      rock.position.y = -0.3;
      const m = merge([cap, rock]);
      m.material = this.S.vc; m.position.set(x, y, z); m.isPickable = false;
      m.rotation.y = hash(i * 9) * 6;
      this.farIslands.push({ m, y, ph: hash(i * 13) * 6 });
      this._track(m);
    }
  }

  // ---------- platforms ----------
  _platforms() {
    const s = this.scene, S = this.S;
    const L = this.level;
    this.course.solids.forEach((sd, idx) => {
      if (sd.isPusher) return;
      const p = sd.p;
      const type = p.elevator ? 'elevator' : p.slider ? 'slider' : p.type;
      const node = new TransformNode('plat' + idx, s);
      node.parent = this.root;
      node.position.set(p.x, p.y, p.z);
      const parts = [];
      const topC = hex(TOP[type] || TOP.static);
      const sideC = hex(SIDE[type] || '#f2d3a2');
      const capTop = topC, capSide = topC.scale(0.78);
      const bodyH = p.h;
      // body (sand) + frosting cap (coloured, slightly overhanging)
      const body = roundedBox('body', s, p.w, bodyH, p.d, 0.32, { top: sideC, side: sideC, bottom: hex('#c99a7a') }, { seed: idx + 1, ao: 0.3, uvScale: 2.5 });
      parts.push(body);
      const capH = 0.42;
      const cap = roundedBox('cap', s, p.w + 0.2, capH, p.d + 0.2, 0.19, { top: capTop, side: capSide, bottom: capSide.scale(0.8) }, { seed: idx + 5, ao: 0.15, topLip: 0.12, uvScale: 2.2 });
      cap.position.y = bodyH / 2 - capH / 2 + 0.06;
      parts.push(cap);
      // rock underside
      const big = ['start', 'static', 'checkpoint', 'finish', 'spinner', 'pusher', 'bounce'].includes(type);
      const depth = big ? Math.min(7, 1.6 + (p.w + p.d) * 0.36) : 1.3;
      const rock = rockUnderside('rock', s, p.w * 0.94, p.d * 0.94, depth, p.seed * 10 + idx, hex('#e8c08f'), hex('#3a2250'));
      rock.position.y = -bodyH / 2 + 0.1;
      parts.push(rock);
      // grass tufts / pebbles on the cap edges of solid ground
      if (big && type !== 'bounce') {
        const tuftC = topC.scale(0.85);
        const n = Math.floor(3 + (p.w + p.d) * 0.4);
        for (let k = 0; k < n; k++) {
          const a = hash(idx * 31 + k) * Math.PI * 2;
          const ex = Math.cos(a) * (p.w / 2 - 0.25), ez = Math.sin(a) * (p.d / 2 - 0.25);
          const cx = Math.max(-p.w / 2 + 0.25, Math.min(p.w / 2 - 0.25, ex)), cz = Math.max(-p.d / 2 + 0.25, Math.min(p.d / 2 - 0.25, ez));
          if (hash(idx + k * 3) > 0.4) {
            const bush = boulder('bush', s, 0.2 + hash(k + idx * 2) * 0.12, idx * 11 + k, topC.scale(1.12), topC.scale(0.7));
            bush.scaling.y = 0.75;
            bush.position.set(cx, bodyH / 2 + 0.16, cz); bush.bakeCurrentTransformIntoVertices(); parts.push(bush);
          } else {
            const peb = boulder('peb', s, 0.12 + hash(k + idx) * 0.1, idx * 7 + k, hex('#fff4e0'), hex('#c9a07a'));
            peb.position.set(cx, bodyH / 2 + 0.12, cz); parts.push(peb);
          }
        }
      }
      // hanging boulders on big rocks
      if (big && depth > 3) {
        for (let k = 0; k < 2; k++) {
          const b = boulder('hang', s, 0.35 + hash(idx + k) * 0.3, idx * 3 + k, hex('#e8c08f'), hex('#4a2e5c'));
          const a = hash(idx * 5 + k) * Math.PI * 2;
          b.position.set(Math.cos(a) * p.w * 0.3, -bodyH / 2 - depth * 0.35, Math.sin(a) * p.d * 0.3);
          parts.push(b);
        }
      }
      const merged = merge(parts);
      merged.material = S.vc; merged.parent = node; merged.isPickable = false;
      merged.receiveShadows = true;
      this._caster(merged);
      const v = { node, mesh: merged, type, extra: [] };
      // glowing crystals poking out of the rock (static scenery islands)
      if (big && depth > 2.5) {
        for (let k = 0; k < 2; k++) {
          const c = S.crystalSrc.createInstance('cry');
          const a = hash(idx * 17 + k) * Math.PI * 2;
          c.parent = node; c.position.set(Math.cos(a) * p.w * 0.36, -bodyH / 2 - 0.4 - hash(k + idx) * depth * 0.3, Math.sin(a) * p.d * 0.36);
          c.rotation.set(Math.cos(a) * 1.9, 0, Math.sin(a) * 1.9 + Math.PI);
          const sc = 0.5 + hash(idx + k * 9) * 0.6; c.scaling.set(sc, sc, sc);
          c.isPickable = false;
        }
      }
      const top = bodyH / 2 + 0.06;
      if (type === 'collapse') {
        const crack = MeshBuilder.CreateGround('crack', { width: p.w * 0.9, height: p.d * 0.9 }, s);
        crack.material = S.crack; crack.parent = node; crack.position.y = top + 0.012; crack.isPickable = false;
        crack.rotation.y = p.seed * 6;
        this._track(crack);
      }
      if (type === 'sink') {
        const crack = MeshBuilder.CreateGround('sinkMark', { width: p.w * 0.8, height: p.d * 0.8 }, s);
        crack.material = S.crack; crack.parent = node; crack.position.y = top + 0.012; crack.isPickable = false; crack.rotation.y = p.seed * 6 + 1;
        this._track(crack);
      }
      if (type === 'moving' || type === 'elevator' || type === 'slider') {
        const th = MeshBuilder.CreateCylinder('thr', { height: 0.5, diameterTop: 0.9, diameterBottom: 0.2, tessellation: 12 }, s);
        th.material = type === 'elevator' ? S.crystalBlue : S.thruster; th.parent = node; th.position.y = -bodyH / 2 - 1.3; th.isPickable = false;
        v.extra.push(th);
        this._track(th);
      }
      if (type === 'bounce') this._buildBounce(node, p, v, top);
      if (type === 'spinner') this._buildSpinner(node, p, sd, v, top);
      if (type === 'checkpoint') this._buildCheckpoint(node, p, sd, v, top);
      if (type === 'finish') this._buildFinish(node, p, v, top);
      if (type === 'start') this._buildStart(node, p, top);
      if (type === 'static' || type === 'start' || type === 'checkpoint' || type === 'finish' || type === 'spinner' || type === 'pusher') {
        node.computeWorldMatrix(true);
        merged.freezeWorldMatrix();
      }
      this.vis[idx] = v;
      this._track(node);
    });
    // pushers
    for (const ps of this.course.pushers) {
      const b = roundedBox('pusher', s, ps.hx * 2, ps.hy * 2, ps.hz * 2, 0.22, { top: Color3.White(), side: Color3.White(), bottom: hex('#bbaacc') }, { seed: 3, ao: 0.25, uvScale: ps.hy * 2.05, jitter: 0 });
      // UVs: map the face texture onto the sides (planar uv already spans one face)
      b.material = S.pusher; b.isPickable = false; b.parent = this.root;
      b.receiveShadows = true;
      this._caster(b);
      ps.mesh = this._track(b);
    }
  }

  _buildStart(node, p, top) {
    const S = this.S, s = this.scene;
    const pad = MeshBuilder.CreateGround('startPad', { width: 3, height: 1.2 }, s);
    pad.material = S.checkerMat; pad.parent = node; pad.position.set(0, top + 0.015, -0.2); pad.isPickable = false;
    this._track(pad);
  }

  _buildBounce(node, p, v, top) {
    const s = this.scene, S = this.S;
    const piv = new TransformNode('bouncePiv', s); piv.parent = node; piv.position.y = top;
    const stem = MeshBuilder.CreateCylinder('bStem', { height: 0.35, diameter: p.w * 0.5, tessellation: 18 }, s);
    stem.material = S.pole; stem.parent = piv; stem.position.y = 0.12;
    const capM = MeshBuilder.CreateSphere('bCap', { diameter: 1, segments: 18, slice: 0.5 }, s);
    capM.scaling.set(p.w * 0.9, 0.55, p.d * 0.9); capM.material = S.bounce; capM.parent = piv; capM.position.y = 0.22;
    for (const m of [stem, capM]) { m.isPickable = false; this._caster(m); this._track(m); }
    v.bouncePiv = piv;
    this._track(piv);
  }

  _buildSpinner(node, p, sd, v, top) {
    const s = this.scene, S = this.S;
    const sp = this.course.spinners.find((x) => x.solid === sd);
    const hub = MeshBuilder.CreateCylinder('hub', { height: 1.3, diameterTop: 0.8, diameterBottom: 1.2, tessellation: 14 }, s);
    hub.material = S.stone; hub.parent = node; hub.position.y = top + 0.6; hub.isPickable = false;
    const pivot = new TransformNode('spinPivot', s);
    pivot.parent = node; pivot.position.y = top + (sp.y0 + sp.y1) / 2;
    const bar = MeshBuilder.CreateCapsule('bar', { height: sp.len * 2, radius: sp.ht + 0.02, tessellation: 12, subdivisions: 2 }, s);
    bar.rotation.z = Math.PI / 2; bar.material = S.bar; bar.parent = pivot; bar.isPickable = false;
    const cap = MeshBuilder.CreateSphere('hubCap', { diameter: 0.9, segments: 12 }, s);
    cap.material = S.bar; cap.parent = pivot; cap.isPickable = false;
    const parts = [hub, bar, cap];
    if ((p.spin.bars || 1) > 1) {
      // twin blades: a second bar at 90 degrees (physics adds a matching spinner at angle + PI/2)
      const bar2 = MeshBuilder.CreateCapsule('bar2', { height: sp.len * 2, radius: sp.ht + 0.02, tessellation: 12, subdivisions: 2 }, s);
      bar2.rotation.set(Math.PI / 2, 0, 0); bar2.material = S.bar; bar2.parent = pivot; bar2.isPickable = false;
      parts.push(bar2);
    }
    for (const m of parts) { this._caster(m); this._track(m); }
    v.spinPivot = pivot; v.spinner = sp;
    this._track(pivot);
  }

  _buildCheckpoint(node, p, sd, v, top) {
    const s = this.scene, S = this.S;
    const ring = MeshBuilder.CreateTorus('cpRing', { diameter: 3.2, thickness: 0.18, tessellation: 32 }, s);
    ring.material = S.ring; ring.parent = node; ring.position.y = top + 0.06; ring.isPickable = false;
    const pole = MeshBuilder.CreateCylinder('cpPole', { height: 3.6, diameter: 0.16, tessellation: 8 }, s);
    pole.material = S.pole; pole.parent = node; pole.position.set(p.w / 2 - 0.6, top + 1.8, p.d / 2 - 0.6); pole.isPickable = false;
    const knob = MeshBuilder.CreateSphere('cpKnob', { diameter: 0.34, segments: 8 }, s);
    knob.material = S.trophy; knob.parent = pole; knob.position.y = 1.85;
    const flag = MeshBuilder.CreatePlane('cpFlag', { width: 1.5, height: 1.0 }, s);
    const flagPiv = new TransformNode('flagPiv', s); flagPiv.parent = pole; flagPiv.position.y = 1.25;
    flag.material = S.flag; flag.parent = flagPiv; flag.position.x = -0.78; flag.isPickable = false;
    const beam = MeshBuilder.CreateCylinder('cpBeam', { height: 14, diameterTop: 2.6, diameterBottom: 3.0, tessellation: 20, cap: Mesh.NO_CAP }, s);
    beam.material = S.beam; beam.parent = node; beam.position.y = top + 7; beam.isPickable = false; beam.setEnabled(false);
    for (const m of [ring, pole, knob, flag, beam, flagPiv]) this._track(m);
    this._caster(pole); this._caster(flag);
    const cp = sd.checkpoint;
    cp.ring = ring; cp.flag = flag; cp.flagPiv = flagPiv; cp.beam = beam;
  }

  _buildFinish(node, p, v, top) {
    const s = this.scene, S = this.S;
    const carpet = MeshBuilder.CreateGround('carpet', { width: 4.4, height: 2.2 }, s);
    carpet.material = S.checkerMat; carpet.parent = node; carpet.position.set(0, top + 0.015, -p.d / 2 + 1.9); carpet.isPickable = false;
    // golden arch
    const arch = MeshBuilder.CreateTorus('arch', { diameter: 6.4, thickness: 0.55, tessellation: 40 }, s);
    arch.rotation.x = Math.PI / 2; arch.material = S.trophy; arch.parent = node; arch.position.set(0, top, -p.d / 2 + 1.9); arch.isPickable = false;
    const banner = MeshBuilder.CreatePlane('finBanner', { width: 3.6, height: 0.9 }, s);
    const bt = new DynamicTexture('finTex', { width: 512, height: 128 }, s, true);
    const c = bt.getContext();
    c.fillStyle = '#ff6b1f'; c.fillRect(0, 0, 512, 128);
    c.fillStyle = '#fff4e0'; c.font = '900 84px "Lilita One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 10; c.strokeStyle = '#2a1745'; c.strokeText('ESCAPE!', 256, 68); c.fillText('ESCAPE!', 256, 68);
    bt.update();
    const bm = new StandardMaterial('finBannerMat', s); bm.diffuseTexture = bt; bm.emissiveColor = new Color3(0.25, 0.15, 0.1); bm.backFaceCulling = false;
    banner.material = bm; banner.parent = node; banner.position.set(0, top + 3.1, -p.d / 2 + 1.6); banner.rotation.y = Math.PI; banner.isPickable = false;
    bm.backFaceCulling = true;
    const banner2 = banner.clone('finBanner2'); banner2.rotation.y = 0; banner2.position.z += 0.02; this._track(banner2);
    this._track(bt); this._track(bm);
    // trophy on a pedestal
    const trophy = new TransformNode('trophy', s);
    trophy.parent = node; trophy.position.set(0, top, 1.6);
    const ped = roundedBox('ped', s, 1.8, 0.7, 1.8, 0.2, { top: hex('#fff4e0'), side: hex('#e8c08f'), bottom: hex('#8a5a6a') }, { seed: 9 });
    ped.material = S.vc; ped.parent = trophy; ped.position.y = 0.35;
    const lath = MeshBuilder.CreateLathe('cup', {
      shape: [new Vector3(0.55, 0, 0), new Vector3(0.5, 0.12, 0), new Vector3(0.14, 0.25, 0), new Vector3(0.12, 0.8, 0), new Vector3(0.3, 0.95, 0), new Vector3(0.72, 1.25, 0), new Vector3(0.82, 2.0, 0), new Vector3(0.7, 2.0, 0), new Vector3(0, 1.4, 0)],
      tessellation: 28,
    }, s);
    lath.material = S.trophy; lath.parent = trophy; lath.position.y = 0.7;
    const hL = MeshBuilder.CreateTorus('hL', { diameter: 0.7, thickness: 0.13, tessellation: 16 }, s);
    hL.rotation.z = Math.PI / 2; hL.material = S.trophy; hL.parent = trophy; hL.position.set(-0.85, 2.25, 0);
    const hR = hL.clone('hR'); hR.parent = trophy; hR.position.x = 0.85;
    const star = MeshBuilder.CreatePolyhedron('tStar', { type: 1, size: 0.28 }, s);
    star.material = S.trophy; star.parent = trophy; star.position.y = 3.0;
    for (const m of [carpet, arch, banner, ped, lath, hL, hR, star]) { m.isPickable = false; this._track(m); this._caster(m); }
    // flag poles with pennants at the corners
    const corners = [[-1, 1], [1, 1], [-1, -1], [1, -1]];
    corners.forEach(([sx, sz], k) => {
      const pole = MeshBuilder.CreateCylinder('fPole', { height: 3, diameter: 0.12, tessellation: 6 }, s);
      pole.material = S.pole; pole.parent = node; pole.position.set(sx * (p.w / 2 - 0.7), top + 1.5, sz * (p.d / 2 - 0.7));
      const pen = MeshBuilder.CreateCylinder('pen', { height: 1.0, diameterTop: 0, diameterBottom: 0.6, tessellation: 3 }, s);
      pen.rotation.z = Math.PI / 2; pen.scaling.z = 0.1;
      pen.material = k % 2 ? S.ring : S.flagOn; pen.parent = pole; pen.position.set(-0.5, 1.2, 0);
      for (const m of [pole, pen]) { m.isPickable = false; this._track(m); }
    });
    this.trophy = trophy; this.trophyStar = star;
    this._track(trophy);
  }

  // ---------- pickups ----------
  _pickups() {
    const S = this.S;
    this.level.coins.forEach((c, i) => {
      const m = S.coin.createInstance('coin' + i);
      m.position.set(c.x, c.y, c.z); m.isPickable = false; m.scaling.setAll(1.3);
      this.coins.push({ ...c, mesh: m, taken: false, phase: i * 0.7, cx: c.x, cy: c.y, cz: c.z });
      this._track(m);
    });
    this.level.gems.forEach((g, i) => {
      const m = S.gemSrc.createInstance('gem' + i);
      m.position.set(g.x, g.y, g.z); m.isPickable = false; m.scaling.setAll(1.25);
      this.gems.push({ ...g, mesh: m, taken: false, phase: i * 1.3, cx: g.x, cy: g.y, cz: g.z });
      this._track(m);
    });
    for (const c of this.coins) this._caster(c.mesh);
  }

  // ---------- ambient particles ----------
  _ambient() {
    const s = this.scene, T = this.S.ptex;
    const hi = this.quality === 'high';
    const em = new ParticleSystem('embers', hi ? 260 : 90, s);
    em.particleTexture = T.dot;
    em.emitter = new Vector3(0, 0, 0);
    em.minEmitBox = new Vector3(-30, 0, -10); em.maxEmitBox = new Vector3(30, 0, 50);
    em.color1 = new Color4(1, 0.75, 0.3, 1); em.color2 = new Color4(1, 0.4, 0.1, 1); em.colorDead = new Color4(0.6, 0.1, 0.05, 0);
    em.minSize = 0.06; em.maxSize = 0.2; em.minLifeTime = 2.5; em.maxLifeTime = 5;
    em.emitRate = hi ? 60 : 22; em.blendMode = ParticleSystem.BLENDMODE_ADD;
    em.direction1 = new Vector3(-0.3, 1, -0.3); em.direction2 = new Vector3(0.3, 1.6, 0.3);
    em.minEmitPower = 0.8; em.maxEmitPower = 2.2; em.gravity = new Vector3(0.2, 0.3, 0);
    em.start(); this.embers = this._track(em);
    // lava bubbles popping (little bright puffs at the surface)
    const bu = new ParticleSystem('bubbles', hi ? 80 : 30, s);
    bu.particleTexture = T.dot; bu.emitter = new Vector3(0, 0, 0);
    bu.minEmitBox = new Vector3(-22, 0, -6); bu.maxEmitBox = new Vector3(22, 0, 40);
    bu.color1 = new Color4(0.9, 0.6, 0.25, 0.6); bu.color2 = new Color4(0.8, 0.3, 0.05, 0.5); bu.colorDead = new Color4(1, 0.2, 0, 0);
    bu.minSize = 0.3; bu.maxSize = 0.8; bu.minLifeTime = 0.25; bu.maxLifeTime = 0.6;
    bu.emitRate = hi ? 26 : 10; bu.blendMode = ParticleSystem.BLENDMODE_ADD;
    bu.direction1 = new Vector3(0, 1, 0); bu.direction2 = new Vector3(0, 2, 0); bu.minEmitPower = 0.3; bu.maxEmitPower = 1;
    bu.addSizeGradient(0, 0.3); bu.addSizeGradient(0.5, 1); bu.addSizeGradient(1, 1.4);
    bu.start(); this.bubbles = this._track(bu);
    // volcano smoke plumes
    this.smokes = [];
    if (hi) {
      for (const v of this.volcanoes.slice(0, 3)) {
        const sm = new ParticleSystem('smoke', 60, s);
        sm.particleTexture = T.smoke; sm.emitter = new Vector3(v.x, v.y + 2, v.z);
        sm.minEmitBox = new Vector3(-v.r * 0.1, 0, -v.r * 0.1); sm.maxEmitBox = new Vector3(v.r * 0.1, 0, v.r * 0.1);
        const fc = hex(this.biome.fog);
        sm.color1 = new Color4(fc.r * 0.55, fc.g * 0.45, fc.b * 0.55, 0.55); sm.color2 = new Color4(fc.r * 0.4, fc.g * 0.3, fc.b * 0.4, 0.45); sm.colorDead = new Color4(fc.r, fc.g, fc.b, 0);
        sm.minSize = v.r * 0.35; sm.maxSize = v.r * 0.6; sm.minLifeTime = 7; sm.maxLifeTime = 11; sm.emitRate = 5;
        sm.direction1 = new Vector3(0.3, 1, 0); sm.direction2 = new Vector3(0.8, 1.4, 0.2); sm.minEmitPower = 2; sm.maxEmitPower = 4;
        sm.addSizeGradient(0, 0.5); sm.addSizeGradient(1, 2.2);
        sm.minAngularSpeed = -0.2; sm.maxAngularSpeed = 0.2;
        sm.blendMode = ParticleSystem.BLENDMODE_STANDARD;
        sm.preWarmCycles = 120; sm.preWarmStepOffset = 5;
        sm.start(); this.smokes.push(this._track(sm));
      }
    }
    // occasional sparkles on coins
    const spk = new ParticleSystem('sparkle', 40, s);
    spk.particleTexture = T.star; spk.emitter = new Vector3(0, -999, 0);
    spk.color1 = new Color4(1, 1, 0.85, 1); spk.color2 = new Color4(1, 0.9, 0.5, 1); spk.colorDead = new Color4(1, 0.9, 0.5, 0);
    spk.minSize = 0.25; spk.maxSize = 0.5; spk.minLifeTime = 0.3; spk.maxLifeTime = 0.6; spk.emitRate = hi ? 10 : 4;
    spk.minEmitPower = 0; spk.maxEmitPower = 0.1; spk.direction1 = Vector3.Zero(); spk.direction2 = Vector3.Zero();
    spk.minAngularSpeed = -2; spk.maxAngularSpeed = 2;
    spk.blendMode = ParticleSystem.BLENDMODE_ADD;
    spk.startPositionFunction = (wm, pos) => {
      const live = this.coins.filter((c) => !c.taken);
      if (!live.length) { pos.set(0, -999, 0); return; }
      const c = live[Math.floor(Math.random() * live.length)];
      pos.set(c.cx + (Math.random() - 0.5) * 0.5, c.cy + (Math.random() - 0.5) * 0.5, c.cz);
    };
    spk.start(); this.sparkle = this._track(spk);
  }

  // ---------- per-frame ----------
  update(dt, player, simulate = true) {
    this.time += dt;
    const t = this.time;
    if (simulate) this.course.update(dt);
    const lavaY = this.course.lavaY;
    const px = player ? player.pos.x : 0, pz = player ? player.pos.z : 0;
    // lava follows the player in xz; the shader pattern is world-space so it does not slide
    this.lava.position.set(Math.round(px / 4) * 4, lavaY, Math.round(pz / 4) * 4);
    const lm = this.lava.material;
    lm.setFloat('time', t);
    const cam = this.scene.activeCamera;
    if (cam) lm.setVector3('camPos', cam.position);
    this.S.sky.material.setFloat('time', t);
    this.embers.emitter.set(px, lavaY + 0.2, pz);
    this.bubbles.emitter.set(px, lavaY + 0.1, pz);
    for (const r of this.rings) { r.position.x = px * 0.6; r.position.z = pz * 0.6; }
    for (const f of this.farIslands) f.m.position.y = f.y + Math.sin(t * 0.4 + f.ph) * 0.6;

    for (const sd of this.course.solids) {
      if (sd.isPusher) { sd.mesh.position.set(sd.x, sd.y, sd.z); continue; }
      const v = this.vis[sd.idx];
      if (!v) continue;
      const p = sd.p;
      if (p.type === 'moving' || p.type === 'collapse' || p.type === 'sink') {
        v.node.position.set(sd.x + sd.shakeX, sd.y, sd.z + sd.shakeZ);
        if (p.type === 'collapse') {
          v.node.rotation.set(sd.rx, 0, sd.rz);
          if (!sd.active) v.node.setEnabled(false);
          else if (!v.node.isEnabled()) v.node.setEnabled(true);
          const warn = sd.state === 'shaking' || sd.state === 'falling';
          v.mesh.renderOverlay = warn;
          if (warn) { v.mesh.overlayColor = new Color3(1, 0.15, 0.05); v.mesh.overlayAlpha = 0.25 + 0.25 * Math.sin(t * 30); }
        }
        if (p.type === 'sink') {
          if (!sd.active) v.node.setEnabled(false);
          else if (!v.node.isEnabled()) v.node.setEnabled(true);
          const hot = sd.state === 'sinking';
          v.mesh.renderOverlay = hot;
          if (hot) { v.mesh.overlayColor = new Color3(1, 0.35, 0.05); v.mesh.overlayAlpha = Math.min(0.45, 0.1 + sd.timer * 0.12); }
        }
        for (const e of v.extra) e.scaling.y = 1 + Math.sin(t * 20 + sd.idx) * 0.15;
      }
      if (v.bouncePiv) {
        const k = sd.squash;
        const sy = 1 - Math.sin((1 - k) * Math.PI * 3) * k * 0.45;
        v.bouncePiv.scaling.set(1 + (1 - sy) * 0.5, sy, 1 + (1 - sy) * 0.5);
      }
      if (v.spinPivot) v.spinPivot.rotation.y = v.spinner.angle;
    }
    // pickups: spin, bob, follow moving platforms
    for (const c of this.coins) {
      if (c.taken) continue;
      let bx = c.x, by = c.y;
      if (c.plat !== undefined) {
        const sl = this.course.solids[c.plat];
        if (!sl.active) { c.mesh.setEnabled(false); continue; }
        bx += sl.x - sl.p.x; by += sl.y - sl.p.y;
      }
      c.cx = bx; c.cy = by + Math.sin(t * 2.2 + c.phase) * 0.12; c.cz = c.z;
      c.mesh.position.set(c.cx, c.cy, c.cz);
      c.mesh.rotation.y = t * 2.6 + c.phase;
    }
    for (const g of this.gems) {
      if (g.taken) continue;
      let bx = g.x, by = g.y;
      if (g.plat !== undefined) {
        const sl = this.course.solids[g.plat];
        if (!sl.active) { g.mesh.setEnabled(false); continue; }
        bx += sl.x - sl.p.x; by += sl.y - sl.p.y;
      }
      g.cx = bx; g.cy = by + Math.sin(t * 2.4 + g.phase) * 0.18; g.cz = g.z;
      g.mesh.position.set(g.cx, g.cy, g.cz);
      g.mesh.rotation.y = t * 1.5 + g.phase;
    }
    for (const cp of this.course.checkpoints) {
      if (!cp.flagPiv) continue;
      cp.flagPiv.rotation.y = Math.sin(t * 3 + cp.z) * 0.25;
      cp.flag.scaling.y = 1 + Math.sin(t * 6 + cp.z) * 0.04;
      const k = 1 + Math.sin(t * 4) * 0.05;
      cp.ring.scaling.set(k, 1, k);
      if (cp.beam.isEnabled()) { cp.beamT = (cp.beamT || 0) + dt; cp.beam.material.alpha = 0.12 + 0.1 * Math.sin(t * 5); cp.beam.rotation.y = t; if (cp.beamT > 2.2) cp.beam.setEnabled(false); }
    }
    if (this.trophy) { this.trophy.rotation.y = t * 0.7; this.trophyStar.rotation.y = -t * 2; this.trophyStar.position.y = 3.0 + Math.sin(t * 2) * 0.12; }
  }

  // render moving solids between the last two physics steps (matches the hero's interpolation)
  interpolate(alpha) {
    const k = 1 - Math.max(0, Math.min(1, alpha));
    for (const sd of this.course.solids) {
      if (!(sd.dx || sd.dy || sd.dz)) continue;
      if (sd.isPusher) { sd.mesh.position.set(sd.x - sd.dx * k, sd.y - sd.dy * k, sd.z - sd.dz * k); continue; }
      const v = this.vis[sd.idx];
      if (v && sd.p && sd.p.type === 'moving') v.node.position.set(sd.x - sd.dx * k, sd.y - sd.dy * k, sd.z - sd.dz * k);
    }
  }

  triggerCollapse(sd) { return this.course.triggerCollapse(sd); }

  restoreCollapsed() {
    this.course.restoreCollapsed();
    for (const sd of this.course.solids) {
      const v = this.vis[sd.idx];
      if (v && sd.p && (sd.p.type === 'collapse' || sd.p.type === 'sink')) { v.node.setEnabled(true); v.node.rotation.set(0, 0, 0); v.mesh.renderOverlay = false; }
    }
    for (const c of this.coins) if (!c.taken) c.mesh.setEnabled(true);
    for (const g of this.gems) if (!g.taken) g.mesh.setEnabled(true);
  }

  activateCheckpoint(cp) {
    cp.active = true;
    if (cp.ring) { cp.ring.material = this.S.ringOn; cp.flag.material = this.S.flagOn; cp.beam.setEnabled(true); cp.beamT = 0; }
  }

  setQuality(q) {
    const hi = q === 'high';
    this.embers.emitRate = hi ? 60 : 22;
    this.bubbles.emitRate = hi ? 26 : 10;
    this.sparkle.emitRate = hi ? 10 : 4;
    this.lava.material.setFloat('quality', hi ? 1 : 0);
  }

  dispose() {
    this.root.dispose(false, false);
    for (const d of this.disposables) { try { d.dispose(); } catch (_) { /* already gone */ } }
    this.disposables = [];
  }
}
