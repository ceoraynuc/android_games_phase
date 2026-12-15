// Pure layout of everything solid that is NOT a numbered platform: the broken skirt of lower basalt
// columns around each stack, waystone steles, chapter shrines, sweeper pillars, the level-1 camp
// wreck, the temple colonnades and the Sea Gate. No Babylon.js here: world.js draws these exact
// shapes and course.js turns them into colliders, so every solid thing you can see is also solid
// in the game and in the Node level simulation (tools/sim-levels.mjs).

export function hash(n) { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
export function rng(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const KIND = (p) => (p.elevator ? 'elevator' : p.slider ? 'slider' : p.type);
export const FIXED_KINDS = ['static', 'start', 'checkpoint', 'spinner', 'pusher', 'bounce', 'finish'];

// Column layout of a basalt stack (x, y = walk height, z, footprint w × d, columns down to `bot`).
// The order of random draws is the one the original mesh code used, so the look is unchanged.
export function stackLayout(x, y, z, w, d, bot, seed, opts = {}) {
  const r = rng(seed);
  const R = opts.R || Math.max(0.5, Math.min(0.78, Math.min(w, d) / 4.2));
  const dx = Math.sqrt(3) * R, dz = 1.5 * R;
  const nx = Math.max(1, Math.round(w / dx)), nz = Math.max(1, Math.round((d - 0.5 * R) / dz));
  const sx = w / nx, sz = d / Math.max(1, nz);
  const cols = [], skirt = [];
  let k = 0;
  for (let j = 0; j < nz; j++) {
    const off = (j % 2) * 0.5;
    const n = off ? nx - 1 : nx;
    for (let i = 0; i < n; i++) {
      const cx = x - w / 2 + sx * (i + 0.5 + off), cz = z - d / 2 + sz * (j + 0.5);
      const rr = Math.min(sx / Math.sqrt(3), sz / 1.5) * 1.02;
      const top = opts.vary ? y - r() * opts.vary : y - (opts.flat ? 0 : r() * 0.03);
      cols.push({ cx, cz, R: rr * 0.985, top, bot: bot - r() * 1.5, seed: seed * 31 + k++ });
    }
    if (off) for (const ex of [x - w / 2 + sx * 0.25, x + w / 2 - sx * 0.25]) {
      const top = opts.vary ? y - r() * opts.vary : y - r() * 0.03;
      cols.push({ cx: ex, cz: z - d / 2 + sz * (j + 0.5), R: Math.min(sx / Math.sqrt(3), sz / 1.5) * 0.6, top, bot: bot - r(), seed: seed * 31 + k++ });
    }
  }
  // a broken skirt of lower columns around walkable stacks, so the outline is never a clean rectangle
  if (!opts.vary && opts.skirt !== false) {
    const per = 2 * (w + d), n = Math.max(2, Math.round(per / (R * 2.6)));
    for (let s2 = 0; s2 < n; s2++) {
      if (r() < 0.35) continue;
      const u = (s2 + r() * 0.6) / n * per;
      let px, pz;
      if (u < w) { px = x - w / 2 + u; pz = z - d / 2; } else if (u < w + d) { px = x + w / 2; pz = z - d / 2 + (u - w); } else if (u < 2 * w + d) { px = x + w / 2 - (u - w - d); pz = z + d / 2; } else { px = x - w / 2; pz = z + d / 2 - (u - 2 * w - d); }
      const rr = R * (0.55 + r() * 0.35);
      const ox = px < x - w / 2 + 0.01 ? -1 : px > x + w / 2 - 0.01 ? 1 : 0, oz = pz < z - d / 2 + 0.01 ? -1 : pz > z + d / 2 - 0.01 ? 1 : 0;
      const top = y - 0.7 - r() * 1.3;
      skirt.push({ cx: px + ox * rr * 0.9, cz: pz + oz * rr * 0.9, R: rr, top, bot: bot - r(), seed: seed * 37 + k++ });
    }
  }
  return { cols, skirt };
}

// How each walkable platform is drawn (shared by world.js and the colliders below).
export function platformLooks(level) {
  const P = level.platforms, all = P.concat(level.extras || []);
  const ch = level.chapter || 1;
  const bot = level.lavaStart - 3;
  const out = [];
  all.forEach((p, i) => {
    const k = KIND(p);
    if (!(FIXED_KINDS.includes(k) || (p.extra && i >= P.length))) return;
    const top = p.y + p.h / 2;
    const seed = Math.floor(p.seed * 1e6) + i * 13;
    const temple = ch === 3 && (k === 'static' || k === 'checkpoint') && hash(seed) < 0.55;
    const R = k === 'start' || k === 'finish' ? 0.62 : undefined;
    out.push({ i, p, k, top, seed, temple, bot, stack: temple
      ? { x: p.x, y: top - 0.55, z: p.z, w: p.w * 0.9, d: p.d * 0.9, opts: { R: 0.6, skirt: false } }
      : { x: p.x, y: top, z: p.z, w: p.w, d: p.d, opts: { R } } });
  });
  return out;
}

export const waystoneAt = (p) => ({ x: p.x + p.w / 2 - 0.9, z: p.z + p.d / 2 - 0.9 });

// chapter I beacon cairn: four stacked stones (x, z offsets, width, height), bowl on top
export function cairnLayout(p, top) {
  const r = rng(p.seed * 1e5);
  const x = p.x, z = p.z + 1.6;
  let y = top;
  const stones = [];
  for (let k = 0; k < 4; k++) {
    const w = 1.6 - k * 0.28; const h = 0.45 + r() * 0.15;
    const sx = x + (r() - 0.5) * 0.15, sz = z + (r() - 0.5) * 0.15;
    stones.push({ x: sx, yTop: y + h, z: sz, w, h, d: w * 0.9 });
    y += h;
  }
  return { x, z, stones, bowlY: y };
}

// chapter III colonnades beside the route: a stack base, a slab, a pillar (broken or with a capital)
export function colonnadeLayout(level) {
  const P = level.platforms;
  const z0 = -40, z1 = P[P.length - 1].z + 70;
  const r = rng(level.num * 7717 + 11);
  const out = [];
  for (let z = z0 + 10; z < z1 - 20; z += 13 + r() * 6) {
    for (const side of [-1, 1]) {
      if (r() < 0.25) continue;
      const x = side * (9 + r() * 4);
      const baseY = 0.5 + (z / Math.max(1, z1)) * (P[P.length - 1].y) * 0.8;
      const broken = r();
      const h = broken < 0.4 ? 2 + r() * 2.5 : 6.5;
      out.push({ x, z, side, baseY, broken, h });
    }
  }
  return out;
}

// Every solid prop as a collider: {shape: 'cyl', x, z, r, y0, y1} or {shape: 'box', x, z, hx, hz, y0, y1}
export function propColliders(level) {
  const ch = level.chapter || 1;
  const P = level.platforms;
  const out = [];
  const cyl = (x, z, r, y0, y1, tag) => out.push({ shape: 'cyl', x, z, r, y0, y1, tag });
  const box = (x, z, hx, hz, y0, y1, tag) => out.push({ shape: 'box', x, z, hx, hz, y0, y1, tag });
  for (const L of platformLooks(level)) {
    const { p, k, top } = L;
    const s = L.stack;
    // skirt columns (hexagons: use the inscribed radius so the collider never sticks out of the rock)
    const lay = stackLayout(s.x, s.y, s.z, s.w, s.d, L.bot, L.seed, s.opts);
    for (const c of lay.skirt) cyl(c.cx, c.cz, c.R * 0.9, c.bot, c.top, 'skirt');
    if (k === 'checkpoint') { const w = waystoneAt(p); box(w.x, w.z, 0.3, 0.3, top, top + 2.05, 'waystone'); }
    if (k === 'spinner') cyl(p.x, p.z, 0.46, top, top + 1.25, 'pillar');
    if (k === 'finish' && level.num !== 30) {
      if (ch === 1) {
        const c = cairnLayout(p, top);
        for (const st of c.stones) box(st.x, st.z, st.w / 2, st.d / 2, st.yTop - st.h, st.yTop, 'cairn');
        cyl(c.x, c.z, 0.8, c.bowlY, c.bowlY + 0.55, 'cairn');
      } else if (ch === 2) {
        for (const sx of [-1, 1]) cyl(p.x + sx * 3.2, p.z + 2.6, 0.66, top - 0.5, top + 6.5, 'gate');
      } else {
        const x = p.x, z = p.z + 1.6;
        for (let j = 0; j < 3; j++) box(x, z + 1 + j * 0.5, (5.2 - j * 1.2) / 2, (3.2 - j * 0.6) / 2, top, top + 0.3 * (j + 1), 'altar');
        for (const sx of [-1, 1]) cyl(x + sx * 3.3, z + 1.6, 0.62, top, top + 3.2, 'guardian');
      }
    }
    if (k === 'start' && level.num === 1) {
      box(p.x - 2.6, p.z - 2.4, 0.35, 0.25, top, top + 0.5, 'crate');
      box(p.x - 2.05, p.z - 3.05, 0.25, 0.23, top, top + 0.36, 'crate');
      box(p.x + 1.95, p.z - 2.3, 0.95, 0.75, top, top + 0.75, 'tent');
    }
  }
  if (ch === 1) {
    const mid = P[Math.floor(P.length / 2)];
    for (const sx of [-1, 1]) cyl(mid.x + sx * 8.5, mid.z + 0.5, 1.6, level.lavaStart - 3, mid.y + 15, 'seagate');
  }
  if (ch === 3) {
    for (const c of colonnadeLayout(level)) {
      box(c.x, c.z, 1.5, 1.5, level.lavaStart - 3, c.baseY + 0.4, 'colonnade');
      cyl(c.x, c.z, 0.62, c.baseY + 0.4, c.baseY + 0.4 + c.h + (c.broken >= 0.4 ? 0.5 : 0), 'colonnade');
    }
  }
  return out;
}
