// Node simulation: plays every level of a game with the test autopilot using the game's pure
// course + physics modules (no rendering). Proves each level can be finished and measures times.
// Usage: node tools/sim-levels.mjs games/01-lava-escape-3d
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const dir = path.resolve(process.argv[2] || 'games/01-lava-escape-3d');
const imp = (f) => import(pathToFileURL(path.join(dir, 'src', f)).href);
const { buildLevel, LEVEL_COUNT } = await imp('levels.js');
const { Course } = await imp('course.js');
const { Body } = await imp('physics.js');
const { autoInput } = await imp('autopilot.js');

const DT = 1 / 60;
const TIMES = process.argv.includes('--times'); // lava asleep: measure pure autopilot times
const times = [];
const mod = await imp('levels.js');
let prevPressure = 0, curveOk = true;
let allOk = true;
for (let n = 1; n <= LEVEL_COUNT; n++) {
  const L = buildLevel(n);
  const c = new Course(L);
  const b = new Body();
  b.spawnAt(L.spawn);
  const run = { curIdx: 0, lastGroundIdx: 0, lavaWait: TIMES ? 1e9 : L.lavaDelay, deaths: 0, respawn: { ...L.spawn }, respawnIdx: 0 };
  let t = 0, won = false, minLava = Infinity;
  while (t < 240 && !won) {
    t += DT;
    if (run.lavaWait > 0) run.lavaWait -= DT; else c.lavaY += L.lavaSpeed * DT;
    c.update(DT);
    const ai = autoInput(c, b, run, 0);
    b.step(DT, { x: ai.x, y: ai.y, sprint: ai.sprint, jump: ai.jump, jumpHeld: true }, 0, c);
    const s = b.surface;
    if (s && s.idx !== undefined) {
      run.curIdx = s.idx; run.lastGroundIdx = Math.max(run.lastGroundIdx, s.idx);
      if (s.type === 'collapse' || s.type === 'sink') c.triggerCollapse(s);
      if (s.checkpoint) { run.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z }; run.respawnIdx = s.idx; }
      if (s.type === 'finish') won = true;
    }
    minLava = Math.min(minLava, b.pos.y - c.lavaY);
    if (b.pos.y < c.lavaY || (TIMES && b.pos.y < -12)) {
      run.deaths++;
      if (process.env.SIM_DEBUG) { const nx = c.solids[Math.min(L.platforms.length - 1, run.lastGroundIdx + 1)]; const cu = c.solids[run.lastGroundIdx]; console.log(`   death L${n} t=${t.toFixed(1)} on=${run.lastGroundIdx}:${cu.p.slider ? 'slider' : cu.p.elevator ? 'elev' : cu.type} -> ${nx.p.slider ? 'slider' : nx.p.elevator ? 'elev' : nx.type}${nx.p.spin ? '/' + (nx.p.spin.bars || 1) : ''} state=${cu.state}`); }
      c.restoreCollapsed(); b.spawnAt(run.respawn); c.lavaY = Math.min(c.lavaY, run.respawn.y - 6); run.lavaWait = TIMES ? 1e9 : 1.5;
      run.curIdx = run.respawnIdx; run.lastGroundIdx = run.respawnIdx;
      if (run.deaths > 6) break;
    }
  }
  const ok = won && run.deaths < 3; // 3 lives per run
  if (!ok) allOk = false;
  times.push(+t.toFixed(1));
  const pr = mod.pressure ? mod.pressure(n) : 0;
  if (pr <= prevPressure) curveOk = false;
  prevPressure = pr;
  const ch = L.chapter ? `C${L.chapter} ` : '';
  console.log(`${ch}L${String(n).padEnd(2)} ${L.name.padEnd(16)} ${won ? 'WIN ' : 'FAIL'} t=${t.toFixed(1)}s par=${L.par} lava=${(L.lavaTime || 0).toFixed(1)}s pressure=${pr.toFixed(2)} deaths=${run.deaths} reached=${run.lastGroundIdx}/${L.platforms.length - 1} minLavaGap=${TIMES ? '-' : minLava.toFixed(1) + 'm'} coins=${L.coins.length} gems=${L.gems.length}`);
}
if (TIMES) console.log('AUTO_TIMES = ' + JSON.stringify(times));
console.log(curveOk ? 'DIFFICULTY CURVE OK (lava pressure rises every level)' : 'DIFFICULTY CURVE NOT MONOTONIC');
if (!curveOk) allOk = false;
console.log(allOk ? 'ALL LEVELS OK' : 'SOME LEVELS FAILED');
process.exit(allOk ? 0 : 1);
