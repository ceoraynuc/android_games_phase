// Headless smoke test + media capture for Floor Is Disappearing.
// Usage: node tools/capture-03-floor-is-disappearing.mjs <gameDir> <outDir>
// Serves <gameDir>/dist in Chromium at 844x390 with touch emulation, walks every screen (episode
// guide, wardrobe, rules, settings), checks real touch input (joystick, JUMP, camera swipe), then
// plays episode 1 to the win by driving the on-screen joystick and JUMP button with the game's
// autopilot. Software rendering is slow, so for the run the game clock is stepped: every rendered
// frame advances exactly 1/24 s and the driver acts on every frame. Also checks pause -> settings ->
// Low -> resume, the fail screen and the save. Console errors make the run fail (result.json ok).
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
await new Promise((r) => server.listen(4603, r));

const log = [], errors = [];
const L = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') { errors.push('console: ' + m.text()); L('[error]', m.text()); } });
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); L('[pageerror]', e.message); });
await page.addInitScript(() => { window.__noAutoQuality = true; window.__seed = 7920; });
const cdp = await context.newCDPSession(page);
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';
const shot = async (name) => { await page.screenshot({ path: path.join(outDir, name + '.png') }); L('shot', name, stamp()); };
const state = () => page.evaluate(() => (window.__game ? window.__game.debugState() : null));
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const tapSel = async (sel) => { await page.locator(sel).first().tap(); };
const has = async (sel) => (await page.locator(sel).count()) > 0;
const waitState = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s && fn(s)) return s; await page.waitForTimeout(100); } return state(); };
// stepped clock: n frames of exactly STEP seconds each
const stepped = async (on) => page.evaluate(([on, step]) => {
  const g = window.__game;
  if (on) { g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => step * 1000; window.__frames = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; }
  else { delete g.engine.getDeltaTime; g.engine.runRenderLoop(() => g.scene.render()); }
}, [on, STEP]);
const frames = (n) => page.evaluate((n) => window.__frames(n), n);

let result = { ok: false };
try {
  await page.goto('http://localhost:4603/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 90000 });
  await page.waitForTimeout(2500);
  await shot('01-main-menu');

  // every screen
  await tapSel('[data-testid=levels]'); await page.waitForTimeout(1500); await shot('02-episode-guide');
  await tapSel('.channel[data-set=hex]'); await page.waitForTimeout(1200); await shot('02b-episode-guide-hex');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(800);
  await tapSel('[data-testid=wardrobe]'); await page.waitForTimeout(1200);
  await tapSel('[data-testid=costume-dino]'); await page.waitForTimeout(1200); await shot('03-wardrobe');
  const buyBtn = await has('[data-testid=buy]');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(800);
  await tapSel('[data-testid=settings]'); await page.waitForTimeout(800); await shot('03b-settings');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  await tapSel('[data-testid=howto]'); await page.waitForTimeout(800); await shot('03c-rules');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(500);
  L('screens ok, wardrobe shows a buy button:', buyBtn);

  // episode 1 from the guide
  await tapSel('[data-testid=levels]'); await page.waitForTimeout(800);
  await tapSel('[data-testid=level-1]');
  await page.waitForSelector('[data-testid=skip]', { timeout: 120000 }).catch(() => {});
  await page.waitForTimeout(1500);
  if (await has('[data-testid=skip]')) { await shot('04a-intro'); await tapSel('[data-testid=skip]'); L('intro skipped'); }
  await page.waitForTimeout(600);
  if (await has('[data-testid=tutorial-ok]')) { await shot('04b-tutorial'); await tapSel('[data-testid=tutorial-ok]'); L('tutorial closed'); }
  await page.waitForTimeout(400);
  // camera swipe on the right side during the countdown
  const yaw0 = await page.evaluate(() => window.__game.camYaw);
  await touch('touchStart', [{ id: 5, x: 600, y: 220 }]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [{ id: 5, x: 600 - k * 12, y: 220 }]); await page.waitForTimeout(16); }
  await touch('touchEnd', []);
  await page.waitForTimeout(300);
  const yaw1 = await page.evaluate(() => window.__game.camYaw);
  L('camera swipe yaw change', (yaw1 - yaw0).toFixed(3));
  let s = await waitState((st) => st.phase === 'live' && st.state === 'playing', 90000);
  L('phase after countdown', s.phase);
  await shot('04c-go');

  // 1) real touch: hold the joystick forward, then tap JUMP
  const pA = (await state()).pos;
  await touch('touchStart', [{ id: 1, x: 130, y: 290 }]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ id: 1, x: 130, y: 290 - k * 9 }]); await page.waitForTimeout(30); }
  await page.waitForTimeout(700);
  await touch('touchEnd', []);
  const pB = (await state()).pos;
  const moved = Math.hypot(pB.x - pA.x, pB.z - pA.z);
  L('real-touch joystick moved the bean by', moved.toFixed(2), 'm');
  const yA = (await state()).pos.y;
  await page.evaluate(() => { const g = window.__game; window.__fc = 0; window.__maxY = -1e9; window.__fcObs = g.scene.onAfterRenderObservable.add(() => { window.__fc++; window.__maxY = Math.max(window.__maxY, g.match.player.y); }); });
  const jr = await page.locator('[data-testid=jump]').boundingBox();
  await touch('touchStart', [{ id: 2, x: jr.x + jr.width / 2, y: jr.y + jr.height / 2 }]);
  const tJ = Date.now();
  while (Date.now() - tJ < 8000 && (await page.evaluate(() => window.__fc)) < 5) await page.waitForTimeout(50);
  const yB = await page.evaluate(() => { const g = window.__game; g.scene.onAfterRenderObservable.remove(window.__fcObs); return window.__maxY; });
  await touch('touchEnd', []);
  L('real-touch jump raised the bean by', (yB - yA).toFixed(2), 'm');
  const touchOk = moved > 0.5 && yB - yA > 0.3 && Math.abs(yaw1 - yaw0) > 0.05;

  // 2) the rest of the episode: stepped clock, driver pushes pointer events onto the joystick + JUMP every frame
  await stepped(true);
  await page.evaluate(() => {
    const g = window.__game, c = g.controls;
    const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 11 }));
    let joyDown = false, jumpDown = false, jx = 0, jy = 0;
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (!c.el) { joyDown = false; return; }
      const zr = c.joyZone.getBoundingClientRect();
      const hx = zr.left + 120, hy = zr.top + zr.height - 100;
      if (g.state !== 'playing') { if (joyDown) { ev(c.joyZone, 'pointerup', 11, hx, hy); joyDown = false; } if (jumpDown) { ev(c.jumpBtn, 'pointerup', 12, jx, jy); jumpDown = false; } return; }
      const ai = g.getAutoInput();
      if (!joyDown) { ev(c.joyZone, 'pointerdown', 11, hx, hy); joyDown = true; }
      ev(c.joyZone, 'pointermove', 11, hx + ai.x * 52, hy - ai.y * 52);
      const r = c.jumpBtn.getBoundingClientRect(); jx = r.x + r.width / 2; jy = r.y + r.height / 2;
      if (ai.jump && !jumpDown) { ev(c.jumpBtn, 'pointerdown', 12, jx, jy); jumpDown = true; }
      else if (jumpDown && !ai.held) { ev(c.jumpBtn, 'pointerup', 12, jx, jy); jumpDown = false; }
    });
  });
  let pauseDone = false, shots = 0, lastShotT = 0, lastDbg = -10;
  for (let i = 0; i < 2400; i++) {
    await frames(6);
    s = await state();
    if (!s || s.state === 'result') break;
    if (s.time - lastDbg > 4) { lastDbg = s.time; L('play', stamp(), s.phase, 'round', s.round, 't', s.time.toFixed(1), 'rivals', s.npcAlive, 'coins', s.coins, 'pos', s.pos.x.toFixed(1), s.pos.y.toFixed(1), s.pos.z.toFixed(1)); }
    if (s.phase === 'live' && shots < 3 && s.time - lastShotT > 7 && s.time > 3) { lastShotT = s.time; shots++; await shot('05-gameplay-' + shots); }
    if (!pauseDone && s.phase === 'live' && s.time > 6) {
      pauseDone = true;
      await stepped(false);
      await tapSel('[data-testid=pause]'); await page.waitForTimeout(900); await shot('06-pause');
      await tapSel('[data-testid=pause-settings]'); await page.waitForTimeout(600);
      await page.locator('.keys[data-k=graphics] button[data-v=low]').tap(); await page.waitForTimeout(500);
      await tapSel('[data-testid=back]'); await page.waitForTimeout(600);
      await tapSel('[data-testid=resume]'); await page.waitForTimeout(200);
      L('paused, switched to LOW graphics, resumed ->', (await state()).state, (await state()).quality);
      await stepped(true);
    }
  }
  s = await state();
  L('end of run', s.state, s.result, 'time', s.time.toFixed(1), 'coins', s.coins);
  await frames(60); await stepped(false); await page.waitForTimeout(2500);
  await shot(s.result === 'won' ? '07-victory' : '07-not-won');
  const runRes = await page.evaluate(() => window.__game.lastResult);
  L('result', JSON.stringify(runRes));
  await page.evaluate(() => { const g = window.__game; if (window.__driver) g.scene.onBeforeRenderObservable.remove(window.__driver); });

  // 3) fail screen: episode 2, the floor under the player (and around it) drops
  if (await has('[data-testid=next]')) await tapSel('[data-testid=next]'); else await page.evaluate(() => window.__game.start(2));
  await page.waitForSelector('[data-testid=skip]', { timeout: 120000 }).catch(() => {});
  if (await has('[data-testid=skip]')) await tapSel('[data-testid=skip]');
  await waitState((st) => st.phase === 'live', 30000);
  await page.evaluate(() => { const m = window.__game.match, b = m.player; for (const t of m.arena.tiles) if (Math.hypot(t.x - b.x, t.z - b.z) < 3.2) { t.state = 'gone'; t.goneT = 0; } });
  s = await waitState((st) => st.state === 'result', 20000);
  await page.waitForTimeout(3500);
  await shot('08-fail');
  const failOk = s.state === 'result' && s.result === 'lost' && (await has('[data-testid=retry]'));
  L('fail screen', failOk);
  await tapSel('[data-testid=menu]');
  await page.waitForTimeout(1200);
  const saveData = await page.evaluate(() => JSON.parse(localStorage.getItem('floordisappearing.save.v1') || '{}'));
  L('save', JSON.stringify({ unlocked: saveData.unlocked, best: saveData.best, applause: saveData.applause, coins: saveData.coins }));
  await shot('09-menu-after');
  const won = runRes && runRes.win;
  result = { ok: errors.length === 0 && touchOk && won && failOk && saveData.unlocked >= 2, touchOk, won, runRes, failOk, unlocked: saveData.unlocked, errors };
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
