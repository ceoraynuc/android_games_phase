// Performance probe: plays levels with the autopilot in headless Chromium and records draw calls,
// active meshes, total meshes/materials and frame time for each quality setting.
// Usage: node scripts/perf.mjs [outFile] [--levels=1,15,25] [--q=low,medium,high]
// (Software rendering: frame times are only comparable run to run on the same machine;
//  draw calls and mesh counts are exact.)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const pw = await import(fs.existsSync('/opt/npm-tools/node_modules/playwright/index.mjs') ? '/opt/npm-tools/node_modules/playwright/index.mjs' : 'playwright');
const { chromium } = pw.default || pw;
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'dist');
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').split('=')[1] || d;
const levels = arg('levels', '1,15,25').split(',').map(Number);
const quals = arg('q', 'low,medium,high').split(',');
const out = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : null;

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
const server = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(dist, p);
  if (!f.startsWith(dist) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4611, r));
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1 });
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.goto('http://localhost:4611/index.html');
await page.waitForFunction(() => window.__game && window.__game.state === 'menu' && !document.querySelector('.splash'), null, { timeout: 120000 });
const rows = [];
for (const q of quals) {
  for (const n of levels) {
    const r = await page.evaluate(async ({ q, n }) => {
      const g = window.__game;
      const valid = (g.qualityLevels || ['low', 'high']);
      g.save.setSetting('graphics', valid.includes(q) ? q : (q === 'medium' ? 'low' : q));
      if (g.save.data) { g.save.data.introSeen = g.save.data.introSeen || {}; g.save.data.introSeen[n] = true; }
      g.applyQuality();
      g._start ? g._start(n) : g.start(n);
      g.autoplay = true;
      const wait = (ms) => new Promise((res) => setTimeout(res, ms));
      for (let i = 0; i < 300 && g.state !== 'playing'; i++) { await wait(100); const sk = document.querySelector('[data-testid=skip]'); if (sk && g.state === 'intro') sk.click(); }
      await wait(1500);
      const eng = g.engine, sc = g.scene;
      await wait(1500);
      // deterministic timing: stop the live loop, render 12 frames one by one and force each to finish
      // with a 1-pixel GPU readback (software GL; compare runs on the same machine only)
      eng.stopRenderLoop();
      const gl = eng._gl, px = new Uint8Array(4);
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const dcNow = () => (g.instr ? g.instr.drawCallsCounter.current : (eng._drawCalls ? eng._drawCalls.current : 0));
      for (let i = 0; i < 3; i++) sc.render(); sync();
      const dts = []; let dc = 0, dcMax = 0, am = 0; const frames = 12;
      for (let i = 0; i < frames; i++) {
        const t0 = performance.now(); sc.render(); sync(); dts.push(performance.now() - t0);
        const d = dcNow(); dc += d; dcMax = Math.max(dcMax, d); am += sc.getActiveMeshes().length;
      }
      eng.runRenderLoop(() => sc.render());
      g.autoplay = false;
      dts.sort((a, b) => a - b);
      const el = dts.reduce((a, b) => a + b, 0);
      return {
        q, level: n, frames, fps: +(frames / (el / 1000)).toFixed(1), // = 1000 / mean frame ms
        drawCalls: +(dc / Math.max(1, frames)).toFixed(0), drawCallsMax: dcMax, activeMeshes: +(am / Math.max(1, frames)).toFixed(0),
        meshes: sc.meshes.length, materials: sc.materials.length, textures: sc.textures.length,
        frameMsMedian: +(dts[Math.floor(dts.length / 2)] || 0).toFixed(1),
        renderW: eng.getRenderWidth(), renderH: eng.getRenderHeight(), state: g.state,
      };
    }, { q, n });
    console.log(JSON.stringify(r));
    rows.push(r);
    await page.evaluate(() => window.__game.showMenu());
  }
}
await browser.close(); server.close();
if (out) fs.writeFileSync(out, JSON.stringify(rows, null, 2));
