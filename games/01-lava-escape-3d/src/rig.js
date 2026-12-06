// Robot rig: one instance of the CC0 Quaternius robot (shared asset container), recoloured, with
// accessories, and a calm, readable animation system:
//   * the Idle clip is the base layer; the Jump clip is the air layer (its frame follows vertical
//     speed, so rising/apex/falling poses never restart or pop); one-shots (wave, dance, no, death)
//     cross-fade in and out. Layer weights always add up to 1, so the rig never snaps to its bind pose.
//   * legs are procedural: a planted-foot gait (2-bone IK) whose stride and cadence follow the real
//     ground speed, so feet do not slide; the body bobs a little in the flight phase.
//   * arms hang at the sides and counter-swing the legs; elbows bend more as speed rises.
import {
  SceneLoader, TransformNode, StandardMaterial, Color3, FresnelParameters, Vector3, Quaternion, Matrix, MeshBuilder,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import heroUrl from '../assets/models/hero.glb?url';

export const HERO_H = 1.75;

// Character palettes (see README "Palette"). body = shell, limb = joints/hands/feet, face = visor.
export const CAST = {
  zain: { name: 'Zain', body: '#3B7BFF', limb: '#FFF4E0', face: '#1B1440', acc: { scarf: '#FF4F8B', pack: '#FFC93C', packFlap: '#3B7BFF' } },
  noor: { name: 'Noor', body: '#FF6FB0', limb: '#FFF4E0', face: '#1B1440', acc: { beanie: '#8A5CFF', pom: '#FFF4E0' } },
  bilal: { name: 'Bilal', body: '#8A5CFF', limb: '#FFF4E0', face: '#1B1440', acc: { cap: '#FFC93C', brim: '#FF4F8B' } },
};

let containerP = null;
function loadContainer(scene) {
  if (!containerP) containerP = SceneLoader.LoadAssetContainerAsync('', heroUrl, scene, undefined, '.glb');
  return containerP;
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (cur, want, dt, tau) => cur + (want - cur) * (1 - Math.exp(-dt / Math.max(1e-4, tau)));
const smooth = (u) => u * u * (3 - 2 * u);

export class RobotRig {
  static async create(scene, opts) {
    const c = await loadContainer(scene);
    return new RobotRig(scene, c, opts);
  }

  constructor(scene, container, { id = 'hero', cast = CAST.zain, shadowGen = null } = {}) {
    this.scene = scene;
    this.cast = cast;
    this.root = new TransformNode(id + 'Root', scene);
    this.squash = new TransformNode(id + 'Squash', scene); this.squash.parent = this.root;
    this.tilt = new TransformNode(id + 'Tilt', scene); this.tilt.parent = this.squash;
    const inst = container.instantiateModelsToScene((n) => `${id}:${n}`, false, { doNotInstantiate: true });
    const model = inst.rootNodes[0];
    model.parent = this.tilt;
    this.model = model;
    const strip = (n) => n.slice(id.length + 1);
    this.nodes = {};
    for (const t of model.getDescendants(false)) if (t.getClassName() === 'TransformNode' && !this.nodes[strip(t.name)]) this.nodes[strip(t.name)] = t;
    this.meshes = model.getChildMeshes(false);
    // scale to hero height, feet on the ground
    model.computeWorldMatrix(true);
    let min = Infinity, max = -Infinity;
    for (const m of this.meshes) {
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      min = Math.min(min, bb.minimumWorld.y); max = Math.max(max, bb.maximumWorld.y);
    }
    const k = HERO_H / Math.max(0.01, max - min);
    model.scaling.scaleInPlace(k);
    model.position.y = -min * k;
    this.baseY = model.position.y;
    // recolour
    const mk = (name, hex, spec, rim = 1) => {
      const m = new StandardMaterial(`${id}${name}`, scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(spec, spec, spec); m.specularPower = 48;
      m.emissiveFresnelParameters = new FresnelParameters({ leftColor: new Color3(1, 0.6, 0.3).scale(rim), rightColor: Color3.Black(), power: 2.6, bias: 0.05 });
      return m;
    };
    this.mats = { Main: mk('Main', cast.body, 0.4), Grey: mk('Grey', cast.limb, 0.25), Black: mk('Black', cast.face, 0.7, 0.4) };
    this.mats.Black.emissiveColor = new Color3(0.05, 0.04, 0.12);
    for (const m of this.meshes) {
      const nm = m.material ? m.material.name.replace(/^.*:/, '') : '';
      if (this.mats[nm]) m.material = this.mats[nm];
      m.isPickable = false;
      if (shadowGen) shadowGen.addShadowCaster(m, false);
      if (m.morphTargetManager) this.morph = m.morphTargetManager;
    }
    this.shadowGen = shadowGen;
    this.groups = {};
    for (const g of inst.animationGroups) { g.stop(); this.groups[strip(g.name)] = g; }
    this._measure();
    this._accessories(id, cast.acc || {});
    // layers: base (Idle) + air (Jump) always running so every animated property is rewritten each frame
    this.oneShot = null; this.oneT = 0;
    this.w = { base: 1, air: 0, one: 0, legs: 0 };
    for (const n of ['Idle', 'Jump']) { const g = this.groups[n]; g.start(true, 1); g.setWeightForAllAnimatables(n === 'Idle' ? 1 : 0); }
    this.groups.Jump.speedRatio = 0.001;
    this.phase = 0; this.sHs = 0; this.mv = 0; this.lean = 0; this.bank = 0; this.yawRate = 0; this._prevFacing = null;
    this.sq = { s: 1, v: 0 }; this.stretch = 0;
    this.trace = null;
  }

  // limb lengths + hip/shoulder layout from the bind pose (world units, model facing +z at the origin)
  _measure() {
    const N = this.nodes;
    this.root.position.set(0, 0, 0); this.root.rotation.set(0, 0, 0);
    const P = (n) => { this._upd(N[n]); return N[n].getAbsolutePosition().clone(); };
    this.leg = {};
    for (const s of ['L', 'R']) {
      const hip = P(`UpperLeg.${s}`), knee = P(`LowerLeg.${s}`), ank = P(`LowerLeg.${s}_end`), foot = P(`Foot.${s}`);
      this.leg[s] = { l1: Vector3.Distance(hip, knee), l2: Vector3.Distance(knee, ank), lat: hip.x, ankH: ank.y, footOff: foot.subtract(ank) };
      const sh = P(`UpperArm.${s}`), el = P(`LowerArm.${s}`), hand = P(`Palm2.${s}`);
      this.leg[s].a1 = Vector3.Distance(sh, el); this.leg[s].a2 = Vector3.Distance(el, hand);
    }
    this.hipH = P('UpperLeg.L').y;
  }

  _upd(n) { const chain = []; for (let x = n; x; x = x.parent) chain.unshift(x); for (const c of chain) c.computeWorldMatrix(true); }

  // rotate `node` (in its parent's space) so that the world point `child` moves onto `target`
  _aim(node, childNode, target) {
    this._upd(childNode);
    const o = node.getAbsolutePosition();
    const cur = childNode.getAbsolutePosition().subtract(o);
    const want = target.subtract(o);
    if (cur.lengthSquared() < 1e-8 || want.lengthSquared() < 1e-8) return;
    const inv = this._m1 || (this._m1 = new Matrix());
    node.parent.getWorldMatrix().invertToRef(inv);
    const a = Vector3.TransformNormal(cur, inv).normalize(), b = Vector3.TransformNormal(want, inv).normalize();
    const d = clamp(Vector3.Dot(a, b), -1, 1);
    if (d > 0.999999) return;
    const axis = Vector3.Cross(a, b);
    if (axis.lengthSquared() < 1e-12) return;
    const q = Quaternion.RotationAxis(axis.normalize(), Math.acos(d));
    node.rotationQuaternion = q.multiply(node.rotationQuaternion || Quaternion.Identity());
    this._upd(childNode);
  }

  // rotate `node` by `ang` radians about a world-space axis (works through the mirrored glTF root)
  _rotW(node, axisW, ang) {
    const ax = axisW.clone().normalize();
    let v = Vector3.Cross(ax, new Vector3(0, 1, 0));
    if (v.lengthSquared() < 1e-6) v = Vector3.Cross(ax, new Vector3(1, 0, 0));
    v.normalize();
    const w = v.scale(Math.cos(ang)).addInPlace(Vector3.Cross(ax, v).scale(Math.sin(ang)));
    const inv = this._m1 || (this._m1 = new Matrix());
    node.parent.computeWorldMatrix(true);
    node.parent.getWorldMatrix().invertToRef(inv);
    const a = Vector3.TransformNormal(v, inv).normalize(), b = Vector3.TransformNormal(w, inv).normalize();
    const d = clamp(Vector3.Dot(a, b), -1, 1);
    const axis = Vector3.Cross(a, b);
    if (axis.lengthSquared() < 1e-12) return;
    node.rotationQuaternion = Quaternion.RotationAxis(axis.normalize(), Math.acos(d)).multiply(node.rotationQuaternion || Quaternion.Identity());
  }

  _accessories(id, acc) {
    const s = this.scene, N = this.nodes;
    const mat = (hex, spec = 0.2) => { const m = new StandardMaterial(id + hex, s); m.diffuseColor = Color3.FromHexString(hex); m.specularColor = new Color3(spec, spec, spec); m.emissiveFresnelParameters = new FresnelParameters({ leftColor: new Color3(1, 0.6, 0.3), rightColor: Color3.Black(), power: 2.6, bias: 0.05 }); return m; };
    const attach = (mesh, nodeName) => {
      mesh.isPickable = false;
      if (this.shadowGen) this.shadowGen.addShadowCaster(mesh, false);
      this._upd(N[nodeName]);
      mesh.computeWorldMatrix(true);
      mesh.setParent(N[nodeName]);
      this.meshes.push(mesh);
      return mesh;
    };
    const head = () => { this._upd(N['Head_end']); return N['Head_end'].getAbsolutePosition().clone(); };
    this.acc = {};
    if (acc.scarf) {
      const m = mat(acc.scarf);
      const ring = MeshBuilder.CreateTorus(id + 'scarf', { diameter: 0.46, thickness: 0.085, tessellation: 20 }, s);
      ring.scaling.set(1, 1, 0.92); ring.position.set(0, 1.0, 0.0); ring.material = m;
      attach(ring, 'Neck');
      // two short tails that flutter behind (pivot at the knot)
      const piv = new TransformNode(id + 'scarfPiv', s); piv.position.set(0.1, 1.02, -0.2);
      const tail = MeshBuilder.CreateBox(id + 'scarfTail', { width: 0.13, height: 0.34, depth: 0.05 }, s);
      tail.material = m; tail.position.set(0, -0.15, 0); tail.parent = piv;
      const tail2 = MeshBuilder.CreateBox(id + 'scarfTail2', { width: 0.11, height: 0.26, depth: 0.05 }, s);
      tail2.material = m; tail2.position.set(-0.1, -0.11, 0.01); tail2.rotation.z = 0.35; tail2.parent = piv;
      piv.computeWorldMatrix(true);
      piv.setParent(N['Neck']);
      for (const t of [tail, tail2]) { t.isPickable = false; if (this.shadowGen) this.shadowGen.addShadowCaster(t, false); this.meshes.push(t); }
      this.acc.scarfPiv = piv; this.acc.scarfRest = piv.rotationQuaternion ? piv.rotationQuaternion.clone() : Quaternion.FromEulerVector(piv.rotation);
    }
    if (acc.pack) {
      const body = MeshBuilder.CreateBox(id + 'pack', { width: 0.42, height: 0.44, depth: 0.2 }, s);
      body.position.set(0, 0.74, -0.3); body.material = mat(acc.pack);
      attach(body, 'Torso');
      const flap = MeshBuilder.CreateBox(id + 'packFlap', { width: 0.44, height: 0.17, depth: 0.23 }, s);
      flap.position.set(0, 0.9, -0.3); flap.material = mat(acc.packFlap || acc.pack);
      attach(flap, 'Torso');
      const pocket = MeshBuilder.CreateBox(id + 'packPocket', { width: 0.26, height: 0.16, depth: 0.06 }, s);
      pocket.position.set(0, 0.64, -0.42); pocket.material = flap.material;
      attach(pocket, 'Torso');
    }
    if (acc.beanie) {
      const h = head();
      const cap = MeshBuilder.CreateSphere(id + 'beanie', { diameter: 0.86, segments: 16, slice: 0.5 }, s);
      cap.scaling.set(1, 0.62, 1); cap.position.set(h.x, h.y - 0.1, h.z + 0.02); cap.material = mat(acc.beanie);
      attach(cap, 'Head');
      const pom = MeshBuilder.CreateSphere(id + 'pom', { diameter: 0.2, segments: 10 }, s);
      pom.position.set(h.x, h.y + 0.17, h.z + 0.02); pom.material = mat(acc.pom);
      attach(pom, 'Head');
    }
    if (acc.cap) {
      const h = head();
      const cap = MeshBuilder.CreateSphere(id + 'cap', { diameter: 0.82, segments: 16, slice: 0.5 }, s);
      cap.scaling.set(1, 0.5, 1); cap.position.set(h.x, h.y - 0.08, h.z); cap.material = mat(acc.cap);
      attach(cap, 'Head');
      const brim = MeshBuilder.CreateCylinder(id + 'brim', { diameter: 0.5, height: 0.04, tessellation: 20 }, s);
      brim.scaling.set(1, 1, 0.75); brim.position.set(h.x, h.y - 0.08, h.z + 0.38); brim.material = mat(acc.brim);
      attach(brim, 'Head');
    }
  }

  setFace(name) {
    if (!this.morph) return;
    for (let i = 0; i < this.morph.numTargets; i++) { const t = this.morph.getTarget(i); t.influence = name && t.name === name ? 1 : 0; }
  }

  // one-shot clips: Wave, Dance, No, Death, Yes, ThumbsUp. loop: keep looping; hold: freeze on the last frame
  play(name, { loop = false, speed = 1, hold = false } = {}) {
    if (this.oneShot && this.oneShot.name === name) return;
    this.stopOne(true);
    const g = this.groups[name]; if (!g) return;
    g.start(true, speed, g.from, g.to);
    g.setWeightForAllAnimatables(0);
    this.oneShot = { name, g, loop, hold, speed, dur: (g.to - g.from) / 60 / speed, t: 0 };
  }

  stopOne(now = false) {
    if (!this.oneShot) return;
    if (now) { this.oneShot.g.stop(); this.oneShot = null; this.w.one = 0; } else this.oneShot.ending = true;
  }

  jumpStart(vy = 11) {
    // when the air layer is not showing yet, jump straight to the take-off pose (no pop: weight is ~0)
    if (this.w.air < 0.2) { const g = this.groups.Jump; g.goToFrame(g.from + (g.to - g.from) * this._airFrac(vy)); }
    this.sq.s = 1.1; this.sq.v = 0;
  }

  land(speed) { const k = clamp(speed / 18, 0, 1); this.sq.s = 1 - 0.07 - 0.09 * k; this.sq.v = 0; }

  _airFrac(vy) { return 0.37 + clamp((9 - vy) / 24, 0, 1) * 0.22; }

  // st: { x, y, z, vx, vy, vz, facing, grounded, airTime, dead }
  update(dt, st) {
    if (dt <= 0) return;
    const r = this.root;
    r.position.set(st.x, st.y, st.z);
    r.rotation.y = st.facing;
    const hs = Math.hypot(st.vx, st.vz);
    this.sHs = ease(this.sHs, hs, dt, 0.06);
    const airborne = !st.grounded && (st.airTime > 0.08 || st.vy > 3 || st.vy < -4);

    // ---- one-shot bookkeeping
    const one = this.oneShot;
    if (one) {
      one.t += dt;
      const g = one.g, a = g.animatables[0];
      if (one.hold && a && a.masterFrame >= g.to - 1.5) g.speedRatio = 0.0001;
      if (!one.loop && !one.hold && one.t > one.dur - 0.25) one.ending = true;
    }
    // ---- layer weights (always sum to 1)
    const wantOne = one && !one.ending ? 1 : 0;
    this.w.one = ease(this.w.one, wantOne, dt, wantOne ? 0.09 : 0.14);
    if (one && one.ending && this.w.one < 0.02) { one.g.stop(); this.oneShot = null; this.w.one = 0; }
    const wantAir = airborne && !st.dead && !this.oneShot ? 1 : 0;
    this.w.air = ease(this.w.air, wantAir, dt, wantAir ? 0.07 : 0.1);
    this.w.air = Math.min(this.w.air, 1 - this.w.one);
    this.w.base = Math.max(0, 1 - this.w.air - this.w.one);
    this.groups.Idle.setWeightForAllAnimatables(this.w.base);
    this.groups.Jump.setWeightForAllAnimatables(this.w.air);
    if (this.oneShot) this.oneShot.g.setWeightForAllAnimatables(this.w.one);
    // air pose follows vertical speed (chased, never restarted)
    const J = this.groups.Jump, ja = J.animatables[0];
    if (ja) {
      const tf = J.from + (J.to - J.from) * this._airFrac(st.vy);
      const diff = tf - ja.masterFrame;
      J.speedRatio = Math.abs(diff) < 0.2 ? 0.0001 : clamp(diff / (60 * 0.1), -2.5, 2.5);
    }

    // ---- body: squash spring, lean, bank, bob
    const sq = this.sq;
    sq.v += ((1 - sq.s) * 230 - sq.v * 24) * dt;
    sq.s += sq.v * dt;
    this.stretch = ease(this.stretch, airborne ? clamp(Math.abs(st.vy) * 0.004, 0, 0.05) : 0, dt, 0.08);
    const sy = sq.s * (1 + this.stretch), sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    this.squash.scaling.set(sxz, sy, sxz);
    if (this._prevFacing === null) this._prevFacing = st.facing;
    let dF = st.facing - this._prevFacing;
    while (dF > Math.PI) dF -= Math.PI * 2; while (dF < -Math.PI) dF += Math.PI * 2;
    this._prevFacing = st.facing;
    this.yawRate = ease(this.yawRate, dF / dt, dt, 0.12);
    const grounded = !airborne;
    this.lean = ease(this.lean, grounded ? Math.min(0.14, this.sHs * 0.018) : 0.05, dt, 0.15);
    this.bank = ease(this.bank, grounded ? clamp(-this.yawRate * 0.03 * Math.min(1, this.sHs / 4), -0.14, 0.14) : 0, dt, 0.12);
    this.tilt.rotation.x = this.lean; this.tilt.rotation.z = this.bank;

    // ---- gait (procedural legs + arms)
    const moving = grounded && !st.dead && !this.oneShot;
    this.mv = ease(this.mv, moving ? clamp(this.sHs / 1.2, 0, 1) : 0, dt, moving ? 0.08 : 0.12);
    const s6 = clamp(this.sHs / 6.5, 0, 1);
    const stepRate = 2.4 + 0.2 * this.sHs; // steps per second (3.7 at run speed)
    const T = 2 / stepRate;
    const Smax = 0.5;
    const S = Math.min(Smax, this.sHs * 0.6 * T); // ground contact length per step
    const c = this.sHs > 0.05 ? clamp(S / (this.sHs * T), 0.1, 0.6) : 0.6; // contact fraction of the cycle
    this.phase = (this.phase + dt / T) % 1;
    const lift = (0.06 + 0.12 * s6) * this.mv;
    const crouch = (0.07 * clamp(this.sHs / 4, 0, 1)) * this.mv;
    const bobA = 0.045 * s6 * this.mv;
    const ph = this.phase;
    const bob = bobA * 0.5 * (1 - Math.cos(4 * Math.PI * (ph - c / 2)));
    this.model.position.y = this.baseY - crouch + bob;
    const wLeg = this.w.base * this.mv;
    const wArm = this.w.base;
    // directions: gait along velocity (falls back to facing)
    const fy = st.facing;
    let gx = Math.sin(fy), gz = Math.cos(fy);
    if (hs > 0.4) { gx = st.vx / hs; gz = st.vz / hs; }
    const fwd = new Vector3(gx, 0, gz), right = new Vector3(gz, 0, -gx);
    const faceF = new Vector3(Math.sin(fy), 0, Math.cos(fy)), faceR = new Vector3(Math.cos(fy), 0, -Math.sin(fy));
    const N = this.nodes;
    const tr = this.trace ? {} : null;
    for (const s of ['L', 'R']) {
      const L = this.leg[s];
      const p = (ph + (s === 'R' ? 0.5 : 0)) % 1;
      let off, h;
      if (p < c) { off = S / 2 - S * (p / c); h = 0; } else { const u = (p - c) / (1 - c); off = -S / 2 + S * smooth(u); h = lift * Math.sin(Math.PI * u); }
      L.off = off;
      if (wLeg > 0.001) {
        const side = L.lat * (1 - 0.18 * s6);
        const foot = new Vector3(st.x, st.y + L.ankH + h, st.z).addInPlace(fwd.scale(off + 0.05 * this.mv)).addInPlace(right.scale(side));
        const hip = N[`UpperLeg.${s}`], knee = N[`LowerLeg.${s}`], ank = N[`LowerLeg.${s}_end`], fb = N[`Foot.${s}`];
        this._upd(ank);
        const tgt = Vector3.Lerp(ank.getAbsolutePosition(), foot, wLeg);
        // 2-bone IK, knee bends forward
        const H = hip.getAbsolutePosition().clone();
        let d = tgt.subtract(H); let dl = d.length();
        const l1 = L.l1 * sy, l2 = L.l2 * sy;
        dl = clamp(dl, Math.abs(l1 - l2) + 1e-3, l1 + l2 - 1e-3);
        const u = d.normalize();
        const a = (l1 * l1 - l2 * l2 + dl * dl) / (2 * dl), hh = Math.sqrt(Math.max(0, l1 * l1 - a * a));
        let pole = faceF.subtract(u.scale(Vector3.Dot(faceF, u)));
        if (pole.lengthSquared() < 1e-6) pole = faceF.clone();
        pole.normalize();
        const kneeP = H.add(u.scale(a)).addInPlace(pole.scale(hh));
        const ankP = H.add(u.scale(dl));
        this._aim(hip, knee, kneeP);
        this._aim(knee, ank, ankP);
        fb.setAbsolutePosition(ankP.add(L.footOff));
        if (tr) tr[s] = { foot: [ankP.x, ankP.y, ankP.z].map((v) => +v.toFixed(4)), contact: p < c && this.mv > 0.9 };
      }
      // arms: hang at the sides, counter-swing the opposite leg, elbows bend with speed
      if (wArm > 0.001) {
        const sh = N[`UpperArm.${s}`], el = N[`LowerArm.${s}`], hand = N[`Palm2.${s}`];
        this._upd(hand);
        const S0 = sh.getAbsolutePosition().clone();
        const sideSign = s === 'L' ? -1 : 1;
        const swing = -0.7 * clamp(off / (Smax / 2), -1, 1) * this.mv * Math.min(1, this.sHs / 4);
        const down = new Vector3(0, -1, 0).addInPlace(faceR.scale(sideSign * 0.2)).normalize();
        const dir1 = down.scale(Math.cos(swing)).addInPlace(faceF.scale(Math.sin(swing)));
        const bend = 0.3 + 0.4 * clamp(this.sHs / 5, 0, 1) * this.mv;
        const dir2 = down.scale(Math.cos(swing + bend)).addInPlace(faceF.scale(Math.sin(swing + bend)));
        const elP = S0.add(dir1.scale(L.a1));
        const hP = elP.add(dir2.scale(L.a2));
        this._upd(el);
        this._aim(sh, el, Vector3.Lerp(el.getAbsolutePosition(), elP, wArm));
        this._upd(hand);
        this._aim(el, hand, Vector3.Lerp(hand.getAbsolutePosition(), hP, wArm));
      }
    }
    // scarf tails stream back with speed
    if (this.acc.scarfPiv) {
      const flow = clamp(this.sHs / 7, 0, 1) * 0.9 + (airborne ? 0.3 : 0) + Math.sin(this.phase * Math.PI * 4) * 0.05 * this.mv;
      this.acc.scarfPiv.rotationQuaternion = this.acc.scarfRest.clone();
      this._rotW(this.acc.scarfPiv, faceR, -flow);
    }
    if (tr) { tr.w = { ...this.w, mv: +this.mv.toFixed(2) }; tr.hs = +hs.toFixed(2); this.trace.push(tr); }
  }

  setEnabled(v) { this.root.setEnabled(v); }

  dispose() { this.root.dispose(false, true); for (const g of Object.values(this.groups)) g.dispose(); }
}
