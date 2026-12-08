// Level visuals (v2 "Night Trials"): wet-asphalt mag-lev tracks (merged per material), pylons,
// hazards, pads, shards, timing gantries, plus the night sky, the city floor, towers with lit
// windows, holo signs, roof beacons and rain.
// Gameplay state lives in physics.js (Course); this file only draws it.
import {
  MeshBuilder, StandardMaterial, Color3, Color4, Vector3, DynamicTexture, TransformNode, Mesh, Quaternion,
  ReflectionProbe, FresnelParameters, Texture, GlowLayer, ParticleSystem,
} from '@babylonjs/core';
import { Buf, slab, gemMesh, chamferBox, hex } from './meshes.js';
import { skyMaterial, cityMaterial, applyMood } from './shaders.js';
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

// ---------- track surface textures (v2: wet asphalt, steel, hazard paint) ----------
function grain(c, w, h, n, a0, a1, seed = 0) {
  for (let k = 0; k < n; k++) {
    const v = hash(k * 1.7 + seed);
    c.fillStyle = v > 0.5 ? `rgba(255,255,255,${a0 * v})` : `rgba(0,0,0,${a1 * (1 - v)})`;
    c.fillRect(hash(k + 11.3 + seed) * w, hash(k * 2.3 + 5 + seed) * h, 2, 2);
  }
}
function puddles(c, w, h, n, seed) {
  for (let k = 0; k < n; k++) {
    const x = hash(k + seed) * w, y = hash(k * 3.1 + seed) * h, r = 20 + hash(k * 5.7 + seed) * 50;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(70,90,120,0.38)'); g.addColorStop(1, 'rgba(70,90,120,0)');
    c.fillStyle = g; c.save(); c.translate(x, y); c.scale(1.6, 0.7); c.translate(-x, -y); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore();
  }
}
function asphalt(c, w, h, arrows) {
  c.fillStyle = '#1c2230'; c.fillRect(0, 0, w, h);
  grain(c, w, h, 2600, 0.12, 0.3);
  puddles(c, w, h, 5, 3);
  // expansion joint
  c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(0, 0, w, 3);
  // edge lines
  c.fillStyle = 'rgba(214,222,232,0.75)'; c.fillRect(16, 0, 6, h); c.fillRect(w - 22, 0, 6, h);
  // dashed amber centre line
  c.fillStyle = '#ffaa33';
  for (let y = 10; y < h; y += 128) c.fillRect(w / 2 - 3, y, 6, 64);
  if (arrows) {
    c.fillStyle = 'rgba(255,170,51,0.85)';
    for (const y of [h * 0.3, h * 0.8]) { c.beginPath(); c.moveTo(w / 2 - 40, y + 26); c.lineTo(w / 2, y - 10); c.lineTo(w / 2 + 40, y + 26); c.lineTo(w / 2 + 24, y + 26); c.lineTo(w / 2, y + 6); c.lineTo(w / 2 - 24, y + 26); c.fill(); }
  }
}

function shared(scene) {
  if (scene._brShared) return scene._brShared;
  const S = {};
  S.ptex = makeParticleTextures(scene);
  const T = (name, draw, w = 256, h = 256) => canvasTex(name, w, h, scene, draw);
  S.tex = {
    track: T('tTrack', (c, w, h) => asphalt(c, w, h, false)),
    rampUp: T('tRampUp', (c, w, h) => {
      c.fillStyle = '#16191f'; c.fillRect(0, 0, w, h);
      grain(c, w, h, 1200, 0.1, 0.3, 7);
      // hazard borders
      for (const x0 of [0, w - 34]) { c.save(); c.beginPath(); c.rect(x0, 0, 34, h); c.clip(); for (let y = -40; y < h + 40; y += 32) { c.fillStyle = '#ffaa33'; c.beginPath(); c.moveTo(x0, y); c.lineTo(x0 + 34, y - 20); c.lineTo(x0 + 34, y - 4); c.lineTo(x0, y + 16); c.fill(); } c.restore(); }
      c.fillStyle = '#ffaa33';
      for (let y = 30; y < h; y += 128) { c.beginPath(); c.moveTo(w / 2 - 70, y + 60); c.lineTo(w / 2, y); c.lineTo(w / 2 + 70, y + 60); c.lineTo(w / 2 + 44, y + 60); c.lineTo(w / 2, y + 24); c.lineTo(w / 2 - 44, y + 60); c.fill(); }
    }),
    rampDown: T('tRampDown', (c, w, h) => asphalt(c, w, h, true)),
    bridge: T('tBridge', (c, w, h) => {
      c.fillStyle = '#2a313d'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#12161e';
      for (let y = 6; y < h; y += 16) for (let x = 14; x < w - 14; x += 24) c.fillRect(x, y, 18, 8);
      c.fillStyle = 'rgba(201,211,222,0.55)'; c.fillRect(0, 0, 8, h); c.fillRect(w - 8, 0, 8, h);
      c.fillStyle = '#29e1ff'; c.fillRect(w / 2 - 3, 0, 6, h);
    }),
    ice: T('tIce', (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#5fd2f0'); g.addColorStop(1, '#1f6f94');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(230,250,255,0.55)'; c.lineWidth = 1.5;
      for (let k = 0; k < 22; k++) { const x = hash(k) * w, y = hash(k + 5) * h, l = 30 + hash(k + 7) * 70; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l * 0.2, y + l); c.stroke(); }
      c.fillStyle = 'rgba(7,9,15,0.5)'; for (let y = 0; y < h; y += 64) c.fillRect(0, y, w, 2);
    }),
    mover: T('tMover', (c, w, h) => {
      c.fillStyle = '#2f3644'; c.fillRect(0, 0, w, h);
      grain(c, w, h, 800, 0.1, 0.2, 9);
      for (const y0 of [0, h - 26]) { c.save(); c.beginPath(); c.rect(0, y0, w, 26); c.clip(); for (let x = -30; x < w + 30; x += 30) { c.fillStyle = '#ffaa33'; c.beginPath(); c.moveTo(x, y0 + 26); c.lineTo(x + 16, y0 + 26); c.lineTo(x + 34, y0); c.lineTo(x + 18, y0); c.fill(); } c.restore(); }
      c.strokeStyle = 'rgba(201,211,222,0.35)'; c.lineWidth = 3; c.strokeRect(12, 36, w - 24, h - 72);
      c.fillStyle = '#29e1ff'; c.fillRect(w / 2 - 3, 40, 6, h - 80);
    }),
    crumble: T('tCrumble', (c, w, h) => {
      c.fillStyle = '#3a3d44'; c.fillRect(0, 0, w, h);
      grain(c, w, h, 1800, 0.12, 0.35, 13);
      c.strokeStyle = '#121317'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
      c.strokeStyle = '#1a0a0e'; c.lineWidth = 7; c.lineCap = 'round';
      const br = (x, y, a, l, d) => { if (d > 3) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); br(x2, y2, a + 0.6, l * 0.7, d + 1); br(x2, y2, a - 0.5, l * 0.6, d + 1); };
      br(w / 2, h / 2, 0.3, 44, 0); br(w / 2, h / 2, 2.6, 50, 0); br(w / 2, h / 2, 4.4, 40, 0);
    }),
    finish: T('tFinish', (c, w, h) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { c.fillStyle = (x + y) % 2 ? '#07090f' : '#e8eef4'; c.fillRect(x * w / 8, y * h / 8, w / 8, h / 8); } }),
  };
  // glowing red cracks (emissive layer of the crumble panels)
  S.crackGlow = canvasTex('tCrackGlow', 256, 256, scene, (c, w, h) => {
    c.fillStyle = '#000'; c.fillRect(0, 0, w, h);
    c.strokeStyle = '#ff2e4c'; c.lineWidth = 3; c.lineCap = 'round'; c.shadowColor = '#ff2e4c'; c.shadowBlur = 8;
    const br = (x, y, a, l, d) => { if (d > 3) return; const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; c.beginPath(); c.moveTo(x, y); c.lineTo(x2, y2); c.stroke(); br(x2, y2, a + 0.6, l * 0.7, d + 1); br(x2, y2, a - 0.5, l * 0.6, d + 1); };
    br(w / 2, h / 2, 0.3, 44, 0); br(w / 2, h / 2, 2.6, 50, 0); br(w / 2, h / 2, 4.4, 40, 0);
  });
  // per-style body colours (vertex colours): dark steel hulls with chrome lips
  S.bodyCol = {
    track: { side: '#2a303c', keel: '#0e1118', lip: '#c9d3de' },
    rampUp: { side: '#3a3326', keel: '#14110c', lip: '#ffaa33' },
    rampDown: { side: '#2a303c', keel: '#0e1118', lip: '#c9d3de' },
    bridge: { side: '#3a4252', keel: '#161a22', lip: '#e8eef4' },
    ice: { side: '#24445a', keel: '#0e1a24', lip: '#bff3ff' },
    mover: { side: '#2f3644', keel: '#10131a', lip: '#ffaa33' },
    crumble: { side: '#34363c', keel: '#15161a', lip: '#ff2e4c' },
    finish: { side: '#2a303c', keel: '#0e1118', lip: '#e8eef4' },
  };
  S.topMat = {};
  for (const k of Object.keys(S.tex)) {
    const m = new StandardMaterial('top_' + k, scene);
    m.diffuseTexture = S.tex[k];
    m.specularColor = new Color3(0.75, 0.8, 0.9); m.specularPower = 90; // wet
    if (k === 'ice') { m.specularColor = new Color3(1, 1, 1); m.specularPower = 128; m.emissiveColor = new Color3(0.05, 0.18, 0.24); }
    else m.emissiveColor = new Color3(0.035, 0.04, 0.055);
    if (k === 'crumble') m.emissiveTexture = S.crackGlow;
    if (k === 'rampUp' || k === 'finish') m.emissiveColor = new Color3(0.1, 0.09, 0.08);
    S.topMat[k] = m;
  }
  const body = new StandardMaterial('bodyMat', scene);
  body.specularColor = new Color3(0.5, 0.55, 0.6); body.specularPower = 48;
  body.emissiveColor = new Color3(0.02, 0.025, 0.035);
  S.body = body;
  const edge = new StandardMaterial('edgeMat', scene);
  edge.disableLighting = true; edge.emissiveColor = new Color3(1, 1, 1);
  S.edge = edge; // vertex colours carry the light colour
  // shards (collectibles): cyan holo crystals
  S.gemMat = new StandardMaterial('gemMat', scene);
  S.gemMat.diffuseColor = hex('#29e1ff'); S.gemMat.emissiveColor = hex('#0b6a8a');
  S.gemMat.specularColor = new Color3(1, 1, 1); S.gemMat.specularPower = 128;
  S.gemMat.emissiveFresnelParameters = new FresnelParameters({ leftColor: hex('#e8fbff'), rightColor: hex('#05303f'), power: 1.6, bias: 0.1 });
  S.gem = gemMesh('gemProto', scene); S.gem.material = S.gemMat; S.gem.setEnabled(false);
  // pads
  S.boostTex = canvasTex('boostTex', 128, 256, scene, (c, w, h) => {
    c.fillStyle = 'rgba(7,9,15,0.88)'; c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      const g = c.createLinearGradient(0, y, 0, y + 64); g.addColorStop(0, '#e8fbff'); g.addColorStop(1, '#29e1ff');
      c.fillStyle = g; c.beginPath(); c.moveTo(14, y + 56); c.lineTo(w / 2, y + 12); c.lineTo(w - 14, y + 56); c.lineTo(w - 14, y + 40); c.lineTo(w / 2, y - 4); c.lineTo(14, y + 40); c.fill();
    }
    c.fillStyle = '#29e1ff'; c.fillRect(0, 0, 5, h); c.fillRect(w - 5, 0, 5, h);
  }, { alpha: true });
  S.boostMat = new StandardMaterial('boostMat', scene);
  S.boostMat.diffuseTexture = S.boostTex; S.boostMat.emissiveTexture = S.boostTex; S.boostMat.disableLighting = true;
  S.boostMat.useAlphaFromDiffuseTexture = true; S.boostMat.zOffset = -2;
  S.jumpTex = canvasTex('jumpTex', 256, 256, scene, (c) => {
    c.translate(128, 128);
    for (let r = 120; r > 0; r -= 24) { c.fillStyle = (r / 24) % 2 ? '#ff2e4c' : '#1c2230'; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
    c.fillStyle = '#f2f5f8'; c.beginPath(); c.moveTo(-30, 20); c.lineTo(0, -34); c.lineTo(30, 20); c.lineTo(14, 20); c.lineTo(0, -6); c.lineTo(-14, 20); c.fill();
  });
  S.jumpMat = new StandardMaterial('jumpMat', scene);
  S.jumpMat.diffuseTexture = S.jumpTex; S.jumpMat.emissiveTexture = S.jumpTex; S.jumpMat.emissiveColor = new Color3(0.5, 0.5, 0.5); S.jumpMat.specularColor = new Color3(0.6, 0.6, 0.6);
  // hazards: red/black industrial machines
  S.hazTex = canvasTex('hazTex', 256, 64, scene, (c) => {
    c.fillStyle = '#11151d'; c.fillRect(0, 0, 256, 64);
    c.fillStyle = '#ff2e4c';
    for (let x = -64; x < 256; x += 48) { c.beginPath(); c.moveTo(x, 64); c.lineTo(x + 24, 64); c.lineTo(x + 88, 0); c.lineTo(x + 64, 0); c.fill(); }
  });
  S.hazMat = new StandardMaterial('hazMat', scene);
  S.hazMat.diffuseTexture = S.hazTex; S.hazMat.emissiveTexture = S.hazTex; S.hazMat.emissiveColor = new Color3(0.35, 0.35, 0.35);
  S.hazMat.specularColor = new Color3(0.7, 0.7, 0.7); S.hazMat.specularPower = 64;
  S.poleMat = new StandardMaterial('poleMat', scene); S.poleMat.diffuseColor = hex('#2a303c'); S.poleMat.specularColor = new Color3(0.5, 0.5, 0.55);
  S.capMat = new StandardMaterial('capMat', scene); S.capMat.diffuseColor = hex('#c9d3de'); S.capMat.emissiveColor = hex('#1c2230'); S.capMat.specularColor = new Color3(1, 1, 1); S.capMat.specularPower = 96;
  S.faceTex = canvasTex('faceTex', 256, 256, scene, (c) => {
    c.fillStyle = '#1c2230'; c.fillRect(0, 0, 256, 256);
    grain(c, 256, 256, 900, 0.1, 0.25, 21);
    c.strokeStyle = '#0a0c12'; c.lineWidth = 6; c.strokeRect(10, 10, 236, 236);
    c.fillStyle = '#ff2e4c'; c.shadowColor = '#ff2e4c'; c.shadowBlur = 14;
    c.fillRect(40, 70, 176, 16); c.fillRect(40, 110, 176, 16);
    c.shadowBlur = 0;
    c.save(); c.beginPath(); c.rect(10, 180, 236, 56); c.clip();
    for (let x = -60; x < 256; x += 40) { c.fillStyle = '#ffaa33'; c.beginPath(); c.moveTo(x, 236); c.lineTo(x + 20, 236); c.lineTo(x + 76, 180); c.lineTo(x + 56, 180); c.fill(); }
    c.restore();
  });
  S.faceMat = new StandardMaterial('faceMat', scene); S.faceMat.diffuseTexture = S.faceTex; S.faceMat.emissiveTexture = S.faceTex; S.faceMat.emissiveColor = new Color3(0.4, 0.4, 0.4); S.faceMat.specularColor = new Color3(0.4, 0.4, 0.4);
  S.blockMat = new StandardMaterial('blockMat', scene); S.blockMat.specularColor = new Color3(0.7, 0.7, 0.75); S.blockMat.specularPower = 64; S.blockMat.emissiveColor = new Color3(0.03, 0.03, 0.04);
  // timing gantries
  S.cpMat = new StandardMaterial('cpMat', scene); S.cpMat.diffuseColor = hex('#3a4252'); S.cpMat.emissiveColor = hex('#0b4a5c'); S.cpMat.specularColor = new Color3(0.8, 0.8, 0.8);
  S.cpOnMat = new StandardMaterial('cpOnMat', scene); S.cpOnMat.emissiveColor = hex('#29e1ff'); S.cpOnMat.disableLighting = true;
  S.flagTex = canvasTex('flagTex', 256, 128, scene, (c, w, h) => {
    c.fillStyle = '#07090f'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#29e1ff'; c.fillRect(0, h - 10, w, 10);
    c.font = 'italic 700 64px "Chakra Petch", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f2f5f8'; c.fillText('SPLIT', w / 2, h / 2 - 2);
  });
  S.finTex = canvasTex('finTex', 512, 128, scene, (c, w, h) => {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 32; x++) { c.fillStyle = (x + y) % 2 ? '#07090f' : '#e8eef4'; c.fillRect(x * 16, y * 12, 16, 12); c.fillStyle = (x + y) % 2 ? '#e8eef4' : '#07090f'; c.fillRect(x * 16, h - 24 + y * 12, 16, 12); }
    c.fillStyle = '#0d1119'; c.fillRect(0, 24, w, h - 48);
    c.fillStyle = '#ff2e4c'; c.fillRect(0, 24, 22, h - 48); c.fillRect(w - 22, 24, 22, h - 48);
    c.font = 'italic 700 64px "Chakra Petch", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.shadowColor = '#29e1ff'; c.shadowBlur = 12; c.fillStyle = '#f2f5f8'; c.fillText('FINISH', w / 2, h / 2 + 2);
  });
  S.finMat = new StandardMaterial('finMat', scene); S.finMat.diffuseTexture = S.finTex; S.finMat.emissiveTexture = S.finTex; S.finMat.disableLighting = true; S.finMat.backFaceCulling = false;
  S.archMat = new StandardMaterial('archMat', scene); S.archMat.diffuseColor = hex('#c9d3de'); S.archMat.emissiveColor = hex('#1c2230'); S.archMat.specularColor = new Color3(1, 1, 1); S.archMat.specularPower = 96;
  // pylons + lights
  S.pylonMat = new StandardMaterial('pylonMat', scene); S.pylonMat.diffuseColor = hex('#232833'); S.pylonMat.specularColor = new Color3(0.4, 0.42, 0.48); S.pylonMat.emissiveColor = new Color3(0.015, 0.018, 0.025);
  S.glowMat = new StandardMaterial('glowMat', scene); S.glowMat.disableLighting = true; S.glowMat.emissiveColor = hex('#29e1ff');
  S.glowMat2 = new StandardMaterial('glowMat2', scene); S.glowMat2.disableLighting = true; S.glowMat2.emissiveColor = hex('#ff2e4c');
  S.pylon = MeshBuilder.CreateCylinder('pylonProto', { diameterTop: 1.0, diameterBottom: 1.4, height: 1, tessellation: 10 }, scene);
  S.pylon.material = S.pylonMat; S.pylon.setEnabled(false);
  S.pylonRing = MeshBuilder.CreateTorus('pylonRingProto', { diameter: 1.3, thickness: 0.12, tessellation: 20 }, scene);
  S.pylonRing.material = S.glowMat; S.pylonRing.setEnabled(false);
  // city: tower facades (lit windows) + holo sign atlas + roof beacons
  S.facade = canvasTex('facadeTex', 256, 512, scene, (c, w, h) => {
    c.fillStyle = '#0b0e15'; c.fillRect(0, 0, w, h);
    const cols = 8, rows = 16, cw = w / cols, rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const dark = hash(r * 7.7) < 0.18;
      c.fillStyle = 'rgba(255,255,255,0.035)'; c.fillRect(0, r * rh, w, 2);
      for (let k = 0; k < cols; k++) {
        if (dark) continue;
        const v = hash(r * 13.1 + k * 3.7);
        if (v < 0.6 - (hash(r * 1.9) < 0.3 ? 0.3 : 0)) continue;
        const t = hash(r * 3.3 + k * 11.9);
        c.fillStyle = t < 0.62 ? `rgba(255,${190 + t * 40 | 0},${120 + t * 60 | 0},${0.45 + v * 0.45})` : t < 0.85 ? `rgba(205,232,255,${0.35 + v * 0.4})` : `rgba(41,225,255,${0.4 + v * 0.4})`;
        c.fillRect(k * cw + 7, r * rh + 11, cw - 14, rh - 18);
      }
    }
    c.fillStyle = '#05070b'; c.fillRect(0, 0, 6, 6); // roof texel
  });
  S.facadeMat = new StandardMaterial('facadeMat', scene);
  S.facadeMat.disableLighting = true; S.facadeMat.emissiveTexture = S.facade; S.facadeMat.diffuseColor = Color3.Black();
  S.signs = canvasTex('signTex', 512, 512, scene, (c) => {
    const words = [['VOLTA', '#29e1ff'], ['NOODLE 24', '#ff2e4c'], ['MAGLEV TEST', '#ffaa33'], ['HOTEL ORBIT', '#c9d3de'], ['RAIN CITY', '#29e1ff'], ['KIRA MOTORS', '#ff2e4c'], ['SECTOR 7', '#ffaa33'], ['NIGHT TRIALS', '#29e1ff']];
    words.forEach(([t, col], i) => {
      const x = (i % 2) * 256, y = Math.floor(i / 2) * 128;
      c.fillStyle = '#06080d'; c.fillRect(x, y, 256, 128);
      c.strokeStyle = col; c.lineWidth = 4; c.globalAlpha = 0.8; c.strokeRect(x + 8, y + 8, 240, 112); c.globalAlpha = 1;
      c.font = `italic 700 ${t.length > 9 ? 34 : 46}px "Chakra Petch", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.shadowColor = col; c.shadowBlur = 16; c.fillStyle = col; c.fillText(t, x + 128, y + 62);
      c.shadowBlur = 0; c.fillStyle = col; c.globalAlpha = 0.6; c.fillRect(x + 40, y + 96, 176, 4); c.globalAlpha = 1;
    });
  }, { mips: true });
  S.signMat = new StandardMaterial('signMat', scene); S.signMat.disableLighting = true; S.signMat.emissiveTexture = S.signs; S.signMat.diffuseColor = Color3.Black(); S.signMat.backFaceCulling = false;
  S.beaconMat = new StandardMaterial('beaconMat', scene); S.beaconMat.disableLighting = true; S.beaconMat.emissiveColor = hex('#ff2e4c');
  // sky + city floor + reflection probe
  S.sky = MeshBuilder.CreateSphere('sky', { diameter: 1800, segments: 24, sideOrientation: Mesh.BACKSIDE }, scene);
  S.skyMat = skyMaterial(scene); S.sky.material = S.skyMat; S.sky.infiniteDistance = true; S.sky.isPickable = false;
  S.city = MeshBuilder.CreateGround('cityFloor', { width: 1800, height: 1800, subdivisions: 1 }, scene);
  S.cityMat = cityMaterial(scene); S.city.material = S.cityMat; S.city.isPickable = false;
  S.probe = new ReflectionProbe('skyProbe', 128, scene);
  S.probe.renderList.push(S.sky);
  S.probe.refreshRate = 45;
  for (const m of [...Object.values(S.topMat), S.gemMat, S.hazMat, S.capMat, S.archMat, S.blockMat, S.body, S.pylonMat]) {
    m.reflectionTexture = S.probe.cubeTexture;
    m.reflectionFresnelParameters = new FresnelParameters({ leftColor: new Color3(0.75, 0.78, 0.85), rightColor: new Color3(0.04, 0.045, 0.06), power: 2.0, bias: 0.04 });
  }
  // rain streaks around the camera
  const rain = new ParticleSystem('rain', 1400, scene);
  rain.particleTexture = S.ptex.streak; rain.emitter = new Vector3(0, -999, 0);
  rain.minEmitBox = new Vector3(-14, 0, -6); rain.maxEmitBox = new Vector3(14, 12, 22);
  rain.color1 = new Color4(0.75, 0.85, 1, 0.32); rain.color2 = new Color4(0.6, 0.75, 0.95, 0.22); rain.colorDead = new Color4(0.6, 0.75, 0.95, 0);
  rain.minSize = 0.035; rain.maxSize = 0.06; rain.minScaleY = 9; rain.maxScaleY = 15;
  rain.minLifeTime = 0.55; rain.maxLifeTime = 0.8;
  rain.direction1 = new Vector3(-0.08, -1, 0.05); rain.direction2 = new Vector3(0.05, -1, 0.1);
  rain.minEmitPower = 20; rain.maxEmitPower = 26; rain.gravity = new Vector3(0, -6, 0);
  rain.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED; rain.blendMode = ParticleSystem.BLENDMODE_ADD;
  rain.emitRate = 0; rain.isLocal = false;
  rain.start();
  S.rain = rain;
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
    this.glowInst = [];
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
    applyMood(S.skyMat, S.cityMat, M);
    const minY = Math.min(...this.level.pieces.map((p) => p.c.y));
    S.city.position.y = minY - 46;
    S.probe.cubeTexture.resetRefreshCounter();
    this.scene.fogMode = 2; // exp
    this.scene.fogColor = hex(M.fog); this.scene.fogDensity = 0.0062;
    this.scene.clearColor = Color4.FromHexString(M.top + 'ff');
    this.edgeCols = { a: hex(M.edge), b: hex(M.edge2) };
  }

  _sc(style) {
    const B = this.S.bodyCol[style] || this.S.bodyCol.track;
    const e = this.edgeCols;
    const amber = hex('#ffaa33');
    const fixed = style === 'rampUp' || style === 'mover' ? amber : style === 'ice' ? hex('#bff3ff') : style === 'crumble' ? hex('#ff2e4c') : null;
    return { side: hex(B.side), keel: hex(B.keel), lip: hex(B.lip), edge: fixed || e.a, edge2: fixed || e.b };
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
        slab(piece, { top: (groups.bridge ||= new Buf()), body, edge }, { ...this._sc('bridge'), edge: this.edgeCols.a, edge2: this.edgeCols.a }, true, { keel: 0, tile: 4 });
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
        const blk = chamferBox('blk' + p.id, this.scene, p.hx * 2, p.hy * 2, p.hz * 2, 0.16, hex('#4a5262'), hex('#1c2230'));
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
    const S = this.S, L = this.level;
    const path = L.path;
    const minY = Math.min(...L.pieces.map((p) => p.c.y));
    this.floorY = minY - 46;
    // mag-lev pylons from the track down to the city floor every ~13 m
    let last = -99;
    for (let i = 0; i < path.length; i++) {
      const q = path[i];
      if (q.air || q.mover != null || i - last < 13) continue;
      const pc = L.pieces.find((p) => !p.motion && !p.crumble && p.kind === 'track' && Math.hypot(p.c.x - q.x, p.c.z - q.z) < p.hz + 0.2);
      if (!pc) continue;
      last = i;
      const top = q.y - pc.hy * 2 - 0.5, len = top - this.floorY;
      const col = S.pylon.createInstance('pylon' + i);
      col.position.set(q.x, this.floorY + len / 2, q.z); col.scaling.set(1, len, 1); this._own(col); col.freezeWorldMatrix();
      const ring = S.pylonRing.createInstance('pylonRing' + i);
      ring.position.set(q.x, top - 1.2, q.z); this._own(ring); ring.freezeWorldMatrix();
      this.glowInst.push(ring);
    }
    this._city();
  }

  // towers with lit facades around the course, holo signs, roof light bands and beacons
  _city() {
    const S = this.S, L = this.level, M = this.M;
    const P = L.path.filter((q, i) => i % 3 === 0);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of P) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
    this.center = new Vector3((x0 + x1) / 2, this.floorY, (z0 + z1) / 2);
    const near = (x, z) => { let bd = 1e9, bq = P[0]; for (const q of P) { const d = (q.x - x) ** 2 + (q.z - z) ** 2; if (d < bd) { bd = d; bq = q; } } return { d: Math.sqrt(bd), q: bq }; };
    const fac = new Buf(), sign = new Buf(), band = new Buf(), bea = new Buf();
    const W = [1, 1, 1, 1];
    const ext = 170, step = 26;
    const bandCols = [hex(M.edge).scale(0.85), hex(M.edge2).scale(0.85), hex('#ffaa33').scale(0.8)];
    let n = 0, seed = L.num * 101;
    for (let gx = x0 - ext; gx <= x1 + ext; gx += step) {
      for (let gz = z0 - ext; gz <= z1 + ext; gz += step) {
        const k = seed++;
        const x = gx + (hash(k * 1.31) - 0.5) * 14, z = gz + (hash(k * 2.17) - 0.5) * 14;
        const { d, q } = near(x, z);
        if (d > 200 || hash(k * 0.77) < 0.12) continue;
        const hx = 4 + hash(k * 3.3) * 6, hz = 4 + hash(k * 4.1) * 6;
        const clear = d - Math.max(hx, hz) * 1.42;
        if (clear < 9) continue;
        let top;
        if (clear < 30) top = q.y - 5 - hash(k * 5.5) * 22; // close towers stay under the track
        else top = q.y + (hash(k * 6.1) - 0.32) * (clear < 60 ? 50 : 95);
        top = Math.max(top, this.floorY + 8);
        const bot = this.floorY - 1;
        const yaw = hash(k * 7.3) < 0.5 ? q.h : q.h + Math.PI / 4 * (hash(k * 8.9) - 0.5);
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const R = (lx, lz, y) => [x + lx * cs + lz * sn, y, z - lx * sn + lz * cs];
        const corners = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]];
        const uo = hash(k * 9.7) * 4, vo = hash(k * 10.3) * 4;
        const tint = 0.55 + hash(k * 11.1) * 0.5; const TC = [tint, tint, tint * 1.02, 1];
        let perim = 0;
        for (let e = 0; e < 4; e++) {
          const a = corners[e], b = corners[(e + 1) % 4];
          const wlen = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const nx = (a[1] - b[1]), nz = (b[0] - a[0]); // outward (local)
          const nr = [nx * cs + nz * sn, 0, -nx * sn + nz * cs];
          const u0 = uo + perim / 16, u1 = u0 + wlen / 16, v0 = vo + bot / 32, v1 = vo + top / 32;
          fac.quad(R(a[0], a[1], bot), R(b[0], b[1], bot), R(b[0], b[1], top), R(a[0], a[1], top), nr, [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], [TC, TC, TC, TC]);
          perim += wlen;
        }
        const RT = [0.005, 0.995];
        fac.quad(R(-hx, -hz, top), R(hx, -hz, top), R(hx, hz, top), R(-hx, hz, top), [0, 1, 0], [RT, RT, RT, RT], [W, W, W, W]);
        // roof light band
        if (hash(k * 12.7) < 0.38) {
          const bc = bandCols[Math.floor(hash(k * 13.9) * 3)]; const C = [bc.r, bc.g, bc.b, 1];
          const o = 1.03;
          for (let e = 0; e < 4; e++) {
            const a = corners[e], b = corners[(e + 1) % 4];
            band.quad(R(a[0] * o, a[1] * o, top - 0.9), R(b[0] * o, b[1] * o, top - 0.9), R(b[0] * o, b[1] * o, top - 0.4), R(a[0] * o, a[1] * o, top - 0.4), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [C, C, C, C]);
          }
        }
        // red aircraft beacon on tall towers
        if (top > q.y + 22) {
          const s = 0.45, cx = x, cz = z, cy = top + s;
          const BP = (dx, dy, dz) => [cx + dx, cy + dy, cz + dz];
          bea.quad(BP(-s, -s, -s), BP(s, -s, -s), BP(s, s, -s), BP(-s, s, -s), [0, 0, -1], [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
          bea.quad(BP(-s, -s, s), BP(s, -s, s), BP(s, s, s), BP(-s, s, s), [0, 0, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
          bea.quad(BP(-s, -s, -s), BP(-s, -s, s), BP(-s, s, s), BP(-s, s, -s), [-1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
          bea.quad(BP(s, -s, -s), BP(s, -s, s), BP(s, s, s), BP(s, s, -s), [1, 0, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
          bea.quad(BP(-s, s, -s), BP(s, s, -s), BP(s, s, s), BP(-s, s, s), [0, 1, 0], [[0, 0], [1, 0], [1, 1], [0, 1]], [W, W, W, W]);
        }
        // holo sign on the face that looks at the track
        if (top > q.y + 9 && d < 130 && hash(k * 14.3) < 0.5) {
          const dx = q.x - x, dz = q.z - z;
          const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; // direction in tower space
          let fa, fb, nrm;
          if (Math.abs(lx) > Math.abs(lz)) { const s = Math.sign(lx); fa = [s * hx, -s * hz]; fb = [s * hx, s * hz]; nrm = [s, 0]; } else { const s = Math.sign(lz); fa = [s * hx, s * hz]; fb = [-s * hx, s * hz]; nrm = [0, s]; }
          const fw = Math.hypot(fb[0] - fa[0], fb[1] - fa[1]);
          const sw = Math.min(fw * 0.8, 10), sh = sw * 0.5;
          const cy = Math.min(top - sh / 2 - 1.5, q.y + 4 + hash(k * 15.1) * 12);
          const mx = (fa[0] + fb[0]) / 2 + nrm[0] * 0.35, mz = (fa[1] + fb[1]) / 2 + nrm[1] * 0.35;
          const ux = (fb[0] - fa[0]) / fw, uz = (fb[1] - fa[1]) / fw;
          const cell = Math.floor(hash(k * 16.7) * 8), cu = (cell % 2) * 0.5, cv = 1 - (Math.floor(cell / 2) + 1) * 0.25;
          const p0 = R(mx - ux * sw / 2, mz - uz * sw / 2, cy - sh / 2), p1 = R(mx + ux * sw / 2, mz + uz * sw / 2, cy - sh / 2);
          const p2 = R(mx + ux * sw / 2, mz + uz * sw / 2, cy + sh / 2), p3 = R(mx - ux * sw / 2, mz - uz * sw / 2, cy + sh / 2);
          const nr = [nrm[0] * cs + nrm[1] * sn, 0, -nrm[0] * sn + nrm[1] * cs];
          sign.quad(p0, p1, p2, p3, nr, [[cu, cv], [cu + 0.5, cv], [cu + 0.5, cv + 0.25], [cu, cv + 0.25]], [W, W, W, W]);
        }
        n++;
        if (n > 240) break;
      }
    }
    this.towers = this._own(fac.mesh('towers', this.scene)); this.towers.material = S.facadeMat; this.towers.freezeWorldMatrix();
    this.signMesh = this._own(sign.mesh('signs', this.scene)); this.signMesh.material = S.signMat; this.signMesh.freezeWorldMatrix();
    this.bandMesh = this._own(band.mesh('roofBands', this.scene)); this.bandMesh.material = S.edge; this.bandMesh.freezeWorldMatrix();
    this.beacons = this._own(bea.mesh('beacons', this.scene)); this.beacons.material = S.beaconMat; this.beacons.freezeWorldMatrix();
    for (const m of [this.bandMesh, this.beacons]) if (m.getTotalVertices()) this.glowMeshes.push(m); // signs stay crisp (no glow smear)
    if (this.towers.getTotalVertices()) S.probe.renderList.push(this.towers);
    this.S.probe.cubeTexture.resetRefreshCounter();
  }

  setQuality(q) {
    this.quality = q;
    const hi = q === 'high', low = q === 'low';
    this.S.cityMat.setFloat('quality', low ? 0 : 1);
    this.S.rain.emitRate = 0;
    this.rainRate = hi ? 900 : low ? 0 : 520;
    if (!low && !this.scene._brGlow) {
      const gl = new GlowLayer('glow', this.scene, { mainTextureRatio: hi ? 0.5 : 0.35, blurKernelSize: hi ? 48 : 32 });
      gl.intensity = 0.8;
      this.scene._brGlow = gl;
    }
    if (low && this.scene._brGlow) { this.scene._brGlow.dispose(); this.scene._brGlow = null; }
    const gl = this.scene._brGlow;
    if (gl) {
      for (const m of this.glowMeshes) gl.addIncludedOnlyMesh(m);
      for (const m of this.glowInst) gl.addIncludedOnlyMesh(m.sourceMesh || m);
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

  update(dt, course, camPos, camFwd) {
    this.t += dt;
    const t = this.t, S = this.S;
    S.skyMat.setFloat('time', t);
    S.cityMat.setFloat('time', t);
    S.cityMat.setVector3('camPos', camPos);
    S.city.position.x = camPos.x; S.city.position.z = camPos.z;
    S.boostTex.vOffset = -(t * 1.6) % 1;
    // rain follows the camera
    if (this.rainRate) {
      const f = camFwd || { x: 0, z: 1 };
      S.rain.emitter = new Vector3(camPos.x + f.x * 6, camPos.y + 2, camPos.z + f.z * 6);
      S.rain.emitRate = this.rainRate;
    } else S.rain.emitRate = 0;
    // roof beacons blink
    const on = (t % 1.6) < 0.5;
    S.beaconMat.emissiveColor.set(on ? 1 : 0.18, on ? 0.18 : 0.03, on ? 0.3 : 0.05);
    // shards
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
      if (c.on && c.pop < 1) { c.pop = Math.min(1, c.pop + dt * 2.5); c.node.scaling.setAll(1 + Math.sin(c.pop * Math.PI) * 0.12); }
    }
  }

  dispose() {
    const pl = this.S.probe.renderList;
    if (this.towers) { const i = pl.indexOf(this.towers); if (i >= 0) pl.splice(i, 1); }
    for (const m of this.meshes) { try { m.dispose(); } catch (e) { /* */ } }
    this.root.dispose();
  }
}

function v3(o) { return new Vector3(o.x, o.y, o.z); }
