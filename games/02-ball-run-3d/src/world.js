// Level visuals: neon sky tracks (merged per material), hover pods, hazards, pads, gems,
// checkpoint and finish arches, plus the sky dome, cloud sea, ridges, planets and floating decor.
// Gameplay state lives in physics.js (Course); this file only draws it.
import {
  MeshBuilder, StandardMaterial, Color3, Color4, Vector3, DynamicTexture, TransformNode, Mesh, Quaternion,
  ReflectionProbe, RenderTargetTexture, FresnelParameters, Texture, GlowLayer,
} from '@babylonjs/core';
import { Buf, slab, gemMesh, chamferBox, mountainRidge, hex } from './meshes.js';
import { skyMaterial, cloudMaterial, applyMood } from './shaders.js';
import { MOODS } from './levels.js';
import { hash, axes } from './math.js';

// ---------- canvas textures ----------
function canvasTex(name, w, h, scene, draw, opts = {}) {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, opts.mips ?? true);
  const c = t.getContext();
  draw(c, w, h);
  t.update();
  if (opts.alpha) t.hasAlpha = true;
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  return t;
}

export function makeParticleTextures(scene) {
  const o = { mips: false, alpha: true };
  const dot = canvasTex('pDot', 64, 64, scene, (c, s) => {
    const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.8)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, s, s);
  }, o);
  const star = canvasTex('pStar', 64, 64, scene, (c) => {
    c.translate(32, 32);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 30);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; const r = i % 2 ? 5 : 30; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); c.fill();
  }, o);
  const streak = canvasTex('pStreak', 32, 128, scene, (c) => {
    const g = c.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(12, 0, 8, 128);
  }, o);
  const square = canvasTex('pSquare', 16, 16, scene, (c) => { c.fillStyle = '#fff'; c.fillRect(2, 2, 12, 12); }, o);
  const ring = canvasTex('pRing', 64, 64, scene, (c) => { c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(32, 32, 24, 0, 7); c.stroke(); }, o);
  return { dot, star, streak, square, ring };
}

// track-top textures (one per style), drawn once
function drawTrack(c, w, h, base, line, accent) {
  c.fillStyle = base; c.fillRect(0, 0, w, h);
  // panel seams
  c.strokeStyle = line; c.globalAlpha = 0.35; c.lineWidth = 2;
  for (let y = 0; y <= h; y += h / 4) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
  for (let x = w / 6; x < w; x += w / 6) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
  c.globalAlpha = 1;
  // subtle panel shading
  for (let k = 0; k < 24; k++) { c.fillStyle = `rgba(255,255,255,${0.015 + hash(k) * 0.03})`; c.fillRect(Math.floor(hash(k + 3) * 6) * w / 6, Math.floor(hash(k + 9) * 4) * h / 4, w / 6, h / 4); }
  // centre chevrons
  c.fillStyle = accent; c.globalAlpha = 0.85;
  for (let y = h / 8; y < h; y += h / 2) {
    c.beginPath(); c.moveTo(w / 2 - 34, y + 18); c.lineTo(w / 2, y - 6); c.lineTo(w / 2 + 34, y + 18); c.lineTo(w / 2 + 34, y + 30); c.lineTo(w / 2, y + 6); c.lineTo(w / 2 - 34, y + 30); c.closePath(); c.fill();
  }
  c.globalAlpha = 1;
  // side lane lines
  c.fillStyle = accent; c.globalAlpha = 0.5; c.fillRect(10, 0, 5, h); c.fillRect(w - 15, 0, 5, h); c.globalAlpha = 1;
}

function shared(scene) {
  if (scene._brShared) return scene._brShared;
  const S = {};
  S.ptex = makeParticleTextures(scene);
  const T = (name, draw, w = 256, h = 256) => canvasTex(name, w, h, scene, draw);
  S.tex = {
    track: T('tTrack', (c, w, h) => drawTrack(c, w, h, '#2b2170', '#8f84ff', '#22e4ff')),
    rampUp: T('tRampUp', (c, w, h) => {
      c.fillStyle = '#ff9d2e'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#ffd34f';
      for (let y = -h; y < h * 2; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y - 60); c.lineTo(w, y - 28); c.lineTo(0, y + 32); c.fill(); }
      c.fillStyle = '#fff4d0'; c.globalAlpha = 0.9;
      for (let y = 40; y < h; y += 128) { c.beginPath(); c.moveTo(w / 2 - 40, y + 30); c.lineTo(w / 2, y - 10); c.lineTo(w / 2 + 40, y + 30); c.lineTo(w / 2 + 22, y + 30); c.lineTo(w / 2, y + 8); c.lineTo(w / 2 - 22, y + 30); c.fill(); }
      c.globalAlpha = 1;
    }),
    rampDown: T('tRampDown', (c, w, h) => drawTrack(c, w, h, '#4a2a90', '#c49cff', '#ffb23f')),
    bridge: T('tBridge', (c, w, h) => {
      c.fillStyle = '#1d5fa8'; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) { c.fillStyle = y % 64 ? '#2a78c8' : '#2269b5'; c.fillRect(0, y, w, 30); }
      c.fillStyle = '#9ef3ff'; c.globalAlpha = 0.7; c.fillRect(w / 2 - 4, 0, 8, h); c.globalAlpha = 1;
      c.fillStyle = 'rgba(255,255,255,0.12)'; for (let y = 0; y < h; y += 32) c.fillRect(0, y, w, 3);
    }),
    ice: T('tIce', (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#bfefff'); g.addColorStop(1, '#8ed6ff');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,0.8)'; c.lineWidth = 2;
      for (let k = 0; k < 26; k++) { const x = hash(k) * w, y = hash(k + 5) * h, l = 20 + hash(k + 7) * 60, a = -0.6 + hash(k + 2) * 0.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,0.35)'; for (let k = 0; k < 40; k++) c.fillRect(hash(k + 30) * w, hash(k + 60) * h, 3, 3);
    }),
    mover: T('tMover', (c, w, h) => {
      c.fillStyle = '#7fd61e'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c8ff6a'; c.lineWidth = 5;
      const r = 22;
      for (let y = 0; y < h + r; y += r * 1.5) for (let x = 0; x < w + r; x += r * 1.73) {
        const ox = (Math.round(y / (r * 1.5)) % 2) * r * 0.87;
        c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i / 6) * Math.PI * 2; c.lineTo(x + ox + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); } c.closePath(); c.stroke();
      }
    }),
    crumble: T('tCrumble', (c, w, h) => {
      c.fillStyle = '#7a3dbf'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#9a5ae0'; c.fillRect(8, 8, w - 16, h - 16);
      c.strokeStyle = '#3a1670'; c.lineWidth = 5; c.lineCap = 'round';
      const br = (x, y, a, l, d) => { if (d > 3) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); br(x2, y2, a + 0.6, l * 0.7, d + 1); br(x2, y2, a - 0.5, l * 0.6, d + 1); };
      br(w / 2, h / 2, 0.3, 40, 0); br(w / 2, h / 2, 2.6, 46, 0); br(w / 2, h / 2, 4.4, 36, 0);
    }),
    finish: T('tFinish', (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#1b1446' : '#f4f1ff'; c.fillRect(x * w / 8, y * h / 8, w / 8, h / 8); } }),
  };
  // per-style body colours (vertex colours) and top materials
  S.bodyCol = {
    track: { side: '#3d2f99', keel: '#22195e', lip: '#7d6bff' },
    rampUp: { side: '#e86a1e', keel: '#7a2a5e', lip: '#ffd34f' },
    rampDown: { side: '#4a2a90', keel: '#22195e', lip: '#a77bff' },
    bridge: { side: '#1d5fa8', keel: '#13306b', lip: '#9ef3ff' },
    ice: { side: '#7cc6f0', keel: '#2a5a9a', lip: '#ffffff' },
    mover: { side: '#4a9a10', keel: '#1d4a10', lip: '#d8ff8a' },
    crumble: { side: '#5a2a9a', keel: '#2a1050', lip: '#b98aff' },
    finish: { side: '#3d2f99', keel: '#22195e', lip: '#f4f1ff' },
  };
  S.topMat = {};
  for (const k of Object.keys(S.tex)) {
    const m = new StandardMaterial('top_' + k, scene);
    m.diffuseTexture = S.tex[k];
    m.specularColor = new Color3(0.35, 0.35, 0.45); m.specularPower = 48;
    if (k === 'ice') { m.specularColor = new Color3(0.9, 0.95, 1); m.specularPower = 96; }
    m.emissiveColor = new Color3(0.05, 0.04, 0.1);
    S.topMat[k] = m;
  }
  const body = new StandardMaterial('bodyMat', scene);
  body.specularColor = new Color3(0.2, 0.2, 0.3); body.specularPower = 32;
  body.emissiveColor = new Color3(0.04, 0.03, 0.08);
  S.body = body;
  const edge = new StandardMaterial('edgeMat', scene);
  edge.disableLighting = true; edge.emissiveColor = new Color3(1, 1, 1);
  S.edge = edge; // vertex colours carry the neon colour
  // gems
  S.gemMat = new StandardMaterial('gemMat', scene);
  S.gemMat.diffuseColor = hex('#4fe8ff'); S.gemMat.emissiveColor = hex('#0f6c96');
  S.gemMat.specularColor = new Color3(1, 1, 1); S.gemMat.specularPower = 128;
  S.gemMat.emissiveFresnelParameters = new FresnelParameters({ leftColor: hex('#ff8fe0'), rightColor: hex('#0a4a80'), power: 1.6, bias: 0.1 });
  S.gem = gemMesh('gemProto', scene); S.gem.material = S.gemMat; S.gem.setEnabled(false);
  // pads
  S.boostTex = canvasTex('boostTex', 128, 256, scene, (c, w, h) => {
    c.fillStyle = 'rgba(20,10,60,0.85)'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      const g = c.createLinearGradient(0, y, 0, y + 64); g.addColorStop(0, '#b6ff3b'); g.addColorStop(1, '#22e4ff');
      c.fillStyle = g; c.beginPath(); c.moveTo(14, y + 56); c.lineTo(w / 2, y + 12); c.lineTo(w - 14, y + 56); c.lineTo(w - 14, y + 38); c.lineTo(w / 2, y - 6); c.lineTo(14, y + 38); c.fill();
    }
    c.strokeStyle = '#b6ff3b'; c.lineWidth = 6; c.strokeRect(3, -10, w - 6, h + 20);
  }, { alpha: true });
  S.boostMat = new StandardMaterial('boostMat', scene);
  S.boostMat.diffuseTexture = S.boostTex; S.boostMat.emissiveTexture = S.boostTex; S.boostMat.disableLighting = true;
  S.boostMat.useAlphaFromDiffuseTexture = true; S.boostMat.zOffset = -2;
  S.jumpTex = canvasTex('jumpTex', 256, 256, scene, (c) => {
    c.translate(128, 128);
    for (let r = 120; r > 0; r -= 24) { c.fillStyle = (r / 24) % 2 ? '#ff3da8' : '#ffd0ea'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = '#1b1446'; c.beginPath(); c.moveTo(-30, 20); c.lineTo(0, -34); c.lineTo(30, 20); c.lineTo(14, 20); c.lineTo(0, -6); c.lineTo(-14, 20); c.fill();
  });
  S.jumpMat = new StandardMaterial('jumpMat', scene);
  S.jumpMat.diffuseTexture = S.jumpTex; S.jumpMat.emissiveColor = new Color3(0.45, 0.2, 0.35); S.jumpMat.specularColor = new Color3(0.5, 0.5, 0.5);
  // hazards
  S.hazTex = canvasTex('hazTex', 256, 64, scene, (c) => {
    c.fillStyle = '#ff3da8'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#fff0f8';
    for (let x = -64; x < 256; x += 48) { c.beginPath(); c.moveTo(x, 64); c.lineTo(x + 24, 64); c.lineTo(x + 88, 0); c.lineTo(x + 64, 0); c.fill(); }
  });
  S.hazMat = new StandardMaterial('hazMat', scene);
  S.hazMat.diffuseTexture = S.hazTex; S.hazMat.specularColor = new Color3(0.6, 0.6, 0.6); S.hazMat.specularPower = 64;
  S.hazMat.emissiveFresnelParameters = new FresnelParameters({ leftColor: hex('#ff5fb8'), rightColor: Color3.Black(), power: 2 });
  S.poleMat = new StandardMaterial('poleMat', scene); S.poleMat.diffuseColor = hex('#2b2170'); S.poleMat.specularColor = new Color3(0.4, 0.4, 0.5);
  S.capMat = new StandardMaterial('capMat', scene); S.capMat.diffuseColor = hex('#ffb23f'); S.capMat.emissiveColor = hex('#5a2a00'); S.capMat.specularColor = new Color3(0.6, 0.6, 0.6);
  S.faceTex = canvasTex('faceTex', 256, 256, scene, (c) => {
    c.fillStyle = '#ff3da8'; c.fillRect(0, 0, 256, 256);
    c.fillStyle = '#1b1446'; c.fillRect(0, 196, 256, 60);
    c.fillStyle = '#ffd34f'; for (let x = -40; x < 256; x += 40) { c.beginPath(); c.moveTo(x, 256); c.lineTo(x + 20, 256); c.lineTo(x + 50, 196); c.lineTo(x + 30, 196); c.fill(); }
    // grumpy eyes
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(80, 100, 30, 34, 0, 0, 7); c.fill(); c.beginPath(); c.ellipse(176, 100, 30, 34, 0, 0, 7); c.fill();
    c.fillStyle = '#1b1446'; c.beginPath(); c.arc(88, 108, 15, 0, 7); c.fill(); c.beginPath(); c.arc(168, 108, 15, 0, 7); c.fill();
    c.lineWidth = 14; c.lineCap = 'round'; c.strokeStyle = '#1b1446';
    c.beginPath(); c.moveTo(46, 52); c.lineTo(110, 72); c.stroke(); c.beginPath(); c.moveTo(210, 52); c.lineTo(146, 72); c.stroke();
    c.beginPath(); c.moveTo(100, 160); c.quadraticCurveTo(128, 146, 156, 160); c.stroke();
  });
  S.faceMat = new StandardMaterial('faceMat', scene); S.faceMat.diffuseTexture = S.faceTex; S.faceMat.specularColor = new Color3(0.4, 0.4, 0.4); S.faceMat.emissiveColor = new Color3(0.12, 0.03, 0.08);
  S.blockMat = new StandardMaterial('blockMat', scene); S.blockMat.specularColor = new Color3(0.5, 0.5, 0.5); S.blockMat.specularPower = 48; S.blockMat.emissiveColor = new Color3(0.06, 0.02, 0.06);
  // arches
  S.cpMat = new StandardMaterial('cpMat', scene); S.cpMat.diffuseColor = hex('#b6ff3b'); S.cpMat.emissiveColor = hex('#3a6a00'); S.cpMat.specularColor = new Color3(0.5, 0.5, 0.5);
  S.cpOnMat = new StandardMaterial('cpOnMat', scene); S.cpOnMat.diffuseColor = hex('#b6ff3b'); S.cpOnMat.emissiveColor = hex('#9adf2b'); S.cpOnMat.disableLighting = true;
  S.flagTex = canvasTex('flagTex', 256, 128, scene, (c, w, h) => {
    c.fillStyle = '#1b1446'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#b6ff3b'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('✓', w / 2, h / 2 + 4);
  });
  S.finTex = canvasTex('finTex', 512, 128, scene, (c, w, h) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#1b1446' : '#f4f1ff'; c.fillRect(x * 32, y * 16, 32, 16); c.fillStyle = (x + y) % 2 ? '#f4f1ff' : '#1b1446'; c.fillRect(x * 32, h - 32 + y * 16, 32, 16); }
    c.fillStyle = '#ff3da8'; c.fillRect(0, 32, w, h - 64);
    c.font = '900 62px "Luckiest Guy", "Arial Black", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 10; c.strokeStyle = '#1b1446'; c.strokeText('FINISH', w / 2, h / 2 + 4); c.fillStyle = '#fff'; c.fillText('FINISH', w / 2, h / 2 + 4);
  });
  S.finMat = new StandardMaterial('finMat', scene); S.finMat.diffuseTexture = S.finTex; S.finMat.emissiveColor = new Color3(0.5, 0.5, 0.5); S.finMat.backFaceCulling = false;
  S.archMat = new StandardMaterial('archMat', scene); S.archMat.diffuseColor = hex('#ff3da8'); S.archMat.emissiveColor = hex('#7a0a48'); S.archMat.specularColor = new Color3(0.6, 0.6, 0.6);
  // hover pods & decor
  S.podMat = new StandardMaterial('podMat', scene); S.podMat.diffuseColor = hex('#2b2170'); S.podMat.specularColor = new Color3(0.5, 0.5, 0.6);
  S.beamTex = canvasTex('beamTex', 32, 128, scene, (c) => { const g = c.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(255,255,255,0.75)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 32, 128); }, { alpha: true, mips: false });
  S.beamMat = new StandardMaterial('beamMat', scene); S.beamMat.diffuseTexture = S.beamTex; S.beamMat.useAlphaFromDiffuseTexture = true; S.beamMat.disableLighting = true; S.beamMat.backFaceCulling = false;
  S.beamMat.emissiveColor = hex('#22e4ff'); S.beamMat.alpha = 0.55; S.beamMat.disableDepthWrite = true;
  S.glowMat = new StandardMaterial('glowMat', scene); S.glowMat.disableLighting = true; S.glowMat.emissiveColor = hex('#22e4ff');
  S.glowMat2 = new StandardMaterial('glowMat2', scene); S.glowMat2.disableLighting = true; S.glowMat2.emissiveColor = hex('#ff3da8');
  S.cubeMat = new StandardMaterial('cubeMat', scene); S.cubeMat.specularColor = new Color3(0.5, 0.5, 0.6); S.cubeMat.specularPower = 64;
  S.ridgeTex = canvasTex('ridgeTex', 4, 256, scene, (c) => {
    const g = c.createLinearGradient(0, 256, 0, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.6, 'rgba(255,255,255,0.08)'); g.addColorStop(0.96, 'rgba(255,255,255,0.25)'); g.addColorStop(0.985, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,1)');
    c.fillStyle = g; c.fillRect(0, 0, 4, 256);
  }, { mips: false });
  // sky + clouds + probe
  S.sky = MeshBuilder.CreateSphere('sky', { diameter: 1800, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  S.skyMat = skyMaterial(scene); S.sky.material = S.skyMat; S.sky.infiniteDistance = true; S.sky.isPickable = false;
  S.clouds = MeshBuilder.CreateGround('cloudSea', { width: 1800, height: 1800, subdivisions: 1 }, scene);
  S.cloudMat = cloudMaterial(scene); S.clouds.material = S.cloudMat; S.clouds.isPickable = false;
  S.probe = new ReflectionProbe('skyProbe', 128, scene);
  S.probe.renderList.push(S.sky);
  S.probe.refreshRate = 45; // sky only: cheap, and catches the sky shader once it has compiled
  for (const m of [...Object.values(S.topMat), S.gemMat, S.hazMat, S.capMat, S.archMat, S.blockMat, S.body]) {
    m.reflectionTexture = S.probe.cubeTexture;
    m.reflectionFresnelParameters = new FresnelParameters({ leftColor: new Color3(0.55, 0.55, 0.6), rightColor: new Color3(0.06, 0.06, 0.08), power: 2.2, bias: 0.05 });
  }
  scene._brShared = S;
  return S;
}

const C4 = (h, a = 1) => { const c = hex(h); return [c.r, c.g, c.b, a]; };

export class World {
  constructor(scene, level, quality, shadowGen) {
    this.scene = scene; this.level = level; this.quality = quality;
    this.S = shared(scene);
    this.root = new TransformNode('levelRoot', scene);
    this.meshes = [];
    this.M = MOODS[level.mood];
    this.t = 0;
    this._mood();
    this._track(shadowGen);
    this._hazards(shadowGen);
    this._pads();
    this._gems();
    this._gates();
    this._decor();
    this.setQuality(quality);
  }

  _own(m) { m.parent = this.root; this.meshes.push(m); return m; }

  _mood() {
    const M = this.M, S = this.S;
    applyMood(S.skyMat, S.cloudMat, M);
    const minY = Math.min(...this.level.pieces.map((p) => p.c.y));
    S.clouds.position.y = minY - 26;
    S.probe.cubeTexture.resetRefreshCounter();
    this.scene.fogMode = 2; // exp
    this.scene.fogColor = hex(M.fog); this.scene.fogDensity = 0.0042;
    this.scene.clearColor = Color4.FromHexString(M.top + 'ff');
    this.edgeCols = { a: hex(M.edge), b: hex(M.edge2) };
  }

  _sc(style) {
    const B = this.S.bodyCol[style] || this.S.bodyCol.track;
    const e = this.edgeCols;
    const edgeA = style === 'bridge' ? e.b : style === 'rampUp' ? hex('#ffd34f') : style === 'mover' ? hex('#b6ff3b') : style === 'ice' ? hex('#ffffff') : e.a;
    return { side: hex(B.side), keel: hex(B.keel), lip: hex(B.lip), edge: edgeA, edge2: e.b };
  }

  _track(sg) {
    const S = this.S, L = this.level;
    const groups = {};
    const body = new Buf(), edge = new Buf();
    this.dyn = [];
    let vAcc = 0;
    for (const p of L.pieces) {
      if (p.kind === 'sweeper' || p.kind === 'slider') continue;
      const piece = { ...p, ax: axes(p.yaw, p.pitch) };
      if (p.kind === 'post') continue;
      if (p.kind === 'rail') {
        slab(piece, { top: (groups.bridge ||= new Buf()), body, edge }, { ...this._sc('bridge'), edge: this.edgeCols.b, edge2: this.edgeCols.b }, true, { keel: 0, tile: 4 });
        continue;
      }
      const style = p.style || 'track';
      const sc = this._sc(style);
      if (p.motion || p.crumble) {
        // dynamic piece: own meshes in local space
        const o = { top: new Buf(), body: new Buf(), edge: new Buf() };
        slab(piece, o, sc, false, { keel: p.crumble ? 0.25 : 0.4, tile: p.crumble ? 2 * p.hz : 4 });
        const node = this._own(new TransformNode('dyn' + p.id, this.scene));
        const tm = o.top.mesh('dynTop' + p.id, this.scene); tm.material = S.topMat[style] || S.topMat.track; tm.parent = node;
        const bm = o.body.mesh('dynBody' + p.id, this.scene); bm.material = S.body; bm.parent = node;
        const em = o.edge.mesh('dynEdge' + p.id, this.scene); em.material = S.edge; em.parent = node;
        node.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(v3(piece.ax.r), v3(piece.ax.u), v3(piece.ax.f));
        node.position.set(p.c.x, p.c.y, p.c.z);
        for (const m of [tm, bm]) { m.receiveShadows = true; }
        if (p.motion) {
          // thruster glow under movers
          const glow = MeshBuilder.CreateDisc('thr' + p.id, { radius: 0.5, tessellation: 20 }, this.scene);
          glow.material = S.glowMat; glow.rotation.x = Math.PI / 2; glow.position.y = -p.hy - 0.42; glow.parent = node;
          const beam = MeshBuilder.CreateCylinder('thrB' + p.id, { diameterTop: 0.9, diameterBottom: 0.1, height: 2.4, tessellation: 12, cap: Mesh.NO_CAP }, this.scene);
          beam.material = S.beamMat; beam.position.y = -p.hy - 1.6; beam.rotation.x = Math.PI; beam.parent = node;
        }
        this.dyn.push({ id: p.id, node, base: { ...p.c }, crumble: p.crumble, meshes: [tm, bm, em] });
        continue;
      }
      const g = (groups[style] ||= new Buf());
      slab(piece, { top: g, body, edge }, sc, true, { v0: vAcc, tile: style === 'finish' ? 2.5 : 4 });
      vAcc += 2 * p.hz;
    }
    for (const [style, buf] of Object.entries(groups)) {
      const m = this._own(buf.mesh('top_' + style, this.scene));
      m.material = S.topMat[style] || S.topMat.track; m.receiveShadows = true; m.freezeWorldMatrix();
    }
    this.bodyMesh = this._own(body.mesh('trackBody', this.scene)); this.bodyMesh.material = S.body; this.bodyMesh.receiveShadows = true; this.bodyMesh.freezeWorldMatrix();
    this.edgeMesh = this._own(edge.mesh('trackEdge', this.scene)); this.edgeMesh.material = S.edge; this.edgeMesh.freezeWorldMatrix();
    this.glowMeshes = [this.edgeMesh, ...this.dyn.map((d) => d.meshes[2])];
  }

  _hazards(sg) {
    const S = this.S, L = this.level;
    this.haz = [];
    for (const p of L.pieces) {
      if (p.kind === 'post') {
        const node = this._own(new TransformNode('post' + p.id, this.scene));
        node.position.set(p.c.x, p.c.y, p.c.z);
        const base = MeshBuilder.CreateCylinder('postBase' + p.id, { diameterTop: 0.7, diameterBottom: 1.1, height: 0.5, tessellation: 20 }, this.scene);
        base.material = S.poleMat; base.parent = node; base.position.y = 0.55;
        const pole = MeshBuilder.CreateCylinder('pole' + p.id, { diameter: 0.34, height: 1.6, tessellation: 16 }, this.scene);
        pole.material = S.hazMat; pole.parent = node; pole.position.y = 1.0;
        const hang = MeshBuilder.CreateCylinder('postHang' + p.id, { diameterTop: 1.0, diameterBottom: 0.1, height: 3.2, tessellation: 16 }, this.scene);
        hang.material = S.poleMat; hang.parent = node; hang.position.y = -1.6;
        const tipG = MeshBuilder.CreateSphere('postTip' + p.id, { diameter: 0.35, segments: 8 }, this.scene);
        tipG.material = S.glowMat2; tipG.parent = node; tipG.position.y = -3.3;
        this.glowMeshes.push(tipG);
        continue;
      }
      if (p.kind === 'sweeper') {
        const node = this._own(new TransformNode('sw' + p.id, this.scene));
        const arm = MeshBuilder.CreateCapsule('arm' + p.id, { radius: 0.26, height: p.hx * 2 + 0.3, tessellation: 16, subdivisions: 1, orientation: new Vector3(1, 0, 0) }, this.scene);
        arm.material = S.hazMat; arm.parent = node;
        const hub = MeshBuilder.CreateCylinder('hub' + p.id, { diameter: 0.75, height: 0.6, tessellation: 20 }, this.scene);
        hub.material = S.capMat; hub.parent = node; hub.position.x = -p.hx;
        const tip = MeshBuilder.CreateSphere('tip' + p.id, { diameter: 0.6, segments: 12 }, this.scene);
        tip.material = S.glowMat2; tip.parent = node; tip.position.x = p.hx + 0.1;
        this.glowMeshes.push(tip);
        if (sg) { sg.addShadowCaster(arm); }
        this.haz.push({ id: p.id, node, kind: 'sweeper' });
        continue;
      }
      if (p.kind === 'slider') {
        const node = this._own(new TransformNode('sl' + p.id, this.scene));
        const blk = chamferBox('blk' + p.id, this.scene, p.hx * 2, p.hy * 2, p.hz * 2, 0.16, hex('#ff8fd0'), hex('#d81e7a'));
        blk.material = S.blockMat; blk.parent = node;
        // faces on both travel sides (towards the ball: front and back)
        for (const s of [-1, 1]) {
          const face = MeshBuilder.CreatePlane('face' + p.id + s, { width: p.hx * 1.7, height: p.hy * 1.7 }, this.scene);
          face.material = S.faceMat; face.parent = node; face.position.z = s * (p.hz + 0.012); face.rotation.y = s > 0 ? Math.PI : 0;
        }
        const ax = axes(p.yaw, 0);
        node.rotationQuaternion = Quaternion.RotationQuaternionFromAxis(v3(ax.r), v3(ax.u), v3(ax.f));
        // guide rail under the block's travel path
        const rail = MeshBuilder.CreateBox('guide' + p.id, { width: (p.motion.amp + p.hx) * 2, height: 0.05, depth: 0.16 }, this.scene);
        rail.material = S.glowMat2; rail.parent = this.root; rail.position.set(p.c.x, p.c.y - p.hy + 0.03, p.c.z); rail.rotationQuaternion = node.rotationQuaternion.clone();
        this.meshes.push(rail); this.glowMeshes.push(rail);
        if (sg) sg.addShadowCaster(blk);
        this.haz.push({ id: p.id, node, kind: 'slider' });
      }
    }
  }

  _pads() {
    const S = this.S;
    this.boostPads = [];
    this.jumpPads = [];
    for (const pd of this.level.pads) {
      if (pd.type === 'boost') {
        const m = MeshBuilder.CreateGround('boost', { width: pd.hx * 2, height: pd.hz * 2 }, this.scene);
        m.material = S.boostMat; m.position.set(pd.x, pd.y + 0.015, pd.z); m.rotation.y = pd.h;
        this._own(m); this.glowMeshes.push(m); this.boostPads.push(m);
      } else {
        const node = this._own(new TransformNode('jp', this.scene));
        node.position.set(pd.x, pd.y, pd.z);
        const base = MeshBuilder.CreateCylinder('jpBase', { diameter: 2.6, height: 0.16, tessellation: 32 }, this.scene);
        base.material = S.poleMat; base.parent = node; base.position.y = 0.06;
        const top = MeshBuilder.CreateCylinder('jpTop', { diameter: 2.3, height: 0.14, tessellation: 32 }, this.scene);
        top.material = S.jumpMat; top.parent = node; top.position.y = 0.2;
        const ring = MeshBuilder.CreateTorus('jpRing', { diameter: 2.5, thickness: 0.1, tessellation: 40 }, this.scene);
        ring.material = S.glowMat2; ring.parent = node; ring.position.y = 0.16;
        this.glowMeshes.push(ring);
        this.jumpPads.push({ node, top, ring, pd, t: 9 });
      }
    }
  }

  _gems() {
    this.gemInst = this.level.gems.map((g, i) => {
      const m = this.S.gem.createInstance('gem' + i);
      m.position.set(g.x, g.y, g.z);
      m.scaling.setAll(0.78);
      m.parent = this.root; this.meshes.push(m);
      return { m, base: g.y, ph: hash(i) * 6.28 };
    });
  }

  _gates() {
    const S = this.S, L = this.level;
    this.cps = L.checkpoints.map((cp, i) => {
      const node = this._own(new TransformNode('cp' + i, this.scene));
      node.position.set(cp.x, cp.y, cp.z); node.rotation.y = cp.h;
      const R = cp.w / 2 + 0.55;
      const pts = []; for (let k = 0; k <= 32; k++) { const a = (k / 32) * Math.PI; pts.push(new Vector3(Math.cos(a) * R, Math.sin(a) * R * 0.78, 0)); }
      const arch = MeshBuilder.CreateTube('cpArch' + i, { path: pts, radius: 0.2, tessellation: 14, cap: Mesh.CAP_ALL }, this.scene);
      arch.material = S.cpMat; arch.parent = node;
      for (const sx of [-1, 1]) {
        const foot = MeshBuilder.CreateCylinder('cpFoot' + i + sx, { diameterTop: 0.36, diameterBottom: 0.7, height: 0.3, tessellation: 16 }, this.scene);
        foot.material = S.poleMat; foot.parent = node; foot.position.set(sx * R, 0.12, 0);
      }
      const flag = MeshBuilder.CreatePlane('cpFlag' + i, { width: 1.5, height: 0.75, sideOrientation: Mesh.DOUBLESIDE }, this.scene);
      flag.material = new StandardMaterial('cpFlagMat' + i, this.scene); flag.material.diffuseTexture = S.flagTex; flag.material.emissiveColor = new Color3(0.4, 0.4, 0.4);
      flag.parent = node; flag.position.y = R * 0.78 + 0.6;
      this.meshes.push(flag.material);
      return { node, arch, flag, on: false };
    });
    const F = L.finish;
    const node = this._own(new TransformNode('finish', this.scene));
    node.position.set(F.x, F.y, F.z); node.rotation.y = F.h;
    const pw = F.w / 2 + 0.6;
    for (const s of [-1, 1]) {
      const post = MeshBuilder.CreateCylinder('finPost' + s, { diameter: 0.55, height: 7.4, tessellation: 20 }, this.scene);
      post.material = S.archMat; post.parent = node; post.position.set(s * pw, 3.7, 0);
      const ball = MeshBuilder.CreateSphere('finBall' + s, { diameter: 0.9, segments: 16 }, this.scene);
      ball.material = S.glowMat; ball.parent = node; ball.position.set(s * pw, 7.6, 0);
      this.glowMeshes.push(ball);
    }
    const banner = MeshBuilder.CreatePlane('finBanner', { width: pw * 2, height: pw * 2 / 4 }, this.scene);
    banner.material = S.finMat; banner.parent = node; banner.position.y = 6.6; // high enough for the chase camera to pass under
    this.finishNode = node;
  }

  _decor() {
    const S = this.S, L = this.level, M = this.M;
    const path = L.path;
    // hover pods under the track every ~13 m
    let last = -99;
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      if (q.air || q.mover != null || i - last < 13) continue;
      const pc = L.pieces.find((p) => !p.motion && !p.crumble && p.kind === 'track' && Math.hypot(p.c.x - q.x, p.c.z - q.z) < p.hz + 0.2);
      if (!pc) continue;
      last = i;
      const pod = MeshBuilder.CreateCylinder('pod' + i, { diameterTop: 1.6, diameterBottom: 0.9, height: 0.5, tessellation: 20 }, this.scene);
      pod.material = S.podMat; pod.position.set(q.x, q.y - pc.hy * 2 - 0.75, q.z); this._own(pod); pod.freezeWorldMatrix();
      const ring = MeshBuilder.CreateTorus('podRing' + i, { diameter: 1.1, thickness: 0.12, tessellation: 24 }, this.scene);
      ring.material = S.glowMat; ring.position.set(q.x, q.y - pc.hy * 2 - 1.02, q.z); this._own(ring); this.glowMeshes.push(ring); ring.freezeWorldMatrix();
      const beam = MeshBuilder.CreateCylinder('podBeam' + i, { diameterTop: 0.9, diameterBottom: 2.4, height: 7, tessellation: 16, cap: Mesh.NO_CAP }, this.scene);
      beam.material = S.beamMat; beam.position.set(q.x, q.y - pc.hy * 2 - 4.6, q.z); this._own(beam); beam.freezeWorldMatrix();
    }
    // floating neon rings and cubes beside the course
    this.floaters = [];
    const cubeCols = [M.edge, M.edge2, '#ffb23f', '#b6ff3b'];
    for (let i = 8; i < path.length; i += 9) {
      const q = path[i];
      const side = hash(i * 3.7) > 0.5 ? 1 : -1;
      const r = { x: Math.cos(q.h), z: -Math.sin(q.h) };
      const off = 9 + hash(i) * 16;
      const x = q.x + r.x * side * off, z = q.z + r.z * side * off, y = q.y + (hash(i + 1) - 0.4) * 10;
      if (hash(i * 1.3) > 0.55) {
        const ring = MeshBuilder.CreateTorus('fring' + i, { diameter: 3 + hash(i + 2) * 3, thickness: 0.22, tessellation: 40 }, this.scene);
        ring.material = hash(i + 4) > 0.5 ? S.glowMat : S.glowMat2;
        ring.position.set(x, y, z); ring.rotation.set(Math.PI / 2 + (hash(i + 5) - 0.5), hash(i + 6) * 3, 0);
        this._own(ring); this.glowMeshes.push(ring);
        this.floaters.push({ m: ring, y, ph: hash(i) * 6, spin: 0.3 + hash(i + 8) * 0.5, axis: 'y' });
      } else {
        const s = 1 + hash(i + 2) * 2.2;
        const cube = chamferBox('fcube' + i, this.scene, s, s, s, s * 0.12, hex(cubeCols[i % 4]).scale(1.1), hex(cubeCols[i % 4]).scale(0.55));
        cube.material = S.cubeMat; cube.position.set(x, y, z); cube.rotation.set(hash(i + 3), hash(i + 4) * 3, hash(i + 5));
        this._own(cube);
        this.floaters.push({ m: cube, y, ph: hash(i) * 6, spin: 0.2 + hash(i + 8) * 0.3, axis: 'xy' });
      }
    }
    // distant ridges (two rings) with glowing ridge lines
    const minY = Math.min(...L.pieces.map((p) => p.c.y));
    const cx = (Math.min(...path.map((q) => q.x)) + Math.max(...path.map((q) => q.x))) / 2;
    const cz = (Math.min(...path.map((q) => q.z)) + Math.max(...path.map((q) => q.z))) / 2;
    this.center = new Vector3(cx, minY, cz);
    const mk = (r, h, n, seed, col, ridge, y0) => {
      const m = mountainRidge('ridge' + seed, this.scene, r, h, n, seed, 0);
      const mat = new StandardMaterial('ridgeMat' + seed, this.scene);
      mat.disableLighting = true; mat.emissiveColor = hex(col); mat.backFaceCulling = false;
      mat.opacityTexture = null;
      mat.emissiveTexture = S.ridgeTex; mat.emissiveColor = hex(ridge);
      mat.diffuseColor = Color3.Black();
      mat.fogEnabled = true;
      m.material = mat; m.position.set(cx, minY + y0, cz);
      const fill = mountainRidge('ridgeFill' + seed, this.scene, r * 1.002, h * 0.995, n, seed, 0);
      const fm = new StandardMaterial('ridgeFillMat' + seed, this.scene); fm.disableLighting = true; fm.emissiveColor = hex(col); fm.backFaceCulling = false;
      fill.material = fm; fill.position.copyFrom(m.position);
      this._own(m); this._own(fill); this.meshes.push(mat, fm);
      m.freezeWorldMatrix(); fill.freezeWorldMatrix();
      return m;
    };
    mk(430, 120, 46, 11, M.ground, M.edge2, -60);
    mk(320, 70, 38, 23, M.ground, M.edge, -50);
    // a big ringed planet and a small moon
    const planet = MeshBuilder.CreateSphere('planet', { diameter: 120, segments: 32 }, this.scene);
    const pm = new StandardMaterial('planetMat', this.scene);
    pm.diffuseColor = hex(M.edge2).scale(0.6); pm.emissiveColor = hex(M.edge2).scale(0.25); pm.specularColor = Color3.Black();
    pm.emissiveFresnelParameters = new FresnelParameters({ leftColor: hex(M.sun), rightColor: Color3.Black(), power: 2.5, bias: 0 });
    planet.material = pm; planet.position.set(cx - 380, minY + 150, cz + 520); this._own(planet); this.meshes.push(pm);
    planet.applyFog = false;
    const pr = MeshBuilder.CreateTorus('planetRing', { diameter: 210, thickness: 10, tessellation: 64 }, this.scene);
    const prm = new StandardMaterial('planetRingMat', this.scene); prm.disableLighting = true; prm.emissiveColor = hex(M.edge).scale(0.7); prm.alpha = 0.6;
    pr.material = prm; pr.position.copyFrom(planet.position); pr.rotation.set(0.35, 0, 0.3); pr.scaling.y = 0.05; this._own(pr); this.meshes.push(prm);
    const moon = MeshBuilder.CreateSphere('moon', { diameter: 34, segments: 20 }, this.scene);
    const mm = new StandardMaterial('moonMat', this.scene); mm.diffuseColor = hex(M.cloud).scale(0.7); mm.emissiveColor = hex(M.cloud).scale(0.35); mm.specularColor = Color3.Black();
    moon.material = mm; moon.position.set(cx + 420, minY + 210, cz + 300); this._own(moon); this.meshes.push(mm);
    for (const m of [planet, pr, moon]) { m.applyFog = false; }
    this.planet = planet; this.planetRing = pr;
  }

  setQuality(q) {
    this.quality = q;
    const hi = q === 'high';
    this.S.cloudMat.setFloat('quality', hi ? 1 : 0);
    if (hi && !this.scene._brGlow) {
      const gl = new GlowLayer('glow', this.scene, { mainTextureRatio: 0.5, blurKernelSize: 48 });
      gl.intensity = 0.75;
      this.scene._brGlow = gl;
    }
    if (!hi && this.scene._brGlow) { this.scene._brGlow.dispose(); this.scene._brGlow = null; }
    const gl = this.scene._brGlow;
    if (gl) {
      for (const m of this.glowMeshes) gl.addIncludedOnlyMesh(m);
      if (this.extraGlow) for (const m of this.extraGlow) gl.addIncludedOnlyMesh(m);
    }
  }

  addGlow(meshes) { this.extraGlow = meshes; if (this.scene._brGlow) for (const m of meshes) this.scene._brGlow.addIncludedOnlyMesh(m); }

  gemTaken(i) { const g = this.gemInst[i]; if (g) g.m.setEnabled(false); }
  resetGems(course) { course.gems.forEach((g, i) => this.gemInst[i].m.setEnabled(!g.taken)); }

  checkpointOn(i) {
    const c = this.cps[i]; if (!c || c.on) return;
    c.on = true; c.arch.material = this.S.cpOnMat; c.pop = 0;
  }

  jumpPadFired(x, z) {
    let best = null, bd = 9;
    for (const j of this.jumpPads) { const d = Math.hypot(j.pd.x - x, j.pd.z - z); if (d < bd) { bd = d; best = j; } }
    if (best) best.t = 0;
  }

  update(dt, course, camPos) {
    this.t += dt;
    const t = this.t, S = this.S;
    S.skyMat.setFloat('time', t);
    S.cloudMat.setFloat('time', t);
    S.cloudMat.setVector3('camPos', camPos);
    S.clouds.position.x = camPos.x; S.clouds.position.z = camPos.z;
    S.boostTex.vOffset = -(t * 1.6) % 1;
    // gems
    for (const g of this.gemInst) {
      if (!g.m.isEnabled()) continue;
      g.m.position.y = g.base + Math.sin(t * 2.6 + g.ph) * 0.13;
      g.m.rotation.y = t * 2.2 + g.ph;
    }
    // dynamic pieces from the course
    for (const d of this.dyn) {
      const p = course.byId.get(d.id);
      if (!p) continue;
      if (p.motion) d.node.position.set(p.cur.x, p.cur.y, p.cur.z);
      if (d.crumble) {
        const shake = p.crumbleT >= 0 && !p.fallen ? Math.sin(t * 70) * 0.04 * (p.crumbleT / 0.55) : 0;
        d.node.position.set(p.c.x + shake, p.c.y - p.dropY, p.c.z);
        d.node.setEnabled(p.dropY < 25);
      }
    }
    for (const h of this.haz) {
      const p = course.byId.get(h.id);
      if (h.kind === 'sweeper') {
        h.node.position.set(p.cur.x, p.cur.y, p.cur.z);
        h.node.rotation.y = p.yawNow ?? p.yaw;
      } else h.node.position.set(p.cur.x, p.cur.y, p.cur.z);
    }
    for (const j of this.jumpPads) {
      j.t += dt;
      const k = Math.max(0, 1 - j.t * 3);
      j.top.position.y = 0.2 + Math.sin(Math.min(j.t, 0.33) * 9.4) * 0.35 * k;
      j.ring.scaling.setAll(1 + Math.sin(t * 4) * 0.04 + k * 0.4);
    }
    for (const c of this.cps) {
      c.flag.rotation.y = Math.sin(t * 1.5) * 0.25;
      if (c.on && c.pop < 1) { c.pop = Math.min(1, c.pop + dt * 2.5); c.node.scaling.setAll(1 + Math.sin(c.pop * Math.PI) * 0.25); }
    }
    for (const f of this.floaters) {
      f.m.position.y = f.y + Math.sin(t * 0.7 + f.ph) * 0.8;
      if (f.axis === 'y') f.m.rotation.y += dt * f.spin; else { f.m.rotation.x += dt * f.spin * 0.6; f.m.rotation.y += dt * f.spin; }
    }
    this.planetRing.rotation.y = t * 0.02;
  }

  dispose() {
    for (const m of this.meshes) { try { m.dispose(); } catch (e) { /* */ } }
    this.root.dispose();
  }
}

function v3(o) { return new Vector3(o.x, o.y, o.z); }
