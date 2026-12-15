// Movement lab: frame-stepped close-up clips of a game's character (walk, run, turn, stop, jump,
// land, wall bump, slope, shore/water) for judging movement frame by frame.
// Usage: node tools/movement-lab.mjs <gameFolder> <outDir> [--every N]
// Needs the game built (games/<folder>/dist). Each game has an adapter in tools/movement-lab/<folder>.mjs
// that starts a level, drives the stick and places a side-on close-up camera. Output: PNG frames,
// a contact sheet per scenario (labs/<scenario>.png) and clip.mp4 (30 fps, real time).
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch (e) { ({ chromium } = createRequire('/opt/npm-tools/node_modules/x.js')('playwright')); }

const folder = process.argv[2];
const out = path.resolve(process.argv[3] || `/tmp/lab-${folder}`);
const W = +(process.env.LAB_W || 640), H = +(process.env.LAB_H || 360);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dist = process.env.LAB_DIST || path.join(root, 'games', folder, 'dist');
const adapter = (await import(pathToFileURL(path.join(root, 'tools', 'movement-lab', folder + '.mjs')))).default;
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(path.join(out, 'frames'), { recursive: true });

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.env': 'application/octet-stream' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4790, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, hasTouch: true, isMobile: true });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('[error]', m.text()); } });
await page.addInitScript(() => { window.__noAutoQuality = true; window.__lab = { stick: { x: 0, y: 0 }, jump: false, jumpHeld: false, sprint: false }; });
await page.goto('http://localhost:4790/index.html');
await page.waitForFunction(() => !!window.__game, null, { timeout: 150000 });
await page.waitForTimeout(adapter.bootWait || 2500);
await page.evaluate(adapter.setup, adapter.setupArg ?? null);

let n = 0; const log = [];
const scenarios = {};
for (const sc of adapter.scenarios) {
  await page.evaluate(adapter.place, sc.place ?? null);
  scenarios[sc.name] = [];
  for (const [frames, input] of sc.steps) {
    for (let i = 0; i < frames; i++) {
      await page.evaluate(([inp, i, frames]) => {
        const L = window.__lab;
        const v = typeof inp === 'function' ? inp : inp; // plain object
        L.stick = { x: v.x || 0, y: v.y || 0 };
        if (v.turn) { const a = (v.from || 0) + v.turn * (i / Math.max(1, frames - 1)); L.stick = { x: Math.sin(a) * (v.mag || 1), y: Math.cos(a) * (v.mag || 1) }; }
        if (v.jump && i === 0) L.jump = true;
        L.jumpHeld = !!v.jump; L.sprint = !!v.sprint;
        window.__labStep();
      }, [input, i, frames]);
      const f = path.join(out, 'frames', String(n).padStart(5, '0') + '.png');
      await page.screenshot({ path: f });
      const st = await page.evaluate(() => window.__labState && window.__labState());
      log.push({ n, sc: sc.name, ...st });
      scenarios[sc.name].push(f); n++;
    }
  }
  console.log('scenario', sc.name, scenarios[sc.name].length, 'frames');
}
fs.writeFileSync(path.join(out, 'state.json'), JSON.stringify(log));
// clip + one contact sheet per scenario (every 3rd frame, 8 per row)
const label = adapter.title || folder;
execSync(`ffmpeg -y -loglevel error -framerate 30 -i ${out}/frames/%05d.png -vf "drawtext=text='${label.replace(/'/g, '')}':x=12:y=12:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.5,format=yuv420p" -c:v libx264 -preset veryfast -crf 20 ${out}/clip.mp4`);
fs.mkdirSync(path.join(out, 'sheets'), { recursive: true });
for (const [name, fs_] of Object.entries(scenarios)) {
  const every = +(process.env.LAB_EVERY || 2); const pick = fs_.filter((_, i) => i % every === 0).slice(0, 36);
  const list = path.join(out, 'sheets', name + '.txt');
  fs.writeFileSync(list, pick.map((p) => `file '${p}'`).join('\n'));
  const cols = 9, rows = Math.ceil(pick.length / cols);
  execSync(`ffmpeg -y -loglevel error -f concat -safe 0 -i ${list} -vf "crop=iw*0.42:ih*0.92:iw*0.29:ih*0.04,scale=240:-1,tile=${cols}x${rows}" -frames:v 1 ${out}/sheets/${name}.png`);
}
console.log(JSON.stringify({ ok: errors.length === 0, frames: n, errors }));
await browser.close(); server.close();
