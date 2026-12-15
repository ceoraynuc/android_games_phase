// Kai, the young island explorer, and Pip, his parrot. Built from rounded primitives with a
// procedural animation set: idle, walk/run phase-locked to speed, wade, jump/fall/land squash,
// carry, reach, dig, hurt, celebrate, swept by the tide. Pip perches and flies loops on big moments.
import { MeshBuilder, TransformNode, StandardMaterial, Color3, DynamicTexture, Vector3, Mesh } from '@babylonjs/core';

const C = (h) => Color3.FromHexString(h);
const mat = (scene, name, hex, { spec = 0.08, emis = null, tex = null } = {}) => {
  const m = new StandardMaterial(name, scene); m.diffuseColor = C(hex); m.specularColor = new Color3(spec, spec, spec);
  m.emissiveColor = emis ? C(emis) : C(hex).scale(0.12); if (tex) m.diffuseTexture = tex; return m;
};
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (k, dt) => 1 - Math.exp(-k * dt);
// rig dimensions (metres)
const HIP_Y = 0.72, HIP_W = 0.12, LEG1 = 0.33, LEG2 = 0.33, ANKLE_H = 0.05, LMAX = LEG1 + LEG2;
// gait: a calm walk below RUN_ON (and back to walking below RUN_OFF: hysteresis, no flicker)
const RUN_ON = 2.7, RUN_OFF = 2.25;
// stride (one full cycle = two steps) per gait; stance fraction = share of the cycle a foot is planted.
// Planted feet move backwards at exactly stride * stance / (cycle time) = ground speed: no foot sliding.
const walkCycle = (v) => clamp(0.55 + 0.2 * v, 0.55, 0.95);
const runCycle = (v) => 1.0 + 0.17 * Math.max(v, 2.4);
const runStance = (v) => lerp(0.42, 0.3, clamp((v - 3) / 3.4, 0, 1));

export class Hero {
  constructor(scene, shadow) {
    this.s = scene;
    const stripes = new DynamicTexture('shirtTex', { width: 64, height: 64 }, scene, true);
    const c = stripes.getContext(); c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#0e4d73'; for (let y = 4; y < 64; y += 16) c.fillRect(0, y, 64, 7); stripes.update();
    const M = this.M = {
      skin: mat(scene, 'kSkin', '#b97a4e', { emis: '#2a160a' }),
      shirt: mat(scene, 'kShirt', '#ffffff', { tex: stripes, emis: '#202020' }),
      shorts: mat(scene, 'kShorts', '#1fa9a9', { emis: '#063333' }),
      band: mat(scene, 'kBand', '#ff7a59', { emis: '#4a1608' }),
      hair: mat(scene, 'kHair', '#2b1a10'),
      white: mat(scene, 'kWhite', '#ffffff', { emis: '#6a6a6a', spec: 0.4 }),
      pupil: mat(scene, 'kPupil', '#1b1410', { spec: 0.6 }),
      bag: mat(scene, 'kBag', '#a8763f'),
      mouth: mat(scene, 'kMouth', '#6a2a1a'),
      pipG: mat(scene, 'pGreen', '#2fc46a', { emis: '#0b3a1c', spec: 0.2 }),
      pipW: mat(scene, 'pWing', '#ff7a59', { emis: '#4a1608' }),
      pipB: mat(scene, 'pBeak', '#ffc53d', { emis: '#4a3000' }),
      pipT: mat(scene, 'pTail', '#1fc8c8', { emis: '#063333' }),
    };
    this.root = new TransformNode('kai', scene);
    this.body = new TransformNode('kaiBody', scene); this.body.parent = this.root;
    const P = (name, parent, x = 0, y = 0, z = 0) => { const n = new TransformNode(name, scene); n.parent = parent; n.position.set(x, y, z); return n; };
    const add = (m, parent, material) => { m.parent = parent; m.material = material; m.isPickable = false; if (shadow) shadow.addShadowCaster(m); this.parts.push(m); return m; };
    this.parts = [];
    // hips + legs: two-bone legs (thigh 0.33 + shin 0.33) solved by IK every frame, each leg in
    // its own lane under its hip joint (feet never cross), feet placed on the ground per foot
    this.hips = P('hips', this.body, 0, HIP_Y, 0);
    add(MeshBuilder.CreateCapsule('shortsTop', { radius: 0.22, height: 0.5, tessellation: 12 }, scene), this.hips, M.shorts).rotation.z = Math.PI / 2;
    this.legs = [-1, 1].map((sx) => {
      const hip = P('hipJ', this.hips, sx * HIP_W, -0.02, 0);
      const thigh = add(MeshBuilder.CreateCapsule('thigh', { radius: 0.1, height: 0.4, tessellation: 10 }, scene), hip, M.shorts); thigh.position.y = -0.165; thigh.scaling.set(1.15, 1, 1.2);
      const knee = P('knee', hip, 0, -LEG1, 0);
      const shin = add(MeshBuilder.CreateCapsule('shin', { radius: 0.072, height: 0.38, tessellation: 10 }, scene), knee, M.skin); shin.position.y = -0.165;
      const ankle = P('ankle', knee, 0, -LEG2, 0);
      const foot = add(MeshBuilder.CreateSphere('foot', { diameterX: 0.15, diameterY: 0.1, diameterZ: 0.27, segments: 8 }, scene), ankle, M.skin); foot.position.set(0, 0, 0.055); foot.rotation.y = sx * 0.1;
      return { hip, knee, ankle, foot, sx, u: 0, wasStance: true, plant: null };
    });
    // torso
    this.chest = P('chest', this.hips, 0, 0.05, 0);
    const torso = add(MeshBuilder.CreateCapsule('torso', { radius: 0.21, height: 0.5, tessellation: 12 }, scene), this.chest, M.shirt); torso.position.y = 0.2; torso.scaling.set(1.12, 1, 0.92);
    const strap = add(MeshBuilder.CreateTorus('strap', { diameter: 0.5, thickness: 0.04, tessellation: 16 }, scene), this.chest, M.bag); strap.position.set(0, 0.2, 0); strap.rotation.set(Math.PI / 2, 0, 0.75); strap.scaling.set(1, 1, 1.15);
    const bag = add(MeshBuilder.CreateBox('satchel', { width: 0.14, height: 0.22, depth: 0.24 }, scene), this.chest, M.bag); bag.position.set(0.25, -0.03, -0.04);
    // head
    this.neck = P('neck', this.chest, 0, 0.47, 0);
    this.head = P('head', this.neck, 0, 0.2, 0);
    add(MeshBuilder.CreateSphere('headBall', { diameter: 0.6, segments: 16 }, scene), this.head, M.skin).scaling.set(1, 0.96, 0.95);
    const hair = add(MeshBuilder.CreateSphere('hair', { diameter: 0.625, segments: 14, slice: 0.5 }, scene), this.head, M.hair); hair.position.set(0, 0.0, -0.02); hair.rotation.x = -0.95;
    const band = add(MeshBuilder.CreateSphere('bandana', { diameter: 0.645, segments: 14, slice: 0.42 }, scene), this.head, M.band); band.position.y = 0.05; band.rotation.x = -0.14;
    const knot = add(MeshBuilder.CreateSphere('knot', { diameter: 0.12, segments: 6 }, scene), this.head, M.band); knot.position.set(0, 0.08, -0.31);
    this.tails = [-1, 1].map((sx) => { const t = add(MeshBuilder.CreateBox('tail', { width: 0.08, height: 0.26, depth: 0.03 }, scene), this.head, M.band); t.setPivotPoint(new Vector3(0, 0.13, 0)); t.position.set(sx * 0.05, -0.04, -0.33); return t; });
    this.eyes = [-1, 1].map((sx) => {
      const e = add(MeshBuilder.CreateSphere('eye', { diameterX: 0.13, diameterY: 0.16, diameterZ: 0.06, segments: 10 }, scene), this.head, M.white); e.position.set(sx * 0.11, 0.02, 0.27);
      const p = add(MeshBuilder.CreateSphere('pupil', { diameter: 0.075, segments: 8 }, scene), this.head, M.pupil); p.position.set(sx * 0.11, 0.01, 0.3);
      return { e, p };
    });
    const sp = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1.15 + 0.7 * i / 8); sp.push(new Vector3(Math.cos(a) * 0.08, -0.06 + Math.sin(a) * 0.05, 0.285 - Math.abs(Math.cos(a)) * 0.03)); }
    add(MeshBuilder.CreateTube('smile', { path: sp, radius: 0.016, tessellation: 6, cap: Mesh.CAP_ALL }, scene), this.head, M.mouth);
    for (const sx of [-1, 1]) { const br = add(MeshBuilder.CreateBox('brow', { width: 0.1, height: 0.025, depth: 0.03 }, scene), this.head, M.hair); br.position.set(sx * 0.11, 0.12, 0.275); br.rotation.z = sx * -0.15; }
    for (const sx of [-1, 1]) { const ear = add(MeshBuilder.CreateSphere('ear', { diameter: 0.12, segments: 6 }, scene), this.head, M.skin); ear.position.set(sx * 0.29, -0.02, 0); ear.scaling.x = 0.5; }
    // arms
    this.arms = [-1, 1].map((sx) => {
      const sh = P('shoulder', this.chest, sx * 0.27, 0.36, 0);
      const sleeve = add(MeshBuilder.CreateCapsule('sleeve', { radius: 0.085, height: 0.24, tessellation: 10 }, scene), sh, M.shirt); sleeve.position.y = -0.09;
      const elbow = P('elbow', sh, 0, -0.22, 0);
      const fore = add(MeshBuilder.CreateCapsule('fore', { radius: 0.065, height: 0.26, tessellation: 10 }, scene), elbow, M.skin); fore.position.y = -0.1;
      const hand = add(MeshBuilder.CreateSphere('hand', { diameter: 0.13, segments: 8 }, scene), elbow, M.skin); hand.position.y = -0.24;
      return { sh, elbow, sx };
    });
    this._pip(shadow);
    // soft blob shadow (all tiers)
    const blob = MeshBuilder.CreateDisc('blob', { radius: 0.5, tessellation: 20 }, scene);
    const bm = new StandardMaterial('blobMat', scene); bm.diffuseColor = Color3.Black(); bm.alpha = 0.28; bm.specularColor = Color3.Black(); bm.disableLighting = true;
    blob.material = bm; blob.rotation.x = Math.PI / 2; blob.isPickable = false; this.blob = blob;
    // ripples where Kai's legs meet the water
    const rip = MeshBuilder.CreateTorus('ripple', { diameter: 0.9, thickness: 0.07, tessellation: 24 }, scene);
    const rm = new StandardMaterial('rippleMat', scene); rm.diffuseColor = Color3.White(); rm.emissiveColor = new Color3(0.85, 0.97, 1); rm.specularColor = Color3.Black(); rm.alpha = 0.5; rm.disableLighting = true;
    rip.material = rm; rip.isPickable = false; rip.scaling.y = 0.15; rip.setEnabled(false); this.ripple = rip; this.rippleMat = rm;
    this.phase = 0.21; this.t = 0; this.pose = {}; this.hurtT = 0; this.celebrate = 0; this.swept = 0; this.reach = 0;
    this.runBlend = 0; this.running = false; this.airW = 0; this.idleW = 1; this.dip = 0; this.dipV = 0; this.pelvisDrop = 0;
    this.leanF = 0; this.leanS = 0; this.prevSpeed = 0; this.lead = 0; this.steps = []; this.wadeW = 0; this.gaitSpeed = 0;
    this.pipFly = 0;
  }

  _pip(shadow) {
    const s = this.s, M = this.M;
    const add = (m, parent, material) => { m.parent = parent; m.material = material; m.isPickable = false; if (shadow) shadow.addShadowCaster(m); return m; };
    this.pip = new TransformNode('pip', s);
    this.pipPerch = new TransformNode('pipPerch', s); this.pipPerch.parent = this.chest; this.pipPerch.position.set(-0.28, 0.52, -0.02);
    this.pip.parent = this.pipPerch;
    const b = add(MeshBuilder.CreateSphere('pipBody', { diameterX: 0.2, diameterY: 0.3, diameterZ: 0.22, segments: 10 }, s), this.pip, M.pipG); b.position.y = 0.12; b.rotation.x = 0.25;
    const h = add(MeshBuilder.CreateSphere('pipHead', { diameter: 0.17, segments: 10 }, s), this.pip, M.pipG); h.position.set(0, 0.3, 0.05);
    const beak = add(MeshBuilder.CreateCylinder('pipBeak', { diameterTop: 0, diameterBottom: 0.08, height: 0.11, tessellation: 6 }, s), this.pip, M.pipB); beak.rotation.x = Math.PI / 2 + 0.5; beak.position.set(0, 0.28, 0.15);
    for (const sx of [-1, 1]) { const e = add(MeshBuilder.CreateSphere('pipEye', { diameter: 0.045, segments: 6 }, s), this.pip, M.pupil); e.position.set(sx * 0.06, 0.33, 0.1); }
    this.pipWings = [-1, 1].map((sx) => {
      const piv = new TransformNode('pipWingP', s); piv.parent = this.pip; piv.position.set(sx * 0.09, 0.18, 0);
      const w = add(MeshBuilder.CreateSphere('pipWing', { diameterX: 0.05, diameterY: 0.24, diameterZ: 0.15, segments: 8 }, s), piv, M.pipW); w.position.set(sx * 0.02, -0.06, -0.02); w.rotation.x = 0.35;
      return piv;
    });
    const tail = add(MeshBuilder.CreateBox('pipTail', { width: 0.08, height: 0.26, depth: 0.03 }, s), this.pip, M.pipT); tail.position.set(0, -0.06, -0.12); tail.rotation.x = 0.6;
  }

  setVisible(v) { this.root.setEnabled(v); this.blob.setEnabled(v); if (!v) this.ripple.setEnabled(false); }
  flyPip(sec = 2.4) { this.pipFly = sec; }

  // st: { pos, facing, speed, grounded, vy, depth, turnRate, landSpeed, carrying, digging, landed }
  // ground(x, z): ground height under a point (terrain + walkable tops), for per-foot placement
  update(dt, st, groundY, ground) {
    this.t += dt; this.steps.length = 0;
    const t = this.t, A = this.arms, L = this.legs;
    dt = Math.max(1e-4, Math.min(0.05, dt));
    const pos = st.pos, grounded = st.grounded !== false;
    let face = st.facing;
    if (this.swept > 0) { this.swept -= dt; face += t * 12; }
    const hop = this.celebrate > 0 ? Math.abs(Math.sin(t * 7)) * 0.3 : 0;
    this.root.position.set(pos.x, pos.y + hop, pos.z);
    this.root.rotation.y = face;
    this.blob.position.set(pos.x, groundY + 0.04, pos.z);
    const air = Math.max(0, pos.y - groundY);
    this.blob.scaling.setAll(Math.max(0.35, 1 - air * 0.18));
    this.body.scaling.setAll(1);

    // ---- gait state ----
    const v = grounded ? (st.speed || 0) : this.gaitSpeed;
    if (grounded) this.gaitSpeed += ((st.speed || 0) - this.gaitSpeed) * damp(20, dt);
    if (!this.running && v > RUN_ON) this.running = true;
    else if (this.running && v < RUN_OFF) this.running = false;
    this.runBlend += ((this.running ? 1 : 0) - this.runBlend) * damp(6, dt);
    const r = this.runBlend;
    const depth = st.depth || 0;
    this.wadeW += (sstep(0.04, 0.45, depth) - this.wadeW) * damp(6, dt);
    const wd = this.wadeW;
    const turn = clamp(st.turnRate || 0, -8, 8);
    // stepping speed: moving, or turning on the spot (small steps in place)
    const vs = Math.max(v, Math.abs(turn) * 0.3);
    const idleTarget = 1 - sstep(0.06, 0.6, vs);
    this.idleW += (idleTarget - this.idleW) * damp(10, dt);
    const idle = this.idleW, moveW = 1 - idle;
    this.airW += ((grounded ? 0 : 1) - this.airW) * damp(grounded ? 18 : 10, dt);
    const aw = this.airW;

    const cycle = lerp(walkCycle(v), runCycle(v), r);
    const sf = lerp(0.6, runStance(v), r);
    const stride = sf * cycle;
    // phase advances with distance travelled, so stride x cadence = ground speed
    if (grounded) {
      let adv = vs * dt / cycle;
      // coming to a stop: finish the step in progress so both feet end up under the body
      if (v < 0.4) {
        const settle = sf / 2, ph2 = (this.phase % 0.5 + 0.5) % 0.5;
        let need = settle - ph2; if (need < 0) need += 0.5;
        if (need > 0.004 && need < 0.499) adv = Math.max(adv, Math.min(need, dt * 1.8));
      }
      this.phase = (this.phase + adv) % 1;
    }
    const lift = (0.07 + 0.025 * Math.min(v, 2.4)) * (1 - r) + (0.16 + 0.035 * v) * r + 0.14 * wd;
    const lane = HIP_W * lerp(1, 0.88, r);

    // pelvis height: lower when running / wading, bob (walk: highest mid-stance; run: lowest),
    // landing dip on a spring, and lowered to let the downhill foot reach the ground
    const ph = this.phase;
    if (st.landSpeed > 0.5 && grounded && aw > 0.3) this.dipV -= Math.min(2.6, st.landSpeed * 0.16);
    this.dipV += (-this.dip * 260 - this.dipV * 30) * dt;
    this.dip = clamp(this.dip + this.dipV * dt, -0.2, 0.06);
    const crouch = st.digging ? 0.17 : 0;
    // foot targets in Kai's local frame (x right, z forward, y up from the feet point)
    const cf = Math.cos(face), sfc = Math.sin(face);
    const groundOff = (lx, lz) => {
      if (!ground) return 0;
      const wx = pos.x + lx * cf + lz * sfc, wz = pos.z - lx * sfc + lz * cf;
      return clamp(ground(wx, wz) - pos.y, -0.35, 0.35);
    };
    const feet = L.map((leg, i) => {
      const u = (ph + i * 0.5) % 1;
      leg.u = u;
      let z, y = 0, pitch = 0;
      if (u < sf) { const k = u / sf; z = stride / 2 - stride * k; pitch = (k > 0.75 ? (k - 0.75) * 1.6 : 0) * moveW; }
      else {
        const k = (u - sf) / (1 - sf), e = k * k * (3 - 2 * k);
        z = -stride / 2 + stride * e - Math.sin(Math.PI * k) * 0.12 * r; // running: heel kicks back
        y = lift * Math.sin(Math.PI * Math.pow(k, lerp(1, 0.75, r)));
        pitch = (k < 0.4 ? 0.5 * (1 - k / 0.4) : -0.25 * (k - 0.4) / 0.6) * moveW;
      }
      // fade to a relaxed stance when idle (tiny stagger so it does not look robotic)
      z = lerp(z, leg.sx * 0.025, idle); y *= moveW;
      const x = leg.sx * lane;
      const go = groundOff(x, z);
      const stance = u < sf;
      // footstep: the moment a foot is set down
      if (grounded && stance && !leg.wasStance && vs > 0.3 && aw < 0.5) this.steps.push({ x: pos.x + x * cf + z * sfc, z: pos.z - x * sfc + z * cf, y: pos.y + go, side: i, run: r > 0.5 });
      leg.wasStance = stance;
      return { x, y: y + go, z, pitch, go };
    });
    // airborne pose: lead knee up on the way up, legs reach for the ground on the way down
    const up = clamp((st.vy || 0) / 6, -1, 1);
    if (aw < 0.05) this.lead = feet[0].z > feet[1].z ? 0 : 1;
    // pelvis height follows the legs: walking vaults over the planted leg (highest mid-stance,
    // lowest when both feet are down), running sits lower and floats up in the flight phase;
    // a downhill foot pulls the pelvis down so it can still reach the ground
    let walkH = 9, nSt = 0;
    for (let i = 0; i < 2; i++) {
      if (L[i].u < sf) { nSt++; walkH = Math.min(walkH, Math.sqrt(Math.max(0, (0.975 * LMAX) ** 2 - feet[i].z * feet[i].z)) + ANKLE_H + feet[i].go); }
    }
    const idleH = 0.985 * LMAX + ANKLE_H + Math.min(feet[0].go, feet[1].go);
    if (!nSt) walkH = idleH;
    walkH = Math.max(walkH, idleH - 0.06);
    let runH = 0.585 + ANKLE_H + Math.min(feet[0].go, feet[1].go, 0);
    if (!nSt) { const fl = ((ph % 0.5) - sf) / Math.max(0.05, 0.5 - sf); runH += 0.045 * Math.sin(Math.PI * clamp(fl, 0, 1)); }
    const jointH = lerp(lerp(walkH, runH, r), idleH, idle);
    this.pelvisH = this.pelvisH === undefined ? jointH : this.pelvisH + (jointH - this.pelvisH) * damp(22, dt);
    let hipsY = this.pelvisH + 0.02 - 0.05 * wd + this.dip - crouch;
    hipsY = lerp(hipsY, HIP_Y - 0.03, aw);
    for (let i = 0; i < 2; i++) {
      const f = feet[i], leadLeg = i === this.lead;
      const ax = L[i].sx * HIP_W, ay = up > 0 ? (leadLeg ? 0.28 : 0.12) : lerp(0.05, 0.16, Math.max(0, up + 1) * 0.5), az = up > 0 ? (leadLeg ? 0.14 : -0.16) : (leadLeg ? 0.08 : -0.06);
      f.x = lerp(f.x, ax, aw); f.y = lerp(f.y, ay, aw); f.z = lerp(f.z, az, aw); f.pitch = lerp(f.pitch, leadLeg ? -0.2 : 0.35, aw);
    }
    this.hips.position.set(0, hipsY, 0);
    this.hips.rotation.set(0, 0, 0);
    // ---- two-bone IK per leg ----
    for (let i = 0; i < 2; i++) {
      const leg = L[i], f = feet[i];
      const hx = leg.sx * HIP_W, hy = hipsY - 0.02;
      const dx = f.x - hx, dy = f.y + ANKLE_H - hy, dz = f.z;
      const down = Math.hypot(dx, dy);
      const D = clamp(Math.hypot(dx, dy, dz), 0.12, LEG1 + LEG2 - 0.002);
      const knee = Math.PI - Math.acos(clamp((LEG1 * LEG1 + LEG2 * LEG2 - D * D) / (2 * LEG1 * LEG2), -1, 1));
      const alpha = Math.acos(clamp((LEG1 * LEG1 + D * D - LEG2 * LEG2) / (2 * LEG1 * D), -1, 1));
      const beta = Math.atan2(-dz, down);
      const th = beta - alpha;
      leg.hip.rotation.set(th, 0, Math.atan2(dx, down));
      leg.knee.rotation.set(knee, 0, 0);
      // keep the sole level with the ground (plus toe-off / heel-strike roll)
      leg.ankle.rotation.set(-(th + knee) + f.pitch, 0, -Math.atan2(dx, down));
    }

    // ---- upper body ----
    const acc = clamp(((st.speed || 0) - this.prevSpeed) / dt, -30, 30); this.prevSpeed = st.speed || 0;
    this.leanF += (clamp(acc * 0.012, -0.16, 0.14) + moveW * lerp(0.05, 0.17, r) + 0.12 * wd - this.leanF) * damp(6, dt);
    this.leanS += (clamp(-turn * v * 0.018, -0.24, 0.24) * (1 - aw) - this.leanS) * damp(8, dt);
    let lean = this.leanF;
    // arms swing opposite to the legs: an arm goes back while the leg on its side goes forward
    const swingK = (lerp(0.42, 0.95, r) * moveW) * (1 - aw) * (1 - 0.5 * wd);
    for (let i = 0; i < 2; i++) {
      const a = A[i], f = feet[i];
      const zN = stride > 0.01 ? clamp(f.z / (stride / 2 + 0.02), -1.2, 1.2) : 0;
      a.sh.rotation.x = zN * swingK + lerp(0.05, -0.15, r) * moveW - 0.35 * wd;
      a.sh.rotation.z = a.sx * (0.1 + 0.08 * r + 0.55 * wd) ;
      a.elbow.rotation.x = -0.2 - lerp(0.12, 1.25, r) * moveW - 0.3 * wd;
    }
    this.chest.rotation.y = -(feet[1].z - feet[0].z) * 0.35 * (1 - aw);
    // air: arms up and out for balance
    if (aw > 0.01) {
      for (const a of A) {
        const ax = up > 0 ? -2.1 : -1.4, az = a.sx * (up > 0 ? 0.5 : 0.9);
        a.sh.rotation.x = lerp(a.sh.rotation.x, ax, aw); a.sh.rotation.z = lerp(a.sh.rotation.z, az, aw); a.elbow.rotation.x = lerp(a.elbow.rotation.x, -0.35, aw);
      }
    }
    if (st.carrying) { for (const a of A) { a.sh.rotation.x = -2.9; a.sh.rotation.z = a.sx * 0.25; a.elbow.rotation.x = -0.35; } }
    if (this.reach > 0) { this.reach -= dt; const k = Math.sin(Math.min(1, this.reach / 0.4) * Math.PI); A[1].sh.rotation.x = -1.4 * k - 0.1; A[1].elbow.rotation.x = -0.2; lean += 0.25 * k; }
    if (st.digging) {
      const d = Math.sin(t * 14);
      lean = 0.75;
      A[0].sh.rotation.x = -0.9 + d * 0.6; A[1].sh.rotation.x = -0.9 - d * 0.6;
    }
    if (this.celebrate > 0) {
      this.celebrate -= dt;
      A[0].sh.rotation.x = -3.0; A[0].sh.rotation.z = -0.3; A[1].sh.rotation.x = -2.6 + Math.sin(t * 12) * 0.3; A[1].sh.rotation.z = 0.4;
    }
    if (this.hurtT > 0) { this.hurtT -= dt; lean -= 0.5 * Math.sin(this.hurtT * 10) * this.hurtT; }
    // breathing when idle
    const breath = Math.sin(t * 2.1) * 0.012 * idle;
    this.chest.rotation.x = lean * 0.9 + breath;
    this.chest.rotation.z = this.leanS;
    this.chest.position.y = 0.05 + breath * 0.5;
    this.head.rotation.x = -lean * 0.55 + (grounded && v < 0.3 ? Math.sin(t * 0.7) * 0.05 : 0);
    this.head.rotation.y = grounded && v < 0.3 ? Math.sin(t * 0.45) * 0.35 * idle : clamp(turn * 0.06, -0.3, 0.3);
    this.head.rotation.z = -this.leanS * 0.5;
    // bandana tails flutter with speed
    const run = Math.min(1, v / 6.4);
    this.tails.forEach((tl, i) => { tl.rotation.x = 0.4 + run * 0.9 + Math.sin(t * 14 + i) * (0.1 + run * 0.25); tl.rotation.z = (i ? 1 : -1) * 0.25; });
    // blink
    const bl = (t % 3.7) < 0.12 ? 0.15 : 1;
    for (const e of this.eyes) { e.e.scaling.y = bl; e.p.scaling.y = bl; }
    // water ripples round the legs
    const wet = depth > 0.03 && depth < 1.3 && grounded;
    this.ripple.setEnabled(wet && this.root.isEnabled());
    if (wet) {
      const pulse = (t * (0.8 + v * 0.35)) % 1;
      this.ripple.position.set(pos.x, 0.03, pos.z);
      const sc = 0.75 + pulse * 0.6 + Math.min(v, 3) * 0.1;
      this.ripple.scaling.set(sc, 0.15, sc * (1 + Math.min(v, 3) * 0.12));
      this.ripple.rotation.y = face;
      this.rippleMat.alpha = 0.55 * (1 - pulse * 0.7);
    }
    this._updatePip(dt, st);
  }

  _updatePip(dt, st) {
    const t = this.t;
    if (this.pipFly > 0) {
      this.pipFly -= dt;
      if (this.pip.parent) { this.pip.setParent(null); }
      const a = t * 3.2;
      const c = this.root.position;
      const target = new Vector3(c.x + Math.cos(a) * 1.8, c.y + 2.3 + Math.sin(a * 2) * 0.3, c.z + Math.sin(a) * 1.8);
      this.pip.position = Vector3.Lerp(this.pip.position, target, Math.min(1, dt * 6));
      this.pip.rotation.y = -a; this.pip.rotation.z = 0.4;
      const f = Math.sin(t * 28) * 1.0;
      this.pipWings[0].rotation.z = f; this.pipWings[1].rotation.z = -f;
      if (this.pipFly <= 0) { this.pip.parent = this.pipPerch; this.pip.position.set(0, 0, 0); this.pip.rotation.set(0, 0, 0); }
      return;
    }
    const flap = !st.grounded ? Math.sin(t * 30) * 0.9 : Math.max(0, Math.sin(t * 1.3) - 0.94) * 8;
    this.pipWings[0].rotation.z = flap * 0.6 + 0.1; this.pipWings[1].rotation.z = -flap * 0.6 - 0.1;
    this.pip.rotation.x = Math.sin(t * 1.7) * 0.08;
    this.pip.rotation.y = Math.sin(t * 0.6) * 0.5;
  }
}
export { lerp, Mesh };
