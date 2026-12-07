// Test autopilot: searches putts (direction × strength × when to let go) with the real physics and
// picks the one that holes out, or else leaves the ball closest (by rolling distance) to the cup.
import { Ball, DT } from './physics.js';
import { makeObstacles, hasMovers } from './obstacles.js';

const FRAME = 1 / 24; // release times are whole frames of the stepped test clock

export function simulateShot(course, ball, x, z, t0, yaw, power, maxT = 14) {
  ball.place(x, z);
  ball.shoot(yaw, power);
  let t = t0;
  const end = t0 + maxT;
  while (ball.moving && t < end) { ball.step(t, null); t += DT; }
  return { state: ball.state, x: ball.x, z: ball.z, t: t - t0 };
}

export class Solver {
  constructor(course) {
    this.course = course;
    this.ball = new Ball(course, makeObstacles(course));
    this.movers = hasMovers(this.ball.obs);
  }

  score(r, x, z) {
    if (r.state === 'cup') return -100 + r.t * 0.01;
    if (r.state === 'water') return this.course.distScore(x, z) + 2.5;
    return this.course.distScore(r.x, r.z);
  }

  // returns { yaw, power, delay, expect }
  plan(x, z, t0, opts = {}) {
    const C = this.course;
    const delays = this.movers ? (opts.delays || [0, 12, 24, 36, 48, 60, 72].map((f) => f * FRAME)) : [0];
    const NA = opts.angles || 72, NP = opts.powers || 13;
    const cands = [];
    const aim0 = Math.atan2(C.cup.x - x, C.cup.z - z);
    for (const d of delays) {
      for (let i = 0; i < NA; i++) {
        const yaw = aim0 + (i / NA) * Math.PI * 2;
        for (let j = 0; j < NP; j++) {
          const p = 0.06 + (j / (NP - 1)) * 0.94;
          const r = simulateShot(C, this.ball, x, z, t0 + d, yaw, p);
          cands.push({ yaw, power: p, delay: d, s: this.score(r, x, z), r });
        }
      }
    }
    cands.sort((a, b) => a.s - b.s);
    // refine the best few
    let best = cands[0];
    const seeds = cands.slice(0, opts.refine || 6);
    for (const c of seeds) {
      for (let da = -3; da <= 3; da++) {
        for (let dp = -4; dp <= 4; dp++) {
          const yaw = c.yaw + da * (Math.PI / 180) * 0.9, p = Math.max(0.05, Math.min(1, c.power + dp * 0.012));
          const r = simulateShot(C, this.ball, x, z, t0 + c.delay, yaw, p);
          let s = this.score(r, x, z);
          if (s < best.s + 0.05 && this.movers) {
            // robustness to a one-frame release error
            const r2 = simulateShot(C, this.ball, x, z, t0 + c.delay + FRAME, yaw, p);
            s = Math.max(s, this.score(r2, x, z));
          }
          if (s < best.s) best = { yaw, power: p, delay: c.delay, s, r };
        }
      }
    }
    return { yaw: best.yaw, power: best.power, delay: best.delay, expect: best.r.state, score: best.s };
  }
}
