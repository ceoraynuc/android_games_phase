// Dev probe: serves dist/, opens the game in headless Chromium (software GL), takes over the clock
// and runs a scenario module: `node scripts/probe.mjs <scenario.mjs> <outDir> [--size=844x390] [--dsf=1]`.
// The scenario's default export gets { page, step, shot, st, ev, settle, open } and drives the game.
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.resolve(here, '..', 'dist');
const scen = path.resolve(process.argv[2]);
const out = path.resolve(process.argv[3] || 'probe-out');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const [W, H] = arg('size', '844x390').split('x').map(Number);
const DSF = Number(arg('dsf', 1));
fs.mkdirSync(out, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const port = 4700 + Math.floor(Math.random() * 200);
await new Promise((r) => server.listen(port, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const errors = [];

async function open(save, { stepped = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DSF, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript((sd) => { if (sd) localStorage.setItem('lavaescape3d.save.v1', JSON.stringify(sd)); }, save);
  await page.goto(`http://localhost:${port}/index.html`);
  await page.waitForFunction(() => window.__game && window.__game.state === 'menu' && !document.querySelector('.splash'), null, { timeout: 120000 });
  if (stepped) {
    await page.evaluate(() => {
      const g = window.__game;
      g.engine.stopRenderLoop();
      g.engine.getDeltaTime = () => 1000 / 30;
      window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
    });
  }
  return { ctx, page };
}
const ALL = (v) => Object.fromEntries([...Array(30).keys()].map((k) => [k + 1, v]));
const SEEN = { opening: true, chapter1: true, chapter2: true, chapter3: true, noor: true, bilal: true, ending: true };
const FULL = (gfx = 'medium') => ({ unlocked: 30, best: {}, bestCoins: {}, stars: {}, totalCoins: 400, tutorialDone: true, storySeen: SEEN, introSeen: ALL(1), settings: { graphics: gfx, music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.8 } });

const api = {
  out, open, FULL, SEEN, ALL, errors,
  step: (page, n) => page.evaluate((n) => window.__step(n), n),
  st: (page) => page.evaluate(() => window.__game.debugState()),
  ev: (page, fn, a) => page.evaluate(fn, a),
  settle: (page, ms) => page.evaluate((ms) => new Promise((r) => setTimeout(r, ms)), ms),
  shot: async (page, name) => { await page.screenshot({ path: path.join(out, name + '.png'), timeout: 120000 }); console.log('shot', name); },
  autoplay: (page, on = true) => page.evaluate((on) => { window.__game.autoplay = on; }, on),
};
try {
  const mod = await import(scen);
  await mod.default(api);
} finally {
  await browser.close(); server.close();
  if (errors.length) console.log('ERRORS', errors.length);
}
