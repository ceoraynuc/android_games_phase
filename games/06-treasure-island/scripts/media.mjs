// Gameplay video for Treasure Island (844x390 landscape).
// Software rendering is too slow for real time, so the game clock is stepped (each rendered frame
// is 1/30 s of game time) and the video is assembled from the frames with ffmpeg.
// Usage: node scripts/media.mjs <outDir> [maxSecondsPerExpedition]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
const require = createRequire(process.env.PW_FROM || '/opt/npm-tools/node_modules/x.js');
const { chromium } = require('playwright');

const out = path.resolve(process.argv[2] || 'media');
const maxSecs = +(process.argv[3] || 22);
const FPS = 30;
fs.mkdirSync(out, { recursive: true });
const dist = path.resolve('dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4717, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text()); });
await page.addInitScript(() => { window.__noAutoQuality = true; });
await page.goto('http://localhost:4717/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
await page.waitForTimeout(2500);

const dir = path.join(out, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
let n = 0;
const grab = async () => { await page.screenshot({ path: path.join(dir, `f${String(n).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 }); n++; };
const stepped = () => page.evaluate(() => { const g = window.__game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30; window.__frames = (k) => { for (let i = 0; i < k; i++) g.scene.render(); }; });
const live = () => page.evaluate(() => { const g = window.__game; delete g.engine.getDeltaTime; g.engine.runRenderLoop(() => g.scene.render()); });
const frames = (k) => page.evaluate((k) => window.__frames(k), k);
const st = () => page.evaluate(() => window.__game.debugState());
const run = async (count) => { for (let i = 0; i < count; i++) { await frames(1); await grab(); } };

await page.evaluate(() => { window.__game.save.data.tutorialDone = true; });
await stepped();
await run(75); // menu: signpost + island drift
await live(); await page.locator('[data-testid=map]').tap(); await page.waitForTimeout(1300); await stepped();
await run(45); // island chart
await live(); await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(600); await stepped();

async function expedition(k) {
  await page.evaluate((k) => { const g = window.__game; g.save.data.tutorialDone = true; g.start(k); }, k);
  await stepped();
  await run(75); // intro fly-in
  await page.evaluate(() => { window.__game.autopilot = true; });
  for (let i = 0; i < maxSecs * FPS; i++) {
    await frames(1); await grab();
    if (i % 10 === 0) { const s = await st(); if (s.state === 'result' || s.won) break; }
  }
  await run(60); // result / end beat
  const s = await st(); console.log('expedition', k, s.state, 'won', s.won, 'quest', s.quest, 'frames so far', n);
}
await expedition(1);
await expedition(2);
await expedition(3);

await ctx.close(); await browser.close(); server.close();
const mp4 = path.join(out, 'gameplay.mp4');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-vf', 'scale=1266:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
fs.rmSync(dir, { recursive: true, force: true });
console.log('video', mp4, n, 'frames', (n / FPS).toFixed(1), 's');
