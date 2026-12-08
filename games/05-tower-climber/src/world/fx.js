// Particle effects in the Keep's language: stone dust puffs, crown sparkles, gold-leaf and cloth
// confetti for pennants and the summit, and sandstone grit when a slab gives way.
import { ParticleSystem, Vector3, Color4, DynamicTexture, Texture } from '@babylonjs/core';
import { sparkle, dust } from './textures.js';

function leafTex(scene) {
  const t = new DynamicTexture('leaf', { width: 32, height: 32 }, scene, false);
  const c = t.getContext(); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(16, 2); c.lineTo(30, 16); c.lineTo(16, 30); c.lineTo(2, 16); c.fill(); t.update(); t.hasAlpha = true; t.wrapU = t.wrapV = Texture.CLAMP_ADDRESSMODE;
  return t;
}

export class Fx {
  constructor(scene, quality) {
    this.scene = scene; this.low = quality === 'low';
    this.dustTex = dust(scene); this.sparkTex = sparkle(scene); this.leaf = leafTex(scene);
    this.dust = this._sys('dust', 60, this.dustTex, { size: [0.25, 0.6], life: [0.35, 0.7], power: [0.8, 2.2], col1: new Color4(0.93, 0.9, 0.84, 0.55), col2: new Color4(0.85, 0.82, 0.78, 0.4), grav: -1.2, blend: ParticleSystem.BLENDMODE_STANDARD });
    this.spark = this._sys('spark', 60, this.sparkTex, { size: [0.15, 0.45], life: [0.3, 0.6], power: [1.5, 4], col1: new Color4(1, 0.92, 0.6, 1), col2: new Color4(1, 0.8, 0.35, 1), grav: -2, blend: ParticleSystem.BLENDMODE_ADD });
    this.gold = this._sys('goldLeaf', this.low ? 80 : 220, this.leaf, { size: [0.12, 0.26], life: [1.2, 2.4], power: [3, 7], col1: new Color4(0.95, 0.75, 0.3, 1), col2: new Color4(0.72, 0.19, 0.18, 1), grav: -5, blend: ParticleSystem.BLENDMODE_STANDARD, spin: true });
    this.grit = this._sys('grit', 50, this.dustTex, { size: [0.1, 0.3], life: [0.5, 1.0], power: [0.5, 2], col1: new Color4(0.8, 0.66, 0.46, 0.9), col2: new Color4(0.65, 0.5, 0.33, 0.7), grav: -9, blend: ParticleSystem.BLENDMODE_STANDARD });
  }

  _sys(name, cap, tex, o) {
    const ps = new ParticleSystem(name, cap, this.scene);
    ps.particleTexture = tex;
    ps.minSize = o.size[0]; ps.maxSize = o.size[1];
    ps.minLifeTime = o.life[0]; ps.maxLifeTime = o.life[1];
    ps.minEmitPower = o.power[0]; ps.maxEmitPower = o.power[1];
    ps.color1 = o.col1; ps.color2 = o.col2; ps.colorDead = new Color4(o.col2.r, o.col2.g, o.col2.b, 0);
    ps.gravity = new Vector3(0, o.grav, 0);
    ps.blendMode = o.blend;
    ps.emitRate = 0; ps.manualEmitCount = 0;
    ps.direction1 = new Vector3(-1, 0.6, -1); ps.direction2 = new Vector3(1, 1.4, 1);
    ps.minEmitBox = new Vector3(-0.2, 0, -0.2); ps.maxEmitBox = new Vector3(0.2, 0.1, 0.2);
    if (o.spin) { ps.minAngularSpeed = -6; ps.maxAngularSpeed = 6; }
    ps.emitter = new Vector3();
    ps.updateSpeed = 1 / 60;
    ps.start();
    return ps;
  }

  burst(ps, pos, n, spread = 0.3) {
    ps.emitter = pos.clone();
    ps.minEmitBox.set(-spread, 0, -spread); ps.maxEmitBox.set(spread, 0.2, spread);
    ps.manualEmitCount = this.low ? Math.ceil(n / 2) : n;
  }
  land(pos, k) { this.burst(this.dust, pos, Math.round(6 + k * 10), 0.35); }
  coin(pos) { this.burst(this.spark, pos, 14, 0.15); }
  pennant(pos) { this.burst(this.gold, pos, 50, 0.6); }
  summit(pos) { this.gold.direction1.set(-2, 2, -2); this.gold.direction2.set(2, 4, 2); this.burst(this.gold, pos, 160, 1.5); }
  crumble(pos) { this.burst(this.grit, pos, 26, 1.0); }
}
