// Level simulation: plays every hole with the real physics and the test autopilot.
//   node scripts/sim.mjs            perfect autopilot (must hole out every hole, ideally at or under par)
//   node scripts/sim.mjs --noise    adds human-like aim/strength error (±2.5°, ±6%) over several seeds
//   node scripts/sim.mjs --hole=0-4 only course 0 hole 5
import { Course } from '../src/sim/course.js';
import { Ball, DT } from '../src/sim/physics.js';
import { makeObstacles } from '../src/sim/obstacles.js';
import { Solver } from '../src/sim/solver.js';
import { ALL_HOLES, MAX_OVER } from '../src/sim/holes.js';

const arg = (k) => { const a = process.argv.find((x) => x.startsWith(`--${k}`)); return a ? (a.split('=')[1] ?? true) : null; };
const noise = !!arg('noise');
const only = arg('hole');
const seeds = noise ? 6 : 1;

let rng = 1;
const rand = () => { rng = (rng * 16807) % 2147483647; return rng / 2147483647; };

function play(def, seed) {
  rng = seed * 7919 + 13;
  const C = new Course(def);
  const ball = new Ball(C, makeObstacles(C));
  const solver = new Solver(C);
  let t = 0, strokes = 0, waters = 0;
  const max = def.par + MAX_OVER;
  const t0 = Date.now();
  while (strokes < max) {
    t += 0.75; // aiming
    const plan = solver.plan(ball.x, ball.z, t);
    t += plan.delay;
    let yaw = plan.yaw, p = plan.power;
    if (noise) { yaw += (rand() * 2 - 1) * (2.5 * Math.PI / 180); p *= 1 + (rand() * 2 - 1) * 0.06; }
    ball.shoot(yaw, Math.min(1, p));
    strokes++;
    while (ball.moving) { ball.step(t, null); t += DT; }
    if (ball.state === 'cup') return { strokes, waters, holed: true, ms: Date.now() - t0 };
    if (ball.state === 'water') { waters++; strokes++; ball.place(ball.restX, ball.restZ); }
  }
  return { strokes, waters, holed: false, ms: Date.now() - t0 };
}

let total = 0, par = 0, fails = 0;
for (const def of ALL_HOLES) {
  if (only && only !== `${def.course}-${def.index}`) continue;
  const res = [];
  for (let s = 1; s <= seeds; s++) res.push(play(def, s));
  const avg = res.reduce((a, r) => a + r.strokes, 0) / res.length;
  const holed = res.filter((r) => r.holed).length;
  fails += res.length - holed;
  total += avg; par += def.par;
  console.log(`C${def.course + 1} H${def.index + 1} ${def.name.padEnd(18)} par ${def.par}  strokes ${res.map((r) => r.strokes + (r.holed ? '' : '✗')).join(' ').padEnd(14)} avg ${avg.toFixed(2)}  water ${res.reduce((a, r) => a + r.waters, 0)}  ${Math.max(...res.map((r) => r.ms))} ms`);
}
console.log(`TOTAL avg ${total.toFixed(1)} vs par ${par}; not holed: ${fails}`);
process.exit(fails && !noise ? 1 : 0);
