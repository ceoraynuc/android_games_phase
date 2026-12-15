// Close-up movement test for Zain (Dec 15): idle -> calm walk -> run -> sharp turns -> stop -> jump in
// place -> landing -> run into the waystone (bump) -> running jumps across the real course.
// The game is frame-stepped at a fixed clock (software rendering is too slow for real time), a
// three-quarter camera follows Zain closely and every frame is saved, then encoded with ffmpeg.
// Also writes a per-frame trace and the foot-slide numbers (how far a planted foot moves).
// Usage: node scripts/movement-clip.mjs <outDir> [--name=after] [--dist=dist] [--fps=30] [--size=844x390] [--label=AFTER]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=').slice(1).join('=') : d; };
const dist = path.resolve(arg('dist', path.resolve(here, '..', 'dist')));
const out = path.resolve(process.argv[2] || 'movement-out');
const FPS = Number(arg('fps', 30));
const NAME = arg('name', 'after');
const LABEL = arg('label', NAME.toUpperCase());
const [W, H] = arg('size', '844x390').split('x').map(Number);
const GFX = arg('gfx', 'medium');
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const port = 4900 + Math.floor(Math.random() * 90);
await new Promise((r) => server.listen(port, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript((gfx) => {
  localStorage.setItem('lavaescape3d.save.v1', JSON.stringify({ unlocked: 30, tutorialDone: true, v4: true, storySeen: { opening: true, chapter1: true, chapter2: true, chapter3: true }, introSeen: Object.fromEntries([...Array(31).keys()].map((k) => [k, 1])), settings: { graphics: gfx, music: false, sfx: false, haptics: false } }));
}, GFX);
await page.goto(`http://localhost:${port}/index.html`);
await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
await page.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 120000 });
await page.waitForTimeout(800);

await page.evaluate(({ FPS, LABEL }) => {
  const g = window.__game;
  g.engine.stopRenderLoop();
  g.engine.getDeltaTime = () => 1000 / FPS;
  g.start(1);
  for (let i = 0; i < 400 && g.state !== 'playing'; i++) g.scene.render();
  const hide = () => document.querySelectorAll('.hud, .banner, .count, .tutorial, .controls, .touch, .hint, .toast, .popup').forEach((e) => { e.style.display = 'none'; });
  hide();
  const tag = document.createElement('div');
  tag.textContent = LABEL;
  tag.style.cssText = 'position:fixed;left:14px;top:10px;z-index:99999;font:700 18px/1 system-ui,sans-serif;letter-spacing:.08em;color:#fff;background:rgba(20,16,15,.72);padding:7px 11px;border-radius:4px';
  document.body.appendChild(tag);
  const cap = document.createElement('div');
  cap.style.cssText = 'position:fixed;left:14px;bottom:12px;z-index:99999;font:600 15px/1 system-ui,sans-serif;color:#fff;background:rgba(20,16,15,.6);padding:6px 10px;border-radius:4px';
  document.body.appendChild(cap);
  g.run.lavaWait = 9999; // keep the lava asleep for the test
  g.world.lavaY = -40;
  // scripted input timeline (seconds): [until, x, y, jump, sprint, caption, action]
  const T = [
    [0.05, 0, 0, 0, 0, 'idle', 'start'],
    [1.0, 0, 0, 0, 0, 'idle'],
    [3.4, 0, 0.42, 0, 0, 'calm walk (small stick push)'],
    [3.9, 1, 0, 0, 0, 'run + turn right'],
    [5.0, -1, 0, 0, 0, 'whip round, run left'],
    [5.5, 0, -1, 0, 0, 'turn'],
    [6.3, 0, 0, 0, 0, 'stop'],
    [6.35, 0, 0, 1, 0, 'jump in place'],
    [7.4, 0, 0, 0, 0, 'land'],
    [7.5, 0, 0, 0, 0, 'run into the waystone', 'tp'],
    [8.6, 0, 1, 0, 0, 'run into the waystone'],
    [9.2, 0, 0, 0, 0, 'bump'],
  ];
  g.__clipT = 0;
  g.autoplay = true;
  g.camYaw = 0;
  const auto = g.getAutoInput.bind(g);
  let tpDone = false;
  g.getAutoInput = () => {
    const t = g.__clipT;
    for (const [u, x, y, j, s, c, act] of T) if (t < u) {
      cap.textContent = c;
      if (act === 'start' && !g.__started) { g.__started = true; g.player.spawn({ x: 0, y: 0, z: -3.4 }); g.__cp = null; }
      if (act === 'tp' && !tpDone) {
        tpDone = true;
        const sd = g.world.course.solids[6]; // the first waystone island of level 1
        g.player.spawn({ x: sd.x + sd.hx - 0.9, y: sd.y + sd.hy, z: sd.z - 1.2 });
        g.run.curIdx = 6; g.run.lastGroundIdx = 6;
        g.__cp = null;
      }
      return { x, y, jump: !!j, sprint: !!s };
    }
    cap.textContent = 'running jumps';
    return auto();
  };
  g._look = () => {};
  // close three-quarter camera (fixed offset, gently smoothed), narrow FOV so the legs are big
  g._camera = function (dt) {
    const p = this.player.root.position;
    if (!this.__cp) this.__cp = p.clone();
    const k = 1 - Math.exp(-5 * dt);
    this.__cp.x += (p.x - this.__cp.x) * k; this.__cp.y += (p.y - this.__cp.y) * k; this.__cp.z += (p.z - this.__cp.z) * k;
    const c = this.__cp;
    this.camera.position.set(c.x + 4.6, c.y + 2.5, c.z - 2.6);
    this.camera.setTarget(new this.camera.position.constructor(c.x, c.y + 0.75, c.z + 0.3));
    this.camera.fov = 0.6;
  };
  g.scene.onBeforeRenderObservable.add(() => { g.__clipT += 1 / FPS; hide(); });
  window.__trace = [];
  g.scene.onAfterRenderObservable.add(() => {
    const P = g.player;
    const s = P.rig && P.rig.traceSample ? P.rig.traceSample() : null;
    window.__trace.push({ t: +g.__clipT.toFixed(3), x: +P.pos.x.toFixed(3), y: +P.pos.y.toFixed(3), z: +P.pos.z.toFixed(3), hs: +Math.hypot(P.vel.x, P.vel.z).toFixed(2), gr: P.grounded, w: Object.fromEntries(Object.entries(P.weights || {}).filter(([k]) => ['Idle', 'Walk', 'Jog', 'Sprint'].includes(k)).map(([k, v]) => [k, +v.toFixed(2)])), s });
  });
}, { FPS, LABEL });

const fdir = path.join(out, `frames-${NAME}`); fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir);
const SECS = Number(arg('secs', 13));
const N = Math.round(FPS * SECS);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => window.__game.scene.render());
  await page.screenshot({ path: path.join(fdir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 88 });
}
const trace = await page.evaluate(() => window.__trace);
fs.writeFileSync(path.join(out, `trace-${NAME}.json`), JSON.stringify(trace));
// foot slide: horizontal speed of a foot while it is planted (on the ground, both frames)
let slipSum = 0, slipN = 0, slipMax = 0;
const bins = {};
for (let i = 1; i < trace.length; i++) {
  const a = trace[i - 1].s, b = trace[i].s;
  if (!a || !b) continue;
  for (const f of ['L', 'R']) {
    // planted = on the ground, the lower foot, and within 14 cm of the floor in both frames
    const low = (q, y) => q[f].foot[1] <= Math.min(q.L.foot[1], q.R.foot[1]) + 0.01 && q[f].foot[1] - y < 0.14;
    if (!trace[i - 1].gr || !trace[i].gr || !low(a, trace[i - 1].y) || !low(b, trace[i].y) || Math.abs(b.hs - a.hs) > 0.3) continue;
    const v = Math.hypot(b[f].foot[0] - a[f].foot[0], b[f].foot[2] - a[f].foot[2]) * FPS;
    slipSum += v; slipN++; slipMax = Math.max(slipMax, v);
    const key = b.hs < 0.3 ? 'idle' : b.hs < 2.2 ? 'walk' : b.hs < 7 ? 'run' : 'sprint';
    (bins[key] = bins[key] || []).push(v);
  }
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const slide = { mean: slipSum / Math.max(1, slipN), max: slipMax, n: slipN, medianBySpeed: Object.fromEntries(Object.entries(bins).map(([k, v]) => [k, +med(v).toFixed(3)])) };
fs.writeFileSync(path.join(out, `slide-${NAME}.json`), JSON.stringify(slide, null, 1));
console.log('foot slide while planted (m/s):', JSON.stringify(slide));
const mp4 = path.join(out, `movement-${NAME}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fdir, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
console.log('clip', mp4, 'frames', N);
await browser.close(); server.close();
