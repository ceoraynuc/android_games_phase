// The four expeditions on Gullwing Isle: spawn, quest chain, dynamic objects, hazards, doubloons,
// the sun timer and the autopilot route (used by the Node sim, the CI test and the media script).
import { SPOTS } from './layout.js';
import { heightAt } from './terrain.js';

export const EXPEDITION_COUNT = 4;
const L = SPOTS.lookout, C = SPOTS.cave, S = SPOTS.shrine, W = SPOTS.wreck;

const coinsAlong = (pts) => pts.map(([x, z]) => ({ x, z }));

export const EXPEDITIONS = [
  {
    n: 1, id: 'cove', name: 'Gull Cove', sub: 'The old sea chest', mapX: [2, -18],
    spawn: { x: 2, z: -23.5, facing: 0 }, sunset: 170, golden: 48,
    intro: [[-8, -30, 7], [6, -12, 5], [2, -27, 3.2]],
    quests: [
      { text: 'Find the rusty key in the palm grove', done: (I) => I.inv.has('rusty'), at: () => ({ x: -13, z: -10.5 }) },
      { text: 'Open the sea chest on the beach', done: (I) => I.flags.has('chest:c1'), at: () => ({ x: -6, z: -19 }) },
      { text: 'Raise all three tiki posts at once', done: (I) => I.flags.has('tikis'), at: (I) => I.nextPlate() },
      { text: 'Climb the lookout and take the Bronze Key', done: (I) => I.inv.has('bronze'), at: () => ({ x: L.x, z: L.z }) },
    ],
    objects: [
      { type: 'key', id: 'rusty', x: -13, z: -10.5 },
      { type: 'chest', id: 'c1', x: -6, z: -19.4, rot: 0.2, needs: 'rusty', coins: 6, item: 'chart' },
      { type: 'plate', id: 'pA', x: 2, z: -15, mode: 'timed', hold: 5.5 },
      { type: 'plate', id: 'pB', x: 8, z: -11, mode: 'timed', hold: 5.5 },
      { type: 'plate', id: 'pC', x: -2, z: -9, mode: 'timed', hold: 5.5 },
      { type: 'gate', id: 'gate1', x: L.x, z: -10.25, hw: 1.05, hd: 0.14, rot: 0, h: 2.5, opens: 'tikis' },
      { type: 'key', id: 'bronze', x: L.x - 0.4, z: L.z + 0.6, onTop: true },
      { type: 'campfire', x: 2, z: -22 },
      { type: 'crab', a: [-12.5, -20.5], b: [-12.5, -15.5], speed: 1.6 },
      { type: 'crab', a: [18.5, -8], b: [18.5, -13], speed: 1.4 },
    ],
    coins: coinsAlong([[2, -20.4], [1.2, -18.6], [-1.5, -17.4], [-7.5, -15.2], [-10.2, -12.8], [-19.4, -11.6], [-20, -17.2], [0.6, -16], [5, -13.4], [3, -10], [14, -12.4], [14, -7.6], [13.2, -1.2], [15, -2.8], [-6, -23.5]]),
    route: [
      { to: [3.1, -22.2] }, { to: [2, -20.4] }, { to: [-1.5, -17.4] }, { to: [-7.5, -15.2] }, { to: [-10.2, -12.8] }, { to: [-12.8, -10.8] },
      { to: [-6.4, -17.6] }, { act: 'grab', obj: 'c1' },
      { to: [0.6, -16] }, { to: [2, -15] }, { to: [5, -13.4] }, { to: [8, -11] }, { to: [3, -10] }, { to: [-2, -9] },
      { wait: (I) => I.flags.has('tikis') },
      { to: [9, -12.6] }, { to: [L.x, -12.4] }, { to: [L.x, -7.6] }, { to: [L.x, -3.8] }, { to: [L.x - 0.4, L.z + 0.6] },
    ],
  },
  {
    n: 2, id: 'reef', name: 'Wreck Reef', sub: 'The Salty Gull', mapX: [62, 10],
    spawn: { x: 22, z: -9, facing: 1.3 }, sunset: 180, golden: 52,
    intro: [[40, -22, 8], [62, 4, 6], [20, -12, 3.2]],
    quests: [
      { text: 'Cross the reef to the wreck of the Salty Gull', done: (I) => I.flags.has('reached:wreck'), at: () => ({ x: 58, z: 3 }) },
      { text: 'Roll two cannonballs onto the weight plates', done: (I) => I.flags.has('gangplank'), at: (I) => I.nextBallGoal() },
      { text: 'Board the wreck and take the Silver Key', done: (I) => I.inv.has('silver'), at: () => ({ x: 66, z: W.z }) },
    ],
    objects: [
      { type: 'zone', id: 'wreck', x: 59, z: 3.5, r: 4.5 },
      { type: 'ball', id: 'b1', x: 58.8, z: 2.8 },
      { type: 'ball', id: 'b2', x: 66.5, z: 3.5 },
      { type: 'plate', id: 'pD', x: 59.6, z: 6.6, mode: 'weight' },
      { type: 'plate', id: 'pE', x: 65.0, z: 6.6, mode: 'weight' },
      { type: 'gangplank', id: 'gp', x: 62.3, z0: 6.9, z1: W.z - 2.3, opens: 'gangplank' },
      { type: 'key', id: 'silver', x: 66, z: W.z, onTop: true },
      { type: 'chest', id: 'c2', x: W.x + 2.9, z: W.z + 0.3, rot: -1.57, coins: 8 },
      { type: 'campfire', x: 22, z: -7.5 },
      { type: 'campfire', x: 45.2, z: -2.6 },
      { type: 'crab', a: [43.6, -6.3], b: [47.6, -6.3], speed: 1.3 },
    ],
    coins: coinsAlong([[26, -7], [29, -3.9], [31, -3.9], [36.5, -2.7], [39.5, -3.8], [44.5, -3.4], [47.5, -2.6], [51.8, -0.6], [54.6, 0.8], [62.2, 4.5], [62.3, 8.5], [64, W.z], [68, W.z - 1], [61, W.z + 1.2], [58.6, 9.6]]),
    route: [
      { to: [26, -7] }, { to: [28.4, -3.9] }, { to: [31.5, -3.9] }, { to: [33.4, -3.6], jump: true }, { to: [36.5, -2.7], jump: true },
      { to: [39.5, -3.8], jump: true }, { to: [42.2, -3.2], jump: true }, { to: [44.8, -3.4], jump: true }, { to: [47.6, -2.6] },
      { to: [51.8, -0.6] }, { to: [54.6, 0.8] }, { to: [57.8, 2.3] },
      { to: [58.8, 2.0] }, { act: 'grab', obj: 'b1' }, { to: [59.6, 5.6] }, { act: 'drop' },
      { to: [62.2, 4.5] }, { to: [66.5, 2.7] }, { act: 'grab', obj: 'b2' }, { to: [65.0, 5.6] }, { act: 'drop' },
      { wait: (I) => I.flags.has('gangplank') },
      { to: [62.3, 5.2] }, { to: [62.3, 8.5] }, { to: [62.3, W.z - 0.6] }, { to: [66, W.z] },
    ],
  },
  {
    n: 3, id: 'skull', name: 'Skull Rock', sub: 'The brazier cave', mapX: [-35, 8],
    spawn: { x: -13, z: 1.6, facing: -1.45 }, sunset: 180, golden: 50,
    intro: [[-18, -10, 7], [-30, 10, 5], [-10, 2, 3.2]],
    quests: [
      { text: 'Get past the spike traps to Skull Rock', done: (I) => I.flags.has('reached:cave'), at: () => ({ x: C.x + 7, z: C.z }) },
      { text: 'Light the braziers in the order on the mural', done: (I) => I.flags.has('braziers'), at: (I) => I.nextBrazier() },
      { text: 'Take the Gold Key from the altar', done: (I) => I.inv.has('gold'), at: () => ({ x: C.x - 5.6, z: C.z }) },
    ],
    objects: [
      { type: 'zone', id: 'cave', x: C.x + 5.5, z: C.z, r: 3.2 },
      { type: 'spikes', x: -18.4, z: 3.4, period: 2.6, up: 1.1, phase: 0 },
      { type: 'spikes', x: -22.2, z: 5.4, period: 2.6, up: 1.1, phase: 1.3 },
      { type: 'spikes', x: -26.0, z: 7.4, period: 2.2, up: 0.9, phase: 0.5 },
      // mural order: shell (south), wave (west), gull (north), sun (east)
      { type: 'brazier', id: 'S', sym: 'shell', order: 0, x: C.x, z: C.z - 4.4 },
      { type: 'brazier', id: 'W', sym: 'wave', order: 1, x: C.x - 4.4, z: C.z },
      { type: 'brazier', id: 'N', sym: 'gull', order: 2, x: C.x, z: C.z + 4.4 },
      { type: 'brazier', id: 'E', sym: 'sun', order: 3, x: C.x + 4.4, z: C.z },
      { type: 'altar', id: 'altar', x: C.x - 6.0, z: C.z, opens: 'braziers' },
      { type: 'key', id: 'gold', x: C.x - 6.0, z: C.z, lift: 1.0, needs: 'braziers' },
      { type: 'chest', id: 'c3', x: -27.5, z: 17.5, rot: 2.6, coins: 8 },
      { type: 'campfire', x: -12.5, z: 0.2 },
      { type: 'campfire', x: -26.4, z: 9.6 },
    ],
    coins: coinsAlong([[-16, 2.6], [-20.3, 4.4], [-24.1, 6.4], [-27.9, 8.1], [-29.4, 7.6], [-31.6, 6.2], [-33, 4], [-38, 4.6], [-38.6, 10.6], [-33, 11.6], [-31.5, 9.8], [-24, 14], [-26, 16.2], [-29, 15.6], [-39.4, 9.8]]),
    route: [
      { to: [-16, 2.6] }, { safe: true, to: [-20.3, 4.4] }, { safe: true, to: [-24.1, 6.4] }, { safe: true, to: [-27.9, 8.1] },
      { to: [-29.4, 7.6] }, { to: [-30.4, 6.6] }, { to: [-33.2, 4.4] }, { act: 'grab', obj: 'S' },
      { to: [-37.6, 4.8] }, { to: [-38.0, 8] }, { act: 'grab', obj: 'W' },
      { to: [-38.2, 11] }, { to: [-35, 10.9] }, { act: 'grab', obj: 'N' },
      { to: [-31.8, 10.4] }, { to: [-31.8, 8.8] }, { act: 'grab', obj: 'E' },
      { wait: (I) => I.flags.has('braziers') },
      { to: [-33, 10.8] }, { to: [-38.6, 10.6] }, { to: [-39.4, 9.8] }, { to: [-39.7, 8] },
    ],
  },
  {
    n: 4, id: 'hill', name: 'Lookout Hill', sub: 'X marks the spot', mapX: [6, 17],
    spawn: { x: 0, z: -6, facing: 0.15 }, sunset: 170, golden: 55, final: true,
    intro: [[-14, -2, 10], [6, 18, 7], [0, -10, 4]],
    quests: [
      { text: 'Climb Lookout Hill and dodge the coconuts', done: (I) => I.flags.has('reached:hill'), at: () => ({ x: S.x, z: S.z - 4.6 }) },
      { text: 'Open the three-lock door with your keys', done: (I) => I.flags.has('door'), at: () => ({ x: S.x, z: S.z - 4.2 }) },
      { text: 'Dig at the X', done: (I) => I.flags.has('dug'), at: () => ({ x: S.x, z: S.z + 0.6 }) },
      { text: 'Open the treasure of Gullwing Isle', done: (I) => I.flags.has('chest:big'), at: () => ({ x: S.x, z: S.z + 0.6 }) },
    ],
    objects: [
      { type: 'zone', id: 'hill', x: S.x, z: S.z - 5.6, r: 2.4 },
      { type: 'door', id: 'door', x: S.x, z: S.z - 3.6, needs: ['bronze', 'silver', 'gold'] },
      { type: 'xmark', id: 'x', x: S.x, z: S.z + 0.6 },
      { type: 'chest', id: 'big', x: S.x, z: S.z + 0.6, rot: 0, big: true, coins: 30, needs: 'dug' },
      { type: 'coconuts', from: [S.x + 3.4, S.z - 6.0], to: [-12, -1], period: 3.4, phase: 0.0, count: 2 },
      { type: 'coconuts', from: [S.x - 3.0, S.z - 6.2], to: [17, -4], period: 3.8, phase: 1.0, count: 2 },
      { type: 'coconuts', from: [S.x + 0.4, S.z - 6.6], to: [-6, -12], period: 4.4, phase: 2.2, count: 1 },
      { type: 'campfire', x: 0, z: -7.6 },
      { type: 'campfire', x: 3.4, z: 5.2 },
    ],
    coins: coinsAlong([[0.6, -2], [2.2, 1], [3.6, 4.4], [4.8, 7.4], [5.8, 10], [9.5, 6], [-3.5, 3], [6, 12.6], [3.6, 16.6], [8.4, 16.6], [6, 19.6], [-6, -4], [12, 0.5]]),
    route: [
      { to: [0.6, -2] }, { to: [2.2, 1] }, { to: [3.6, 4.4], safe: true }, { to: [4.8, 7.4], safe: true }, { to: [5.8, 10], safe: true },
      { to: [6, 12.6], safe: true }, { act: 'grab', obj: 'door' }, { wait: (I) => I.flags.has('door') },
      { to: [6, 14.5] }, { to: [3.6, 16.6] }, { to: [6, 19.6] }, { to: [8.4, 16.6] }, { to: [6, 15.2] }, { act: 'grab', obj: 'x' },
      { wait: (I) => I.flags.has('dug') && I.objById('big').risen >= 1 }, { act: 'grab', obj: 'big' },
    ],
  },
];

export const pearlsFor = (time, golden, coins, coinTotal) => 1 + (coins >= coinTotal ? 1 : 0) + (time <= golden ? 1 : 0);
export const groundY = heightAt;
