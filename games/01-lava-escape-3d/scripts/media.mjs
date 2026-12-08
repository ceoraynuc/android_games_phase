// Proof media for Lava Escape 3D: store-style stills + a smooth gameplay video.
// The game is stepped frame-by-frame at a fixed 1/30 s (software rendering is too slow for
// real-time capture), CSS animations and UI timers are slowed to match, and every frame is
// screenshotted, then encoded with ffmpeg.
// Usage: node scripts/media.mjs <outDir> [stills|video|all] [--dsf=2] [--size=844x390]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.resolve(here, '..', 'dist');
const out = path.resolve(process.argv[2] || 'media-out');
const mode = process.argv[3] || 'all';
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const DSF = Number(arg('dsf', 2));
const [W, H] = arg('size', '844x390').split('x').map(Number);
const only = arg('only', '');
const GFX = arg('gfx', 'high');
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4620, r));

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

async function open(saveData, dsf = DSF) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
  await page.addInitScript((sd) => {
    if (sd) localStorage.setItem('lavaescape3d.save.v1', JSON.stringify(sd));
    // UI timers follow the stepped game clock
    window.__tscale = 1;
    const st = window.setTimeout;
    window.setTimeout = (fn, ms, ...a) => st(fn, (ms || 0) / window.__tscale, ...a);
  }, saveData);
  await page.goto('http://localhost:4620/index.html');
  await page.waitForSelector('[data-testid=play]', { timeout: 90000 });
  await page.waitForFunction(() => !document.querySelector('.splash'), null, { timeout: 90000 });
  await settle(page, 1200);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  // take over the clock: fixed 1/30 s per rendered frame
  await page.evaluate(() => {
    const g = window.__game;
    g.engine.stopRenderLoop();
    g.engine.getDeltaTime = () => 1000 / 30;
    window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); };
    // keep the compositor producing frames so CSS animations advance
    const tick = () => requestAnimationFrame(tick); tick();
  });
  return { ctx, page, cdp };
}

async function setRate(S, rate) {
  await S.page.evaluate((r) => { window.__tscale = r; }, rate);
  await S.cdp.send('Animation.setPlaybackRate', { playbackRate: rate });
}

// pointer-driven autopilot through the real on-screen controls (moves the joystick knob)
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
      if (ai.sprint !== c.sprint) { const r = c.sprintBtn.getBoundingClientRect(); ev(c.sprintBtn, 'pointerdown', 13, r.x + 30, r.y + 30); ev(c.sprintBtn, 'pointerup', 13, r.x + 30, r.y + 30); }
      if (ai.jump && !jumpUp) { const r = c.jumpBtn.getBoundingClientRect(); jumpUp = { x: r.x + 50, y: r.y + 50 }; jumpT = 8; ev(c.jumpBtn, 'pointerdown', 12, jumpUp.x, jumpUp.y); }
    });
  }, on);
}

const st = (page) => page.evaluate(() => window.__game.debugState());
const step = (page, n) => page.evaluate((n) => window.__step(n), n);
async function stepUntil(page, fn, max = 900, chunk = 3) {
  for (let i = 0; i < max; i += chunk) { await step(page, chunk); const s = await st(page); if (fn(s)) return s; }
  return st(page);
}
// let the compositor run for `ms` (CSS animations / UI timers only advance while frames are produced)
const settle = (page, ms) => page.evaluate((ms) => new Promise((r) => { const t0 = performance.now(); const f = () => (performance.now() - t0 < ms ? requestAnimationFrame(f) : r()); requestAnimationFrame(f); }), ms);
const tap = (page, sel) => page.evaluate((sel) => document.querySelector(sel).click(), sel);

const ALL = (v) => Object.fromEntries([...Array(30).keys()].map((k) => [k + 1, v]));
const SEEN = { opening: true, chapter1: true, chapter2: true, chapter3: true, noor: true, bilal: true, ending: true };
const BEST = Object.fromEntries([...Array(23).keys()].map((k) => [k + 1, 12 + k * 1.3]));
const STARS = Object.fromEntries([...Array(23).keys()].map((k) => [k + 1, [3, 2, 3, 3, 2][k % 5]]));
const FULL = { v4: true, unlocked: 24, best: BEST, bestCoins: {}, stars: STARS, totalCoins: 1412, tutorialDone: true, storySeen: SEEN, introSeen: ALL(1), settings: { graphics: GFX, music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.8 } };

// jump the hero onto the finish island (story scenes after levels 10/20/30 play on the first win)
async function warpWin(page) {
  await page.evaluate(() => { const g = window.__game; const f = g.level.platforms.at(-1); g.player.spawnAt({ x: f.x - 1, y: f.y + f.h / 2 + 0.3, z: f.z - 3.5 }); });
}

async function shot2(page, name) { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('still', name); }

async function stills() {
  const want = (n) => !only || only.split(',').includes(n);
  let S = await open(FULL);
  const { page } = S;
  const shot = async (name) => { await page.screenshot({ path: path.join(out, name + '.png') }); console.log('still', name); };
  await setRate(S, 1);
  if (want('menu')) { await step(page, 40); await settle(page, 500); await shot('01-main-menu'); }
  if (want('levels')) {
    await tap(page, '[data-testid=levels]'); await step(page, 8); await settle(page, 1200); await shot('02-level-select-chapter3');
    await tap(page, '[data-testid=chapter-1]'); await step(page, 4); await settle(page, 1000); await shot('02b-level-select-chapter1');
    await tap(page, '[data-testid=back]');
  }
  // gameplay stills on several levels (autopilot through the touch controls)
  const plays = [[1, 70, '03-gameplay-ember-steps'], [12, 110, '04-gameplay-ch2-twin-blades'], [15, 150, '05-gameplay-ch2-sliding-stones'], [22, 130, '06-gameplay-ch3-sinking-stones'], [28, 260, '07-gameplay-ch3-last-bridge']];
  for (const [lv, frames, name] of plays) {
    if (!want(name) && !want('play')) continue;
    await page.evaluate((n) => window.__game.start(n), lv);
    await driver(page, true);
    await stepUntil(page, (s) => s.state === 'playing', 200);
    await step(page, frames);
    await settle(page, 150);
    await shot(name);
  }
  if (want('pause')) {
    await page.evaluate(() => window.__game.pause()); await step(page, 6); await settle(page, 600); await shot('09-pause');
    await page.evaluate(() => window.__game.resume());
  }
  if (want('victory')) {
    await page.evaluate(() => window.__game.start(13));
    await driver(page, true);
    await stepUntil(page, (s) => s.state === 'playing', 300);
    await step(page, 40);
    await warpWin(page);
    await stepUntil(page, (s) => s.state === 'victory', 400);
    await setRate(S, 1);
    await step(page, 60); await settle(page, 2900); await step(page, 30); await settle(page, 400);
    await shot('10-victory');
  }
  if (want('fail')) {
    await page.evaluate(() => window.__game.start(5));
    await driver(page, true);
    await stepUntil(page, (s) => s.state === 'playing', 200);
    await step(page, 120);
    for (let k = 0; k < 3; k++) {
      await page.evaluate(() => { const g = window.__game; g.run.lavaWait = 0; g.world.lavaY = g.player.pos.y + 0.5; });
      await stepUntil(page, (s) => s.state === 'playing' || s.state === 'fail', 200, 2);
      if ((await st(page)).state === 'fail') break;
      await step(page, 20);
    }
    await step(page, 20); await settle(page, 1500);
    await shot('11-fail');
  }
  if (want('dying')) {
    await page.evaluate(() => window.__game.start(1));
    await driver(page, true);
    await stepUntil(page, (s) => s.state === 'playing', 200);
    await step(page, 40);
    await driver(page, false);
    await page.evaluate(() => { const g = window.__game; g.run.lavaWait = 0; g.world.lavaY = g.player.pos.y + 0.3; });
    await step(page, 9); await shot('08-lava-splash');
  }
  await S.ctx.close();
  if (want('story')) {
    // opening cutscene (fresh save), then the Noor rescue and the balloon ending
    S = await open({ ...FULL, unlocked: 1, best: {}, stars: {}, storySeen: {}, introSeen: {} });
    await setRate(S, 1);
    await tap(S.page, '[data-testid=play]');
    await step(S.page, 70); await settle(S.page, 600); await shot2(S.page, '14-story-opening-camp');
    await step(S.page, 50); await settle(S.page, 600); await shot2(S.page, '15-story-opening-selfie');
    await step(S.page, 220); await settle(S.page, 600); await shot2(S.page, '16-story-opening-eruption');
    await step(S.page, 230); await settle(S.page, 600); await shot2(S.page, '17-story-opening-promise');
    await S.ctx.close();
    for (const [lv, at, name] of [[10, 150, '18-story-rescue-noor'], [30, 120, '19-story-ending-balloon'], [30, 330, '20-story-ending-liftoff']]) {
      S = await open({ ...FULL, unlocked: 30, storySeen: { ...SEEN, noor: false, bilal: false, ending: false } });
      await setRate(S, 1);
      await S.page.evaluate((n) => window.__game.start(n), lv);
      await stepUntil(S.page, (q) => q.state === 'playing', 200);
      await warpWin(S.page);
      await stepUntil(S.page, (q) => q.state === 'story', 400);
      await step(S.page, at); await settle(S.page, 600); await shot2(S.page, name);
      await S.ctx.close();
    }
  }
  if (want('intro') || want('countdown')) {
    S = await open({ ...FULL, introSeen: {}, tutorialDone: false });
    await setRate(S, 1);
    await tap(S.page, '[data-testid=play]');
    await stepUntil(S.page, (q) => q.state === 'intro', 600, 2); // the level loads behind the veil first
    await step(S.page, 50); await settle(S.page, 700);
    await S.page.screenshot({ path: path.join(out, '12-intro.png') }); console.log('still 12-intro');
    await tap(S.page, '[data-testid=skip]');
    await step(S.page, 12); await settle(S.page, 600);
    await S.page.screenshot({ path: path.join(out, '13-countdown-tutorial.png') }); console.log('still 13-countdown');
    await S.ctx.close();
  }
}

async function video() {
  // fresh player: PLAY opens level 1 with its intro flyover and the touch tutorial
  const S = await open({ ...FULL, unlocked: 1, best: {}, bestCoins: {}, stars: {}, totalCoins: 0, storySeen: {}, introSeen: {}, tutorialDone: false }, 1);
  const { page } = S;
  const fdir = path.join(out, 'frames'); fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir);
  let f = 0;
  const t0 = Date.now();
  const rec = async (n, each) => {
    for (let i = 0; i < n; i++) {
      await step(page, 1);
      if (each) await each(i);
      await page.screenshot({ path: path.join(fdir, String(f++).padStart(5, '0') + '.jpg'), type: 'jpeg', quality: 88 });
    }
  };
  // measure speed to slow CSS + timers to the stepped clock
  const m0 = Date.now(); await rec(6); const perFrame = (Date.now() - m0) / 6 / 1000;
  const rate = Math.min(1, (1 / 30) / perFrame);
  await setRate(S, rate);
  console.log('per-frame', perFrame.toFixed(3), 's  css/timer rate', rate.toFixed(3));
  await rec(45); // menu
  await tap(page, '[data-testid=play]'); // opening story
  await rec(30 * 4.2); await page.evaluate(() => window.__game.story.next());
  await rec(30 * 2.4); await page.evaluate(() => window.__game.story.next());
  await rec(30 * 1.6); await page.evaluate(() => window.__game.story.next());
  await rec(30 * 3.2); await page.evaluate(() => window.__game.story.next());
  await rec(30 * 2.2); await page.evaluate(() => window.__game.story.next());
  await page.evaluate(() => window.__game.story.next());
  await rec(30 * 2.6); await page.evaluate(() => window.__game.story.skip());
  await rec(30 * 1.6); // chapter card
  await page.evaluate(() => document.querySelector('[data-testid=skip]')?.click());
  await rec(30); // intro flyover
  await page.evaluate(() => document.querySelector('[data-testid=skip]')?.click());
  await driver(page, true);
  await rec(30 * 22, async () => { const s = await st(page); if (s.state === 'victory') throw new Error('victory'); }).catch((e) => { if (e.message !== 'victory') throw e; });
  await rec(30 * 3.2); // victory card + dance
  for (const [lv, secs] of [[12, 4.5], [15, 4.5], [22, 4.5], [28, 5]]) {
    await page.evaluate((n) => { const g = window.__game; g.save.data.introSeen[n] = true; g.save.data.storySeen['chapter' + Math.ceil(n / 10)] = true; g.start(n); }, lv);
    await driver(page, true);
    await rec(Math.round(30 * secs));
  }
  // a lava splash to finish
  await driver(page, false);
  await page.evaluate(() => { const g = window.__game; g.run.lavaWait = 0; g.world.lavaY = g.player.pos.y + 0.3; });
  await rec(40);
  await S.ctx.close();
  console.log('frames', f, 'in', ((Date.now() - t0) / 1000).toFixed(0), 's');
  const mp4 = path.join(out, 'gameplay.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', path.join(fdir, '%05d.jpg'), '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  fs.rmSync(fdir, { recursive: true, force: true });
  console.log('video', mp4, (fs.statSync(mp4).size / 1e6).toFixed(1), 'MB');
}

try {
  if (mode === 'stills' || mode === 'all') await stills();
  if (mode === 'video' || mode === 'all') await video();
} finally {
  await browser.close();
  server.close();
}
