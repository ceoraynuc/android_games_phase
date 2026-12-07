// Proof media for Mini Golf World: store-style stills + a gameplay video.
// Software rendering is too slow for real time, so the game clock is stepped (every rendered frame
// is exactly 1/30 s) and CSS animations are slowed to match. Putts go through the real pointer
// layer (drag back, let go), aimed by the test autopilot.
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
const PORT = Number(arg('port', 4644));
await new Promise((r) => server.listen(PORT, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });

const BEST = { 'hollow-1': 2, 'hollow-2': 2, 'hollow-3': 2, 'hollow-4': 3, 'hollow-5': 3, 'hollow-6': 2, 'hollow-7': 3, 'hollow-8': 2, 'hollow-9': 4, 'mere-1': 2, 'mere-2': 2, 'mere-3': 3 };
const CL = { 'hollow-1': 2, 'hollow-2': 3, 'hollow-3': 3, 'hollow-4': 2, 'hollow-5': 2, 'hollow-6': 3, 'hollow-7': 2, 'hollow-8': 3, 'hollow-9': 2, 'mere-1': 2, 'mere-2': 3, 'mere-3': 2 };
const PROGRESS = (q = 'high') => ({ unlocked: [9, 4], best: BEST, clover: CL, card: [[2, 2, 2, 3, 3, 2, 3, 2, 4], [2, 2, 3, null, null, null, null, null, null]], place: {}, holesPlayed: 14, tutorialDone: true, settings: { graphics: q, music: true, sfx: true, haptics: true, camSens: 1, ctlSize: 1, ctlAlpha: 0.9, guide: true } });

async function open(saveData, { dsf = DSF } = {}) {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dsf, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.log('[console.error]', m.text()); });
  await page.addInitScript((sd) => { if (sd) localStorage.setItem('minigolfworld.save.v1', JSON.stringify(sd)); window.__noAutoQuality = true; }, saveData);
  await page.goto(`http://localhost:${PORT}/index.html`);
  await page.waitForSelector('[data-testid=play]', { timeout: 120000 });
  await page.waitForTimeout(1500);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await page.evaluate((fps) => { const g = window.__game; g.engine.stopRenderLoop(); g.engine.getDeltaTime = () => 1000 / fps; window.__step = (n) => { for (let i = 0; i < n; i++) g.scene.render(); }; }, FPS);
  return { ctx, page, cdp };
}
const rate = (S, r) => S.cdp.send('Animation.setPlaybackRate', { playbackRate: r });
const st = (page) => page.evaluate(() => window.__game.debugState());
const step = (page, n) => page.evaluate((n) => window.__step(n), n);
async function shot(page, name) { await page.screenshot({ path: path.join(out, name + '.png'), timeout: 180000 }); console.log('still', name); }
async function enter(page, ci, hi) {
  await page.evaluate(([c, h]) => window.__game.start(c, h), [ci, hi]);
  await step(page, 2);
  await page.evaluate(() => window.__game.endIntro());
  for (let i = 0; i < 300; i++) { await page.waitForTimeout(60); await step(page, 1); if ((await st(page)).state === 'aim') break; }
  await step(page, 40);
}
// autopilot driver through pointer events; hold=true keeps the drag (for an aiming still)
async function driver(page, on, { hold = false, human = false } = {}) {
  await page.evaluate(([on, hold, human]) => {
    const g = window.__game, cv = g.engine.getRenderingCanvas();
    if (window.__driver) { g.scene.onBeforeRenderObservable.remove(window.__driver); window.__driver = null; }
    if (!on) return;
    const ev = (type, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: 31, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true, isPrimary: true }));
    let plan = null, down = false, held = 0;
    window.__driver = g.scene.onBeforeRenderObservable.add(() => {
      if (g.state !== 'aim') { if (down) { ev('pointerup', 0, 0); down = false; } plan = null; return; }
      const R = cv.getBoundingClientRect();
      if (!plan) {
        plan = g.autoPlan(); held = 0; plan.at = Math.max(plan.at, g.holeTime + 0.6);
        // human-like first putts: a little off line and pace (seeded per hole), later putts steady
        if (human && g.strokes === 0 && plan.expect !== 'cup' ? false : human && g.strokes < 1) { const k = (g.ci * 9 + g.hi) * 0.77; plan.yaw += Math.sin(k * 3.1) * 0.06; plan.power *= 1 + Math.cos(k * 2.3) * 0.1; }
      }
      const x0 = R.left + R.width / 2, y0 = R.top + R.height * 0.55;
      if (!down) { ev('pointerdown', x0, y0); down = true; plan.yaw0 = g.camYaw; }
      held = Math.min(1, held + 0.08);
      const a = plan.yaw - plan.yaw0, Lp = plan.power * Math.min(R.width, R.height) * 0.34 * held;
      ev('pointermove', x0 - Math.sin(a) * Lp, y0 + Math.cos(a) * Lp);
      if (!hold && held >= 1 && g.holeTime >= plan.at - 1e-6) { ev('pointerup', x0 - Math.sin(a) * Lp, y0 + Math.cos(a) * Lp); down = false; plan = null; }
    });
  }, [on, hold, human]);
}
async function untilState(page, fn, max = 900, chunk = 6) { for (let i = 0; i < max; i += chunk) { await step(page, chunk); const s = await st(page); if (fn(s)) return s; } return st(page); }

async function stills() {
  const S = await open(PROGRESS('high'));
  const p = S.page;
  await rate(S, 0.25);
  await step(p, 60);
  if (want('menu')) await shot(p, '01-main-menu');
  if (want('book')) { await p.evaluate(() => { const g = window.__game; g.ui.on.course('0'); g.ui.on.pick('4'); }); await step(p, 20); await p.waitForTimeout(600); await shot(p, '02-course-book'); }
  if (want('book2')) { await p.evaluate(() => { const g = window.__game; g.ui.on.bookCourse('1'); g.ui.on.pick('2'); }); await step(p, 20); await p.waitForTimeout(600); await shot(p, '02b-course-book-mere'); }
  if (want('settings')) { await p.evaluate(() => window.__game.ui.on.settings()); await step(p, 10); await p.waitForTimeout(500); await shot(p, '03-settings'); }
  if (want('howto')) { await p.evaluate(() => window.__game.ui.on.howto()); await step(p, 10); await p.waitForTimeout(500); await shot(p, '03b-how-to-putt'); }
  if (want('intro')) { await p.evaluate(() => window.__game.start(0, 4)); for (let i = 0; i < 300; i++) { await p.waitForTimeout(60); await step(p, 1); if ((await st(p)).state === 'intro') break; } await step(p, 40); await p.waitForTimeout(900); await shot(p, '04-intro'); }
  const plays = [
    ['aim', 0, 2, '05-gameplay-aiming-toadstool-steps', 'aim'],
    ['mill', 0, 4, '06-gameplay-turning-tree', 'roll'],
    ['pond', 0, 5, '07-gameplay-lily-pond', 'roll'],
    ['bumper', 0, 3, '08-gameplay-bumper-patch', 'roll'],
    ['arms', 1, 4, '09-gameplay-crystal-arms', 'roll'],
    ['island', 1, 5, '10-gameplay-island-green', 'aim'],
    ['gate', 1, 3, '11-gameplay-moon-gate', 'roll'],
  ];
  for (const [key, ci, hi, name, kind] of plays) {
    if (!want(key)) continue;
    await enter(p, ci, hi);
    if (kind === 'aim') { await driver(p, true, { hold: true }); await step(p, 20); await shot(p, name); await driver(p, false); await p.evaluate(() => { const g = window.__game; g.drag = null; g.ballView.showAim(false); g.ui.setPower(0, false); }); continue; }
    await driver(p, true);
    await untilState(p, (s) => s.state === 'roll', 300, 2);
    await step(p, kind === 'roll' ? 16 : 1);
    await shot(p, name);
    await driver(p, false);
  }
  if (want('survey')) { await enter(p, 0, 8); await p.evaluate(() => { window.__game.survey = true; }); await step(p, 50); await shot(p, '12-survey-old-mill'); await p.evaluate(() => { window.__game.survey = false; }); }
  if (want('pause')) { await enter(p, 1, 1); await step(p, 10); await p.evaluate(() => window.__game.pause()); await step(p, 5); await p.waitForTimeout(500); await shot(p, '13-pause'); await p.evaluate(() => window.__game.resume()); }
  if (want('win')) {
    await enter(p, 0, 6);
    await driver(p, true);
    await untilState(p, (s) => s.state === 'sunk', 1500);
    await step(p, 14); await shot(p, '14-sink');
    await untilState(p, (s) => s.state === 'result', 300);
    await driver(p, false);
    await rate(S, 1); await step(p, 40); await p.waitForTimeout(2500); await shot(p, '15-victory'); await rate(S, 0.25);
  }
  if (want('fail')) {
    await enter(p, 1, 2);
    await p.evaluate(() => { const g = window.__game; g.strokes = g.def.par + 3; g.ui.setStrokes(g.strokes, g.def.par); g.shoot(g.camYaw + 2.6, 0.12); });
    await untilState(p, (s) => s.state === 'result', 600);
    await rate(S, 1); await step(p, 40); await p.waitForTimeout(2500); await shot(p, '16-fail'); await rate(S, 0.25);
  }
  if (want('tourney')) {
    await p.evaluate(() => { const g = window.__game; g.state = 'tourney'; g.ui.showTournament(0, g.save.data.card[0], g.save); });
    await step(p, 20); await p.waitForTimeout(600); await shot(p, '17-tournament');
  }
  await S.ctx.close();
}

async function video() {
  const dir = path.join(out, 'frames'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const S = await open(PROGRESS('high'), { dsf: 1.5 });
  const p = S.page;
  let n = 0, wall = Date.now();
  const grab = async (k = 1) => {
    for (let i = 0; i < k; i++) {
      await step(p, 1);
      await p.screenshot({ path: path.join(dir, `f${String(n++).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 88 });
      if (n % 30 === 0) { const per = (Date.now() - wall) / 30000; wall = Date.now(); await rate(S, Math.max(0.03, Math.min(1, (1 / FPS) / per))); console.log('frames', n); }
    }
  };
  await rate(S, 0.12);
  await grab(60); // menu
  const holes = [[0, 2], [0, 4], [0, 5], [1, 4], [1, 5]];
  for (const [ci, hi] of holes) {
    await p.evaluate(([c, h]) => window.__game.start(c, h), [ci, hi]);
    for (let i = 0; i < 300; i++) { await p.waitForTimeout(60); if ((await st(p)).state === 'intro') break; }
    await grab(75); // intro flyover
    await p.evaluate(() => window.__game.endIntro());
    for (let i = 0; i < 100; i++) { if ((await st(p)).state === 'aim') break; await p.waitForTimeout(50); await step(p, 1); }
    await driver(p, true, { human: true });
    for (let i = 0; i < 900; i++) { await grab(1); const s = await st(p); if (s.state === 'result') break; if (n > 1750) break; }
    await driver(p, false);
    await grab(55); // result page
    if (n > 1750) break;
  }
  await S.ctx.close();
  const mp4 = path.join(out, 'gameplay.mp4');
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(dir, 'f%05d.jpg'), '-vf', 'scale=1266:-2', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
  console.log('video', mp4, n, 'frames', (n / FPS).toFixed(1), 's');
}

if (mode === 'stills' || mode === 'all') await stills();
if (mode === 'video' || mode === 'all') await video();
await browser.close(); server.close();
