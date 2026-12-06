// Node simulation: the test autopilot plays every level with the real physics (no rendering).
// Proves each level can be finished, counts falls and measures times for par / time limits.
// Usage: node scripts/sim.mjs [level] [--verbose]
import { buildLevel, LEVEL_COUNT } from '../src/levels.js';
import { Course, Ball, stepBall, checkTriggers, P } from '../src/physics.js';
import { makePilot, autoInput } from '../src/autopilot.js';

const only = Number(process.argv[2]) || 0;
const VERB = process.argv.includes('--verbose');
const rows = [];
let allOk = true;
for (let n = 1; n <= LEVEL_COUNT; n++) {
  if (only && n !== only) continue;
  const L = buildLevel(n);
  const course = new Course(L);
  const ball = new Ball();
  ball.reset(L.spawn);
  const pilot = makePilot();
  const run = { gems: 0, cp: 0, respawn: { ...L.spawn }, finished: false };
  let t = 0, falls = 0, hits = 0, maxSpeed = 0, lastLog = 0;
  const fallLog = [];
  while (t < 300 && !run.finished) {
    const dt = P.DT;
    t += dt;
    course.update(dt);
    const inp = autoInput(ball, course, pilot, dt);
    const ev = [];
    stepBall(ball, course, inp, dt, ev);
    checkTriggers(ball, course, run, ev);
    maxSpeed = Math.max(maxSpeed, ball.speed());
    for (const e of ev) {
      if (e.type === 'hit') hits++;
      if (e.type === 'fall') {
        falls++; fallLog.push(`t=${t.toFixed(1)} idx=${pilot.idx} p=(${ball.p.x.toFixed(1)},${ball.p.z.toFixed(1)})`);
        ball.reset(run.respawn); pilot.idx = Math.max(0, run.cp ? L.checkpoints[run.cp - 1].idx : 0); pilot.jumpedAt = -1;
        course.resetCrumbles();
        break;
      }
    }
    if (VERB && t - lastLog > 1) { lastLog = t; console.log(t.toFixed(1), 'idx', pilot.idx, '/', L.path.length, 'pos', ball.p.x.toFixed(1), ball.p.y.toFixed(1), ball.p.z.toFixed(1), 'v', ball.speed().toFixed(1), ball.grounded ? 'G' : 'air'); }
  }
  const ok = run.finished && falls === 0 && t <= L.limit && t <= L.par;
  if (!ok) allOk = false;
  rows.push({ n, name: L.name, ok, time: +t.toFixed(2), falls, hits, gems: `${run.gems}/${L.gems.length}`, maxV: +maxSpeed.toFixed(1), len: L.path.length, par: L.par, limit: L.limit });
  if (falls) console.log(`L${n} falls:`, fallLog.join(' | '));
}
console.table(rows);
console.log(allOk ? 'ALL LEVELS FINISHED WITHOUT FALLS' : 'SOME LEVELS FAILED');
process.exit(allOk ? 0 : 1);
