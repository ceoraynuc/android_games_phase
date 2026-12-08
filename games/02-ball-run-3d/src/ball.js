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
    case 'chrome': {
      // mirror steel: soft horizon gradient (the probe does the real reflection) + cyan timing band
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4f7fa'); g.addColorStop(0.46, s.base); g.addColorStop(0.54, s.c3); g.addColorStop(1, '#aab4c0');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = s.c2; c.fillRect(0, h * 0.485, w, h * 0.03);
      c.fillStyle = '#07090f'; c.fillRect(0, h * 0.47, w, h * 0.012); c.fillRect(0, h * 0.518, w, h * 0.012);
      break;
    }
    case 'carbon': {
      const k = Math.max(4, Math.round(h / 24));
      for (let y = 0; y < h; y += k) for (let x = 0; x < w; x += k) {
        const odd = ((x + y) / k) % 2;
        const g = c.createLinearGradient(x, y, odd ? x + k : x, odd ? y : y + k);
        g.addColorStop(0, s.base); g.addColorStop(0.5, s.c2); g.addColorStop(1, s.base);
        c.fillStyle = g; c.fillRect(x, y, k, k);
      }
      c.fillStyle = s.c3; c.fillRect(0, h * 0.49, w, h * 0.02);
      break;
    }
    case 'livery': {
      c.fillStyle = s.c3; c.fillRect(0, h * 0.62, w, h * 0.38);
      c.fillStyle = s.c2; c.fillRect(0, h * 0.585, w, h * 0.035);
      for (const x of [w * 0.25, w * 0.75]) {
        c.fillStyle = s.c2; c.fillRect(x - h * 0.15, h * 0.3, h * 0.3, h * 0.22);
        c.fillStyle = s.c3; c.font = `700 ${Math.round(h * 0.2)}px "Barlow Condensed", sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('07', x, h * 0.415);
      }
      break;
    }
    case 'pinstripe': {
      c.strokeStyle = s.c2; c.lineWidth = Math.max(1.5, h * 0.008);
      for (const y0 of [0.3, 0.42, 0.58, 0.7]) { c.globalAlpha = y0 === 0.42 || y0 === 0.58 ? 1 : 0.45; c.beginPath(); c.moveTo(0, h * y0); c.lineTo(w, h * y0); c.stroke(); }
      c.globalAlpha = 1;
      break;
    }
    case 'hex': {
      const r = h * 0.07;
      c.strokeStyle = s.c2; c.lineWidth = Math.max(1.5, h * 0.012);
      for (let y = 0; y < h + r; y += r * 1.5) for (let x = 0; x < w + r; x += r * 1.73) {
        const ox = (Math.round(y / (r * 1.5)) % 2) * r * 0.87;
        c.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + (i / 6) * Math.PI * 2; c.lineTo(x + ox + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); } c.closePath(); c.stroke();
      }
      break;
    }
    case 'brushed': {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, s.c3); g.addColorStop(0.5, s.base); g.addColorStop(0.75, s.c2); g.addColorStop(1, s.base);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(255,255,255,${0.04 + ((i * 0.37) % 0.08)})`; c.fillRect(0, ((i * 0.618) % 1) * h, w, 1); }
      break;
    }
    case 'holo': {
      for (let x = 0; x < w; x += 2) { const t = x / w; c.fillStyle = `hsl(${(185 + Math.sin(t * Math.PI * 4) * 40 + t * 160) % 360},70%,${30 + Math.sin(t * 9) * 8}%)`; c.fillRect(x, 0, 2, h); }
      c.strokeStyle = s.c2; c.lineWidth = Math.max(1, h * 0.006); c.globalAlpha = 0.85;
      for (let x = 0; x <= w; x += w / 16) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
      for (let y = h / 8; y < h; y += h / 8) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      c.globalAlpha = 1;
      break;
    }
    case 'gold': {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, s.c2); g.addColorStop(0.5, s.base); g.addColorStop(1, s.c3);
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      c.fillStyle = '#07090f'; c.fillRect(0, h * 0.488, w, h * 0.024);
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
    m.environmentIntensity = 2.2;
    m.directIntensity = 1.3;
    this.mat = m;
    this.mesh.material = m;
    if (shadowGen) shadowGen.addShadowCaster(this.mesh);
    // blob shadow (used when real shadows are off, and as contact darkening)
    this.blob = MeshBuilder.CreateDisc('ballBlob', { radius: 0.62, tessellation: 24 }, scene);
    const bm = new StandardMaterial('blobMat', scene);
    bm.diffuseTexture = dotTex; bm.useAlphaFromDiffuseTexture = true; bm.diffuseColor = Color3.Black(); bm.specularColor = Color3.Black();
    bm.emissiveColor = new Color3(0.0, 0.0, 0.02); bm.alpha = 0.55; bm.disableDepthWrite = true; bm.zOffset = -3;
    this.blob.material = bm; this.blob.rotation.x = Math.PI / 2; this.blob.isPickable = false;
    // trail
    this.trail = new TrailMesh('ballTrail', this.node, scene, 0.42, 18, true);
    const tm = new StandardMaterial('trailMat', scene);
    tm.disableLighting = true; tm.emissiveColor = new Color3(0.16, 0.88, 1); tm.alpha = 0.35; tm.backFaceCulling = false; tm.disableDepthWrite = true;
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
