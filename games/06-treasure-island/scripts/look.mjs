// Quick visual check while building: menu, chart, satchel, settings, and a few autopilot frames
// of an expedition. Usage: node scripts/look.mjs <outDir> [expedition] [frames...]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(process.env.PW_FROM || '/opt/npm-tools/node_modules/x.js');
const { chromium } = require('playwright');
const out = path.resolve(process.argv[2] || '/tmp/look'); fs.mkdirSync(out, { recursive: true });
const exp = +(process.argv[3] || 1);
const at = (process.argv[4] || '30,150,300').split(',').map(Number);
const dist = path.resolve('dist');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p); if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(4716, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text()); });
await page.addInitScript(() => { window.__noAutoQuality = true; });
await page.goto('http://localhost:4716/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 150000 });
await page.waitForTimeout(2000);
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
if (process.argv.includes('--screens')) {
  await shot('menu');
  await page.locator('[data-testid=map]').tap(); await page.waitForTimeout(1200); await shot('chart');
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(500);
  await page.locator('[data-testid=satchel]').tap(); await page.waitForTimeout(1200); await shot('satchel');
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(500);
  await page.locator('[data-testid=settings]').tap(); await page.waitForTimeout(900); await shot('settings');
  await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(500);
}
await page.evaluate((n) => { const g = window.__game; g.save.data.tutorialDone = true; g.start(n); g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30; window.__frames = (k) => { for (let i = 0; i < k; i++) g.scene.render(); }; }, exp);
await page.evaluate(() => window.__frames(40)); await shot('intro');
await page.evaluate(() => { window.__frames(90); window.__game.autopilot = true; });
let done = 0;
for (const f of at) { await page.evaluate((k) => window.__frames(k), f - done); done = f; const s = await page.evaluate(() => window.__game.debugState()); console.log('frame', f, JSON.stringify(s)); await shot('play-' + f); }
const info = await page.evaluate(() => { const g = window.__game; g.instrument(); g.scene.render(); g.scene.render(); return { draw: g._inst.drawCallsCounter.current, meshes: g.scene.getActiveMeshes().length, total: g.scene.meshes.length }; });
console.log('perf', JSON.stringify(info));
await browser.close(); server.close();
