// Procedural gait solver (shared TECHNOLOGY, not art: each game copies this file into its own src/
// and maps the returned pose onto its own rig). See docs/MOVEMENT_RESEARCH.md.
//
// Ideas used (sources in the research note):
//  - Walk and run are different gaits. The gait switches by speed with HYSTERESIS (dynamic
//    similarity: Froude number v^2/(g*legLen) ~0.5 at the human walk->run switch), blended smoothly.
//  - Cadence (steps/s) follows human data scaled by leg length; step length = speed / cadence, so the
//    stance foot moves backwards exactly as fast as the body moves forwards (no foot sliding).
//  - Stance: the foot moves in a straight line under the hip (hip angle = asin(x / legLen)), the hip
//    rides the leg like an inverted pendulum in a walk; in a run the hip is lowest at mid-stance and
//    highest in the flight phase.
//  - Swing: knee flexes (walk ~60 deg, run up to ~110 deg), the foot lifts, the swing leg rolls a little
//    OUTWARDS so it passes the stance leg in its own lane (legs never cross).
//  - Arms swing opposite to the legs; elbows bend more in a run.
//  - Weight: forward lean with speed and acceleration, banking into turns, a stance that settles
//    when stopping (amplitude fades to zero at standstill, feet come together).
//  - Slopes: the pelvis drops and the feet pitch to the ground (cheap foot IK).
//
// Pose angles are in radians with anatomical signs: hip > 0 = thigh forward (flexion), knee > 0 = bent,
// ankle > 0 = toes up, arm > 0 = arm forward, elbow > 0 = bent, abd > 0 = leg rolled outwards,
// lean > 0 = chest forward, roll > 0 = lean to the character's right. bob is in world units.

const G = 9.81;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const smooth = (t) => t * t * (3 - 2 * t);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

export class Gait {
  // legLen: hip-to-sole length in world units (metres). unit: metres per world unit (default 1).
  constructor({ legLen = 0.9, unit = 1, runOn = 0.55, runOff = 0.38, maxCadence = 4.2, runKnee = 1.75, walkKnee = 1.05 } = {}) {
    this.legLen = legLen; this.unit = unit;
    this.runOn = runOn; this.runOff = runOff; // Froude numbers for the switch (with hysteresis)
    this.maxCadence = maxCadence; this.runKnee = runKnee; this.walkKnee = walkKnee;
    this.phase = 0;          // 0..1, left foot strikes at 0, right at 0.5
    this.run = 0;            // 0 walk .. 1 run (blended)
    this.running = false;    // gait state after hysteresis
    this.amp = 0;            // 0 standing .. 1 moving
    this.lean = 0; this.roll = 0; this.prevSpeed = 0; this.prevYaw = null;
    this.pose = { hipL: 0, hipR: 0, kneeL: 0, kneeR: 0, ankleL: 0, ankleR: 0, abdL: 0, abdR: 0, armL: 0, armR: 0, elbL: 0.15, elbR: 0.15, bob: 0, lean: 0, roll: 0, twist: 0, run: 0, cadence: 0, stepLen: 0, footLiftL: 0, footLiftR: 0 };
  }

  // the gait the character would use at this speed (for gameplay: footstep sounds, dust)
  froude(v) { const m = v * this.unit; return (m * m) / (G * this.legLen * this.unit); }

  // human cadence (steps/s) at a human speed (m/s), for walking and running
  static cadenceHuman(vh, run) {
    return run ? clamp(2.35 + 0.12 * vh, 2.55, 3.6) : clamp(0.95 + 0.65 * vh, 1.0, 2.25);
  }

  // dt: s; speed: ground speed (world units/s); opts: { grounded, yaw (facing, rad), slope (rise per
  // unit along facing), wade (0..1 water depth as a share of leg length), carry (0..1) }
  update(dt, speed, opts = {}) {
    const P = this.pose;
    if (!(speed >= 0) || !Number.isFinite(speed)) speed = 0; // guard: views fed fake states
    if (!(dt > 0) || !Number.isFinite(dt)) dt = 0;
    const grounded = opts.grounded !== false;
    const ℓ = this.legLen * this.unit;                 // leg length in metres
    const v = Math.max(0, speed) * this.unit;          // m/s
    const k = Math.sqrt(0.9 / ℓ);                      // dynamic similarity to a 0.9 m human leg
    const vh = v * k;                                  // human-equivalent speed
    const fr = (v * v) / (G * ℓ);
    const wade = clamp(opts.wade || 0, 0, 1);

    // gait choice with hysteresis (wading people do not run)
    if (!this.running && fr > this.runOn && wade < 0.5) this.running = true;
    else if (this.running && (fr < this.runOff || wade > 0.7)) this.running = false;
    this.run += ((this.running ? 1 : 0) - this.run) * damp(5, dt);
    const R = this.run;

    // cadence and step length
    let cad = k * (Cad(vh, false) * (1 - R) + Cad(vh, true) * R);
    cad = Math.min(cad, this.maxCadence * k);
    const moving = v > 0.05 && grounded;
    const stepLen = moving ? v / cad : 0;              // metres per step
    if (grounded) {
      if (moving) this.phase = (this.phase + dt * cad * 0.5) % 1;  // one cycle = two steps
      else {
        // settle the feet together: ease the phase to the nearest double support (0 or 0.5)
        const tgt = this.phase < 0.25 ? 0 : this.phase < 0.75 ? 0.5 : 1;
        this.phase += (tgt - this.phase) * damp(6, dt); this.phase %= 1;
      }
    }
    this.amp += ((moving ? clamp(vh / 0.6, 0, 1) : 0) - this.amp) * damp(moving ? 10 : 7, dt);
    const A = this.amp;

    // leg shapes
    const duty = 0.62 * (1 - R) + 0.38 * R;            // share of the cycle the foot is on the ground
    const half = (stepLen * (1 - R) + stepLen * 0.62 * R) / 2; // foot travel each side of the hip in stance
    const reach = Math.asin(clamp(half / ℓ, 0, 0.9));
    const kneeSwing = (this.walkKnee * (1 - R) + this.runKnee * clamp(0.55 + vh / 14, 0.6, 1) * R) * (1 + wade * 0.35);
    const leg = (p) => {
      // p: this leg's phase, 0 = foot strike
      let hip, knee, ankle, lift;
      if (p < duty) {
        const s = p / duty;                              // 0..1 through stance
        const x = half * (1 - 2 * s);                    // foot position relative to hip (straight line)
        hip = Math.asin(clamp(x / ℓ, -0.95, 0.95));
        knee = (0.12 * (1 - R) + 0.42 * R) * Math.sin(s * Math.PI) * A + 0.04;  // loading response
        ankle = s < 0.15 ? 0.15 * (1 - s / 0.15) : s > 0.8 ? -0.35 * (s - 0.8) / 0.2 : 0; // heel strike .. toe off
        lift = 0;
      } else {
        const s = (p - duty) / (1 - duty);               // 0..1 through swing
        const back = -reach, front = reach * (1 + 0.25 * R) + 0.12 * R; // runners reach the thigh higher
        hip = back + (front - back) * smooth(s);
        knee = kneeSwing * Math.sin(Math.min(1, s * 1.15) * Math.PI) ** 1.2 + 0.04;
        ankle = 0.12 * Math.sin(s * Math.PI);
        lift = Math.sin(s * Math.PI);
      }
      return { hip: hip * A, knee: knee * Math.max(A, 0.15), ankle: ankle * A, lift: lift * A };
    };
    const Lg = leg(this.phase), Rg = leg((this.phase + 0.5) % 1);

    // pelvis height: walk = inverted pendulum over the stance leg; run = low mid-stance, high in flight
    const stanceHip = Lg.lift === 0 ? Lg.hip : Rg.hip;
    const walkBob = ℓ * (Math.cos(stanceHip) - 1) * 0.8;
    const runBob = -0.05 * ℓ * Math.cos(this.phase * 4 * Math.PI + 0.6);
    let bob = (walkBob * (1 - R) + (runBob - 0.03 * ℓ) * R) * A;

    // slope: lower the pelvis so the downhill foot reaches; pitch the feet with the ground
    const slope = clamp(opts.slope || 0, -1, 1);
    const ang = Math.atan(slope);
    bob -= Math.abs(slope) * half * 0.6;
    const footPitch = -ang;
    // uphill leg in front bends more
    const sk = Math.max(0, slope) * 0.6, sd = Math.max(0, -slope) * 0.6;
    Lg.knee += Lg.hip > 0 ? sk : sd; Rg.knee += Rg.hip > 0 ? sk : sd;

    // weight: lean with speed and acceleration, bank into turns
    const acc = dt > 0 ? (v - this.prevSpeed) / dt : 0; this.prevSpeed = v;
    let yawRate = 0;
    if (opts.yaw !== undefined) {
      if (this.prevYaw !== null && dt > 0) { let d = opts.yaw - this.prevYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; yawRate = d / dt; }
      this.prevYaw = opts.yaw;
    }
    const leanT = (0.04 + 0.05 * clamp(vh / 4, 0, 1)) * A * (1 - R) + (0.1 + 0.08 * clamp((vh - 3) / 5, 0, 1)) * R * A
      + clamp(acc / 40, -0.12, 0.14) + slope * 0.25 + (opts.carry ? -0.05 : 0) + wade * 0.12;
    this.lean += (leanT - this.lean) * damp(8, dt);
    const rollT = clamp(yawRate * v * 0.035, -0.3, 0.3) * (grounded ? 1 : 0.4);
    this.roll += (rollT - this.roll) * damp(6, dt);

    // arms opposite to the legs
    const armAmp = (0.55 * (1 - R) + 1.05 * R) * (1 - wade * 0.3);
    const elb = 0.2 * (1 - R) + 1.45 * R;
    P.hipL = Lg.hip; P.hipR = Rg.hip; P.kneeL = Lg.knee; P.kneeR = Rg.knee;
    P.ankleL = Lg.ankle + (Lg.lift === 0 ? footPitch : 0); P.ankleR = Rg.ankle + (Rg.lift === 0 ? footPitch : 0);
    P.footLiftL = Lg.lift; P.footLiftR = Rg.lift;
    // swing leg rolls slightly outwards (own lane), never inwards
    P.abdL = 0.03 + 0.06 * Lg.lift * (0.5 + R); P.abdR = 0.03 + 0.06 * Rg.lift * (0.5 + R);
    P.armL = -Lg.hip / Math.max(0.2, reach || 0.2) * 0.5 * armAmp * A; P.armR = -Rg.hip / Math.max(0.2, reach || 0.2) * 0.5 * armAmp * A;
    P.armL = clamp(P.armL, -0.9, 1.1); P.armR = clamp(P.armR, -0.9, 1.1);
    P.elbL = 0.15 + elb * Math.max(A, 0.1) + Math.max(0, P.armL) * 0.3; P.elbR = 0.15 + elb * Math.max(A, 0.1) + Math.max(0, P.armR) * 0.3;
    P.bob = bob / this.unit; P.lean = this.lean; P.roll = this.roll;
    P.twist = (Lg.hip - Rg.hip) * 0.12 * A;        // pelvis turns with the forward leg, chest counter-turns
    P.phase = this.phase; P.run = R; P.cadence = cad; P.stepLen = stepLen / this.unit; P.amp = A;
    return P;
  }
}
function Cad(vh, run) { return Gait.cadenceHuman(vh, run); }
