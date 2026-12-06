// Particle effects in the show's language: paper confetti, foam puffs, ball-pit splashes, cartoon
// impact stars, coin sparkles, pop rings and wind streaks.
import { ParticleSystem, DynamicTexture, Vector3, Color4, Color3 } from '@babylonjs/core';

const v3 = (x, y, z) => new Vector3(x, y, z);
const C4 = (h, a = 1) => { const c = Color3.FromHexString(h); return new Color4(c.r, c.g, c.b, a); };

function tex(scene, name, draw, S = 64) {
  const dt = new DynamicTexture(name, { width: S, height: S }, scene, true), g = dt.getContext();
  g.clearRect(0, 0, S, S); draw(g, S); dt.hasAlpha = true; dt.update(true); return dt;
}

export class Fx {
  constructor(scene, quality) {
    this.scene = scene; this.q = quality;
    const T = {
      confetti: tex(scene, 'fxConf', (g, S) => { g.fillStyle = '#fff'; g.fillRect(S * 0.2, S * 0.35, S * 0.6, S * 0.3); }),
      puff: tex(scene, 'fxPuff', (g, S) => { const gr = g.createRadialGradient(S / 2, S / 2, 2, S / 2, S / 2, S / 2); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, S, S); }),
      ball: tex(scene, 'fxBall', (g, S) => { g.fillStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, S * 0.42, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.arc(S * 0.58, S * 0.6, S * 0.3, 0, Math.PI * 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(S * 0.38, S * 0.36, S * 0.1, 0, Math.PI * 2); g.fill(); }),
      star: tex(scene, 'fxStar', (g, S) => { g.fillStyle = '#fff'; g.strokeStyle = 'rgba(22,48,110,0.9)'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k < 10; k++) { const r = k % 2 ? S * 0.2 : S * 0.46, a = -Math.PI / 2 + (k * Math.PI) / 5; const x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); g.fill(); g.stroke(); }),
      ring: tex(scene, 'fxRing', (g, S) => { g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.arc(S / 2, S / 2, S * 0.4, 0, Math.PI * 2); g.stroke(); }),
      streak: tex(scene, 'fxStreak', (g, S) => { const gr = g.createLinearGradient(0, 0, S, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, S * 0.45, S, S * 0.1); }),
    };
    this.T = T;
    const mk = (name, cap, t, c1, c2, size, life, power, grav, blend = ParticleSystem.BLENDMODE_STANDARD) => {
      const ps = new ParticleSystem(name, cap, scene);
      ps.particleTexture = t; ps.emitter = v3(0, -999, 0);
      ps.color1 = c1; ps.color2 = c2; ps.colorDead = new Color4(c2.r, c2.g, c2.b, 0);
      ps.minSize = size[0]; ps.maxSize = size[1]; ps.minLifeTime = life[0]; ps.maxLifeTime = life[1];
      ps.direction1 = v3(-1, 1, -1); ps.direction2 = v3(1, 2, 1);
      ps.minEmitPower = power[0]; ps.maxEmitPower = power[1]; ps.gravity = v3(0, grav, 0);
      ps.emitRate = 0; ps.blendMode = blend; ps.manualEmitCount = 0;
      ps.minEmitBox = v3(-0.2, 0, -0.2); ps.maxEmitBox = v3(0.2, 0.1, 0.2);
      ps.minAngularSpeed = -6; ps.maxAngularSpeed = 6;
      ps.start();
      return ps;
    };
    const confCols = ['#FF6FB5', '#FFD43B', '#4C8DFF', '#6BD36B', '#FFF7E8'];
    this.conf = confCols.map((c, i) => { const p = mk('conf' + i, 220, T.confetti, C4(c), C4(c), [0.18, 0.34], [2.2, 3.4], [9, 16], -6); p.direction1 = v3(-0.6, 2, -0.6); p.direction2 = v3(0.6, 3, 0.6); return p; });
    this.ps = {
      puff: mk('puff', 160, T.puff, C4('#FFF7E8', 0.9), C4('#FFD9EC', 0.6), [0.5, 1.2], [0.35, 0.7], [1.5, 3.5], 0.5),
      chip: mk('chip', 120, T.confetti, C4('#FFFFFF'), C4('#FF6FB5'), [0.1, 0.22], [0.4, 0.8], [2.5, 5], -14),
      splash: mk('splash', 260, T.ball, C4('#FF6FB5'), C4('#4C8DFF'), [0.35, 0.6], [0.7, 1.2], [6, 11], -18),
      splash2: mk('splash2', 160, T.ball, C4('#FFD43B'), C4('#6BD36B'), [0.35, 0.6], [0.7, 1.2], [6, 11], -18),
      stars: mk('stars', 80, T.star, C4('#FFD43B'), C4('#FFF7E8'), [0.3, 0.55], [0.35, 0.6], [3, 6], -4),
      coin: mk('coin', 100, T.star, C4('#FFD43B'), C4('#FF6FB5'), [0.2, 0.45], [0.4, 0.7], [3, 6], -6),
      ring: mk('ring', 40, T.ring, C4('#FFFFFF', 0.9), C4('#FF6FB5', 0.5), [0.6, 0.9], [0.25, 0.35], [0, 0.1], 0, ParticleSystem.BLENDMODE_ADD),
      wind: mk('wind', 200, T.streak, C4('#FFFFFF', 0.45), C4('#FFFFFF', 0.1), [0.12, 0.22], [0.5, 0.9], [8, 12], 0, ParticleSystem.BLENDMODE_ADD),
    };
    this.ps.ring.addSizeGradient(0, 0.4); this.ps.ring.addSizeGradient(1, 3);
    this.ps.ring.direction1 = v3(0, 0, 0); this.ps.ring.direction2 = v3(0, 0, 0);
    this.ps.puff.addSizeGradient(0, 0.6); this.ps.puff.addSizeGradient(1, 1.8);
    this.ps.puff.direction1 = v3(-1, 0.2, -1); this.ps.puff.direction2 = v3(1, 1, 1);
    this.ps.wind.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED; this.ps.wind.minScaleX = 8; this.ps.wind.maxScaleX = 14;
    this.ps.wind.minEmitBox = v3(-14, 0, -14); this.ps.wind.maxEmitBox = v3(14, 4, 14);
  }

  scale(n) { return Math.max(1, Math.round(n * (this.q === 'low' ? 0.45 : this.q === 'medium' ? 0.75 : 1))); }

  burst(name, pos, n, dir) {
    const ps = this.ps[name]; if (!ps) return;
    ps.emitter = pos.clone ? pos.clone() : v3(pos.x, pos.y, pos.z);
    if (dir) { ps.direction1 = dir[0]; ps.direction2 = dir[1]; }
    ps.manualEmitCount = this.scale(n);
  }

  confetti(pos, n = 60, spread = 1) {
    for (const p of this.conf) {
      p.emitter = v3(pos.x, pos.y, pos.z);
      p.minEmitBox = v3(-spread, 0, -spread); p.maxEmitBox = v3(spread, 0.5, spread);
      p.manualEmitCount = this.scale(n / this.conf.length);
    }
  }

  wind(dirX, dirZ, center) {
    const w = this.ps.wind;
    w.emitter = v3(center.x - dirX * 10, center.y + 1, center.z - dirZ * 10);
    w.direction1 = v3(dirX, 0, dirZ); w.direction2 = v3(dirX * 1.1, 0.05, dirZ * 1.1);
    w.manualEmitCount = this.scale(70);
  }
}
