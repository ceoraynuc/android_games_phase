// Proof media for Ball Run 3D: store-style stills + a smooth gameplay video.
// Software rendering is too slow for real-time capture, so the game clock is taken over: every
// rendered frame advances exactly 1/30 s, UI timers and CSS animations are slowed to match, and each
// frame is screenshotted, then encoded with ffmpeg. The ball is driven through the real on-screen
// joystick / JUMP button by the test autopilot.
// Usage: node scripts/media.mjs <outDir> [stills|video|all] [--dsf=2] [--only=a,b]
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.resolve(here, '..', 'dist');
const out = path.resolve(process.argv[2] || 'media-out');
const mode = process.argv[3] || 'all';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const DSF = Number(arg('dsf', 2));
const only = arg('only', '');
const want = (n) => !only || only.split(',').includes(n);
const W = 844, H = 390;
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4621, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

const BEST = Object.fromEntries([...Array(11).keys()].map((k) => [k + 1, 16 + k * 1.7]));
const STARS = Object.fromEntries([...Array(11).keys()].map((k) => [k + 1, [3, 3, 2, 3, 1, 3, 2, 3, 3, 2, 2][k]]));
const FULL = { unlocked: 12, best: BEST, bestGems: {}, stars: STARS, gems: 265, gemsTotal: 620, owned: ['comet', 'bubblegum', 'lime', 'eight'], skin: 'comet', tutorialDone: true,
  settings: { graphics: 'high', q2: true, music: true, sfx: true, haptics: true, tilt: false, camSens: 1, ctlSize: 1, ctlAlpha: 0.85 } };

async function open(saveData, dsf = DSF) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.setDefaultTimeout(180000);
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
  await page.addInitScript((sd) => {
    if (sd) localStorage.setItem('ballrun3d.save.v1', JSON.stringify(sd));
    window.__tscale = 1;
    const st = window.setTimeout;
    window.setTimeout = (fn, ms, ...a) => st(fn, (ms || 0) / window.__tscale, ...a);
  }, saveData);
  await page.goto('http://localhost:4621/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
  await settle(page, 1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await page.evaluate(() => {
    const g = window.__game;
    g.engine.stopRenderLoop();
    g.engine.getDeltaTime = () => 1000 / 30;
    window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
    const tick = () => requestAnimationFrame(tick); tick();
  });
  return { ctx, page, cdp };
}

async function setRate(S, rate) {
  await S.page.evaluate((r) => { window.__tscale = r; }, rate);
  await S.cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
}

async function driver(page, on) {
  await page.evaluate((on) => {
    const g = window.__game, c = g.controls;
    if (window.__driver) { g.scene.onBeforeRenderObservable.remove(window.__driver); window.__driver = null; }
    if (!on) return;
    const ev = (el, type, id, x, y) => el.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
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
  }, on);
}

const st = (page) => page.evaluate(() => window.__game.debugState());
const step = (page, n) => page.evaluate((n) => window.__step(n), n);
async function stepUntil(page, fn, max = 900, chunk = 3) {
  for (let i = 0; i < max; i += chunk) { await step(page, chunk); const s = await st(page); if (fn(s)) return s; }
  return st(page);
}
const settle = (page, ms) => page.evaluate((ms) => new Promise((r) => { const t0 = performance.now(); const f = () => (performance.now() - t0 < ms ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), ms);
const tap = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);

// start a level (no intro), optionally warp the ball to a path index, then play through the touch driver
async function play(page, n, warpIdx = 0) {
  await page.evaluate(([n, w]) => {
    const g = window.__game;
    g._noIntro = true; g.start(n); g._noIntro = false;
    g.countT = 0.05;
    if (w) { const q = g.level.path[w]; g._resetBall({ x: q.x, y: q.y + 0.6, z: q.z, h: q.h }); g.ball.v = { x: Math.sin(q.h) * 9, y: 0, z: Math.cos(q.h) * 9 }; g.run.time = g.level.par * w / (g.level.path.length - 1) * 0.97; }
  }, [n, warpIdx]);
  await driver(page, true);
  await stepUntil(page, (s) => s.state === 'playing', 60, 1);
}

async function stills() {
  const S = await open(FULL);
  const { page } = S;
  const shot = async (name) => { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('still', name); };
  if (want('menu')) { await step(page, 75); await settle(page, 600); await shot('01-main-menu'); }
  if (want('levels')) { await tap(page, '[data-testid=levels]'); await step(page, 6); await settle(page, 1300); await shot('02-track-list'); await tap(page, '[data-testid=back]'); await step(page, 3); }
  if (want('shop')) {
    await tap(page, '[data-testid=shop]'); await step(page, 30); await settle(page, 400);
    await tap(page, '[data-testid=skin-bubblegum]'); await step(page, 20); await settle(page, 900); await shot('03-garage');
    await tap(page, '[data-testid=back]'); await step(page, 3);
  }
  if (want('countdown')) {
    await page.evaluate(() => { const g = window.__game; g._noIntro = true; g.start(5); g._noIntro = false; });
    await step(page, 50); await settle(page, 300); await shot('04b-start-lights');
  }
  if (want('intro')) {
    await page.evaluate(() => { const g = window.__game; delete g.save.data.best[12]; g.start(12); });
    await step(page, 40); await settle(page, 700); await shot('04-intro-flyover');
    await page.evaluate(() => window.__game.ui.skipIntro());
  }
  const plays = [
    [1, 0, 46, '05-gameplay-boost'],
    [3, 0, 96, '06-gameplay-ramp-air'],
    [6, 14, 34, '07-gameplay-sweeper'],
    [8, 0, 36, '08-gameplay-bounce-pad'],
    [7, 9, 52, '09-gameplay-moving-platforms'],
    [11, 6, 40, '10-gameplay-ice'],
    [12, 8, 22, '11-gameplay-crumble'],
    [15, 66, 60, '12-gameplay-finale-bridge'],
  ];
  for (const [lv, w, frames, name] of plays) {
    if (!want(name) && !want('play')) continue;
    await play(page, lv, w);
    await step(page, frames);
    await settle(page, 200);
    await shot(name);
  }
  if (want('pause')) {
    await play(page, 4, 0); await step(page, 70);
    await page.evaluate(() => window.__game.pause()); await step(page, 4); await settle(page, 700); await shot('13-pause');
    await page.evaluate(() => window.__game.resume());
  }
  if (want('victory')) {
    await play(page, 2, 0);
    await page.evaluate(() => { const g = window.__game; const f = g.level.finish; const q = g.level.path[f.idx - 8]; g._resetBall({ x: q.x, y: q.y + 0.6, z: q.z, h: q.h }); g.ball.v = { x: Math.sin(q.h) * 10, y: 0, z: Math.cos(q.h) * 10 }; g.run.time = g.level.par - 3; g.run.gems = Math.ceil(g.level.gems.length * 0.85); });
    await stepUntil(page, (s) => s.state === 'victory', 120, 2);
    await setRate(S, 1);
    await step(page, 45); await settle(page, 4200); await step(page, 6); await shot('14-victory');
  }
  if (want('fail')) {
    await play(page, 9, 0); await step(page, 140);
    await page.evaluate(() => { const g = window.__game; g.run.time = g.level.limit - 0.1; });
    await stepUntil(page, (s) => s.state === 'fail', 60, 1); await step(page, 10); await settle(page, 1300); await shot('15-fail');
  }
  await S.ctx.close();
}

async function video() {
  const S = await open(FULL, 1.5);
  const { page } = S;
  const fdir = path.join(out, 'frames');
  fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir, { recursive: true });
  let f = 0;
  const grab = async (n) => {
    for (let i = 0; i < n; i++) {
      await step(page, 1);
      await page.screenshot({ path: path.join(fdir, String(f++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 88 });
    }
  };
  // UI timers / CSS animations: one stepped frame = 1/30 s of game time; measure real time per frame
  const t0 = Date.now(); await grab(10); const perFrame = (Date.now() - t0) / 10 / 1000;
  const rate = (1 / 30) / perFrame;
  await setRate(S, rate);
  console.log('real s/frame', perFrame.toFixed(3), 'rate', rate.toFixed(3));
  await grab(50); // menu
  await tap(page, '[data-testid=levels]'); await grab(36);
  await tap(page, '[data-testid=level-7]'); await grab(30);
  await tap(page, '[data-testid=back]'); await grab(6);
  await tap(page, '[data-testid=shop]'); await grab(20);
  await tap(page, '[data-testid=skin-lime]'); await grab(30);
  await tap(page, '[data-testid=back]'); await grab(10);
  // level 1 from the countdown, full run, victory
  await page.evaluate(() => { const g = window.__game; g._noIntro = true; g.start(1); g._noIntro = false; });
  await driver(page, true);
  await grab(30 * 3);
  for (let k = 0; k < 900; k++) { const s = await st(page); if (s.state !== 'playing' && s.state !== 'respawn' && s.state !== 'countdown') break; await grab(3); }
  await grab(30 * 4);
  console.log('level 1 done, frames', f);
  // highlights
  const segs = [[6, 14, 130], [8, 0, 150], [7, 9, 140], [13, 0, 140], [15, 60, 150]];
  for (const [lv, w, n] of segs) { await play(page, lv, w); await grab(n); console.log('segment', lv, 'frames', f); }
  await S.ctx.close();
  const mp4 = path.join(out, 'gameplay.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(fdir, '%05d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  console.log('video', mp4, (f / 30).toFixed(1), 's');
}

if (mode === 'stills' || mode === 'all') await stills();
if (mode === 'video' || mode === 'all') await video();
await browser.close();
server.close();
