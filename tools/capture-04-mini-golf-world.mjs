// Headless smoke test + media for Mini Golf World.
// Usage: node tools/capture-04-mini-golf-world.mjs <gameDir> <outDir>
// Serves <gameDir>/dist in Chromium at 844x390 with touch emulation. Walks every screen (contents,
// course book, settings, how to putt, intro, tutorial), checks real touch input (a camera swipe on
// the top band and a real drag-back putt), then holes out hole 1 with the test autopilot, which
// putts through the same pointer events a finger makes (drag back from the lower screen, let go).
// Software rendering is slow, so for the run the game clock is stepped (1/24 s per frame). Also
// checks pause -> settings -> Low -> resume, the "ink ran dry" fail page and the save.
// Console errors fail the run (result.json ok:false).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const gameDir = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.join(gameDir, 'media-ci'));
const dist = path.join(gameDir, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const W = 844, H = 390, STEP = 1 / 24;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4604, r));

const log = [], errors = [];
const L = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') { errors.push('console: ' + m.text()); L('[error]', m.text()); } });
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); L('[pageerror]', e.message); });
await page.addInitScript(() => { window.__noAutoQuality = true; });
const cdp = await context.newCDPSession(page);
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, name + '.png') }); L('shot', name, stamp()); };
const state = () => page.evaluate(() => (window.__game ? window.__game.debugState() : null));
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const tapSel = async (sel) => { await page.locator(sel).first().tap(); };
const has = async (sel) => (await page.locator(sel).count()) > 0;
const waitState = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s && fn(s)) return s; await page.waitForTimeout(150); } return state(); };
const stepped = async (on) => page.evaluate(([on, step]) => {
  const g = window.__game;
  if (on) { g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => step * 1000; window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; }
  else { delete g.engine.getDeltaTime; g.engine.runRenderLoop(() => g.scene.render()); }
}, [on, STEP]);
const frames = (n) => page.evaluate((n) => window.__frames(n), n);

let result = { ok: false };
let pauseOk = false;
try {
  await page.goto('http://localhost:4604/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 90000 });
  await page.waitForTimeout(2500);
  await shot('01-main-menu');

  // every screen
  await tapSel('[data-testid=levels]'); await page.waitForTimeout(1200); await shot('02-course-book');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(600);
  await tapSel('[data-testid=settings]'); await page.waitForTimeout(800); await shot('03-settings');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  await tapSel('[data-testid=howto]'); await page.waitForTimeout(800); await shot('03b-how-to-putt');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  L('screens ok');

  // hole 1 from the ribbon
  await tapSel('[data-testid=play]');
  await page.waitForSelector('[data-testid=skip]', { timeout: 60000 });
  await page.waitForTimeout(1500); await shot('04a-intro');
  await tapSel('[data-testid=skip]');
  await page.waitForSelector('[data-testid=tutorial-ok]', { timeout: 20000 });
  await page.waitForTimeout(500); await shot('04b-tutorial');
  await tapSel('[data-testid=tutorial-ok]');
  let s = await waitState((st) => st.state === 'aim', 20000);
  L('state after tutorial', s.state);

  // 1) real touch: swipe the top band to turn the camera
  const yaw0 = s.camYaw;
  await touch('touchStart', [{ id: 5, x: 500, y: 50 }]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [{ id: 5, x: 500 - k * 10, y: 50 }]); await page.waitForTimeout(20); }
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const yaw1 = (await state()).camYaw;
  L('camera swipe yaw change', (yaw1 - yaw0).toFixed(3));
  // 2) real touch putt: pull straight down from the lower screen and let go
  const before = (await state()).ball;
  await touch('touchStart', [{ id: 1, x: 420, y: 230 }]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ id: 1, x: 420, y: 230 + k * 7 }]); await page.waitForTimeout(30); }
  await page.waitForTimeout(200); await shot('04c-aiming');
  await touch('touchEnd', []);
  s = await waitState((st) => st.strokes === 1, 5000);
  const s2 = await waitState((st) => st.state !== 'roll', 90000);
  const moved = Math.hypot(s2.ball.x - before.x, s2.ball.z - before.z);
  L('real-touch putt: strokes', s2.strokes, 'ball moved', moved.toFixed(2), 'm, state', s2.state);
  const touchOk = Math.abs(yaw1 - yaw0) > 0.05 && s2.strokes === 1 && moved > 0.3;

  // pause -> settings -> Low graphics -> resume
  await tapSel('[data-testid=pause]'); await page.waitForTimeout(900); await shot('06-pause');
  await tapSel('[data-testid=pause-settings]'); await page.waitForTimeout(700);
  await page.locator('.keys[data-k=graphics] button[data-val=low]').tap(); await page.waitForTimeout(600);
  await tapSel('[data-testid=back]'); await page.waitForTimeout(600);
  await tapSel('[data-testid=resume]'); await page.waitForTimeout(300);
  const q = await state();
  pauseOk = q.state === 'aim' && q.quality === 'low';
  L('paused, switched to LOW graphics, resumed ->', q.state, q.quality);

  // 3) autopilot: putts through pointer events on the canvas (drag back, release on the planned frame)
  await stepped(true);
  await page.evaluate(() => {
    const g = window.__game, cv = g.engine.getRenderingCanvas();
    const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 21, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
    let plan = null, down = false;
    window.__plans = [];
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (g.state !== 'aim') { if (down) { ev('pointerup', 0, 0); down = false; } plan = null; return; }
      const R = cv.getBoundingClientRect();
      if (!plan) { plan = g.autoPlan(); window.__plans.push({ yaw: plan.yaw, power: plan.power, at: plan.at, expect: plan.expect }); }
      const x0 = R.left + R.width / 2, y0 = R.top + R.height * 0.55;
      if (!down) { ev('pointerdown', x0, y0); down = true; plan.yaw0 = g.camYaw; }
      const a = plan.yaw - plan.yaw0, Lp = plan.power * Math.min(R.width, R.height) * 0.34;
      ev('pointermove', x0 - Math.sin(a) * Lp, y0 + Math.cos(a) * Lp);
      if (g.holeTime >= plan.at - 1e-6) { ev('pointerup', x0 - Math.sin(a) * Lp, y0 + Math.cos(a) * Lp); down = false; plan = null; }
    });
  });
  let shots = 0, lastShotStroke = 0, lastDbg = -10;
  for (let i = 0; i < 900; i++) {
    await frames(6);
    s = await state();
    if (!s || s.state === 'result') break;
    if (s.holeTime - lastDbg > 3) { lastDbg = s.holeTime; L('play', stamp(), s.state, 'strokes', s.strokes, 't', s.holeTime.toFixed(1), 'ball', s.ball.x.toFixed(2), s.ball.z.toFixed(2), s.ball.state); }
    if (s.state === 'roll' && shots < 2 && s.strokes !== lastShotStroke) { lastShotStroke = s.strokes; shots++; await shot('05-gameplay-' + shots); }
  }
  s = await state();
  L('end of run', s.state, 'strokes', s.strokes, 'plans', JSON.stringify(await page.evaluate(() => window.__plans)));
  await frames(30); await stepped(false); await page.waitForTimeout(2500);
  const runRes = await page.evaluate(() => window.__game.lastResult);
  await shot(runRes && runRes.win ? '07-victory' : '07-not-won');
  L('result', JSON.stringify(runRes));
  await page.evaluate(() => { const g = window.__game; if (window.__driver) g.scene.onBeforeRenderObservable.remove(window.__driver); });

  // 4) fail page: hole 2, the card is one stroke from the limit and the next putt is a tiny tap
  if (await has('[data-testid=next]')) await tapSel('[data-testid=next]'); else await page.evaluate(() => window.__game.start(0, 1));
  await page.waitForSelector('[data-testid=skip]', { timeout: 60000 }).catch(() => {});
  if (await has('[data-testid=skip]')) await tapSel('[data-testid=skip]');
  await waitState((st) => st.state === 'aim', 20000);
  await page.evaluate(() => { const g = window.__game; g.strokes = g.def.par + 3; g.shoot(g.camYaw + Math.PI, 0.05); });
  s = await waitState((st) => st.state === 'result', 30000);
  await page.waitForTimeout(2500);
  await shot('08-fail');
  const failOk = s.state === 'result' && s.result && s.result.win === false && (await has('[data-testid=retry]'));
  L('fail page', failOk);
  await tapSel('[data-testid=menu]'); await page.waitForTimeout(1200);
  await shot('09-course-book-after');
  const saveData = await page.evaluate(() => JSON.parse(localStorage.getItem('minigolfworld.save.v1') || '{}'));
  L('save', JSON.stringify({ unlocked: saveData.unlocked, best: saveData.best, clover: saveData.clover }));
  const won = !!(runRes && runRes.win);
  result = { ok: errors.length === 0 && touchOk && pauseOk && won && failOk && saveData.unlocked && saveData.unlocked[0] >= 2, touchOk, pauseOk, won, runRes, failOk, unlocked: saveData.unlocked, errors };
} catch (e) {
  L('TEST EXCEPTION', e.stack || e.message);
  errors.push('exception: ' + e.message);
  try { await shot('99-exception'); } catch (_) { /* */ }
  result = { ok: false, errors };
}

await page.close();
await context.close();
await browser.close();
server.close();
fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
console.log('RESULT', JSON.stringify(result));
process.exit(result.ok ? 0 : 1);
