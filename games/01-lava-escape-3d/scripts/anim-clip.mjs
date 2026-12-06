// Close-up animation test for the hero: idle -> slow walk -> run -> sharp turns -> stop -> jump in
// place -> run + jump across real gaps -> landings. The game is frame-stepped at a fixed clock, a
// side camera follows the hero closely, and every frame is saved. Outputs an mp4, a contact sheet
// (every 2nd frame) and a JSON trace of the animation weights per frame for review.
// Usage: node scripts/anim-clip.mjs <outDir> [--fps=30] [--name=after] [--size=640x400]
import { chromium } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const here = path.dirname(new URL(import.meta.url).pathname);
const dist = path.resolve(here, '..', 'dist');
const out = path.resolve(process.argv[2] || 'anim-out');
const arg = (k, d) => { const a = process.argv.find((x) => x.startsWith(`--${k}=`)); return a ? a.split('=')[1] : d; };
const FPS = Number(arg('fps', 30));
const NAME = arg('name', 'after');
const FOV = Number(arg('fov', 0.62));
const SECS = Number(arg('secs', 11));
const [W, H] = arg('size', '640x400').split('x').map(Number);
fs.mkdirSync(out, { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.glb': 'model/gltf-binary' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4641, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => {
  localStorage.setItem('lavaescape3d.save.v1', JSON.stringify({ unlocked: 30, tutorialDone: true, storySeen: { opening: true, chapter1: true, chapter2: true, chapter3: true }, introSeen: Object.fromEntries([...Array(31).keys()].map((k) => [k, 1])), settings: { graphics: 'high', music: false, sfx: false, haptics: false } }));
});
await page.goto('http://localhost:4641/index.html');
await page.waitForSelector('[data-testid=play]', { timeout: 90000 });
await page.waitForTimeout(800);

await page.evaluate(({ FPS, FOV }) => {
  const g = window.__game;
  g.engine.stopRenderLoop();
  g.engine.getDeltaTime = () => 1000 / FPS;
  g.start(1);
  // run the countdown quickly
  for (let i = 0; i < 200 && g.state !== 'playing'; i++) g.scene.render();
  document.querySelectorAll('.hud, .banner, .count, .tutorial, .controls, .touch, .layer').forEach((e) => { e.style.display = 'none'; });
  g.run.lavaWait = 9999; // keep the lava asleep for the test
  // scripted input timeline (seconds): [until, x, y, jump, sprint] in camera space (yaw locked at 0)
  const T = [
    [0.8, 0, 0, 0, 0], // idle
    [1.6, 0, 0.35, 0, 0], // slow walk forward
    [2.15, 1, 0, 0, 0], // run right (sharp turn)
    [3.05, -1, 0, 0, 0], // whip round, run left
    [3.4, 0, -1, 0, 0], // turn towards the camera side
    [4.2, 0, 0, 0, 0], // stop
    [4.25, 0, 0, 1, 0], // jump in place
    [5.4, 0, 0, 0, 0], // land and settle
  ];
  g.__clipT = 0;
  g.autoplay = true;
  g.camYaw = 0;
  const auto = g.getAutoInput.bind(g);
  g.getAutoInput = () => {
    const t = g.__clipT;
    for (const [u, x, y, j, s] of T) if (t < u) return { x, y, jump: !!j, sprint: !!s };
    return auto(); // then the test autopilot runs the real course (run + jumps + landings)
  };
  g._look = () => {};
  // close side camera (fixed offset, gently smoothed), FOV narrow so the legs are big
  g._camera = function (dt) {
    const p = this.player.root.position;
    this.__cp = this.__cp || p.clone();
    const k = 1 - Math.exp(-6 * dt);
    this.__cp.x += (p.x - this.__cp.x) * k; this.__cp.y += (p.y - this.__cp.y) * k; this.__cp.z += (p.z - this.__cp.z) * k;
    const c = this.__cp;
    this.camera.position.set(c.x + 5.2, c.y + 1.3, c.z + 0.4);
    this.camera.setTarget(new this.camera.position.constructor(c.x, c.y + 0.85, c.z + 0.3));
    this.camera.fov = FOV;
  };
  const pre = g.scene.onBeforeRenderObservable;
  pre.add(() => { g.__clipT += 1 / FPS; });
  window.__trace = [];
  if (g.player.rig) g.player.rig.trace = [];
  g.scene.onAfterRenderObservable.add(() => {
    const P = g.player;
    window.__trace.push({ t: +g.__clipT.toFixed(3), hs: +Math.hypot(P.vel.x, P.vel.z).toFixed(2), gr: P.grounded, pose: P.pose, w: Object.fromEntries(Object.entries(P.weights || {}).map(([k, v]) => [k, +v.toFixed(2)])), sq: +P.squash.scaling.y.toFixed(3), bank: +P.tilt.rotation.z.toFixed(3) });
  });
}, { FPS, FOV });

const fdir = path.join(out, `frames-${NAME}`); fs.rmSync(fdir, { recursive: true, force: true }); fs.mkdirSync(fdir);
const N = Math.round(FPS * SECS);
for (let i = 0; i < N; i++) {
  await page.evaluate(() => window.__game.scene.render());
  await page.screenshot({ path: path.join(fdir, String(i).padStart(4, '0') + '.jpg'), type: 'jpeg', quality: 85 });
}
const trace = await page.evaluate(() => window.__trace);
const rigTrace = await page.evaluate(() => (window.__game.player.rig && window.__game.player.rig.trace) || []);
// foot slide: horizontal motion of a foot while it is planted (contact), per frame -> m/s
fs.writeFileSync(path.join(out, `rig-${NAME}.json`), JSON.stringify(rigTrace));
let slipSum = 0, slipN = 0, slipMax = 0;
for (let i = 1; i < rigTrace.length; i++) for (const s of ['L', 'R']) {
  const a = rigTrace[i - 1][s], b = rigTrace[i][s];
  if (!a || !b || !a.contact || !b.contact || Math.abs(rigTrace[i].hs - rigTrace[i - 1].hs) > 0.05) continue;
  const v = Math.hypot(b.foot[0] - a.foot[0], b.foot[2] - a.foot[2]) * FPS;
  slipSum += v; slipN++; slipMax = Math.max(slipMax, v);
}
console.log(`foot slide while planted: mean ${(slipSum / Math.max(1, slipN)).toFixed(3)} m/s, max ${slipMax.toFixed(3)} m/s over ${slipN} planted foot-frames`);
fs.writeFileSync(path.join(out, `trace-${NAME}.json`), JSON.stringify(trace));
const mp4 = path.join(out, `movement-${NAME}.mp4`);
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fdir, '%04d.jpg'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', mp4]);
// contact sheets: 1.2 s per sheet, every frame of the first 6.5 s at 30 fps (6 x 6 tiles, small)
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(FPS), '-i', path.join(fdir, '%04d.jpg'), '-vf', 'scale=320:-1,tile=6x6', '-frames:v', '9', path.join(out, `sheet-${NAME}-%02d.jpg`)]);
console.log('clip', mp4, 'frames', N);
await browser.close(); server.close();
