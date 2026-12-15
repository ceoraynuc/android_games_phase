// Close-up movement clip for Tower Climber: idle -> walk -> run -> turn -> stop -> run into the wall
// -> sprint jump -> land -> walk to the edge, filmed side-on from outside the tower with a stepped
// clock (1/60 s per frame, every 2nd frame grabbed = real time at 30 fps). Scripted input, floor 1.
// Used to make media/movement-before-after.mp4.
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
await new Promise((r) => server.listen(+(process.env.PORT || 4732), r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => {
  window.__noAutoQuality = true;
  localStorage.setItem('towerclimber.save.v1', JSON.stringify({ unlocked: 1, best: {}, seals: {}, coins: {}, purse: 0, owned: ['squire'], skin: 'squire', climbs: 0, tutorialDone: true, settings: { graphics: 'medium', music: false, sfx: false, haptics: false, camSens: 1, ctlSize: 1, ctlAlpha: 0.9 } }));
});
await page.goto('http://localhost:' + (process.env.PORT || 4732) + '/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
await page.waitForTimeout(2000);

const dir = outFile + '.frames'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
await page.evaluate((label) => {
  const g = window.__game;
  g.start(1);
  g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 60;
  window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
  const tag = document.createElement('div');
  tag.id = 'mvTag';
  tag.style.cssText = 'position:fixed;left:12px;bottom:10px;z-index:99999;font:700 18px/1.2 sans-serif;color:#fff;background:rgba(27,30,43,.82);padding:6px 12px;border-radius:8px;pointer-events:none';
  document.body.appendChild(tag);
  window.__mvLabel = label;
}, label);
// through the intro swoop
for (let i = 0; i < 400; i++) { await page.evaluate(() => window.__frames(5)); const s = await page.evaluate(() => window.__game.state); if (s === 'play') break; }
await page.evaluate(() => {
  const g = window.__game, b = g.body;
  for (const el of document.querySelectorAll('.controls, .ctl, [data-testid=jump], [data-testid=sprint], [data-testid=pause], .stick, .joystick')) el.style.opacity = '0';
  b.pos.x = 1.9; b.pos.z = -1.6; b.vel.x = b.vel.z = 0;
  // input along the wall: x = +z (forward along the climb), y = towards the wall
  const segs = [
    [1.0, 'idle', () => ({ x: 0, y: 0 })],
    [1.3, 'walk', () => ({ x: 0.33, y: 0 })],
    [0.7, 'turn', (t) => { const a = Math.min(1, t / 0.6) * Math.PI; return { x: Math.cos(a) * 0.9, y: Math.sin(a) * 0.9 }; }],
    [0.35, 'run', () => ({ x: -1, y: 0 })],
    [1.1, 'stop', () => ({ x: 0, y: 0 })],
    [1.2, 'run into the wall', () => ({ x: 0, y: 1 })],
    [0.6, 'stop', () => ({ x: 0, y: 0 })],
    [0.7, 'walk', () => ({ x: 0.3, y: -0.3 })],
    [1.5, 'run + jump', (t, b, st) => { const j = !st.j1 && b.pos.z > 2.2; if (j) st.j1 = true; return { x: 1, y: 0, jump: j }; }],
    [1.0, 'land + stop', (t, b) => ({ x: b.grounded ? 0 : 1, y: 0 })],
    [1.3, 'sprint + jump', (t, b, st) => { const j = !st.j2 && b.pos.z > 7.4; if (j) st.j2 = true; return { x: 1, y: 0, sprint: true, jump: j }; }],
    [1.2, 'land + stop', (t, b) => ({ x: b.grounded ? 0 : 1, y: 0, sprint: !b.grounded })],
  ];
  const st = { segs, t: 0 };
  const process_env_trace = true;
  window.__mv = st;
  g._input = function () {
    const b = this.body;
    let t = st.t, k = 0;
    while (k < segs.length && t >= segs[k][0]) { t -= segs[k][0]; k++; }
    const seg = segs[Math.min(k, segs.length - 1)];
    const r = k < segs.length ? seg[2](t, b, st) : { x: 0, y: 0 };
    st.t += 1 / 60;
    if (process_env_trace && Math.round(st.t * 60) % 6 === 0) (st.log || (st.log = [])).push([st.t.toFixed(2), seg[1], b.pos.x.toFixed(2), b.pos.y.toFixed(2), b.pos.z.toFixed(2), b.grounded ? 'G' : 'A'].join(' '));
    this.controls.sprint = !!r.sprint;
    document.getElementById('mvTag').textContent = (window.__mvLabel ? window.__mvLabel + ' · ' : '') + seg[1];
    return { x: r.x, y: r.y, jump: !!r.jump, jumpHeld: true, sprint: !!r.sprint };
  };
  const orig = g._camera.bind(g);
  let c = null;
  g._camera = function (dt) {
    orig(dt);
    const b = this.body;
    const tx = b.pos.x, ty = b.pos.y + 0.7, tz = b.pos.z;
    if (!c) c = { x: tx, y: ty, z: tz };
    const k = Math.min(1, dt * 5); c.x += (tx - c.x) * k; c.y += (ty - c.y) * k; c.z += (tz - c.z) * k;
    this.camera.position.copyFrom(this._w(c.x + 3.4, c.y + 0.55, c.z - 1.3));
    this.camera.setTarget(this._w(c.x, c.y, c.z + 0.2));
  };
});
const total = await page.evaluate(() => window.__mv.segs.reduce((a, s) => a + s[0], 0));
const N = Math.ceil((total + 0.3) * 30);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => window.__frames(2));
  await page.screenshot({ path: path.join(dir, `f${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 90 });
}
const info = await page.evaluate(() => { const g = window.__game, b = g.body; return { x: b.pos.x, y: b.pos.y, z: b.pos.z, state: g.state }; });
console.log('end', JSON.stringify(info));
if (process.env.TRACE) console.log((await page.evaluate(() => window.__mv.log || [])).join('\n'));
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(dir, 'f%05d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', outFile]);
console.log('video', outFile, N, 'frames');
await browser.close(); server.close();
