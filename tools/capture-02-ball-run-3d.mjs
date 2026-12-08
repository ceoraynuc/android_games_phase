// Headless smoke test + media capture for Ball Run 3D.
// Usage: node tools/capture-02-ball-run-3d.mjs <gameDir> <outDir>
// Serves <gameDir>/dist in Chromium at 844x390 with touch emulation, walks every menu (levels,
// ball shop, settings, help), checks real touch input (joystick, JUMP, camera swipe), then plays
// level 1 to the finish by driving the on-screen joystick and JUMP button every frame with the
// game's autopilot, pauses / changes graphics mid-run, and forces a time-out for the fail screen.
// Console errors make the run fail (result.json carries ok:true/false).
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
const W = 844, H = 390;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4602, r));

const log = [], errors = [];
const L = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  recordVideo: { dir: path.join(outDir, 'video-raw'), size: { width: W, height: H } },
});
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); if (m.type() === 'error') L('[error]', m.text()); });
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); L('[pageerror]', e.message); });
const cdp = await context.newCDPSession(page);
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, name + '.png') }); L('shot', name, stamp()); };
const state = () => page.evaluate(() => (window.__game ? window.__game.debugState() : null));
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const tapSel = async (sel) => { await page.locator(sel).first().tap(); };
const has = async (sel) => (await page.locator(sel).count()) > 0;
const waitState = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s && fn(s)) return s; await page.waitForTimeout(100); } return state(); };

let result = { ok: false };
try {
  await page.goto('http://localhost:4602/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 90000 });
  await page.waitForTimeout(2500);
  await shot('01-main-menu');

  // every menu
  await tapSel('[data-testid=levels]'); await page.waitForTimeout(1500); await shot('02-level-select');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  await tapSel('[data-testid=shop]'); await page.waitForTimeout(1500);
  await tapSel('[data-testid=skin-galaxy]'); await page.waitForTimeout(1200); await shot('03-ball-shop');
  const shopMsg = await has('[data-testid=buy]');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  await tapSel('[data-testid=settings]'); await page.waitForTimeout(1000); await shot('03b-settings');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(400);
  await tapSel('[data-testid=howto]'); await page.waitForTimeout(800); await shot('03c-help');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(400);
  L('menus ok, shop has buy button', shopMsg);

  // level 1 from the track list (select the row, then Race)
  await tapSel('[data-testid=levels]'); await page.waitForTimeout(600);
  await tapSel('[data-testid=level-1]'); await page.waitForTimeout(400);
  await tapSel('[data-testid=race]'); await page.waitForTimeout(1500);
  if (await has('[data-testid=skip]')) { await shot('04a-intro'); await tapSel('[data-testid=skip]'); L('intro skipped'); }
  await page.waitForTimeout(600);
  if (await has('[data-testid=tutorial-ok]')) { await shot('04b-tutorial'); await tapSel('[data-testid=tutorial-ok]'); L('tutorial closed'); }
  await page.waitForTimeout(500);
  await shot('04c-countdown');
  // camera swipe on the right side (during the countdown)
  const yaw0 = await page.evaluate(() => window.__game.lookYaw);
  await touch('touchStart', [{ id: 5, x: 600, y: 220 }]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [{ id: 5, x: 600 - k * 12, y: 220 }]); await page.waitForTimeout(16); }
  await touch('touchEnd', []);
  await page.waitForTimeout(150);
  const yaw1 = await page.evaluate(() => window.__game.lookYaw);
  L('camera swipe look change', (yaw1 - yaw0).toFixed(3));
  let s = await waitState((st) => st.state === 'playing', 20000);
  L('state after countdown', s.state);

  // 1) real touch: hold the joystick forward, then tap JUMP
  const pA = (await state()).pos;
  await touch('touchStart', [{ id: 1, x: 130, y: 290 }]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ id: 1, x: 130, y: 290 - k * 9 }]); await page.waitForTimeout(30); }
  await page.waitForTimeout(1000);
  await touch('touchEnd', []);
  const pB = (await state()).pos;
  const moved = Math.hypot(pB.x - pA.x, pB.z - pA.z);
  L('real-touch joystick moved ball by', moved.toFixed(2), 'm');
  const yA = (await state()).pos.y;
  await page.evaluate(() => { const g = window.__game; window.__fc = 0; window.__maxY = -1e9; window.__fcObs = g.scene.onAfterRenderObservable.add(() => { window.__fc++; window.__maxY = Math.max(window.__maxY, g.ball.p.y); }); });
  const jr = await page.locator('[data-testid=jump]').boundingBox();
  await touch('touchStart', [{ id: 2, x: jr.x + jr.width / 2, y: jr.y + jr.height / 2 }]);
  const tJ = Date.now();
  while (Date.now() - tJ < 8000 && (await page.evaluate(() => window.__fc)) < 6) await page.waitForTimeout(50);
  const yB = await page.evaluate(() => { const g = window.__game; g.scene.onAfterRenderObservable.remove(window.__fcObs); return window.__maxY; });
  await touch('touchEnd', []);
  L('real-touch jump raised ball by', (yB - yA).toFixed(2), 'm');
  const touchOk = moved > 0.5 && yB - yA > 0.3 && Math.abs(yaw1 - yaw0) > 0.05;

  // if the manual checks rolled us off, restart cleanly
  s = await state();
  if (s.state !== 'playing') { await waitState((st) => st.state === 'playing', 8000); }

  // 2) full run: frame-synced driver pushes pointer events onto the on-screen joystick + JUMP
  await page.evaluate(() => {
    const g = window.__game, c = g.controls;
    const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 11 }));
    let joyDown = false, jumpUp = null, jumpT = 0;
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (!c.el) { joyDown = false; return; }
      const zr = c.joyZone.getBoundingClientRect();
      const hx = zr.left + 130, hy = zr.top + zr.height - 110;
      if (g.state !== 'playing') { if (joyDown) { ev(c.joyZone, 'pointerup', 11, hx, hy); joyDown = false; } return; }
      if (jumpUp && --jumpT <= 0) { ev(c.jumpBtn, 'pointerup', 12, jumpUp.x, jumpUp.y); jumpUp = null; }
      const ai = g.getAutoInput();
      if (!joyDown) { ev(c.joyZone, 'pointerdown', 11, hx, hy); joyDown = true; }
      ev(c.joyZone, 'pointermove', 11, hx + ai.x * 54, hy - ai.y * 54);
      if (ai.jump && !jumpUp) { const r = c.jumpBtn.getBoundingClientRect(); jumpUp = { x: r.x + r.width / 2, y: r.y + r.height / 2 }; jumpT = 6; ev(c.jumpBtn, 'pointerdown', 12, jumpUp.x, jumpUp.y); }
    });
  });
  let pauseDone = false, shots = 0, lastShot = 0, lastDbg = 0;
  const playStart = Date.now();
  while (Date.now() - playStart < 240000) {
    s = await state();
    if (!s || s.state === 'victory' || s.state === 'fail') break;
    const el = Date.now() - playStart;
    if (el - lastDbg > 4000) { lastDbg = el; L('play', stamp(), s.state, 'idx', s.idx + '/' + s.pathLen, 'v', s.v.toFixed(1), 'time', s.run.time.toFixed(1), 'gems', s.run.gems, 'falls', s.run.falls, 'fps', s.fps.toFixed(0)); }
    if (s.state === 'playing' && shots < 3 && el - lastShot > 9000 && el > 4000) { lastShot = el; shots++; await shot('05-gameplay-' + shots); }
    if (!pauseDone && s.state === 'playing' && s.run.time > 5) {
      pauseDone = true;
      await tapSel('[data-testid=pause]'); await page.waitForTimeout(700); await shot('06-pause');
      await tapSel('[data-testid=pause-settings]'); await page.waitForTimeout(500);
      await page.locator('.seg[data-k=graphics] button[data-v=low]').tap(); await page.waitForTimeout(300);
      await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
      await tapSel('[data-testid=resume]');
      L('paused, switched to LOW graphics, resumed ->', (await state()).state);
    }
    await page.waitForTimeout(250);
  }
  s = await state();
  L('end of run', s.state, 'time', s.run && s.run.time.toFixed(2), 'falls', s.run && s.run.falls);
  const victoryHow = s.state === 'victory' ? 'played' : 'not-finished';
  if (s.state === 'victory') { await page.waitForTimeout(3500); await shot('07-victory'); }
  const victoryRes = await page.evaluate(() => window.__game.lastResult);
  L('victory result', JSON.stringify(victoryRes));

  // 3) fail screen: next level, run the clock out
  if (await has('[data-testid=next]')) await tapSel('[data-testid=next]'); else await page.evaluate(() => window.__game.start(2));
  await page.waitForTimeout(1200);
  if (await has('[data-testid=skip]')) await tapSel('[data-testid=skip]');
  await waitState((st) => st.state === 'playing', 20000);
  await page.evaluate(() => { const g = window.__game; g.run.time = g.level.limit - 0.3; });
  s = await waitState((st) => st.state === 'fail', 8000);
  await page.waitForTimeout(1200);
  await shot('08-fail');
  L('fail state', s.state);
  await tapSel('[data-testid=menu]');
  await page.waitForTimeout(1000);
  const saveData = await page.evaluate(() => JSON.parse(localStorage.getItem('ballrun3d.save.v1') || '{}'));
  L('save data', JSON.stringify({ unlocked: saveData.unlocked, best: saveData.best, stars: saveData.stars, gems: saveData.gems }));
  await shot('09-menu-after');
  const won = victoryHow === 'played' && victoryRes && victoryRes.win;
  result = { ok: errors.length === 0 && touchOk && won && s.state === 'fail' && saveData.unlocked >= 2, touchOk, victoryHow, victoryRes, failOk: s.state === 'fail', unlocked: saveData.unlocked, errors };
} catch (e) {
  L('TEST EXCEPTION', e.stack || e.message);
  errors.push('exception: ' + e.message);
  try { await shot('99-exception'); } catch (_) { /* */ }
  result = { ok: false, errors };
}

await page.close();
const vid = await page.video()?.path();
await context.close();
await browser.close();
server.close();
if (vid && fs.existsSync(vid)) fs.renameSync(vid, path.join(outDir, 'gameplay.webm'));
fs.rmSync(path.join(outDir, 'video-raw'), { recursive: true, force: true });
fs.writeFileSync(path.join(outDir, 'log.txt'), log.join('\n') + '\n');
fs.writeFileSync(path.join(outDir, 'result.json'), JSON.stringify(result, null, 2));
console.log('RESULT', JSON.stringify(result));
process.exit(result.ok ? 0 : 1);
