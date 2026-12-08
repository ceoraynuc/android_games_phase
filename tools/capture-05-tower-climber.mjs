// Headless smoke test + media for Tower Climber.
// Usage: node tools/capture-05-tower-climber.mjs <gameDir> <outDir>
// Serves <gameDir>/dist in Chromium at 844x390 with touch emulation. Walks the screens (menu, floors,
// wardrobe, settings), starts floor 1 from the Climb seal, checks real touch input (joystick drag
// moves Wren, a swipe on the right turns the camera, the shield jumps), pause -> settings -> Low ->
// resume, then climbs floor 1 with the test autopilot driving the ON-SCREEN controls (pointer events
// on the buckler joystick, the jump shield and the sprint pennant). The game clock is stepped
// (1/30 s per frame) because software rendering is slow. Then the fail banner (three falls on floor 2)
// and the save. Console errors fail the run (result.json ok:false).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/npm-tools/node_modules/x.js')('playwright')); }

const gameDir = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.join(gameDir, 'media-ci'));
const dist = path.join(gameDir, 'dist');
fs.mkdirSync(outDir, { recursive: true });
const W = 844, H = 390, STEP = 1 / 30;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end('not found'); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4605, r));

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
// screenshots are evidence, not pass criteria: a slow CI runner may time out on one, which is logged
const shot = async (name) => { try { await page.screenshot({ path: path.join(outDir, name + '.png'), timeout: 90000 }); L('shot', name, stamp()); } catch (e) { L('[warn] screenshot', name, 'skipped:', e.message.split('\n')[0]); } };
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
try {
  await page.goto('http://localhost:4605/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
  await page.waitForTimeout(2500);
  await shot('01-main-menu');

  // every screen
  await tapSel('[data-testid=floors]'); await page.waitForTimeout(1400); await shot('02-floors');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(700);
  await tapSel('[data-testid=wardrobe]'); await page.waitForTimeout(1400); await shot('03-wardrobe');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(700);
  await tapSel('[data-testid=settings]'); await page.waitForTimeout(1200); await shot('03b-settings');
  await tapSel('[data-testid=back]'); await page.waitForTimeout(700);
  L('screens ok');

  // floor 1 from the Climb seal
  await tapSel('[data-testid=play]');
  await page.waitForSelector('[data-testid=skip]', { timeout: 60000 });
  await page.waitForTimeout(900); await shot('04a-intro');
  await tapSel('[data-testid=skip]');
  await page.waitForSelector('[data-testid=tutorial-ok]', { timeout: 30000 });
  await page.waitForTimeout(600); await shot('04b-tutorial');
  await tapSel('[data-testid=tutorial-ok]');
  let s = await waitState((st) => st.state === 'play', 20000);
  L('state after tutorial', s.state);

  // 1) real touch: drag the joystick right -> Wren runs along the wall (+z)
  const z0 = s.pos.z;
  await touch('touchStart', [{ id: 1, x: 120, y: 290 }]);
  for (let k = 1; k <= 6; k++) { await touch('touchMove', [{ id: 1, x: 120 + k * 9, y: 290 }]); await page.waitForTimeout(40); }
  await page.waitForTimeout(250);
  await touch('touchEnd', []);
  const z1 = (await state()).pos.z;
  L('joystick drag moved z by', (z1 - z0).toFixed(2));
  // 2) swipe on the right half turns the camera
  const yaw0 = (await state()).camYawOff;
  await touch('touchStart', [{ id: 2, x: 560, y: 200 }]);
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [{ id: 2, x: 560 - k * 12, y: 200 }]); await page.waitForTimeout(25); }
  await touch('touchEnd', []);
  await page.waitForTimeout(200);
  const yaw1 = (await state()).camYawOff;
  L('camera swipe yaw change', (yaw1 - yaw0).toFixed(3));
  // 3) tap the jump shield (standing on the start landing)
  await waitState((st) => st.grounded && st.state === 'play', 5000);
  const y0 = (await state()).pos.y;
  const jb = await page.locator('[data-testid=jump]').boundingBox();
  await touch('touchStart', [{ id: 3, x: jb.x + jb.width / 2, y: jb.y + jb.height / 2 }]);
  await page.waitForTimeout(120);
  let maxY = y0;
  for (let k = 0; k < 6; k++) { maxY = Math.max(maxY, (await state()).pos.y); await page.waitForTimeout(40); }
  await touch('touchEnd', []);
  L('jump rose by', (maxY - y0).toFixed(2));
  const fallsBefore = (await state()).falls;
  const touchOk = z1 - z0 > 0.3 && Math.abs(yaw1 - yaw0) > 0.05 && maxY - y0 > 0.2 && maxY - y0 < 4 && fallsBefore === 0;
  L('touch checks', touchOk, 'falls so far', fallsBefore);

  // pause -> settings -> Low graphics -> resume
  await page.waitForTimeout(600);
  await tapSel('[data-testid=pause]'); await page.waitForTimeout(1200); await shot('06-pause');
  await tapSel('[data-testid=pause-settings]'); await page.waitForTimeout(900);
  await page.locator('.opts[data-k=graphics] button[data-val=low]').tap(); await page.waitForTimeout(500);
  await tapSel('[data-testid=back]'); await page.waitForTimeout(900);
  await tapSel('[data-testid=resume]'); await page.waitForTimeout(400);
  const q = await state();
  const pauseOk = q.state === 'play' && q.quality === 'low';
  L('paused, switched to LOW graphics, resumed ->', q.state, q.quality);
  // back to Medium for the rest of the media
  await page.evaluate(() => { const g = window.__game; g.save.setSetting('graphics', 'medium'); g.setQuality('medium'); });

  // 4) the autopilot climbs floor 1 through the on-screen controls
  await stepped(true);
  await page.evaluate(() => {
    const g = window.__game, c = g.controls;
    const zone = c.joyZone, jump = c.jumpBtn, sprint = c.sprintBtn;
    const ev = (el, type, x, y, id) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: id === 31 }));
    let down = false, origin = null, jumpHold = 0;
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (g.state !== 'play') { if (down) { ev(zone, 'pointerup', 0, 0, 31); down = false; } if (jumpHold) { ev(jump, 'pointerup', 0, 0, 32); jumpHold = 0; } return; }
      const ai = g.autoStick();
      const R = zone.getBoundingClientRect();
      if (!down) { origin = { x: R.left + 130, y: R.top + R.height - 110 }; ev(zone, 'pointerdown', origin.x, origin.y, 31); down = true; }
      const rad = c.joyRadius * c.size;
      ev(zone, 'pointermove', origin.x + ai.x * rad, origin.y - ai.y * rad, 31);
      if (ai.sprint !== c.sprint) { const b = sprint.getBoundingClientRect(); ev(sprint, 'pointerdown', b.left + 10, b.top + 10, 33); ev(sprint, 'pointerup', b.left + 10, b.top + 10, 33); }
      if (jumpHold > 0 && --jumpHold === 0) { const b = jump.getBoundingClientRect(); ev(jump, 'pointerup', b.left + 20, b.top + 20, 32); }
      if (ai.jump && jumpHold === 0) { const b = jump.getBoundingClientRect(); ev(jump, 'pointerdown', b.left + 20, b.top + 20, 32); jumpHold = 12; }
    });
  });
  let lastLog = -10, shots = 0;
  for (let i = 0; i < 700; i++) {
    await frames(6);
    s = await state();
    if (!s || s.state === 'result' || s.state === 'win') break;
    if (s.time - lastLog > 2) { lastLog = s.time; L('play', stamp(), s.state, 't', s.time.toFixed(1), 'idx', s.idx, 'pos', s.pos.x.toFixed(2), s.pos.y.toFixed(2), s.pos.z.toFixed(2), 'coins', s.coins, 'falls', s.falls); }
    if (shots < 3 && s.time > 2.5 + shots * 3) { shots++; await shot('05-gameplay-' + shots); }
  }
  await frames(60);
  s = await state();
  L('end of climb', s.state, 'time', s.time.toFixed(1), 'falls', s.falls, 'coins', s.coins);
  // stay on the stepped clock (live rendering is too slow on CI runners for screenshots)
  await page.evaluate(() => { const g = window.__game; if (window.__driver) g.scene.onBeforeRenderObservable.remove(window.__driver); });
  await frames(30); await page.waitForTimeout(2600); await frames(2);
  const runRes = await page.evaluate(() => window.__game.lastResult);
  await shot(runRes && runRes.win ? '07-victory' : '07-not-won');
  L('result', JSON.stringify(runRes));

  // 5) fail banner: floor 2, fall three times
  if (await has('[data-testid=next]')) await tapSel('[data-testid=next]'); else await page.evaluate(() => window.__game.start(2));
  await frames(90);
  for (let k = 0; k < 3; k++) {
    await page.evaluate(() => { const g = window.__game; if (g.state === 'intro') g.skipIntro(); });
    await frames(4);
    await page.evaluate(() => { const g = window.__game; g.body.pos.y = g.level.killY - 1; });
    await frames(45);
    L('after fall', k + 1, (await state()).state);
  }
  s = await state();
  await frames(10); await page.waitForTimeout(1500); await frames(2);
  await shot('08-fail');
  const failOk = s.state === 'result' && (await page.evaluate(() => window.__game.lastResult && window.__game.lastResult.win === false)) && (await has('[data-testid=retry]'));
  L('fail banner', failOk);
  await tapSel('[data-testid=menu]'); await frames(30); await page.waitForTimeout(1200); await frames(2);
  await shot('09-menu-after');
  const saveData = await page.evaluate(() => JSON.parse(localStorage.getItem('towerclimber.save.v1') || '{}'));
  L('save', JSON.stringify({ unlocked: saveData.unlocked, best: saveData.best, seals: saveData.seals, purse: saveData.purse }));
  const won = !!(runRes && runRes.win);
  result = { ok: errors.length === 0 && touchOk && pauseOk && won && failOk && saveData.unlocked >= 2, touchOk, pauseOk, won, runRes, failOk, unlocked: saveData.unlocked, errors };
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
