// Close-up movement clip for Floor Is Disappearing: idle -> walk -> run -> turn -> stop -> jump/land
// -> shove into a rival -> jump a hole, filmed side-on with a stepped clock (1/60 s per sim frame,
// every 2nd frame grabbed = real time at 30 fps). The floor director and the rivals' AI are switched
// off so the same moves happen every time. Used to make media/movement-before-after.mp4.
// Usage: node scripts/movement.mjs <out.mp4> [label]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.PW_FROM || '/opt/npm-tools/node_modules/x.js');
const { chromium } = require('playwright');

const outFile = path.resolve(process.argv[2] || 'movement.mp4');
const label = process.argv[3] || '';
const dist = path.resolve(process.env.DIST || 'dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(+(process.env.PORT || 4731), r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noAutoQuality = true; window.__seed = 4242; });
await page.goto('http://localhost:' + (process.env.PORT || 4731) + '/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
await page.waitForTimeout(2000);

const dir = outFile + '.frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
await page.evaluate((label) => {
  const g = window.__game;
  g.save.data.tutorialDone = true;
  g.start(1);
  const tag = document.createElement('div');
  tag.id = 'mvTag';
  tag.style.cssText = 'position:fixed;left:12px;bottom:10px;z-index:99999;font:700 18px/1.2 sans-serif;color:#fff;background:rgba(22,48,110,.82);padding:6px 12px;border-radius:8px;pointer-events:none';
  document.body.appendChild(tag);
  window.__mvLabel = label;
}, label);
await page.waitForFunction(() => window.__game.state === 'intro', null, { timeout: 120000 });
await page.evaluate(() => {
  const g = window.__game;
  g._endIntro();
  g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
  window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
  const m = g.match;
  m.phaseT = 2.99;
  m._director = () => {}; m._coins = () => {};
  m._ai = (b) => { b.input.x = 0; b.input.z = 0; b.input.jump = false; };
  for (const el of document.querySelectorAll('.pad-layer, [data-testid=pause]')) el.style.opacity = '0';
  // script: [seconds, name, (t) => {x, z, jump, held}]
  const S = 2.1, dirv = (a, k = 1) => ({ x: Math.cos(a) * k, z: Math.sin(a) * k });
  const segs = [
    [1.0, 'idle', () => ({ x: 0, z: 0 })],
    [2.0, 'walk', () => dirv(0, 0.36)],
    [0.9, 'run', () => dirv(0, 1)],
    [1.1, 'turn', (t) => dirv(Math.min(1, t / 1.0) * Math.PI, 1)],
    [0.4, 'run', () => dirv(Math.PI, 1)],
    [1.2, 'stop', () => ({ x: 0, z: 0 })],
    [0.4, 'run', () => dirv(Math.PI / 2, 1)],
    [1.5, 'jump + land', (t) => ({ ...dirv(Math.PI / 2, t < 0.75 ? 1 : 0), jump: t < 0.02, held: t < 0.5 })],
    [0.6, 'turn', (t) => dirv(Math.PI / 2 + Math.min(1, t / 0.5) * Math.PI / 2, 0.7)],
    [0.9, 'bump into a rival', () => dirv(Math.PI, 1)],
    [1.0, 'stop', () => ({ x: 0, z: 0 })],
    [0.8, 'walk', () => dirv(-Math.PI / 2, 0.36)],
    [1.6, 'run + jump a hole', (t) => ({ ...dirv(-Math.PI / 2, t < 1.2 ? 1 : 0), jump: Math.abs(t - 0.40) < 0.01, held: t > 0.38 && t < 0.8 })],
    [1.2, 'stop', () => ({ x: 0, z: 0 })],
  ];
  const p = m.player;
  // start on the left of the floor, a rival stands still in the way of the shove
  const place = (b, x, z) => { const t = m.arena.cellAt(0, x, z); Object.assign(b, { x: t.x, z: t.z, y: 0, vx: 0, vz: 0, vy: 0, onGround: true, tile: t }); };
  place(p, -3.5 * S, -3 * S); p.yaw = Math.PI / 2;
  const others = m.beans.filter((b) => !b.isPlayer);
  window.__mv = { segs, t: 0, others, S };
  others.forEach((b, i) => place(b, 4 * S, (4 - i * 2) * S));
  g._applyInput = function () {
    const st = window.__mv; const b = this.match.player;
    let t = st.t, k = 0;
    while (k < st.segs.length && t >= st.segs[k][0]) { t -= st.segs[k][0]; k++; }
    const seg = st.segs[Math.min(k, st.segs.length - 1)];
    const r = k < st.segs.length ? seg[2](t) : { x: 0, z: 0 };
    b.input.x = r.x; b.input.z = r.z; b.input.jump = !!r.jump; b.input.jumpHeld = !!r.held || false;
    st.name = seg[1]; st.k = k; st.t += 1 / 60;
    // stage the bump and the hole just before they happen
    if (seg[1] === 'bump into a rival' && !st.bumpSet) { st.bumpSet = true; const o = st.others[0]; Object.assign(o, { x: b.x - 1.7, z: b.z, y: b.y, vx: 0, vz: 0, vy: 0, onGround: true }); o.tile = this.match.arena.support(0, o.x, o.z); }
    if (seg[1] === 'run + jump a hole' && !st.holeSet) {
      st.holeSet = true; const A = this.match.arena;
      const t0 = A.cellAt(0, b.x, b.z - 2 * st.S); if (t0) { t0.state = 'gone'; t0.goneT = -999; t0.noRegrow = true; }
    }
    document.getElementById('mvTag').textContent = (window.__mvLabel ? window.__mvLabel + ' · ' : '') + seg[1];
  };
  // close-up side camera
  const orig = g._camera.bind(g);
  let cx = null;
  g._camera = function (dt) {
    orig(dt);
    const b = this.match.player, cam = this.camera;
    const tx = b.x, ty = Math.max(b.y, -2) + 0.5, tz = b.z;
    if (this.beanViews[0] && this.beanViews[0].halo) this.beanViews[0].halo.isVisible = false;
    if (!cx) cx = { x: tx, y: ty, z: tz };
    const k = Math.min(1, dt * 5); cx.x += (tx - cx.x) * k; cx.y += (ty - cx.y) * k; cx.z += (tz - cx.z) * k;
    cam.position.set(cx.x - 0.9, cx.y + 0.3, cx.z - 3.0);
    cam.setTarget(new BABYLON_V(cx.x, cx.y, cx.z));
  };
  globalThis.BABYLON_V = g.camera.position.constructor;
});
const total = await page.evaluate(() => window.__mv.segs.reduce((a, s) => a + s[0], 0));
const N = Math.ceil((total + 0.3) * 30);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => window.__frames(2));
  await page.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
}
const info = await page.evaluate(() => { const b = window.__game.match.player; return { x: b.x, y: b.y, z: b.z, alive: b.alive }; });
console.log('end', JSON.stringify(info));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile]);
console.log('video', outFile, N, 'frames');
await browser.close(); server.close();
