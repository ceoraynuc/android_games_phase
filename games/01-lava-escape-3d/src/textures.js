// Code-made textures for the volcanic material library (generated once at boot, 256–512 px).
// Each surface gets albedo detail + a normal map made from its own height field.
import { DynamicTexture, Texture, RawTexture, Constants } from '@babylonjs/core';

function makeRng(seed) { let a = seed >>> 0; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296; }; }

// tileable value noise field (Float32Array N*N) with octaves
function fbm(N, seed, octaves = 5, base = 4, gain = 0.5) {
  const out = new Float32Array(N * N);
  let amp = 1, tot = 0, period = base;
  const r = makeRng(seed);
  for (let o = 0; o < octaves; o++) {
    const g = new Float32Array(period * period).map(() => r());
    const at = (i, j) => g[((j % period) + period) % period * period + ((i % period) + period) % period];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = x * period / N, fy = y * period / N, ix = Math.floor(fx), iy = Math.floor(fy);
      let tx = fx - ix, ty = fy - iy; tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      out[y * N + x] += amp * ((at(ix, iy) * (1 - tx) + at(ix + 1, iy) * tx) * (1 - ty) + (at(ix, iy + 1) * (1 - tx) + at(ix + 1, iy + 1) * tx) * ty);
    }
    tot += amp; amp *= gain; period *= 2;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot;
  return out;
}

function rawRGBA(scene, N, fill, name, srgb = true) {
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = fill(x, y); const k = (y * N + x) * 4;
    d[k] = c[0]; d[k + 1] = c[1]; d[k + 2] = c[2]; d[k + 3] = c[3] ?? 255;
  }
  const t = new RawTexture(d, N, N, Constants.TEXTUREFORMAT_RGBA, scene, true, false, Texture.TRILINEAR_SAMPLINGMODE);
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE; t.name = name; t.gammaSpace = srgb;
  t.anisotropicFilteringLevel = 2;
  return t;
}

function normalFromHeight(scene, N, H, strength, name) {
  return rawRGBA(scene, N, (x, y) => {
    const h = (i, j) => H[((j + N) % N) * N + ((i + N) % N)];
    const dx = (h(x + 1, y) - h(x - 1, y)) * strength, dy = (h(x, y + 1) - h(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1);
    return [(-dx / l * 0.5 + 0.5) * 255, (-dy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255];
  }, name, false);
}

// worley edges (distance to nearest cell border), tileable
function cracks(N, cells, seed, width) {
  const r = makeRng(seed);
  const pts = [];
  for (let j = 0; j < cells; j++) for (let i = 0; i < cells; i++) pts.push([(i + 0.1 + r() * 0.8) / cells * N, (j + 0.1 + r() * 0.8) / cells * N]);
  const cs = N / cells, out = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let d1 = 1e9, d2 = 1e9;
    const ci = Math.floor(x / cs), cj = Math.floor(y / cs);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ci + di, jj = cj + dj, wi = (ii + cells) % cells, wj = (jj + cells) % cells;
      const p = pts[wj * cells + wi];
      const d = Math.hypot(x - p[0] - (ii - wi) * cs, y - p[1] - (jj - wj) * cs);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    out[y * N + x] = Math.min(1, (d2 - d1) / width);
  }
  return out;
}

let CACHE = null;
export function makeTextures(scene) {
  if (CACHE && CACHE.scene === scene) return CACHE;
  const T = { scene };
  const N = 256;
  // basalt: fine volcanic grain, vesicle pits and the irregular horizontal cross-joints that real
  // columnar basalt breaks along (no vertical streaks: those read as wood grain)
  const g1 = fbm(N, 7, 6, 8), wob = fbm(N, 13, 3, 4), pits = fbm(N, 29, 3, 32), mott = fbm(N, 19, 4, 2);
  const basaltH = new Float32Array(N * N), basaltJ = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const y = Math.floor(i / N);
    // two wobbly joints per tile, each fading out along its length (broken, not ruled lines)
    let joint = 0;
    for (const [y0, k] of [[0.31, 0], [0.78, 1]]) {
      const d = Math.abs(((y / N - y0 - (wob[i] - 0.5) * 0.08 + 1.5) % 1) - 0.5) * N;
      const vis = Math.min(1, Math.max(0, (k ? mott[i] : 1 - mott[i]) * 2.2 - 0.5));
      joint = Math.max(joint, Math.max(0, 1 - d / 1.6) * vis);
    }
    basaltJ[i] = joint;
    basaltH[i] = g1[i] * 0.55 - Math.max(0, pits[i] - 0.66) * 2.2 - joint * 0.5;
  }
  T.basalt = rawRGBA(scene, N, (x, y) => {
    const i = y * N + x;
    const v = 128 + (g1[i] - 0.5) * 120 + (mott[i] - 0.5) * 50 - basaltJ[i] * 70 - Math.max(0, pits[i] - 0.66) * 260;
    return [v, v * 0.985, v * 0.985];
  }, 'basaltAlb');
  T.basaltN = normalFromHeight(scene, N, basaltH, 2.6, 'basaltNrm');
  // cooled crust: plates with deep glowing cracks (emissive in a second texture)
  const cr = cracks(N, 6, 41, 9), cr2 = cracks(N, 13, 43, 4), cg = fbm(N, 47, 5, 8);
  const crustH = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) crustH[i] = Math.min(cr[i], cr2[i] * 0.6 + 0.4) * 0.8 + cg[i] * 0.3;
  T.crust = rawRGBA(scene, N, (x, y) => { const i = y * N + x; const v = 55 + cg[i] * 70; const k = Math.min(cr[i], cr2[i] * 0.7 + 0.3); return [v * (0.6 + 0.4 * k) + 12, v * (0.55 + 0.4 * k), v * (0.5 + 0.4 * k)]; }, 'crustAlb');
  T.crustN = normalFromHeight(scene, N, crustH, 4, 'crustNrm');
  T.crustGlow = rawRGBA(scene, N, (x, y) => { const i = y * N + x; const e = Math.max(1 - cr[i] * 3.2, (1 - cr2[i] * 2.5) * 0.45); const k = Math.max(0, e); return [255 * k, 110 * k * k + 30 * k, 20 * k * k]; }, 'crustGlow');
  // pumice: porous light grey
  const pm = fbm(N, 61, 5, 16), holes = fbm(N, 67, 3, 24);
  const pumH = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) pumH[i] = pm[i] * 0.5 - Math.max(0, holes[i] - 0.6) * 3;
  T.pumice = rawRGBA(scene, N, (x, y) => { const v = 150 + pumH[y * N + x] * 120; return [v, v * 0.95, v * 0.9]; }, 'pumiceAlb');
  T.pumiceN = normalFromHeight(scene, N, pumH, 5, 'pumiceNrm');
  // carved temple stone: ashlar blocks with chisel marks
  const ts = fbm(N, 71, 5, 8);
  const blockH = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const row = Math.floor(y / 64), off = row % 2 ? 48 : 0;
    const bx = (x + off) % 96, by = y % 64;
    const mortar = Math.min(bx, 96 - bx, by, 64 - by) < 3 ? 1 : 0;
    blockH[y * N + x] = ts[y * N + x] * 0.4 + (mortar ? -0.6 : 0) + Math.sin(x * 0.9 + y * 0.3) * 0.02;
  }
  T.temple = rawRGBA(scene, N, (x, y) => { const v = 150 + blockH[y * N + x] * 110; return [v, v * 0.93, v * 0.84]; }, 'templeAlb');
  T.templeN = normalFromHeight(scene, N, blockH, 3, 'templeNrm');
  // rune stone: carved border + glyphs (height) and the glyph glow (emissive)
  const rs = document.createElement('canvas'); rs.width = rs.height = 256;
  const c = rs.getContext('2d');
  c.fillStyle = '#808080'; c.fillRect(0, 0, 256, 256);
  c.strokeStyle = '#202020'; c.lineWidth = 6; c.strokeRect(14, 14, 228, 228);
  c.lineWidth = 2; c.strokeRect(26, 26, 204, 204);
  const glyph = (cx, cy, sz, k) => {
    c.beginPath();
    const r = makeRng(k * 97 + 5);
    c.moveTo(cx, cy - sz); c.lineTo(cx, cy + sz);
    for (let s = 0; s < 3; s++) { const y = cy - sz + r() * sz * 2; const dir = r() < 0.5 ? -1 : 1; c.moveTo(cx, y); c.lineTo(cx + dir * sz * 0.7, y + (r() - 0.5) * sz); }
    if (r() < 0.5) { c.moveTo(cx - sz * 0.5, cy + sz * 0.3); c.arc(cx, cy + sz * 0.3, sz * 0.5, Math.PI, 0); }
    c.stroke();
  };
  c.lineWidth = 5; c.lineCap = 'round';
  for (let k = 0; k < 4; k++) glyph(64 + k * 42, 128, 30, k + 1);
  const img = c.getImageData(0, 0, 256, 256).data;
  const rsH = new Float32Array(N * N); const glow = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { const v = img[i * 4] / 255; rsH[i] = v * 0.7 + ts[i] * 0.3; glow[i] = v < 0.3 ? 1 : 0; }
  T.rune = rawRGBA(scene, N, (x, y) => { const i = y * N + x; const v = 120 + rsH[i] * 80; return [v, v * 0.94, v * 0.86]; }, 'runeAlb');
  T.runeN = normalFromHeight(scene, N, rsH, 5, 'runeNrm');
  T.runeGlow = rawRGBA(scene, N, (x, y) => { const k = glow[y * N + x]; return [232 * k, 211 * k, 92 * k]; }, 'runeGlow');
  // sun coin face: rays + face, as height + colour (bronze-gold)
  const cc = document.createElement('canvas'); cc.width = cc.height = 128;
  const x2 = cc.getContext('2d');
  x2.fillStyle = '#7a7a7a'; x2.fillRect(0, 0, 128, 128);
  x2.fillStyle = '#e0e0e0';
  x2.beginPath(); x2.arc(64, 64, 22, 0, Math.PI * 2); x2.fill();
  for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; x2.save(); x2.translate(64, 64); x2.rotate(a); x2.beginPath(); x2.moveTo(-6, 26); x2.lineTo(0, 46 + (k % 2) * 8); x2.lineTo(6, 26); x2.fill(); x2.restore(); }
  x2.strokeStyle = '#3a3a3a'; x2.lineWidth = 4; x2.beginPath(); x2.arc(64, 64, 58, 0, Math.PI * 2); x2.stroke();
  x2.fillStyle = '#4a4a4a'; x2.beginPath(); x2.arc(56, 60, 3.5, 0, 7); x2.arc(72, 60, 3.5, 0, 7); x2.fill();
  const cd = x2.getImageData(0, 0, 128, 128).data;
  const coinH = new Float32Array(128 * 128);
  for (let i = 0; i < 128 * 128; i++) coinH[i] = cd[i * 4] / 255;
  T.coinN = normalFromHeight(scene, 128, coinH, 3, 'coinNrm');
  T.coin = rawRGBA(scene, 128, (x, y) => { const h = coinH[y * 128 + x]; return [190 + h * 65, 130 + h * 95, 40 + h * 70]; }, 'coinAlb');
  // particles: soft dot, smoke puff, ember spark, ash flake
  const dyn = (name, size, draw) => { const t = new DynamicTexture(name, { width: size, height: size }, scene, true); const x = t.getContext(); draw(x, size); t.update(); t.hasAlpha = true; return t; };
  T.dot = dyn('pDot', 64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  T.smoke = dyn('pSmoke', 128, (x, s) => {
    const r = makeRng(5);
    for (let k = 0; k < 14; k++) { const px = s / 2 + (r() - 0.5) * s * 0.45, py = s / 2 + (r() - 0.5) * s * 0.45, rad = s * (0.16 + r() * 0.2); const g = x.createRadialGradient(px, py, 0, px, py, rad); g.addColorStop(0, 'rgba(255,255,255,0.32)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); }
  });
  T.spark = dyn('pSpark', 32, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,240,200,0.9)'); g.addColorStop(1, 'rgba(255,200,120,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  T.flake = dyn('pFlake', 16, (x, s) => { x.fillStyle = 'rgba(255,255,255,0.9)'; x.beginPath(); x.moveTo(2, 8); x.lineTo(8, 3); x.lineTo(14, 7); x.lineTo(9, 13); x.fill(); });
  T.flame = dyn('pFlame', 64, (x, s) => { const g = x.createRadialGradient(s / 2, s * 0.6, 0, s / 2, s * 0.55, s / 2); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.3, 'rgba(255,200,90,0.85)'); g.addColorStop(1, 'rgba(255,80,10,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  T.blob = dyn('pBlob', 64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(0.6, 'rgba(0,0,0,0.25)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
  CACHE = T;
  return T;
}
