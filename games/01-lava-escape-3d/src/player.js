// The hero: physics body (physics.js) + the CC0 Quaternius robot (recoloured), blended
// animations (idle / run / jump / fall / celebrate / death), squash & stretch, lean, face morphs,
// rim light and a soft contact shadow.
import {
  SceneLoader, TransformNode, StandardMaterial, Color3, MeshBuilder, FresnelParameters, Vector3,
} from '@babylonjs/core';
import '@babylonjs/loaders/glTF';
import heroUrl from '../assets/models/hero.glb?url';
import { Body, PHYS } from './physics.js';

export { PHYS };

const HERO_H = 1.75;

export class Player extends Body {
  constructor(scene, shadowGen, blobTex) {
    super();
    this.scene = scene;
    this.shadowGen = shadowGen;
    this.root = new TransformNode('player', scene);
    this.squash = new TransformNode('squash', scene); this.squash.parent = this.root;
    this.tilt = new TransformNode('tilt', scene); this.tilt.parent = this.squash;
    this.sq = { s: 1, v: 0 }; // squash spring (vertical scale)
    this.animT = 0; this.lean = 0; this.bank = 0; this._prevFacing = 0;
    this.mode = 'idle'; this.pose = null;
    this.groups = {};
    this.ready = false;
    const blob = MeshBuilder.CreateGround('blob', { width: 1.3, height: 1.3 }, scene);
    const bm = new StandardMaterial('blobMat', scene);
    bm.diffuseTexture = blobTex; bm.useAlphaFromDiffuseTexture = true; bm.disableLighting = true; bm.emissiveColor = Color3.White();
    bm.zOffset = -3;
    blob.material = bm; blob.isPickable = false;
    this.blob = blob;
  }

  async load() {
    const res = await SceneLoader.ImportMeshAsync('', '', heroUrl, this.scene, undefined, '.glb');
    const model = res.meshes[0];
    model.parent = this.tilt;
    // measure and scale to hero height, feet on the ground
    model.computeWorldMatrix(true);
    let min = Infinity, max = -Infinity;
    for (const m of res.meshes) {
      if (!m.getBoundingInfo || m === model) continue;
      m.computeWorldMatrix(true);
      const bb = m.getBoundingInfo().boundingBox;
      min = Math.min(min, bb.minimumWorld.y); max = Math.max(max, bb.maximumWorld.y);
    }
    const h = Math.max(0.01, max - min);
    const k = HERO_H / h;
    model.scaling.scaleInPlace(k);
    model.position.y = -min * k;
    this.model = model;
    // recolour: hero blue body, cream joints, dark plum visor
    const mk = (name, hex, spec) => {
      const m = new StandardMaterial(name, this.scene);
      m.diffuseColor = Color3.FromHexString(hex);
      m.specularColor = new Color3(spec, spec, spec); m.specularPower = 40;
      m.emissiveFresnelParameters = new FresnelParameters({ leftColor: new Color3(1, 0.55, 0.25), rightColor: Color3.Black(), power: 2.6, bias: 0.05 });
      return m;
    };
    const mats = { Main: mk('heroMain', '#2f8cff', 0.35), Grey: mk('heroGrey', '#fff1da', 0.25), Black: mk('heroBlack', '#1d1433', 0.6) };
    mats.Black.emissiveColor = new Color3(0.04, 0.03, 0.08);
    this.heroMats = mats;
    for (const m of res.meshes) {
      if (m.material && mats[m.material.name]) {
        const old = m.material; m.material = mats[old.name];
      }
      m.isPickable = false;
      if (m !== model) {
        if (this.shadowGen) this.shadowGen.addShadowCaster(m, false);
      }
      if (m.morphTargetManager) this.morph = m.morphTargetManager;
    }
    for (const g of res.animationGroups) { g.stop(); this.groups[g.name] = g; }
    // looping locomotion layers, blended by weight
    this.loops = ['Idle', 'Running', 'Walking'];
    for (const n of this.loops) { const g = this.groups[n]; if (g) { g.start(true, 1); g.setWeightForAllAnimatables(n === 'Idle' ? 1 : 0); } }
    this.weights = { Idle: 1, Running: 0, Walking: 0 };
    this.ready = true;
    return this;
  }

  spawn(p) {
    this.spawnAt(p);
    this.root.setEnabled(true); this.blob.setEnabled(true);
    this.sq.s = 1; this.sq.v = 0;
    this._oneShot(null);
    this.setFace(null);
    this.mode = 'idle';
    this.sync(0, null);
  }

  // one-shot animations: Jump, Death, Dance, Wave, ThumbsUp
  _oneShot(name, opts = {}) {
    if (this.pose && this.groups[this.pose]) this.groups[this.pose].stop();
    this.pose = name;
    if (!name || !this.groups[name]) { this.pose = null; return; }
    const g = this.groups[name];
    g.setWeightForAllAnimatables(1);
    const from = g.from + (g.to - g.from) * (opts.start ?? 0);
    g.start(!!opts.loop, opts.speed ?? 1, from, g.to);
    g.setWeightForAllAnimatables(1);
    this.poseHold = opts.hold ?? null; // fraction at which to freeze while airborne
  }

  setFace(name) {
    if (!this.morph) return;
    const names = ['Angry', 'Surprised', 'Sad'];
    for (let i = 0; i < this.morph.numTargets; i++) {
      const t = this.morph.getTarget(i);
      t.influence = name && t.name === name ? 1 : 0;
    }
    void names;
  }

  // events from the game
  onJump() { this.sq.s = 1.22; this.sq.v = 0; if (this.ready) this._oneShot('Jump', { start: 0.28, speed: 1.6, hold: 0.52 }); }
  onBounce() { this.sq.s = 1.35; this.sq.v = 0; if (this.ready) this._oneShot('Jump', { start: 0.3, speed: 1.4, hold: 0.52 }); this.setFace('Surprised'); }
  onLand(speed) {
    const k = Math.min(1, speed / 18);
    this.sq.s = 1 - 0.18 - 0.22 * k; this.sq.v = 0;
    if (this.pose === 'Jump') this._oneShot(null);
    this.setFace(null);
  }
  celebrate() { if (this.ready) this._oneShot('Dance', { loop: true, speed: 1 }); this.setFace(null); }
  wave() { if (this.ready) this._oneShot('Wave', { speed: 1 }); }
  sulk() { if (this.ready) this._oneShot('No', { loop: true, speed: 0.8 }); this.setFace('Sad'); }
  die() { if (this.ready) this._oneShot('Death', { speed: 1.4 }); this.setFace('Sad'); }

  sync(dt, world) {
    const r = this.root;
    r.position.set(this.pos.x, this.pos.y, this.pos.z);
    r.rotation.y = this.facing;
    this.animT += dt;
    const hs = Math.hypot(this.vel.x, this.vel.z);
    // squash & stretch spring on the vertical scale (volume preserving)
    const sq = this.sq;
    sq.v += ((1 - sq.s) * 260 - sq.v * 16) * dt;
    sq.s += sq.v * dt;
    let sy = sq.s;
    if (!this.grounded && !this.dead) sy *= 1 + Math.min(0.12, Math.abs(this.vel.y) * 0.006);
    const sxz = 1 / Math.sqrt(Math.max(0.3, sy));
    this.squash.scaling.set(sxz, sy, sxz);
    // lean forward with speed, bank into turns
    let dF = this.facing - this._prevFacing;
    while (dF > Math.PI) dF -= Math.PI * 2; while (dF < -Math.PI) dF += Math.PI * 2;
    this._prevFacing = this.facing;
    const k = Math.min(1, dt * 10);
    this.lean += ((this.grounded ? Math.min(0.22, hs * 0.022) : 0.08) - this.lean) * k;
    this.bank += (Math.max(-0.35, Math.min(0.35, -dF / Math.max(dt, 1e-3) * 0.05)) - this.bank) * k;
    this.tilt.rotation.x = this.lean; this.tilt.rotation.z = this.bank;

    if (this.ready) this._animate(dt, hs);

    // soft contact shadow onto the surface below
    if (world) {
      const best = world.course.groundBelow(this.pos.x, this.pos.z, this.pos.y);
      if (best > -Infinity && this.root.isEnabled()) {
        const hgt = this.pos.y - best;
        const sc = Math.max(0.35, 1 - hgt * 0.1);
        this.blob.setEnabled(true);
        this.blob.position.set(this.pos.x, best + 0.04, this.pos.z);
        this.blob.scaling.set(sc, 1, sc);
        this.blob.visibility = Math.min(1, 0.9 * sc);
      } else this.blob.setEnabled(false);
    }
  }

  _animate(dt, hs) {
    const G = this.groups;
    let target = 'Idle';
    let runSpeed = 1;
    if (this.dead || ['Death', 'Dance', 'Wave', 'No'].includes(this.pose)) target = null;
    else if (this.grounded) {
      if (hs > 4) { target = 'Running'; runSpeed = Math.max(0.8, hs / 7); }
      else if (hs > 0.6) { target = 'Walking'; runSpeed = Math.max(0.9, hs / 2.2); }
    }
    // airborne: hold the jump pose near its apex until we land
    if (!this.grounded && !this.dead) {
      if (this.pose !== 'Jump' && this.ready && !this.poseLock) this._oneShot('Jump', { start: 0.45, speed: 1.0, hold: 0.52 });
      target = null;
    }
    if (this.pose === 'Jump' && this.poseHold && G.Jump) {
      const g = G.Jump;
      const a = g.animatables[0];
      if (a) {
        const f = (a.masterFrame - g.from) / (g.to - g.from);
        if (!this.grounded && f >= this.poseHold) { g.pause(); }
        if (this.grounded) { g.play(); }
        if (this.grounded && f > 0.85) this._oneShot(null);
      }
    }
    if (this.pose === 'Wave' && G.Wave && !G.Wave.isPlaying) this._oneShot(null);
    const fade = Math.min(1, dt * 10);
    const poseW = this.pose ? 1 : 0;
    for (const n of this.loops) {
      const g = G[n]; if (!g) continue;
      const want = (n === target ? 1 : 0) * (1 - poseW);
      this.weights[n] += (want - this.weights[n]) * fade;
      g.setWeightForAllAnimatables(this.weights[n]);
      if (n === target) g.speedRatio = runSpeed;
    }
  }

  setVisible(v) { this.root.setEnabled(v); this.blob.setEnabled(v); }

  // world-space point above the head (for UI popups)
  headPos() { return new Vector3(this.pos.x, this.pos.y + HERO_H + 0.3, this.pos.z); }
}
