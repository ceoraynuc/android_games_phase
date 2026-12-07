// Dev helper: quick screenshots. node scripts/look.mjs <outDir> [quality] [holes e.g. 0-0,0-4,1-3]
import { createRequire } from 'node:module';
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.resolve(here, '..', 'dist');
const out = path.resolve(process.argv[2] || '/tmp/look'); fs.mkdirSync(out, { recursive: true });
const Q = process.argv[3] || 'medium';
const holes = (process.argv[4] || '0-0').split(',').map((s) => s.split('-').map(Number));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(dist, p); if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; } res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res); });
await new Promise((r) => server.listen(4655, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[console]', m.text().slice(0, 300)); });
await page.addInitScript((q) => { localStorage.setItem('minigolfworld.save.v1', JSON.stringify({ tutorialDone: true, unlocked: [9, 9], settings: { graphics: q, music: false, sfx: false } })); window.__noAutoQuality = true; }, Q);
const t0 = Date.now();
await page.goto('http://localhost:4655/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
console.log('menu up', (Date.now() - t0) / 1000);
await page.evaluate(() => { const g = window.__game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30; window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; });
await page.evaluate(() => window.__step(40)); await page.waitForTimeout(600);
await page.screenshot({ path: `${out}/menu.png` });
for (const [ci, hi] of holes) {
  await page.evaluate(([c, h]) => window.__game.start(c, h), [ci, hi]);
  await page.evaluate(() => window.__step(30));
  await page.screenshot({ path: `${out}/intro-${ci}-${hi}.png` });
  await page.evaluate(() => window.__game.endIntro());
  await page.evaluate(() => window.__step(60));
  await page.screenshot({ path: `${out}/aim-${ci}-${hi}.png` });
  await page.evaluate(() => { window.__game.survey = true; window.__step(60); });
  await page.screenshot({ path: `${out}/survey-${ci}-${hi}.png` });
  await page.evaluate(() => { window.__game.survey = false; });
}
console.log('done', (Date.now() - t0) / 1000);
await browser.close(); server.close();
