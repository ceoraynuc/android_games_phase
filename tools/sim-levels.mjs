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
let allOk = true;
for (let n = 1; n <= LEVEL_COUNT; n++) {
  const L = buildLevel(n);
  const c = new Course(L);
  const b = new Body();
  b.spawnAt(L.spawn);
  const run = { curIdx: 0, lastGroundIdx: 0, lavaWait: L.lavaDelay, deaths: 0, respawn: { ...L.spawn }, respawnIdx: 0 };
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
      if (s.type === 'collapse') c.triggerCollapse(s);
      if (s.checkpoint) { run.respawn = { x: s.checkpoint.x, y: s.checkpoint.y, z: s.checkpoint.z }; run.respawnIdx = s.idx; }
      if (s.type === 'finish') won = true;
    }
    minLava = Math.min(minLava, b.pos.y - c.lavaY);
    if (b.pos.y < c.lavaY) {
      run.deaths++;
      c.restoreCollapsed(); b.spawnAt(run.respawn); c.lavaY = Math.min(c.lavaY, run.respawn.y - 6); run.lavaWait = 1.5;
      run.curIdx = run.respawnIdx; run.lastGroundIdx = run.respawnIdx;
      if (run.deaths > 6) break;
    }
  }
  const ok = won && run.deaths < 3; // 3 lives per run
  if (!ok) allOk = false;
  console.log(`L${n} ${L.name.padEnd(16)} ${won ? 'WIN ' : 'FAIL'} t=${t.toFixed(1)}s par=${L.par} deaths=${run.deaths} reached=${run.lastGroundIdx}/${L.platforms.length - 1} minLavaGap=${minLava.toFixed(1)}m coins=${L.coins.length} gems=${L.gems.length}`);
}
console.log(allOk ? 'ALL LEVELS OK' : 'SOME LEVELS FAILED');
process.exit(allOk ? 0 : 1);
