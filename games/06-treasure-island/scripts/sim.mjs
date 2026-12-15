// Node simulation: plays every expedition with the test autopilot on the pure sim modules
// (no rendering) and proves each one can be finished. Usage: npm run sim [n] [--verbose]
import { EXPEDITIONS } from '../src/sim/levels.js';
import { Island } from '../src/sim/island.js';
import { Body } from '../src/sim/physics.js';
import { Autopilot } from '../src/sim/autopilot.js';

const DT = 1 / 60;
const only = process.argv.find((a) => /^\d+$/.test(a));
const verbose = process.argv.includes('--verbose');
let allOk = true;
const rows = [];
for (const E of EXPEDITIONS) {
  if (only && +only !== E.n) continue;
  const I = new Island(E.n);
  const b = new Body();
  b.spawnAt({ ...I.checkpoint }, E.spawn.facing);
  const ap = new Autopilot(I);
  let lastLog = -1, hurts = [];
  while (!I.won && !I.lost && I.time < E.sunset + 1) {
    const inp = ap.input(b, DT); inp.raw = true;
    if (inp.grab) I.interact(b);
    b.step(DT, inp, I.colliders);
    I.update(DT, b);
    for (const e of I.events) { if (e.t === 'hurt' || e.t === 'swept' || e.t === 'fizzle' || e.t === 'locked') hurts.push(`${e.t}${e.why ? ':' + e.why : ''}@${I.time.toFixed(1)} k${ap.k}`); if (verbose && e.t !== 'coin') console.log('  ev', I.time.toFixed(2), JSON.stringify(e)); }
    I.events.length = 0;
    if (verbose && Math.floor(I.time) !== lastLog) { lastLog = Math.floor(I.time); console.log(`  t=${I.time.toFixed(0)} k=${ap.k} q=${I.questIdx} pos ${b.pos.x.toFixed(2)},${b.pos.y.toFixed(2)},${b.pos.z.toFixed(2)} g=${b.grounded} carry=${b.carrying}`); }
  }
  const r = I.result();
  const ok = r.win && r.lives >= 2;
  if (!ok) allOk = false;
  rows.push({ exp: E.n, name: E.name, ok, time: +r.time.toFixed(1), golden: E.golden, sunset: E.sunset, lives: r.lives, coins: `${r.coins}/${r.coinTotal}`, pearls: r.pearls, quest: `${I.questIdx}/${E.quests.length}`, step: `${ap.k}/${E.route.length}`, trouble: hurts.join(' ') });
}
console.table(rows);
console.log(allOk ? 'ALL EXPEDITIONS CLEARED' : 'SOME EXPEDITIONS FAILED');
process.exit(allOk ? 0 : 1);
