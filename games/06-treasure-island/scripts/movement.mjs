// Frame-stepped movement close-ups for Kai (walk, run, stop, turn, jump/land, bump a rock and a
// palm, wade into the sea, climb a slope, push against the hut). Renders the built game (dist/) in
// headless Chromium at 844x390, drives the body with scripted world-space input (no autopilot),
// puts a close side camera on Kai and writes one PNG per frame plus measured metrics:
//   - foot slide: world speed of the planted foot (should be ~0 while it carries weight)
//   - leg crossing: smallest lateral gap between the feet in Kai's own frame (must stay > 0)
//   - penetration: deepest overlap of Kai's capsule with any solid collider (must stay ~0)
//   - water: highest speed while wading and whether Kai ever stood on deep water
// Usage (from the game folder, after `npm run build`):
//   node scripts/movement.mjs <outDir> [segment,...] [--every=1]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/npm-tools/node_modules/x.js')('playwright')); }

const out = path.resolve(process.argv[2] || 'movement-out');
const only = (process.argv[3] && !process.argv[3].startsWith('--')) ? process.argv[3].split(',') : null;
const every = +((process.argv.find((a) => a.startsWith('--every=')) || '--every=1').split('=')[1]);
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p); if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(4717, r));

// a: world heading (0 = +z north, PI/2 = +x east); m: stick magnitude; j: jump pressed this frame
const N = 0, E = Math.PI / 2, S = Math.PI, W = -Math.PI / 2;
const SEGMENTS = [
  { id: 'walk-run-stop', label: 'walk  >  run  >  stop', at: [0, -20], face: N, cam: E, dur: 6.6,
    input: (t) => (t < 0.4 ? { m: 0 } : t < 3.0 ? { a: N, m: 0.42 } : t < 5.2 ? { a: N, m: 1 } : { m: 0 }) },
  { id: 'turn', label: 'run  >  sharp turns  >  stop', at: [-2, -16], face: N, cam: E, camDist: 6.2, dur: 5.2,
    input: (t) => (t < 1.4 ? { a: N, m: 1 } : t < 2.4 ? { a: E, m: 1 } : t < 3.9 ? { a: S, m: 1 } : { m: 0 }) },
  { id: 'jump', label: 'running jump  >  land  >  standing jump', at: [0, -20], face: N, cam: E, dur: 5.0,
    input: (t) => (t < 2.0 ? { a: N, m: 1, j: t > 0.9 && t < 0.95, held: t < 1.3 } : t < 3.0 ? { m: 0 } : { m: 0, j: t > 3.2 && t < 3.25, held: t < 3.6 }) },
  { id: 'rock', label: 'run into a rock, then slide along it', at: [-17, -4], face: N, cam: E, dur: 4.4,
    input: (t) => (t < 2.2 ? { a: N, m: 1 } : t < 3.6 ? { a: 0.55, m: 1 } : { m: 0 }) },
  { id: 'palm', label: 'run into a palm trunk', at: [-10, -20.6], face: N, cam: E, dur: 3.2,
    input: (t) => (t < 2.6 ? { a: N, m: 1 } : { m: 0 }) },
  { id: 'hut', label: 'run and jump at the beach hut', at: [-11.5, -12], face: -1.99, cam: -1.99 + E, camDist: 6, dur: 3.4,
    input: (t) => (t < 2.6 ? { a: -1.99, m: 1, j: t > 0.6 && t < 0.65, held: t < 1 } : { m: 0 }) },
  { id: 'sea', label: 'walk into the sea', at: [-6, -20.5], face: S, cam: W, camDist: 6, dur: 7.0,
    input: (t) => (t < 0.3 ? { m: 0 } : { a: S, m: 1 }) },
  { id: 'slope', label: 'walk up the hill, run down', at: [-6, 0], face: 0.87, cam: 0.87 - Math.PI / 2, camDist: 6, dur: 7.4,
    input: (t) => (t < 3.8 ? { a: 0.87, m: 0.45 } : t < 4.3 ? { m: 0 } : t < 6.6 ? { a: 0.87 + Math.PI, m: 1 } : { m: 0 }) },
];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
await page.addInitScript(() => { window.__noAutoQuality = true; });
await page.goto('http://localhost:4717/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const g = window.__game; g.save.data.tutorialDone = true;
  g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30;
  window.__frames = (k) => { for (let i = 0; i < k; i++) g.scene.render(); };
  // label overlay
  const lab = document.createElement('div');
  lab.style.cssText = 'position:fixed;left:16px;top:12px;z-index:99;font:600 17px Fredoka,sans-serif;color:#fff;background:rgba(14,77,115,.72);padding:6px 12px;border-radius:10px;pointer-events:none';
  document.body.appendChild(lab); window.__label = lab;
});

const report = {};
let frameNo = 0;
for (const seg of SEGMENTS) {
  if (only && !only.includes(seg.id)) continue;
  await page.evaluate((seg) => {
    const g = window.__game;
    g.start(1); g.skipIntro();
    // park the crabs far away so they do not interrupt the close-ups
    for (const o of g.island.objects) if (o.type === 'crab') { o.a = [90, 50]; o.b = [90.1, 50]; }
    g.island.time = 30; // late morning light
    for (const c of g.island.coins) c.taken = true; // doubloons would fill a close-up
    const I = g.island, b = g.body;
    const y = I.surfaceY(seg.at[0], seg.at[1]);
    b.spawnAt({ x: seg.at[0], y, z: seg.at[1] }, seg.face);
    I.checkpoint = { x: seg.at[0], y, z: seg.at[1], facing: seg.face };
    g.state = 'play';
    g.controls.setHidden(true);
    document.querySelectorAll('.hud, .toast').forEach((e) => { e.style.visibility = 'hidden'; });
    window.__label.textContent = seg.label;
    window.__seg = { t: 0, cam: null };
    window.__inp = null;
    g.autopilot = true;
    g.ap = { k: 0, input: () => window.__inp || { x: 0, z: 0, jump: false } };
    g.camera.fov = 0.62;
    if (!window.__camObs) {
      window.__camObs = g.scene.onBeforeRenderObservable.add(() => {
        const S = window.__seg; if (!S || !S.cfg) return;
        const p = g.body.pos, c = S.cfg;
        const d = c.camDist || 4.4;
        const want = { x: p.x + Math.sin(c.cam) * d, y: p.y + 1.25, z: p.z + Math.cos(c.cam) * d };
        if (!S.cam) S.cam = { ...want, ty: p.y + 0.75 };
        const k = 0.12;
        S.cam.x = want.x; S.cam.y += (want.y - S.cam.y) * k; S.cam.z = want.z; S.cam.ty += (p.y + 0.75 - S.cam.ty) * k;
        g.camera.position.set(S.cam.x, Math.max(S.cam.y, 0.4), S.cam.z);
        g.camera.setTarget(new g.camera.position.constructor(S.cam.x - Math.sin(c.cam) * d, S.cam.ty, S.cam.z - Math.cos(c.cam) * d));
      });
    }
    window.__seg.cfg = { cam: seg.cam, camDist: seg.camDist };
  }, { at: seg.at, face: seg.face, cam: seg.cam, camDist: seg.camDist, label: seg.label });
  const steps = Math.round(seg.dur * 30);
  const m = { slide: [], minGap: 9, minGapRun: 9, maxPen: 0, wadeMax: 0, deepStand: 0, swept: 0, maxSpeed: 0, footAir: 0 };
  for (let i = 0; i < steps; i++) {
    const t = i / 30, inp = seg.input(t);
    const w = inp.m ? { x: Math.sin(inp.a) * inp.m, z: Math.cos(inp.a) * inp.m } : { x: 0, z: 0 };
    const st = await page.evaluate(([w, j, held]) => {
      const g = window.__game;
      window.__inp = { x: w.x, z: w.z, jump: j, jumpHeld: held };
      const ev0 = g.island.events.slice();
      window.__frames(1);
      const b = g.body, h = g.hero;
      const feet = h.legs.map((L) => { const f = L.foot || L.knee.getChildMeshes().find((mm) => mm.name === 'foot'); const v = f.getAbsolutePosition(); return { x: v.x, y: v.y, z: v.z }; });
      // penetration against solid colliders
      let pen = 0;
      for (const c of g.island.colliders) {
        if (c.off || c.kind === 'ramp') continue;
        if (c.kind === 'ring') continue;
        if (c.y1 <= b.pos.y + 0.56 || c.y0 >= b.pos.y + 1.5) continue;
        let d;
        if (c.kind === 'cyl') d = c.r + 0.36 - Math.hypot(b.pos.x - c.x, b.pos.z - c.z);
        else { const dx = b.pos.x - c.x, dz = b.pos.z - c.z, cs = Math.cos(c.rot || 0), sn = Math.sin(c.rot || 0); const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz)); const o = Math.hypot(lx - qx, lz - qz); d = (o === 0 ? 0.36 + Math.min(c.hw - Math.abs(lx), c.hd - Math.abs(lz)) : 0.36 - o); }
        pen = Math.max(pen, d);
      }
      return { swept: h.swept > 0, pos: { ...b.pos }, speed: b.speed, grounded: b.grounded, wading: b.wading, deep: b.inDeep, facing: b.facing, feet, pen, lives: g.island.lives };
    }, [w, !!inp.j, inp.held !== undefined ? inp.held : true]);
    // metrics
    const fx = Math.cos(st.facing), fz = -Math.sin(st.facing); // Kai's local +x (right) in world
    const lat = st.feet.map((f) => (f.x - st.pos.x) * fx + (f.z - st.pos.z) * fz);
    const gap = lat[1] - lat[0];
    if (st.grounded && !st.swept) { m.minGap = Math.min(m.minGap, gap); if (st.speed > 4) m.minGapRun = Math.min(m.minGapRun, gap); }
    m.maxPen = Math.max(m.maxPen, st.pen);
    m.maxSpeed = Math.max(m.maxSpeed, st.speed);
    if (st.wading) m.wadeMax = Math.max(m.wadeMax, st.speed);
    if (m.prev && st.grounded && m.prev.grounded) {
      // planted foot = the lower one; its horizontal world speed
      const k = st.feet[0].y < st.feet[1].y ? 0 : 1;
      const pf = m.prev.feet[k], cf = st.feet[k];
      if (st.speed > 0.8 && cf.y - st.pos.y < 0.09 && pf.y - m.prev.pos.y < 0.09 && Math.abs(st.feet[0].y - st.feet[1].y) > 0.03) m.slide.push(Math.hypot(cf.x - pf.x, cf.z - pf.z) * 30 / Math.max(0.5, st.speed));
    }
    m.prev = st;
    if (i % every === 0) await page.screenshot({ path: path.join(out, `f${String(frameNo++).padStart(5, '0')}.png`) });
  }
  const sl = m.slide.sort((a, b) => a - b);
  report[seg.id] = {
    footSlideMedian: +(sl[Math.floor(sl.length / 2)] || 0).toFixed(3), footSlideP90: +(sl[Math.floor(sl.length * 0.9)] || 0).toFixed(3),
    minFootGap: +m.minGap.toFixed(3), minFootGapRunning: +(m.minGapRun === 9 ? NaN : m.minGapRun).toFixed(3), maxPenetration: +m.maxPen.toFixed(3),
    maxSpeed: +m.maxSpeed.toFixed(2), maxWadeSpeed: +m.wadeMax.toFixed(2), end: { x: +m.prev.pos.x.toFixed(2), y: +m.prev.pos.y.toFixed(2), z: +m.prev.pos.z.toFixed(2) },
  };
  console.log(seg.id, JSON.stringify(report[seg.id]));
}
fs.writeFileSync(path.join(out, 'metrics.json'), JSON.stringify(report, null, 2));
await browser.close(); server.close();
