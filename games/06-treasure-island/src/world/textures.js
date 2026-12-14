// Gullwing Isle's own procedural textures (canvas-drawn once at boot, no image files):
// sand grain, painted planks, bamboo, rope, palm frond, rock, chest wood with iron bands.
import { DynamicTexture, Texture } from '@babylonjs/core';

let seed = 1337;
const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

function tex(scene, name, size, draw, { wrap = true, alpha = false } = {}) {
  const t = new DynamicTexture(name, { width: size, height: size }, scene, true);
  const ctx = t.getContext();
  draw(ctx, size);
  t.update(true);
  t.hasAlpha = alpha;
  t.wrapU = t.wrapV = wrap ? Texture.WRAP_ADDRESSMODE : Texture.CLAMP_ADDRESSMODE;
  t.anisotropicFilteringLevel = 4;
  return t;
}

export function makeTextures(scene) {
  const T = {};
  // grain: a neutral grey detail map multiplied over terrain vertex colours
  T.grain = tex(scene, 'grain', 256, (c, n) => {
    c.fillStyle = '#d6d6d6'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 5200; i++) { const v = 170 + rnd() * 85 | 0; c.fillStyle = `rgb(${v},${v},${v})`; c.fillRect(rnd() * n, rnd() * n, 1 + rnd() * 2, 1 + rnd() * 2); }
    // wind ripples
    c.globalAlpha = 0.18; c.strokeStyle = '#ffffff'; c.lineWidth = 2;
    for (let y = 0; y < n; y += 9) { c.beginPath(); for (let x = 0; x <= n; x += 8) c.lineTo(x, y + Math.sin(x * 0.07 + y) * 3); c.stroke(); }
    c.globalAlpha = 1;
  });
  // weathered planks (greyed driftwood with darker seams and nail heads)
  T.planks = tex(scene, 'planks', 256, (c, n) => {
    const rows = 4, h = n / rows;
    for (let r = 0; r < rows; r++) {
      const base = 120 + rnd() * 40;
      c.fillStyle = `rgb(${base + 40 | 0},${base + 14 | 0},${base - 30 | 0})`; c.fillRect(0, r * h, n, h);
      for (let k = 0; k < 40; k++) { c.strokeStyle = `rgba(70,45,20,${0.08 + rnd() * 0.12})`; c.lineWidth = 1 + rnd(); const y = r * h + rnd() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(n * 0.3, y + rnd() * 6 - 3, n * 0.6, y + rnd() * 6 - 3, n, y + rnd() * 4 - 2); c.stroke(); }
      c.fillStyle = 'rgba(50,30,14,0.75)'; c.fillRect(0, r * h, n, 3);
      const cut = rnd() * n; c.fillRect(cut, r * h, 3, h);
      c.fillStyle = 'rgba(40,40,40,0.8)';
      for (const x of [cut - 10, cut + 12]) { c.beginPath(); c.arc(x, r * h + 10, 2.2, 0, 7); c.arc(x, r * h + h - 10, 2.2, 0, 7); c.fill(); }
    }
  });
  T.bamboo = tex(scene, 'bamboo', 128, (c, n) => {
    const g = c.createLinearGradient(0, 0, n, 0);
    g.addColorStop(0, '#b9a052'); g.addColorStop(0.45, '#e2cd7a'); g.addColorStop(1, '#a88d42');
    c.fillStyle = g; c.fillRect(0, 0, n, n);
    c.fillStyle = 'rgba(110,80,30,0.7)'; c.fillRect(0, n * 0.48, n, 5); c.fillRect(0, 0, n, 3);
    c.strokeStyle = 'rgba(120,90,40,0.25)'; for (let i = 0; i < 14; i++) { const x = rnd() * n; c.beginPath(); c.moveTo(x, 0); c.lineTo(x, n); c.stroke(); }
  });
  T.rock = tex(scene, 'rock', 256, (c, n) => {
    c.fillStyle = '#9a9187'; c.fillRect(0, 0, n, n);
    for (let i = 0; i < 260; i++) { const v = 110 + rnd() * 70 | 0; c.fillStyle = `rgba(${v},${v - 6},${v - 14},0.35)`; c.beginPath(); c.ellipse(rnd() * n, rnd() * n, 6 + rnd() * 22, 4 + rnd() * 14, rnd() * 3, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(60,52,46,0.35)'; c.lineWidth = 1.5;
    for (let i = 0; i < 22; i++) { c.beginPath(); let x = rnd() * n, y = rnd() * n; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += rnd() * 30 - 15; y += rnd() * 30 - 15; c.lineTo(x, y); } c.stroke(); }
  });
  T.frond = tex(scene, 'frond', 256, (c, n) => {
    c.clearRect(0, 0, n, n);
    // one long leaf: midrib along x, leaflets angled out
    c.strokeStyle = '#2b7d45'; c.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = 8 + i * (n - 16) / 46, len = 52 * Math.sin(Math.PI * (i + 3) / 52) + 6;
      for (const s of [-1, 1]) {
        const grd = c.createLinearGradient(x, n / 2, x + 14, n / 2 + s * len);
        grd.addColorStop(0, '#2e9e5b'); grd.addColorStop(1, '#6fcf6a');
        c.strokeStyle = grd; c.lineWidth = 5.5;
        c.beginPath(); c.moveTo(x, n / 2); c.quadraticCurveTo(x + 6, n / 2 + s * len * 0.6, x + 15, n / 2 + s * len); c.stroke();
      }
    }
    c.strokeStyle = '#d7c770'; c.lineWidth = 3; c.beginPath(); c.moveTo(4, n / 2); c.lineTo(n - 6, n / 2); c.stroke();
  }, { wrap: false, alpha: true });
  T.trunk = tex(scene, 'trunk', 128, (c, n) => {
    c.fillStyle = '#9a6b41'; c.fillRect(0, 0, n, n);
    for (let y = 0; y < n; y += 16) {
      const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#6e4527'); g.addColorStop(0.35, '#b88a58'); g.addColorStop(1, '#8a5d36');
      c.fillStyle = g; c.fillRect(0, y, n, 16);
      c.strokeStyle = 'rgba(60,35,15,0.6)'; c.lineWidth = 2; c.beginPath(); for (let x = 0; x <= n; x += 8) c.lineTo(x, y + 2 + Math.sin(x * 0.3 + y) * 2); c.stroke();
    }
  });
  T.rope = tex(scene, 'rope', 64, (c, n) => {
    c.fillStyle = '#c9a76a'; c.fillRect(0, 0, n, n);
    c.strokeStyle = 'rgba(120,85,40,0.8)'; c.lineWidth = 4;
    for (let i = -n; i < n * 2; i += 10) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + n, n); c.stroke(); }
  });
  T.chest = tex(scene, 'chest', 256, (c, n) => {
    c.fillStyle = '#8a4f24'; c.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 32) { c.fillStyle = x % 64 ? '#9a5a2a' : '#7d4520'; c.fillRect(x, 0, 30, n); c.fillStyle = 'rgba(40,20,8,0.6)'; c.fillRect(x + 30, 0, 2, n); }
    c.fillStyle = '#4b4f55'; c.fillRect(0, 30, n, 22); c.fillRect(0, n - 52, n, 22);
    c.fillStyle = '#9aa0a8'; for (let x = 10; x < n; x += 40) { c.beginPath(); c.arc(x, 41, 4, 0, 7); c.arc(x, n - 41, 4, 0, 7); c.fill(); }
  });
  T.stone = tex(scene, 'stoneBlocks', 256, (c, n) => {
    c.fillStyle = '#b8ab92'; c.fillRect(0, 0, n, n);
    const rows = 5, h = n / rows;
    for (let r = 0; r < rows; r++) {
      let x = r % 2 ? -30 : 0;
      while (x < n) {
        const w = 50 + rnd() * 40, v = 150 + rnd() * 50 | 0;
        c.fillStyle = `rgb(${v},${v - 10},${v - 34})`; c.fillRect(x + 2, r * h + 2, w - 4, h - 4);
        c.fillStyle = 'rgba(60,110,60,0.35)'; if (rnd() < 0.35) c.fillRect(x + 2, r * h + h - 10, w * rnd(), 8);
        x += w;
      }
    }
  });
  return T;
}
