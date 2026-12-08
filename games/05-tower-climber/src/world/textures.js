// Procedural texture library of the Skyward Keep (drawn on canvases at start-up, nothing downloaded):
// coursed ashlar masonry, granite flagstones, oak planks, cracked sandstone, bronze, heraldic cloth,
// gold crowns, the valley fields, clouds and particles. Each returns a Babylon DynamicTexture.
import { DynamicTexture, Texture } from '@babylonjs/core';

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgb = (c, k = 1, a = 1) => `rgba(${Math.round(Math.min(255, c[0] * k))},${Math.round(Math.min(255, c[1] * k))},${Math.round(Math.min(255, c[2] * k))},${a})`;

function make(scene, name, w, h, draw, opts = {}) {
  const t = new DynamicTexture(name, { width: w, height: h }, scene, opts.mips ?? true, opts.sampling ?? Texture.TRILINEAR_SAMPLINGMODE);
  const ctx = t.getContext();
  draw(ctx, w, h);
  t.update(opts.invertY ?? true);
  t.wrapU = t.wrapV = opts.clamp ? Texture.CLAMP_ADDRESSMODE : Texture.WRAP_ADDRESSMODE;
  if (opts.alpha) t.hasAlpha = true;
  t.anisotropicFilteringLevel = 4;
  return t;
}

function grain(ctx, w, h, r, amt, n = 6000) {
  for (let i = 0; i < n; i++) {
    const v = r() < 0.5 ? 0 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${r() * amt})`;
    ctx.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
}

// normal map from a height-drawing function (white = high)
function normalFrom(scene, name, w, h, drawHeight, strength = 2.5) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  drawHeight(g, w, h);
  const src = g.getImageData(0, 0, w, h).data;
  const t = new DynamicTexture(name, { width: w, height: h }, scene, true);
  const ctx = t.getContext();
  const out = ctx.createImageData(w, h);
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = (-dx / l * 0.5 + 0.5) * 255; out.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; out.data[i + 2] = (1 / l * 0.5 + 0.5) * 255; out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  t.update(true);
  t.wrapU = t.wrapV = Texture.WRAP_ADDRESSMODE;
  return t;
}

// ---- masonry: coursed ashlar. 4 m x 4 m per tile, 8 courses of 0.5 m
function masonryLayout(seed) {
  const r = rng(seed), rows = [];
  for (let row = 0; row < 8; row++) {
    const blocks = []; let x = -r() * 0.6;
    while (x < 4) { const bw = 0.7 + r() * 0.6; blocks.push({ x, w: bw, tint: r(), moss: r(), chip: r() }); x += bw; }
    rows.push(blocks);
  }
  return rows;
}
export function masonry(scene, size = 512, base = '#8A8F99', seed = 3) {
  const lay = masonryLayout(seed), c0 = hex(base);
  const k = size / 4;
  const albedo = make(scene, 'masonry', size, size, (ctx, w, h) => {
    ctx.fillStyle = rgb(c0, 1.12); ctx.fillRect(0, 0, w, h); // mortar
    const r = rng(seed + 1);
    lay.forEach((blocks, row) => blocks.forEach((b) => {
      const warm = b.tint < 0.3 ? [1.04, 1.0, 0.94] : b.tint > 0.8 ? [0.95, 0.97, 1.03] : [1, 1, 1];
      const lum = 0.9 + b.tint * 0.2;
      for (const off of [0, -4, 4]) {
        const x = (b.x + off) * k, y = row * 0.5 * k;
        if (x > w || x + b.w * k < 0) continue;
        const g = ctx.createLinearGradient(0, y, 0, y + 0.5 * k);
        g.addColorStop(0, `rgb(${c0[0] * lum * warm[0] * 1.08 | 0},${c0[1] * lum * warm[1] * 1.08 | 0},${c0[2] * lum * warm[2] * 1.08 | 0})`);
        g.addColorStop(1, `rgb(${c0[0] * lum * warm[0] * 0.92 | 0},${c0[1] * lum * warm[1] * 0.92 | 0},${c0[2] * lum * warm[2] * 0.92 | 0})`);
        ctx.fillStyle = g;
        ctx.fillRect(x + 3, y + 3, b.w * k - 6, 0.5 * k - 6);
        // moss / weather stains along the top of some blocks
        if (b.moss > 0.82) { ctx.fillStyle = 'rgba(96,120,70,0.35)'; ctx.fillRect(x + 3, y + 3, b.w * k - 6, 5 + r() * 6); }
        if (b.chip > 0.85) { ctx.fillStyle = 'rgba(40,40,46,0.18)'; ctx.beginPath(); ctx.arc(x + b.w * k * r(), y + 10 + r() * 30, 4 + r() * 8, 0, 7); ctx.fill(); }
      }
    }));
    grain(ctx, w, h, r, 0.07, size * 16);
    // streaks from rain
    for (let i = 0; i < 30; i++) { ctx.fillStyle = 'rgba(60,62,70,0.06)'; ctx.fillRect(r() * w, r() * h, 2 + r() * 4, 20 + r() * 80); }
  });
  const normal = normalFrom(scene, 'masonryN', size, size, (g, w, h) => {
    g.fillStyle = '#202020'; g.fillRect(0, 0, w, h);
    lay.forEach((blocks, row) => blocks.forEach((b) => {
      for (const off of [0, -4, 4]) {
        const x = (b.x + off) * k, y = row * 0.5 * k;
        g.fillStyle = '#909090'; g.fillRect(x + 2, y + 2, b.w * k - 4, 0.5 * k - 4);
        g.fillStyle = '#d0d0d0'; g.fillRect(x + 6, y + 6, b.w * k - 12, 0.5 * k - 12);
      }
    }));
    const r = rng(seed + 7);
    for (let i = 0; i < size * 6; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.15})`; g.fillRect(r() * w, r() * h, 2, 2); }
  }, 3);
  return { albedo, normal };
}

// ---- flagstones for ledge tops (2 m tile)
export function flagstone(scene, size = 512, base = '#9A9EA6', seed = 5) {
  const c0 = hex(base), r0 = rng(seed);
  const cells = [];
  for (let y = 0; y < 4; y++) { let x = r0() * 0.3; while (x < 1) { const w = 0.22 + r0() * 0.25; cells.push({ x, y: y / 4, w, h: 0.25, t: r0() }); x += w; } }
  const albedo = make(scene, 'flag', size, size, (ctx, w, h) => {
    ctx.fillStyle = rgb(c0, 0.7); ctx.fillRect(0, 0, w, h);
    const r = rng(seed + 2);
    for (const c of cells) for (const off of [0, -1, 1]) {
      const lum = 0.92 + c.t * 0.18;
      ctx.fillStyle = rgb(c0, lum);
      ctx.fillRect((c.x + off) * w + 3, c.y * h + 3, c.w * w - 6, c.h * h - 6);
      ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect((c.x + off) * w + 3, c.y * h + 3, c.w * w - 6, 6);
    }
    grain(ctx, w, h, r, 0.08, size * 14);
  });
  const normal = normalFrom(scene, 'flagN', size, size, (g, w, h) => {
    g.fillStyle = '#303030'; g.fillRect(0, 0, w, h);
    for (const c of cells) for (const off of [0, -1, 1]) { g.fillStyle = '#b0b0b0'; g.fillRect((c.x + off) * w + 3, c.y * h + 3, c.w * w - 6, c.h * h - 6); }
  }, 2.5);
  return { albedo, normal };
}

// ---- oak planks running along the uv V axis (1 m wide tile, 4 boards)
export function oak(scene, size = 256, base = '#8A5A33', seed = 9) {
  const c0 = hex(base);
  const albedo = make(scene, 'oak', size, size * 2, (ctx, w, h) => {
    const r = rng(seed);
    for (let b = 0; b < 4; b++) {
      const x = b * w / 4, lum = 0.85 + r() * 0.3;
      ctx.fillStyle = rgb(c0, lum); ctx.fillRect(x, 0, w / 4, h);
      for (let i = 0; i < 26; i++) { // grain lines
        const gx = x + r() * w / 4; ctx.strokeStyle = rgb(c0, lum * (0.7 + r() * 0.2), 0.5); ctx.lineWidth = 1 + r() * 1.5;
        ctx.beginPath(); ctx.moveTo(gx, 0); for (let y = 0; y <= h; y += 16) ctx.lineTo(gx + Math.sin(y * 0.02 + i) * 2.5, y); ctx.stroke();
      }
      if (r() > 0.4) { ctx.fillStyle = rgb(c0, 0.55, 0.8); ctx.beginPath(); ctx.ellipse(x + w / 8, r() * h, 5, 9, 0, 0, 7); ctx.fill(); }
      ctx.fillStyle = 'rgba(30,18,10,0.85)'; ctx.fillRect(x, 0, 3, h); // gap
      const seam = r() * h; ctx.fillRect(x, seam, w / 4, 3);
      ctx.fillStyle = '#2c2c30'; for (const yy of [seam - 12, seam + 14]) { ctx.beginPath(); ctx.arc(x + 12, yy, 3.5, 0, 7); ctx.arc(x + w / 4 - 12, yy, 3.5, 0, 7); ctx.fill(); }
    }
    grain(ctx, w, h, r, 0.06, 3000);
  });
  return { albedo };
}

export function sandstone(scene, size = 256, seed = 13) {
  const albedo = make(scene, 'sand', size, size, (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = '#C9A877'; ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 400; i++) { ctx.fillStyle = `rgba(${150 + r() * 60},${110 + r() * 50},${70 + r() * 30},0.15)`; ctx.fillRect(r() * w, r() * h, 6 + r() * 30, 2 + r() * 6); }
    ctx.strokeStyle = 'rgba(70,45,25,0.8)'; ctx.lineWidth = 2.5;
    for (let c = 0; c < 6; c++) { // cracks
      let x = r() * w, y = r() * h; ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 8; s++) { x += (r() - 0.5) * 50; y += (r() - 0.3) * 40; ctx.lineTo(x, y); }
      ctx.stroke();
    }
    grain(ctx, w, h, r, 0.08, 4000);
  });
  return { albedo };
}

export function metal(scene, base = '#B07A3A', seed = 17, patina = true) {
  const c0 = hex(base);
  return make(scene, 'metal' + base, 128, 128, (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = rgb(c0); ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 200; i++) { ctx.fillStyle = rgb(c0, 0.8 + r() * 0.4, 0.3); ctx.fillRect(0, r() * h, w, 1); }
    if (patina) for (let i = 0; i < 18; i++) { ctx.fillStyle = 'rgba(80,150,130,0.18)'; ctx.beginPath(); ctx.arc(r() * w, r() * h, 4 + r() * 12, 0, 7); ctx.fill(); }
  });
}

// ---- heraldic cloth (banners). charge: 'tower' | 'sun' | 'key' | 'crown' | 'chevron' | 'bell' | 'cloud' | 'gear'
export function heraldry(scene, field = '#2D4C9C', metalC = '#D9A441', charge = 'tower', name = 'banner', w = 256, h = 512) {
  return make(scene, name, w, h, (ctx) => {
    ctx.fillStyle = field; ctx.fillRect(0, 0, w, h);
    // weave
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = 'rgba(255,255,255,0.035)'; ctx.fillRect(0, y, w, 1); }
    for (let x = 0; x < w; x += 3) { ctx.fillStyle = 'rgba(0,0,0,0.04)'; ctx.fillRect(x, 0, 1, h); }
    // border + stitching
    ctx.strokeStyle = metalC; ctx.lineWidth = 12; ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.setLineDash([6, 5]); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(255,240,200,0.7)'; ctx.strokeRect(28, 28, w - 56, h - 56); ctx.setLineDash([]);
    drawCharge(ctx, charge, w / 2, h * 0.42, w * 0.32, metalC);
  }, { clamp: true });
}

export function drawCharge(ctx, charge, cx, cy, s, col) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = col; ctx.strokeStyle = col;
  if (charge === 'tower') {
    ctx.fillRect(-s * 0.45, -s * 0.5, s * 0.9, s * 1.2);
    for (let i = -2; i <= 2; i++) if (i % 2 === 0) ctx.fillRect(i * s * 0.2 - s * 0.1, -s * 0.72, s * 0.2, s * 0.25);
    ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.arc(0, s * 0.45, s * 0.2, Math.PI, 0); ctx.rect(-s * 0.2, s * 0.45, s * 0.4, s * 0.25); ctx.fill();
  } else if (charge === 'sun') {
    ctx.beginPath(); ctx.arc(0, 0, s * 0.42, 0, 7); ctx.fill();
    for (let i = 0; i < 12; i++) { ctx.save(); ctx.rotate(i * Math.PI / 6); ctx.beginPath(); ctx.moveTo(-s * 0.1, s * 0.5); ctx.lineTo(0, s * 0.85); ctx.lineTo(s * 0.1, s * 0.5); ctx.fill(); ctx.restore(); }
  } else if (charge === 'key') {
    ctx.lineWidth = s * 0.16; ctx.beginPath(); ctx.arc(0, -s * 0.5, s * 0.28, 0, 7); ctx.stroke();
    ctx.fillRect(-s * 0.08, -s * 0.25, s * 0.16, s * 1.1); ctx.fillRect(0, s * 0.55, s * 0.32, s * 0.12); ctx.fillRect(0, s * 0.3, s * 0.24, s * 0.12);
  } else if (charge === 'crown') {
    ctx.beginPath(); ctx.moveTo(-s * 0.6, s * 0.35); ctx.lineTo(-s * 0.6, -s * 0.3); ctx.lineTo(-s * 0.3, s * 0.05); ctx.lineTo(0, -s * 0.5); ctx.lineTo(s * 0.3, s * 0.05); ctx.lineTo(s * 0.6, -s * 0.3); ctx.lineTo(s * 0.6, s * 0.35); ctx.closePath(); ctx.fill();
    for (const x of [-0.6, 0, 0.6]) { ctx.beginPath(); ctx.arc(x * s, (x === 0 ? -0.55 : -0.35) * s, s * 0.1, 0, 7); ctx.fill(); }
    ctx.fillRect(-s * 0.62, s * 0.4, s * 1.24, s * 0.16);
  } else if (charge === 'chevron') {
    ctx.beginPath(); ctx.moveTo(-s * 0.8, s * 0.5); ctx.lineTo(0, -s * 0.35); ctx.lineTo(s * 0.8, s * 0.5); ctx.lineTo(s * 0.8, s * 0.85); ctx.lineTo(0, 0); ctx.lineTo(-s * 0.8, s * 0.85); ctx.closePath(); ctx.fill();
  } else if (charge === 'bell') {
    ctx.beginPath(); ctx.moveTo(-s * 0.55, s * 0.45); ctx.quadraticCurveTo(-s * 0.45, -s * 0.6, 0, -s * 0.6); ctx.quadraticCurveTo(s * 0.45, -s * 0.6, s * 0.55, s * 0.45); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(0, s * 0.55, s * 0.13, 0, 7); ctx.fill();
  } else if (charge === 'gear') {
    for (let i = 0; i < 10; i++) { ctx.save(); ctx.rotate(i * Math.PI / 5); ctx.fillRect(-s * 0.1, -s * 0.72, s * 0.2, s * 0.3); ctx.restore(); }
    ctx.beginPath(); ctx.arc(0, 0, s * 0.5, 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.arc(0, 0, s * 0.18, 0, 7); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  } else if (charge === 'cloud') {
    for (const [x, y, rr] of [[-0.35, 0.1, 0.3], [0, -0.1, 0.38], [0.38, 0.1, 0.28], [0, 0.2, 0.3]]) { ctx.beginPath(); ctx.arc(x * s, y * s, rr * s, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

// ---- coin face: a gold crown with rim
export function coinFace(scene) {
  return make(scene, 'coin', 128, 128, (ctx, w) => {
    const g = ctx.createRadialGradient(w * 0.4, w * 0.35, 4, w / 2, w / 2, w / 2);
    g.addColorStop(0, '#FFE9A6'); g.addColorStop(0.6, '#E3B04B'); g.addColorStop(1, '#A8741F');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    ctx.strokeStyle = '#8C5E17'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(w / 2, w / 2, w / 2 - 8, 0, 7); ctx.stroke();
    ctx.strokeStyle = '#FFF1C4'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(w / 2, w / 2, w / 2 - 13, 0, 7); ctx.stroke();
    drawCharge(ctx, 'crown', w / 2 + 1, w / 2 + 3, w * 0.3, '#8C5E17');
    drawCharge(ctx, 'crown', w / 2, w / 2 + 1, w * 0.3, '#FFE7A0');
  }, { clamp: true });
}

// ---- the valley seen from above: patchwork fields, hedges, a river, a road and woods
export function valley(scene, size = 1024, seed = 21) {
  return make(scene, 'valley', size, size, (ctx, w, h) => {
    const r = rng(seed);
    ctx.fillStyle = '#7FA65A'; ctx.fillRect(0, 0, w, h);
    const cols = ['#8DB565', '#A7C46E', '#C9C27A', '#6E9A4E', '#B4B266', '#93B86C', '#D2B871'];
    // fields: jittered grid rotated in patches
    for (let i = 0; i < 260; i++) {
      const cx = r() * w, cy = r() * h, fw = 30 + r() * 80, fh = 20 + r() * 60, a = r() * Math.PI;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(a);
      ctx.fillStyle = cols[(r() * cols.length) | 0]; ctx.fillRect(-fw / 2, -fh / 2, fw, fh);
      ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
      for (let s = -fw / 2; s < fw / 2; s += 4) { ctx.beginPath(); ctx.moveTo(s, -fh / 2); ctx.lineTo(s, fh / 2); ctx.stroke(); }
      ctx.strokeStyle = 'rgba(50,80,40,0.7)'; ctx.lineWidth = 2.5; ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
      ctx.restore();
    }
    // woods
    for (let i = 0; i < 900; i++) {
      const cx = (r() < 0.5 ? r() * w * 0.3 : w * 0.65 + r() * w * 0.35), cy = r() * h;
      ctx.fillStyle = `rgba(${40 + r() * 30},${80 + r() * 30},${40 + r() * 20},0.9)`; ctx.beginPath(); ctx.arc(cx, cy, 3 + r() * 6, 0, 7); ctx.fill();
    }
    // river
    ctx.strokeStyle = '#6FB2D6'; ctx.lineWidth = 16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0, h * 0.7); for (let x = 0; x <= w; x += 32) ctx.lineTo(x, h * 0.7 + Math.sin(x * 0.012) * 70 + Math.sin(x * 0.031) * 20); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 3; ctx.stroke();
    // road
    ctx.strokeStyle = '#D9C9A0'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(w / 2, h / 2); for (let y = h / 2; y >= 0; y -= 32) ctx.lineTo(w / 2 + Math.sin(y * 0.02) * 60, y); ctx.stroke();
    // a lawn around the tower foot
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.045);
    g.addColorStop(0, '#7FB257'); g.addColorStop(0.7, '#7FB257'); g.addColorStop(1, 'rgba(127,178,87,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
}

// ---- far hills strip (alpha), wraps around a big cylinder
export function hills(scene, seed = 31) {
  return make(scene, 'hills', 2048, 256, (ctx, w, h) => {
    const r = rng(seed);
    const layer = (col, base, amp, f) => {
      ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(0, h);
      const ph = r() * 10;
      for (let x = 0; x <= w; x += 8) ctx.lineTo(x, h * base - (Math.sin(x * f + ph) * 0.5 + 0.5) * amp - Math.sin(x * f * 3.1 + ph) * amp * 0.25);
      ctx.lineTo(w, h); ctx.fill();
    };
    layer('#B9D3E6', 0.55, 70, Math.PI * 2 * 3 / w);
    layer('#A3C4D8', 0.75, 60, Math.PI * 2 * 5 / w);
    layer('#8FB39A', 0.95, 40, Math.PI * 2 * 9 / w);
  }, { alpha: true });
}

// ---- soft cloud puff with a shaded underside
export function cloudPuff(scene) {
  return make(scene, 'cloud', 256, 256, (ctx, w, h) => {
    const r = rng(41);
    ctx.clearRect(0, 0, w, h);
    const blobs = [];
    for (let i = 0; i < 14; i++) blobs.push([w * (0.22 + r() * 0.56), h * (0.42 + r() * 0.2), w * (0.1 + r() * 0.14)]);
    for (const [x, y, rad] of blobs) {
      const g = ctx.createRadialGradient(x - rad * 0.3, y - rad * 0.4, rad * 0.1, x, y, rad);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.7, 'rgba(236,243,250,0.95)'); g.addColorStop(1, 'rgba(210,225,240,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    }
    // flatten the base with a blue-grey shade
    const sh = ctx.createLinearGradient(0, h * 0.45, 0, h * 0.75);
    sh.addColorStop(0, 'rgba(170,190,215,0)'); sh.addColorStop(1, 'rgba(160,182,210,0.55)');
    ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = sh; ctx.fillRect(0, 0, w, h); ctx.globalCompositeOperation = 'source-over';
  }, { alpha: true, clamp: true });
}

export function sparkle(scene) {
  return make(scene, 'sparkle', 64, 64, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,240,1)'); g.addColorStop(0.25, 'rgba(255,230,160,0.8)'); g.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(w / 2 - 1, 4, 2, w - 8); ctx.fillRect(4, w / 2 - 1, w - 8, 2);
  }, { alpha: true, clamp: true });
}
export function dust(scene) {
  return make(scene, 'dust', 64, 64, (ctx, w) => {
    const g = ctx.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, w);
  }, { alpha: true, clamp: true });
}
export function streak(scene) {
  return make(scene, 'streak', 128, 16, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.9)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, h / 2 - 2, w, 4);
  }, { alpha: true, clamp: true });
}

// tabard for the squire (front panel with a charge)
export function tabard(scene, skin) {
  return make(scene, 'tabard-' + skin.id, 128, 128, (ctx, w, h) => {
    ctx.fillStyle = skin.tabard; ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 3) { ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.fillRect(0, y, w, 1); }
    ctx.strokeStyle = skin.trim; ctx.lineWidth = 8; ctx.strokeRect(4, 4, w - 8, h - 8);
    drawCharge(ctx, skin.charge, w / 2, h * 0.5, w * 0.26, skin.trim);
  }, { clamp: true });
}
