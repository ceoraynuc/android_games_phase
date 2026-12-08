// Node simulation: climbs every floor with the test autopilot using the pure sim modules
// (no rendering). Proves each floor can be finished and reports times, falls and coins.
// Usage: npm run sim   (add --verbose for a trace of a failing floor)
import { buildLevel, FLOOR_COUNT } from '../src/sim/levels.js';
import { Course } from '../src/sim/course.js';
import { Body } from '../src/sim/physics.js';
import { autoInput } from '../src/sim/autopilot.js';

const DT = 1 / 60, CAM = -Math.PI / 2;
const only = process.argv.find((a) => /^\d+$/.test(a));
const verbose = process.argv.includes('--verbose');
let allOk = true;
const rows = [];
for (let n = 1; n <= FLOOR_COUNT; n++) {
  if (only && +only !== n) continue;
  const L = buildLevel(n);
  const c = new Course(L);
  const b = new Body();
  b.spawnAt(L.spawn);
  const run = { curIdx: 0, lastGroundIdx: 0, respawn: { ...L.spawn }, falls: 0 };
  let t = 0, won = false, coins = 0;
  const taken = new Set();
  let lastLog = -1;
  while (t < 200 && !won) {
    t += DT;
    c.update(DT);
    const ai = autoInput(c, b, run, CAM);
    b.step(DT, { x: ai.x, y: ai.y, sprint: ai.sprint, jump: ai.jump, jumpHeld: true }, CAM, c);
    const s = b.grounded ? b.ground : null;
    if (s && s.idx !== undefined) {
      run.curIdx = s.idx; run.lastGroundIdx = Math.max(run.lastGroundIdx, s.idx);
      if (s.p.type === 'crumble') c.triggerCrumble(s);
      if (s.checkpoint) run.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z };
      if (s.p.type === 'finish') won = true;
    }
    L.coins.forEach((cn, i) => { if (!taken.has(i) && Math.hypot(cn.x - b.pos.x, cn.y - (b.pos.y + 0.7), cn.z - b.pos.z) < 0.95) { taken.add(i); coins++; } });
    if (b.pos.y < L.killY) {
      run.falls++;
      if (verbose) console.log(`  fall at t=${t.toFixed(1)} idx ${run.curIdx} pos ${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)}`);
      b.spawnAt(run.respawn); c.restoreCrumbled();
      const k = c.solids.findIndex((q) => q.checkpoint && Math.abs(q.z - run.respawn.z) < 0.01);
      run.curIdx = run.lastGroundIdx = k >= 0 ? k : 0;
      if (run.falls > 6) break;
    }
    if (verbose && Math.floor(t) !== lastLog) { lastLog = Math.floor(t); console.log(`  t=${t.toFixed(0)} idx ${run.curIdx} pos ${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)} climb ${!!b.climbing}`); }
  }
  const ok = won && run.falls <= 1;
  if (!ok) allOk = false;
  rows.push({ floor: n, name: L.def.name, ok, time: +t.toFixed(1), par: L.def.par, falls: run.falls, coins: `${coins}/${L.coins.length}`, platforms: L.platforms.length, length: +L.length.toFixed(1), rise: +(L.topY - L.base).toFixed(1) });
}
console.table(rows);
console.log(allOk ? 'ALL FLOORS CLIMBED' : 'SOME FLOORS FAILED');
process.exit(allOk ? 0 : 1);
