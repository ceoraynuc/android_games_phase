// Procedural canvas textures for the storybook courses (no image files): velvet turf, meadow,
// plank sides, lathed rail wood, moonstone blocks, bark, bog moss, ball dimples, particles.
import { DynamicTexture, Texture } from '@babylonjs/core';

let seed = 12345;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const cache = new Map();

function make(scene, key, size, draw, { wrap = true, mip = true, alpha = false } = {}) {
  const k = key + '@' + scene.uid;
  if (cache.has(k)) return cache.get(k);
  const t = new DynamicTexture(key, { width: size, height: size }, scene, mip, Texture.TRILINEAR_SAMPLINGMODE);
  const ctx = t.getContext();
  seed = 9871 + key.length * 131;
  draw(ctx, size);
  t.update(false);
  t.hasAlpha = alpha;
  if (wrap) { t.wrapU = Texture.WRAP_ADDRESSMODE; t.wrapV = Texture.WRAP_ADDRESSMODE; }
  else { t.wrapU = Texture.CLAMP_ADDRESSMODE; t.wrapV = Texture.CLAMP_ADDRESSMODE; }
  t.anisotropicFilteringLevel = 4;
  cache.set(k, t);
  return t;
}

export function clearTextureCache() { cache.clear(); }

const hsl = (h, s, l, a = 1) => `hsla(${h},${s}%,${l}%,${a})`;

// soft blades on a light base: the fairway colour comes from vertex colours (stripes + AO)
export const turfTex = (scene) => make(scene, 'turf', 512, (c, S) => {
  c.fillStyle = '#d9e8d2'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S, y = rnd() * S, l = 2 + rnd() * 5, a = -Math.PI / 2 + (rnd() - 0.5) * 0.9;
    c.strokeStyle = hsl(95 + rnd() * 30, 30 + rnd() * 25, 62 + rnd() * 30, 0.5);
    c.lineWidth = 1 + rnd() * 1.2;
    c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  // velvet sheen speckle
  for (let i = 0; i < 2500; i++) { c.fillStyle = `rgba(255,255,240,${rnd() * 0.18})`; c.fillRect(rnd() * S, rnd() * S, 1.5, 1.5); }
});

export const meadowTex = (scene, night) => make(scene, night ? 'meadowN' : 'meadow', 512, (c, S) => {
  c.fillStyle = night ? '#2d4a4a' : '#7d9a4a'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 70; i++) { // soft patches
    const x = rnd() * S, y = rnd() * S, r = 20 + rnd() * 70;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const col = night ? hsl(170 + rnd() * 30, 25, 20 + rnd() * 14, 0.45) : hsl(55 + rnd() * 35, 45, 36 + rnd() * 16, 0.4);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  for (let i = 0; i < 14000; i++) {
    const x = rnd() * S, y = rnd() * S, l = 3 + rnd() * 7, a = -Math.PI / 2 + (rnd() - 0.5) * 1.2;
    c.strokeStyle = night ? hsl(160 + rnd() * 40, 25, 22 + rnd() * 22, 0.35) : hsl(65 + rnd() * 30, 38 + rnd() * 15, 34 + rnd() * 24, 0.32);
    c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); c.stroke();
  }
  if (!night) for (let i = 0; i < 260; i++) { c.fillStyle = ['#fff6dc', '#f7a6c8', '#f2c14e', '#ffffff'][i % 4]; const x = rnd() * S, y = rnd() * S; c.beginPath(); c.arc(x, y, 1.6, 0, 7); c.fill(); }
});

// dark stained boards with a moss lip: the sides of Course I
export const plankTex = (scene) => make(scene, 'plank', 512, (c, S) => {
  const rows = 4, h = S / rows;
  for (let r = 0; r < rows; r++) {
    c.fillStyle = hsl(24 + rnd() * 8, 32, 22 + rnd() * 6); c.fillRect(0, r * h, S, h);
    for (let i = 0; i < 90; i++) { c.strokeStyle = hsl(26, 30, 14 + rnd() * 14, 0.6); c.lineWidth = 1 + rnd() * 2; const y = r * h + rnd() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(S * 0.3, y + (rnd() - 0.5) * 8, S * 0.7, y + (rnd() - 0.5) * 8, S, y); c.stroke(); }
    c.fillStyle = 'rgba(10,6,4,0.75)'; c.fillRect(0, r * h, S, 3);
    const k = r % 2 ? S * 0.35 : S * 0.8; c.fillRect(k, r * h, 3, h);
    for (let n = 0; n < 2; n++) { c.fillStyle = 'rgba(30,22,16,0.9)'; c.beginPath(); c.arc(k + (n ? 10 : -10), r * h + h / 2, 3, 0, 7); c.fill(); }
  }
  // moss creeping from the top
  for (let i = 0; i < 900; i++) { const x = rnd() * S, y = Math.pow(rnd(), 3) * S * 0.35; c.fillStyle = hsl(90 + rnd() * 30, 40, 25 + rnd() * 20, 0.8); c.beginPath(); c.arc(x, y, 1 + rnd() * 3, 0, 7); c.fill(); }
});

export const railWoodTex = (scene) => make(scene, 'railwood', 256, (c, S) => {
  c.fillStyle = '#8a5a34'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 160; i++) { c.strokeStyle = hsl(25 + rnd() * 10, 45, 22 + rnd() * 30, 0.45); c.lineWidth = 1 + rnd() * 2; const y = rnd() * S; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(S / 3, y + (rnd() - 0.5) * 10, (2 * S) / 3, y + (rnd() - 0.5) * 10, S, y); c.stroke(); }
});

export const barkTex = (scene) => make(scene, 'bark', 256, (c, S) => {
  c.fillStyle = '#4a3527'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 120; i++) { c.strokeStyle = hsl(24, 25 + rnd() * 15, 12 + rnd() * 22, 0.7); c.lineWidth = 2 + rnd() * 4; const x = rnd() * S; c.beginPath(); c.moveTo(x, 0); c.bezierCurveTo(x + (rnd() - 0.5) * 20, S / 3, x + (rnd() - 0.5) * 20, (2 * S) / 3, x, S); c.stroke(); }
});

export const stoneTex = (scene) => make(scene, 'moonstone', 512, (c, S) => {
  c.fillStyle = '#b9c6d3'; c.fillRect(0, 0, S, S);
  const rows = 4, h = S / rows;
  for (let r = 0; r < rows; r++) {
    let x = r % 2 ? -S / 6 : 0;
    while (x < S) {
      const w = S / 3 + (rnd() - 0.5) * 60;
      c.fillStyle = hsl(210 + rnd() * 15, 14 + rnd() * 10, 66 + rnd() * 14); c.fillRect(x + 3, r * h + 3, w - 6, h - 6);
      for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '40,50,70'},${rnd() * 0.12})`; c.fillRect(x + rnd() * w, r * h + rnd() * h, 2, 2); }
      x += w;
    }
  }
  for (let i = 0; i < 500; i++) { c.fillStyle = hsl(120 + rnd() * 40, 30, 40, 0.35); const x = rnd() * S, y = S - Math.pow(rnd(), 2.5) * S * 0.3; c.beginPath(); c.arc(x, y, 1 + rnd() * 3, 0, 7); c.fill(); }
});

export const bogTex = (scene) => make(scene, 'bog', 256, (c, S) => {
  c.fillStyle = '#5b6b35'; c.fillRect(0, 0, S, S);
  for (let i = 0; i < 1600; i++) { c.fillStyle = hsl(60 + rnd() * 40, 35 + rnd() * 20, 22 + rnd() * 28, 0.8); c.beginPath(); c.arc(rnd() * S, rnd() * S, 1.5 + rnd() * 4, 0, 7); c.fill(); }
  for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(240,230,170,0.5)'; c.beginPath(); c.arc(rnd() * S, rnd() * S, 2, 0, 7); c.fill(); }
});

// normal map with a dimple pattern for the ball
export const dimpleNormal = (scene) => make(scene, 'dimples', 256, (c, S) => {
  c.fillStyle = 'rgb(128,128,255)'; c.fillRect(0, 0, S, S);
  const step = S / 12;
  for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
    const cx = x * step + (y % 2 ? step / 2 : 0) + step / 2, cy = y * step + step / 2, r = step * 0.38;
    const g = c.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 0, cx, cy, r);
    g.addColorStop(0, 'rgb(100,100,255)'); g.addColorStop(0.7, 'rgb(150,150,240)'); g.addColorStop(1, 'rgb(128,128,255)');
    c.fillStyle = g; c.beginPath(); c.arc(cx, cy, r, 0, 7); c.fill();
  }
});

export const dotTex = (scene) => make(scene, 'dot', 64, (c, S) => {
  const g = c.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, S, S);
}, { wrap: false, alpha: true });

export const petalTex = (scene) => make(scene, 'petal', 64, (c, S) => {
  c.clearRect(0, 0, S, S);
  c.fillStyle = '#ffffff';
  c.beginPath(); c.moveTo(S / 2, 4); c.bezierCurveTo(S - 6, S * 0.3, S - 10, S * 0.8, S / 2, S - 4); c.bezierCurveTo(10, S * 0.8, 6, S * 0.3, S / 2, 4); c.fill();
}, { wrap: false, alpha: true });

// ring with chevrons for fairy rings
export const ringTex = (scene) => make(scene, 'fairyring', 256, (c, S) => {
  c.clearRect(0, 0, S, S);
  const m = S / 2;
  for (let k = 0; k < 3; k++) {
    const g = c.createRadialGradient(m, m, S * 0.3, m, m, S * 0.48);
    g.addColorStop(0, 'rgba(200,170,255,0)'); g.addColorStop(0.75, 'rgba(220,200,255,0.9)'); g.addColorStop(1, 'rgba(200,170,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(m, m, S * 0.48, 0, 7); c.fill();
  }
  c.strokeStyle = 'rgba(255,245,210,0.95)'; c.lineWidth = 10; c.lineCap = 'round'; c.lineJoin = 'round';
  for (let k = 0; k < 3; k++) { const y = m + 30 - k * 30; c.globalAlpha = 0.45 + k * 0.25; c.beginPath(); c.moveTo(m - 34, y + 18); c.lineTo(m, y - 10); c.lineTo(m + 34, y + 18); c.stroke(); }
  c.globalAlpha = 1;
}, { wrap: false, alpha: true });

// pennant cloth: honey with a stitched hole number
export function flagTex(scene, n, night) {
  return make(scene, 'flag' + n + (night ? 'n' : ''), 256, (c, S) => {
    c.fillStyle = night ? '#d9c8ff' : '#f2c14e'; c.fillRect(0, 0, S, S);
    for (let i = 0; i < 300; i++) { c.fillStyle = `rgba(120,80,20,${rnd() * 0.08})`; c.fillRect(rnd() * S, rnd() * S, 3, 3); }
    c.strokeStyle = night ? '#4a3b8f' : '#7a4b12'; c.setLineDash([10, 8]); c.lineWidth = 5; c.strokeRect(14, 14, S - 28, S - 28); c.setLineDash([]);
    c.fillStyle = night ? '#2e2466' : '#26301f'; c.font = 'italic 700 150px "Fraunces Variable", Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(String(n), S / 2, S / 2 + 8);
  }, { wrap: false });
}

// faceted crystal glass for fast lanes
export const glassTex = (scene) => make(scene, 'glass', 256, (c, S) => {
  c.fillStyle = '#a9c4ff'; c.fillRect(0, 0, S, S);
  const n = 6, st = S / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const x0 = x * st, y0 = y * st;
    const tri = (a, b, d, l) => { c.fillStyle = hsl(240 + rnd() * 30, 70, l); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.lineTo(...d); c.fill(); };
    tri([x0, y0], [x0 + st, y0], [x0 + st / 2, y0 + st / 2], 74 + rnd() * 10);
    tri([x0 + st, y0], [x0 + st, y0 + st], [x0 + st / 2, y0 + st / 2], 66 + rnd() * 10);
    tri([x0 + st, y0 + st], [x0, y0 + st], [x0 + st / 2, y0 + st / 2], 70 + rnd() * 10);
    tri([x0, y0 + st], [x0, y0], [x0 + st / 2, y0 + st / 2], 80 + rnd() * 10);
  }
  c.strokeStyle = 'rgba(255,255,255,0.7)'; c.lineWidth = 2;
  for (let i = 0; i <= n; i++) { c.beginPath(); c.moveTo(i * st, 0); c.lineTo(i * st, S); c.moveTo(0, i * st); c.lineTo(S, i * st); c.stroke(); }
});
