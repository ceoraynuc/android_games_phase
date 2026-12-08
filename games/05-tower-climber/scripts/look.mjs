// Dev helper: serves dist/, opens the game at 844x390 and saves screenshots of a few states.
// Usage: node scripts/look.mjs <outDir> [floor] [steps...]   (needs playwright from tools/)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const require = createRequire(process.env.PW_FROM || '/opt/npm-tools/node_modules/x.js');
const { chromium } = require('playwright');
const dist = path.resolve('dist');
const out = path.resolve(process.argv[2] || '/tmp/look');
const floor = +(process.argv[3] || 1);
const scale = +(process.env.DSF || 1);
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4705, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: scale, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text().slice(0, 300)); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noAutoQuality = true; });
await page.goto('http://localhost:4705/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
await page.waitForTimeout(3000);
const shot = (n) => page.screenshot({ path: path.join(out, n + '.png') });
await shot('menu');
const stepped = () => page.evaluate(() => { const g = window.__game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / 30; window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; });
const frames = (n) => page.evaluate((n) => window.__frames(n), n);
const steps = process.argv.slice(4);
for (const s of steps) {
  if (s === 'floors') { await page.locator('[data-testid=floors]').tap(); await page.waitForTimeout(1500); await shot('floors'); await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800); }
  if (s === 'wardrobe') { await page.locator('[data-testid=wardrobe]').tap(); await page.waitForTimeout(1500); await shot('wardrobe'); await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800); }
  if (s === 'settings') { await page.locator('[data-testid=settings]').tap(); await page.waitForTimeout(1500); await shot('settings'); await page.locator('[data-testid=back]').tap(); await page.waitForTimeout(800); }
  if (s === 'play') {
    await page.evaluate((n) => { window.__game.save.data.unlocked = 10; window.__game.save.data.tutorialDone = n !== 1; window.__game.start(n); }, floor);
    await page.waitForTimeout(1200); await shot('intro');
    await stepped();
    await frames(90);
    if (await page.locator('[data-testid=tutorial-ok]').count()) { await shot('tutorial'); await page.locator('[data-testid=tutorial-ok]').tap(); }
    await page.evaluate(() => { window.__game.autopilot = true; window.__game.instrument(); });
    for (let i = 0; i < +(process.env.NSHOT || 12); i++) { await frames(+(process.env.GAP || 30)); await shot('play-' + i); const st = await page.evaluate(() => window.__game.debugState()); console.log(JSON.stringify(st)); if (st.state === 'result') break; }
    for (let i = 0; i < 80; i++) { await frames(30); const st = await page.evaluate(() => window.__game.debugState()); if (st.state === 'result') { await frames(40); await shot('result'); break; } }
  }
}
await browser.close(); server.close();
