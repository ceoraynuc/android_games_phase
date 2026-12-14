// Particle bursts in Gullwing Isle's own look: gold glints, sea splashes, sand puffs, brazier
// sparks, a doubloon fountain from chests and confetti-shells for the treasure.
import { ParticleSystem, DynamicTexture, Color4, Vector3, MeshBuilder } from '@babylonjs/core';

function dotTex(scene, name, draw) {
  const t = new DynamicTexture(name, { width: 64, height: 64 }, scene, false);
  const c = t.getContext(); c.clearRect(0, 0, 64, 64); draw(c); t.update(); t.hasAlpha = true; return t;
}

export class Fx {
  constructor(scene, quality) {
    this.s = scene; this.q = quality;
    this.soft = dotTex(scene, 'fxSoft', (c) => { const g = c.createRadialGradient(32, 32, 2, 32, 32, 30); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
    this.star = dotTex(scene, 'fxStar', (c) => { c.fillStyle = '#fff'; c.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? 7 : 30, a = i / 8 * Math.PI * 2; c.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } c.fill(); });
    const k = quality === 'low' ? 0.5 : 1;
    this.sys = {
      glint: this._sys('glint', this.star, 220 * k, { c1: '#fff3b0', c2: '#ffc53d', size: [0.12, 0.32], life: [0.35, 0.7], power: [1.5, 4], grav: -2 }),
      splash: this._sys('splash', this.soft, 260 * k, { c1: '#ffffff', c2: '#8ff0ec', size: [0.15, 0.45], life: [0.4, 0.9], power: [2.5, 6], grav: -14 }),
      sand: this._sys('sand', this.soft, 160 * k, { c1: '#f6e2b8', c2: '#d8b57a', size: [0.2, 0.55], life: [0.35, 0.8], power: [0.8, 2.4], grav: -3 }),
      spark: this._sys('spark', this.star, 200 * k, { c1: '#ffe08a', c2: '#ff7a1a', size: [0.08, 0.22], life: [0.4, 1.0], power: [1.5, 3.5], grav: 2.5 }),
      smoke: this._sys('smoke', this.soft, 120 * k, { c1: '#9b928a', c2: '#5a524c', size: [0.5, 1.2], life: [0.8, 1.6], power: [0.6, 1.4], grav: 1.2, alpha: 0.5 }),
      confetti: this._sys('confetti', this.star, 360 * k, { c1: '#ff7a59', c2: '#1fc8c8', size: [0.14, 0.3], life: [1.2, 2.2], power: [5, 10], grav: -9 }),
    };
    // flying doubloons (real little coins) for chest fountains
    this.coinTpl = MeshBuilder.CreateCylinder('fxCoin', { diameter: 0.34, height: 0.05, tessellation: 12 }, scene); this.coinTpl.isVisible = false;
    this.flying = [];
  }
  setCoinMat(m) { this.coinTpl.material = m; }
  _sys(name, tex, cap, o) {
    const p = new ParticleSystem(name, Math.max(20, cap | 0), this.s);
    p.particleTexture = tex; p.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    p.color1 = Color4.FromHexString(o.c1 + 'ff'); p.color2 = Color4.FromHexString(o.c2 + 'ff'); p.colorDead = Color4.FromHexString(o.c2 + '00');
    if (o.alpha) { p.color1.a = o.alpha; p.color2.a = o.alpha; }
    p.minSize = o.size[0]; p.maxSize = o.size[1]; p.minLifeTime = o.life[0]; p.maxLifeTime = o.life[1];
    p.minEmitPower = o.power[0]; p.maxEmitPower = o.power[1]; p.gravity = new Vector3(0, o.grav, 0);
    p.emitRate = 0; p.manualEmitCount = 0; p.minEmitBox = new Vector3(-0.2, 0, -0.2); p.maxEmitBox = new Vector3(0.2, 0.1, 0.2);
    p.direction1 = new Vector3(-1, 1.6, -1); p.direction2 = new Vector3(1, 2.4, 1);
    p.emitter = new Vector3(0, 0, 0); p.updateSpeed = 1 / 60;
    p.start();
    return p;
  }
  burst(kind, x, y, z, n = 20) {
    const p = this.sys[kind]; if (!p) return;
    p.emitter = new Vector3(x, y, z);
    p.manualEmitCount = Math.round(n * (this.q === 'low' ? 0.5 : 1));
  }
  coins(x, y, z, n = 10) {
    for (let i = 0; i < n; i++) {
      const m = this.coinTpl.createInstance('fc');
      const a = Math.random() * Math.PI * 2, sp = 1.5 + Math.random() * 2.5;
      this.flying.push({ m, x, y: y + 0.6, z, vx: Math.cos(a) * sp, vy: 6 + Math.random() * 4, vz: Math.sin(a) * sp, life: 1.4 + Math.random() * 0.4, spin: Math.random() * 10 });
    }
    this.burst('glint', x, y + 0.8, z, 30);
  }
  update(dt) {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const f = this.flying[i];
      f.vy -= 18 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.life -= dt; f.spin += dt * 14;
      f.m.position.set(f.x, f.y, f.z); f.m.rotation.set(f.spin, f.spin * 0.7, 0);
      if (f.life <= 0) { f.m.dispose(); this.flying.splice(i, 1); }
    }
  }
}
