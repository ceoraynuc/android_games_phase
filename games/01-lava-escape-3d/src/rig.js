// Character rig (v4): skinned, semi-realistic explorers built from the CC0 Quaternius Universal Base
// Characters + Universal Animation Library (see assets/hero/ and CREDITS.md), with code-made gear.
//
// Animation layers (weights always add up to exactly 1, so the body never blends towards its bind pose):
//   one-shot  (cheer, call, death, sit…)                         weight `ow`
//   air       (JumpStart take-off → JumpAir loop)                weight `wa`
//   landing   (JumpLand impact or Roll on a hard, fast landing)  weight `wl`
//   locomotion Idle / Walk / Jog / Sprint, blended by ground speed and **phase-locked**: one gait
//             phase drives every locomotion clip, and its rate comes from the real speed divided by
//             each clip's stride, so the planted foot moves with the ground (no foot sliding).
import { SceneLoader, TransformNode, MeshBuilder, PBRMaterial, Color3, Vector3, Quaternion, Matrix, Mesh, VertexData } from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import zainUrl from '../assets/models/zain.glb?url';
import noorUrl from '../assets/models/noor.glb?url';
import bilalUrl from '../assets/models/bilal.glb?url';

export const HERO_H = 1.72;
const SCALE = 0.95; // 1.81 m model -> 1.72 m
const URLS = { zain: zainUrl, noor: noorUrl, bilal: bilalUrl };

// UI colours for the speakers (story subtitles)
export const CAST = {
  zain: { name: 'Zain', color: '#2B676C', accent: '#E8D35C' },
  noor: { name: 'Noor', color: '#D8CFC2', accent: '#A4452C' },
  bilal: { name: 'Bilal', color: '#B8863B', accent: '#4B4E3A' },
};

// natural ground speed (m/s) of each in-place locomotion clip at playback rate 1 (measured from
// the planted foot, scripts/anim-clip.mjs), and the clip phase where the left foot plants
const GAIT = { Walk: { v: 1.3 }, Jog: { v: 3.7 }, Sprint: { v: 6.0 } };

const containers = {};
function load(who, scene) {
  if (!containers[who]) containers[who] = SceneLoader.LoadAssetContainerAsync('', URLS[who], scene, undefined, '.glb');
  return containers[who];
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (cur, want, dt, tau) => cur + (want - cur) * (1 - Math.exp(-dt / Math.max(1e-4, tau)));
const lerp = (a, b, t) => a + (b - a) * t;

// shared gear materials (one set for all three characters)
let GEAR = null;
function gearMats(scene) {
  if (GEAR) return GEAR;
  const pbr = (name, hex, rough, metal = 0) => {
    const m = new PBRMaterial(name, scene);
    m.albedoColor = Color3.FromHexString(hex); m.roughness = rough; m.metallic = metal;
    m.environmentIntensity = 0.6;
    return m;
  };
  GEAR = {
    canvas: pbr('gearCanvas', '#5C5141', 0.95),
    canvasDark: pbr('gearCanvasDark', '#3E362C', 0.95),
    leather: pbr('gearLeather', '#5A3A22', 0.6),
    brass: pbr('gearBrass', '#B98A45', 0.35, 0.85),
    glass: pbr('gearGlass', '#2C3A3C', 0.08, 0.2),
    roll: pbr('gearRoll', '#6B3322', 0.9),
    scarf: { zain: pbr('scarfZain', '#B8932C', 0.95), noor: pbr('scarfNoor', '#A4452C', 0.92), bilal: pbr('scarfBilal', '#5F6B4C', 0.92) },
    vc: (() => { const m = new PBRMaterial('gearVC', scene); m.albedoColor = Color3.White(); m.useVertexColors = true; m.roughness = 0.82; m.metallic = 0.15; m.environmentIntensity = 0.6; return m; })(),
    flame: (() => { const m = new PBRMaterial('lanternFlame', scene); m.albedoColor = Color3.Black(); m.emissiveColor = Color3.FromHexString('#FFB347'); m.emissiveIntensity = 1.6; m.disableLighting = true; return m; })(),
  };
  for (const k of Object.keys(GEAR)) { const v = GEAR[k]; if (v && v.freeze) v.freeze(); }
  return GEAR;
}

// rounded box (a superellipsoid: a sphere pushed towards a box) for bags and packs
function softBox(name, scene, w, h, d, r) {
  const s = MeshBuilder.CreateSphere(name, { segments: 8, diameter: 2 }, scene);
  const pos = s.getVerticesData('position');
  const e = clamp(r / Math.min(w, h, d) * 2.2, 0.15, 0.9); // rounding exponent
  const f = (v) => Math.sign(v) * Math.pow(Math.abs(v), e);
  for (let i = 0; i < pos.length; i += 3) { pos[i] = f(pos[i]) * w / 2; pos[i + 1] = f(pos[i + 1]) * h / 2; pos[i + 2] = f(pos[i + 2]) * d / 2; }
  s.setVerticesData('position', pos);
  const nrm = []; VertexData.ComputeNormals(pos, s.getIndices(), nrm); s.setVerticesData('normal', nrm);
  return s;
}

export class HeroRig {
  static async create(scene, { id = 'hero', who = 'zain', shadowGen = null } = {}) {
    const c = await load(who, scene);
    const anims = who === 'zain' ? c : await load('zain', scene);
    return new HeroRig(scene, c, anims, { id, who, shadowGen });
  }

  constructor(scene, container, animContainer, { id, who, shadowGen }) {
    this.scene = scene; this.who = who; this.id = id;
    this.root = new TransformNode(id + 'Root', scene);
    this.tilt = new TransformNode(id + 'Tilt', scene); this.tilt.parent = this.root;
    const inst = container.instantiateModelsToScene((n) => `${id}:${n}`, false, { doNotInstantiate: true });
    const model = inst.rootNodes[0];
    model.parent = this.tilt;
    model.scaling.scaleInPlace(SCALE);
    this.model = model;
    const strip = (n) => n.slice(id.length + 1);
    this.nodes = {};
    for (const t of model.getDescendants(false)) { const k = strip(t.name); if (!this.nodes[k]) this.nodes[k] = t; }
    this.meshes = model.getChildMeshes(false);
    for (const m of this.meshes) {
      m.isPickable = false; m.alwaysSelectAsActiveMesh = true; // skinned: skip bounds checks
      if (m.material) { m.material.environmentIntensity = 0.55; m.material.maxSimultaneousLights = 4; }
    }
    this.gear = this._gear(who);
    // clips: Zain's file carries them; friends re-target them by bone name
    const byName = {};
    for (const t of model.getDescendants(false)) byName[strip(t.name)] = t;
    this.groups = {};
    for (const src of animContainer.animationGroups) {
      const g = src.clone(`${id}:${src.name}`, (old) => byName[old.name] || byName[strip(old.name)] || old);
      g.stop();
      this.groups[src.name] = g;
    }
    // every group runs all the time at weight 0; their frames are driven by update()
    for (const g of Object.values(this.groups)) { g.start(true, 1); g.pause(); g.setWeightForAllAnimatables(0); }
    if (shadowGen) {
      for (const m of this.meshes) shadowGen.addShadowCaster(m, false);
      for (const m of this.gear) shadowGen.addShadowCaster(m, false);
    }
    // state
    this.phase = 0; this.wa = 0; this.wl = 0; this.ow = 0; this.loco = { Idle: 1, Walk: 0, Jog: 0, Sprint: 0 };
    this.landClip = null; this.landT = 0; this.airClipT = 0; this.takeoff = false;
    this.oneShot = null; this.oneT = 0;
    this.lean = 0; this.bank = 0; this.prevFacing = 0; this.prevSpeed = 0; this.dip = 0; this.dipV = 0;
    this.sq = { s: 1, v: 0 }; // kept for API compatibility (no cartoon squash on a human)
    this.scarfSway = { a: 0, v: 0 };
    this.t = 0;
  }

  // ---- code-made gear: scarf, backpack + bedroll + lantern, goggles (attached to bones) ----
  _gear(who) {
    const s = this.scene, M = gearMats(s), id = this.id;
    const meshes = [];
    // place in glTF model space (metres, +Z front, T-pose) then re-parent to the bone (keeps the world transform)
    const glroot = this.model; // __root__
    const attach = (mesh, bone, pos, rot = [0, 0, 0], scale = 1) => {
      mesh.parent = glroot;
      // glTF space under __root__ (which flips Z for Babylon): our numbers use glTF axes
      mesh.position.set(pos[0], pos[1], pos[2]);
      mesh.rotation.set(rot[0], rot[1], rot[2]);
      mesh.scaling.setAll(scale);
      mesh.computeWorldMatrix(true);
      const b = this.nodes[bone];
      b.computeWorldMatrix(true);
      mesh.setParent(b);
      mesh.isPickable = false;
      meshes.push(mesh);
      return mesh;
    };
    this.model.computeWorldMatrix(true);
    for (const n of Object.values(this.nodes)) n.computeWorldMatrix && n.computeWorldMatrix(true);
    // scarf: a thick wrap around the neck + a tail that hangs down the back
    const wrap = MeshBuilder.CreateTorus(id + 'scarfWrap', { diameter: 0.185, thickness: 0.05, tessellation: 18 }, s);
    wrap.scaling.set(1.02, 1.35, 0.92);
    wrap.material = M.scarf[who];
    attach(wrap, 'neck_01', [0, who === 'noor' ? 1.475 : 1.505, -0.01], [0.12, 0, 0]);
    const knot = MeshBuilder.CreateSphere(id + 'scarfKnot', { diameter: 0.06, segments: 6 }, s);
    knot.material = M.scarf[who];
    attach(knot, 'neck_01', [0.05, who === 'noor' ? 1.45 : 1.48, 0.075]);
    const tailPivot = new TransformNode(id + 'scarfTail', s);
    tailPivot.parent = glroot; tailPivot.position.set(-0.05, who === 'noor' ? 1.46 : 1.49, -0.11);
    tailPivot.computeWorldMatrix(true); tailPivot.setParent(this.nodes.spine_03);
    const tail = MeshBuilder.CreateBox(id + 'scarfTailMesh', { width: 0.11, height: 0.42, depth: 0.025 }, s);
    tail.material = M.scarf[who]; tail.parent = tailPivot; tail.position.y = -0.2; tail.isPickable = false;
    this.scarfTail = tailPivot; meshes.push(tail);
    if (who === 'zain') {
      // backpack: canvas body, darker flap, bedroll on top, brass lantern on the left strap
      const pack = softBox(id + 'pack', s, 0.27, 0.34, 0.13, 0.04);
      pack.material = M.canvas; attach(pack, 'spine_03', [0, 1.25, -0.215]);
      const flap = softBox(id + 'packFlap', s, 0.28, 0.11, 0.145, 0.03);
      flap.material = M.canvasDark; attach(flap, 'spine_03', [0, 1.37, -0.215]);
      const pocket = softBox(id + 'packPocket', s, 0.22, 0.15, 0.06, 0.02);
      pocket.material = M.canvasDark; attach(pocket, 'spine_03', [0, 1.14, -0.3]);
      const roll = MeshBuilder.CreateCylinder(id + 'bedroll', { height: 0.34, diameter: 0.1, tessellation: 12 }, s);
      roll.material = M.roll; attach(roll, 'spine_03', [0, 1.465, -0.22], [0, 0, Math.PI / 2]);
      for (const sx of [-1, 1]) {
        const strap = MeshBuilder.CreateBox(id + 'strap', { width: 0.045, height: 0.34, depth: 0.012 }, s);
        strap.material = M.leather; attach(strap, 'spine_03', [sx * 0.11, 1.33, 0.115], [-0.18, 0, 0]);
        const band = MeshBuilder.CreateTorus(id + 'rollBand', { diameter: 0.12, thickness: 0.016, tessellation: 12 }, s);
        band.material = M.leather; attach(band, 'spine_03', [sx * 0.1, 1.465, -0.22], [0, 0, Math.PI / 2]);
      }
      const lantern = new TransformNode(id + 'lantern', s);
      lantern.parent = glroot; lantern.position.set(0.2, 1.08, -0.25); lantern.computeWorldMatrix(true); lantern.setParent(this.nodes.spine_03);
      const cage = MeshBuilder.CreateCylinder(id + 'lanternCage', { height: 0.13, diameter: 0.08, tessellation: 6 }, s);
      cage.material = M.brass; cage.parent = lantern; cage.isPickable = false;
      const glow = MeshBuilder.CreateCylinder(id + 'lanternGlow', { height: 0.085, diameter: 0.06, tessellation: 6 }, s);
      glow.material = M.flame; glow.parent = lantern; glow.isPickable = false;
      const cap = MeshBuilder.CreateCylinder(id + 'lanternCap', { height: 0.03, diameterTop: 0.02, diameterBottom: 0.09, tessellation: 6 }, s);
      cap.material = M.brass; cap.parent = lantern; cap.position.y = 0.075; cap.isPickable = false;
      meshes.push(cage, glow, cap);
      // goggles on the forehead
      const band = MeshBuilder.CreateTorus(id + 'gogBand', { diameter: 0.205, thickness: 0.016, tessellation: 20 }, s);
      band.material = M.leather; attach(band, 'Head', [0, 1.775, -0.005], [0.32, 0, 0], 1);
      band.scaling.set(1, 1, 1.12);
      for (const sx of [-1, 1]) {
        const rim = MeshBuilder.CreateCylinder(id + 'gogRim', { height: 0.035, diameter: 0.062, tessellation: 14 }, s);
        rim.material = M.brass; attach(rim, 'Head', [sx * 0.04, 1.79, 0.083], [Math.PI / 2 - 0.55, 0, 0]);
        const lens = MeshBuilder.CreateCylinder(id + 'gogLens', { height: 0.037, diameter: 0.046, tessellation: 14 }, s);
        lens.material = M.glass; attach(lens, 'Head', [sx * 0.04, 1.79, 0.084], [Math.PI / 2 - 0.55, 0, 0]);
      }
    } else if (who === 'noor') {
      // camera bag on a strap
      const bag = softBox(id + 'bag', s, 0.2, 0.15, 0.09, 0.02);
      bag.material = M.leather; attach(bag, 'pelvis', [0.2, 0.98, 0.02]);
    } else {
      // rolled map tube on the back
      const tube = MeshBuilder.CreateCylinder(id + 'tube', { height: 0.6, diameter: 0.09, tessellation: 10 }, s);
      tube.material = M.canvasDark; attach(tube, 'spine_03', [0.05, 1.25, -0.19], [0, 0, 0.5]);
    }
    // merge everything attached to the same bone into one vertex-coloured mesh (few draw calls)
    const byBone = new Map();
    for (const m of meshes) {
      if (m.material === M.flame) continue;
      const b = m.parent; if (!byBone.has(b)) byBone.set(b, []); byBone.get(b).push(m);
    }
    const out = meshes.filter((m) => m.material === M.flame);
    for (const [bone, list] of byBone) {
      for (const m of list) {
        const c = (m.material.albedoColor || Color3.White()).toLinearSpace();
        const n = m.getTotalVertices(); const col = new Float32Array(n * 4);
        for (let i = 0; i < n; i++) { col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = 1; }
        m.setVerticesData('color', col);
        m.computeWorldMatrix(true);
      }
      const merged = Mesh.MergeMeshes(list, true, true);
      if (!merged) continue;
      merged.name = id + 'gear';
      merged.material = M.vc;
      merged.setParent(bone);
      merged.isPickable = false;
      out.push(merged);
    }
    return out;
  }

  setEnabled(v) { this.root.setEnabled(v); }
  setFace() { /* expressions come from the body animation */ }

  // one-shot clips: Cheer, Dance, Call, No, Death, Hit, Sit, Lay, Talk, Interact, Torch…
  play(name, { loop = false, speed = 1, hold = false, from = 0, to = 1 } = {}) {
    const alias = { Wave: 'Call', ThumbsUp: 'Cheer', Yes: 'Cheer' };
    const n = alias[name] || name;
    if (!this.groups[n]) return;
    this.oneShot = { name: n, loop, speed, hold, from, to };
    this.oneT = 0;
  }

  stopOne(now = false) {
    if (!this.oneShot) return;
    this.oneShot.ending = true;
    if (now) { this.ow = 0; this.oneShot = null; }
  }

  jumpStart() { this.takeoff = true; this.airClipT = 0; this.wl = 0; this.landClip = null; }

  land(speed = 6, hspeed = 0) {
    this.landClip = speed > 17 && hspeed > 4 ? 'Roll' : 'JumpLand';
    this.landT = 0; this.wl = 1; this.wa = 0;
    this.dipV -= Math.min(1.8, speed * 0.06);
  }

  _frame(name, u) {
    const g = this.groups[name]; if (!g) return;
    g.goToFrame(g.from + (g.to - g.from) * clamp(u, 0, 0.9999));
  }

  _w(name, w) { const g = this.groups[name]; if (g && g._lastW !== w) { g.setWeightForAllAnimatables(w); g._lastW = w; } }

  // st: {x,y,z, vx,vy,vz, facing, grounded, airTime, dead}
  update(dt, st) {
    this.t += dt;
    const hs = Math.hypot(st.vx, st.vz);
    this.root.position.set(st.x, st.y, st.z);
    this.root.rotation.y = st.facing;

    // ---- locomotion: ONE gait at a time, chosen by speed with hysteresis (no 50/50 walk+jog blends,
    // which made the legs scissor and a walk look like a run). Idle < 0.25 m/s; Walk; Jog from
    // 2.2 m/s (back to Walk below 1.8); Sprint from 5.2 m/s (back to Jog below 4.6). The chosen clip
    // fades in over ~0.15 s; idle<->walk still blends by speed (a slow walk starts from the stance).
    const was = this.gaitState || 'Walk';
    let gs = was;
    if (gs === 'Walk' && hs > 2.2) gs = 'Jog';
    if (gs === 'Jog' && hs > 5.2) gs = 'Sprint';
    if (gs === 'Sprint' && hs < 4.6) gs = 'Jog';
    if (gs === 'Jog' && hs < 1.8) gs = 'Walk';
    if (gs === 'Sprint' && hs < 1.8) gs = 'Walk';
    this.gaitState = gs;
    const W = { Idle: 0, Walk: 0, Jog: 0, Sprint: 0 };
    const move = hs < 0.25 ? 0 : clamp((hs - 0.25) / 0.6, 0, 1);
    W.Idle = 1 - move; W[gs] = move;
    for (const k of Object.keys(W)) this.loco[k] = ease(this.loco[k], W[k], dt, k === 'Idle' ? 0.12 : 0.11); // eased ~0.25 s cross-fades
    // one gait phase, advanced by the real speed over each clip's natural stride (stride-locked:
    // playback rate = speed / clip speed, so the planted foot moves exactly with the ground)
    let cps = 0, wsum = 0;
    for (const k of ['Walk', 'Jog', 'Sprint']) {
      const g = this.groups[k]; const w = this.loco[k]; if (!g || w < 1e-3) continue;
      const dur = (g.to - g.from) / 60;
      const rate = clamp(hs / GAIT[k].v, 0.4, 2.0);
      cps += w * rate / dur; wsum += w;
    }
    if (wsum > 1e-3) this.phase = (this.phase + dt * cps / wsum) % 1;
    this.idleT = ((this.idleT || 0) + dt / 2.5) % 1;

    // ---- air layer
    const air = !st.grounded && (st.airTime > 0.1 || this.takeoff);
    this.wa = ease(this.wa, air && !st.dead ? 1 : 0, dt, air ? 0.06 : 0.05);
    if (air) this.airClipT += dt;
    // ---- landing layer
    if (this.landClip) {
      this.landT += dt;
      const L = this.landClip === 'Roll' ? { a: 0.22, b: 0.78, dur: 1.467 } : { a: 0.1, b: hs > 1 ? 0.42 : 0.62, dur: 1.267 };
      const u = L.a + this.landT / L.dur;
      if (u >= L.b) { this.wl = ease(this.wl, 0, dt, 0.08); if (this.wl < 0.02) { this.wl = 0; this.landClip = null; } }
      this._frame(this.landClip, Math.min(u, L.b));
      if (!st.grounded) { this.wl = 0; this.landClip = null; }
    }
    // ---- one-shot
    const O = this.oneShot;
    if (O) {
      const g = this.groups[O.name];
      const dur = (g.to - g.from) / 60;
      this.oneT += dt * O.speed;
      let u = O.from + this.oneT / dur;
      if (O.loop) u = O.from + ((this.oneT / dur) % (O.to - O.from));
      const done = !O.loop && u >= O.to;
      if (done && O.hold) u = O.to;
      this._frame(O.name, u);
      const out = O.ending || (done && !O.hold);
      this.ow = ease(this.ow, out ? 0 : 1, dt, out ? 0.12 : 0.1);
      if (out && this.ow < 0.02) { this.ow = 0; this.oneShot = null; }
    }

    // ---- drive frames + normalised weights
    for (const k of ['Walk', 'Jog', 'Sprint']) this._frame(k, this.phase);
    this._frame('Idle', this.idleT);
    if (this.takeoff || air) {
      const ts = this.airClipT;
      if (ts < 0.24) { this._frame('JumpStart', 0.1 + ts / 1.333); this.airName = 'JumpStart'; } else { this._frame('JumpAir', (ts * 0.6) % 1); this.airName = 'JumpAir'; }
      if (ts > 0.6) this.takeoff = false;
    }
    if (st.grounded && !this.takeoff) this.airClipT = 0;
    if (st.grounded && this.takeoff && this.airClipT > 0.25) this.takeoff = false;
    const ow = this.oneShot ? this.ow : 0;
    const wa = this.wa * (1 - ow);
    const wl = this.landClip ? this.wl * (1 - ow) * (1 - this.wa) : 0;
    const rest = Math.max(0, 1 - ow - wa - wl);
    let ls = 0; for (const k of Object.keys(this.loco)) ls += this.loco[k];
    for (const name of Object.keys(this.groups)) {
      let w = 0;
      if (this.oneShot && name === this.oneShot.name) w += ow;
      if (name === (this.airName || 'JumpAir')) w += wa;
      if (this.landClip && name === this.landClip) w += wl;
      if (this.loco[name] !== undefined) w += rest * this.loco[name] / (ls || 1);
      this._w(name, w);
    }
    if (st.dead && !this.oneShot) this.play('Death', { hold: true, speed: 1.4, to: 0.45 });

    // ---- body lean into acceleration and turns (root tilt), knee-dip spring on landing
    const acc = (hs - this.prevSpeed) / Math.max(dt, 1e-3); this.prevSpeed = hs;
    let dyaw = st.facing - this.prevFacing; dyaw = Math.atan2(Math.sin(dyaw), Math.cos(dyaw)); this.prevFacing = st.facing;
    const turn = st.grounded ? clamp(dyaw / Math.max(dt, 1e-3), -6, 6) : 0;
    this.lean = ease(this.lean, clamp(acc * 0.006, -0.06, 0.08), dt, 0.12);
    this.bank = ease(this.bank, clamp(-turn * hs * 0.006, -0.16, 0.16), dt, 0.1);
    this.tilt.rotation.set(this.lean, 0, this.bank);
    this.dipV += (-this.dip * 220 - this.dipV * 18) * dt; this.dip += this.dipV * dt;
    this.tilt.position.y = clamp(this.dip, -0.12, 0.05);
    // scarf tail swings back with speed and flutters
    const sw = this.scarfSway;
    const want = clamp(hs * 0.1 + (st.grounded ? 0 : clamp(-st.vy * 0.03, -0.3, 0.5)), -0.3, 1.0) + Math.sin(this.t * 9) * 0.04 * Math.min(1, hs / 5);
    sw.v += ((want - sw.a) * 80 - sw.v * 10) * dt; sw.a += sw.v * dt;
    if (this.scarfTail) this.scarfTail.rotation.x = -sw.a;
  }
}

// backwards-compatible name used by older modules
export const RobotRig = HeroRig;
