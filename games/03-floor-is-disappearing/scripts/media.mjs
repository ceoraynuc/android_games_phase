// Proof media for Floor Is Disappearing: store-style stills + a gameplay video.
// Software rendering is too slow for real-time capture, so the game clock is taken over: every
// rendered frame advances exactly 1/30 s (CSS animations and timers are slowed to match) and the
// contestant is driven through the real on-screen joystick / JUMP button by the test autopilot.
// Usage: node scripts/media.mjs <outDir> [stills|video|all] [--dsf=2] [--only=a,b] [--seed=N]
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
const W = 844, H = 390, FPS = 30;
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
const PORT = Number(arg('port', 4634));
await new Promise((r) => server.listen(PORT, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

const APPL = { 1: 3, 2: 2, 3: 3, 4: 2, 5: 3, 6: 1, 7: 2, 8: 3 };
const PROGRESS = (unlocked) => ({ unlocked, best: { 1: 24.6, 2: 31.2, 3: 22.4, 4: 41.8, 5: 28.9, 6: 33.1, 7: 52.3, 8: 70.4 }, applause: Object.fromEntries(Object.entries(APPL).filter(([k]) => +k < unlocked)), wins: unlocked - 1, coins: 186, owned: ['bubblegum', 'banana', 'dino', 'chef'], costume: 'bubblegum', tutorialDone: true, settings: { graphics: 'high', music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.85 } });

async function open(saveData, { dsf = DSF, quality = 'high', seed } = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
  if (saveData) saveData.settings.graphics = quality;
  await page.addInitScript(([sd, seed]) => {
    if (sd) localStorage.setItem('floordisappearing.save.v1', JSON.stringify(sd));
    window.__noAutoQuality = true;
    if (seed !== undefined) window.__seed = seed;
    window.__tscale = 1;
    const st = window.setTimeout;
    window.setTimeout = (fn, ms, ...a) => st(fn, (ms || 0) / window.__tscale, ...a);
  }, [saveData, seed]);
  await page.goto(`http://localhost:${PORT}/index.html`);
  await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
  await page.waitForTimeout(1800);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await page.evaluate((fps) => {
    const g = window.__game;
    g.engine.stopRenderLoop();
    g.engine.getDeltaTime = () => 1000 / fps;
    window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
  }, FPS);
  return { ctx, page, cdp };
}

// slow the page's own timers/CSS animations so they match the stepped game clock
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
  }, on);
}

const st = (page) => page.evaluate(() => window.__game.debugState());
const step = (page, n) => page.evaluate((n) => window.__step(n), n);
async function shot(page, name) { await page.screenshot({ path: path.join(out, name + '.png'), timeout: 180000 }); console.log('still', name); }
async function untilLive(page, maxFrames = 400) { for (let i = 0; i < maxFrames; i += 10) { await step(page, 10); const s = await st(page); if (s.phase === 'live' && s.state === 'playing') return true; } return false; }
async function enterEpisode(S, n, { skipIntro = true } = {}) {
  await S.page.evaluate((n) => window.__game.start(n), n);
  for (let i = 0; i < 200; i++) { await S.page.waitForTimeout(100); await step(S.page, 1); if ((await st(S.page)).state === 'intro') break; }
  if (skipIntro) { await S.page.evaluate(() => window.__game._endIntro()); }
}

async function stills() {
  // menus
  if (want('menu') || want('guide') || want('wardrobe') || want('settings') || want('rules')) {
    const S = await open(PROGRESS(9), { seed: 5 });
    await setRate(S, 0.2);
    await step(S.page, 60);
    if (want('menu')) await shot(S.page, '01-main-menu');
    if (want('guide')) { await S.page.locator('[data-testid=levels]').tap(); await step(S.page, 25); await S.page.locator('.channel[data-set=hex]').tap(); await step(S.page, 30); await shot(S.page, '02-episode-guide'); await S.page.locator('[data-testid=back]').tap(); await step(S.page, 10); }
    if (want('wardrobe')) { await S.page.locator('[data-testid=wardrobe]').tap(); await step(S.page, 10); await S.page.locator('[data-testid=costume-crown]').tap(); await step(S.page, 50); await shot(S.page, '03-wardrobe'); await S.page.locator('[data-testid=back]').tap(); await step(S.page, 10); }
    if (want('settings')) { await S.page.locator('[data-testid=settings]').tap(); await step(S.page, 20); await shot(S.page, '13-settings'); await S.page.locator('[data-testid=back]').tap(); await step(S.page, 10); }
    if (want('rules')) { await S.page.locator('[data-testid=howto]').tap(); await step(S.page, 20); await shot(S.page, '14-rules'); }
    await S.ctx.close();
  }
  // intro + countdown + gameplay in each set
  const plays = [
    { key: 'intro', ep: 2, seed: 11, intro: true },
    { key: 'sq', ep: 2, seed: 11, at: [6, 13], names: ['05-gameplay-studio-a', '06-gameplay-crack'] },
    { key: 'hex', ep: 6, seed: 21, at: [8], names: ['07-gameplay-noodle-sweep'] },
    { key: 'deck', ep: 7, seed: 3, at: [16], names: ['08-gameplay-double-decker'] },
    { key: 'sky', ep: 9, seed: 9, at: [7, 14], names: ['09-gameplay-rooftop', '10-gameplay-rooftop-gust'] },
  ];
  for (const p of plays) {
    if (!want(p.key)) continue;
    const S = await open(PROGRESS(12), { seed: p.seed });
    await setRate(S, 0.25);
    if (p.intro) {
      await S.page.evaluate((n) => window.__game.start(n), p.ep);
      for (let i = 0; i < 200; i++) { await S.page.waitForTimeout(100); await step(S.page, 1); if ((await st(S.page)).state === 'intro') break; }
      await step(S.page, 75); await shot(S.page, '04-intro');
      await S.page.evaluate(() => window.__game._endIntro());
      await step(S.page, 30); await shot(S.page, '04b-countdown');
      await S.ctx.close(); continue;
    }
    await enterEpisode(S, p.ep);
    await driver(S.page, true);
    await untilLive(S.page);
    for (let k = 0; k < p.at.length; k++) {
      for (let i = 0; i < 600; i += 15) { await step(S.page, 15); const s = await st(S.page); if (s.time >= p.at[k] || s.state !== 'playing') break; }
      await shot(S.page, p.names[k]);
    }
    await S.ctx.close();
  }
  // round change, pause, win podium and fail replay
  if (want('round') || want('pause') || want('win')) {
    const S = await open(PROGRESS(12), { seed: 4 });
    await setRate(S, 0.25);
    await enterEpisode(S, 2); await driver(S.page, true); await untilLive(S.page);
    if (want('pause')) { await step(S.page, 60); await S.page.evaluate(() => window.__game.pause()); await step(S.page, 20); await shot(S.page, '12-pause'); await S.page.evaluate(() => window.__game.resume()); }
    // play until the round changes / the episode ends
    let roundShot = false;
    for (let i = 0; i < 4000; i += 6) {
      await step(S.page, 6);
      const s = await st(S.page);
      if (!roundShot && s.phase === 'roundEnd') { await step(S.page, 18); await shot(S.page, '11-round-over'); roundShot = true; }
      if (s.state === 'result') break;
    }
    const s = await st(S.page);
    console.log('episode 2 for stills:', s.result);
    if (s.result === 'won') { await step(S.page, 100); await step(S.page, 80); await shot(S.page, '15-victory'); }
    await S.ctx.close();
  }
  if (want('fail')) {
    const S = await open(PROGRESS(12), { seed: 8 });
    await setRate(S, 0.25);
    await enterEpisode(S, 5); await driver(S.page, true); await untilLive(S.page);
    await step(S.page, 150);
    await driver(S.page, false);
    await S.page.evaluate(() => { const g = window.__game, m = g.match, b = m.player; g.controls.reset(); for (const t of m.arena.tiles) if (Math.hypot(t.x - b.x, t.z - b.z) < 2.6) { t.state = 'warn'; t.cause = 'flash'; t.warnT = 0.6; t.warnDur = 0.7; } });
    for (let i = 0; i < 60; i++) { await step(S.page, 2); const s = await st(S.page); if (s.state === 'result') break; }
    await step(S.page, 10); await shot(S.page, '16-fail-replay');
    await step(S.page, 90); await shot(S.page, '17-fail');
    await S.ctx.close();
  }
}

async function video() {
  const frames = path.join(out, 'frames');
  fs.rmSync(frames, { recursive: true, force: true }); fs.mkdirSync(frames, { recursive: true });
  const seed = Number(arg('seed', 4));
  const ep = Number(arg('ep', 2));
  const S = await open(PROGRESS(12), { dsf: 1.5, seed });
  await setRate(S, 1 / 2.5);
  let n = 0;
  const grab = async (k = 1) => { for (let i = 0; i < k; i++) { await step(S.page, 1); await S.page.screenshot({ path: path.join(frames, String(n++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 88 }); } };
  await grab(75);                                   // menu, 2.5 s
  await S.page.locator('[data-testid=play]').tap({ noWaitAfter: true }).catch(() => {});
  await S.page.evaluate((e) => window.__game.start(e), ep);
  for (let i = 0; i < 200; i++) { await S.page.waitForTimeout(100); await step(S.page, 1); if ((await st(S.page)).state === 'intro') break; }
  await grab(80);                                   // intro crane
  await S.page.evaluate(() => window.__game._endIntro());
  await driver(S.page, true);
  for (let i = 0; i < 1500; i++) { await grab(1); if (i % 30 === 0) { const s = await st(S.page); if (s.state === 'result') break; } }
  const s = await st(S.page);
  console.log('video episode result', s.result, 'time', s.time.toFixed(1));
  await grab(170);                                  // podium / results
  await S.ctx.close();
  const mp4 = path.join(out, 'gameplay.mp4');
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', path.join(frames, '%05d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-vf', 'scale=1266:586:flags=lanczos', '-movflags', '+faststart', mp4]);
  console.log('video', mp4, n, 'frames', (n / FPS).toFixed(1), 's');
  fs.rmSync(frames, { recursive: true, force: true });
}

try {
  if (mode === 'stills' || mode === 'all') await stills();
  if (mode === 'video' || mode === 'all') await video();
} finally { await browser.close(); server.close(); }
