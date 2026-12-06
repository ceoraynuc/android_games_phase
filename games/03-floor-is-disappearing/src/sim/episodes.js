// The twelve episodes of the show, across three sets. Each episode is 1-3 rounds; every round has
// an elimination quota ('all' = last bean standing). A new idea arrives every episode or two.
//
// round fields:
//   quota      contestants that must fall before the round ends (number or 'all')
//   flash      { every, count, warn } random tiles flash then drop (count per wave)
//   crack      warn seconds: a tile cracks the moment someone stands on it
//   ring       { start, every, warn } the outer ring drops, ring by ring
//   bounce     share of bouncy tiles
//   sweeper    { speed, len } an inflatable arm spinning over the top floor (rad/s, m)
//   wind       { strength, every } gusts that push everyone (m/s^2)
//   floors     1 or 2
//   regrow     seconds until a dropped tile pops back up (stops in sudden death)
//   sudden     seconds until "sudden death" (flash waves get much faster)

export const SETS = [
  { id: 'square', name: 'Square Dance', blurb: 'Studio A · foam squares' },
  { id: 'hex', name: 'Hex Factor', blurb: 'Studio B · hexagons' },
  { id: 'sky', name: 'Cloud Nine', blurb: 'Rooftop special' },
];

const F = (every, count, warn) => ({ every, count, warn });

export const EPISODES = [
  // ---------- Studio A: Square Dance ----------
  { n: 1, set: 'square', title: 'First Steps', idea: 'Tiles flash pink, then drop. Step off them!', npc: 3, skill: [0.05, 0.2], shape: 'square', size: 9,
    rounds: [
      { regrow: 5, quota: 'all', flash: F(0.6, 1, 1.6), sudden: 14 },
    ], coins: [5, 9] },
  { n: 2, set: 'square', title: 'Cracking Up', idea: 'New: a tile cracks the moment you stand on it. Keep moving!', npc: 5, skill: [0.11, 0.27], shape: 'square', size: 9,
    rounds: [
      { regrow: 7, quota: 3, crack: 1.3, flash: F(3.3, 1, 1.5), sudden: 30 },
      { regrow: 7, quota: 'all', crack: 1.2, flash: F(1.6, 1, 1.4), sudden: 26 },
    ], coins: [8, 15] },
  { n: 3, set: 'square', title: 'Shrink Ray', idea: 'New: the floor shrinks ring by ring. Stay near the middle.', npc: 6, skill: [0.12, 0.30], shape: 'square', size: 9,
    rounds: [
      { regrow: 7, quota: 3, crack: 1.25, ring: { start: 7, every: 7, warn: 1.6 }, sudden: 30 },
      { regrow: 7, quota: 'all', crack: 1.15, ring: { start: 6, every: 6.5, warn: 1.5 }, sudden: 26 },
    ], coins: [8, 15] },
  { n: 4, set: 'square', title: 'Boing Boing', idea: 'New: green tiles bounce you high. Use them to cross big gaps.', npc: 6, skill: [0.14, 0.31], shape: 'square', size: 10, bounce: 0.14,
    rounds: [
      { regrow: 7, quota: 2, crack: 1.2, flash: F(1.8, 1, 1.4), sudden: 30 },
      { regrow: 7, quota: 2, crack: 1.15, ring: { start: 5, every: 6, warn: 1.4 }, sudden: 28 },
      { regrow: 7, quota: 'all', crack: 1.1, flash: F(1.4, 1, 1.3), sudden: 24 },
    ], coins: [10, 18] },
  // ---------- Studio B: Hex Factor ----------
  { n: 5, set: 'hex', title: 'Hex Factor', idea: 'Welcome to Studio B: hexagon tiles, faster cracks.', npc: 7, skill: [0.15, 0.33], shape: 'hex', size: 5,
    rounds: [
      { regrow: 7, quota: 3, crack: 1.1, flash: F(2, 1, 1.4), sudden: 30 },
      { regrow: 7, quota: 'all', crack: 1.05, flash: F(1.5, 1, 1.3), ring: { start: 8, every: 6, warn: 1.4 }, sudden: 26 },
    ], coins: [10, 18] },
  { n: 6, set: 'hex', title: 'Noodle Sweep', idea: 'New: a giant pool noodle spins round. Jump over it!', npc: 7, skill: [0.16, 0.35], shape: 'hex', size: 5,
    rounds: [
      { regrow: 7, quota: 3, crack: 1.2, sweeper: { speed: 0.75, len: 5.4 }, flash: F(3.6, 1, 1.4), sudden: 32 },
      { regrow: 7, quota: 'all', crack: 1.1, sweeper: { speed: 0.9, len: 5.4 }, flash: F(1.8, 1, 1.3), sudden: 28 },
    ], coins: [10, 18] },
  { n: 7, set: 'hex', title: 'Double Decker', idea: 'New: a second floor below. Fall through and you are still in the game!', npc: 8, skill: [0.17, 0.36], shape: 'hex', size: 5, floors: 2,
    rounds: [
      { quota: 4, crack: 1.0, flash: F(1.8, 1, 1.3), sudden: 34 },
      { quota: 'all', crack: 0.95, flash: F(1.4, 1, 1.25), sudden: 30 },
    ], coins: [12, 20] },
  { n: 8, set: 'hex', title: 'Spin Cycle', idea: 'Two floors, bouncy tiles and the noodle, all at once.', npc: 8, skill: [0.19, 0.37], shape: 'hex', size: 5, floors: 2, bounce: 0.1,
    rounds: [
      { quota: 3, crack: 1.05, sweeper: { speed: 0.8, len: 5.4 }, sudden: 34 },
      { quota: 2, crack: 1.0, flash: F(1.6, 1, 1.3), sudden: 30 },
      { quota: 'all', crack: 0.95, sweeper: { speed: 1.0, len: 5.4 }, flash: F(1.4, 1, 1.25), sudden: 26 },
    ], coins: [14, 24] },
  // ---------- Rooftop: Cloud Nine ----------
  { n: 9, set: 'sky', title: 'Cloud Nine', idea: 'Rooftop special! New: wind gusts push you. Watch the flags.', npc: 9, skill: [0.20, 0.38], shape: 'hex', size: 5,
    rounds: [
      { regrow: 8, quota: 4, crack: 1.05, wind: { strength: 7, every: 6 }, flash: F(2, 1, 1.3), sudden: 32 },
      { regrow: 8, quota: 'all', crack: 1.0, wind: { strength: 8, every: 5 }, flash: F(1.5, 1, 1.25), sudden: 28 },
    ], coins: [12, 20] },
  { n: 10, set: 'sky', title: 'Gusty Gauntlet', idea: 'Wind, a shrinking floor and a second floor below.', npc: 9, skill: [0.21, 0.40], shape: 'hex', size: 5, floors: 2,
    rounds: [
      { quota: 4, crack: 1.0, wind: { strength: 7, every: 6 }, ring: { start: 6, every: 6, warn: 1.4 }, sudden: 34 },
      { quota: 'all', crack: 0.95, wind: { strength: 8, every: 5 }, flash: F(1.5, 1, 1.2), sudden: 30 },
    ], coins: [14, 24] },
  { n: 11, set: 'sky', title: 'Sky Sweep', idea: 'The noodle is back, now in the wind.', npc: 10, skill: [0.22, 0.41], shape: 'hex', size: 5, floors: 2, bounce: 0.08,
    rounds: [
      { regrow: 9, quota: 4, crack: 1.0, sweeper: { speed: 0.85, len: 5.4 }, wind: { strength: 6, every: 7 }, sudden: 34 },
      { regrow: 9, quota: 'all', crack: 0.95, sweeper: { speed: 1.0, len: 5.4 }, wind: { strength: 7, every: 6 }, flash: F(1.6, 1, 1.25), sudden: 30 },
    ], coins: [14, 24] },
  { n: 12, set: 'sky', title: 'Grand Finale', idea: 'Everything at once. Win this and you are the champion!', npc: 11, skill: [0.23, 0.42], shape: 'hex', size: 6, floors: 2, bounce: 0.08,
    rounds: [
      { regrow: 9, quota: 4, crack: 1.05, flash: F(1.8, 1, 1.3), wind: { strength: 6, every: 7 }, sudden: 34 },
      { regrow: 9, quota: 3, crack: 1.0, sweeper: { speed: 0.9, len: 7.4 }, ring: { start: 6, every: 6, warn: 1.3 }, sudden: 30 },
      { regrow: 9, quota: 'all', crack: 0.95, sweeper: { speed: 1.05, len: 7.4 }, wind: { strength: 7, every: 6 }, flash: F(1.4, 1, 1.2), sudden: 26 },
    ], coins: [18, 30] },
];

export const EPISODE_COUNT = EPISODES.length;
export const episode = (n) => EPISODES[Math.max(0, Math.min(EPISODES.length - 1, n - 1))];

// applause rating 1..3 for a win
export function applauseFor(ep, coins) {
  if (coins >= ep.coins[1]) return 3;
  if (coins >= ep.coins[0]) return 2;
  return 1;
}

export const NAMES = ['Bobo', 'Pip', 'Jelly', 'Mochi', 'Tofu', 'Nugget', 'Waffles', 'Pickle', 'Biscuit', 'Zuzu', 'Gumdrop', 'Pudding'];
