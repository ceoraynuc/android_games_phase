// The player's ball: glossy PBR sphere with a code-drawn skin, rolling rotation from its velocity,
// squash & stretch, a speed trail, a soft blob shadow (Low) and a skin preview for the shop.
import {
  MeshBuilder, PBRMaterial, StandardMaterial, Color3, Vector3, Quaternion, DynamicTexture, TransformNode, TrailMesh, Texture,
} from '@babylonjs/core';
import { SKINS } from './skins.js';

const hex = (h) => Color3.FromHexString(h);

export function drawSkin(c, w, h, s) {
  c.fillStyle = s.base; c.fillRect(0, 0, w, h);
  const lat = (y) => (0.5 - y / h) * Math.PI; // +pi/2 top
  const dot = (x, y, r, col) => {
    const sx = 1 / Math.max(0.25, Math.cos(lat(y)));
    c.fillStyle = col; c.beginPath(); c.ellipse(x, y, r * sx, r, 0, 0, 7); c.fill();
    if (x - r * sx < 0) { c.beginPath(); c.ellipse(x + w, y, r * sx, r, 0, 0, 7); c.fill(); }
    if (x + r * sx > w) { c.beginPath(); c.ellipse(x - w, y, r * sx, r, 0, 0, 7); c.fill(); }
  };
  switch (s.pat) {
    case 'stripes': {
      // racing ball: navy band with a lime centre stripe, white pinstripes and a star badge
      c.fillStyle = s.c3; c.fillRect(0, h * 0.37, w, h * 0.26);
      c.fillStyle = '#b6ff3b'; c.fillRect(0, h * 0.475, w, h * 0.05);
      c.fillStyle = s.c2; c.fillRect(0, h * 0.345, w, h * 0.025); c.fillRect(0, h * 0.63, w, h * 0.025);
      for (const x of [w * 0.25, w * 0.75]) {
        dot(x, h * 0.5, h * 0.115, s.c2);
        c.fillStyle = '#ffb23f'; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 ? h * 0.036 : h * 0.088; c.lineTo(x + Math.cos(a) * r * 1.15, h * 0.5 + Math.sin(a) * r); }
        c.fill();
      }
      break;
    }
    case 'dots': {
      for (let j = 0; j < 6; j++) for (let i = 0; i < 8; i++) dot(((i + (j % 2) * 0.5) / 8) * w, ((j + 0.5) / 6) * h, h * 0.055, j % 2 ? s.c2 : s.c3);
      break;
    }
    case 'zig': {
      c.strokeStyle = s.c2; c.lineWidth = h * 0.07; c.lineJoin = 'round';
      for (const y0 of [0.3, 0.5, 0.7]) { c.beginPath(); for (let i = 0; i <= 16; i++) c.lineTo((i / 16) * w, h * y0 + (i % 2 ? -1 : 1) * h * 0.05); c.stroke(); }
      c.fillStyle = s.c3; c.fillRect(0, 0, w, h * 0.08); c.fillRect(0, h * 0.92, w, h * 0.08);
      break;
    }
    case 'eight': {
      c.fillStyle = s.c2; c.fillRect(0, h * 0.42, w, h * 0.16);
      for (const x of [w * 0.25, w * 0.75]) {
        dot(x, h * 0.5, h * 0.15, s.c2);
        c.fillStyle = s.c3; c.font = `900 ${Math.round(h * 0.2)}px "Fredoka", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('8', x, h * 0.51);
      }
      break;
    }
    case 'melon': {
      c.strokeStyle = s.c2; c.lineWidth = w * 0.025;
      for (let i = 0; i < 10; i++) { c.beginPath(); for (let y = 0; y <= h; y += 8) c.lineTo((i / 10) * w + Math.sin(y * 0.09 + i) * w * 0.012, y); c.stroke(); }
      c.fillStyle = s.c3; c.globalAlpha = 0.25; for (let i = 0; i < 40; i++) dot(((i * 37) % 100) / 100 * w, ((i * 53) % 100) / 100 * h, 3, s.c3); c.globalAlpha = 1;
      break;
    }
    case 'chrome': {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffffff'); g.addColorStop(0.48, '#c8d2ee'); g.addColorStop(0.52, '#7a86a8'); g.addColorStop(1, '#dfe6ff');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#22e4ff'; c.fillRect(0, h * 0.49, w, h * 0.02);
      break;
    }
    case 'galaxy': {
      for (let i = 0; i < 14; i++) { const x = ((i * 0.37) % 1) * w, y = (0.2 + ((i * 0.61) % 0.6)) * h, r = h * (0.08 + ((i * 0.13) % 0.12)); const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, i % 2 ? 'rgba(255,61,168,0.7)' : 'rgba(34,228,255,0.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, w, h); }
      for (let i = 0; i < 160; i++) { c.fillStyle = 'rgba(255,255,255,' + (0.4 + ((i * 0.31) % 0.6)) + ')'; const x = ((i * 0.618) % 1) * w, y = ((i * 0.414) % 1) * h; c.fillRect(x, y, i % 9 ? 1.5 : 3, i % 9 ? 1.5 : 3); }
      break;
    }
    case 'gold': {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, s.c2); g.addColorStop(0.5, s.base); g.addColorStop(1, s.c3);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (const x of [w * 0.25, w * 0.75]) {
        c.fillStyle = s.c3; c.beginPath();
        for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 ? h * 0.05 : h * 0.12; c.lineTo(x + Math.cos(a) * r * 1.1, h * 0.5 + Math.sin(a) * r); }
        c.fill();
      }
      break;
    }
    default: break;
  }
  // soft specular-friendly shading: slightly darker towards the poles
  const sh = c.createLinearGradient(0, 0, 0, h);
  sh.addColorStop(0, 'rgba(0,0,0,0.12)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.18)');
  c.fillStyle = sh; c.fillRect(0, 0, w, h);
}

export class BallView {
  constructor(scene, shadowGen, probe, dotTex) {
    this.scene = scene;
    this.node = new TransformNode('ballNode', scene);
    this.squashN = new TransformNode('ballSquash', scene); this.squashN.parent = this.node;
    this.mesh = MeshBuilder.CreateSphere('ball', { diameter: 1, segments: 40 }, scene);
    this.mesh.parent = this.squashN;
    this.mesh.rotationQuaternion = Quaternion.Identity();
    this.probe = probe;
    this.tex = new DynamicTexture('skinTex', { width: 512, height: 256 }, scene, true);
    this.tex.wrapU = Texture.WRAP_ADDRESSMODE;
    const m = new PBRMaterial('ballMat', scene);
    m.albedoTexture = this.tex;
    m.reflectionTexture = probe.cubeTexture;
    m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.9; m.clearCoat.roughness = 0.04;
    m.environmentIntensity = 1.1;
    m.directIntensity = 1.3;
    this.mat = m;
    this.mesh.material = m;
    if (shadowGen) shadowGen.addShadowCaster(this.mesh);
    // blob shadow (used when real shadows are off, and as contact darkening)
    this.blob = MeshBuilder.CreateDisc('ballBlob', { radius: 0.62, tessellation: 24 }, scene);
    const bm = new StandardMaterial('blobMat', scene);
    bm.diffuseTexture = dotTex; bm.useAlphaFromDiffuseTexture = true; bm.diffuseColor = Color3.Black(); bm.specularColor = Color3.Black();
    bm.emissiveColor = new Color3(0.04, 0.02, 0.1); bm.alpha = 0.55; bm.disableDepthWrite = true; bm.zOffset = -3;
    this.blob.material = bm; this.blob.rotation.x = Math.PI / 2; this.blob.isPickable = false;
    // trail
    this.trail = new TrailMesh('ballTrail', this.node, scene, 0.42, 18, true);
    const tm = new StandardMaterial('trailMat', scene);
    tm.disableLighting = true; tm.emissiveColor = new Color3(0.13, 0.9, 1); tm.alpha = 0.35; tm.backFaceCulling = false; tm.disableDepthWrite = true;
    this.trail.material = tm; this.trailMat = tm; this.trail.isPickable = false;
    this.squash = 0; this.squashV = 0;
    this.skin = null;
  }

  setSkin(id) {
    const s = SKINS.find((k) => k.id === id) || SKINS[0];
    this.skin = s;
    const c = this.tex.getContext();
    drawSkin(c, 512, 256, s);
    this.tex.update();
    const m = this.mat;
    m.metallic = s.metal; m.roughness = s.rough;
    m.albedoColor = Color3.White();
    m.emissiveColor = s.glow ? hex(s.c3).scale(s.glow) : Color3.Black();
    m.emissiveTexture = s.glow ? this.tex : null;
    this.trailMat.emissiveColor = hex(s.trail);
  }

  place(p) { this.node.position.set(p.x, p.y, p.z); this.trail.reset?.(); }

  // v: velocity, n: ground normal or null, dt
  roll(v, dt, grounded) {
    const sp = Math.hypot(v.x, v.z);
    if (sp > 0.02) {
      // axis = up x velocity (left-handed world), angle = distance / radius
      const ax = new Vector3(v.z, 0, -v.x).normalize();
      const q = Quaternion.RotationAxis(ax, (sp * dt) / 0.5);
      this.mesh.rotationQuaternion = q.multiply(this.mesh.rotationQuaternion);
    }
    // squash spring
    const k = 120, d = 12;
    this.squashV += (-this.squash * k - this.squashV * d) * dt;
    this.squash += this.squashV * dt;
    const s = Math.max(-0.35, Math.min(0.35, this.squash));
    const stretch = grounded ? 0 : Math.min(0.12, Math.abs(v.y) * 0.008);
    this.squashN.scaling.set(1 + s * 0.6 - stretch * 0.5, 1 - s + stretch, 1 + s * 0.6 - stretch * 0.5);
    this.squashN.position.y = -s * 0.5 * 0.5;
  }

  impact(k) { this.squashV += 6 + k * 14; }

  setTrail(alpha) { this.trailMat.alpha = alpha; }

  setBlob(y, visible, dist) {
    this.blob.setEnabled(visible);
    if (!visible) return;
    this.blob.position.set(this.node.position.x, y + 0.03, this.node.position.z);
    const k = Math.max(0.35, 1 - dist * 0.12);
    this.blob.scaling.setAll(1.15 - k * 0.3);
    this.blob.material.alpha = 0.5 * k;
  }

  setVisible(v) { this.node.setEnabled(v); this.blob.setEnabled(v); this.trail.setEnabled(v); }
}
