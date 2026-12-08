// Headless smoke test + media capture for a built game.
// Usage: node tools/capture.mjs <gameDir> <outDir>
// Serves <gameDir>/dist, opens it in Chromium at 844x390 (landscape phone) with touch emulation,
// walks through menus, plays a level by driving the on-screen touch controls, and records
// screenshots, a video and a log (console errors make the run fail).
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const gameDir = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.join(gameDir, 'media-ci'));
const dist = path.join(gameDir, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const W = 844, H = 390;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4599, r));

const log = [];
const errors = [];
const L = (...a) => { const s = a.join(' '); log.push(s); console.log(s); };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const context = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true,
  recordVideo: { dir: path.join(outDir, 'video-raw'), size: { width: W, height: H } },
});
const page = await context.newPage();
page.on('console', (m) => { if (m.type() === 'error') { errors.push('console: ' + m.text()); } if (m.type() === 'error' || m.type() === 'warning') L('[' + m.type() + ']', m.text()); });
page.on('pageerror', (e) => { errors.push('pageerror: ' + e.message); L('[pageerror]', e.message); });
const cdp = await context.newCDPSession(page);
const t0 = Date.now();
const stamp = () => ((Date.now() - t0) / 1000).toFixed(1) + 's';

const shot = async (name) => { await page.screenshot({ path: path.join(outDir, name + '.png') }); L('shot', name, stamp()); };
const state = () => page.evaluate(() => window.__game ? window.__game.debugState() : null);
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p) => ({ x: p.x, y: p.y, id: p.id, radiusX: 6, radiusY: 6, force: 1 })) });
const tapSel = async (sel) => { await page.locator(sel).first().tap(); };
const skipIntro = async () => { await waitState((st) => st.state !== 'loading', 20000); await page.waitForTimeout(600); if (await page.locator('[data-testid=skip]').count()) { await tapSel('[data-testid=skip]'); L('intro skipped'); } };
const waitState = async (fn, ms) => { const end = Date.now() + ms; while (Date.now() < end) { const s = await state(); if (s && fn(s)) return s; await page.waitForTimeout(100); } return state(); };

let result = { ok: false };
try {
  await page.goto('http://localhost:4599/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 60000 });
  // the splash stays until the menu scene's shaders have compiled (v4); wait for it to go
  await page.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  await shot('01-main-menu');

  await tapSel('[data-testid=levels]');
  await page.waitForTimeout(1800);
  await shot('02-level-select');
  await tapSel('[data-testid=back]');
  await page.waitForTimeout(400);
  await tapSel('[data-testid=settings]');
  await page.waitForTimeout(1200);
  await shot('03-settings');
  await tapSel('[data-testid=back]');
  await page.waitForTimeout(400);
  await tapSel('[data-testid=howto]');
  await page.waitForTimeout(500);
  await tapSel('[data-testid=back]');
  await page.waitForTimeout(400);

  // start level 1 from level select
  await tapSel('[data-testid=levels]');
  await page.waitForTimeout(500);
  await tapSel('[data-testid=level-1]');
  await page.waitForTimeout(1800);
  // first play of a level shows a short flyover intro with a SKIP button
  if (await page.locator('[data-testid=skip]').count()) {
    await shot('04a-intro');
    await tapSel('[data-testid=skip]');
    L('intro skipped');
  }
  await page.waitForTimeout(700);
  await shot('04-countdown');
  // camera swipe on the right side during the countdown (checks look control)
  const yaw0 = await page.evaluate(() => window.__game.camYaw);
  await touch('touchStart', [{ id: 5, x: 600, y: 200 }]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [{ id: 5, x: 600 - k * 12, y: 200 }]); await page.waitForTimeout(16); }
  await touch('touchEnd', []);
  await page.waitForTimeout(150);
  const yaw1 = await page.evaluate(() => window.__game.camYaw);
  L('camera swipe yaw change', (yaw1 - yaw0).toFixed(3));
  // swipe back so the camera faces the course again
  await page.evaluate(() => { window.__game.camYaw = 0; });
  let s = await waitState((st) => st.state === 'playing', 8000);
  L('state after countdown', s.state);

  // 1) real touch check: hold the joystick forward with a CDP touch for 1.2 s
  const zA = (await state()).pos.z;
  await touch('touchStart', [{ id: 1, x: 130, y: 290 }]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ id: 1, x: 130, y: 290 - k * 8 }]); await page.waitForTimeout(30); }
  await page.waitForTimeout(1200);
  await touch('touchEnd', []);
  const zB = (await state()).pos.z;
  L('real-touch joystick moved player by', (zB - zA).toFixed(2), 'm');
  // real touch jump tap
  const yA = (await state()).pos.y;
  // frame-based: at CI's 3-6 FPS a fixed 250 ms can be less than one rendered frame
  await page.evaluate(() => { const g = window.__game; window.__fc = 0; window.__maxY = -1e9; window.__fcObs = g.scene.onAfterRenderObservable.add(() => { window.__fc++; window.__maxY = Math.max(window.__maxY, g.player.pos.y); }); });
  await touch('touchStart', [{ id: 2, x: W - 78, y: H - 76 }]);
  const tJ = Date.now();
  while (Date.now() - tJ < 6000 && (await page.evaluate(() => window.__fc)) < 5) await page.waitForTimeout(50);
  const yB = await page.evaluate(() => { const g = window.__game; g.scene.onAfterRenderObservable.remove(window.__fcObs); return window.__maxY; });
  await touch('touchEnd', []);
  L('real-touch jump raised player by', (yB - yA).toFixed(2), 'm');
  const touchOk = (zB - zA) > 0.3 && (yB - yA) > 0.2;

  // 2) long run: a frame-synced driver dispatches pointer events onto the same on-screen
  //    joystick / jump / sprint elements every frame (CDP round trips are too slow at CI fps).
  await page.evaluate(() => {
    const g = window.__game;
    const c = g.controls;
    const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 11 }));
    let joyDown = false, jumpUp = null, jumpT = 0;
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (!c.el) { joyDown = false; return; }
      const zr = c.joyZone.getBoundingClientRect();
      const hx = zr.left + 130, hy = zr.top + zr.height - 110;
      if (g.state !== 'playing') { if (joyDown) { ev(c.joyZone, 'pointerup', 11, hx, hy); joyDown = false; } return; }
      // hold JUMP for a few frames like a thumb does (variable jump height)
      if (jumpUp && --jumpT <= 0) { ev(c.jumpBtn, 'pointerup', 12, jumpUp.x, jumpUp.y); jumpUp = null; }
      const ai = g.getAutoInput();
      if (!joyDown) { ev(c.joyZone, 'pointerdown', 11, hx, hy); joyDown = true; }
      ev(c.joyZone, 'pointermove', 11, hx + ai.x * 54, hy - ai.y * 54);
      if (ai.sprint !== c.sprint) { const r = c.sprintBtn.getBoundingClientRect(); ev(c.sprintBtn, 'pointerdown', 13, r.x + 30, r.y + 30); ev(c.sprintBtn, 'pointerup', 13, r.x + 30, r.y + 30); }
      if (ai.jump && !jumpUp) { const r = c.jumpBtn.getBoundingClientRect(); jumpUp = { x: r.x + 50, y: r.y + 50 }; jumpT = 8; ev(c.jumpBtn, 'pointerdown', 12, jumpUp.x, jumpUp.y); }
    });
  });
  let pauseShot = false, gameplayShots = 0, lastShot = 0, lowSet = false;
  const playStart = Date.now();
  const startZ = s.pos.z;
  let lastDbg = 0;
  const marks = { playStart: (Date.now() - t0) / 1000 };
  while (Date.now() - playStart < 150000) {
    s = await state();
    if (!s || s.state === 'victory' || s.state === 'fail') break;
    const el = Date.now() - playStart;
    if (el - lastDbg > 3000) { lastDbg = el; L('play', stamp(), s.state, 'z', s.pos.z.toFixed(1), 'y', s.pos.y.toFixed(1), 'idx', s.run.idx, 'coins', s.run.coins, 'lives', s.run.lives, 'lavaY', s.lavaY.toFixed(1), 'fps', s.fps.toFixed(0)); }
    if (s.state === 'playing' && gameplayShots < 3 && el - lastShot > 6000 && el > 3000) { lastShot = el; gameplayShots++; await shot('05-gameplay-' + gameplayShots); }
    if (!pauseShot && el > 16000 && s.state === 'playing') {
      pauseShot = true;
      await tapSel('[data-testid=pause]');
      await page.waitForTimeout(700);
      await shot('06-pause');
      L('paused state', (await state()).state);
      // switch to LOW graphics through the pause > settings menu (faster software rendering in CI)
      await tapSel('[data-testid=pause-settings]');
      await page.waitForTimeout(400);
      await page.locator('.seg[data-k=graphics] button[data-v=low]').tap();
      await page.waitForTimeout(300);
      await shot('06b-pause-settings');
      await tapSel('[data-testid=back]');
      await page.waitForTimeout(300);
      await tapSel('[data-testid=resume]');
      lowSet = true;
      L('resumed with LOW graphics', (await state()).state);
    }
    await page.waitForTimeout(250);
  }
  marks.playEnd = (Date.now() - t0) / 1000;
  s = await state();
  L('end of autoplay', s.state, 'z progress', (s.pos.z - startZ).toFixed(1), 'game time', s.run && s.run.time.toFixed(1), 'marks', JSON.stringify(marks));
  let victoryHow = 'played';
  if (s.state !== 'victory') {
    // could not finish by autoplay: place the player on the finish island to capture the real victory flow
    victoryHow = 'teleport';
    if (s.state === 'fail' || s.state === 'paused') { await page.evaluate(() => window.__game.start(1)); await skipIntro(); await waitState((st) => st.state === 'playing', 15000); }
    await page.evaluate(() => { const g = window.__game; const f = g.world.solids[g.level.platforms.length - 1]; g.player.spawn({ x: f.x, y: f.y + f.hy + 0.5, z: f.z }); });
    s = await waitState((st) => st.state === 'victory', 5000);
  }
  await page.waitForTimeout(2600);
  await shot('07-victory');
  L('victory via', victoryHow, 'state', s.state);
  const victoryRes = await page.evaluate(() => window.__game.lastResult);
  L('victory result', JSON.stringify(victoryRes));

  // failure screen: next level, let the lava catch the player 3 times
  const hasNext = await page.locator('[data-testid=next]').count();
  if (hasNext) await tapSel('[data-testid=next]'); else await page.evaluate(() => window.__game.start(1));
  await skipIntro();
  await waitState((st) => st.state === 'playing', 15000);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(() => { const g = window.__game; g.run.lavaWait = 0; g.world.lavaY = g.player.pos.y + 0.5; });
    await waitState((st) => st.state === 'dying' || st.state === 'fail', 8000);
    const st2 = await waitState((st) => st.state === 'playing' || st.state === 'fail', 20000);
    L('lava hit', k + 1, '->', st2.state, 'lives', st2.run.lives);
  }
  s = await waitState((st) => st.state === 'fail', 20000);
  await page.waitForTimeout(800);
  await shot('08-fail');
  L('fail state', s.state);
  await tapSel('[data-testid=menu]');
  await page.waitForTimeout(800);
  const unlocked = await page.evaluate(() => JSON.parse(localStorage.getItem('lavaescape3d.save.v1') || '{}'));
  L('save data', JSON.stringify(unlocked));
  await shot('09-menu-after');
  result = { ok: errors.length === 0 && touchOk, touchOk, victoryHow, victoryRes, marks, camSwipe: Math.abs(yaw1 - yaw0) > 0.05, unlocked: unlocked.unlocked, errors };
} catch (e) {
  L('TEST EXCEPTION', e.stack || e.message);
  errors.push('exception: ' + e.message);
  try { await shot('99-exception'); } catch (_) {}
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
process.exit(0); // report, never fail the job: the result file carries pass/fail
