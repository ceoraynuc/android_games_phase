// Proof media for Tower Climber: store-style stills (844x390) + a gameplay video.
// Software rendering is too slow for real time, so the game clock is stepped (each rendered frame
// is 1/30 s of game time) and the video is assembled from the frames with ffmpeg.
// Usage: node scripts/media.mjs <outDir> [stills|video|all] [--dsf=2]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.PW_FROM || '/opt/npm-tools/node_modules/x.js');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'media');
const mode = process.argv[3] || 'all';
const dsf = +((process.argv.find((a) => a.startsWith('--dsf=')) || '--dsf=2').split('=')[1]);
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4710, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

async function open(scale, seed = true) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
  await page.addInitScript((seed) => {
    window.__noAutoQuality = true;
    if (seed && !localStorage.getItem('towerclimber.save.v1')) {
      localStorage.setItem('towerclimber.save.v1', JSON.stringify({ unlocked: 7, best: { 1: 17.2, 2: 21.8, 3: 33.5, 4: 36.1, 5: 24.9, 6: 41.0 }, seals: { 1: 3, 2: 3, 3: 2, 4: 3, 5: 2, 6: 1 }, coins: { 1: 18, 2: 21, 3: 16, 4: 8, 5: 8, 6: 11 }, purse: 96, owned: ['squire', 'ember'], skin: 'squire', climbs: 8, tutorialDone: true, settings: { graphics: 'high', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.9 } }));
    }
  }, seed);
  await page.goto('http://localhost:4710/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
  await page.waitForTimeout(2500);
  return { ctx, page };
}
const stepped = (page) => page.evaluate(() => { const g = window.__game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30; window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; });
const live = (page) => page.evaluate(() => { const g = window.__game; delete g.engine.getDeltaTime; g.engine.runRenderLoop(() => g.scene.render()); });
const frames = (page, n) => page.evaluate((n) => window.__frames(n), n);
const st = (page) => page.evaluate(() => window.__game.debugState());
async function playUntil(page, fn, max = 1800) {
  for (let i = 0; i < max; i += 3) { await frames(page, 3); const s = await st(page); if (fn(s)) return s; }
  return st(page);
}
async function startFloor(page, n, { auto = true } = {}) {
  await page.evaluate((n) => { const g = window.__game; g.start(n); }, n);
  await stepped(page);
  await frames(page, 80);
  await page.evaluate((a) => { window.__game.autopilot = a; }, auto);
}

async function stills() {
  const { ctx, page } = await open(dsf);
  const shot = async (name) => { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('still', name); };
  await shot('01-main-menu');
  await page.locator('[data-testid=floors]').tap(); await page.waitForTimeout(1600); await shot('02-floors');
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800);
  await page.locator('[data-testid=wardrobe]').tap(); await page.waitForTimeout(800);
  await page.locator('.hanger[data-skin=ember]').tap(); await page.waitForTimeout(1600); await shot('03-wardrobe');
  await page.locator('[data-testid=wear]').tap(); await page.waitForTimeout(400);
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800);
  await page.locator('[data-testid=settings]').tap(); await page.waitForTimeout(1400); await shot('04-settings');
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800);
  // intro of the banner hall
  await page.evaluate(() => { window.__game.start(7); }); await page.waitForTimeout(1300);
  await stepped(page); await frames(page, 30); await shot('05-intro-banner-hall');
  await frames(page, 60); await page.evaluate(() => { window.__game.autopilot = true; });
  // floor 3 ladders
  await startFloor(page, 3);
  await playUntil(page, (s) => s.climbing); await frames(page, 12); await shot('06-gameplay-ladder');
  // floor 4 beams
  await startFloor(page, 4);
  await playUntil(page, (s) => s.idx >= 1 && s.grounded); await frames(page, 6); await shot('07-gameplay-rotating-beam');
  // floor 6 lift
  await startFloor(page, 6);
  await playUntil(page, (s) => s.idx === 2 && s.grounded); await frames(page, 30); await shot('08-gameplay-gear-lift');
  // floor 7 wind
  await startFloor(page, 7);
  await playUntil(page, (s) => s.idx >= 2 && s.grounded); await frames(page, 18); await shot('09-gameplay-wind-gust');
  // floor 9 above the clouds
  await startFloor(page, 9);
  await playUntil(page, (s) => s.idx >= 2 && !s.grounded); await frames(page, 4); await shot('10-gameplay-cloud-bridge');
  // floor 5 crumbling + pennant
  await startFloor(page, 5);
  await playUntil(page, (s) => s.idx >= 5); await frames(page, 10); await shot('11-gameplay-pennant');
  // pause
  await page.evaluate(() => { window.__game.autopilot = false; window.__game.pause(); }); await live(page); await page.waitForTimeout(1500); await shot('12-pause');
  await page.locator('[data-testid=resume]').tap(); await page.waitForTimeout(300);
  // floor 10: the Sun Cup
  await startFloor(page, 10);
  await playUntil(page, (s) => s.state === 'win' || s.state === 'result', 3000);
  await frames(page, 20); await shot('13-sun-cup');
  await frames(page, 40); await live(page); await page.waitForTimeout(3200); await shot('14-victory');
  // fail
  await page.evaluate(() => { window.__game.start(8); }); await stepped(page); await frames(page, 80);
  for (let k = 0; k < 3; k++) { await page.evaluate(() => { const g = window.__game; g.body.pos.z = 12; g.body.pos.y = g.level.killY - 1; }); await frames(page, 40); }
  await live(page); await page.waitForTimeout(2500); await shot('15-fail');
  // floors after progress
  await page.locator('[data-testid=menu]').tap(); await page.waitForTimeout(1500); await shot('16-main-menu-after');
  await ctx.close();
}

async function video() {
  const FPS = 30;
  const dir = path.join(out, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const { ctx, page } = await open(1.5);
  let n = 0;
  const grab = async () => { await page.screenshot({ path: path.join(dir, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); n++; };
  const run = async (count, each = 1) => { for (let i = 0; i < count; i++) { await frames(page, each); await grab(); } };
  await stepped(page);
  await run(60); // menu drift
  await live(page); await page.locator('[data-testid=floors]').tap(); await page.waitForTimeout(1200); await stepped(page);
  await run(40);
  const seg = async (floor, secs, until) => {
    await page.evaluate((f) => { window.__game.start(f); }, floor);
    await run(70); // intro swoop
    await page.evaluate(() => { window.__game.autopilot = true; });
    for (let i = 0; i < secs * FPS; i++) { await frames(page, 1); await grab(); if (until && i % 10 === 0) { const s = await st(page); if (until(s)) break; } }
  };
  await seg(3, 11);
  await seg(4, 8);
  await seg(6, 9);
  await seg(7, 8);
  await seg(10, 60, (s) => s.state === 'result');
  await run(45);
  await ctx.close();
  const mp4 = path.join(out, 'gameplay.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-vf', 'scale=1266:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  fs.rmSync(dir, { recursive: true, force: true });
  console.log('video', mp4, n, 'frames', (n / FPS).toFixed(1), 's');
}

if (mode === 'stills' || mode === 'all') await stills();
if (mode === 'video' || mode === 'all') await video();
await browser.close(); server.close();
