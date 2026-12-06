// Level simulation: plays every episode with the test autopilot in the player's place, several
// seeds each, using the real game logic (src/sim/match.js) at the game's fixed step.
// Prints win rate, episode length, round lengths, coins and the order contestants fell in.
// Usage: node scripts/sim.mjs [seeds=6] [episode]
import { Match, DT } from '../src/sim/match.js';
import { EPISODES, applauseFor } from '../src/sim/episodes.js';

const seeds = Number(process.argv[2] || 6);
const only = process.argv[3] ? Number(process.argv[3]) : null;
let allOk = true;
const rows = [];
for (const ep of EPISODES) {
  if (only && ep.n !== only) continue;
  let wins = 0, tSum = 0, coinSum = 0, maxT = 0, minT = 1e9, applause = [0, 0, 0, 0];
  const roundLens = [];
  const losses = [];
  for (let s = 1; s <= seeds; s++) {
    const m = new Match(ep.n, { seed: s * 7919 + ep.n, autopilot: true });
    m.aiEvery = Number(process.env.AI_EVERY || 1);
    let steps = 0, roundStart = 0, lastRound = 0;
    while (!m.result && steps < 60 * 400) {
      m.step(DT); steps++;
      for (const e of m.take()) {
        if (e.type === 'roundEnd') { roundLens.push(+(m.time - roundStart).toFixed(1)); }
        if (e.type === 'roundStart' && e.round > lastRound) { lastRound = e.round; roundStart = m.time; }
      }
    }
    if (m.result === 'won') { wins++; tSum += m.time; coinSum += m.coinsGot; maxT = Math.max(maxT, m.time); minT = Math.min(minT, m.time); applause[applauseFor(ep, m.coinsGot)]++; }
    else losses.push(`seed ${s}: ${m.result || 'timeout'} round ${m.round + 1} at ${m.time.toFixed(1)}s place ${m.player.place}`);
  }
  const rate = wins / seeds;
  if (rate < (ep.n === 1 ? 0.85 : 0.25)) allOk = false;
  rows.push({ ep: ep.n, title: ep.title, npc: ep.npc, rounds: ep.rounds.length, win: `${wins}/${seeds}`, avgTime: wins ? +(tSum / wins).toFixed(1) : '-', range: wins ? `${minT.toFixed(0)}-${maxT.toFixed(0)}s` : '-', coins: wins ? +(coinSum / wins).toFixed(1) : '-', goals: ep.coins.join('/'), applause: applause.slice(1).join('/'), roundLens: roundLens.slice(0, 6).join(' ') });
  for (const l of losses) console.log(`  ep ${ep.n} ${l}`);
}
console.table(rows);
console.log(allOk ? 'SIM OK: the autopilot wins episode 1 in >= 85% of seeds and every other episode in >= 25%' : 'SIM FAIL: an episode is below its win-rate floor');
process.exit(allOk ? 0 : 1);
